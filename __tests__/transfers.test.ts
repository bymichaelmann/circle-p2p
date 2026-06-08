import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock crypto.randomUUID
vi.stubGlobal("crypto", {
  randomUUID: () => "test-uuid-456",
});

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("Transfer validation (lib/circle)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CIRCLE_API_KEY = "test-api-key";
    process.env.CHAIN = "ARC-TEST";
  });

  it("sends correct transfer request to Circle API", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          transfer: {
            id: "transfer-001",
            sourceWalletId: "wallet-sender",
            destinationAddress: "0xrecipient123",
            amount: { amount: "10.00", currency: "USD" },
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
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.circle.com/v1/transfers");
    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer test-api-key");

    const body = JSON.parse(options.body);
    expect(body.idempotencyKey).toBe("test-uuid-456");
    expect(body.source).toEqual({ type: "WALLET", id: "wallet-sender" });
    expect(body.destination).toEqual({
      type: "ADDRESS",
      address: "0xrecipient123",
    });
    expect(body.amount).toEqual({ amount: "10.00", currency: "USD" });
    expect(body.tokenId).toBe("USDC");

    expect(result.data?.transfer.id).toBe("transfer-001");
    expect(result.data?.transfer.state).toBe("PENDING");
  });

  it("rejects amount <= 0 (validation in API route handler)", async () => {
    // We test the route handler validation logic directly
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

  it("rejects same sender and recipient", async () => {
    const { POST } = await import("../src/app/api/transfers/route");

    const req = new NextRequest("http://localhost/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceWalletId: "wallet-a",
        destinationAddress: "wallet-a",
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
    });

    expect(result.error?.message).toBe("Insufficient balance");
  });
});
