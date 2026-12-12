# Quits: build spec

Long Tail 2026 hackathon, Seeker Mobile Apps track (Solana Mobile x CoinGecko).
Submission deadline: **Tuesday Dec 15, 23:59 UTC** (Wed Dec 16, 00:59 WAT).

> Split the bill. Pay your share in your own currency, with whatever token you hold. Call it quits.

This file is the single source of truth for the build. Read all of it before writing code. Section 2 (rules) overrides everything else, including your own judgment about what would be "better".

---

## 1. Product in one paragraph

A group shares a cost: dinner, an Airbnb, a cab at a conference. One person paid. They open Quits, enter the total in their own currency (e.g. NGN 120,000), set how many people are splitting it, and pick what they want to receive (USDC or SKR on mainnet, SOL on devnet). Their phone shows a QR code (and, as a stretch goal, acts as an NFC tag). Each friend scans it with Quits, sees their share in **their own** currency, and gets a ranked suggestion of **which token to pay with**, based on CoinGecko data: live price, price freshness, pool liquidity and (if available) their profit or loss on each token. They pay with one signature through Mobile Wallet Adapter. The organizer's bill screen fills in live as each share lands, with a notification for each payment.

The CoinGecko data is the decision engine, not decoration: it sets the amount each person owes across currencies, and it decides which token is safe and sensible to spend.

---

## 2. Hackathon rules: hard constraints (do not break any of these)

These come straight from the official listing. Breaking any one of them removes the entry from prizes.

### Must do
1. **Start from an official template.** Scaffold with `npx solana-mobile@latest create` and pick the **Expo (React Native) template with Mobile Wallet Adapter** from templates.solanamobile.com. Do not hand-roll a project from scratch. Keep the template's MWA wiring.
2. **Native Android app only.** Expo / React Native. No WebView-wrapped app, no PWA, no Bubblewrap, no Solana Mobile webshell. No screen may be a WebView showing a website.
3. **Working wallet flow.** The app must connect and sign through Mobile Wallet Adapter (Seeker Connect optional). **Before writing any feature code, prove connect + sign works with Fake Wallet on an emulator.** This is a gate: do not start phase 2 until it passes.
4. **CoinGecko at the core and attributed.** Every screen that shows CoinGecko data shows **"Data by CoinGecko API"** linking to `https://www.coingecko.com/en/api`, following the attribution guide at `https://brand.coingecko.com/`. This includes the pay screen, the bill screen, and any price/rate display.
5. **API key never in the APK or repo.** All CoinGecko calls go through our own proxy (section 6). The app never sees the key. No key in `app.json`, `.env` bundled into the app, `EXPO_PUBLIC_*` variables, source code, git history, screenshots, logs or README. Only a placeholder `.env.example` is committed.
6. **Deployed and working** against devnet (judge path) and mainnet (video path). See section 4.
7. **Built during the hackathon.** This is a new project started Dec 11. Do not import code from older projects.
8. **README** must contain: setup steps, `.env.example` (placeholders only), a "How CoinGecko API is used" section, a "How Solana Mobile is used" section, 2 to 4 screenshots or GIFs, and the APK link (GitHub release).
9. **Installable APK** published as a GitHub release and linked from the README.

### Must not
- No fabricated data, mock prices, hardcoded rates or unlabelled fixtures shown as live data. If a call fails, show an error or a clearly labelled stale value with its timestamp. Never silently substitute numbers.
- No claimed integration that is not in working code. Don't write "uses X" in the README unless the flow runs.
- No "template with a new skin". The product logic (bills, conversion, token ranking, payment tracking) must be real.
- No secrets anywhere in the client. This includes RPC provider keys: route keyed RPC through the proxy too, or use public RPC.
- Don't break the clean-install path: a judge installs the APK on a fresh emulator with Fake Wallet and must be able to connect, scan a bill and sign a payment with no setup beyond what the app does for them.

---

## 3. Tooling setup (do this first)

### Codex
```
npx skills add solana-mobile/solana-mobile-skills -g -y
npx skills add coingecko/skills -g -y
```
Add the CoinGecko MCP servers to `~/.codex/config.toml` if your Codex version supports remote (HTTP) MCP servers:
```
[mcp_servers.coingecko-docs]
url = "https://docs.coingecko.com/mcp"

[mcp_servers.coingecko]
url = "https://mcp.pro-api.coingecko.com/mcp"
```
If your version doesn't support HTTP MCP servers, skip this. The CoinGecko skill plus the docs at `https://docs.coingecko.com` are enough. Never paste the API key into the MCP config or any file in the repo.

### Claude Code (if switching)
```
npx skills add solana-mobile/solana-mobile-skills -g -y
npx skills add coingecko/skills -g -y
claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp
claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp
```

### Verify before relying on anything
For every CoinGecko endpoint and every Solana Mobile API this spec names: **confirm the exact path, parameters and response fields against the official docs (via the skills/MCP) before coding against it**, then run a real call through the proxy and save the raw response shape in `docs/api-notes.md`. Where this spec says "VERIFY", it means the detail is not yet confirmed. Do not guess it.

---

## 4. Networks: two modes in one app

A toggle on the connect screen, **devnet by default**, persisted locally.

| | Devnet (judge path) | Mainnet (demo video path) |
|---|---|---|
| Who uses it | Judges with Fake Wallet on an emulator | Kole recording the video with real small amounts |
| Payment | Direct SOL transfer, no swap | Jupiter swap from any token, recipient gets exact USDC (or SKR) |
| Funds | App offers a devnet airdrop button (`requestAirdrop`, 1 SOL). If the RPC declines the request, use the app's link to `https://faucet.solana.com`. Solana's public RPC has retired this method. | Payer's own funds (tests use $1 to $3 shares) |
| Prices | CoinGecko **mainnet market data**, labelled "Reference rate: mainnet market data" | CoinGecko mainnet data |
| Token ranking | Shown, labelled as using the payer's **mainnet** holdings if they choose to enter a mainnet address to preview, otherwise ranks SOL only with the reason "devnet: SOL only" | Full ranking of the payer's holdings |
| Seeker Genesis Token badge | Read-only check on mainnet for the connected address | Same |

There is **no custom on-chain program**. Nothing to deploy on-chain. Only existing programs: System, SPL Token, Associated Token Account, Memo, Jupiter.

---

## 5. How a bill works (no database needed)

### Bill payload (encoded in the QR)
A Solana Pay–style or custom URI, e.g. `quits://bill?d=<base64url(JSON)>`:
```
{
  "v": 1,
  "id": "<8-char random id>",
  "to": "<organizer pubkey>",
  "net": "devnet" | "mainnet",
  "total": "120000",
  "cur": "ngn",
  "n": 4,
  "settle": "SOL" | "USDC" | "SKR",
  "note": "Dinner at Nok"   // optional, max 40 chars
}
```
- Equal shares only in v1: `share = total / n` in the organizer's currency.
- Sign nothing to create a bill. Creating a bill is local.
- New links include the bill's `issuedAt` time in Unix milliseconds to bound payment history lookups. Earlier links still work.

### Payment tagging
Every payment transaction includes a **Memo program instruction**: `quits:<id>`. That is how the organizer's phone knows which payments belong to the bill.

### Payment tracking (organizer side)
Poll `getSignaturesForAddress(organizer)` every 5 seconds while the bill screen is open (and on app resume), fetch new transactions, parse memos matching `quits:<id>`, and record payer pubkey, amount received and signature. Show each as a row: payer (short address + SGT badge if verified), amount, time, explorer link.

On mainnet USDC/SKR settlement, the memo goes in the same transaction as the swap. Track against the organizer's address, and also the organizer's token ATA if the signatures for the ATA aren't returned under the owner address. VERIFY which address the signatures appear under, and handle both.

Notifications: use `expo-notifications` **local** notifications fired by the poll ("Ada paid her share: 30,000 NGN"). No FCM in v1. Be honest in the README: notifications fire while the app is open or recently backgrounded.

---

## 6. CoinGecko proxy (backend)

A tiny server we control, holding the key as a secret.

- **Host:** Cloudflare Workers (free) with the key stored via `wrangler secret put COINGECKO_API_KEY`. (Render or Vercel are fine alternatives, as long as the key is a platform secret.)
- **Base:** `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. (VERIFY the Analyst plan uses the pro base URL and header.)
- **Allowlist only.** The proxy exposes our own small routes, not a generic pass-through. Reject anything else.
- **Cache** responses 30 to 60 s (prices) and 5 min (pools, token info) to protect the 500 RPM limit.
- **Rate-limit** per IP (simple in-memory or KV counter) so a leaked app URL can't drain the plan.
- **Return the upstream timestamp** with every response, so the app can show freshness.

### Routes and the CoinGecko endpoints behind them

| Our route | CoinGecko endpoint | Used for |
|---|---|---|
| `GET /rates?cur=ngn,eur,usd,kes` | `/simple/price?ids=usd-coin,solana,seeker&vs_currencies=...&include_last_updated_at=true` | Converting the share between the organizer's currency, the payer's currency and USDC/SOL/SKR. VERIFY `seeker` is SKR's CoinGecko ID. |
| `GET /currencies` | `/simple/supported_vs_currencies` | The currency picker on "New bill" |
| `GET /token-prices?mints=a,b,c` | `/onchain/simple/networks/solana/token_price/{addresses}` | Live prices for held tokens. Preserve any `last_trade_timestamp` CoinGecko returns and include the proxy's upstream fetch time. |
| `GET /token-pools?mint=a` | `/onchain/networks/solana/tokens/{address}/pools` | Top pool liquidity (`reserve_in_usd`) for the slippage-safety check |
| `GET /wallet-pnl?owner=...` | `/onchain/wallets/{address}/pnl?networks=solana` | Per-token unrealized PnL used in ranking when CoinGecko returns it. If it is unavailable, the ranking says "Profit/loss unavailable". |
| `GET /skr-mint` | `/coins/seeker` → `platforms.solana` | Get SKR's mint address from CoinGecko instead of hardcoding it (VERIFY ID) |
| `GET /rank?owner=...&shareUsdc=...` | Combines the above server-side | Returns the ranked token list with reasons (section 7) |

Conversion rule: **USDC is the bridge.** `shareUsdc = shareInOrganizerCurrency / price(usd-coin in organizer currency)`. A USD bill settled in USDC uses the nominal share directly, so a $1.00 share credits exactly 1.000000 USDC. For display in a different currency, use `shareUsdc * price(usd-coin in payer currency)`. The devnet SOL amount = `shareUsdc / price(solana in usd)`. Show the rate and its timestamp under the amount.

Wallet holdings (mainnet) come from RPC `getParsedTokenAccountsByOwner` (SPL Token and Token-2022) plus native SOL balance, through the proxy if a keyed RPC is used.

---

## 7. Token ranking ("Pay with")

Shown on the pay screen as cards, best first, each with a one-line reason. This is the CoinGecko-driven decision, so make the reasons concrete and honest.

For each token the payer holds on mainnet:
1. **Exclude** if: no CoinGecko price; value held < share × 1.05; top pool `reserve_in_usd` < 20 × share ("Pool too thin for this payment"); or Jupiter quote price impact > 1% (checked when the user taps the card). CoinGecko documents no query flag for a trade timestamp and the Analyst responses omit it, so there is no trade-age exclusion.
2. **Score** the rest:
   - Settle token itself (e.g. USDC when settling in USDC): best, "No swap needed".
   - If PnL is available: tokens in profit rank above tokens at a loss ("You're up 18% on JUP" / "You're down 30% on BONK, paying with it locks in the loss").
   - Then deeper liquidity first.
3. Show for each card: token, amount to pay, USD value, reason, the proxy's upstream fetch time labelled "Price fetched", and CoinGecko attribution. This time records when the proxy received the response.

Never invent PnL. If the PnL call fails, hide the PnL reason and show "Profit/loss unavailable".

---

## 8. Solana transactions

### Devnet payment
One transaction: `SystemProgram.transfer(payer → organizer, lamports)` + `Memo("quits:<id>")`. Signed and sent through MWA `signAndSendTransactions` inside `transact()`. Confirm, then show the receipt with an explorer link (`?cluster=devnet`).

### Mainnet payment (swap into exact USDC/SKR for the organizer)
- Get an **ExactOut** quote from `https://api.jup.ag/swap/v1/quote` for the exact settlement amount. Jupiter offers keyless access at 0.5 requests per second and a free API key plan at 1 request per second.
- Use `/swap-instructions` (not `/swap`) so we can compose one transaction:
  1. `createAssociatedTokenAccountIdempotent` for the organizer's settle-token ATA (payer pays the rent if it doesn't exist),
  2. Jupiter's setup + swap + cleanup instructions with `destinationTokenAccount` = organizer's ATA,
  3. `Memo("quits:<id>")`.
- Build a v0 transaction with Jupiter's address lookup tables. Sign and send through MWA.
- If ExactOut has no route for that token, size an ExactIn swap from the quote with 0.5% headroom. Swap into the payer's settlement ATA and transfer the exact amount to the organizer in the same transaction, leaving any excess with the payer. Only offer the quote if its minimum covers the bill. Show the organizer's exact amount before signing.
- If the payer already holds the settle token, skip Jupiter: plain SPL `transferChecked` + memo.

Always show a confirm sheet before signing: you pay X TOKEN (~ amount in your currency), organizer receives Y USDC, network fee estimate, price timestamp.

### Seeker Genesis Token (bonus)
Read-only check on mainnet whether an address holds the Seeker Genesis Token. **Follow Solana Mobile's official docs or skill for how to verify SGT ownership** (VERIFY the method; don't invent a mint list). Show a "Seeker verified" badge next to the organizer's name on the pay screen, and next to payers on the bill screen.

### SKR (bonus)
"Receive in SKR" option on mainnet bills. SKR mint fetched via the proxy (`/skr-mint`), not hardcoded.

---

## 9. Screens

1. **Connect:** Quits wordmark, network toggle (devnet default), Connect Wallet (MWA). After connect: address, SGT badge (if any), devnet airdrop button in devnet mode.
2. **Home:** two big actions: **New bill** and **Scan to pay**. Below: recent bills (stored locally with AsyncStorage).
3. **New bill:** total amount, currency picker (from `/currencies`, default from device locale), number of people (2 to 20), receive in (SOL on devnet, USDC/SKR on mainnet), optional note. Live preview: "Each person pays NGN 30,000 (≈ 18.42 USDC)" + rate timestamp + attribution.
4. **Bill (organizer):** large QR, share amount, list of payments filling in live, "3 of 4 paid" progress, attribution. Stretch: "Tap to pay" NFC indicator.
5. **Scan:** camera QR scanner (`expo-camera`), with a "paste bill link" fallback for emulators.
6. **Pay (friend):** organizer name/address + SGT badge, note, share in the payer's currency, ranked "Pay with" cards (mainnet) or SOL amount (devnet), confirm sheet, then MWA sign.
7. **Receipt:** paid amount, both currencies, signature + explorer link, "Done".

Design: clean, high-contrast, large touch targets, one primary action per screen. Every screen that shows a price or rate carries the CoinGecko attribution.

---

## 10. NFC (stretch, only after everything else passes)

Phone-to-phone tap requires Host Card Emulation on the organizer's phone (e.g. `react-native-hce` to emulate an NDEF tag holding the bill URI) and `react-native-nfc-manager` on the payer's phone to read it. This needs an Expo **development build / prebuild** (not Expo Go) and real NFC hardware. Emulators have no NFC.

Rules for NFC:
- Behind a feature check: hide it on devices without NFC.
- QR must always remain available and fully working. The judge path is QR.
- Do not let NFC work break the build or the clean-install flow. If it isn't solid by Dec 14 evening, cut it.

---

## 11. Build order (gates: don't move on until the gate passes)

**Phase 0, today, Dec 11:** set up skills/MCP; claim and test the CoinGecko key with one curl from your terminal; scaffold from the official Expo template; run on an Android emulator; install Fake Wallet; **connect + sign a message + send a devnet transaction through MWA.**
Gate: signature confirmed on devnet explorer.

**Phase 1, Dec 12:** deploy the proxy with `/rates`, `/currencies`, `/token-prices`, `/token-pools`; save real responses to `docs/api-notes.md`; New bill → QR; Scan → Pay on devnet with memo; organizer tracking via polling.
Gate: emulator A creates a bill, emulator B (or a pasted link) pays, A shows the payment within 10 s.

**Phase 2, Dec 13:** verify and wire wallet PnL; `/rank`; mainnet holdings; Jupiter ExactOut composed transaction; SGT badge; SKR option.
Gate: a real $1 mainnet payment from a non-USDC token lands as exact USDC at the organizer, with memo, tracked on the bill screen.

**Phase 3, Dec 14:** UI polish, attribution audit on every screen, local notifications, error and empty states, stale-price handling; NFC stretch; README with screenshots; GitHub release with APK.
Gate: the clean-room test below passes.

**Phase 4, Dec 15 (keep this day free):** final clean-room test, record the demo video (≤ 3 min), post progress on X tagging @solanamobile @coingecko_api @superteam, submit on Superteam Earn well before 23:59 UTC.

### Clean-room test (run it exactly like a judge)
1. Fresh Android emulator, never used before.
2. Install Fake Wallet from `https://github.com/solana-mobile/mobile-wallet-adapter/releases`.
3. Install our APK from the GitHub release link in the README (not from a local build).
4. Open Quits → devnet → connect → airdrop → open the demo bill link from the README → pay → see the receipt.
5. On a second device, the bill screen shows the payment.
6. Scan the APK for a credential-shaped CoinGecko key. `unzip -p app-release.apk | strings | grep -E '(^|[^A-Za-z0-9_])CG-[A-Za-z0-9_-]{20,}'` must return nothing. Use the same pattern for the tracked repository and Git history. Report only counts or redacted matches.

---

## 12. Repo layout

```
/app          Expo app (from the official template)
/proxy        Cloudflare Worker (CoinGecko + optional RPC proxy)
/web          Vite and React landing site
/docs         api-notes.md (real response shapes), screenshots/
README.md
.env.example  placeholders only
AGENTS.md     rules for coding agents (points here)
SPEC.md       this file
```
`.gitignore` must include `.env`, `.dev.vars`, `*.keystore`, `credentials.json`.

---

## 13. Demo video (≤ 3 min)

1. 0:00–0:20: hook: "Five friends, four currencies, one bill. Everyone pays in what they hold. Settled in 20 seconds."
2. Organizer creates a NGN bill, QR appears.
3. A friend with a EUR-locale phone scans, sees their share in EUR, sees "Pay with" ranking (JUP up, BONK down and thin pool), pays with JUP in one signature (mainnet).
4. The bill screen fills in live, notification fires, organizer received exact USDC.
5. Show SGT badge and the SKR option.
6. Show the devnet judge path quickly with Fake Wallet.
7. Close on the CoinGecko attribution and what each piece of data decided.

---

## 14. Definition of done

- [ ] Scaffolded from the official template; MWA connect + sign works with Fake Wallet after a clean APK install
- [ ] Devnet bill → scan → pay → tracked, end to end
- [ ] Mainnet swap into exact USDC works with a real small payment
- [ ] CoinGecko data drives the share conversion and the token ranking, with real responses only
- [ ] "Data by CoinGecko API" linked on every screen that shows its data
- [ ] No key in APK, repo, git history, logs or screenshots (grep verified)
- [ ] SGT badge and SKR option working
- [ ] README with all required sections, `.env.example`, 2 to 4 screenshots, APK release link
- [ ] Demo video ≤ 3 min, public link
- [ ] Submitted to the Seeker track only
