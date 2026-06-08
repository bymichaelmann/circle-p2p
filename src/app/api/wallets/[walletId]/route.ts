import { NextRequest, NextResponse } from "next/server";
import { getWallet } from "@/lib/circle";

/**
 * GET /api/wallets/[walletId]
 * Get wallet details including USDC balance.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { walletId: string } }
) {
  try {
    const { walletId } = params;

    if (!walletId || walletId.length < 10) {
      return NextResponse.json(
        { error: "Invalid wallet ID" },
        { status: 400 }
      );
    }

    const result = await getWallet(walletId);

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 404 }
      );
    }

    return NextResponse.json({ wallet: result.data?.wallet });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
