import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

// Checks a public activity-log record in the browser, without trusting Clarix's server for the answer. Mirrors the
// backend's leaf format v1 (clarix-backend/src/features/audit/anchor/{leaf,merkle}.ts); keep the two in step.
//
//   publicDigest = keccak256(utf8(canonicalJson(record)))
//   leafHash     = keccak256(keccak256(publicDigest ‖ privateDigest))
//   parent       = keccak256(lower ‖ higher)  (sorted pair; OpenZeppelin MerkleProof)
//
// The root is then read from the ClarixAnchor contract on Sepolia through a public RPC, never from Clarix.

export const SEPOLIA_RPC_URL = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
/** The contract this app trusts; a proof naming another one is flagged, not believed. */
export const ANCHOR_CONTRACT = (process.env.NEXT_PUBLIC_ANCHOR_CONTRACT || "0xCB042b9Ef8C4A9b3DdF49EC6F825462FDD8f6bd0").toLowerCase();

type Hex = string;
const hex = (bytes: Uint8Array): Hex => `0x${bytesToHex(bytes)}`;
const bytes = (value: Hex) => hexToBytes(value.startsWith("0x") ? value.slice(2) : value);
export const keccak = (data: Uint8Array): Hex => hex(keccak_256(data));

/** JSON with every object's keys sorted at every depth and no whitespace, exactly as the backend writes it. */
export function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export const publicDigestOf = (record: unknown): Hex => keccak(utf8ToBytes(canonicalJson(record)));

export const leafHashOf = (publicDigest: Hex, privateDigest: Hex): Hex => keccak(keccak_256(concatBytes(bytes(publicDigest), bytes(privateDigest))));

const hashPair = (a: Hex, b: Hex): Hex => {
  const [x, y] = a.toLowerCase() < b.toLowerCase() ? [a, b] : [b, a];
  return keccak(concatBytes(bytes(x), bytes(y)));
};

/** Every node from the leaf up: [leaf, after step 1, …, root]. */
export function climb(leaf: Hex, proof: Hex[]): Hex[] {
  const path = [leaf.toLowerCase()];
  for (const sibling of proof) path.push(hashPair(path[path.length - 1], sibling));
  return path;
}

/** keccak256("rootOf(uint64)")'s first four bytes, then the batch number as one 32-byte word. */
export function rootOfCall(batchNumber: number): Hex {
  const selector = keccak(utf8ToBytes("rootOf(uint64)")).slice(0, 10);
  return selector + BigInt(batchNumber).toString(16).padStart(64, "0");
}

/** The root the contract holds for a batch, read through a public Sepolia node. Throws when the node can't be reached. */
export async function readRoot(batchNumber: number, { rpcUrl = SEPOLIA_RPC_URL, contract = ANCHOR_CONTRACT, signal }: { rpcUrl?: string; contract?: string; signal?: AbortSignal } = {}): Promise<Hex> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: contract, data: rootOfCall(batchNumber) }, "latest"] }),
    signal,
  });
  if (!response.ok) throw new Error(`Sepolia node answered ${response.status}`);
  const body = (await response.json()) as { result?: string; error?: { message?: string } };
  if (!body.result) throw new Error(body.error?.message ?? "No result from the Sepolia node");
  return body.result.toLowerCase();
}

export type CheckInput = { record: unknown; privateDigest: string | null; leafHash: string | null; anchor: { batchNumber: number; root: string; contractAddress: string; proof: string[] } | null };

export type LocalCheck = {
  /** The fingerprint rebuilt here from the published fields. */
  leaf: Hex | null;
  /** Rebuilt leaf equals the one the server published. */
  leafMatches: boolean;
  /** Every node climbing to the batch root. */
  path: Hex[];
  /** The root reached by climbing, compared later with the chain's. */
  root: Hex | null;
  /** The proof names the contract this app trusts. */
  contractMatches: boolean;
};

/** Steps 1 and 2, which need no network: rebuild the fingerprint and climb to the batch root. */
export function checkLocally({ record, privateDigest, leafHash, anchor }: CheckInput): LocalCheck {
  if (!privateDigest) return { leaf: null, leafMatches: false, path: [], root: null, contractMatches: true };
  const leaf = leafHashOf(publicDigestOf(record), privateDigest);
  const path = anchor ? climb(leaf, anchor.proof) : [leaf];
  return {
    leaf,
    leafMatches: !leafHash || leaf === leafHash.toLowerCase(),
    path,
    root: anchor ? path[path.length - 1] : null,
    contractMatches: !anchor || anchor.contractAddress.toLowerCase() === ANCHOR_CONTRACT,
  };
}

/** Twelve bar heights (0–1) from a hash: the "fingerprint" the check draws. Same hash, same bars. */
export function fingerprintBars(value: Hex | null, count = 12): number[] {
  if (!value) return Array.from({ length: count }, () => 0.12);
  const clean = value.replace(/^0x/, "");
  return Array.from({ length: count }, (_, i) => 0.18 + (parseInt(clean.slice(i * 2, i * 2 + 2) || "0", 16) / 255) * 0.82);
}
