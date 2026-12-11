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

const memoProgram = 'Memo4c2pN8afCj432Lb7RMVKi9PbQnnW7ewFFaV3oAH'
const memo = (bill: Bill) => 'quits:' + bill.id

export function prepareBillPayment(
  bill: Bill,
  amount: Lamports,
  options: Pick<Parameters<typeof prepareWalletTransaction>[0], 'payer' | 'client' | 'getTransactionSigner'>,
) {
  if (options.payer === bill.to) throw new Error('Use a different wallet to pay this bill.')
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
  for (let attempt = 0; attempt < 20; attempt++) {
    const { value } = await client.rpc
      .getSignatureStatuses([signature(transaction)], { searchTransactionHistory: true })
      .send()
    const status = value[0]
    if (status?.err) throw new Error('Devnet rejected the transaction.')
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return
    await new Promise<void>((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error('Devnet confirmation is still pending. Check the transaction before retrying.')
}

type Payment = { signature: string; payer: Address; lamports: bigint; time: number | null }

async function readPayment(client: SolanaClient, bill: Bill, id: string): Promise<Payment | null> {
  const transaction = await client.rpc
    .getTransaction(signature(id), {
      encoding: 'jsonParsed',
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    })
    .send()
  if (!transaction?.meta || transaction.meta.err) return null
  const { accountKeys, instructions } = transaction.transaction.message
  const hasMemo = instructions.some(
    (item) => 'parsed' in item && item.programId === memoProgram && (item.parsed as unknown) === memo(bill),
  )
  if (!hasMemo) return null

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
        lamports: BigInt(amount),
        time: transaction.blockTime === null ? null : Number(transaction.blockTime) * 1000,
      }
    }
  }
  return null
}

export function useBillPayments(client: SolanaClient, record?: SavedBill) {
  const queries = useQueryClient()
  const [poll, setPoll] = useState(false)
  useFocusEffect(
    useCallback(() => {
      setPoll(AppState.currentState !== 'background')
      const subscription = AppState.addEventListener('change', (state) => setPoll(state === 'active'))
      return () => {
        subscription.remove()
        setPoll(false)
      }
    }, []),
  )

  return useQuery({
    queryKey: ['bill-payments', record?.bill.id, record?.bill.to],
    enabled: poll && !!record,
    refetchInterval: 5000,
    staleTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!record) return []
      const { bill, createdAt } = record
      const candidates: string[] = []
      let before: ReturnType<typeof signature> | undefined
      for (;;) {
        const rows = await client.rpc
          .getSignaturesForAddress(bill.to, {
            commitment: 'confirmed',
            limit: 50,
            ...(before && { before }),
          })
          .send({ abortSignal: signal })

        const recent = rows.filter(
          (row) => row.blockTime === null || Number(row.blockTime) * 1000 >= createdAt - 15_000,
        )
        candidates.push(
          ...recent.filter((row) => row.err === null && row.memo?.includes(memo(bill))).map((row) => row.signature),
        )
        if (rows.length < 50 || recent.length < rows.length) break
        before = rows[rows.length - 1].signature
      }
      const payments = await Promise.all(
        candidates.map(async (id) => {
          const key = ['bill-payment', bill.id, bill.to, id]
          const cached = queries.getQueryData<Payment>(key)
          if (cached) return cached
          const payment = await readPayment(client, bill, id)
          if (payment) queries.setQueryData(key, payment)
          return payment
        }),
      )
      return payments.filter((payment): payment is Payment => payment !== null)
    },
  })
}
