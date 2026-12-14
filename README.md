# NextVisit

**Digital loyalty cards in two minutes.**

NextVisit is a Next.js App Router micro-SaaS for creating, distributing, and stamping Apple Wallet and Google Wallet digital loyalty stamp cards—with zero customer app downloads.

## Features

- **2-Minute Card Builder (`/start`):** Interactive card selector and live 3D holographic Apple/Google Wallet pass customizer (shop name, brand color, logo upload to Supabase Storage `shop-logos`, stamp count, and reward title).
- **Merchant Dashboard (`/dashboard`):** Live enrollment metrics, downloadable/printable counter enrollment QR code (`/join/[programId]`), quick-edit card settings, and per-customer stamp & redemption tracking.
- **Customer Enrollment (`/join/[programId]`):** Mobile-first branded enrollment page issuing QR passes with **Add to Apple Wallet** (`.pkpass` / `shareUrl`) and **Save to Google Wallet** (`googleSaveUrl`) via WalletWallet (`https://api.walletwallet.dev`) or `MOCK_WALLET_MODE=true`.
- **Staff QR Scanner (`/scan`):** Camera QR scanner (`html5-qrcode`) plus manual member code/phone lookup, `+1 Stamp`, and `Redeem Reward` actions with lock-screen pass updates.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.local.example` to `.env.local` and add your Supabase and WalletWallet credentials:

```bash
cp .env.local.example .env.local
```

3. Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
