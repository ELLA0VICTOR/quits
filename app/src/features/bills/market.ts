import { UserFacingError } from '@/features/wallet/util/format-error'
import { useQuery } from '@tanstack/react-query'
import { getLocales } from 'expo-localization'
import { address } from '@solana/kit'
import type { Bill } from './bill'
import { toLamports } from './bill'

const proxy = 'https://quits-proxy.deadletter.workers.dev'
type Coin = Record<string, number | undefined>
type Rates = { 'usd-coin'?: Coin; solana?: Coin; seeker?: Coin; upstreamFetchedAt?: string }

export async function marketResponse<T>(path: string, signal?: AbortSignal) {
  try {
    const response = await fetch(proxy + path, { signal })
    if (!response.ok) throw new Error('Market data unavailable')
    return (await response.json()) as { data: T; upstreamFetchedAt?: string }
  } catch {
    throw new UserFacingError('CoinGecko market data is unavailable. Try again shortly.')
  }
}

async function market<T>(path: string, signal?: AbortSignal) {
  return (await marketResponse<T>(path, signal)).data
}

export function useSkrMint(enabled: boolean) {
  return useQuery({
    queryKey: ['coingecko', 'skr-mint'],
    queryFn: async ({ signal }) => address((await market<{ mint: string }>('/skr-mint', signal)).mint),
    enabled,
    staleTime: 300_000,
    retry: false,
  })
}

export function useCurrencies() {
  return useQuery({
    queryKey: ['coingecko', 'currencies'],
    queryFn: async ({ signal }) => {
      const data = await market<string[]>('/currencies', signal)
      if (!Array.isArray(data) || !data.every((item) => typeof item === 'string')) {
        throw new UserFacingError('CoinGecko did not return a currency list.')
      }
      return data
    },
    staleTime: 300_000,
    retry: false,
  })
}

export function localCurrency(currencies?: string[]) {
  const currency = getLocales()[0]?.currencyCode?.toLowerCase()
  return currency && currencies?.includes(currency) ? currency : 'usd'
}

export function useRates(organizer: string, payer = organizer, enabled = true) {
  const currencies = [...new Set([organizer, payer, 'usd'])].sort().join(',')
  return useQuery({
    queryKey: ['coingecko', 'rates', currencies],
    queryFn: async ({ signal }) => {
      const { data, upstreamFetchedAt } = await marketResponse<Rates>('/rates?cur=' + currencies, signal)
      return { ...data, upstreamFetchedAt }
    },
    enabled,
    staleTime: 45_000,
    refetchInterval: 45_000,
    retry: false,
  })
}

export type Quote = NonNullable<ReturnType<typeof quote>>

export function quote(
  bill: Pick<Bill, 'total' | 'cur' | 'n'> & Partial<Pick<Bill, 'settle'>>,
  payer: string,
  rates?: Rates,
) {
  if (!rates) return null
  const from = rates['usd-coin']?.[bill.cur]
  const to = rates['usd-coin']?.[payer]
  const solUsd = rates.solana?.usd
  const usdcAt = rates['usd-coin']?.last_updated_at
  const solAt = rates.solana?.last_updated_at
  const usdcUsd = rates['usd-coin']?.usd
  const skrUsd = rates.seeker?.usd
  const skrAt = rates.seeker?.last_updated_at
  const required = [from, to, solUsd, usdcAt, solAt, usdcUsd]
  if (bill.settle === 'SKR') required.push(skrUsd, skrAt)
  if (required.some((value) => typeof value !== 'number' || !Number.isFinite(value) || value <= 0)) {
    throw new UserFacingError('CoinGecko did not return every rate this bill needs.')
  }
  const updatedAt = Math.min(usdcAt!, solAt!, ...(bill.settle === 'SKR' ? [skrAt!] : [])) * 1000
  if (Date.now() - updatedAt > 600_000)
    throw new UserFacingError('CoinGecko rates are stale. Last updated ' + new Date(updatedAt).toLocaleString())
  const share = Number(bill.total) / bill.n
  const usdBillSettledInUsdc = bill.cur === 'usd' && bill.settle === 'USDC'
  const usdc = usdBillSettledInUsdc ? share : share / from!
  return {
    share,
    usdc,
    usd: usdc * usdcUsd!,
    settlement: bill.settle === 'SKR' ? (usdc * usdcUsd!) / skrUsd! : usdc,
    payerAmount: payer === bill.cur ? share : usdc * to!,
    lamports: toLamports(usdc / solUsd!),
    solUsd: solUsd!,
    updatedAt,
  }
}
