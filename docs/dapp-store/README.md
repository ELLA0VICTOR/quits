# dApp Store listing kit

Everything the [Solana dApp Store Publisher Portal](https://publish.solanamobile.com) asks for when adding Quits, checked against the [submission guide](https://docs.solanamobile.com/dapp-store/submit-new-app) and [listing guidelines](https://docs.solanamobile.com/dapp-store/listing-page-guidelines).

## APK

| Requirement | Quits |
|---|---|
| Release-signed APK, not a debug build | Signed with the Quits release key, `CN=Quits Android Release`, certificate SHA-256 `DE:6A:AB:23:…:48:42:45` |
| APK, not an AAB | `assembleRelease` APK from the GitHub release |
| Supports `arm64-v8a` | Ships `arm64-v8a` and `x86_64` |
| Unique package name that never changes | `com.ellavictor.quits` (from v0.5.5) |
| Higher `versionCode` on every update | v0.5.5 is `versionCode` 10 |

## Listing

| Field | Value |
|---|---|
| App name (max 25) | Quits |
| Short description (max 50) | Split the bill, pay with whatever you hold |
| Icon, 512×512, no transparency | [icon-512.png](icon-512.png) |
| Banner, 1200×600 | [banner-1200x600.png](banner-1200x600.png) |
| Screenshots, 4–8, same size | [1](screenshot-1.png) · [2](screenshot-2.png) · [3](screenshot-3.png) · [4](screenshot-4.png), all 1350×2400 |
| Website | https://quits-on-solana.vercel.app |
| Privacy policy | https://quits-on-solana.vercel.app/privacy.html ([source](../../web/public/privacy.html)) |
| Terms of use | https://quits-on-solana.vercel.app/terms.html ([source](../../web/public/terms.html)) |
| Support | https://github.com/ELLA0VICTOR/quits/issues |

### Long description

Split a bill at the table and settle it on Solana in one signature.

The person who paid enters the total in their own currency, sets how many people are splitting, and picks what they want back: USDC or SKR. Quits shows a QR code. Each friend scans it, sees their share in their own currency, and pays with whatever token they already hold.

Quits ranks your tokens using CoinGecko data: live price, how fresh that price is, pool liquidity, and your profit or loss on each. It warns you before you pay with a token at a loss. When you pay with a different token, Jupiter swaps it in the same transaction, so the organizer receives exactly the amount they asked for.

The organizer's bill fills in live as each share lands, with a notification for every payment.

Non-custodial: every payment is a transaction you review and sign in your own wallet through Mobile Wallet Adapter. Market data by CoinGecko API.

## Publishing steps

1. Sign in at https://publish.solanamobile.com and connect the publisher wallet (the same one used for earlier apps).
2. Add a new dApp with the fields above. Saving mints the App NFT.
3. New Version: upload the signed APK from the GitHub release, write "What's New", submit, and approve the signing transactions.
4. Review takes a few business days.

Every update must be signed with the same release keystore. Keep it backed up outside the repository.
