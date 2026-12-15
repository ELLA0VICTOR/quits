import { DurableObject } from 'cloudflare:workers'

const coingecko = 'https://pro-api.coingecko.com/api/v3'
const mintPattern = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const currencyPattern = /^[a-z]{2,8}$/
const releaseCertificate = 'DE:6A:AB:23:E0:F0:7E:0F:0E:BE:85:B8:45:01:D4:20:3B:53:AD:A3:49:08:83:FE:E8:2E:4F:5D:7C:48:42:45'
// com.ellavictor.quits is the package from v0.5.5 on. com.anonymous.app stays listed so v0.5.4 installs keep working.
const assetLinks = ['com.ellavictor.quits', 'com.anonymous.app'].map((packageName) => ({
  relation: ['delegate_permission/common.handle_all_urls'],
  target: {
    namespace: 'android_app',
    package_name: packageName,
    sha256_cert_fingerprints: [releaseCertificate],
  },
}))

function getRoute(path, search) {
  const params = [...search.keys()]
  switch (path) {
    case '/rates': {
      const currencies = commaList(search, 'cur', 12, currencyPattern)
      if (!currencies) return null
      const query = new URLSearchParams({
        ids: 'usd-coin,solana,seeker',
        vs_currencies: currencies.join(','),
        include_last_updated_at: 'true',
      })
      return { path: '/simple/price?' + query, ttl: 45 }
    }
    case '/currencies':
      return params.length ? null : { path: '/simple/supported_vs_currencies', ttl: 300 }
    case '/token-prices': {
      const mints = commaList(search, 'mints', 100, mintPattern)
      return mints && { path: '/onchain/simple/networks/solana/token_price/' + mints.join(','), ttl: 45 }
    }
    case '/token-pools': {
      const mint = search.get('mint')
      if (params.length !== 1 || !mint || !mintPattern.test(mint)) return null
      return { path: '/onchain/networks/solana/tokens/' + mint + '/pools', ttl: 300 }
    }
    case '/skr-mint':
      return params.length ? null : {
        path: '/coins/seeker?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false',
        ttl: 300,
      }
    case '/wallet-pnl': {
      const owner = search.get('owner')
      return params.length === 1 && owner && mintPattern.test(owner)
        ? { path: '/onchain/wallets/' + owner + '/pnl?networks=solana', ttl: 300 }
        : null
    }
    default:
      return undefined
  }
}

function commaList(search, name, maximum, pattern) {
  if ([...search.keys()].length !== 1) return null
  const values = search.get(name)?.split(',')
  if (!values || values.length > maximum || values.some((value) => !pattern.test(value))) return null
  return [...new Set(values)].sort()
}

function upstreamTime(path, data, headers) {
  const timestamps =
    path === '/rates'
      ? Object.values(data).map((coin) => coin?.last_updated_at)
      : path === '/token-prices'
        ? Object.values(data.data?.attributes?.last_trade_timestamp ?? {})
        : []
  const seconds = timestamps
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0 && value < 8.64e12)
  if (seconds.length) return {
    upstreamTimestamp: new Date(Math.min(...seconds) * 1000).toISOString(),
    upstreamTimestampSource: path === '/rates' ? 'last_updated_at' : 'last_trade_timestamp',
  }

  const date = Date.parse(headers.get('Date') ?? '')
  return {
    upstreamTimestamp: Number.isFinite(date) ? new Date(date).toISOString() : null,
    upstreamTimestampSource: Number.isFinite(date) ? 'upstream-http-date' : null,
  }
}

function error(status, message, time = {}) {
  return Response.json(
    { error: message, upstreamTimestamp: null, upstreamTimestampSource: null, ...time },
    { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 && { 'Retry-After': '60' }) } },
  )
}

function send(response, hit) {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Quits-Cache', hit ? 'HIT' : 'MISS')
  return new Response(response.body, { headers })
}

export class IpLimit extends DurableObject {
  allow() {
    const minute = Math.floor(Date.now() / 60_000)
    const { kv } = this.ctx.storage
    const previous = kv.get('window')
    const count = previous?.minute === minute ? previous.count : 0
    if (count >= 30) return false
    kv.put('window', { minute, count: count + 1 })
    return true
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (request.method !== 'GET') return error(405, 'Only GET is supported')
    // Wallets such as Phantom verify the app's Mobile Wallet Adapter identity through Digital Asset Links on the
    // identity URI's https domain. This links that domain to the Quits release package and signing certificate.
    if (url.pathname === '/.well-known/assetlinks.json') return Response.json(assetLinks)
    const route = getRoute(url.pathname, url.searchParams)
    if (route === undefined) return error(404, 'Unknown route')
    if (!route) return error(400, 'Invalid route parameters')

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    try {
      if (!(await env.IP_LIMIT.getByName(ip).allow())) return error(429, 'Too many requests. Try again in a minute.')
    } catch {
      return error(503, 'Market data is temporarily unavailable')
    }
    if (!env.COINGECKO_API_KEY) return error(503, 'Market data is temporarily unavailable')

    const cacheKey = new Request(new URL('/cache' + route.path, url.origin))
    const cached = await caches.default.match(cacheKey)
    if (cached) return send(cached, true)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    let time
    try {
      const upstream = await fetch(coingecko + route.path, {
        headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY, Accept: 'application/json' },
        redirect: 'manual',
        signal: controller.signal,
      })
      time = upstreamTime(url.pathname, {}, upstream.headers)
      const upstreamFetchedAt = new Date().toISOString()
      if (!upstream.ok) {
        return error(502, 'CoinGecko could not serve this request', { ...time, upstreamFetchedAt, upstreamStatus: upstream.status })
      }
      let data = await upstream.json()
      time = upstreamTime(url.pathname, data, upstream.headers)
      if (url.pathname === '/skr-mint') {
        const mint = data.platforms?.solana
        if (typeof mint !== 'string' || !mintPattern.test(mint)) return error(502, 'CoinGecko did not return a Solana mint', time)
        data = { id: data.id, mint }
      }
      const response = Response.json({ data, ...time, upstreamFetchedAt }, {
        headers: { 'Cache-Control': 'public, max-age=' + route.ttl },
      })
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()).catch(() => {}))
      return send(response, false)
    } catch {
      return error(502, 'Could not retrieve CoinGecko data', time)
    } finally {
      clearTimeout(timeout)
    }
  },
}
