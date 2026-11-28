// Links to Sepolia Etherscan, where anyone can check a wallet or transaction.

const BASE = "https://sepolia.etherscan.io";

export const txUrl = (hash: string) => `${BASE}/tx/${hash}`;
export const addressUrl = (address: string) => `${BASE}/address/${address}`;

/** "0x7a3f…e624": enough to recognise, short enough for a row. */
export const shortHex = (hex: string) => `${hex.slice(0, 6)}…${hex.slice(-4)}`;
