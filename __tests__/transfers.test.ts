import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock crypto with randomUUID and subtle
vi.stubGlobal("crypto", {
  randomUUID: () => "test-uuid-456",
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

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("Transfer validation (lib/circle)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Reset entity public key cache so it fetches fresh each test
    const { resetEntityPublicKeyCache } = await import("../src/lib/circle");
    resetEntityPublicKeyCache();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CIRCLE_ENTITY_SECRET = "test-entity-secret";
    process.env.CHAIN = "ARC-TESTNET";
  });

  it("sends correct transfer request to W3S Developer Transfers API", async () => {
    // Mock: entity public key endpoint (called by encryptEntitySecret)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          publicKey:
            "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----",
        },
      }),
    });
    // Mock: actual transfer API call
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          transfer: {
            id: "transfer-001",
            sourceWalletId: "wallet-sender",
            destinationAddress: "0xrecipient123",
            amounts: ["10.00"],
            tokenId: "usdc-token-uuid-123",
            state: "PENDING",
            transactionHash: "0xtxhash",
            createDate: new Date().toISOString(),
          },
        },
      }),
    });

    const { createTransfer } = await import("../src/lib/circle");
    const result = await createTransfer({
      sourceWalletId: "wallet-sender",
      destinationAddress: "0xrecipient123",
      amount: "10.00",
      tokenId: "usdc-token-uuid-123",
    });

    // Verify: 2 fetches (entity public key + transfer)
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const [url, options] = mockFetch.mock.calls[1];
    expect(url).toBe(
      "https://api.circle.com/v1/w3s/developer/transactions/transfer"
    );
    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer test-api-key");

    const body = JSON.parse(options.body);
    expect(body.idempotencyKey).toBe("test-uuid-456");
    expect(body.source).toEqual({ type: "WALLET", id: "wallet-sender" });
    expect(body.destination).toEqual({
      type: "ADDRESS",
      address: "0xrecipient123",
    });
    expect(body.amounts).toEqual(["10.00"]);
    expect(body.tokenId).toBe("usdc-token-uuid-123");
    expect(body.entitySecretCiphertext).toBeTruthy();
    // Should NOT have a currency field
    expect(body.amount).toBeUndefined();

    expect(result.data?.transfer.id).toBe("transfer-001");
    expect(result.data?.transfer.state).toBe("PENDING");
  });

  it("rejects amount <= 0 (validation in API route handler)", async () => {
    const { POST } = await import("../src/app/api/transfers/route");

    // Amount = 0
    const req0 = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceWalletId: "wallet-a",
        destinationAddress: "0xrecipient",
        amount: "0",
      }),
    });
    const res0 = await POST(req0);
    const json0 = await res0.json();
    expect(res0.status).toBe(400);
    expect(json0.error).toBe("amount must be greater than 0");

    // Amount negative
    const reqNeg = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceWalletId: "wallet-a",
        destinationAddress: "0xrecipient",
        amount: "-5",
      }),
    });
    const resNeg = await POST(reqNeg);
    const jsonNeg = await resNeg.json();
    expect(resNeg.status).toBe(400);
    expect(jsonNeg.error).toBe("amount must be greater than 0");
  });

  it("rejects same sender and recipient (address-based check)", async () => {
    // Mock getWallet call (used by route handler to resolve wallet address)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          wallet: {
            id: "wallet-a",
            address: "0xabcdef123456",
            blockchain: "ARC-TESTNET",
            state: "LIVE",
            walletSetId: "wset-1",
            custodyType: "DEVELOPER_CONTROLLED",
          },
        },
      }),
    });

    const { POST } = await import("../src/app/api/transfers/route");

    const req = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceWalletId: "wallet-a",
        destinationAddress: "0xabcdef123456",
        amount: "10",
      }),
    });
    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error).toBe("Sender and recipient must be different wallets");
  });

  it("rejects missing required fields", async () => {
    const { POST } = await import("../src/app/api/transfers/route");

    // Missing sourceWalletId
    const req1 = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destinationAddress: "0xabc", amount: "10" }),
    });
    const res1 = await POST(req1);
    expect(res1.status).toBe(400);

    // Missing destinationAddress
    const req2 = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceWalletId: "wallet-a", amount: "10" }),
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(400);

    // Missing amount
    const req3 = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceWalletId: "wallet-a",
        destinationAddress: "0xabc",
      }),
    });
    const res3 = await POST(req3);
    expect(res3.status).toBe(400);
  });

  it("handles Circle API error response", async () => {
    // Mock: entity public key endpoint (called by encryptEntitySecret)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          publicKey:
            "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----",
        },
      }),
    });
    // Mock: transfer API fails
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: { code: 400, message: "Insufficient balance" },
      }),
    });

    const { createTransfer } = await import("../src/lib/circle");
    const result = await createTransfer({
      sourceWalletId: "wallet-sender",
      destinationAddress: "0xrecipient",
      amount: "999999",
      tokenId: "usdc-token-uuid-123",
    });

    expect(result.error?.message).toBe("Insufficient balance");
  });
});
