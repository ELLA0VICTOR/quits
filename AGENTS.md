# AGENTS.md: rules for any coding agent working on Quits

Read `SPEC.md` fully before writing code. It is the source of truth.

## Non-negotiable (breaking any of these disqualifies the hackathon entry)
1. The project was scaffolded with `npx solana-mobile@latest create` from the official Expo + Mobile Wallet Adapter template. Keep that structure and its MWA wiring.
2. Native Android only (Expo / React Native). No WebViews showing websites, no PWA, no wrapped web app.
3. The wallet flow (connect + sign through Mobile Wallet Adapter) must work after a clean APK install with Fake Wallet. Never commit a change that breaks it. Re-test it after any change to wallet code.
4. The CoinGecko API key never goes in the app, `app.json`, any `EXPO_PUBLIC_*` variable, the repo, git history, logs or screenshots. All CoinGecko calls go through `/proxy`. Only `.env.example` with placeholders is committed.
5. Every screen showing CoinGecko data shows "Data by CoinGecko API" linking to https://www.coingecko.com/en/api.
6. No fabricated, mocked or hardcoded prices, rates, PnL or results shown as real. On failure, show an error or a clearly labelled stale value with its timestamp.
7. Don't claim an integration in the README or comments unless the flow actually runs.
8. Before using any CoinGecko endpoint, Jupiter API or Solana Mobile API, confirm its exact path and fields in the official docs or skills. Anything marked VERIFY in SPEC.md must be confirmed, not guessed. Record real response shapes in `docs/api-notes.md`.

## Working rules
- Follow the phase gates in SPEC.md section 11. Don't start a phase until the previous gate passes.
- Keep QR as the primary path. NFC is a stretch goal and must never break the build or the QR flow.
- Small, reviewable commits. Run the app on the emulator after each feature.
- When unsure about a requirement, stop and ask Kole rather than assume.
