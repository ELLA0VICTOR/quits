import { UserFacingError } from '@/features/wallet/util/format-error'
import { getAddMemoInstruction } from '@solana-program/memo'
import { getTransferSolInstruction, SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system'
import { type Address, type Lamports, signature } from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { AppState } from 'react-native'
import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { prepareWalletTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import type { Bill, SavedBill } from './bill'
import { tokenAccount } from './ranking'

const memoProgram = 'Memo4c2pN8afCj432Lb7RMVKi9PbQnnW7ewFFaV3oAH'
const memo = (bill: Bill) => 'quits:' + bill.id

export function prepareBillPayment(
  bill: Bill,
  amount: Lamports,
  options: Pick<Parameters<typeof prepareWalletTransaction>[0], 'payer' | 'client' | 'getTransactionSigner'>,
) {
  if (options.payer === bill.to) throw new UserFacingError('Use a different wallet to pay this bill.')
  return prepareWalletTransaction({
    ...options,
    amount,
    instructions: (signer) => [
      getTransferSolInstruction({ source: signer, destination: bill.to, amount }),
      getAddMemoInstruction({ memo: memo(bill) }),
    ],
  })
}

export async function confirmPayment(client: SolanaClient, transaction: string) {
  const id = signature(transaction)
  const deadline = Date.now() + 30_000
  let delay = 500
  while (Date.now() < deadline) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), Math.min(4000, deadline - Date.now()))
    const result = await client.rpc
      .getSignatureStatuses([id], { searchTransactionHistory: true })
      .send({ abortSignal: controller.signal })
      .catch(() => undefined)
      .finally(() => clearTimeout(timeout))
    const status = result?.value[0]
    if (status?.err && status.confirmationStatus !== 'processed') {
      throw new UserFacingError('The network rejected the transaction.')
    }
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return
    await new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, Math.min(delay, deadline - Date.now()))))
    delay = Math.min(delay * 2, 4000)
  }
  throw new UserFacingError('Confirmation is still pending. Use Check confirmation to look up this payment again.')
}

export type Payment = { signature: string; payer: Address; amount: bigint; time: number | null; matched: Address }

export function paidShares(bill: Bill, payments?: Payment[]) {
  return Math.min(bill.n, 1 + new Set(payments?.map((payment) => payment.payer)).size)
}

async function readPayment(
  client: SolanaClient,
  bill: Bill,
  id: string,
  matched: Address,
  ata?: Address,
  mint?: Address,
): Promise<Payment | null> {
  const transaction = await client.rpc
    .getTransaction(signature(id), {
      encoding: 'jsonParsed',
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 1,
    })
    .send()
  if (!transaction?.meta || transaction.meta.err) return null
  const { accountKeys, instructions } = transaction.transaction.message
  const hasMemo = instructions.some(
    (item) => 'parsed' in item && item.programId === memoProgram && (item.parsed as unknown) === memo(bill),
  )
  if (!hasMemo) return null
  const time = transaction.blockTime === null ? null : Number(transaction.blockTime) * 1000

  if (ata && mint) {
    const index = accountKeys.findIndex((key) => key.pubkey === ata)
    const post = transaction.meta.postTokenBalances?.find(
      (row) => row.accountIndex === index && row.mint === mint && row.owner === bill.to,
    )
    const pre = transaction.meta.preTokenBalances?.find((row) => row.accountIndex === index && row.mint === mint)
    const payer = accountKeys[0]?.signer ? accountKeys[0].pubkey : undefined
    if (!post || !payer || payer === bill.to) return null
    const amount = BigInt(post.uiTokenAmount.amount) - BigInt(pre?.uiTokenAmount.amount ?? '0')
    return amount > 0n ? { signature: id, payer, amount, time, matched } : null
  }

  for (const item of instructions) {
    if (!('parsed' in item) || item.programId !== SYSTEM_PROGRAM_ADDRESS) continue
    const parsed = item.parsed as {
      type?: string
      info?: { source?: string; destination?: string; lamports?: number | bigint }
    }
    const payer = accountKeys.find((key) => key.signer && key.pubkey === parsed.info?.source)?.pubkey
    const amount = parsed.info?.lamports
    if (
      parsed.type === 'transfer' &&
      parsed.info?.destination === bill.to &&
      payer &&
      payer !== bill.to &&
      amount &&
      amount > 0
    ) {
      return {
        signature: id,
        payer,
        amount: BigInt(amount),
        time,
        matched,
      }
    }
  }
  return null
}

export function useBillPayments(client: SolanaClient, record?: SavedBill, mint?: Address, organizer = false) {
  const queries = useQueryClient()
  const [poll, setPoll] = useState(false)
  useFocusEffect(
    useCallback(() => {
      setPoll(AppState.currentState !== 'background')
      let grace: ReturnType<typeof setTimeout> | undefined
      const subscription = AppState.addEventListener('change', (state) => {
        clearTimeout(grace)
        if (state === 'active') setPoll(true)
        else if (organizer) grace = setTimeout(() => setPoll(false), 15_000)
        else setPoll(false)
      })
      return () => {
        clearTimeout(grace)
        subscription.remove()
        setPoll(false)
      }
    }, [organizer]),
  )

  return useQuery({
    queryKey: ['bill-payments', record?.bill.net, record?.bill.id, record?.bill.to, mint],
    enabled: poll && !!record && (record.bill.net === 'devnet' || !!mint),
    refetchInterval: 5000,
    refetchIntervalInBackground: organizer,
    staleTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!record) return []
      const { bill, createdAt } = record
      const ata = mint ? await tokenAccount(bill.to, mint) : undefined
      async function list(address: Address) {
        const matches: string[] = []
        let before: ReturnType<typeof signature> | undefined
        for (let page = 0; ; page++) {
          const rows = await client.rpc
            .getSignaturesForAddress(address, { commitment: 'confirmed', limit: 50, ...(before && { before }) })
            .send({ abortSignal: signal })
          const recent = rows.filter(
            (row) => row.blockTime === null || Number(row.blockTime) * 1000 >= createdAt - 15_000,
          )
          matches.push(
            ...recent.filter((row) => row.err === null && row.memo?.includes(memo(bill))).map((row) => row.signature),
          )
          if (rows.length < 50 || recent.length < rows.length || (!createdAt && page >= 4)) return matches
          before = rows[rows.length - 1].signature
        }
      }
      const candidates = new Map<string, Address>()
      const addresses = ata ? [bill.to, ata] : [bill.to]
      const feeds = await Promise.allSettled(addresses.map(list))
      const primary = feeds[ata ? 1 : 0]
      if (primary.status === 'rejected' && feeds.every((feed) => feed.status === 'rejected')) throw primary.reason
      feeds.forEach((feed, index) => {
        if (feed.status === 'fulfilled') for (const id of feed.value) candidates.set(id, addresses[index])
      })
      const payments = await Promise.all(
        [...candidates].map(async ([id, matched]) => {
          const key = ['bill-payment', bill.net, bill.id, bill.to, id]
          const cached = queries.getQueryData<Payment>(key)
          if (cached) return { ...cached, matched }
          const payment = await readPayment(client, bill, id, matched, ata, mint)
          if (payment) queries.setQueryData(key, payment)
          return payment
        }),
      )
      const previous = queries.getQueryData<Payment[]>(['bill-payments', bill.net, bill.id, bill.to, mint]) ?? []
      const merged = new Map(previous.map((payment) => [payment.signature, payment]))
      for (const payment of payments) if (payment) merged.set(payment.signature, payment)
      return [...merged.values()].sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
    },
  })
}
