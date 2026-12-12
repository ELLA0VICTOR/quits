# Quits

Quits is a native Android app for splitting a bill. The organizer makes a QR code for equal shares. Friends scan it, see the amount in their own currency, and pay through their Solana wallet. The organizer sees each confirmed payment on the bill.

[Download the signed Android APK](https://github.com/ELLA0VICTOR/quits/releases/download/v0.4.0/quits-v0.4.0.apk) · [Release notes](https://github.com/ELLA0VICTOR/quits/releases/tag/v0.4.0)

## Judge path

1. Install [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) on an Android emulator, then install the Quits APK.
2. Open Quits, leave the network on **Devnet**, and connect Fake Wallet.
3. Select **Airdrop 1 Devnet SOL**. If the public RPC declines the request, select **Open Solana Faucet**. Quits copies your public address for you to paste into the faucet. Return to Quits and refresh your balance when the airdrop lands.
4. Open **Scan to pay**, paste the demo link, and select **Open bill link**. Review the amount, then approve the transaction and send it to Devnet in Fake Wallet. Quits shows the confirmed receipt and an Explorer link.

**Devnet demo bill link**

```text
quits://bill?d=eyJ2IjoxLCJpZCI6Ii1oRFNfemRfIiwidG8iOiJ4N1UxQThtNXBUMWJVRzNTelVxNVJ1N0VldXo4clFDejhHOWFKTXlXY3ZGIiwibmV0IjoiZGV2bmV0IiwidG90YWwiOiIyIiwiY3VyIjoidXNkIiwibiI6MjAsInNldHRsZSI6IlNPTCJ9
```

To watch a payment on a second device, create a Devnet bill there and scan its QR or copy its link to the payer. Enable payment alerts on the organizer bill screen to get a local Android notification as the tracker finds a payment. Alerts depend on the bill screen polling while open or briefly backgrounded.

## How CoinGecko API is used

- Supported currencies and live rates drive the split, the payer's local-currency display, and the Devnet SOL amount. USD bills settled in USDC use the nominal share for exact settlement.
- On mainnet, Quits prices the payer's holdings, excludes balances and pools that are too small for the share, and ranks the remaining tokens by settlement preference, available unrealized profit/loss, and liquidity. Each priced card shows when the proxy fetched its market data.
- The Worker holds the CoinGecko key as a secret and serves allowlisted, cached requests. Quits uses CoinGecko's token data to resolve the SKR mint when the organizer chooses SKR.

[Data by CoinGecko API](https://www.coingecko.com/en/api) · [API verification and transaction evidence](docs/api-notes.md)

## How Solana Mobile is used

Quits uses the official Expo template and Mobile Wallet Adapter for wallet connection and signing. Devnet payments transfer SOL and include a bill memo. Mainnet payments compose the Jupiter swap, settlement instructions, and memo into one signed transaction. The organizer checks the wallet and settlement token-account feeds for confirmed payments.

## Screenshots

<img src="docs/screenshots/pay-v0.4.png" alt="Pay screen with the live token ranking and CoinGecko fetch time" width="320"> <img src="docs/screenshots/receipt-v0.4.png" alt="Mainnet receipt for the verified SKR payment" width="320">

## Local setup

Install Node.js and the Android SDK, and start an emulator with Fake Wallet installed.

```sh
cd app
npm ci
npx expo run:android
```

The app uses the deployed Quits proxy by default. To run your own proxy, use the variable name in [.env.example](.env.example) and store your real key as a Wrangler secret. Deploy from the repo root, then point the app's `app/src/features/bills/market.ts` at your Worker URL.

```sh
npx wrangler deploy --config proxy/wrangler.jsonc
npx wrangler secret put COINGECKO_API_KEY --config proxy/wrangler.jsonc
```

## Landing site

For local development, run `npm ci` and `npm run dev` in `web/`. For Vercel, import this repository and select **web** as the Root Directory. Use the **Vite** framework preset, `npm run build` as the Build Command, and `dist` as the Output Directory. The landing site uses public links and requires no environment variables.
