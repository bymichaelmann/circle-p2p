import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock crypto with randomUUID and subtle
vi.stubGlobal("crypto", {
  randomUUID: () => "test-uuid-123",
  subtle: {
    importKey: () => Promise.resolve("mock-key"),
    encrypt: () => {
      const buf = new ArrayBuffer(16);
      const view = new Uint8Array(buf);
      view[0] = 0xAB;
      return Promise.resolve(buf);
    },
  },
});

// We import the module under test after mocking fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("Wallet creation (lib/circle)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Reset entity public key cache so it fetches fresh each test
    const { resetEntityPublicKeyCache } = await import("../src/lib/circle");
    resetEntityPublicKeyCache();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CIRCLE_ENTITY_SECRET = "test-entity-secret";
    process.env.CHAIN = "ARC-TESTNET";
  });

  it("sends correct request shape to W3S Developer Wallets API", async () => {
    // Mock: entity public key endpoint (called by encryptEntitySecret)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          publicKey:
            "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvTk6LfGX7eGQz3v0JzC6\n-----END PUBLIC KEY-----",
        },
      }),
    });
    // Mock: actual wallet creation API call
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-abc-123",
            address: "0x1234567890abcdef",
            blockchain: "ARC-TESTNET",
            state: "LIVE",
            walletSetId: "wset-1",
            custodyType: "DEVELOPER_CONTROLLED",
          },
        },
      }),
    });

    const { createWallet } = await import("../src/lib/circle");
    const result = await createWallet();

    // Verify: 2 fetches (entity public key + wallet creation)
    expect(mockFetch).toHaveBeenCalledTimes(2);

    const [url, options] = mockFetch.mock.calls[1];
    expect(url).toBe("https://api.circle.com/v1/w3s/developer/wallets");
    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer test-api-key");
    expect(options.headers["Content-Type"]).toBe("application/json");

    const body = JSON.parse(options.body);
    expect(body).toHaveProperty("idempotencyKey");
    expect(body.idempotencyKey).toBe("test-uuid-123");
    expect(body.blockchains).toEqual(["ARC-TESTNET"]);
    expect(body.count).toBe(1);
    expect(body.entitySecretCiphertext).toBeTruthy();

    expect(result.data?.wallet.id).toBe("wallet-abc-123");
    expect(result.data?.wallet.address).toBe("0x1234567890abcdef");
    expect(result.data?.wallet.blockchain).toBe("ARC-TESTNET");
  });

  it("includes walletSetId when provided", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          publicKey:
            "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----",
        },
      }),
    });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-xyz",
            address: "0xabc",
            blockchain: "ARC-TESTNET",
            state: "LIVE",
            balances: [],
            walletSetId: "custom-wset",
            custodyType: "DEVELOPER_CONTROLLED",
          },
        },
      }),
    });

    const { createWallet } = await import("../src/lib/circle");
    await createWallet("custom-wset");

    const [, options] = mockFetch.mock.calls[1];
    const body = JSON.parse(options.body);
    expect(body.walletSetId).toBe("custom-wset");
  });

  it("handles API errors gracefully", async () => {
    // First fetch (entity public key) succeeds
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          publicKey:
            "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----",
        },
      }),
    });
    // Second fetch (wallet creation) fails
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: { code: 400, message: "Invalid blockchain" },
      }),
    });

    const { createWallet } = await import("../src/lib/circle");
    const result = await createWallet();

    expect(result.error?.message).toBe("Invalid blockchain");
    expect(result.data).toBeUndefined();
  });

  it("rejects request when CIRCLE_API_KEY is missing", async () => {
    delete process.env.CIRCLE_API_KEY;

    const { createWallet } = await import("../src/lib/circle");
    await expect(createWallet()).rejects.toThrow(
      "CIRCLE_API_KEY environment variable is not set"
    );
  });
});

describe("getWalletBalances() in src/lib/circle", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { resetEntityPublicKeyCache } = await import("../src/lib/circle");
    resetEntityPublicKeyCache();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CIRCLE_ENTITY_SECRET = "test-entity-secret";
    process.env.CHAIN = "ARC-TESTNET";
  });

  it("calls balances endpoint with correct URL and auth headers", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          tokenBalances: [
            {
              amount: "1000000",
              token: {
                id: "usdc-id",
                name: "USD Coin",
                symbol: "USDC",
                decimals: 6,
                blockchain: "ARC-TESTNET",
              },
            },
          ],
        },
      }),
    });

    const { getWalletBalances } = await import("../src/lib/circle");
    const result = await getWalletBalances("wallet-abc");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://api.circle.com/v1/w3s/wallets/wallet-abc/balances"
    );
    expect(options.method).toBe("GET");
    expect(options.headers.Authorization).toBe("Bearer test-api-key");

    expect(result.data?.tokenBalances[0].token.symbol).toBe("USDC");
  });
});

describe("GET /api/wallets/[walletId] route handler", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CIRCLE_ENTITY_SECRET = "test-entity-secret";
    process.env.CHAIN = "ARC-TESTNET";
  });

  it("successfully returns both wallet and tokenBalances", async () => {
    // Mock getWallet response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-abc-123",
            address: "0x1234567890abcdef",
            blockchain: "ARC-TESTNET",
            state: "LIVE",
            walletSetId: "wset-1",
            custodyType: "DEVELOPER_CONTROLLED",
          },
        },
      }),
    });
    // Mock getWalletBalances response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          tokenBalances: [
            {
              amount: "1000000",
              token: {
                id: "usdc-id",
                name: "USD Coin",
                symbol: "USDC",
                decimals: 6,
                blockchain: "ARC-TESTNET",
              },
            },
          ],
        },
      }),
    });

    const { GET } = await import(
      "../src/app/api/wallets/[walletId]/route"
    );

    const req = new NextRequest(
      "http://localhost/api/wallets/wallet-abc"
    );
    const response = await GET(req, {
      params: { walletId: "wallet-abc" },
    });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.wallet.id).toBe("wallet-abc-123");
    expect(json.tokenBalances).toBeInstanceOf(Array);
    expect(json.tokenBalances[0].token.symbol).toBe("USDC");
  });

  it("returns 400 for invalid walletId (short)", async () => {
    const { GET } = await import(
      "../src/app/api/wallets/[walletId]/route"
    );

    const req = new NextRequest(
      "http://localhost/api/wallets/short"
    );
    const response = await GET(req, {
      params: { walletId: "short" },
    });
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe("Invalid wallet ID");
  });

  it("returns 404 when wallet not found", async () => {
    // Mock getWallet returning error
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: { code: 404, message: "Wallet not found" },
      }),
    });
    // Mock getWalletBalances (unused since Promise.all but needs to resolve)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { tokenBalances: [] } }),
    });

    const { GET } = await import(
      "../src/app/api/wallets/[walletId]/route"
    );

    const req = new NextRequest(
      "http://localhost/api/wallets/wallet-abc"
    );
    const response = await GET(req, {
      params: { walletId: "wallet-abc" },
    });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.error).toBe("Wallet not found");
  });
});
