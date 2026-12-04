import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeEventLog,
  http,
  type Address,
  type Hex,
} from "viem";

import {
  demoChain,
  demoContractAddress,
  demoNftAbi,
} from "../../../shared/demo-nft.js";
import { requireWallet } from "./wallet.js";

function publicRpcClient() {
  return createPublicClient({
    chain: demoChain,
    transport: http(demoChain.rpcUrls.default.http[0]),
  });
}

/** Sends the mint transaction and returns its hash once the wallet signs it. */
export async function submitMint(account: Address): Promise<Hex> {
  const walletClient = createWalletClient({
    account,
    chain: demoChain,
    transport: custom(requireWallet()),
  });
  return walletClient.writeContract({
    account,
    address: demoContractAddress,
    abi: demoNftAbi,
    functionName: "mint",
  });
}

/** Waits for the mint receipt and reads the new token id from its Transfer log. */
export async function mintedTokenId(hash: Hex): Promise<string> {
  const receipt = await publicRpcClient().waitForTransactionReceipt({ hash });
  const transfer = receipt.logs
    .map((log: (typeof receipt.logs)[number]) => {
      try {
        return decodeEventLog({ abi: demoNftAbi, ...log });
      } catch {
        return null;
      }
    })
    .find((event) => event?.eventName === "Transfer");
  const tokenId =
    transfer?.eventName === "Transfer" ? transfer.args.tokenId : undefined;
  if (tokenId === undefined)
    throw new Error("Mint succeeded but token id was not found.");
  return String(tokenId);
}

/** Reads tokenURI, retrying briefly because a just-minted token can lag on public RPCs. */
export async function readTokenUriWithRetry(tokenId: string): Promise<string> {
  const client = publicRpcClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await client.readContract({
        address: demoContractAddress,
        abi: demoNftAbi,
        functionName: "tokenURI",
        args: [BigInt(tokenId)],
      });
    } catch (error) {
      lastError = error;
      if (attempt < 4) await delay((attempt + 1) * 750);
    }
  }

  throw new Error(
    `Token ${tokenId} could not be read. If it was just minted, wait a few seconds and load it again.`,
    { cause: lastError },
  );
}

async function delay(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}
