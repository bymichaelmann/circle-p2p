"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Transfer {
  id: string;
  sourceWalletId: string;
  destinationAddress: string;
  amounts: string[];
  state: "PENDING" | "COMPLETE" | "FAILED";
  transactionHash?: string;
  createDate: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [walletId, setWalletId] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Send form state
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState(false);

  // --------------------------------------------------
  // Data fetching
  // --------------------------------------------------

  const fetchWallet = useCallback(async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/wallets/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to fetch wallet");
      return json;
    } catch (err) {
      throw err;
    }
  }, []);

  const fetchTransfers = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/transfers?walletId=${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to fetch transfers");
      return json.transfers || [];
    } catch {
      return [];
    }
  }, []);

  const loadData = useCallback(async () => {
    const id = localStorage.getItem("walletId");
    if (!id) {
      router.push("/");
      return;
    }

    setWalletId(id);
    setWalletAddress(localStorage.getItem("walletAddress"));

    setLoading(true);
    try {
      const [response, transferList] = await Promise.all([
        fetchWallet(id),
        fetchTransfers(id),
      ]);

      const { wallet, tokenBalances } = response;
      const usdcBalance = tokenBalances?.find(
        (b: { token: { symbol: string } }) => b.token.symbol === "USDC"
      );
      setBalance(usdcBalance?.amount ?? "0");
      setTransfers(transferList);
      localStorage.setItem("walletAddress", wallet.address);
      localStorage.setItem("walletData", JSON.stringify(wallet));
      setWalletAddress(wallet.address);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load wallet data"
      );
    } finally {
      setLoading(false);
    }
  }, [fetchWallet, fetchTransfers, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --------------------------------------------------
  // Send USDC
  // --------------------------------------------------

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSendError(null);
    setSendSuccess(false);

    const trimmedRecipient = recipient.trim();
    const trimmedAmount = amount.trim();

    if (!trimmedRecipient) {
      setSendError("Recipient address is required");
      return;
    }
    if (!trimmedAmount || parseFloat(trimmedAmount) <= 0) {
      setSendError("Amount must be greater than 0");
      return;
    }
    if (
      trimmedRecipient.toLowerCase() === walletAddress?.toLowerCase()
    ) {
      setSendError("Sender and recipient must be different wallets");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceWalletId: walletId,
          destinationAddress: trimmedRecipient,
          amount: trimmedAmount,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Transfer failed");

      setSendSuccess(true);
      setRecipient("");
      setAmount("");

      // Refresh data
      await loadData();
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Transfer failed"
      );
    } finally {
      setSending(false);
    }
  }

  // --------------------------------------------------
  // Disconnect
  // --------------------------------------------------

  function handleDisconnect() {
    localStorage.removeItem("walletId");
    localStorage.removeItem("walletAddress");
    localStorage.removeItem("walletData");
    router.push("/");
  }

  // --------------------------------------------------
  // Format helpers
  // --------------------------------------------------

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function stateColor(state: string) {
    switch (state) {
      case "COMPLETE":
        return "text-positive";
      case "FAILED":
        return "text-danger";
      default:
        return "text-warning";
    }
  }

  function shortId(id: string) {
    return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
  }

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg
            className="h-8 w-8 animate-spin text-accent"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p className="text-sm text-gray-400">Loading wallet…</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
        <div className="rounded-lg bg-danger/10 p-4 text-sm text-danger">
          {error}
        </div>
        <div className="flex gap-3">
          <button onClick={loadData} className="btn-primary">
            Retry
          </button>
          <button onClick={handleDisconnect} className="btn-ghost">
            Disconnect
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="mt-0.5 text-xs text-gray-500">
            Wallet:{" "}
            <span className="font-mono text-gray-400">
              {walletId ? shortId(walletId) : "—"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={loadData} className="btn-ghost text-xs">
            ↻ Refresh
          </button>
          <button onClick={handleDisconnect} className="btn-ghost text-xs">
            Disconnect
          </button>
        </div>
      </header>

      {/* Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Balance + Wallet Info */}
        <div className="space-y-6 lg:col-span-1">
          {/* Balance card */}
          <div className="card">
            <p className="label">USDC Balance</p>
            <p className="text-3xl font-bold text-white">
              {balance !== null
                ? `${parseFloat(balance).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 6,
                  })}`
                : "—"}{" "}
              <span className="text-lg font-normal text-gray-400">USDC</span>
            </p>
            <p className="mt-1 text-xs text-gray-500">Arc testnet</p>
          </div>

          {/* Wallet address card */}
          {walletAddress && (
            <div className="card">
              <p className="label">Wallet Address</p>
              <p className="break-all font-mono text-xs text-gray-300">
                {walletAddress}
              </p>
              <button
                onClick={() => navigator.clipboard.writeText(walletAddress)}
                className="mt-2 text-xs text-accent hover:text-accent-glow"
              >
                Copy address
              </button>
            </div>
          )}

          {/* Quick links */}
          <Link
            href="/history"
            className="card flex items-center justify-between text-sm text-gray-300 transition-colors hover:text-white"
          >
            <span>View full transaction history</span>
            <span className="text-accent">→</span>
          </Link>
        </div>

        {/* Right column: Send form + Recent transactions */}
        <div className="space-y-6 lg:col-span-2">
          {/* Send form */}
          <div className="card">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Send USDC
            </h2>
            <form onSubmit={handleSend} className="space-y-4">
              <div>
                <label htmlFor="recipient" className="label">
                  Recipient Address
                </label>
                <input
                  id="recipient"
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="0x… or wallet address"
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="amount" className="label">
                  Amount (USDC)
                </label>
                <input
                  id="amount"
                  type="number"
                  step="0.000001"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="input"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="btn-primary w-full"
              >
                {sending ? (
                  <span className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Sending…
                  </span>
                ) : (
                  "Send USDC"
                )}
              </button>

              {sendError && (
                <div className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
                  {sendError}
                </div>
              )}
              {sendSuccess && (
                <div className="rounded-lg bg-positive/10 p-3 text-sm text-positive">
                  Transfer initiated successfully!
                </div>
              )}
            </form>
          </div>

          {/* Recent transactions */}
          <div className="card">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Recent Transactions
            </h2>
            {transfers.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No transactions yet. Send some USDC to get started!
              </p>
            ) : (
              <div className="space-y-2">
                {transfers.slice(0, 10).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg bg-surface p-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs text-gray-400">
                        → {shortId(t.destinationAddress)}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {formatDate(t.createDate)}
                      </p>
                    </div>
                    <div className="ml-4 text-right">
                      <p className="font-medium text-white">
                        -{t.amounts[0]} USDC
                      </p>
                      <p className={`text-xs ${stateColor(t.state)}`}>
                        {t.state}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {transfers.length > 10 && (
              <Link
                href="/history"
                className="mt-4 block text-center text-xs text-accent hover:text-accent-glow"
              >
                View all {transfers.length} transactions →
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
