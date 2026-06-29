import { NextRequest, NextResponse } from "next/server";
import { createWallet } from "@/lib/circle";

/**
 * POST /api/wallets
 * Create a new USDC wallet on the configured chain (e.g. ARC-TESTNET).
 */
export async function POST(request: NextRequest) {
  try {
    let walletSetId: string | undefined;
    try {
      const body = await request.json();
      walletSetId = body.walletSetId;
    } catch {
      // No body or invalid JSON — create without walletSetId
    }

    const result = await createWallet(walletSetId);

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ wallet: result.data?.wallet }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
