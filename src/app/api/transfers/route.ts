import { NextRequest, NextResponse } from "next/server";
import { createTransfer, listTransfers, getWallet } from "@/lib/circle";

/**
 * POST /api/transfers
 * Send USDC from one wallet to another.
 */
export async function POST(request: NextRequest) {
  try {
    let body: {
      sourceWalletId?: string;
      destinationAddress?: string;
      amount?: string;
      tokenId?: string;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const { sourceWalletId, destinationAddress, amount, tokenId } = body;

    // ---- Validation ----

    if (!sourceWalletId || typeof sourceWalletId !== "string") {
      return NextResponse.json(
        { error: "sourceWalletId is required" },
        { status: 400 }
      );
    }

    if (!destinationAddress || typeof destinationAddress !== "string") {
      return NextResponse.json(
        { error: "destinationAddress is required" },
        { status: 400 }
      );
    }

    if (!amount || typeof amount !== "string") {
      return NextResponse.json(
        { error: "amount is required and must be a string" },
        { status: 400 }
      );
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { error: "amount must be greater than 0" },
        { status: 400 }
      );
    }

    // Resolve the source wallet's blockchain address to prevent sending to self
    const walletResult = await getWallet(sourceWalletId);
    if (walletResult.error) {
      return NextResponse.json(
        { error: `Source wallet not found: ${walletResult.error.message}` },
        { status: 404 }
      );
    }
    const sourceAddress = walletResult.data?.wallet?.address;
    if (
      sourceAddress &&
      sourceAddress.toLowerCase() === destinationAddress.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Sender and recipient must be different wallets" },
        { status: 400 }
      );
    }

    // ---- Execute transfer ----

    const result = await createTransfer({
      sourceWalletId,
      destinationAddress,
      amount,
      tokenId: tokenId || "",
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ transfer: result.data?.transfer }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * GET /api/transfers
 * List recent transfers for a wallet.
 * Query param: walletId (required)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const walletId = searchParams.get("walletId");

    if (!walletId) {
      return NextResponse.json(
        { error: "walletId query parameter is required" },
        { status: 400 }
      );
    }

    const result = await listTransfers(walletId);

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ transfers: result.data?.transfers });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
