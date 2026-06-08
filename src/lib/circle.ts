/**
 * Circle Programmable Wallets API client
 *
 * All Circle API calls go through this module.
 * Uses native fetch — no additional SDKs.
 */

const CIRCLE_BASE = "https://api.circle.com/v1";

function getApiKey(): string {
  const key = process.env.CIRCLE_API_KEY;
  if (!key) {
    throw new Error("CIRCLE_API_KEY environment variable is not set");
  }
  return key;
}

function getChain(): string {
  return process.env.CHAIN || "ARC-TEST";
}

function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getApiKey()}`,
  };
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CircleWallet {
  id: string;
  address: string;
  blockchain: string;
  state: "LIVE" | "FROZEN";
  balances: CircleBalance[];
  walletSetId: string;
  custodyType: string;
  name?: string;
  description?: string;
}

export interface CircleBalance {
  amount: string;
  currency: string;
  chain: string;
}

export interface CircleTransfer {
  id: string;
  sourceWalletId: string;
  destinationAddress: string;
  amount: {
    amount: string;
    currency: string;
  };
  state: "PENDING" | "COMPLETE" | "FAILED";
  transactionHash?: string;
  createDate: string;
}

export interface CircleApiResponse<T> {
  data?: T;
  error?: {
    code: number;
    message: string;
  };
}

// ---------------------------------------------------------------------------
// Wallet endpoints
// ---------------------------------------------------------------------------

/**
 * Create a new blockchain wallet on Arc testnet.
 * Uses the native USDC token.
 */
export async function createWallet(
  walletSetId?: string
): Promise<CircleApiResponse<{ wallet: CircleWallet }>> {
  const body: Record<string, unknown> = {
    idempotencyKey: crypto.randomUUID(),
    blockchains: [getChain()],
    count: 1,
  };

  if (walletSetId) {
    body.walletSetId = walletSetId;
  }

  const res = await fetch(`${CIRCLE_BASE}/wallets`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });

  return res.json();
}

/**
 * Get wallet details including USDC balance.
 */
export async function getWallet(
  walletId: string
): Promise<CircleApiResponse<{ wallet: CircleWallet }>> {
  const res = await fetch(`${CIRCLE_BASE}/wallets/${walletId}`, {
    method: "GET",
    headers: headers(),
  });

  return res.json();
}

/**
 * Test the API connection by fetching the configured wallet or just pinging.
 */
export async function testConnection(): Promise<boolean> {
  try {
    const res = await fetch(`${CIRCLE_BASE}/wallets`, {
      method: "GET",
      headers: headers(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Transfer endpoints
// ---------------------------------------------------------------------------

/**
 * Send USDC from one wallet to another.
 * destinationAddress can be any blockchain address (wallet address).
 */
export async function createTransfer(params: {
  sourceWalletId: string;
  destinationAddress: string;
  amount: string;
  tokenId?: string;
}): Promise<CircleApiResponse<{ transfer: CircleTransfer }>> {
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
    amount: {
      amount: params.amount,
      currency: "USD",
    },
    tokenId: params.tokenId || "USDC",
  };

  const res = await fetch(`${CIRCLE_BASE}/transfers`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });

  return res.json();
}

/**
 * List recent transfers for a wallet.
 */
export async function listTransfers(
  walletId: string
): Promise<CircleApiResponse<{ transfers: CircleTransfer[] }>> {
  const url = new URL(`${CIRCLE_BASE}/transfers`);
  url.searchParams.set("walletId", walletId);

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: headers(),
  });

  return res.json();
}
