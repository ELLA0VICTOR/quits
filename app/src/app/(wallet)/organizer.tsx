import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { createSolanaDevnet, createSolanaMainnet } from '@wallet-ui/react-native-kit'
import type { Address } from '@solana/kit'
import { createSolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { encodeBill, explorer, money, readBills, sol, units } from '@/features/bills/bill'
import { quote, useRates, useSkrMint } from '@/features/bills/market'
import { paidShares, useBillPayments } from '@/features/bills/payments'
import { usePaymentAlerts } from '@/features/bills/payment-alerts'
import { usdcMint } from '@/features/bills/ranking'
import { Action, Attribution, Body, ErrorText, Heading, message, Panel } from '@/features/bills/ui'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const devnet = createSolanaClient(createSolanaDevnet({ url: 'https://api.devnet.solana.com' }))
const mainnet = createSolanaClient(createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }))

function Payer({ address }: { address: Address }) {
  const sgt = useHasSeekerGenesisToken(address)
  return (
    <Body>
      {address.slice(0, 5)}…{address.slice(-5)}
      {sgt.data === true ? ' · Seeker verified' : ''}
    </Body>
  )
}

export default function Organizer() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const saved = useQuery({ queryKey: ['local-bills'], queryFn: readBills })
  const record = saved.data?.find((item) => item.bill.id === id)
  const bill = record?.bill
  const skr = useSkrMint(bill?.settle === 'SKR')
  const mint = bill?.settle === 'USDC' ? usdcMint : bill?.settle === 'SKR' ? skr.data : undefined
  const payments = useBillPayments(bill?.net === 'mainnet' ? mainnet : devnet, record, mint, true)
  const alerts = usePaymentAlerts(bill, payments.data)
  const rates = useRates(bill?.cur ?? 'usd', bill?.cur, !!bill)
  const [copyState, setCopyState] = useState('')
  let preview
  let quoteError
  try {
    preview = bill && !rates.error ? quote(bill, bill.cur, rates.data) : null
  } catch (error) {
    quoteError = message(error)
  }
  if (!bill)
    return (
      <ShellUiPage>
        <Body>{saved.isPending ? 'Loading bill…' : 'Bill unavailable on this device.'}</Body>
        {saved.error && <Action title="Try again" onPress={() => void saved.refetch()} />}
      </ShellUiPage>
    )

  const link = encodeBill(bill)
  const received = payments.data ?? []
  const paid = paidShares(bill, received)
  return (
    <ShellUiPage>
      <Heading>{bill.note || 'Share this bill'}</Heading>
      <Panel>
        <Body>
          Each person owes {money(Number(bill.total) / bill.n, bill.cur)}
          {preview
            ? ' (≈ ' +
              (bill.settle === 'SOL'
                ? preview.usdc.toFixed(2) + ' USDC'
                : preview.settlement.toFixed(6) + ' ' + bill.settle) +
              ')'
            : ''}
          .
        </Body>
        <Attribution updatedAt={preview?.updatedAt} />
      </Panel>
      <View className="self-center rounded-2xl bg-white p-3" accessibilityLabel="Bill QR code">
        <QRCode value={link} size={220} quietZone={10} />
      </View>
      <Action
        title="Copy bill link"
        onPress={() => {
          void Clipboard.setStringAsync(link).then(
            () => setCopyState('Bill link copied.'),
            () => setCopyState('Could not copy bill link.'),
          )
        }}
      />
      {!!copyState && <Body>{copyState}</Body>}
      <Panel>
        <Heading>
          {paid} of {bill.n} paid
        </Heading>
        <View
          className="h-2 overflow-hidden rounded-full bg-indigo-200 dark:bg-slate-700"
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: bill.n, now: paid }}
        >
          <View
            className="h-full rounded-full bg-indigo-700 dark:bg-indigo-400"
            style={{ width: `${(paid / bill.n) * 100}%` }}
          />
        </View>
        <Body>{paid === bill.n ? 'Bill fully paid.' : 'Your share is included.'}</Body>
      </Panel>
      {!alerts.enabled && <Action title="Enable payment alerts" secondary onPress={() => void alerts.enable()} />}
      <ErrorText
        message={
          alerts.error ||
          (payments.error && 'Could not refresh payments on Solana. The bill will keep checking.') ||
          (skr.error && message(skr.error)) ||
          (rates.error && message(rates.error)) ||
          quoteError
        }
      />
      {received.length === 0 && (
        <Body>
          {payments.isFetching
            ? 'Checking for payments…'
            : 'Waiting for payments on ' + (bill.net === 'mainnet' ? 'Mainnet' : 'Devnet') + '.'}
        </Body>
      )}
      {received.map((payment) => (
        <View key={payment.signature} className="gap-2 rounded-xl border border-slate-400 p-3">
          <Payer address={payment.payer} />
          <Body>Paid {bill.settle === 'SOL' ? sol(payment.amount) : units(payment.amount, 6) + ' ' + bill.settle}</Body>
          {payment.time !== null && <Body>{new Date(payment.time).toLocaleString()}</Body>}
          <Action
            title="View payment on Explorer"
            secondary
            onPress={() => {
              void Linking.openURL(explorer(payment.signature, bill.net))
            }}
          />
        </View>
      ))}
    </ShellUiPage>
  )
}
