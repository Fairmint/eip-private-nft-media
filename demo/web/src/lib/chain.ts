import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeEventLog,
  http,
  isAddressEqual,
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

/**
 * Lists the demo tokens an address holds. The contract is not enumerable, but
 * its ids run 1 to nextTokenId - 1, so one multicall reads every owner.
 * `unread` holds the ids whose owner could not be read; ids above `lastId`
 * were not asked about (the node had not seen them yet).
 */
export async function heldTokenIds(
  account: Address,
): Promise<{ held: string[]; unread: string[]; lastId: number }> {
  const client = publicRpcClient();
  const next = await client.readContract({
    address: demoContractAddress,
    abi: demoNftAbi,
    functionName: "nextTokenId",
  });
  const ids = Array.from({ length: Number(next) - 1 }, (_, i) => BigInt(i + 1));
  // A node behind the one that answered nextTokenId reverts ownerOf for the
  // newest ids, so one failed id does not fail the whole list.
  const owners = await client.multicall({
    allowFailure: true,
    contracts: ids.map((id) => ({
      address: demoContractAddress,
      abi: demoNftAbi,
      functionName: "ownerOf" as const,
      args: [id] as const,
    })),
  });
  // owners[i] is the owner of token i + 1.
  const held: string[] = [];
  const unread: string[] = [];
  owners.forEach((owner, i) => {
    if (owner.status !== "success") unread.push(String(i + 1));
    else if (isAddressEqual(owner.result, account)) held.push(String(i + 1));
  });
  return { held, unread, lastId: ids.length };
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

  throw new Error(`Token ${tokenId} could not be read.`, { cause: lastError });
}

async function delay(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}
