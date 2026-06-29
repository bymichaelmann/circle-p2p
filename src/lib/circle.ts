/**
 * Circle Programmable Wallets API client
 *
 * W3S Developer-Controlled Wallets API integration.
 * All Circle API calls go through this module.
 */

const CIRCLE_BASE = "https://api.circle.com";

function getApiKey(): string {
  const key = process.env.CIRCLE_API_KEY;
  if (!key) {
    throw new Error("CIRCLE_API_KEY environment variable is not set");
  }
  return key;
}

function getEntitySecret(): string {
  const secret = process.env.CIRCLE_ENTITY_SECRET;
  if (!secret) {
    throw new Error("CIRCLE_ENTITY_SECRET environment variable is not set");
  }
  return secret;
}

function getChain(): string {
  return process.env.CHAIN || "ARC-TESTNET";
}

function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getApiKey()}`,
  };
}

// ---------------------------------------------------------------------------
// Entity Secret Ciphertext
// ---------------------------------------------------------------------------

let cachedPublicKey: CryptoKey | null = null;
let cachedPublicKeyPem: string | null = null;

/**
 * Reset the cached entity public key. Useful in tests.
 */
export function resetEntityPublicKeyCache(): void {
  cachedPublicKey = null;
  cachedPublicKeyPem = null;
}

/**
 * Fetch the entity public key from Circle W3S API.
 * Caches the key to avoid repeated network calls.
 */
async function fetchEntityPublicKey(): Promise<CryptoKey> {
  if (cachedPublicKey) return cachedPublicKey;

  const res = await fetch(
    `${CIRCLE_BASE}/v1/w3s/config/entity/publicKey`,
    { method: "GET", headers: headers() }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to fetch entity public key: ${res.status} ${JSON.stringify(err)}`
    );
  }

  const { data } = await res.json();
  if (!data?.publicKey) {
    throw new Error("Entity public key not found in response");
  }

  cachedPublicKeyPem = data.publicKey;

  // Convert PEM to ArrayBuffer for crypto.subtle
  const pemHeader = "-----BEGIN PUBLIC KEY-----";
  const pemFooter = "-----END PUBLIC KEY-----";
  const pemContents = data.publicKey
    .replace(pemHeader, "")
    .replace(pemFooter, "")
    .replace(/\s/g, "");
  const binaryDer = Uint8Array.from(atob(pemContents), (c) =>
    c.charCodeAt(0)
  ).buffer;

  cachedPublicKey = await crypto.subtle.importKey(
    "spki",
    binaryDer,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"]
  );

  return cachedPublicKey;
}

/**
 * Encrypt the entity secret using RSA-OAEP with SHA-256.
 * Returns a base64-encoded ciphertext unique per call (includes a random label).
 */
export async function encryptEntitySecret(): Promise<string> {
  const publicKey = await fetchEntityPublicKey();
  const entitySecret = getEntitySecret();
  const encoded = new TextEncoder().encode(entitySecret);

  const encrypted = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    encoded
  );

  // Base64-encode the ArrayBuffer
  const bytes = new Uint8Array(encrypted);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ---------------------------------------------------------------------------
// Types (W3S Developer-Controlled Wallets shape)
// ---------------------------------------------------------------------------

export interface W3SWallet {
  id: string;
  address: string;
  blockchain: string;
  state: "LIVE" | "FROZEN";
  walletSetId: string;
  custodyType: string;
  name?: string;
  description?: string;
}

export interface W3STokenBalance {
  amount: string;
  token: {
    id: string;
    name: string;
    symbol: string;
    decimals: number;
    blockchain: string;
  };
}

export interface W3STransfer {
  id: string;
  sourceWalletId: string;
  destinationAddress: string;
  amounts: string[];
  tokenId: string;
  state: "PENDING" | "COMPLETE" | "FAILED";
  transactionHash?: string;
  createDate: string;
}

export interface W3SApiError {
  code: number;
  message: string;
}

export interface W3SApiResponse<T> {
  data?: T;
  error?: W3SApiError;
}

// ---------------------------------------------------------------------------
// Wallet endpoints
// ---------------------------------------------------------------------------

/**
 * Create a new blockchain wallet on the configured chain (e.g. ARC-TESTNET).
 * Requires entitySecretCiphertext for developer-controlled wallets.
 */
export async function createWallet(
  walletSetId?: string
): Promise<W3SApiResponse<{ wallet: W3SWallet }>> {
  const body: Record<string, unknown> = {
    idempotencyKey: crypto.randomUUID(),
    blockchains: [getChain()],
    count: 1,
    entitySecretCiphertext: await encryptEntitySecret(),
  };

  if (walletSetId) {
    body.walletSetId = walletSetId;
  }

  const res = await fetch(
    `${CIRCLE_BASE}/v1/w3s/developer/wallets`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
    }
  );

  return res.json();
}

/**
 * Get wallet details.
 */
export async function getWallet(
  walletId: string
): Promise<W3SApiResponse<{ wallet: W3SWallet }>> {
  const res = await fetch(
    `${CIRCLE_BASE}/v1/w3s/wallets/${walletId}`,
    { method: "GET", headers: headers() }
  );

  return res.json();
}

/**
 * Get wallet token balances.
 */
export async function getWalletBalances(
  walletId: string
): Promise<W3SApiResponse<{ tokenBalances: W3STokenBalance[] }>> {
  const res = await fetch(
    `${CIRCLE_BASE}/v1/w3s/wallets/${walletId}/balances`,
    { method: "GET", headers: headers() }
  );

  return res.json();
}

// ---------------------------------------------------------------------------
// Transfer endpoints
// ---------------------------------------------------------------------------

/**
 * Send USDC from one wallet to another using Developer-Controlled Wallets.
 * destinationAddress can be any blockchain address.
 * Requires entitySecretCiphertext for developer-controlled transfers.
 */
export async function createTransfer(params: {
  sourceWalletId: string;
  destinationAddress: string;
  amount: string;
  tokenId: string;
}): Promise<W3SApiResponse<{ transfer: W3STransfer }>> {
  const body = {
    idempotencyKey: crypto.randomUUID(),
    source: {
      type: "WALLET" as const,
      id: params.sourceWalletId,
    },
    destination: {
      type: "ADDRESS" as const,
      address: params.destinationAddress,
    },
    amounts: [params.amount],
    tokenId: params.tokenId,
    entitySecretCiphertext: await encryptEntitySecret(),
  };

  const res = await fetch(
    `${CIRCLE_BASE}/v1/w3s/developer/transactions/transfer`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
    }
  );

  return res.json();
}

/**
 * List recent transfers for a wallet.
 */
export async function listTransfers(
  walletId: string
): Promise<W3SApiResponse<{ transfers: W3STransfer[] }>> {
  const url = new URL(`${CIRCLE_BASE}/v1/w3s/transfers`);
  url.searchParams.set("walletId", walletId);

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: headers(),
  });

  return res.json();
}
