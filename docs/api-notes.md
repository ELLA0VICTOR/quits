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
