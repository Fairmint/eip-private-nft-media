import type { Address } from "viem";

import { encodeAuthorizationProof } from "../../../../src/authorization-header.js";
import type { AuthorizationProof } from "../../../../src/types.js";
import type { DemoSigner } from "./wallet.js";

export type PublicMetadata = {
  image: string;
  name: string;
  private_media_uri: string;
};

export type PrivateMetadata = {
  documents?: { media_type: string; name: string; uri: string }[];
  image: string;
  name: string;
};

export type Delegation = {
  delegation_token: string;
  expires_at: string;
  resource_uri: string;
};

type Challenge = {
  expires_at: string;
  message: string;
};

/** Local UI talks to the local API on port 3000; a hosted UI is served with its API. */
export const apiBase = ["localhost", "127.0.0.1", "::1"].includes(
  window.location.hostname,
)
  ? "http://127.0.0.1:3000"
  : window.location.origin;

/** Finds the SIWE challenge for a resource and returns a signed Authorization header value. */
export async function signForResource(
  resourceUri: string,
  account: Address,
  signer: DemoSigner,
): Promise<string> {
  const challengeUri = await discoverChallengeUri(resourceUri);
  const url = new URL(challengeUri);
  url.searchParams.set("address", signer.address);
  url.searchParams.set("account", account);
  const challenge = await fetchJson<Challenge>(url.toString());
  const signature = await signer.signMessage(challenge.message);
  const proof: AuthorizationProof = { message: challenge.message, signature };
  return encodeAuthorizationProof(proof);
}

async function discoverChallengeUri(resourceUri: string): Promise<string> {
  const response = await fetch(resourceUri);
  const header = response.headers.get("WWW-Authenticate");
  const match = /challenge_uri="([^"]+)"/u.exec(header ?? "");
  if (!match?.[1]) throw new Error("Resource did not return a SIWE challenge.");
  return match[1];
}

export function demoAuthHeaders(
  authorization: string,
  account: Address,
  delegationToken?: string,
): HeadersInit {
  return {
    Authorization: authorization,
    "X-Demo-Account": account,
    ...(delegationToken ? { "X-Demo-Delegation": delegationToken } : {}),
  };
}

export async function postJson<T>(
  path: string,
  input: { body: unknown; headers?: HeadersInit },
): Promise<T> {
  return fetchJson<T>(`${apiBase}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(input.headers ?? {}),
    },
    body: JSON.stringify(input.body),
  });
}

export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(fetchErrorMessage(url, response, text));
  }
  return JSON.parse(text) as T;
}

/** The on-chain tokenURI points at 127.0.0.1 for local runs; send those to the local API. */
export function demoMetadataUri(tokenUri: string): string {
  const url = new URL(tokenUri);
  if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    return `${apiBase}${url.pathname}${url.search}`;
  }
  return tokenUri;
}

/** A sibling of the token's private metadata, e.g. its image or shared JSON document. */
export function demoProtectedResourceUrl(
  metadata: PublicMetadata,
  fileName: string,
): string {
  const url = new URL(metadata.private_media_uri);
  if (!url.pathname.endsWith("/metadata")) {
    throw new Error("Demo private_media_uri must end with /metadata.");
  }
  url.pathname = `${url.pathname.slice(0, -"/metadata".length)}/${fileName}`;
  return url.toString();
}

function fetchErrorMessage(
  url: string,
  response: Response,
  bodyText: string,
): string {
  const detail = responseDetail(bodyText);
  return `${url} failed with HTTP ${response.status}${detail ? `: ${detail}` : ""}`;
}

function responseDetail(bodyText: string): string | undefined {
  if (!bodyText) return undefined;
  try {
    const parsed = JSON.parse(bodyText) as { error?: unknown };
    if (typeof parsed.error === "string") return parsed.error;
  } catch {
    // Fall back to plain text below.
  }
  return bodyText.slice(0, 240);
}
