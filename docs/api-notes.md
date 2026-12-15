# API verification

The Phase 0 APK is `x86_64` and intended for the emulator only. The Phase 4 release APK must be `arm64-v8a` or a universal APK that includes `arm64-v8a`.

## Phase 1 CoinGecko proxy

The deployed Worker at [quits-proxy.deadletter.workers.dev](https://quits-proxy.deadletter.workers.dev/rates?cur=usd) received successful responses from the Pro API base `https://pro-api.coingecko.com/api/v3` using the Analyst key with the `x-cg-pro-api-key` header. The header value is stored as a Worker secret. [CoinGecko Pro authentication](https://docs.coingecko.com/reference/authentication)

The examples below are from December 11, 2026. The API header value is redacted. The Worker preserves the upstream data and adds a timestamp with its source.

A live probe returned HTTP 404 for an unlisted route, 400 for invalid and repeated parameters, and 405 for POST. Equivalent currency lists returned a cache miss and then a hit with the same upstream timestamp. The SQLite-backed per-IP counter permitted 30 requests and returned HTTP 429 for the next six in the same window.

### Phase 1 Devnet gate

The organizer emulator created a USD 4.00 bill for two people. I decoded its QR and opened the bill link on a second emulator. The payer approved one Devnet transaction through Fake Wallet. The organizer screen changed from 1 of 2 paid to 2 of 2 paid and showed the payer's `0.035438976 SOL` transfer.

The first UI sample showing the payment was about 6.1 seconds after Fake Wallet returned from submission, based on Android's activity timestamp and the UI sampler. That same sample was 10.4 seconds after tapping Fake Wallet's send button, including the wallet's submission time and the UI sampler's delay.

Devnet RPC reported the transaction finalized at slot `531968619`. The parsed transaction contained a System Program transfer of `35438976` lamports, a Memo instruction with `quits:XvR5vTad`, and a network fee of `5000` lamports. [Phase 1 payment on Solana Explorer](https://explorer.solana.com/tx/3Emic8UGrW6gMvsb7HR9Uh9CAJZ76PD43YyQxcHe2g4SWTsdDcErR61HQrtoFgadBS4c3sXHXBFm3AcUx2NNPTpa?cluster=devnet)

### Rates

`GET /rates?cur=eur,ngn,usd` returned the `seeker` entry. CoinGecko lists `seeker` as the API ID for SKR. [CoinGecko Seeker listing](https://www.coingecko.com/en/coins/seeker)

```json
{
  "data": {
    "usd-coin": { "eur": 0.926561, "ngn": 1368.46, "usd": 0.999764, "last_updated_at": 1797002865 },
    "solana": { "eur": 52.17, "ngn": 77049, "usd": 56.29, "last_updated_at": 1797002865 },
    "seeker": { "eur": 0.00781794, "ngn": 11.55, "usd": 0.00843559, "last_updated_at": 1797002865 }
  },
  "upstreamTimestamp": "2026-12-11T15:27:45.000Z",
  "upstreamTimestampSource": "last_updated_at"
}
```

### Currencies

`GET /currencies` returned 63 supported codes. The upstream HTTP Date records the response time. [Supported currencies](https://docs.coingecko.com/reference/simple-supported-currencies)

```json
{
  "data": [
    "btc", "eth", "ltc", "bch", "bnb", "eos", "xrp", "xlm", "link", "dot", "yfi", "sol",
    "usd", "aed", "ars", "aud", "bdt", "bhd", "bmd", "brl", "cad", "chf", "clp", "cny",
    "czk", "dkk", "eur", "gbp", "gel", "hkd", "huf", "idr", "ils", "inr", "jpy", "krw",
    "kwd", "lkr", "mmk", "mxn", "myr", "ngn", "nok", "nzd", "php", "pkr", "pln", "rub",
    "sar", "sek", "sgd", "thb", "try", "twd", "uah", "vef", "vnd", "zar", "xdr", "xag",
    "xau", "bits", "sats"
  ],
  "upstreamTimestamp": "2026-12-11T15:28:02.000Z",
  "upstreamTimestampSource": "upstream-http-date"
}
```

### Onchain token prices

CoinGecko documents `data.attributes.last_trade_timestamp` as a map of mint addresses to Unix seconds. The observed Analyst responses for wrapped SOL alone and for wrapped SOL with USDC only returned `token_prices` under `attributes`. When supplied, the Worker preserves the trade timestamp map. These samples carry the upstream response date, with the source labeled explicitly. [Token price by address](https://docs.coingecko.com/reference/onchain-simple-price)

```json
{
  "data": {
    "data": {
      "id": "b0c63c39-bfd0-4d92-9336-2cf63aa2911a",
      "type": "simple_token_price",
      "attributes": {
        "token_prices": {
          "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v": "0.9974740863022478960396192450686067535593875",
          "So11111111111111111111111111111111111111112": "56.352305884373166270240075222"
        }
      }
    }
  },
  "upstreamTimestamp": "2026-12-11T15:28:03.000Z",
  "upstreamTimestampSource": "upstream-http-date"
}
```

### Token pools

Excerpt from `GET /token-pools?mint=So11111111111111111111111111111111111111112`. The timestamp for this response is the upstream HTTP Date. The pool creation date is a separate field. [Top pools by token address](https://docs.coingecko.com/reference/top-pools-contract-address)

```json
{
  "data": {
    "data": [{
      "id": "solana_7Bqxw8DRkHJc1iGcxbXJFqH9NPtJABetRSFQJsPEYaJp",
      "type": "pool",
      "attributes": {
        "name": "MONERO / SOL",
        "pool_created_at": "2026-12-09T17:56:09Z",
        "reserve_in_usd": "1647861802.3293"
      }
    }]
  },
  "upstreamTimestamp": "2026-12-11T15:28:04.000Z",
  "upstreamTimestampSource": "upstream-http-date"
}
```

## CoinGecko Pro ping

On December 11, 2026, a terminal `curl` request to `GET https://pro-api.coingecko.com/api/v3/ping` with the Analyst key in the `x-cg-pro-api-key` header returned HTTP 200. The JSON response contained one field, `gecko_says`, of type string. The request was the Phase 0 credential check. [CoinGecko API Server Status](https://docs.coingecko.com/reference/ping-server)

## Solana devnet funding

The public devnet RPC returned the following response to `requestAirdrop` during Phase 0. The Solana documentation directs developers to the web faucet for test SOL. [Solana `requestAirdrop` reference](https://solana.com/developers/docs/rpc/http/requestairdrop)

```json
{
  "jsonrpc": "2.0",
  "error": {
    "code": 410,
    "message": "The RPC faucet is closed on this cluster. Request test SOL at https://faucet.solana.com"
  },
  "id": 1
}
```

## Mobile Wallet Adapter smoke test

On December 11, 2026, the official Expo template connected to Fake Wallet on a fresh Android 35 emulator through Mobile Wallet Adapter. The app returned the signed payload for `Hello Solana!` as base64. The decoded payload contained the original UTF-8 message followed by a 64-byte Ed25519 signature that verified against the connected wallet’s public key. [Mobile Wallet Adapter protocol](https://solana-mobile.github.io/mobile-wallet-adapter/spec/spec.html)

The template's Sign and Send Transaction action returned `4SDHjsZLgeKuCwiMzMQmPtj86oCS4xynJcv3FZthFD2r9s3dqUWbMMHsRE5iARBkrpWtP5BW8rGZpteq9BTLZiUs`. The Activity screen showed Success. Its Explorer link opened Solana Explorer on Devnet, where the transaction showed Success and Finalized at slot `531942703`. Devnet `getTransaction` returned version `0`, a fee of `5000` lamports, `meta.err: null`, and a parsed `spl-memo` instruction containing `Hello Solana!`. [Transaction on Solana Explorer](https://explorer.solana.com/tx/4SDHjsZLgeKuCwiMzMQmPtj86oCS4xynJcv3FZthFD2r9s3dqUWbMMHsRE5iARBkrpWtP5BW8rGZpteq9BTLZiUs?cluster=devnet)

The public devnet RPC returned the following to `getSignatureStatuses`. [Solana signature status reference](https://solana.com/developers/docs/rpc/http/getsignaturestatuses)

```json
{
  "jsonrpc": "2.0",
  "result": {
    "context": { "apiVersion": "4.5.0", "slot": 531942827 },
    "value": [
      {
        "confirmationStatus": "finalized",
        "confirmations": null,
        "err": null,
        "slot": 531942703,
        "status": { "Ok": null }
      }
    ]
  },
  "id": 1
}
```
## Phase 2 API verification

### Token price timestamps

The [CoinGecko token price reference](https://docs.coingecko.com/reference/onchain-simple-price) documents `last_trade_timestamp` as a response field. Its query options cover market cap, daily volume and price change, total reserves, and inactive pools. There is no documented timestamp flag. The live Analyst response below omitted the trade timestamp. Ranking no longer applies a ten-minute trade-age cutoff. Each card labels the proxy's recorded time of the upstream response as **Price fetched**. Cache hits retain that time.

`GET /token-prices?mints=So11111111111111111111111111111111111111112` returned HTTP 200. Relevant fields follow.

```json
{
  "data": {"data": {"type": "simple_token_price", "attributes": {"token_prices": {"So11111111111111111111111111111111111111112": "56.969901772741974745418041137"}}}},
  "upstreamTimestamp": "2026-12-11T19:24:47.000Z",
  "upstreamTimestampSource": "upstream-http-date",
  "upstreamFetchedAt": "2026-12-11T19:24:47.633Z"
}
```

### Wallet PnL and SKR

The Analyst key returned HTTP 200 for `GET /onchain/wallets/{address}/pnl?networks=solana` through `/wallet-pnl`. The fresh test wallet's response has no token observations. Quits ranks using available per-mint `unrealized_pnl_usd` from `token_stats`, with **Profit/loss unavailable** when it has no displayable token PnL. [CoinGecko wallet PnL reference](https://docs.coingecko.com/reference/wallet-pnl)

```json
{
  "data": {"data": {"id": "4Rv9ZpohQF5KVSTxAWHLj4JhSUcVKRksXHyCSS9ZDv5B", "type": "wallet_pnl", "attributes": {"wallet_address": "4Rv9ZpohQF5KVSTxAWHLj4JhSUcVKRksXHyCSS9ZDv5B", "total_realized_pnl_usd": 0, "total_unrealized_pnl_usd": 0, "total_tokens": 0, "networks": [], "token_stats": []}}},
  "upstreamTimestamp": "2026-12-11T19:24:49.000Z",
  "upstreamTimestampSource": "upstream-http-date",
  "upstreamFetchedAt": "2026-12-11T19:24:49.154Z"
}
```

A second mainnet PnL request for `DmxEUYwgTX2qYnsf29LXBBScxYkKp1yn1Doodqf95SP7` returned 2,291 traded tokens, with per-mint rows under `token_stats`. One observed row included these fields. A null unrealized value is treated as unavailable for that token.

```json
{"network":"solana","address":"HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr","symbol":"EURC","realized_pnl_usd":"1243526.4544013793448","unrealized_pnl_usd":null}
```

`GET /skr-mint` returned HTTP 200 with the `platforms.solana` mint selected from `GET /coins/seeker`. A mainnet `getMultipleAccounts` call confirmed both SKR and USDC are SPL Token mints with six decimals. [CoinGecko coin-by-ID reference](https://docs.coingecko.com/reference/coins-id)

```json
{
  "data": {"id": "seeker", "mint": "SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3"},
  "upstreamTimestamp": "2026-12-11T19:24:46.000Z",
  "upstreamTimestampSource": "upstream-http-date",
  "upstreamFetchedAt": "2026-12-11T19:24:46.417Z"
}
```

### Jupiter

`https://api.jup.ag/swap/v1` served both requests below over keyless access. Jupiter documents 0.5 requests per second in keyless mode and 1 request per second with a free API key. [Jupiter pricing](https://developers.jup.ag/pricing) · [Swap instructions reference](https://developers.jup.ag/docs/api-reference/swap/v1/swap-instructions)

```json
{"inAmount":"17831181","outAmount":"1000000","otherAmountThreshold":"17920337","swapMode":"ExactOut"}
```

`POST /swap-instructions` returned HTTP 200 for that quote and included the organizer's destination ATA in the swap instruction. Selected observed fields follow.

```json
{"transactionVersion":0,"addressLookupTableAddresses":["FnEtUQVmzAWZ96CBUEeHb3QDPuTU5bMMm3j5d7oTekVB"]}
```

Unsigned mainnet `simulateTransaction` checks returned `err: null` for both v0 compositions. Each would credit the organizer ATA `3UGWpBLnEtAamWRCyKANMboXwnu9f16aHDiMSYHWKDcf` exactly `1000000` base units. Memo logged success for `quits:DryRun01` (ExactOut) and `quits:DryRun02` (ExactIn). The ExactIn quote returned `1005204` base units, with the excess going to the payer ATA. Both calls were simulations.

### Mainnet tracker and Seeker Genesis Token

`getSignaturesForAddress` indexes each address referenced in the transaction's account keys. For the live USDC transfer below, the recipient ATA matched and the owner did not appear in the transaction. Quits polls both feeds, deduplicates signatures and checks the bill memo plus the balance change of the expected settlement ATA. [Solana signature history reference](https://solana.com/developers/docs/rpc/http/getsignaturesforaddress)

```json
{"signature":"UuCL7drets6S9GikB2up6yNV3VGNLv6yjrhG9fS82C3LoKcwGXFKBQq3bJHrhArvgW1fe2agWvEXB7sdM9zG1Ei","owner":"BkXrj444oWBhAioMoEN3q5EqkEr8Wbu7WZytSfCFLsdS","ata":"F2jSkVVfkWyk4vapVCAe2jaaPSCkMYTAcSejd57g1T7Q","ownerInTx":false,"ownerMatch":false,"ataMatch":true,"receivedAtomic":"10098998"}
```

The app uses the official package `@solana-mobile/skr-genesis-token`, with `hasSeekerGenesisToken(mainnetRpc, address)` for read-only badges. A live call with the organizer test address `x7U1A8m5pT1bUG3SzUq5Ru7Eeuz8rQCz8G9aJMyWcvF` returned `false`. [Solana Mobile SGT package](https://github.com/solana-mobile/skr-js/tree/main/packages/skr-genesis-token#readme)

### Payer confirmation

The confirmation check retries RPC errors and pending responses with exponential backoff for up to 30 seconds. In a retry check that injected three network errors, the fourth request looked up the Phase 1 Devnet signature on-chain and confirmed it after 5.9 seconds. A submitted receipt retains the signature and can be rechecked without sending another payment.

The Phase 2 `x86_64` emulator APK was also tested against a Devnet bill created with the Phase 1 app. Fake Wallet submitted the payment through MWA and Quits showed the confirmed receipt. [Devnet transaction](https://explorer.solana.com/tx/52Grs64WyvVpP9EKBnyk8QDjPh2w4uMV9vy5zBcnfJYDm7DDVf8PkM2mUkLDrVQdZh8nPk6vDiG1TwYEAr8Bjt3W?cluster=devnet)

### Phase 2 mainnet gate

The organizer created a $2 USD bill for two people on emulator A. Emulator B opened the native link decoded from the organizer's QR. The funded payer reviewed an ExactOut SOL payment for **1.000296 USDC**, the CoinGecko conversion of its $1.00 share at review time. Fake Wallet signed and submitted one v0 transaction through MWA. The payer showed **Payment confirmed**, and the organizer showed **2 of 2 paid** and **Paid 1.000296 USDC**.

Mainnet RPC returned the following finalized result. Both signature feeds contained the payment. The tracker deduplicated it and recorded the organizer ATA as the match.

```json
{
  "signature": "ympszbQzQ3S2BPN4MG944HB3bHPkF5eR8D6M5eBZBp8KyCMpcfeAWTQiCazUZYaUCxCmzCXDV3VLGR1jLdzh1P4",
  "slot": 480332235,
  "confirmationStatus": "finalized",
  "memo": "[14] quits:moj84CuM",
  "version": 0,
  "payer": "4Rv9ZpohQF5KVSTxAWHLj4JhSUcVKRksXHyCSS9ZDv5B",
  "organizer": "x7U1A8m5pT1bUG3SzUq5Ru7Eeuz8rQCz8G9aJMyWcvF",
  "matchedAta": "3UGWpBLnEtAamWRCyKANMboXwnu9f16aHDiMSYHWKDcf",
  "ownerMatch": true,
  "ataMatch": true,
  "usdcReceivedBaseUnits": "1000296",
  "payerBalanceAfterLamports": "34375967",
  "networkFeeLamports": "74429"
}
```

The swap consumed 0.017840654 SOL. The network fee was 0.000074429 SOL. The payer funded two USDC token accounts at 0.000754475 SOL each. The confirmation sheet showed the organizer's account deposit, and Jupiter also created an empty payer USDC ATA at `BkpYE19LvE5qsVqvHXsvq6fy67pbem9K9Hk3vUQt9BUW`. The payer retained 0.034375967 SOL, plus the deposit held in its new token account. The organizer's live rate preview refreshed after signing and its payment row showed the actual credited amount.

### Exact USDC rerun before Phase 3

The first payment was ExactOut, with the organizer's ATA as `destinationTokenAccount`. Its requested output was 1.000296 USDC because the app divided the $1 share by CoinGecko's USDC/USD rate. USD bills settled in USDC now use the nominal share. A live Jupiter quote returned `{"swapMode":"ExactOut","outAmount":"1000000"}` and the instructions included the organizer's ATA as the writable destination. The app omits any unreferenced payer settlement ATA setup. When a route needs a new payer settlement account, the confirmation lists its deposit and the same transaction closes the account after the swap. Existing accounts remain open.

The rerun finalized at slot `480387744` with memo `quits:oEbzfeDI`. The organizer's ATA `3UGWpBLnEtAamWRCyKANMboXwnu9f16aHDiMSYHWKDcf` increased by `1000000` base units. The organizer app displayed **2 of 2 paid** and **Paid 1 USDC**. The existing payer ATA was referenced by Jupiter and stayed at zero, with no create instruction or new deposit. The network fee was 0.000105 SOL. [Mainnet rerun](https://explorer.solana.com/tx/3bQc6zF3aHrQyYrLP7kf6rzku78ebv5zkz5EZsa3RVtr94dSsG32iWYqPcyVhgGxGvXxFirY3SeTo1kjJL97LXQ1)

- **Wallet PnL** The Analyst endpoint returned populated token statistics for a public wallet with recorded trades. The fresh payer's ranking showed **Profit/loss unavailable**, consistent with its empty token statistics.
- **SGT** The official `hasSeekerGenesisToken` method made live mainnet RPC checks and returned `false` for both test wallets. The badges stayed hidden on both accounts.
- **SKR** The mainnet new-bill screen showed **Receive in SKR** and fetched a live preview of `116.831301 SKR` for the $1 share. `/skr-mint` returned the documented mint. This check covered bill creation and preview.

### Phase 3 CoinGecko attribution audit

Each surface below uses the shared **Data by CoinGecko API** link to `https://www.coingecko.com/en/api`.

| Surface | Data displayed |
| --- | --- |
| New bill | Supported currency, share conversion, and optional SKR preview |
| Currency picker | Supported currency list on New bill and Pay |
| Organizer bill | Converted share and reference-rate time |
| Pay and token ranking | Converted amount, market-priced token cards, liquidity, and available profit/loss |
| Payment confirmation | Quoted amount in the payer's currency and available market timestamps |
| Payment receipt | Saved conversion and market timestamps used for the payment |

Each token card shows the Worker `upstreamFetchedAt` time or says the fetch time is unavailable. Android payment alerts are local to the organizer. The bill polls while open and for up to 15 seconds after it goes to the background, subject to Android scheduling.

### Phase 3 Android artifact and key scan

The signed `v0.3.0` APK contains `arm64-v8a` and `x86_64`. Android build tools verified one `Quits Android Release` signer with APK Signature Schemes v2 and v3. SHA-256 `7870539916957f3ec5655600847a44c6183ce2891044468b72d323ab89ac8977`.

The case-insensitive literal `CG-` scan of extracted APK strings was nonempty. Every match was a `tcg-*` object identifier in the template's QuickCrypto library and matched OpenSSL's published registry. A scan for a standalone CoinGecko credential prefix returned zero. [OpenSSL object identifiers](https://raw.githubusercontent.com/openssl/openssl/openssl-3.6.2/crypto/objects/objects.txt)

Phase 4 uses the credential-shaped pattern `(^|[^A-Za-z0-9_])CG-[A-Za-z0-9_-]{20,}` for the clean-room APK, tracked tree, and Git history checks. The plain case-insensitive `CG-` scan also finds OpenSSL's `tcg-*` identifiers, as shown below.

```text
lib/arm64-v8a/libQuickCrypto.so  129 literal matches, 129 OpenSSL identifiers
lib/x86_64/libQuickCrypto.so   129 literal matches, 129 OpenSSL identifiers
Standalone credential-shaped matches: 0
Unverified literal matches: 0
```

### Phase 3 clean-room checks

1. Created a new Android 35 x86_64 emulator, `Quits_Phase3_CleanRoom`. Before Quits installation, Fake Wallet was its only third-party app.
2. Installed the official `fakewallet-v1-release.apk` from the Solana Mobile release page. Its SHA-256 matched the published digest.
3. Downloaded Quits from the APK URL in the published README, confirmed the SHA-256 above, and installed `0.3.0` successfully. The scan of that same downloaded file reproduced the 258 OpenSSL strings and zero standalone credential-shaped matches.
4. Quits opened in Devnet and authorized the fresh Fake Wallet through MWA. The in-app RPC airdrop attempt showed the faucet fallback. After receiving 5 Devnet SOL, the payer opened the published README demo link, signed through Fake Wallet, and saw **Payment confirmed** in Quits. The transaction finalized at slot `532298860` with memo `quits:-hDS_zd_`, an organizer credit of `1719339` lamports (0.001719339 SOL), and a fee of `5000` lamports. [Funding transaction](https://explorer.solana.com/tx/45Qd4FkKfRYX7yMGoLvtjPkdwFTPC3hD2SQoXwmfFZM1ddriEa3MdokMJeXHKBjweM5S55xCvb151Kr2kZdsGzRY?cluster=devnet) · [Devnet payment](https://explorer.solana.com/tx/Pa6GFaCqsQHYaAdwUHsPdVxJh6jGmhqP3YXNJMH7fk8zvhXZCJ1n9vDXfVWB8UbYS4xa9sXXvZc9WhXJ8DRSuoh?cluster=devnet) · [Solana Devnet airdrop guidance](https://solana.com/developers/cookbook/development/airdrops-and-faucets)
5. The organizer's bill on a second emulator went from **1 of 20 paid** to **2 of 20 paid**, with the row **Paid 0.001719339 SOL**. Android posted **Payment received** with the same amount, and the notification tag contained the exact payment signature. The organizer used the same Phase 3 build signed with its existing debug key to retain the demo bill.
6. The release APK's literal `CG-` scan returned the 258 OpenSSL object identifiers detailed above. The APK, repository tree, and Git history had zero CoinGecko credential-shaped matches. The literal empty-output criterion remains unmet. [GitHub release](https://github.com/ELLA0VICTOR/quits/releases/tag/v0.3.0)

### Phase 4 mainnet SKR settlement

The Worker resolved `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3` via `/skr-mint`. Mainnet RPC reported an SPL Token mint with six decimals. The funded test wallet reviewed a $0.85 share settled in SKR. The confirmation sheet showed the maximum SOL input, network fee, organizer SKR account deposit, and temporary wrapped SOL deposit. Fake Wallet signed and sent one v0 transaction through MWA.

The payer receipt showed **98.969552 SKR**. Mainnet `getTransaction` verified the same credit at the organizer's ATA `5Eu5g4eWPUzAUM7BVbGgX8nzybGWBfjpYv7bG5qWrSqq` and tag `quits:Tmy4TybE`. The signature appeared in both the organizer owner and ATA feeds.

```json
{
  "slot": 480659179,
  "version": 0,
  "memo": "quits:Tmy4TybE",
  "organizerSkrBalanceIncrease": "98969552",
  "decimals": 6,
  "feeLamports": 105000
}
```

[Mainnet SKR payment](https://explorer.solana.com/tx/3h2UxUmMLrCvFUVFapGvDqVv4xShGEjndu1CMY3yFvJq822AnGPb8my8qHbjm84XQUyr4pCbSfYvT5RTvRhWWrdV)

### Phase 4 release APK

Version `0.4.0` (code 4) ships `arm64-v8a` and `x86_64`. APK Signature Schemes v2 and v3 verified with the same release certificate used for v0.3.0. SHA-256 `248317bc3dd1f4a17f87380504bc0aadd9581b5f9b7547fbf417fa949e3d7eb8`. [GitHub release](https://github.com/ELLA0VICTOR/quits/releases/tag/v0.4.0)

### Phase 4 clean-room checks

1. Booted a new Android 35 x86_64 emulator and verified its third-party package list was empty.
2. Installed the official Fake Wallet APK. Its SHA-256 matched `62e7e86bac175702d4517c15574caabb776eae250c790e6476666b9c5329eab4`. Generated a fresh payer account in Fake Wallet.
3. Downloaded the APK from the published README, verified the release SHA-256 above, and installed it on both the fresh payer and the organizer. Both devices reported version `0.4.0` (code 4).
4. Opened Quits on Devnet, authorized Fake Wallet through MWA, and verified the in-app airdrop showed the faucet fallback. After the user supplied Devnet SOL, opened the published demo bill as a native deep link, reviewed the $0.10 share, and signed once in Fake Wallet. Quits showed **Payment confirmed**. The Devnet transaction finalized at slot `532318162` with memo `quits:J5yQzFHC`, a transfer of `1721663` lamports, and a `5000` lamport fee. [Devnet transaction](https://explorer.solana.com/tx/2Wq7iZkD7k5zQNxoaZWuPBKnjwU8FRdt7KB5DztYXXC1Rhk7vR16EKsASEAJF2TnvUp4DYkV8LeN9c9bA8rqFjEY?cluster=devnet)
5. On the second device, the organizer's bill advanced from **1 of 4 paid** to **2 of 4 paid** and showed the payment row for **0.001721663 SOL**. Android posted **Payment received** with a notification tag containing the exact transaction signature.
6. The credential-shaped scan returned zero results on the APK downloaded from the release, the tracked tree, and the full Git patch history.

```text
Downloaded APK matches         0
Tracked repository matches     0
Git patch history matches      0
```

### Audit checks, December 12

**Wallet PnL fields.** `GET /wallet-pnl?owner=DmxEUYwgTX2qYnsf29LXBBScxYkKp1yn1Doodqf95SP7` returned 100 `token_stats` rows, the documented default (`per_page` accepts 1 to 300; there is no token filter). Row fields: `network`, `address`, `name`, `symbol`, `decimals`, `realized_pnl_usd`, `unrealized_pnl_usd` (nullable), `average_buy_price_usd`, `average_sell_price_usd`, `total_buy_count`, `total_sell_count`, `total_buy_token_amount`, `total_sell_token_amount`, `total_buy_usd`, `total_sell_usd`. Quits takes the direction from `unrealized_pnl_usd` and the percentage from `average_buy_price_usd` against the current CoinGecko token price. [Excerpt](audit/wallet-pnl-dmx-excerpt.json) · [CoinGecko wallet PnL reference](https://docs.coingecko.com/reference/wallet-pnl)

```json
{"symbol":"XSI","unrealized_pnl_usd":"-14.8126939087634","average_buy_price_usd":"0.0000177353765690437","priceUsd":0.0000024394542134982328}
```

**Jupiter `priceImpactPct` is a fraction.** The quote reference gives the type (string) without a unit. Live ExactIn SOL→USDC quotes: 20,000 SOL returned `0.00385` with a measured 0.445% price drop against a 0.01 SOL quote; 200,000 SOL returned `0.03298` with a measured 3.36% drop. Quits skips a token above `0.01` (1%). A $20 ExactIn quote for `4hyEfsqysJ6G4HzKdpu47fKfvjeptDohyMvoAL1aGRAV` returned `0.018354`, so that token would be skipped. [Raw quotes](audit/jupiter-impact.jsonl) · [$20 quotes](audit/jupiter-exactin-20usd.jsonl) · [Jupiter quote reference](https://developers.jup.ag/docs/api-reference/swap/quote)

### v0.5.0 release APK (redesign)

Version `0.5.0` (code 5) ships `arm64-v8a` and `x86_64`. Signed with the same `CN=Quits Android Release` certificate as v0.3.0 and v0.4.0, SHA-256 digest `de6aab23e0f07e0f0ebe85b84501d4203b53ada3490883fee82e4f5d7c484245`; Android accepted it as an in-place upgrade over v0.4.0. APK SHA-256 `3df91485b51926e6d9b1c5225e97f3ab582c059bf253e661501c4131289a7a07`.

### v0.5.0 pre-release checks, December 13

These ran on the locally built, signed APK before publishing. Repeat steps 1 and 3 with the file downloaded from the GitHub release once it is published.

1. Payer emulator: removed every Quits package, kept Fake Wallet, installed v0.5.0. Organizer emulator: installed v0.5.0 over v0.4.0; the wallet session and saved bills survived the upgrade.
2. Connected through MWA on the fresh install. The in-app airdrop was refused by the public Devnet RPC and Quits showed the faucet fallback.
3. Created a new 20-person demo bill (`paqw3iJf`, $2.00, $0.10 each) so judges do not exhaust the old 4-person bill, opened it on the payer, and signed once in Fake Wallet. Quits showed **You're quits.** The transaction finalized at slot `532430410` with memo `quits:paqw3iJf`, a transfer of `1754233` lamports, and a `5000` lamport fee. [Devnet transaction](https://explorer.solana.com/tx/4gRgsTB73JZsrHC5wzawi1KeFokJRfBpCJy5rV2vfW7NJJAzG7CevJKqzvZfNrqiiopGEG7trhY8ALnPpMQRft3J?cluster=devnet)
4. The organizer's bill advanced to **2 of 20 paid** with the payment row for **0.001754233 SOL**, and Android posted **Payment received**.
5. Two earlier attempts failed inside Fake Wallet at "send to cluster" (`Failed submitting transactions via RPC`) while two emulators polled the public Devnet RPC from one IP. Nothing reached the chain; Quits showed its submit error each time and the retry succeeded.
6. Credential-shaped scan:

```text
Signed APK matches             0
Tracked repository matches     0
Git patch history matches      0
```

### Wallet identity for Phantom (v0.5.4)

Phantom declined Quits' Mobile Wallet Adapter requests while the app identity used the `quits:` scheme. Its log read `IdentityVerifier: Rejected non-HTTPS identityUri scheme: quits` and `Declining sol_mwa_reauthorize: dApp identity is not verified`. Wallets verify the identity URI through Digital Asset Links, so v0.5.4 sets the identity to `{ name: 'Quits', uri: 'https://quits-proxy.deadletter.workers.dev' }`, and the Worker serves `/.well-known/assetlinks.json` with an `android_app` statement for `com.anonymous.app` and the release certificate digest `DE:6A:AB:23:…:48:42:45`. The Worker returns it as `200 application/json`, Google's Digital Asset Links check reports `"linked": true`, and Phantom then logged a successful DAL verification and showed its approval sheet with the domain. Fake Wallet is unaffected.

### Landing mainnet swaps (v0.5.4)

Two signed mainnet payments on December 14 never reached the chain. With default `/swap-instructions` options, Jupiter returned a 1,400,000 compute unit limit and no priority fee, and the blockhash fetched when the confirm sheet opened was about 50 seconds old by the time the wallet sent the transaction. v0.5.4 changes three things:

- The `/swap-instructions` body adds `dynamicComputeUnitLimit: true` and `prioritizationFeeLamports: { priorityLevelWithMaxLamports: { priorityLevel: 'veryHigh', maxLamports: 100_000 } }`. The fee is capped at 0.0001 SOL and is included in the network fee shown before signing.
- The transaction is rebuilt with a fresh blockhash when the payer taps **Sign and pay**, and its `lastValidBlockHeight` is stored with the receipt.
- When the block height passes that value and the network has no record of the signature, the receipt shows **Payment expired** ("No funds moved. Pay again.") with a **Pay again** button, instead of staying pending.

Observed on the landed transaction below: `Set Compute Unit Limit` 73,553 units (69,902 consumed) and `Set Compute Unit Price` 0.181222 lamports per unit.

A slow wallet can still let a transaction expire: on December 15 the first attempt expired while Phantom started cold, and Quits showed **Payment expired** with no funds moved. **Pay again** on the same bill landed.

### v0.5.4 mainnet payment, December 15

Payer: Phantom on an Android phone. Organizer: a second wallet on an emulator, bill **Suya night**, NGN 1,400.00 for 2 people, receive USDC. The payer switched the share to EUR (€0.48), picked SKR from the ranking, and signed once.

- Transaction `3JKTJDkiY4NduiYnW453S2kwCrwFZFuaM3NrPEuPc1u8AujF3phAN9wUr9Hn2TiLh5DsAoaun5qYe6nxC8HJz7ky`, finalized, `Jupiter: Exact Out Route`, memo `quits:rIZmSK3N`.
- Token balance changes: organizer USDC **+0.51152** (0.61124 → 1.12276); payer SKR **−60.799385**. The confirm sheet quoted at most 61.103382 SKR.
- The organizer's open bill moved to **2 of 2 paid · Bill settled**, added the row `x7U1…WcvF +0.51152 USDC`, and Android posted **Payment received: x7U1…WcvF paid a NGN 700.00 share: 0.51152 USDC · Suya night**.

### v0.5.4 release APK

Version `0.5.4` (code 9) ships `arm64-v8a` and `x86_64`, signed with the same release certificate (SHA-256 `de6aab23e0f07e0f0ebe85b84501d4203b53ada3490883fee82e4f5d7c484245`). APK SHA-256 `276f2374bdcd7167cf113f270a97cd59363253274291ee4481d4071c526fb6e1`. Checks on this file:

1. Judge path on a clean Fake Wallet emulator after `pm clear`: connect, authorize, paste the README demo bill, pay, sign, **You're quits.** on Devnet.
2. The mainnet payment above, from a phone with Phantom.
3. Credential-shaped scan:

```text
Signed APK CoinGecko key-shaped matches   0
Signed APK API-key URL parameters         0
Release diff key-shaped matches           0
```

## dApp Store readiness (v0.5.5)

The [dApp Store submission guide](https://docs.solanamobile.com/dapp-store/submit-new-app) requires a release-signed APK (debug builds are rejected) that supports `arm64-v8a`, and a package name that "must not be used by another app, and can't be changed later". Earlier releases used the Expo default `com.anonymous.app`, so v0.5.5 renames the Android package to `com.ellavictor.quits` (`expo.android.package`, Gradle `namespace` and `applicationId`, and the Kotlin package of `MainActivity` and `MainApplication`). The listing also needs a 512×512 icon without transparency, a 1200×600 banner, 4 to 8 screenshots of one size, and public HTTPS terms and privacy pages. Those are in [docs/dapp-store](dapp-store/README.md), and the landing site serves `privacy.html` and `terms.html`.

The Worker's `/.well-known/assetlinks.json` now lists the same release certificate for both `com.ellavictor.quits` and `com.anonymous.app`, so v0.5.4 installs keep their verified identity. After deploying it, the live file returned both package names.

### v0.5.5 release APK

Version `0.5.5` (code 10) ships `arm64-v8a` and `x86_64`, signed with the release certificate `CN=Quits Android Release` (SHA-256 `de6aab23e0f07e0f0ebe85b84501d4203b53ada3490883fee82e4f5d7c484245`), verified with APK Signature Schemes v2 and v3. APK SHA-256 `1b830ae44e8b1b5ec7cd3f9f88589eba3154b83d6d5d02d4e48613f6b16696b6`. Checks on this file:

1. Clean install on a Fake Wallet emulator. Fake Wallet's authorize screen reported **Status: Verification successful** for `https://quits-proxy.deadletter.workers.dev`, so the identity's Digital Asset Links check passes for the new package and release key.
2. Judge path: connect, authorize, open the README demo bill, pay, sign, send to Devnet, **You're quits.** Transaction `sNcfFwR5aba3ftjGCd3G2xNhHt57BNXYkABUePrsFp4B2JKDtqQbCBBi7zWe3azEPMPtKvnSwk6RRAdBmCSAzYZ`, finalized, memo `quits:paqw3iJf`, organizer credited 0.001804959 SOL. An earlier attempt with a debug-signed build got `BlockhashNotFound` from the Devnet RPC during preflight and showed Quits' submit-failed error; the retry landed.
3. Credential-shaped scan:

```text
Signed APK CoinGecko key-shaped matches   0
Signed APK CoinGecko key header names     0
Signed APK API-key URL parameters         0
com.anonymous.app in dex or manifest      0
```
