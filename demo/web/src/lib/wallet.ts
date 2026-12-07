import { getAddress, type Address, type Hex } from "viem";

import { demoChain } from "../../../shared/demo-nft.js";

/** The EIP-1193 surface the demo needs from an injected wallet. */
export type EthereumProvider = {
  on?(event: "accountsChanged", handler: (accounts: string[]) => void): void;
  request<T = unknown>(args: {
    method: string;
    params?: unknown[];
  }): Promise<T>;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export type DemoSigner = {
  address: Address;
  signMessage(message: string): Promise<Hex>;
};

export function requireWallet(): EthereumProvider {
  if (!window.ethereum)
    throw new Error("No browser wallet found. Install one to sign.");
  return window.ethereum;
}

export async function requestAccount(): Promise<Address> {
  const accounts = await requireWallet().request<string[]>({
    method: "eth_requestAccounts",
  });
  if (!accounts[0]) throw new Error("No wallet account was selected.");
  return getAddress(accounts[0]);
}

/** The wallet's active account, without prompting. */
export async function activeAccount(): Promise<Address | undefined> {
  if (!window.ethereum) return undefined;
  const accounts = await window.ethereum.request<string[]>({
    method: "eth_accounts",
  });
  return accounts[0] ? getAddress(accounts[0]) : undefined;
}

/** Listens for account switches; false when no wallet is injected yet. */
export function onAccountsChanged(
  handler: (account: Address | undefined) => void,
): boolean {
  if (!window.ethereum) return false;
  window.ethereum.on?.("accountsChanged", (accounts) =>
    handler(accounts[0] ? getAddress(accounts[0]) : undefined),
  );
  return true;
}

export async function ensureDemoChain(): Promise<void> {
  const provider = requireWallet();
  const hexChainId = `0x${demoChain.id.toString(16)}`;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: hexChainId }],
    });
  } catch (error) {
    if (walletErrorCode(error) !== 4902) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          blockExplorerUrls: [demoChain.blockExplorers.default.url],
          chainId: hexChainId,
          chainName: demoChain.name,
          nativeCurrency: demoChain.nativeCurrency,
          rpcUrls: demoChain.rpcUrls.default.http,
        },
      ],
    });
  }
}

export function walletSigner(address: Address): DemoSigner {
  return {
    address,
    async signMessage(message) {
      const signature = await requireWallet().request<string>({
        method: "personal_sign",
        params: [message, address],
      });
      return signature as Hex;
    },
  };
}

function walletErrorCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("code" in error))
    return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "number" ? code : undefined;
}
