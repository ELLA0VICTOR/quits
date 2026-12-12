# Quits app redesign plan

Status: **draft for Kole's approval.** No UI code changes until this is approved.

## v2 direction (12 Dec, after Kole's feedback): this overrides sections 2.1 and 3 where they differ

Kole's feedback on the current app: it looks low effort. The font is a big part of that, there is unplanned empty space, and a payment app shouldn't show a Tools icon. He asked for a much bigger step, inspired by top apps. Mockups of all 8 screens: https://claude.ai/artifact/Y85RberK9z54AJCN2DCv5Y

- **Type:** Bricolage Grotesque 700–800 for headlines and hero numbers, Geist for text, and Geist Mono for every amount (tabular). Unbounded and Instrument Sans are removed from the app. All three new fonts load through `@expo-google-fonts`, with no native change.
- **Colour blocks instead of beige boxes:**
  - Tomato heroes behind the key number (connect, home, new bill, pay).
  - The organizer's QR screen sits on ink with a white QR and a tomato hard shadow.
  - The receipt is a full green success screen.
  - Text on tomato is always ink (5.95:1).
- **Avatar accents:** sun #ffc23d, mint #7fd6a8 and lilac #c9b6ff, with ink text on all three (above 10:1). Cobalt stays reserved for Seeker.
- **No dead space:** each screen is built to its height.
  - A coloured hero sits on top, and a white sheet with rounded top corners overlaps it.
  - Primary actions are pinned to the bottom.
  - New bill gets a Cash-App-style keypad on tomato.
- **No tab bar.** Devnet tools (airdrop, faucet, activity) move to a small row at the bottom of home.
- **Inspiration:**
  - Cash App: one huge number, keypad on colour.
  - Revolut: cards over a coloured hero.
  - Monzo: warm coral and friendly copy ("You're quits.").
  - The Quits landing page: hard ink shadows, the receipt stub, the QR tomato centre.

The components, motion, accessibility rules, build order and the "not changing" list below still apply.

Goal: the app should look like the landing-page hero phones ([landing.html](landing.html)) came to life. It should then go further on the screens the page never drew: connect, home, new bill, scan, confirm sheet, receipt, errors and empty states.

Scope: visual design and motion only. Wallet, payment, tracking and proxy logic stay exactly as they are. Section 7 lists the few places where a screen touches something beyond styling. Each of those waits for your answer.

---

## 1. What is weak today

All captures are 1080×2400 from the emulator on 12 Dec 2026, saved in [redesign/current/](redesign/current/).

| Screen | Capture | What is weak |
|---|---|---|
| Home (connected) | [home.png](redesign/current/home.png) | Eight blocks stacked with equal weight. "New bill" and "Scan to pay" sit in a box at the same level as Airdrop and Faucet. The account and balance are two separate beige cards with stray icons. "Recent bills" are full-width secondary buttons that look like actions, not bills: no status, no progress, no date. The template tab bar (Wallet / Tools / Settings) shows dev tools to a dinner guest. Lots of dead space at the bottom. |
| Connect (disconnected) | from code, [wallet-feature-entry.tsx:100-103](../../app/src/features/wallet/wallet-feature-entry.tsx#L100) | Just a heading, a sentence and two buttons. No sense of what Quits does and no brand moment. This is the first thing a judge sees. |
| New bill | [new-bill.png](redesign/current/new-bill.png) | Reads like a form: label, box, label, box. The total is typed in a small mono field, not shown as a big number. The currency is a full-width button that says "Currency NGN". The note field has no visible label, because the "Receive in SOL on Devnet" caption sits above it. The live "Each person pays" result, the most important line, is a grey strip. People is a free-text field, not a stepper. |
| Organizer (QR + tracking) | [organizer.png](redesign/current/organizer.png) | Closest to the landing page and the base to build on. Weak points: the QR card has no hard shadow and no reveal; "Each pays" and the progress line compete; "Bill fully paid." is a plain green sentence, with no celebration; the "share" label on the organizer row is unclear; "Copy bill link" is the only action, and native Share is missing. |
| Pay (devnet) | [pay-devnet.png](redesign/current/pay-devnet.png) | The share number is good. The rest: "Pay 2ZuN…p8Q6", the note and "Your share" are three loose grey lines with no hierarchy. The mainnet preview block gets as much space as the payment itself and pushes the pay button away. Half the screen is empty. |
| Pay (preview open) | [pay-preview.png](redesign/current/pay-preview.png) | The preview cards look exactly like the real payment card, so it is unclear which one you pay with. There is no "best" label or reason line like the landing page's "You're up 18% on JUP". European number formats mix with "$" placement. |
| Confirm sheet | [confirm-sheet.png](redesign/current/confirm-sheet.png) | Good bones (an ink panel with dashed separators, as on the landing page). It is a plain RN `Modal`: it fades in with no spring, has no drag handle and doesn't close on drag-down. Label and value are on separate lines, so the sheet is too tall. The amount isn't the hero. Values end in a period ("0.000005 SOL."). |
| Receipt | [receipt.png](redesign/current/receipt.png) | The moment of success is a beige card. No success mark, no motion, and the paid amount is printed in green display type. The raw 88-character signature is shown in full. "Price fetched" floats outside the card. The bottom half of the screen is empty. The landing page's torn receipt stub is the obvious model and isn't used. |
| Scan | [scan.png](redesign/current/scan.png) | No camera frame and no brand. The camera is a button rather than the screen. Paste field, paste button and "Open bill link" are three stacked full-width controls. The disabled button is a grey block that reads as broken. |
| Error (invalid link) | [error-invalid-link.png](redesign/current/error-invalid-link.png) | An inline text strip under the buttons. No title, no next step, no way to retry or rescan. The same style is used for every error in the app. |
| Motion | all | All motion uses React Native `Animated` on three things (rows, toast, progress). There is no press feedback anywhere, no sheet spring, and reduce-motion is not read. |

What already works and stays: the fonts, tomato and ink, the token cards' hard ink shadow on the best card, the mono amounts, the CoinGecko attribution with its timestamp, and the dashed panel separators.

---

## 2. Design system

### 2.1 One theme file

[theme.ts](../../app/src/features/shell/theme.ts) stays the single source. Changes:

**Colour**

The contrast fixes below come from measured WCAG ratios (computed from the hex values on 12 Dec).

| Token | Value | Use | Contrast note |
|---|---|---|---|
| `tomato` | #ff5a36 | Fills only: progress, QR centre, tile, best-card shadow, accent bars | 3.10:1 on white, so never used for text. Text on a tomato fill is ink (5.95:1). |
| `tomatoText` **new** | #b8321a | Tomato-family text: error titles, links on paper | 5.98:1 on white |
| `tomatoDark` | #e2421f | Pressed state of tomato fills only | Was used for tab text at 4.17:1. Removed from text use. |
| `ink` | #1a120e | Text, primary buttons, panels, hard shadows | |
| `paper` / `surface` / `chip` / `line` / `dashed` | unchanged | | |
| `muted` | #7a6b62 | Secondary text on paper and surface | 5.11 / 4.76, passes |
| `placeholder` | #a89a91 → **#7a6b62** | Input placeholders | The old value fails at 2.54:1 |
| Chip text | muted → **ink** | Chips | Muted on chip is 4.33, a fail at 10.5–13sp |
| `success` | #0f7a3c | Paid amounts, the success mark | 5.43 / 5.05, passes |
| `cobalt` / `cobaltTint` | unchanged | SGT/Seeker only | 5.61, passes |
| `errorTint` **new** | #fff3ef (was `organizer`) | ErrorState background | |
| Token tile text | white → **ink on JUP and BONK** | TokenDot | White on JUP is 2.61, on BONK 2.01 |

**Type scale** (sp; the landing page's px scaled up by about 1.25 for a 1080px-wide phone):

| Role | Font | Size / line | Use |
|---|---|---|---|
| `wordmark` | Unbounded 800 | 22 / 26, −0.02em | "quits" in the header |
| `hero` **new** | Unbounded 800 | 44 / 48, −0.03em | Share, total, receipt amount (`.big`) |
| `display` | Unbounded 700 | 24 / 30 | Screen titles, bill names (`.bill-h`) |
| `title` | Instrument Sans 700 | 17 / 22 | Card titles, button labels |
| `body` | Instrument Sans 400 | 16 / 22 | Running text |
| `small` | Instrument Sans 500 | 14 / 19 | Secondary lines |
| `caption` | Instrument Sans 500 | 12.5 / 16 | Attribution, timestamps (never below 12) |
| `mono` | JetBrains Mono 400/600 | 15 / 20 | Every number, address and amount, with `fontVariant: ['tabular-nums']` |

**Spacing** is a 4dp grid: screen 20, block 16, row 10, tight 6. The landing page's 16 and 10 at phone scale were too tight on a 1080px screen.

**Radius**: unchanged (chip 999, row 12, token 14, qr 16, button 14, panel 28), plus sheet 28.

**Shadow** (hard, no blur, like the landing page):
- `shadow.card`: 3×3 ink.
- `shadow.best`: 6×6 tomato.
- `shadow.pressed`: 0×0, and the element moves +3,+3 so it "presses into" its shadow.

React Native has no hard box-shadow on Android, so each shadow is an absolutely positioned ink or tomato view offset under the element. That gives the same look with no blur.

**Motion tokens**: these keep the landing page's curves.

| Token | Value | Landing source |
|---|---|---|
| `press` | 90ms | |
| `row` | 450ms `bezier(.2,.8,.2,1)`, 8dp rise | `.row` |
| `progress` | 600ms `bezier(.2,.8,.2,1)` | `.prog i` |
| `toast` | spring (damping 14, stiffness 180); hold 1900ms | `.toast` `cubic-bezier(.2,.9,.2,1.2)` |
| `sheet` | spring (damping 20, stiffness 220) | |
| `reveal` | 500ms | |

### 2.2 Motion rules

- All motion moves to `react-native-reanimated` 4.7.1, which is already installed. RN `Animated` is removed from the three places that use it.
- Reduce motion: one `useQuitsMotion()` hook wraps reanimated's `useReducedMotion()`. When the OS setting is on:
  - Every duration becomes 0.
  - Springs become instant.
  - Rows appear without rising.
  - The QR shows without the reveal.
  - The toast appears and fades with no slide.
  - Progress jumps to its value.
  - This matches the landing page's `prefers-reduced-motion` block.
- Motion only animates `transform` and `opacity`, so it stays on the UI thread.

### 2.3 Shared components

These live in `app/src/features/ui/` and replace the parts of [bills/ui.tsx](../../app/src/features/bills/ui.tsx) they cover. Callers keep the same props wherever possible, so screens change only in layout.

| Component | Spec |
|---|---|
| `Screen` | SafeArea + ScrollView, paper background, 20dp side padding. Optional sticky `footer` (the pay button stays in reach) and optional `header`. |
| `Header` | Wordmark left (taps go home), chips right (network, currency, SGT). 56dp tall. The optional back arrow is a 48×48 hit area. |
| `Chip` | 32dp tall, but 48dp tall when pressable (padding grows, not the pill). Variants: default (chip bg, ink text), `sgt` (cobalt tint, cobalt text and dot), `live` (tomato dot). |
| `Button` | 56dp tall, radius 14, label `title` font. **primary** is ink with paper text. **secondary** is paper with a 1.5dp ink border and ink text. **danger** is paper with `tomatoText`. Press: the button scales to 0.97 and its 3dp hard shadow collapses (90ms). **Disabled**: 40% opacity with a reason line under it, not a grey block. **Loading**: a 3-dot ink pulse replaces the label, and the width stays fixed. |
| `Card` | Paper, 1.5dp `line` border, radius 14, padding 16. `raised` adds the 3×3 ink shadow. |
| `TokenCard` | Logo tile, symbol, one reason line and a mono amount, as on the landing page's `.tok`. **best** has an ink border, `best` background, 3×3 ink shadow and a "Best" chip. **normal** has a `line` border. **skipped** sits at 45% opacity and its reason replaces the amount. **preview** has a dashed border and a "Preview only" chip, so it can never be mistaken for the payment card. Selected cards spring to the best style. |
| `PaymentRow` | Mono, surface background, radius 12, avatar tile, address, "via TOKEN · time", green `+amount`. **waiting** has a dashed `dashed` border and shows "Waiting…". It rises 8dp and fades in over 450ms on arrival. |
| `ProgressBar` | 10dp, chip track, tomato fill, `progress` timing, and "N of M paid" above it in mono. It carries `accessibilityValue`. |
| `Toast` | Ink, radius 16, tomato "q" tile, two lines. It drops in from the top with a spring, holds 1.9s and leaves upward. It is announced to TalkBack. |
| `Sheet` | Bottom sheet on reanimated + gesture-handler (already a dependency through expo-router). Ink panel, radius 28 on top, drag handle, dimmed `overlay`. It opens with the sheet spring and closes on drag-down past 30% or on the scrim. Back button closes it. |
| `AmountDisplay` | Hero number with the currency placed by locale (as `money()` already does), a mono equivalent line under it ("= 200,00 NGN"), and a timestamp line. The digits count up 0 → value over 400ms, only when the value first appears. Re-renders don't animate, and reduce motion skips it. |
| `EmptyState` | Line-drawn ink illustration from react-native-svg (already installed). Title, one sentence, one button. Used for no recent bills, no holdings in the preview, and no payments yet. |
| `ErrorState` | Card on `errorTint` with a 4dp tomato left bar. Title in `tomatoText`, plain sentence, and a **next step** button (Retry / Scan again / Choose another token). It replaces `ErrorText` everywhere. The inline variant is for field-level errors. |
| `StaleBadge` | "Rate from 19:40 · refresh failed" chip with a tomato dot. It replaces the stale-rate sentence; the stale rule stays: the value is shown only with its timestamp. |
| `Attribution` | Unchanged content: the reference-rate timestamp plus the "Data by CoinGecko API" link to https://www.coingecko.com/en/api. Restyled to 12.5sp muted and centred, with a 48dp tall hit area on the link. It sits on **every** screen that shows CoinGecko data: new bill, organizer, pay, confirm sheet and receipt. |
| `TornEdge` | SVG zig-zag edge for the receipt stub (`.stub` on the landing page). |

### 2.4 Accessibility rules (checked on every screen)

- Every touch target is at least 48×48dp, enforced in `Button`, `Chip` (pressable), `TokenCard`, header back, and the attribution link with `hitSlop` where the visual is smaller.
- Text contrast is at least 4.5:1, using the measured values above. Any tomato-coloured text uses `tomatoText`.
- Every number, amount, address and time uses tabular mono (`fontVariant: ['tabular-nums']`), so updating values don't jitter.
- Every pressable has `accessibilityRole` and a label. Amounts are read as words ("zero point one four euro").
- Layout holds at 130% font scale. The hero number gets `adjustsFontSizeToFit` with a minimum of 28sp.

---

## 3. Screens

Each screen below lists its layout top to bottom, hierarchy, states and motion.

### 3.1 Connect (disconnected), new design

1. Header: wordmark, "Devnet" chip.
2. **Hero:** "Split the bill. Pay with whatever you hold." (display, 2 lines).
3. **A drawn phone-free illustration** of the core loop: a mini QR card with a tomato centre, three payment rows landing one after another, and a progress bar filling. These are the landing-page parts at small scale, animated once on mount (rows land 300ms apart) and static under reduce motion. **No numbers in it look like real balances.** The rows show "Ama · paid", "Kofi · paid" and "You · waiting", with no amounts.
4. Primary button "Connect wallet". It calls the existing `connect`; nothing else changes.
5. Secondary button "Scan a bill first".
6. Caption: "Works with any Solana Mobile wallet. Nothing is signed until you confirm."

**States:**
- Connecting: the button shows its loading state.
- Wallet declined: an inline ErrorState with "Try again".

### 3.2 Home (connected)

1. Header: wordmark, network chip, and the SGT chip only when `hasSeekerGenesisToken` is true (existing check).
2. **Account strip** (one Card, not two):
   - The wallet label, plus the address in mono with a copy tap.
   - The balance on the right in mono, with refresh on pull-to-refresh instead of an icon.
   - Disconnect moves into a small "⋯" menu.
3. **Two big actions side by side**: "New bill" (ink, with a small QR glyph) and "Scan to pay" (paper and ink border, with a camera glyph). Each is a square tile about 150dp tall with a hard shadow. They are the first thing the thumb reaches.
4. **Recent bills**: real bill cards, not buttons. Each shows:
   - The bill name (title font) and the total in mono.
   - A thin ProgressBar with "1 of 2 paid" from the existing local tracking data.
   - The date.
   - Tap opens the organizer screen.
   - **Empty:** EmptyState, "No bills yet. Start one at the table."
5. **Devnet tools** (collapsed row at the bottom, shown only on devnet): Airdrop 1 SOL, Open faucet and Activity. The same functions, moved out of the main flow.

**Motion:**
- Cards press into their shadow.
- Recent bill cards rise in, staggered 40ms.
- Progress fills on mount.

### 3.3 New bill

1. Header with back.
2. "New bill" (display).
3. **The total as the hero**: a large Unbounded number input, with the currency chip right next to it ("NGN ▾", 48dp). Tapping the chip opens the existing currency picker, restyled as a `Sheet` with search.
4. **People stepper**: "−  2  +" with 56dp buttons and the mono count between them ("including you"). It replaces free text. The same value goes into the same `makeBill`.
5. Note field with a real label: "What's it for? (optional)".
6. **Live result card** (raised, `best` background):
   - "Each person pays" with the AmountDisplay share in the bill currency.
   - The mono equivalent under it: "≈ 0.15 USDC".
   - A small line: "You receive in SOL on Devnet" or "in USDC".
   - Attribution under the card.
   - Rate failure: StaleBadge, or ErrorState if there was never a rate.
7. Sticky footer: primary "Create bill and show QR". Disabled with a reason line until the total is above 0.

**Motion:**
- The share number cross-fades when inputs change (150ms). There is no counting on every keystroke.
- The stepper digits slide up or down by 6dp.

### 3.4 Organizer (QR and live tracking)

This builds on the screen that already works.

1. Header: back to home, network chip.
2. Bill name (display) and a mono meta line: "NGN 400.00 · 2 people · receive SOL".
3. **QR card**:
   - 2dp ink border, radius 16, 6×6 tomato hard shadow, the landing page's tomato centre square with the dashed line. Scan reliability stays as is: error correction level H, unchanged.
   - **Reveal:** the card scales 0.94 → 1 and fades in. The modules then appear with a 300ms top-to-bottom mask wipe.
4. **Split line**: "Each pays" (small) with the share in mono bold on the right, then the "≈ 0.15 USDC each" equivalent.
5. **ProgressBar** with "1 of 2 paid".
6. **Payment rows**:
   - The organizer's own row reads "You · organizer", replacing the unclear "share".
   - Paid rows show the green +amount.
   - Waiting rows are dashed and show "Waiting…".
   - New rows land with the row motion, and the `Toast` fires as it does now.
7. **Fully paid state:**
   - The progress bar fills, then flashes once.
   - A "Bill settled" card appears with a check mark that draws itself, plus the total received in mono.
   - The QR card dims to 40% with a "Paid" stamp.
8. Actions: secondary "Copy link" and secondary "Share", side by side. Share uses React Native `Share` with the same link (see section 7).
9. Attribution.

### 3.5 Scan

1. Header with back.
2. **The camera is the screen**: the camera view fills the top 60% at once if permission is granted.
   - The overlay is a rounded square frame with tomato corner brackets and a slow 1.6s scan line (static under reduce motion).
   - Caption: "Point at the organizer's Quits QR".
3. Below the camera, one row: the paste field plus a "Paste" chip button. Submit happens on paste or with the keyboard's go key. That replaces "Open bill link" as a separate disabled block, and the same parse function runs.
4. **Permission not granted:** EmptyState with a camera drawing, "Quits needs the camera to read the bill QR", and "Allow camera". Permanently denied: "Open settings".
5. **Invalid link:** ErrorState with the title "That's not a Quits bill", the existing sentence, and a "Scan again" button that clears the field.

**Motion:**
- On a successful read the frame corners snap to the code and turn green (200ms), then the app navigates.

### 3.6 Pay

1. Header: wordmark, currency chip (opens the existing picker), network chip.
2. **Who and what**: an avatar tile for the organizer, "Pay 2ZuN…p8Q6" in mono, and the bill note in title font. These are now one grouped block instead of three loose lines.
3. **AmountDisplay**:
   - "Your share" is a small label over the hero number.
   - Then "= 200,00 NGN · rate 19:40" in mono.
   - The StaleBadge appears if the refresh failed.
4. **Pay with**: the ranked TokenCards.
   - Best first, with its reason line ("You're up 18% on JUP", from the existing `pnlReason`).
   - Others are normal cards. Excluded ones are skipped cards showing their reason.
   - Devnet: the one SOL card shows a "Devnet: SOL only" line.
   - Selection springs the best styling onto the chosen card.
5. **Mainnet preview (devnet only)**: collapsed by default into one row, "See how a mainnet wallet would rank ▸". When open it shows the address field and "Preview". Result cards use the dashed **preview** variant with a "Preview only · nothing is signed" chip, visually separate from the card you pay with.
6. Sticky footer: primary "Pay with SOL" (the label already follows the selection), with the Attribution under it.

**States:**
- Loading: skeleton token cards with a shimmer; reduce motion shows them static.
- No eligible token: ErrorState "None of your tokens can cover this share" plus the reasons.
- Skipped after review: the card turns to skipped and an inline error suggests another token. The existing `TokenExcludedError` behaviour stays.

### 3.7 Confirm sheet

The new `Sheet`, ink panel.

1. Drag handle.
2. "Confirm payment" (display, paper) plus a "Devnet" chip.
3. **You pay**: the hero amount in mono ("0.00254491 SOL") with "≈ 0,14 €" under it.
4. Dashed rows, each with the label left (muted) and the mono value right, on one line:
   - Organizer receives.
   - Route ("Jupiter · SOL → USDC", mainnet only).
   - Network fee.
   - Price fetched.
   - The trailing periods are removed.
5. Attribution in panel colours.
6. A paper primary button, "Sign and pay", then a text-style "Cancel" that is still 48dp tall.

**Motion:**
- The sheet springs up and the rows stagger in 30ms apart.
- While waiting for the wallet, the button shows loading with "Waiting for wallet…".
- Drag down or back cancels, the same as Cancel now.

### 3.8 Receipt

1. Header: wordmark, network chip.
2. **Success mark**: a 72dp ink circle with a tomato check that draws itself (stroke 0 → 1, 400ms). A light "Paid" haptic is optional (section 7).
3. "Paid" (display), then the hero amount in **ink** ("0,14 €"). Green is kept for the +amount on organizer rows only.
4. **Receipt stub** (the landing page's `.stub`): a paper card with a TornEdge bottom and a mono body:
   - TO 2ZuN…p8Q6
   - BILL Audit NGN bill
   - SHARE 200,00 NGN
   - SENT 0.002544891 SOL
   - ORGANIZER GETS 0.002544891 SOL
   - PRICE FETCHED 12.12.2026, 19:44:58
   - TX 4Us2…YLfo (tap to copy the full signature)
5. Primary "View on Explorer", secondary "Done".
6. Attribution.

**Motion:**
- The check draws, then the stub slides up 16dp and fades in 120ms later.
- Reduce motion shows the final state.

### 3.9 Errors and empty states, listed

| Where | Type | Title / next step |
|---|---|---|
| Invalid bill link | ErrorState | "That's not a Quits bill" / Scan again |
| Unsupported network in link | ErrorState | "This bill is for another network" / Scan again |
| CoinGecko rate never loaded | ErrorState | "Market data is unavailable" / Retry |
| Rate refresh failed with an older rate | StaleBadge | Shows the time, never hides the value |
| Wallet declined or closed | inline ErrorState | "The wallet didn't sign" / Try again |
| Blockhash expired | inline ErrorState | Existing message / Review again |
| Token skipped (impact, no route) | TokenCard skipped + inline | Existing reason / Choose another token |
| Insufficient balance | ErrorState | Existing message / Choose another token |
| No recent bills | EmptyState | "No bills yet" / New bill |
| No payments yet (organizer) | Waiting rows | "Waiting for the first payment" |
| No eligible tokens in the preview | EmptyState | "Nothing in this wallet can cover the share" |
| Camera permission | EmptyState | "Allow camera" / "Open settings" |

All error copy reuses today's messages from `message()` and the payment errors. Only the container changes.

---

## 4. Build order and checks

Each step is one small commit and keeps main releasable.

1. Theme and shared components, plus the reanimated motion hook. Existing screens pick up the new Button/Chip/Card styles automatically.
2. Organizer (closest to the landing page, so it calibrates the look).
3. Pay + confirm sheet.
4. Receipt.
5. New bill.
6. Scan + errors.
7. Home + connect.

After each step:
- Screenshot at 1080×2400 on the emulator into `docs/design/redesign/after/`.
- Compare against this plan and the landing-page phones side by side.
- `tsc`, lint and prettier must pass.

After all steps, run the full Fake Wallet devnet flow on two emulators: connect, create bill, scan, pay, receipt, organizer at 2 of 2, notification. Plus reduce motion on, 130% font scale, and TalkBack labels on the pay path.

Timing: about 1.5 days, to finish by Dec 14 so Dec 15 stays free.

---

## 5. Not changing

- `useMobileWallet` connect/sign calls, transaction building, Jupiter, the ranking maths, tracking and polling, the proxy, and notifications.
- Copy that makes claims (the attribution, "Nothing is signed", devnet labels).
- QR content and error correction.
- The `quits://` link format.

---

## 6. Phone setup (Windows)

There are two loops. Both use the same toolchain recipe that built the audit APK.

### 6.1 One-time setup (PowerShell)

```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA\QuitsPhase0\microsoft\jdk-17.0.21.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
adb devices   # phone must be listed as "device" (USB debugging on, prompt accepted)
```

Fake Wallet must be on the phone for MWA: `adb install "$env:LOCALAPPDATA\QuitsPhase0\fakewallet-v1-release.apk"`.

### 6.2 Fast loop: dev build plus Metro

Build and install the dev client once, and again only after native changes:

```powershell
cd C:\Users\kolev\Desktop\quits\app\android
.\gradlew.bat app:assembleDebug -PreactNativeArchitectures=arm64-v8a -I "$env:LOCALAPPDATA\QuitsPhase0\windows-cmake-paths.gradle"
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

Then for every session:

```powershell
cd C:\Users\kolev\Desktop\quits\app
adb reverse tcp:8081 tcp:8081
npm run dev
```

Open Quits on the phone; it loads from Metro, and saves hot-reload. If the phone already has the v0.4.0 release with the same app id, Android refuses the debug install because the signatures differ. Uninstall v0.4.0 first, or I set a `.dev` app id so both can sit side by side (my recommendation).

### 6.3 Milestone: release APK (arm64-v8a)

```powershell
cd C:\Users\kolev\Desktop\quits\app\android
.\gradlew.bat app:assembleRelease -PreactNativeArchitectures=arm64-v8a -I "$env:LOCALAPPDATA\QuitsPhase0\windows-cmake-paths.gradle"
adb install -r app\build\outputs\apk\release\app-release.apk
```

File: `C:\Users\kolev\Desktop\quits\app\android\app\build\outputs\apk\release\app-release.apk`

**Signing is open.** v0.4.0 was signed by a "Quits Android Release" key, and that keystore is not on this machine. Without it, the build above is debug-signed: fine for testing on your phone, but not for the v0.5.0 release, which must be signed with the same key so that it updates over v0.4.0. See question 1 in section 7.

---

## 7. Questions for Kole before building

1. **Release keystore:** where did Codex put the "Quits Android Release" keystore and its passwords? It is not in the repo, which is correct, or in `%LOCALAPPDATA%\QuitsPhase0`.
2. **Template tabs:** may I hide the Wallet/Tools/Settings tab bar? The redesign moves the network switch into the header chip and the dev tools into "Devnet tools" on home. The tab files stay in the project, so the template structure and MWA wiring are untouched, but judges would not see them. If you'd rather keep the tabs visible, I'll restyle them instead.
3. **Native Share** on the organizer screen (React Native's built-in `Share`, same link as Copy). It is a new action, not a logic change. OK?
4. **Haptics:** a light tick on press and a success buzz on the receipt need `expo-haptics`, a new dependency and a native rebuild. Add it, or skip it?
5. **Connect-screen illustration:** the drawn loop uses placeholder names ("Ama", "Kofi") with no amounts. OK, or would you prefer no names?
