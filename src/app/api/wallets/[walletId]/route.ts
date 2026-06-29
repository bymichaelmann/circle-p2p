import { NextRequest, NextResponse } from "next/server";
import { getWallet, getWalletBalances } from "@/lib/circle";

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

    const [walletResult, balancesResult] = await Promise.all([
      getWallet(walletId),
      getWalletBalances(walletId),
    ]);

    if (walletResult.error) {
      return NextResponse.json(
        { error: walletResult.error.message },
        { status: 404 }
      );
    }

    return NextResponse.json({
      wallet: walletResult.data?.wallet,
      tokenBalances: balancesResult.data?.tokenBalances ?? [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
