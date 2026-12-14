import { UserFacingError } from '@/features/wallet/util/format-error'
import { address, type Address } from '@solana/kit'
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { marketResponse } from './market'

export const solMint = address('So11111111111111111111111111111111111111112')
export const usdcMint = address('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')
// Only used to name the card. Settlement still uses the mint the proxy returns from /skr-mint.
const skrMint = address('SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3')
const token2022 = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
const maxPoolChecks = 8

export async function tokenAccount(owner: Address, mint: Address, tokenProgram = TOKEN_PROGRAM_ADDRESS as Address) {
  const [ata] = await findAssociatedTokenPda({ owner, mint, tokenProgram })
  return ata
}

type Holding = { mint: Address; amount: bigint; decimals: number; native: boolean }
export type RankedToken = Holding & {
  label: string
  price?: number
  fetchedAt?: string
  liquidity?: number
  profit?: number
  reason: string
  eligible: boolean
}

async function getHoldings(client: SolanaClient, owner: Address, signal: AbortSignal) {
  const options = { abortSignal: signal }
  const [sol, ...accounts] = await Promise.all([
    client.rpc.getBalance(owner, { commitment: 'confirmed' }).send(options),
    ...[TOKEN_PROGRAM_ADDRESS, token2022].map((programId) =>
      client.rpc
        .getTokenAccountsByOwner(owner, { programId }, { encoding: 'jsonParsed', commitment: 'confirmed' })
        .send(options),
    ),
  ])
  const holdings: Holding[] = []
  if (sol.value > 0n) holdings.push({ mint: solMint, amount: sol.value, decimals: 9, native: true })
  for (const row of accounts.flatMap((result) => result.value)) {
    const { mint, tokenAmount, state } = row.account.data.parsed.info
    if (state !== 'initialized' || BigInt(tokenAmount.amount) === 0n) continue
    if (row.pubkey !== (await tokenAccount(owner, mint, row.account.owner))) continue
    holdings.push({ mint, amount: BigInt(tokenAmount.amount), decimals: Number(tokenAmount.decimals), native: false })
  }
  return holdings
}

type PriceData = { data: { attributes: { token_prices: Record<string, string> } } }
type PoolData = { data: { attributes: { reserve_in_usd: string } }[] }
type TokenPnl = {
  network: string
  address: string
  symbol: string
  unrealized_pnl_usd: string | null
  average_buy_price_usd?: string
}
type PnlData = { data: { attributes: { token_stats: TokenPnl[] } } }

// CoinGecko gives unrealized PnL in USD and the average buy price. The percentage compares that buy price with
// the current CoinGecko price, and is only shown when both agree on the direction.
function pnlReason(label: string, profit: number, averageBuy: number, price: number) {
  const percent = averageBuy > 0 ? (price / averageBuy - 1) * 100 : NaN
  const showPercent = Number.isFinite(percent) && Math.sign(percent) === Math.sign(profit) && Math.abs(percent) >= 1
  const size = showPercent ? Math.round(Math.abs(percent)) + '%' : '$' + Math.abs(profit).toFixed(2)
  return profit > 0
    ? `You're up ${size} on ${label}`
    : `You're down ${size} on ${label}, paying with it locks in the loss`
}

export function useRanking(
  client: SolanaClient,
  owner: Address | undefined,
  settle: Address | undefined,
  shareUsd?: number,
  // CoinGecko's on-chain price endpoint returns null for some tokens (USDC among them). For the settlement token
  // the bill already has a CoinGecko simple price, so that is used instead.
  settlePrice?: { usd: number; fetchedAt?: string },
) {
  return useQuery({
    queryKey: ['mainnet-ranking', owner, settle, shareUsd],
    enabled: !!owner && !!settle && !!shareUsd,
    // Rates refresh every 45 s and move the share slightly, which changes this key. Keep the current cards on
    // screen while the new ranking loads, so the list doesn't blink.
    placeholderData: keepPreviousData,
    staleTime: 45_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!owner || !settle || !shareUsd) throw new UserFacingError('Payment details are missing.')
      const [holdings, pnl] = await Promise.all([
        getHoldings(client, owner, signal),
        marketResponse<PnlData>('/wallet-pnl?owner=' + owner, signal).catch(() => undefined),
      ])
      const stats = pnl?.data?.data?.attributes?.token_stats?.filter((entry) => entry.network === 'solana') ?? []
      const mints = [...new Set(holdings.map((holding) => holding.mint))].sort()
      const prices = new Map<Address, { price?: number; fetchedAt?: string }>()
      for (let start = 0; start < mints.length; start += 100) {
        const batch = mints.slice(start, start + 100)
        const { data, upstreamFetchedAt } = await marketResponse<PriceData>(
          '/token-prices?mints=' + batch.join(','),
          signal,
        )
        for (const mint of batch) {
          const price = Number(data.data.attributes.token_prices[mint])
          prices.set(mint, {
            price: Number.isFinite(price) && price > 0 ? price : undefined,
            fetchedAt: upstreamFetchedAt,
          })
        }
      }

      // Each pool check is one proxy request, and the proxy allows 30 per minute per IP. Wallets full of small
      // tokens would use that up and break the rate refresh, so only the largest holdings are checked.
      const valueUsd = (holding: Holding) =>
        (Number(holding.amount) / 10 ** holding.decimals) * (prices.get(holding.mint)?.price ?? 0)
      const poolChecked = new Set(
        holdings
          .filter((holding) => holding.mint !== settle && valueUsd(holding) >= shareUsd * 1.05)
          .sort((a, b) => valueUsd(b) - valueUsd(a))
          .map((holding) => holding.mint)
          .filter((mint, index, list) => list.indexOf(mint) === index)
          .slice(0, maxPoolChecks),
      )
      const pools = new Map<Address, Promise<number | undefined>>()
      const cards = await Promise.all(
        holdings.map(async (holding): Promise<RankedToken> => {
          const { mint, amount, decimals, native } = holding
          const onchain = prices.get(mint)
          const market =
            !onchain?.price && mint === settle && settlePrice
              ? { price: settlePrice.usd, fetchedAt: settlePrice.fetchedAt }
              : onchain
          const pnl = native ? undefined : stats.find((entry) => entry.address === mint)
          const profit = pnl?.unrealized_pnl_usd == null ? undefined : Number(pnl.unrealized_pnl_usd)
          const label = native
            ? 'SOL'
            : mint === solMint
              ? 'Wrapped SOL'
              : mint === usdcMint
                ? 'USDC'
                : mint === settle || mint === skrMint
                  ? 'SKR'
                  : pnl?.symbol || mint.slice(0, 6) + '…' + mint.slice(-4)
          const base = { ...holding, ...market, label, profit: Number.isFinite(profit) ? profit : undefined }
          if (!market?.price) return { ...base, eligible: false, reason: 'CoinGecko price unavailable' }
          if ((Number(amount) / 10 ** decimals) * market.price < shareUsd * 1.05) {
            return { ...base, eligible: false, reason: 'Balance is below the share plus 5%' }
          }
          if (mint === settle) return { ...base, eligible: true, reason: 'No swap needed' }
          if (!poolChecked.has(mint)) {
            return {
              ...base,
              eligible: false,
              reason: `Not checked: Quits checks your ${maxPoolChecks} largest holdings`,
            }
          }

          let pool = pools.get(mint)
          if (!pool) {
            pool = marketResponse<PoolData>('/token-pools?mint=' + mint, signal)
              .then(({ data }) => Number(data.data[0]?.attributes.reserve_in_usd))
              .catch(() => undefined)
            pools.set(mint, pool)
          }
          const liquidity = await pool
          if (liquidity === undefined || !Number.isFinite(liquidity)) {
            return { ...base, eligible: false, reason: 'Pool liquidity unavailable' }
          }
          if (liquidity < shareUsd * 20) return { ...base, eligible: false, reason: 'Pool too thin for this payment' }
          const reason =
            base.profit === undefined || base.profit === 0
              ? 'Top pool liquidity $' + Math.round(liquidity).toLocaleString()
              : pnlReason(label, base.profit, Number(pnl?.average_buy_price_usd), market.price)
          return { ...base, eligible: true, liquidity, reason }
        }),
      )
      cards.sort(
        (a, b) =>
          Number(b.eligible) - Number(a.eligible) ||
          Number(b.mint === settle) - Number(a.mint === settle) ||
          Math.sign(b.profit ?? 0) - Math.sign(a.profit ?? 0) ||
          (b.liquidity ?? 0) - (a.liquidity ?? 0),
      )
      return { cards, pnlAvailable: cards.some((card) => card.profit !== undefined) }
    },
  })
}
