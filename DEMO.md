# Demo Walkthrough — Circle P2P

> **Prerequisite**: Ensure you have a Circle API key with Programmable Wallets (W3S) access, and an entity secret set in `CIRCLE_ENTITY_SECRET`.

---

## Step 1 — Start the App

```bash
cd circle-p2p
npm install
cat > .env.local <<EOF
CIRCLE_API_KEY=your_key_here
CIRCLE_ENTITY_SECRET=your_entity_secret_here
CHAIN=ARC-TESTNET
EOF
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Step 2 — Create a Wallet

1. On the landing page, click **Create New Wallet**
2. The app calls `POST /api/wallets` → Circle `POST /v1/w3s/developer/wallets` which creates a new developer-controlled USDC wallet on ARC-TESTNET using entitySecretCiphertext
3. You are redirected to the **Dashboard**

**What to observe:**
- The wallet ID and address are stored in localStorage
- The balance shows **0 USDC**

---

## Step 3 — Fund the Wallet (Test USDC)

Circle provides a test mint function for ARC-TESTNET. You can fund your wallet by:

1. Get your wallet address from the dashboard (copy with the **Copy address** button)
2. Use Circle's test USDC faucet or the `POST /v1/w3s/developer/transactions/transfer` endpoint with a mint request
3. Click **Refresh** on the dashboard to see your updated balance

> The dashboard displays the wallet address which can be copied with the "Copy address" button.

---

## Step 4 — Send USDC

1. In the **Send USDC** form, enter a recipient address
2. Enter an amount (e.g., `10`)
3. Click **Send USDC**
4. The app calls `POST /api/transfers` → Circle `POST /v1/w3s/developer/transactions/transfer` with entitySecretCiphertext

**Validation in action:**
- **Empty recipient** → error: "Recipient address is required"
- **Amount 0 or negative** → error: "amount must be greater than 0"
- **Same sender/recipient** → server resolves the source wallet's blockchain address and compares it to the destination address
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
| **Circle calls** | Centralized in `src/lib/circle.ts` — W3S Developer-Controlled Wallets API |
| **Entity Secret** | Encrypted per-request using RSA-OAEP with SHA-256 via Web Crypto API |
| **State** | localStorage (no DB needed for MVP) |
| **UI** | Tailwind CSS dark theme with custom color tokens |
| **Testing** | Vitest with mocked fetch — no real API key needed |
| **Chain** | ARC-TESTNET (USDC) |

---

## Running Tests

```bash
npm test
```

Tests validate:
- Wallet creation request shape (correct W3S endpoint, entitySecretCiphertext, chain)
- Transfer request shape (amounts array, tokenId, entitySecretCiphertext, no currency field)
- Transfer validation (amount > 0, address-based self-send check, missing fields)
- Error handling (API errors, missing API key, missing entity secret)
