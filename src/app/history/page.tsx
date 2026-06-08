"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Transfer {
  id: string;
  sourceWalletId: string;
  destinationAddress: string;
  amount: { amount: string; currency: string };
  state: "PENDING" | "COMPLETE" | "FAILED";
  transactionHash?: string;
  createDate: string;
}

export default function HistoryPage() {
  const router = useRouter();
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const walletId = localStorage.getItem("walletId");
    if (!walletId) {
      router.push("/");
      return;
    }

    async function load() {
      try {
        const res = await fetch(`/api/transfers?walletId=${walletId}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to fetch history");
        setTransfers(json.transfers || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load transaction history"
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [router]);

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function stateBadge(state: string) {
    const colors: Record<string, string> = {
      COMPLETE: "bg-positive/10 text-positive",
      FAILED: "bg-danger/10 text-danger",
      PENDING: "bg-warning/10 text-warning",
    };
    return colors[state] || "bg-gray-500/10 text-gray-400";
  }

  function shortId(id: string) {
    if (id.length <= 16) return id;
    return `${id.slice(0, 10)}…${id.slice(-6)}`;
  }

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
          <p className="text-sm text-gray-400">Loading history…</p>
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
        <Link href="/dashboard" className="btn-ghost">
          ← Back to Dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Transaction History
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {transfers.length} transaction{transfers.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/dashboard" className="btn-ghost text-xs">
          ← Back to Dashboard
        </Link>
      </header>

      {/* Table */}
      {transfers.length === 0 ? (
        <div className="card py-16 text-center">
          <svg
            className="mx-auto mb-4 h-12 w-12 text-gray-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
          <p className="text-sm text-gray-500">No transactions found.</p>
          <Link
            href="/dashboard"
            className="mt-4 inline-block text-xs text-accent hover:text-accent-glow"
          >
            Send USDC from Dashboard →
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/5">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-surface-light/50">
                <th className="px-4 py-3 font-medium text-gray-400">Date</th>
                <th className="px-4 py-3 font-medium text-gray-400">
                  Destination
                </th>
                <th className="px-4 py-3 font-medium text-gray-400">
                  Amount
                </th>
                <th className="px-4 py-3 font-medium text-gray-400">Status</th>
                <th className="px-4 py-3 font-medium text-gray-400">TX Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {transfers.map((t) => (
                <tr
                  key={t.id}
                  className="transition-colors hover:bg-white/[0.02]"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-gray-300">
                    {formatDate(t.createDate)}
                  </td>
                  <td className="max-w-[160px] truncate px-4 py-3 font-mono text-xs text-gray-400">
                    {shortId(t.destinationAddress)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-white">
                    {t.amount.amount} USDC
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${stateBadge(t.state)}`}
                    >
                      {t.state}
                    </span>
                  </td>
                  <td className="max-w-[120px] truncate px-4 py-3 font-mono text-xs text-gray-500">
                    {t.transactionHash ? shortId(t.transactionHash) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
