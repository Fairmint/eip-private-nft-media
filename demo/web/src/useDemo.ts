import { useEffect, useRef, useState } from "react";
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
  heldTokenIds,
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

export type Tone = "idle" | "busy" | "ok" | "error";
export type StatusEntry = { at: Date; text: string; tone: Tone };
export type Action = "connect" | "mint" | "load" | "unlock" | "grant" | "read";

/** A JSON-only grant the owner signed for one viewer address. */
export type Grant = Delegation & { delegate: Address; owner: Address };

/** What the viewer's single JSON-bound signature could and could not read. */
export type ViewerRead = {
  imageOpened: boolean;
  imageStatus: number;
  json: unknown;
  viewer: Address;
};

/** All demo state and the six actions. Components only render what this returns. */
export function useDemo() {
  const [account, setAccount] = useState<Address>();
  const accountNow = useRef<Address>(undefined);
  /** Counts account changes, so an action can tell one happened while it ran. */
  const accountChanges = useRef(0);
  /** Ids the active wallet holds; undefined until read. */
  const [heldTokens, setHeldTokens] = useState<string[]>();
  const [heldTokensFailed, setHeldTokensFailed] = useState(false);
  const [heldTokensRead, setHeldTokensRead] = useState(0);
  /** Tokens minted here that no ownership read has listed yet (a lagging RPC node). */
  const mintedHere = useRef<{ owner: Address; id: string }[]>([]);
  const [tokenId, setTokenId] = useState<string>();
  const [viewerInput, setViewerInput] = useState("");
  const [publicMetadata, setPublicMetadata] = useState<PublicMetadata>();
  const [privateMetadata, setPrivateMetadata] = useState<PrivateMetadata>();
  const [grant, setGrant] = useState<Grant>();
  const [viewerRead, setViewerRead] = useState<ViewerRead>();
  const [running, setRunning] = useState<Action>();
  const [log, setLog] = useState<StatusEntry[]>([]);
  const walletEventsBound = useRef(false);

  const viewer = parseOptionalAddress(viewerInput);

  // Read the held tokens when the wallet changes, after a mint, and on Retry.
  useEffect(() => {
    setHeldTokens(undefined);
    setHeldTokensFailed(false);
    if (!account) return;
    let current = true;
    heldTokenIds(account).then(
      ({ held, unread, lastId }) => {
        if (!current) return;
        // Add a token minted here by hand only until a read settles its owner
        // (listed here, or held by someone else after a transfer).
        const ours = (m: { owner: Address }) =>
          isAddressEqual(m.owner, account);
        const unsettled = (id: string) =>
          unread.includes(id) || Number(id) > lastId;
        mintedHere.current = mintedHere.current.filter(
          (m) => !ours(m) || unsettled(m.id),
        );
        const lagging = mintedHere.current.filter(ours).map((m) => m.id);
        setHeldTokens([...held, ...lagging]);
        // An unread id this page did not just mint may be one the wallet holds.
        if (unread.some((id) => !lagging.includes(id))) {
          setHeldTokensFailed(true);
          setStatus("Could not read every token.", "error");
        }
      },
      () => {
        if (!current) return;
        setHeldTokensFailed(true);
        setStatus("Could not read your tokens.", "error");
      },
    );
    return () => {
      current = false;
    };
  }, [account, heldTokensRead]);

  function setStatus(text: string, tone: Tone = "busy"): void {
    setLog((entries) => [...entries, { at: new Date(), text, tone }]);
  }

  function clearGrant(): void {
    setGrant(undefined);
    setViewerRead(undefined);
  }

  /** The owner's private image belongs to one account: another account loses it. */
  function changeAccount(next: Address | undefined): void {
    const previous = accountNow.current;
    accountNow.current = next;
    setAccount(next);
    if (!previous || !next || !isAddressEqual(previous, next)) {
      accountChanges.current += 1;
      setPrivateMetadata(undefined);
    }
  }

  function bindWalletEvents(): void {
    if (walletEventsBound.current) return;
    walletEventsBound.current = onAccountsChanged((next) => {
      changeAccount(next);
      setStatus(
        next
          ? `Active wallet changed to ${shortAddress(next)}.`
          : "Wallet disconnected.",
        "idle",
      );
    });
  }

  async function connectWallet(): Promise<Address> {
    bindWalletEvents();
    const connected = await requestAccount();
    changeAccount(connected);
    setStatus(`Connected ${shortAddress(connected)}.`, "ok");
    return connected;
  }

  /** Re-reads the active wallet account and connects only when there is none. */
  async function connectIfNeeded(): Promise<Address> {
    bindWalletEvents();
    const current = await activeAccount();
    changeAccount(current);
    return current ?? connectWallet();
  }

  function requireTokenId(): string {
    if (!tokenId) throw new Error("Choose a token first.");
    return tokenId;
  }

  function requireMetadata(): PublicMetadata {
    if (!publicMetadata) throw new Error("Load a token first.");
    return publicMetadata;
  }

  /** Selects the token only once its metadata loaded, so a failure keeps the old one. */
  async function loadToken(id: string): Promise<void> {
    setStatus(`Loading metadata for token ${id}.`);
    const tokenUri = await readTokenUriWithRetry(id);
    const metadata = await fetchJson<PublicMetadata>(demoMetadataUri(tokenUri));
    setTokenId(id);
    setPublicMetadata(metadata);
    setPrivateMetadata(undefined);
    clearGrant();
    setStatus(`Token ${id} loaded.`, "ok");
  }

  async function mint(): Promise<void> {
    const owner = await connectIfNeeded();
    setStatus("Switching to Base Sepolia if needed.");
    await ensureDemoChain();
    setStatus("Confirm the mint transaction in your wallet.");
    const hash = await submitMint(owner);
    setStatus(`Mint submitted: ${shortHash(hash)}. Waiting for Base Sepolia.`);
    const minted = await mintedTokenId(hash);
    mintedHere.current.push({ owner, id: minted });
    rereadHeldTokens();
    await loadToken(minted);
    setStatus(`Minted token ${minted}.`, "ok");
  }

  async function unlock(): Promise<void> {
    const owner = await connectIfNeeded();
    const changes = accountChanges.current;
    const metadata = requireMetadata();
    setStatus("Sign the message in your wallet.");
    const authorization = await signForResource(
      metadata.private_media_uri,
      owner,
      walletSigner(owner),
    );
    const unlocked = await fetchJson<PrivateMetadata>(
      metadata.private_media_uri,
      { headers: demoAuthHeaders(authorization, owner) },
    );
    // Even a switch away and back again needs a new signature.
    if (accountChanges.current !== changes) {
      throw new Error("The wallet changed before the image arrived.");
    }
    setPrivateMetadata(unlocked);
    setStatus("Private image unlocked.", "ok");
  }

  async function grantAccess(): Promise<void> {
    const owner = await connectIfNeeded();
    const metadata = requireMetadata();
    if (!viewer) throw new Error("Enter a valid viewer address.");
    if (isAddressEqual(owner, viewer)) {
      throw new Error("Enter an address other than yours.");
    }
    const documentUri = demoProtectedResourceUrl(
      metadata,
      "third-party-view.json",
    );

    setStatus("Sign the JSON-only grant.");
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
      throw new Error(`Switch wallet to ${shortAddress(grant.delegate)}.`);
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

    setStatus("Checking the image stays locked.");
    const imageResponse = await fetch(
      demoProtectedResourceUrl(metadata, "image.svg"),
      { headers },
    );
    const json = await fetchJson<unknown>(documentUri, { headers });

    setViewerRead({
      imageOpened: imageResponse.ok,
      imageStatus: imageResponse.status,
      json,
      viewer: active,
    });
    if (imageResponse.ok) {
      setStatus("The grant also opened the image.", "error");
    } else {
      setStatus("JSON read; the image stayed locked.", "ok");
    }
  }

  const actions: Record<Action, () => Promise<unknown>> = {
    connect: connectWallet,
    mint,
    load: () => loadToken(requireTokenId()),
    unlock,
    grant: grantAccess,
    read: readAsViewer,
  };

  function run(action: Action, task = actions[action]): void {
    if (running) return;
    setRunning(action);
    void task()
      .catch((error: unknown) =>
        setStatus(
          error instanceof Error ? error.message : String(error),
          "error",
        ),
      )
      .finally(() => setRunning(undefined));
  }

  function rereadHeldTokens(): void {
    setHeldTokensRead((count) => count + 1);
  }

  function selectToken(id: string): void {
    run("load", () => loadToken(id));
  }

  function changeViewer(value: string): void {
    if (parseOptionalAddress(value) !== viewer) clearGrant();
    setViewerInput(value);
  }

  return {
    account,
    changeViewer,
    grant,
    heldTokens,
    heldTokensFailed,
    log,
    privateMetadata,
    publicMetadata,
    run,
    rereadHeldTokens,
    running,
    selectToken,
    tokenId,
    viewer,
    viewerInput,
    viewerRead,
  };
}

export type Demo = ReturnType<typeof useDemo>;
