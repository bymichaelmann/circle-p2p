"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LandingPage() {
  const router = useRouter();
  const [walletIdInput, setWalletIdInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/wallets", { method: "POST" });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Failed to create wallet");
      }

      const wallet = json.wallet;
      localStorage.setItem("walletId", wallet.id);
      localStorage.setItem("walletAddress", wallet.address);
      localStorage.setItem("walletData", JSON.stringify(wallet));
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setCreating(false);
    }
  }

  function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = walletIdInput.trim();
    if (!trimmed) {
      setError("Please enter a wallet ID");
      return;
    }

    localStorage.setItem("walletId", trimmed);
    router.push("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 ring-1 ring-accent/20">
            <svg
              className="h-8 w-8 text-accent"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Circle P2P
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Send and receive USDC peer-to-peer on Arc testnet
          </p>
        </div>

        {/* Actions */}
        <div className="card space-y-6">
          {/* Create wallet */}
          <button
            onClick={handleCreate}
            disabled={creating}
            className="btn-primary w-full"
          >
            {creating ? (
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
                Creating wallet…
              </span>
            ) : (
              "✨ Create New Wallet"
            )}
          </button>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface-light px-2 text-gray-500">
                or connect existing
              </span>
            </div>
          </div>

          {/* Connect form */}
          <form onSubmit={handleConnect} className="space-y-4">
            <div>
              <label htmlFor="walletId" className="label">
                Wallet ID
              </label>
              <input
                id="walletId"
                type="text"
                value={walletIdInput}
                onChange={(e) => setWalletIdInput(e.target.value)}
                placeholder="Enter your wallet ID"
                className="input"
              />
            </div>
            <button type="submit" className="btn-ghost w-full">
              🔗 Connect Wallet
            </button>
          </form>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-600">
          Powered by Circle Programmable Wallets · USDC on Arc testnet
        </p>
      </div>
    </main>
  );
}
