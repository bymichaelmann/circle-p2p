# Demo Walkthrough — Circle P2P


> **Prerequisite**: Ensure you have a Circle API key with Programmable Wallets access set in `CIRCLE_API_KEY`.

---

## Step 1 — Start the App

```bash
cd circle-p2p
npm install
echo "CIRCLE_API_KEY=your_key_here" > .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Step 2 — Create a Wallet

1. On the landing page, click **✨ Create New Wallet**
2. The app calls `POST /api/wallets` → Circle `POST /v1/wallets` which creates a new USDC wallet on Arc testnet
3. You are redirected to the **Dashboard**

**What to observe:**
- The wallet ID and address are stored in localStorage
- The balance shows **0 USDC**

---

## Step 3 — Fund the Wallet (Test USDC)

Circle provides a test mint function for Arc testnet. You can fund your wallet by:

1. Go to [Circle Test USDC Faucet](https://faucet.sandbox.circle.com/) (or use Circle's `POST /v1/transfers` with a mint request)
2. Enter your wallet address (shown on the dashboard)
3. Mint test USDC to your wallet
4. Click **↻ Refresh** on the dashboard to see your updated balance

> The wallet address is displayed in the dashboard card and can be copied with the "Copy address" button.

---

## Step 4 — Send USDC

1. In the **Send USDC** form, enter a recipient address
2. Enter an amount (e.g., `10`)
3. Click **Send USDC**
4. The app calls `POST /api/transfers` → Circle `POST /v1/transfers`

**Validation in action:**
- **Empty recipient** → error: "Recipient address is required"
- **Amount 0 or negative** → error: "amount must be greater than 0"
- **Same sender/recipient** → error: "Sender and recipient must be different wallets"
- **Insufficient balance** → Circle API returns error (displayed in UI)

---

## Step 5 — View Transaction History

After sending, the dashboard shows recent transfers. Click **View full transaction history** (or navigate to `/history`) to see the complete table with:

- Date & time
- Destination address
- Amount
- Status (COMPLETE / FAILED / PENDING)
- Transaction hash

---

## Step 6 — Connect an Existing Wallet

On the landing page, you can also paste a wallet ID directly into the input and click **Connect Wallet** to skip creation and jump straight to the dashboard for any existing wallet.

---

## Architecture Highlights

| Aspect | Implementation |
|---|---|
| **API keys** | Never exposed to client — all calls through Next.js server-side API routes |
| **Circle calls** | Centralized in `src/lib/circle.ts` |
| **State** | localStorage (no DB needed for MVP) |
| **UI** | Tailwind CSS dark theme with custom color tokens |
| **Testing** | Vitest with mocked fetch — no real API key needed |

---

## Running Tests

```bash
npm test
```

Tests validate:
- Wallet creation request shape (correct headers, body, idempotency key)
- Transfer validation (amount > 0, different wallets, missing fields)
- Error handling (API errors, missing API key)
