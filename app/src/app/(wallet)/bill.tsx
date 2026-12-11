import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, Modal, View } from 'react-native'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { decodeBill, explorer, money, sol } from '@/features/bills/bill'
import { localCurrency, type Quote, quote, useCurrencies, useRates } from '@/features/bills/market'
import { confirmPayment, prepareBillPayment } from '@/features/bills/payments'
import { Action, Attribution, Body, CurrencyPicker, ErrorText, Heading, message } from '@/features/bills/ui'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

type Prepared = Awaited<ReturnType<typeof prepareBillPayment>> & { quote: Quote; payer: string; currency: string }
type Payment = { signature: string; lamports: string; payerAmount: number; currency: string; updatedAt: number }

export default function PayBill() {
  const { d } = useLocalSearchParams<{ d?: string }>()
  const router = useRouter()
  const wallet = useMobileWallet()
  const { account, getTransactionSigner } = wallet
  const { client, cluster } = useAppCluster()
  const currencies = useCurrencies()
  const [currency, selectCurrency] = useState('')
  const [error, setError] = useState('')
  const [prepared, setPrepared] = useState<Prepared>()
  const [submitted, setSubmitted] = useState<{ key: string; payment: Payment }>()
  const [confirmedSignature, setConfirmedSignature] = useState('')
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const cur = currency || localCurrency(currencies.data)
  let bill
  let invalid
  try {
    bill = decodeBill(typeof d === 'string' ? 'quits://bill?d=' + d : '')
  } catch (error) {
    invalid = message(error)
  }
  const receiptKey = bill && account ? 'quits:payment:' + bill.to + ':' + bill.id + ':' + account.address : undefined
  const receipt = useQuery({
    queryKey: ['bill-receipt', receiptKey],
    enabled: !!receiptKey,
    queryFn: async (): Promise<Payment | null> => {
      const saved = await AsyncStorage.getItem(receiptKey!)
      return saved ? JSON.parse(saved) : null
    },
  })
  const payment = submitted && submitted.key === receiptKey ? submitted.payment : receipt.data
  const rates = useRates(bill?.cur ?? 'usd', cur, !!bill && !payment)

  let preview: Quote | null = null
  let quoteError
  try {
    preview = bill && !rates.error ? quote(bill, cur, rates.data) : null
  } catch (error) {
    quoteError = message(error)
  }
  const devnet = cluster.id === 'solana:devnet'

  async function confirm(transaction: string) {
    await confirmPayment(client, transaction)
    setConfirmedSignature(transaction)
  }

  if (!bill)
    return (
      <ShellUiPage>
        <ErrorText message={invalid} />
        <Action title="Scan a bill" onPress={() => router.replace('/scan')} />
      </ShellUiPage>
    )

  if (payment)
    return (
      <ShellUiPage>
        <Heading>{confirmedSignature === payment.signature ? 'Payment confirmed' : 'Payment submitted'}</Heading>
        <Body>
          {sol(BigInt(payment.lamports))} · {money(payment.payerAmount, payment.currency)}
        </Body>
        <Body>{payment.signature}</Body>
        <ErrorText message={error} />
        <Action
          title="View payment on Explorer"
          onPress={() => {
            void Linking.openURL(explorer(payment.signature))
          }}
        />
        {confirmedSignature !== payment.signature && (
          <Action
            title={busy ? 'Checking Devnet…' : 'Check confirmation'}
            secondary
            disabled={busy || !devnet}
            onPress={() => {
              setBusy(true)
              setError('')
              void confirm(payment.signature)
                .catch((error) => setError(message(error)))
                .finally(() => setBusy(false))
            }}
          />
        )}
        <Attribution updatedAt={payment.updatedAt} />
        <Action title="Done" secondary onPress={() => router.dismissTo('/')} />
      </ShellUiPage>
    )

  return (
    <ShellUiPage>
      <Heading>{bill.note || 'Pay your share'}</Heading>
      <Body>
        Organizer {bill.to.slice(0, 6)}…{bill.to.slice(-6)}
      </Body>
      <Body>Original share {money(Number(bill.total) / bill.n, bill.cur)}</Body>
      <CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} />
      {preview && (
        <View className="gap-2 rounded-2xl border border-slate-400 p-4">
          <Heading>{money(preview.payerAmount, cur)}</Heading>
          <Body>{sol(preview.lamports)} on Devnet</Body>
          <Body>1 SOL ≈ {money(preview.solUsd, 'usd')}</Body>
        </View>
      )}
      {rates.isPending && <Body>Fetching market rates…</Body>}
      <ErrorText
        message={
          error ||
          (!devnet
            ? 'Switch to Devnet to pay this bill.'
            : account?.address === bill.to
              ? 'Connect a different wallet to pay this bill.'
              : '') ||
          (receipt.error && 'Could not read prior payment status.') ||
          currencies.error?.message ||
          rates.error?.message ||
          quoteError
        }
      />
      {(rates.error || currencies.error) && (
        <Action
          title="Retry market data"
          secondary
          onPress={() => {
            void rates.refetch()
            void currencies.refetch()
          }}
        />
      )}
      <Attribution updatedAt={preview?.updatedAt} />
      {!account ? (
        <WalletUiConnectButton connect={wallet.connect} />
      ) : (
        <Action
          title={busy ? 'Preparing payment…' : 'Review payment'}
          disabled={!devnet || !preview || !receipt.isSuccess || account.address === bill.to || busy}
          onPress={() => {
            if (!preview || operation.current) return
            operation.current = true
            setError('')
            setBusy(true)
            void prepareBillPayment(bill, preview.lamports, { payer: account.address, client, getTransactionSigner })
              .then((tx) => setPrepared({ ...tx, quote: preview, currency: cur, payer: account.address }))
              .catch((error) => setError(message(error)))
              .finally(() => {
                operation.current = false
                setBusy(false)
              })
          }}
        />
      )}
      <Modal
        visible={!!prepared}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!busy) setPrepared(undefined)
        }}
      >
        {prepared && (
          <View className="flex-1 justify-end bg-black/50">
            <View className="gap-4 rounded-t-2xl bg-white p-5 pb-8 dark:bg-slate-950">
              <Heading>Confirm Devnet payment</Heading>
              <Body>
                You pay {sol(prepared.quote.lamports)} (≈ {money(prepared.quote.payerAmount, prepared.currency)}).
              </Body>
              <Body>Organizer receives {sol(prepared.quote.lamports)}.</Body>
              <Body>Estimated network fee {sol(prepared.fee)}.</Body>
              <Attribution updatedAt={prepared.quote.updatedAt} />
              <Action
                title={busy ? 'Waiting for wallet…' : 'Sign and pay'}
                disabled={busy}
                onPress={() => {
                  if (!receiptKey || operation.current) return
                  if (
                    !devnet ||
                    account?.address !== prepared.payer ||
                    Date.now() - prepared.quote.updatedAt > 600_000
                  ) {
                    setPrepared(undefined)
                    setError('The wallet, network or rate changed. Review the payment again.')
                    return
                  }
                  operation.current = true
                  setBusy(true)
                  setError('')
                  void (async () => {
                    try {
                      const signature = await prepared.send()
                      const sent = {
                        signature,
                        lamports: prepared.quote.lamports.toString(),
                        payerAmount: prepared.quote.payerAmount,
                        currency: prepared.currency,
                        updatedAt: prepared.quote.updatedAt,
                      }
                      setSubmitted({ key: receiptKey, payment: sent })
                      await AsyncStorage.setItem(receiptKey, JSON.stringify(sent))
                      await confirm(signature)
                    } catch (error) {
                      setError(message(error))
                    } finally {
                      setPrepared(undefined)
                      setBusy(false)
                      operation.current = false
                    }
                  })()
                }}
              />
              <Action title="Cancel" secondary disabled={busy} onPress={() => setPrepared(undefined)} />
            </View>
          </View>
        )}
      </Modal>
    </ShellUiPage>
  )
}
