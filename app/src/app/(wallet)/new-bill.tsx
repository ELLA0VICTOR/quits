import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { makeBill, money, saveBill } from '@/features/bills/bill'
import { localCurrency, quote, useCurrencies, useRates, useSkrMint } from '@/features/bills/market'
import {
  Action,
  Attribution,
  Body,
  Chip,
  CurrencyPicker,
  ErrorText,
  Field,
  Heading,
  message,
  Panel,
  Screen,
} from '@/features/bills/ui'

export default function NewBill() {
  const router = useRouter()
  const queries = useQueryClient()
  const { account } = useMobileWallet()
  const { cluster } = useAppCluster()
  const currencies = useCurrencies()
  const [total, setTotal] = useState('')
  const [currency, selectCurrency] = useState('')
  const [people, setPeople] = useState('2')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [receive, setReceive] = useState<'USDC' | 'SKR'>('USDC')
  const net = cluster.id === 'solana:mainnet' ? 'mainnet' : cluster.id === 'solana:devnet' ? 'devnet' : undefined
  const settle = net === 'mainnet' ? receive : 'SOL'
  const skr = useSkrMint(settle === 'SKR')
  const cur = currency || localCurrency(currencies.data)
  const n = Number(people)
  const validTotal = /^\d{1,10}(\.\d{1,6})?$/.test(total) && Number(total) > 0
  const ready = validTotal && Number.isInteger(n) && n >= 2 && n <= 20 && currencies.data?.includes(cur) === true
  const rates = useRates(cur, cur, ready)
  let preview
  let quoteError
  try {
    preview = ready ? quote({ total, cur, n, settle }, cur, rates.data) : null
  } catch (error) {
    quoteError = message(error)
  }

  return (
    <Screen
      fullHeight
      right={<Chip>{net === 'mainnet' ? 'Mainnet' : net === 'devnet' ? 'Devnet' : cluster.label}</Chip>}
    >
      <Heading>New bill</Heading>
      <Body>Total amount</Body>
      <Field
        accessibilityLabel="Total amount"
        keyboardType="decimal-pad"
        placeholder="0.00"
        value={total}
        onChangeText={(value) => setTotal(value.replace(',', '.'))}
      />
      <CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} />
      <Body>People splitting the bill, including you</Body>
      <Field
        accessibilityLabel="Number of people"
        keyboardType="number-pad"
        placeholder="2 to 20"
        maxLength={2}
        value={people}
        onChangeText={setPeople}
      />
      {net === 'mainnet' ? (
        <>
          <Body>Receive in {receive}</Body>
          <Action
            title={receive === 'USDC' ? 'Receive in SKR' : 'Receive in USDC'}
            secondary
            onPress={() => setReceive(receive === 'USDC' ? 'SKR' : 'USDC')}
          />
        </>
      ) : (
        <Body>Receive in SOL on Devnet</Body>
      )}
      <Field
        accessibilityLabel="Bill note"
        placeholder="Add a note (optional)"
        maxLength={40}
        value={note}
        onChangeText={setNote}
      />
      {preview && (
        <Panel>
          <Body>
            Each person pays {money(preview.share, cur)} (≈{' '}
            {settle === 'SOL' ? preview.usdc.toFixed(2) + ' USDC' : preview.settlement.toFixed(6) + ' ' + settle})
          </Body>
        </Panel>
      )}
      {ready && rates.isFetching && !preview && <Body>Fetching market rates…</Body>}
      <ErrorText
        message={
          error ||
          (!account ? 'Connect a wallet first.' : !net ? 'Switch to Devnet or Mainnet to create a bill.' : '') ||
          (currencies.error && message(currencies.error, 'Could not load the currency list.')) ||
          (rates.error &&
            (rates.data
              ? 'Rate refresh failed. Showing the last rate, fetched at the time below.'
              : message(rates.error, 'Could not load the exchange rate.'))) ||
          (settle === 'SKR' && skr.error && message(skr.error, 'Could not load the SKR settlement mint.')) ||
          quoteError
        }
      />
      {(currencies.error || rates.error || (settle === 'SKR' && skr.error)) && (
        <Action
          title="Retry market data"
          secondary
          onPress={() => {
            void currencies.refetch()
            if (ready) void rates.refetch()
            if (settle === 'SKR') void skr.refetch()
          }}
        />
      )}
      <Attribution updatedAt={preview?.updatedAt} />
      <Action
        title={saving ? 'Creating bill…' : 'Create bill'}
        disabled={!account || !net || !ready || !preview || saving || (settle === 'SKR' && !skr.data)}
        onPress={() => {
          if (!account || !net || saving) return
          setSaving(true)
          setError('')
          void (async () => {
            try {
              const bill = makeBill({ to: account.address, total, cur, n, net, settle, note: note.trim() || undefined })
              await saveBill(bill)
              void queries.invalidateQueries({ queryKey: ['local-bills'] })
              router.replace({ pathname: '/organizer', params: { id: bill.id } })
            } catch (error) {
              setError(message(error))
            } finally {
              setSaving(false)
            }
          })()
        }}
      />
    </Screen>
  )
}
