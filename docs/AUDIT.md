# Quits spec audit

Audited 2026-12-12 against `SPEC.md` (sections 2, 5–9 and 14) and the handoff checklist. Each line was checked
against the code and a real run or live response. Earlier reports were not taken on trust. Raw evidence lives in
[`docs/audit/`](audit/), and the scripts that produced it are in [`docs/audit/scripts/`](audit/scripts/).

Status key: **done**, **partial**, **missing**, **cut**. "Fixed" means this audit changed it. Line numbers point
at the code after the audit fixes.

## Section 2: hard rules

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| M1 | Official Expo + MWA template, wiring kept | done | `app/skills-lock.json`, template layout in `app/src/features/{wallet,cluster,tools}`; MWA via `@wallet-ui/react-native-kit` `useMobileWallet()` ([bill.tsx:62](../app/src/app/(wallet)/bill.tsx#L62)) |
| M2 | Native Android only, no WebView | done | No `react-native-webview` in [package.json](../app/package.json); external links open with `Linking.openURL` in the system browser |
| M3 | MWA connect + sign works with Fake Wallet | done | Phase 4 clean-room ([api-notes.md](api-notes.md#phase-4-clean-room-checks)); re-run in this audit, see "Re-test" below |
| M4 | "Data by CoinGecko API" linked on every screen showing its data | done | See the screen list in item 5 below |
| M5 | API key never in APK or repo | done | Credential-shaped scan: APK 0, tracked tree 0, full history 0 (item 10) |
| M6 | Works on devnet and mainnet | done | Devnet [2Wq7iZkD…](https://explorer.solana.com/tx/2Wq7iZkD7k5zQNxoaZWuPBKnjwU8FRdt7KB5DztYXXC1Rhk7vR16EKsASEAJF2TnvUp4DYkV8LeN9c9bA8rqFjEY?cluster=devnet); mainnet USDC [3bQc6zF3…](https://explorer.solana.com/tx/3bQc6zF3aHrQyYrLP7kf6rzku78ebv5zkz5EZsa3RVtr94dSsG32iWYqPcyVhgGxGvXxFirY3SeTo1kjJL97LXQ1), mainnet SKR [3h2UxUmM…](https://explorer.solana.com/tx/3h2UxUmMLrCvFUVFapGvDqVv4xShGEjndu1CMY3yFvJq822AnGPb8my8qHbjm84XQUyr4pCbSfYvT5RTvRhWWrdV) |
| M7 | Built during the hackathon | done | `git log`: 9 commits, first on Dec 11 |
| M8 | README sections | done (fixed) | Item 8 below |
| M9 | APK published as a GitHub release, linked | done | Downloaded `quits-v0.4.0.apk` from the README link; SHA-256 `248317bc…7eb8` matches [api-notes](api-notes.md#phase-4-release-apk) |
| N1 | No fabricated or mock data | done | All amounts come from `/rates`, `/token-prices`, `/token-pools`, `/wallet-pnl`, RPC or Jupiter. Rates older than 10 min block payment with an error ([market.ts:93](../app/src/features/bills/market.ts#L93)) |
| N2 | No claimed integration that doesn't run | done (fixed) | README reviewed line by line. NFC is now stated as cut. `/rank` is not claimed |
| N3 | Not a template reskin | done | Bills, conversion, ranking and tracking live in `app/src/features/bills/` |
| N4 | No client secrets, including RPC keys | done | Public RPC only: `api.devnet.solana.com`, `api.mainnet-beta.solana.com` |
| N5 | Clean-install path works | done | Phase 4 clean-room with the downloaded release APK |

## Section 5: bills

| Requirement | Status | Evidence |
| --- | --- | --- |
| `quits://bill?d=<base64url JSON>` payload, v1 fields, note ≤ 40, `issuedAt` | done | [bill.ts:23-91](../app/src/features/bills/bill.ts#L23) |
| Equal shares, local creation, nothing signed | done | `makeBill` + AsyncStorage ([bill.ts:88-101](../app/src/features/bills/bill.ts#L88)) |
| Memo `quits:<id>` on every payment | done | Devnet [payments.ts:28](../app/src/features/bills/payments.ts#L28), mainnet [mainnet-payment.ts:276](../app/src/features/bills/mainnet-payment.ts#L276) |
| Poll `getSignaturesForAddress` every 5 s while open and on resume | done | [payments.ts:128-162](../app/src/features/bills/payments.ts#L128) |
| Mainnet: track owner and settlement ATA, deduplicate | done | [payments.ts:174-180](../app/src/features/bills/payments.ts#L174); live result in [api-notes](api-notes.md#mainnet-tracker-and-seeker-genesis-token) (ATA matched, owner absent) |
| Row: payer, SGT badge, amount, time, explorer link | done | [organizer.tsx:39-99](../app/src/app/(wallet)/organizer.tsx#L39); screenshot `docs/audit/organizer-devnet.png` |
| Local notification while open or recently backgrounded | done (fixed text) | `expo-notifications`, 15 s background grace ([payments.ts:135](../app/src/features/bills/payments.ts#L135)). The body now names the payer and the share in the organizer's currency ([payment-alerts.ts:54-60](../app/src/features/bills/payment-alerts.ts#L54)) |

## Section 6: proxy

| Requirement | Status | Evidence |
| --- | --- | --- |
| Cloudflare Worker, key as secret | done | [proxy/src/index.mjs:117-128](../proxy/src/index.mjs#L117) reads `env.COINGECKO_API_KEY` |
| Pro base + `x-cg-pro-api-key` | done | [index.mjs:3,128](../proxy/src/index.mjs#L3) |
| Allowlist only | done | `getRoute` returns 404 for anything else ([index.mjs:7-45](../proxy/src/index.mjs#L7)) |
| Cache 45 s prices, 300 s pools/info | done | `ttl` per route |
| Per-IP rate limit | done | Durable Object, 30 req/min ([index.mjs:91-101](../proxy/src/index.mjs#L91)) |
| Upstream timestamp on every response | done | `upstreamTimestamp`, `upstreamTimestampSource`, `upstreamFetchedAt` ([rates-eur-ngn-usd.json](audit/rates-eur-ngn-usd.json)) |
| `/rates`, `/currencies`, `/token-prices`, `/token-pools`, `/wallet-pnl`, `/skr-mint` | done | All live (this audit called each one) |
| `/rank` server route | cut | Ranking runs in the app ([ranking.ts](../app/src/features/bills/ranking.ts)) on the same proxy data. Not claimed in README |
| `/wallet-pnl` coverage | partial | The proxy asks for the default 100 `token_stats` rows. CoinGecko documents `per_page` up to 300 and no token filter, so a token outside a busy wallet's top 100 shows no PnL reason. Fix needs a proxy redeploy, see "Open" |
| USDC as the bridge; USD bill in USDC uses nominal share | done | [market.ts:95-107](../app/src/features/bills/market.ts#L95) |

## Section 7: ranking

| Requirement | Status | Evidence |
| --- | --- | --- |
| Exclude: no CoinGecko price | done | [ranking.ts:123](../app/src/features/bills/ranking.ts#L123). Real: 12 of 16 holdings of `DmxE…95SP7` ([rank-dmx.json](audit/rank-dmx.json)) |
| Exclude: value < share × 1.05 | done | [ranking.ts:124-126](../app/src/features/bills/ranking.ts#L124). Real: `2nMPH9…` worth $0.0172 vs a $1 share ([rank-dmx.json](audit/rank-dmx.json)) |
| Exclude: top pool reserve < 20 × share | done | [ranking.ts:140](../app/src/features/bills/ranking.ts#L140). Real: Agency (`7Vert…pump`) top pool $23,294.86 vs a $1,500 share, held by `CyJw…Crk5`, a PumpSwap pool account, not a person's wallet ([rank-cyjw-1500.json](audit/rank-cyjw-1500.json)). No personal wallet sampled had a token both worth ≥ 1.05× and with pool < 20× the same share |
| Exclude: Jupiter price impact > 1% | done (fixed) | Before: a top-level error, card stayed selectable. Now `TokenExcludedError` ([mainnet-payment.ts:91-94](../app/src/features/bills/mainnet-payment.ts#L91)) marks the card "skip" with the measured impact ([bill.tsx:151-154](../app/src/app/(wallet)/bill.tsx#L151)). Checked when the payer taps **Pay with** that token. Real: `4hyE…aGRAV` for a $20 share returned `priceImpactPct` 0.01835 → skipped as "Jupiter price impact 1.8%, above 1%" ([jupiter-exactin-20usd.jsonl](audit/jupiter-exactin-20usd.jsonl)) |
| `priceImpactPct` unit | done (verified) | Jupiter's docs don't define it. Measured: a 200,000 SOL quote gave 0.0330 with a 3.36% real price drop, so it's a fraction and `> 0.01` means 1% ([jupiter-impact.jsonl](audit/jupiter-impact.jsonl)) |
| Settle token first, "No swap needed" | done | [ranking.ts:127,149](../app/src/features/bills/ranking.ts#L127) |
| PnL: profit above loss, spec wording | done (fixed) | Before: "Up $X in unrealized profit/loss". Now "You're up 8% on STONK" / "You're down 86% on XSI, paying with it locks in the loss", from CoinGecko `unrealized_pnl_usd` (sign) and `average_buy_price_usd` vs current price ([ranking.ts:58-70](../app/src/features/bills/ranking.ts#L58)). Real XSI row in [rank-6hoo-1.json](audit/rank-6hoo-1.json) |
| Never invent PnL; "Profit/loss unavailable" | done | Null or failed PnL hides the reason and shows the label ([bill.tsx:328](../app/src/app/(wallet)/bill.tsx#L328)) |
| Then deeper liquidity first | done | Sort at [ranking.ts:148-154](../app/src/features/bills/ranking.ts#L148) |
| Card: token, amount, USD value, reason, "Price fetched", attribution | done | [bill.tsx:330-350](../app/src/app/(wallet)/bill.tsx#L330) |
| Devnet: SOL only, or preview with a mainnet address | done (fixed) | Before: SOL only, no preview. Now a read-only "Preview a mainnet ranking" on the devnet pay screen ([bill.tsx:455-520](../app/src/app/(wallet)/bill.tsx#L455)). Nothing is signed; the payment stays SOL |

## Section 8: transactions

| Requirement | Status | Evidence |
| --- | --- | --- |
| Devnet: transfer + memo via MWA `signAndSendTransactions` | done | [payments.ts:17-31](../app/src/features/bills/payments.ts#L17); explorer `?cluster=devnet` ([bill.ts:135](../app/src/features/bills/bill.ts#L135)) |
| Mainnet ExactOut via `/swap-instructions`, organizer ATA as destination, memo, v0 + ALTs | done | [mainnet-payment.ts:145-224](../app/src/features/bills/mainnet-payment.ts#L145); 1.000000 USDC credited ([tx](https://explorer.solana.com/tx/3bQc6zF3aHrQyYrLP7kf6rzku78ebv5zkz5EZsa3RVtr94dSsG32iWYqPcyVhgGxGvXxFirY3SeTo1kjJL97LXQ1)) |
| ExactIn fallback with headroom, excess stays with payer | done | [mainnet-payment.ts:146-167](../app/src/features/bills/mainnet-payment.ts#L146); simulated only (`quits:DryRun02` in api-notes), never sent live |
| Payer holds settle token: plain `transferChecked` | done | [mainnet-payment.ts:264-275](../app/src/features/bills/mainnet-payment.ts#L264) |
| Confirm sheet before signing | done (fixed) | Item 4 below |
| SGT via Solana Mobile's official method | done, see note | Item 9 below |
| SKR option, mint from `/skr-mint` | done | [new-bill.tsx:37,79](../app/src/app/(wallet)/new-bill.tsx#L37); live 98.969552 SKR payment |

## Section 9: screens

| Screen | Status | Evidence |
| --- | --- | --- |
| Connect: wordmark, network toggle (devnet default), connect, address, SGT, airdrop | done | [wallet-feature-entry.tsx](../app/src/features/wallet/wallet-feature-entry.tsx); default devnet [cluster-store.ts:38](../app/src/features/cluster/data-access/cluster-store.ts#L38); airdrop with faucet fallback (public RPC returns 410) |
| Home: New bill, Scan to pay, recent bills | done | Same file. Connect and home share one screen |
| New bill: total, currency from `/currencies` (locale default), 2–20 people, receive in, note, live preview + timestamp + attribution | done | [new-bill.tsx](../app/src/app/(wallet)/new-bill.tsx) |
| Bill (organizer): QR, share, live rows, "x of n paid", attribution | done | [organizer.tsx](../app/src/app/(wallet)/organizer.tsx); screenshot `docs/audit/organizer-devnet.png` |
| Scan: camera + paste fallback | done | [scan.tsx](../app/src/app/(wallet)/scan.tsx) |
| Pay: organizer + SGT, note, share in payer currency, ranking or SOL, confirm, sign | done | [bill.tsx](../app/src/app/(wallet)/bill.tsx) |
| Receipt: amount, both currencies, signature, explorer, Done | done (fixed) | Before: the organizer's currency was missing when it differed from the payer's. Now "Bill share NGN 30,000" is shown ([bill.tsx:179](../app/src/app/(wallet)/bill.tsx#L179)) |

## Handoff checklist

1. **Wallet PnL.** Wired. The proxy calls `GET /onchain/wallets/{address}/pnl?networks=solana`. A live response is in [wallet-pnl-dmx-excerpt.json](audit/wallet-pnl-dmx-excerpt.json): fields `unrealized_pnl_usd` (nullable) and `average_buy_price_usd`, 100 rows by default. Reasons appear on cards when the value is non-null. Otherwise the pay screen says "Profit/loss unavailable". The fresh payer wallet has empty `token_stats`, so the video's payer shows "Profit/loss unavailable" unless it has trade history.
2. **Exclusions.** Each reason is real and comes from a real response, as in the section 7 table. The thin-pool case comes from a pool-owned account, labelled as such.
3. **Payer currency.** `localCurrency()` reads `getLocales()[0].currencyCode` ([market.ts:51-54](../app/src/features/bills/market.ts#L51)). The organizer's `cur` comes from the bill. Live rates at 16:36 UTC: an NGN 120,000 / 4 bill is NGN 30,000 = 21.926459 USDC = **€20.33** ([rates-eur-ngn-usd.json](audit/rates-eur-ngn-usd.json)). On-device EUR result: see "Re-test".
4. **Confirm sheet.** Lists You pay (+ payer currency), Maximum swap input (ExactOut), Organizer receives, Estimated network fee, each deposit (organizer ATA, payer ATA, wrapped SOL), and Price fetched ([bill.tsx:364-377](../app/src/app/(wallet)/bill.tsx#L364)). **Fixed:** devnet had no "Price fetched" row. It now shows the proxy's rate fetch time.
5. **Attribution, by screen.** New bill ([new-bill.tsx:124](../app/src/app/(wallet)/new-bill.tsx#L124)); currency picker ([ui.tsx:266](../app/src/features/bills/ui.tsx#L266)); organizer bill ([organizer.tsx:318](../app/src/app/(wallet)/organizer.tsx#L318)); pay screen footer, including the ranking and devnet preview ([bill.tsx:239](../app/src/app/(wallet)/bill.tsx#L239)); confirm sheet ([bill.tsx:377](../app/src/app/(wallet)/bill.tsx#L377)); receipt ([bill.tsx:209](../app/src/app/(wallet)/bill.tsx#L209)). Home, scan, activity, tools and settings show no CoinGecko data. All use one component linking to `https://www.coingecko.com/en/api` ([ui.tsx:187-206](../app/src/features/bills/ui.tsx#L187)).
6. **Notification.** Local `expo-notifications`, fired by the 5 s poll while the bill is open and for 15 s after backgrounding. Seen live in the Phase 4 clean-room (tag contained the signature). The new body text is checked in "Re-test".
7. **Error and empty states.** Every message goes through `formatError` or a fixed string; unknown errors fall back to a plain sentence ([format-error.tsx](../app/src/features/wallet/util/format-error.tsx)). No `error.message` reaches the screen. Covered: invalid link, wrong network, own wallet, no wallet installed, wallet declined, insufficient funds, expired review, market data down, missing rate, stale rate (> 10 min), SKR mint failure, balance/ranking failure, no spendable tokens, PnL unavailable, Jupiter skip, bill fully paid, tracking failure, alerts denied, camera denied, clipboard failure, airdrop declined → faucet, bill not on device, confirmation pending, each with a retry where one helps.
8. **README.** Has setup, `.env.example` (now shown inline), "How CoinGecko API is used", "How Solana Mobile is used", 3 screenshots, APK link. **Fixed:** NFC stated as cut, devnet ranking preview and PnL wording described. The demo link decodes to devnet, USD 0.40 / 4, settle SOL, organizer `2ZuN…p8Q6`. It was paid from a fresh install in the Phase 4 clean-room and is open on the organizer emulator ("2 of 4 paid").
9. **SGT.** Uses `hasSeekerGenesisToken(mainnetRpc, address)` from Solana Mobile's `@solana-mobile/skr-genesis-token` ([use-has-seeker-genesis-token.ts:9](../app/src/features/wallet/data-access/use-has-seeker-genesis-token.ts#L9)), the package the official `seeker-genesis-token` skill names. Live checks returned `false` for both test wallets. **The badge has never rendered.** An emulator cannot hold an SGT. Without a wallet that holds one, plan the video without the badge. Note: the skill's full method (SIWS + server check) is for gating rewards. Quits only shows a display badge for an address that holds an SGT, and payers prove wallet control by signing the payment. Nothing is gated on it.
10. **Key scan** (pattern `(^|[^A-Za-z0-9_])CG-[A-Za-z0-9_-]{20,}`): release APK 0 (102 MB decompressed; the 258 literal `CG-` hits are OpenSSL `tcg-*` identifiers), tracked tree 0, full git history 0 (9 commits), untracked/ignored working files 0. Script: [scanstream.mjs](audit/scripts/scanstream.mjs).

## NFC

**Cut.** Not started. It needs `react-native-hce` and `react-native-nfc-manager` (native modules), two physical NFC phones, and can't be tested on an emulator. The redesign (Job 2) and video (Job 3) need the remaining days. README updated.

## Re-test

**v0.4.0 as released (seen on the running emulators, 2026-12-12 17:37–17:53 local):**
- Organizer emulator (`Quits_Phase3_CleanRoom`) has the README demo bill open at **2 of 4 paid**, with the payer row `2RPH…k7au +0.001721663 SOL`, reference-rate time and the CoinGecko link ([organizer-devnet.png](audit/organizer-devnet.png)).
- Payer emulator (`Quits_Phase4_CleanRoom`) shows **Payment confirmed** for signature `2Wq7iZkD…FjEY` with the explorer link and attribution ([receipt-devnet.png](audit/receipt-devnet.png)).

**Audit build on device (2026-12-12 19:31–19:50, x86_64 test build `com.anonymous.app.audit`, installed next to v0.4.0):**
- MWA connect + sign with Fake Wallet: passed on both emulators (organizer `2ZuN…p8Q6`, payer `2RPH…k7au`).
- NGN bill paid from a de-DE phone: share shown as **0,14 €** "= 200,00 NGN". Confirm sheet listed You pay (≈ 0,14 €), Organizer receives, fee, and **Price fetched** (new). Payment confirmed: `4Us2WfGzD9vNcSCa2FwTb54HLDCGmtKRFHN1L474mvAN3hHzDyxPS9LbzzQHVnakibGWnPjAbFut5qupH4JfYLfo` (devnet).
- Receipt shows **"Bill share 200,00 NGN"** (new). Organizer went to **2 of 2 paid**. Notification text: "2RPH…k7au paid a NGN 200.00 share: 0.002544891 SOL · Audit NGN bill" (new).
- Mainnet ranking preview on devnet ranked real wallet `6Hoo…wJGo` with live CoinGecko data (new).
- First payment attempt failed with Fake Wallet "Blockhash not found": the test script took 1 min 48 s between review and send. The app's expiry guard is fine for normal use. Not a code change.
- **Bug found on device and fixed:** ranking a wallet with many tokens sent one `/token-pools` request per token, used up the proxy's 30/min per-IP budget, and the next rate refresh failed, dropping the share from the pay screen. Fix: pool checks capped at the 8 largest holdings ("Not checked: Quits checks your 8 largest holdings"), and the last good rate stays on screen with its timestamp when a refresh fails (still blocked after 10 min). Verified on the rebuilt APK: after ranking the 88-token wallet `6Hoo…wJGo`, the pay screen kept the 0,09 € share through three 45 s rate refreshes.

Build recipe that works: free disk ≥ 15 GB; `JAVA_HOME=%LOCALAPPDATA%\QuitsPhase0\microsoft\jdk-17.0.21.1+2`, `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`; `gradlew -I %LOCALAPPDATA%\QuitsPhase0\windows-cmake-paths.gradle assembleRelease`.

## Open

- **PnL page size.** Adding `per_page=300` to the proxy's `/wallet-pnl` upstream call triples coverage. Needs a Worker redeploy (`npx wrangler deploy --config proxy/wrangler.jsonc`), so I left it for your go.
- **SGT badge** is unseen live (item 9).
- **Thin-pool on a personal wallet** isn't recorded. The recorded case is a pool account.
- **ExactIn fallback** is proven by simulation only.
- The audit fixes are not in a release yet. v0.4.0 on GitHub predates them.
