import { useQuery } from '@tanstack/react-query'
import { getLocales } from 'expo-localization'
import type { Bill } from './bill'
import { toLamports } from './bill'

const proxy = 'https://quits-proxy.deadletter.workers.dev'
type Coin = Record<string, number | undefined>
type Rates = { 'usd-coin'?: Coin; solana?: Coin }

async function market<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(proxy + path, { signal })
  if (!response.ok) throw new Error('CoinGecko market data is unavailable. Try again.')
  const { data } = (await response.json()) as { data: T }
  return data
}

export function useCurrencies() {
  return useQuery({
    queryKey: ['coingecko', 'currencies'],
    queryFn: async ({ signal }) => {
      const data = await market<string[]>('/currencies', signal)
      if (!Array.isArray(data) || !data.every((item) => typeof item === 'string')) {
        throw new Error('CoinGecko did not return a currency list.')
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
    queryFn: ({ signal }) => market<Rates>('/rates?cur=' + currencies, signal),
    enabled,
    staleTime: 45_000,
    refetchInterval: 45_000,
    retry: false,
  })
}

export type Quote = NonNullable<ReturnType<typeof quote>>

export function quote(bill: Pick<Bill, 'total' | 'cur' | 'n'>, payer: string, rates?: Rates) {
  if (!rates) return null
  const from = rates['usd-coin']?.[bill.cur]
  const to = rates['usd-coin']?.[payer]
  const solUsd = rates.solana?.usd
  const usdcAt = rates['usd-coin']?.last_updated_at
  const solAt = rates.solana?.last_updated_at
  if (
    [from, to, solUsd, usdcAt, solAt].some(
      (value) => typeof value !== 'number' || !Number.isFinite(value) || value <= 0,
    )
  ) {
    throw new Error('CoinGecko did not return every rate this bill needs.')
  }
  const updatedAt = Math.min(usdcAt!, solAt!) * 1000
  if (Date.now() - updatedAt > 600_000)
    throw new Error('CoinGecko rates are stale. Last updated ' + new Date(updatedAt).toLocaleString())
  const share = Number(bill.total) / bill.n
  const usdc = share / from!
  return {
    share,
    usdc,
    payerAmount: usdc * to!,
    lamports: toLamports(usdc / solUsd!),
    solUsd: solUsd!,
    updatedAt,
  }
}
