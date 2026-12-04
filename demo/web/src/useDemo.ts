import { useRef, useState } from "react";
import { isAddressEqual, type Address } from "viem";

import { demoChain, demoContractAddress } from "../../shared/demo-nft.js";
import {
  demoAuthHeaders,
  demoMetadataUri,
  demoProtectedResourceUrl,
  fetchJson,
  postJson,
  signForResource,
  type Delegation,
  type PrivateMetadata,
  type PublicMetadata,
} from "./lib/api.js";
import {
  mintedTokenId,
  readTokenUriWithRetry,
  submitMint,
} from "./lib/chain.js";
import { parseOptionalAddress, shortAddress, shortHash } from "./lib/format.js";
import {
  activeAccount,
  ensureDemoChain,
  onAccountsChanged,
  requestAccount,
  walletSigner,
} from "./lib/wallet.js";

export type Tone = "idle" | "busy" | "ok" | "warning" | "error";
export type StatusEntry = { at: Date; text: string; tone: Tone };
export type Action = "connect" | "mint" | "load" | "unlock" | "grant" | "read";

/** A JSON-only grant the owner signed for one viewer address. */
export type Grant = Delegation & { delegate: Address; owner: Address };

/** What the viewer's single JSON-bound signature could and could not read. */
export type ViewerRead = {
  imageStatus: number;
  json: unknown;
  viewer: Address;
};

/** All demo state and the six actions. Components only render what this returns. */
export function useDemo() {
  const [account, setAccount] = useState<Address>();
  const [tokenIdInput, setTokenIdInput] = useState("");
  const [viewerInput, setViewerInput] = useState("");
  const [publicMetadata, setPublicMetadata] = useState<PublicMetadata>();
  const [privateMetadata, setPrivateMetadata] = useState<PrivateMetadata>();
  const [grant, setGrant] = useState<Grant>();
  const [viewerRead, setViewerRead] = useState<ViewerRead>();
  const [running, setRunning] = useState<Action>();
  const [log, setLog] = useState<StatusEntry[]>([]);
  const walletEventsBound = useRef(false);

  const viewer = parseOptionalAddress(viewerInput);

  function setStatus(text: string, tone: Tone = "busy"): void {
    setLog((entries) => [...entries, { at: new Date(), text, tone }]);
  }

  function clearGrant(): void {
    setGrant(undefined);
    setViewerRead(undefined);
  }

  function bindWalletEvents(): void {
    if (walletEventsBound.current) return;
    onAccountsChanged((next) => {
      setAccount(next);
      setStatus(
        next
          ? `Active wallet changed to ${shortAddress(next)}.`
          : "Wallet disconnected.",
        "idle",
      );
    });
    walletEventsBound.current = true;
  }

  async function connectWallet(): Promise<Address> {
    bindWalletEvents();
    const connected = await requestAccount();
    setAccount(connected);
    setStatus(`Connected ${shortAddress(connected)}.`, "ok");
    return connected;
  }

  /** Re-reads the active wallet account and connects only when there is none. */
  async function connectIfNeeded(): Promise<Address> {
    bindWalletEvents();
    const current = await activeAccount();
    setAccount(current);
    return current ?? connectWallet();
  }

  function requireTokenId(value = tokenIdInput): string {
    const tokenId = value.trim();
    if (!tokenId) throw new Error("Enter a token ID.");
    if (!/^(0|[1-9]\d*)$/u.test(tokenId)) {
      throw new Error("Token ID must be an unsigned decimal number.");
    }
    return tokenId;
  }

  function requireMetadata(): PublicMetadata {
    if (!publicMetadata) throw new Error("Load a token first.");
    return publicMetadata;
  }

  async function loadToken(value = tokenIdInput): Promise<void> {
    const tokenId = requireTokenId(value);
    setStatus(`Loading metadata for token ${tokenId}.`);
    const tokenUri = await readTokenUriWithRetry(tokenId);
    setPublicMetadata(
      await fetchJson<PublicMetadata>(demoMetadataUri(tokenUri)),
    );
    setPrivateMetadata(undefined);
    clearGrant();
    setStatus(`Token ${tokenId} loaded.`, "ok");
  }

  async function mint(): Promise<void> {
    const owner = await connectIfNeeded();
    setStatus("Switching to Base Sepolia if needed.");
    await ensureDemoChain();
    setStatus("Confirm the mint transaction in your wallet.");
    const hash = await submitMint(owner);
    setStatus(`Mint submitted: ${shortHash(hash)}. Waiting for Base Sepolia.`);
    const tokenId = await mintedTokenId(hash);
    setTokenIdInput(tokenId);
    await loadToken(tokenId);
    setStatus(`Minted token ${tokenId}.`, "ok");
  }

  async function unlock(): Promise<void> {
    const owner = await connectIfNeeded();
    const metadata = requireMetadata();
    setStatus("Sign the SIWE message to unlock the private image.");
    const authorization = await signForResource(
      metadata.private_media_uri,
      owner,
      walletSigner(owner),
    );
    setPrivateMetadata(
      await fetchJson<PrivateMetadata>(metadata.private_media_uri, {
        headers: demoAuthHeaders(authorization, owner),
      }),
    );
    setStatus("Private image unlocked.", "ok");
  }

  async function grantAccess(): Promise<void> {
    const owner = await connectIfNeeded();
    const metadata = requireMetadata();
    if (!viewer) throw new Error("Enter a valid viewer address.");
    if (isAddressEqual(owner, viewer)) {
      throw new Error("Enter a different address to show third-party access.");
    }
    const documentUri = demoProtectedResourceUrl(
      metadata,
      "third-party-view.json",
    );

    setStatus("Owner signs a JSON-only grant for the viewer.");
    const authorization = await signForResource(
      documentUri,
      owner,
      walletSigner(owner),
    );
    const delegation = await postJson<Delegation>("/api/delegations", {
      body: {
        account: owner,
        chainId: String(demoChain.id),
        contract: demoContractAddress,
        delegate: viewer,
        resourceUri: documentUri,
        tokenId: requireTokenId(),
      },
      headers: demoAuthHeaders(authorization, owner),
    });
    setGrant({ ...delegation, delegate: viewer, owner });
    setViewerRead(undefined);
    setStatus(`Access granted to ${shortAddress(viewer)}.`, "ok");
  }

  /** The viewer signs once; that proof must read the JSON and must not open the image. */
  async function readAsViewer(): Promise<void> {
    const active = await connectIfNeeded();
    const metadata = requireMetadata();
    if (!grant) throw new Error("Grant access before reading as the viewer.");
    if (!isAddressEqual(active, grant.delegate)) {
      throw new Error(
        `Switch your wallet to ${shortAddress(grant.delegate)} to read as the viewer.`,
      );
    }
    const documentUri = demoProtectedResourceUrl(
      metadata,
      "third-party-view.json",
    );

    setStatus("Viewer signs once for the JSON document.");
    const authorization = await signForResource(
      documentUri,
      grant.owner,
      walletSigner(active),
    );
    const headers = demoAuthHeaders(
      authorization,
      grant.owner,
      grant.delegation_token,
    );

    setStatus("Checking that the JSON-bound proof cannot open the image.");
    const imageResponse = await fetch(
      demoProtectedResourceUrl(metadata, "image.svg"),
      { headers },
    );
    const json = await fetchJson<unknown>(documentUri, { headers });

    setViewerRead({ imageStatus: imageResponse.status, json, viewer: active });
    if (imageResponse.ok) {
      setStatus("The JSON grant also opened the image: too broad.", "error");
    } else {
      setStatus("One signature read the JSON; the image stayed locked.", "ok");
    }
  }

  const actions: Record<Action, () => Promise<unknown>> = {
    connect: connectWallet,
    mint,
    load: () => loadToken(),
    unlock,
    grant: grantAccess,
    read: readAsViewer,
  };

  function run(action: Action): void {
    if (running) return;
    setRunning(action);
    void actions[action]()
      .catch((error: unknown) =>
        setStatus(
          error instanceof Error ? error.message : String(error),
          "error",
        ),
      )
      .finally(() => setRunning(undefined));
  }

  function changeViewer(value: string): void {
    if (parseOptionalAddress(value) !== viewer) clearGrant();
    setViewerInput(value);
  }

  return {
    account,
    changeViewer,
    grant,
    log,
    privateMetadata,
    publicMetadata,
    run,
    running,
    setTokenIdInput,
    tokenIdInput,
    viewer,
    viewerInput,
    viewerRead,
  };
}

export type Demo = ReturnType<typeof useDemo>;
