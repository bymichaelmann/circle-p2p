import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Circle P2P — USDC Payments",
  description:
    "Send and receive USDC peer-to-peer on Arc testnet using Circle Programmable Wallets.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
