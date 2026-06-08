import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock crypto.randomUUID
vi.stubGlobal("crypto", {
  randomUUID: () => "test-uuid-123",
});

// We import the module under test after mocking fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("Wallet creation (lib/circle)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CHAIN = "ARC-TEST";
  });

  it("sends correct request shape to Circle API", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-abc-123",
            address: "0x1234567890abcdef",
            blockchain: "ARC-TEST",
            state: "LIVE",
            balances: [{ amount: "0", currency: "USD", chain: "ARC-TEST" }],
            walletSetId: "wset-1",
            custodyType: "SELF_CUSTODY",
          },
        },
      }),
    });

    const { createWallet } = await import("../src/lib/circle");
    const result = await createWallet();

    // Verify the fetch call
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.circle.com/v1/wallets");

    // Check method
    expect(options.method).toBe("POST");

    // Check headers
    expect(options.headers.Authorization).toBe("Bearer test-api-key");
    expect(options.headers["Content-Type"]).toBe("application/json");

    // Parse and check body shape
    const body = JSON.parse(options.body);
    expect(body).toHaveProperty("idempotencyKey");
    expect(body.idempotencyKey).toBe("test-uuid-123");
    expect(body.blockchains).toEqual(["ARC-TEST"]);
    expect(body.count).toBe(1);

    // Verify response
    expect(result.data?.wallet.id).toBe("wallet-abc-123");
    expect(result.data?.wallet.address).toBe("0x1234567890abcdef");
    expect(result.data?.wallet.blockchain).toBe("ARC-TEST");
  });

  it("includes walletSetId when provided", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-xyz",
            address: "0xabc",
            blockchain: "ARC-TEST",
            state: "LIVE",
            balances: [],
            walletSetId: "custom-wset",
            custodyType: "SELF_CUSTODY",
          },
        },
      }),
    });

    const { createWallet } = await import("../src/lib/circle");
    await createWallet("custom-wset");

    const [, options] = mockFetch.mock.calls[0];
    const body = JSON.parse(options.body);
    expect(body.walletSetId).toBe("custom-wset");
  });

  it("handles API errors gracefully", async () => {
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
