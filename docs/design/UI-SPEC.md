# Quits UI spec (app + landing page)

Source of truth: `docs/design/landing.html` (the approved landing page). The app screens drawn in its hero
phones ARE the app design. Replicate them exactly in React Native; do not restyle.

## 1. Landing page
- Rebuild the approved reference in `web/` using Vite, React, TypeScript, and Tailwind CSS. Host on
  GitHub Pages (or Vercel) and link it from the README.
- Only these edits are allowed:
  1. GitHub buttons: point to the Quits repo URL (not the profile).
  2. "Get the APK" / "Download for Android" buttons: once the signed release exists, change the
     `<button data-soon>` elements to `<a href="RELEASE_APK_URL">` and remove the "APK soon" small text.
  3. Ranking section: make the freshness rule match what the app really does after the Phase 2 decision.
     If there is no trade timestamp, replace the "Price must be fresh / 10 min" rule with
     "Price shows when it was fetched / timestamp" and change the skipped card text
     "Stale price, last trade 2h ago" to a reason the app really gives (e.g. "Pool too thin for this payment").
  4. "Exact USDC" claims stay only if the ExactOut fix lands exactly (1.000000 for 1.00).
- Keep fonts, colours, spacing, animations, copy and section order exactly as they are.

## 2. Design tokens (use in the app via one theme file)
Colours
- tomato `#ff5a36` (primary brand, progress fill, accents) / tomato dark `#e2421f`
- ink `#1a120e` (text, primary buttons, phone-dark surfaces)
- paper `#ffffff` (screen background)
- warm grey surface `#faf6f2` (list rows), chip bg `#f1ebe6`, hairline `#ece3dc`, dashed `#e5d9d0`
- muted text `#7a6b62`
- cobalt `#2b3bff` (Seeker verified / SGT), cobalt tint `#e9ebff`
- success amount `#0f7a3c`
- best-token card bg `#fff7f4`
- token colours: USDC `#2775ca`, JUP `#2bb673`, SOL `#9945ff`, BONK `#f2a900`, SKR `#1a120e`, unknown `#6b5d55`

Fonts (load with expo-font from Google Fonts files)
- Display: Unbounded 700/800 (app wordmark "quits", bill title, big amounts), letter-spacing -0.03em
- Body: Instrument Sans 400/500/600/700
- Mono: JetBrains Mono 400/600 (addresses, amounts in payment rows, token values)

Shape
- Screen padding 16; vertical gap between blocks 10
- Radius: chips 999, list rows 12, token cards 14, QR frame 16, primary button 14
- Borders: QR frame 2px ink; token card 1.5px `#ece3dc`; best token card 1.5px ink + hard shadow 3/3 ink (no blur)

## 3. Screens (match the hero phone mock-ups)

### Organizer bill screen (left phone)
Top to bottom:
1. Header row: "quits" wordmark (Unbounded 800, 15) left; network chip right ("Mainnet"/"Devnet").
2. Bill title (Unbounded 700, 17), e.g. "Dinner, table 6"; under it muted line: "NGN 120,000 · 4 people · receive USDC".
3. QR in white card, 2px ink border, radius 16; centre square tomato with dashed line (brand mark).
4. Row: muted "Each pays" left, share bold right (Unbounded 700, 15).
5. Row: "**1 of 4** paid" left, muted "≈ 18.42 USDC each" right; progress bar 8px, track `#f1ebe6`, tomato fill, animated width.
6. Payment rows list: first row is "You / paid the bill" (bg `#fff3ef`, tomato dot "Y"). Each payer row: coloured token dot with initial, short address (mono) + cobalt "SGT" chip if verified, muted "via JUP" under it, green "+18.42" right. Rows slide/fade in (8px up, 450ms) when a payment lands. Unpaid slots: dashed border rows.
7. Footer: "Data by CoinGecko API" small centred link.
- When a payment lands: ink toast slides from top (tomato "q" tile, "Share received", "NGN 30,000 from 7xKp…9fQa"), auto-hides ~1.9s, plus the local notification.

### Payer screen (right phone)
1. Header row: "quits" left; payer currency chip right ("EUR").
2. Row: muted "Pay", organizer short address bold, cobalt "Seeker verified" chip if SGT.
3. Muted "Your share", big amount (Unbounded 800, 30), muted "= NGN 30,000 · rate 12s ago" (fetch-time freshness).
4. "Pay with" label (ink, 600).
5. Ranked token cards: icon circle, token name bold + one-line reason in muted 10px ("No swap needed", "You're up 18% on JUP", "Pool too thin for this payment"), amount right in mono. Top card = best style (ink border, hard shadow, `#fff7f4`). Excluded tokens at 45% opacity with "skip".
6. Primary button pinned bottom: ink bg, white, radius 14, "Pay with USDC" (token name changes with selection).
7. Footer: "Data by CoinGecko API".

### Other screens (home, new bill, confirm sheet, receipt, errors)
Not drawn on the page. Build them from the same tokens and components: same header row, ink primary
buttons, chips, warm-grey rows, mono for amounts/addresses, tomato for progress/success accents, cobalt only
for Seeker/SGT. Confirm sheet lists what you pay, what they receive, every fee and deposit, and price
fetch time, styled like the landing page "One transaction" panel (ink card, dashed separators).

## 4. Rules
- No emoji anywhere in the UI.
- Light theme only for the app screens shown (white screen, ink text), matching the mock-ups.
- Respect reduced-motion: no slide/toast animation if the OS setting is on.
- Never show figures that aren't real in the app; the mock-up numbers are samples.
