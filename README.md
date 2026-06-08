# Circle P2P — USDC Payments on Arc Testnet

A peer-to-peer USDC payment app built with **Next.js 14+** (App Router), **TypeScript**, and **Circle Programmable Wallets API**. Create wallets, check balances, send USDC, and view transaction history — all on Arc testnet.

## Features

- ✨ **Create Wallet** — Instantly create a USDC wallet on Arc testnet
- 💰 **Check Balance** — View your USDC balance in real-time
- ✉️ **Send P2P Payment** — Transfer USDC to any blockchain address
- 📜 **Transaction History** — Browse all past transfers with status
- 🎨 **Dark Theme UI** — Clean, responsive Tailwind CSS design

## Prerequisites

- Node.js 18+
- A free [Circle Developer Account](https://console.circle.dev/)
- A Circle API key with Programmable Wallets enabled

## Setup

### 1. Clone and install

```bash
cd circle-p2p
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Circle API key:

```env
CIRCLE_API_KEY=your_circle_api_key_here
CHAIN=ARC-TEST
```

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Run tests

```bash
npm test
```

## Project Structure

```
circle-p2p/
├── .env.example              # Environment variable template
├── README.md                 # Project documentation
├── DEMO.md                   # Demo walkthrough for reviewers
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── vitest.config.ts
├── __tests__/
│   ├── wallets.test.ts       # Wallet creation + API shape tests
│   └── transfers.test.ts     # Transfer validation + error handling tests
└── src/
    ├── app/
    │   ├── layout.tsx         # Root layout with metadata
    │   ├── globals.css        # Tailwind + custom component classes
    │   ├── page.tsx           # Landing page (create/connect wallet)
    │   ├── dashboard/
    │   │   └── page.tsx       # Dashboard (balance, send, recent txs)
    │   ├── history/
    │   │   └── page.tsx       # Full transaction history table
    │   └── api/
    │       ├── wallets/
    │       │   ├── route.ts            # POST /api/wallets — create wallet
    │       │   └── [walletId]/
    │       │       └── route.ts        # GET /api/wallets/:id — get wallet
    │       └── transfers/
    │           └── route.ts            # POST/GET /api/transfers
    └── lib/
        └── circle.ts          # Circle API client (all external calls)
```

## API Routes

| Method | Route                  | Description                 |
|--------|------------------------|-----------------------------|
| POST   | `/api/wallets`         | Create a new USDC wallet    |
| GET    | `/api/wallets/[id]`    | Get wallet details + balance |
| POST   | `/api/transfers`       | Send USDC to another wallet |
| GET    | `/api/transfers`       | List transfers for a wallet |

## Circle Integration

All Circle API calls are centralized in **`src/lib/circle.ts`**, which wraps:

- `POST /v1/wallets` — Wallet creation
- `GET /v1/wallets/{walletId}` — Wallet details + balances
- `POST /v1/transfers` — Send USDC transfer
- `GET /v1/transfers` — List transfers

The app uses **USDC** on **ARC-TEST** chain. API keys are never exposed to the client — all calls go through Next.js server-side API routes.

## Testing

Tests use **Vitest** with mocked Circle API calls (`vi.fn()` on `fetch`):

- `wallets.test.ts` — Validates wallet creation request shape, walletSetId handling, API errors, missing API key
- `transfers.test.ts` — Validates transfer request shape, amount > 0, different wallets, missing fields, API errors

```bash
npm test          # Run once
npm run test:watch  # Watch mode
```
