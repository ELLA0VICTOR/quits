<p align="center">
  <img src="docs/design/quits-mark.svg" width="88" height="88" alt="Quits logo" />
</p>

<h1 align="center">Quits</h1>

<p align="center"><strong>Split the bill. Call it quits.</strong></p>

<p align="center">
  Split a bill across currencies, pay from a Solana wallet, and watch each share arrive.<br />
  A native Android app for the Long Tail 2026 Seeker track.
</p>

<p align="center">
  <a href="https://docs.solanamobile.com/"><img src="https://img.shields.io/badge/Solana_Mobile-MWA-9945FF?style=for-the-badge&amp;labelColor=1a120e" alt="Solana Mobile with Mobile Wallet Adapter" /></a>
  <a href="https://expo.dev/"><img src="https://img.shields.io/badge/Expo-Android-ff5a36?style=for-the-badge&amp;logo=expo&amp;labelColor=1a120e" alt="Expo for native Android" /></a>
  <a href="https://www.coingecko.com/en/api"><img src="https://img.shields.io/badge/CoinGecko-Market_Data-8DC63F?style=for-the-badge&amp;labelColor=1a120e" alt="CoinGecko market data" /></a>
  <a href="https://developers.jup.ag/"><img src="https://img.shields.io/badge/Jupiter-Swaps-c7f082?style=for-the-badge&amp;labelColor=1a120e" alt="Jupiter swaps" /></a>
</p>

<p align="center">
  <a href="https://developers.cloudflare.com/workers/"><img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=for-the-badge&amp;logo=cloudflare&amp;labelColor=1a120e" alt="Cloudflare Workers" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-React-646CFF?style=for-the-badge&amp;logo=vite&amp;labelColor=1a120e" alt="Vite and React" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-2b3bff?style=for-the-badge&amp;labelColor=1a120e" alt="Apache 2.0 license" /></a>
</p>

<p align="center">
  <a href="https://youtu.be/qvFZRkh3q8A"><strong>Watch the demo (2:29)</strong></a> ·
  <a href="https://github.com/ELLA0VICTOR/quits/releases/download/v0.5.5/quits-v0.5.5.apk"><strong>Download signed APK</strong></a> ·
  <a href="https://github.com/ELLA0VICTOR/quits/releases/tag/v0.5.5">Release notes</a> ·
  <a href="#judge-path">Try it on Devnet</a> ·
  <a href="#screenshots">Screenshots</a>
</p>

## Judge path

The signed Android release supports `arm64-v8a` and `x86_64`. The judge flow uses Devnet SOL and Fake Wallet.

1. Install [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) on an Android emulator, then install the [Quits APK](https://github.com/ELLA0VICTOR/quits/releases/download/v0.5.5/quits-v0.5.5.apk).
2. Open Quits, leave the network on **Devnet**, and select **Connect wallet**. Authorize Quits in Fake Wallet.
3. Under **Devnet tools**, select **Airdrop SOL**. If the Devnet RPC refuses, select **Faucet**: Quits copies your address and opens the Solana Faucet. Paste it, request Devnet SOL, return to Quits and refresh your balance.
4. Copy the demo link below, open **Scan to pay**, select **Paste**, and Quits opens the bill. Select **Pay $0.10 with SOL**, review the amounts, and select **Sign and pay**.
5. Authorize the transaction in Fake Wallet and send it to **Devnet**. Quits shows a receipt with the confirmed signature and an Explorer link.

**Devnet demo bill**

```text
quits://bill?d=eyJ2IjoxLCJpZCI6InBhcXczaUpmIiwidG8iOiIyWnVOZFBlbTNVeGZqOVpNRXZ4NXJQQmI1d01aM3VvbjVXVXZENmJNcDhRNiIsIm5ldCI6ImRldm5ldCIsInRvdGFsIjoiMiIsImN1ciI6InVzZCIsIm4iOjIwLCJzZXR0bGUiOiJTT0wiLCJub3RlIjoiRGlubmVyLCB0YWJsZSA2IiwiaXNzdWVkQXQiOjE3OTcxMTg0NTc5NDd9
```

To watch payment tracking on two devices, create a Devnet bill on the organizer device and scan its QR or paste its link on the payer device. Keep the organizer's bill open and enable payment alerts to see the update and local notification.

## Contents

- [How Quits works](#how-quits-works)
- [Screenshots](#screenshots)
- [Payment workflow](#payment-workflow)
- [How CoinGecko API is used](#how-coingecko-api-is-used)
- [How Solana Mobile is used](#how-solana-mobile-is-used)
- [dApp Store readiness](#dapp-store-readiness)
- [Local development](#local-development)
- [Proxy and configuration](#proxy-and-configuration)
- [Landing site](#landing-site)
- [Verification](#verification)
- [Scope](#scope)
- [Repository structure](#repository-structure)
- [License](#license)

## How Quits works

An organizer enters the total, currency, number of people, and asset they want to receive. Quits makes an equal-share bill and encodes it in a QR code. Each payer can see the share in their own currency, review the settlement, and sign through their mobile wallet.

| | Devnet | Mainnet |
| --- | --- | --- |
| **Settlement** | Direct SOL transfer | Exact USDC or SKR credit |
| **Paying** | SOL with Fake Wallet | An eligible wallet holding or the settlement token itself |
| **Market data** | CoinGecko mainnet data labelled as a reference rate | CoinGecko conversion, prices, liquidity, and PnL where available |
| **Tracking** | Organizer's wallet address | Organizer's wallet address and settlement token account |

The organizer's share counts as paid. The bill updates when the app finds another confirmed payment with that bill's memo. Android posts a local alert while the bill is open. If Quits is in the background, the bill stops checking and the alert appears when you return to it.

## Screenshots

<table>
  <thead>
    <tr><th>New bill</th><th>Pay with (ranked)</th><th>Organizer bill</th><th>Receipt</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><img src="docs/screenshots/new-bill-v0.5.png" width="200" alt="New bill keypad with a USD 12.80 total split between 2 people, each paying $6.40" /></td>
      <td><img src="docs/screenshots/pay-v0.5.png" width="200" alt="Devnet pay screen with a read-only mainnet ranking preview from live CoinGecko prices and pool liquidity" /></td>
      <td><img src="docs/screenshots/organizer-v0.5.png" width="200" alt="Organizer bill marked paid, 2 of 2 paid, with the bill settled card" /></td>
      <td><img src="docs/screenshots/receipt-v0.5.png" width="200" alt="Devnet receipt showing $6.40 paid in SOL with the transaction signature" /></td>
    </tr>
  </tbody>
</table>

All screens, before and after the redesign: [docs/design/redesign](docs/design/redesign)

## Payment workflow

```mermaid
flowchart LR
    organizer["Organizer<br/>Create an equal-share bill"]
    qr["QR code or<br/>bill link"]
    payer["Payer<br/>Choose currency and token"]
    review["Review amount,<br/>fee, and deposits"]
    wallet["Mobile Wallet Adapter<br/>Authorize and sign"]
    chain["Solana<br/>Settle with the quits memo"]
    tracker["Organizer app<br/>Poll wallet and token-account feeds"]
    alert["Bill progress<br/>and local alert"]
    worker["Cloudflare Worker<br/>Allowlist, cache, rate limit"]
    market["CoinGecko<br/>Rates and token data"]
    jupiter["Jupiter<br/>Mainnet quote and instructions"]

    organizer --> qr --> payer --> review --> wallet --> chain --> tracker --> alert
    payer --> worker --> market
    market --> worker --> payer
    payer --> jupiter --> review

    classDef app fill:#faf6f2,stroke:#7a6b62,color:#1a120e
    classDef pay fill:#fff3ef,stroke:#e2421f,color:#1a120e
    classDef service fill:#e9ebff,stroke:#2b3bff,color:#1a120e
    class organizer,qr,payer,tracker,alert app
    class review,wallet,chain pay
    class worker,market,jupiter service
```

Creating a bill is a local action. Each signed payment carries a `quits:<id>` memo so the organizer can reconcile it against public Solana transaction history.

## How CoinGecko API is used

| Decision | Data used |
| --- | --- |
| Convert a share | Supported currencies and USD rates convert between the organizer's and payer's currencies. A USD share settled in USDC uses its nominal amount. |
| Rank payment tokens | CoinGecko prices value wallet holdings. A token is skipped with its reason when it has no price, the balance is below the share plus 5%, or its top pool holds less than 20 times the share. Wallet PnL orders tokens in profit above tokens at a loss ("You're down 86% on XSI, paying with it locks in the loss"). Without PnL data the screen says "Profit/loss unavailable". |
| Explain price freshness | Each priced card shows when the Worker received the upstream price response. |
| Preview on Devnet | Devnet payments use SOL. The pay screen can also preview the mainnet ranking for any address you enter, read-only. |
| Settle in SKR | The Worker resolves the SKR mint from CoinGecko's token metadata. |

[Data by CoinGecko API](https://www.coingecko.com/en/api) · [Request and response evidence](docs/api-notes.md)

## How Solana Mobile is used

Quits is built from the official Solana Mobile Expo template. **Mobile Wallet Adapter** connects the payer's wallet and signs the reviewed transaction. On Devnet, that transaction contains a SOL transfer and memo. On Mainnet, Quits uses Jupiter's quote and swap instructions to settle the exact share. When the payer taps **Pay with** a token whose Jupiter price impact is above 1%, or that has no route, the card is skipped with that reason. A payer already holding the settlement token can send it directly.

The app checks the Seeker Genesis Token through the official SDK and shows a verified badge when the check is positive. Confirmed receipts link to Solana Explorer.

## dApp Store readiness

Quits is ready to submit to the Solana dApp Store. The [listing kit](docs/dapp-store/README.md) holds the icon, banner, screenshots and listing text, and maps each requirement in the [submission guide](https://docs.solanamobile.com/dapp-store/submit-new-app) to Quits:

- A release-signed APK with `arm64-v8a`, signed with the Quits release key, not a debug key.
- A unique, permanent package name: `com.ellavictor.quits` from v0.5.5. Earlier releases used the Expo default `com.anonymous.app`.
- A [privacy policy](https://quits-on-solana.vercel.app/privacy.html) and [terms of use](https://quits-on-solana.vercel.app/terms.html) on the [landing site](https://quits-on-solana.vercel.app).

## Local development

Install Node.js 24 with npm, Git, a JDK compatible with the Expo Android toolchain, and the Android SDK. Start an emulator or connect an Android device with an MWA wallet installed.

```sh
git clone https://github.com/ELLA0VICTOR/quits.git
cd quits/app
npm ci
npx expo run:android
```

The Android app uses the deployed Quits Worker by default. The landing site runs independently.

| Check | Run |
| --- | --- |
| Android TypeScript | `cd app && npx tsc --noEmit` |
| Android lint | `cd app && npm run lint:check` |
| Landing site build and lint | `cd web && npm ci && npm run build && npm run lint` |

## Proxy and configuration

[`.env.example`](.env.example) lists the Worker variable with a placeholder. Set the real value as a Wrangler secret. Keep signing material and local environment files outside Git.

```sh
# .env.example
COINGECKO_API_KEY=your_coingecko_pro_api_key
```

```sh
npx wrangler deploy --config proxy/wrangler.jsonc
npx wrangler secret put COINGECKO_API_KEY --config proxy/wrangler.jsonc
```

To use your own Worker, update the public base URL in [`app/src/features/bills/market.ts`](app/src/features/bills/market.ts).

| Worker route | Returns |
| --- | --- |
| `GET /rates?cur=ngn,eur,usd` | USDC, SOL, and SKR reference rates and timestamps |
| `GET /currencies` | Supported currency codes |
| `GET /token-prices?mints=…` | Token prices with the upstream fetch time |
| `GET /token-pools?mint=…` | Pool liquidity |
| `GET /wallet-pnl?owner=…` | Wallet PnL, when available |
| `GET /skr-mint` | Solana mint for SKR |

The Worker serves only these routes, caches upstream responses, and rate-limits requests by IP. The Android app and landing site contain no CoinGecko API credentials.

## Landing site

Live at https://quits-on-solana.vercel.app. The Vite build uses React, TypeScript, and Tailwind CSS. [Original design](docs/design/landing.html) · [1440px comparison](docs/design/comparisons/landing-1440.png) · [390px comparison](docs/design/comparisons/landing-390.png)

```sh
cd web
npm ci
npm run dev
```

On Vercel, import this repository and select **`web`** as the Root Directory. Use the **Vite** framework preset, `npm run build` as the Build Command, and `dist` as the Output Directory. The landing site requires no environment variables.

## Verification

| Check | Evidence |
| --- | --- |
| Exact USDC settlement | [Mainnet transaction](https://explorer.solana.com/tx/3bQc6zF3aHrQyYrLP7kf6rzku78ebv5zkz5EZsa3RVtr94dSsG32iWYqPcyVhgGxGvXxFirY3SeTo1kjJL97LXQ1) credited **1.000000 USDC**. |
| Exact SKR settlement | [Mainnet transaction](https://explorer.solana.com/tx/3h2UxUmMLrCvFUVFapGvDqVv4xShGEjndu1CMY3yFvJq822AnGPb8my8qHbjm84XQUyr4pCbSfYvT5RTvRhWWrdV) credited **98.969552 SKR**. |
| SKR in, exact USDC out (v0.5.4, Phantom on a phone) | [Mainnet transaction](https://explorer.solana.com/tx/3JKTJDkiY4NduiYnW453S2kwCrwFZFuaM3NrPEuPc1u8AujF3phAN9wUr9Hn2TiLh5DsAoaun5qYe6nxC8HJz7ky) swapped **60.799385 SKR** through Jupiter and credited the organizer exactly **0.51152 USDC** for an NGN 700.00 share. The organizer's bill settled by itself and Android posted **Payment received**. |
| Clean-install payment (v0.5.0) | [Devnet transaction](https://explorer.solana.com/tx/4gRgsTB73JZsrHC5wzawi1KeFokJRfBpCJy5rV2vfW7NJJAzG7CevJKqzvZfNrqiiopGEG7trhY8ALnPpMQRft3J?cluster=devnet) paid the demo bill from a fresh install, updated the organizer's bill, and triggered the Android notification. |
| Release integrity | [API and release notes](docs/api-notes.md) record APK checksums, credential scans, and clean-room evidence. |

## Scope

- **NFC tap to pay is not included.** QR codes and bill links are the only way to share a bill.
- Payment alerts are local notifications from the organizer's open app. There is no push server.
- The Seeker Genesis Token badge uses Solana Mobile's official check. It has not yet been seen with a wallet that holds an SGT.

## Repository structure

```text
app/                Native Android app and wallet integration
proxy/              Cloudflare Worker for CoinGecko
web/                Vite landing site
docs/design/        Approved design and side-by-side comparisons
docs/screenshots/   Android captures
docs/api-notes.md   API verification, transaction and release evidence
docs/AUDIT.md       Requirement-by-requirement audit with evidence
SPEC.md             Product and verification requirements
LICENSE             Apache License 2.0
```

## License

Quits uses the [Apache License 2.0](LICENSE), matching the [Solana Mobile Expo template license](app/LICENSE). Third-party libraries and bundled fonts retain their own licenses.
