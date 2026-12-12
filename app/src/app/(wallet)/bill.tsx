import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, Modal, View } from 'react-native'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { type Bill, decodeBill, explorer, money, sol } from '@/features/bills/bill'
import { localCurrency, type Quote, quote, useCurrencies, useRates, useSkrMint } from '@/features/bills/market'
import { confirmPayment, paidShares, prepareBillPayment, useBillPayments } from '@/features/bills/payments'
import { prepareMainnetPayment } from '@/features/bills/mainnet-payment'
import { type RankedToken, usdcMint, useRanking } from '@/features/bills/ranking'
import { Action, Attribution, Body, CurrencyPicker, ErrorText, Heading, message, Panel } from '@/features/bills/ui'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

type Amounts = {
  pay: string
  receives: string
  payerAmount: number
  maxPay?: string
  deposits?: { label: string; amount: bigint }[]
  priceFetchedAt?: string
}
type Prepared = Awaited<ReturnType<typeof prepareBillPayment>> &
  Amounts & { quote: Quote; payer: string; currency: string }
type Payment = {
  signature: string
  lamports?: string
  pay?: string
  receives?: string
  payerAmount: number
  currency: string
  updatedAt: number
  priceFetchedAt?: string
}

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
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const cur = currency || localCurrency(currencies.data)
  let bill: Bill | undefined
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
  const sgt = useHasSeekerGenesisToken(bill?.to)
  const skr = useSkrMint(bill?.settle === 'SKR')
  const mint = bill?.settle === 'USDC' ? usdcMint : skr.data
  const rightNetwork = !!bill && cluster.id === 'solana:' + bill.net
  const networkName = bill?.net === 'mainnet' ? 'Mainnet' : 'Devnet'
  const tracking = useBillPayments(
    client,
    bill && account && rightNetwork && !payment ? { bill, createdAt: bill.issuedAt ?? 0 } : undefined,
    bill?.net === 'mainnet' ? mint : undefined,
  )
  const fullyPaid = !!bill && !!tracking.data && paidShares(bill, tracking.data) === bill.n
  const canReview = tracking.isSuccess && !tracking.isError && !fullyPaid && receipt.isSuccess
  const confirmation = useQuery({
    queryKey: ['payment-confirmation', bill?.net, payment?.signature],
    enabled: !!payment && rightNetwork,
    queryFn: async () => {
      await confirmPayment(client, payment!.signature)
      return true
    },
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  })

  let preview: Quote | null = null
  let quoteError
  try {
    preview = bill && !rates.error ? quote(bill, cur, rates.data) : null
  } catch (error) {
    quoteError = message(error)
  }
  const eligibleOwner =
    bill?.net === 'mainnet' && rightNetwork && !payment && account?.address !== bill?.to ? account?.address : undefined
  const ranking = useRanking(client, eligibleOwner, mint, preview?.usd)

  function review(token?: RankedToken) {
    if (!bill || !preview || !account || !rightNetwork || !canReview || operation.current) return
    operation.current = true
    setError('')
    setBusy(true)
    const options = { payer: account.address, client, getTransactionSigner }
    const tx =
      bill.net === 'devnet'
        ? prepareBillPayment(bill, preview.lamports, options).then((value) => ({
            ...value,
            pay: sol(preview.lamports),
            receives: sol(preview.lamports),
            payerAmount: preview.payerAmount,
          }))
        : token && mint
          ? prepareMainnetPayment(bill, preview, token, mint, options)
          : Promise.reject(new Error('Choose a payment token.'))
    void tx
      .then((value) => setPrepared({ ...value, quote: preview, currency: cur, payer: account.address }))
      .catch((error) => setError(message(error, 'The network could not prepare this payment. Try again.')))
      .finally(() => {
        operation.current = false
        setBusy(false)
      })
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
        <Panel>
          <Heading>{confirmation.data ? 'Payment confirmed' : 'Payment submitted'}</Heading>
          <Body>
            {payment.pay ?? sol(BigInt(payment.lamports ?? '0'))} · {money(payment.payerAmount, payment.currency)}
          </Body>
          {payment.receives && <Body>Organizer receives {payment.receives}</Body>}
        </Panel>
        {payment.priceFetchedAt && <Body>Price fetched {new Date(payment.priceFetchedAt).toLocaleString()}</Body>}
        <Body>{payment.signature}</Body>
        <ErrorText
          message={
            error ||
            (confirmation.error &&
              message(confirmation.error, 'Could not check confirmation. Try the lookup again.')) ||
            (!rightNetwork ? 'Switch to ' + networkName + ' to check confirmation.' : undefined)
          }
        />
        <Action
          title="View payment on Explorer"
          onPress={() => {
            void Linking.openURL(explorer(payment.signature, bill.net))
          }}
        />
        {!confirmation.data && (
          <Action
            title={confirmation.isFetching ? 'Checking confirmation…' : 'Check confirmation'}
            secondary
            disabled={confirmation.isFetching || !rightNetwork}
            onPress={() => {
              void confirmation.refetch()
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
        {sgt.data === true ? ' · Seeker verified' : ''}
      </Body>
      <Body>Original share {money(Number(bill.total) / bill.n, bill.cur)}</Body>
      <CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} />
      {preview && (
        <Panel>
          <Heading>{money(preview.payerAmount, cur)}</Heading>
          {bill.net === 'devnet' ? (
            <>
              <Body>{sol(preview.lamports)} · Devnet: SOL only</Body>
              <Body>Reference rate: mainnet market data. 1 SOL ≈ {money(preview.solUsd, 'usd')}</Body>
            </>
          ) : (
            <Body>
              Organizer receives {preview.settlement.toFixed(6)} {bill.settle} per share
            </Body>
          )}
        </Panel>
      )}
      {rates.isPending && <Body>Fetching market rates…</Body>}
      <ErrorText
        message={
          error ||
          (!rightNetwork
            ? 'Switch to ' + networkName + ' to pay this bill.'
            : account?.address === bill.to
              ? 'Connect a different wallet to pay this bill.'
              : '') ||
          (receipt.error && 'Could not read prior payment status.') ||
          (tracking.error && 'Could not check this bill on Solana. Try again before paying.') ||
          (currencies.error && message(currencies.error, 'Could not load the currency list.')) ||
          (rates.error && message(rates.error, 'Could not load the exchange rate.')) ||
          (skr.error && message(skr.error, 'Could not load the SKR settlement mint.')) ||
          (ranking.error && message(ranking.error, 'Could not load your wallet balances or market data.')) ||
          quoteError
        }
      />
      {(rates.error || currencies.error || skr.error || ranking.error || tracking.error) && (
        <Action
          title="Try again"
          secondary
          onPress={() => {
            void rates.refetch()
            void currencies.refetch()
            if (bill.settle === 'SKR') void skr.refetch()
            if (ranking.error) void ranking.refetch()
            if (tracking.error) void tracking.refetch()
          }}
        />
      )}
      <Attribution updatedAt={preview?.updatedAt} />
      {fullyPaid ? (
        <Panel>
          <Heading>Bill fully paid</Heading>
          <Body>All {bill.n} shares are accounted for.</Body>
        </Panel>
      ) : !account ? (
        <WalletUiConnectButton connect={wallet.connect} />
      ) : bill.net === 'devnet' ? (
        <Action
          title={busy ? 'Preparing payment…' : 'Review payment'}
          disabled={!rightNetwork || !preview || !canReview || account.address === bill.to || busy}
          onPress={() => review()}
        />
      ) : (
        eligibleOwner && (
          <>
            <Heading>Pay with</Heading>
            {ranking.isFetching && <Body>Checking mainnet balances and liquidity…</Body>}
            {ranking.data && !ranking.data.pnlAvailable && <Body>Profit/loss unavailable</Body>}
            {ranking.data?.cards.length === 0 && <Body>No spendable tokens found in this wallet.</Body>}
            {ranking.data?.cards.map((token) => (
              <View key={token.mint + String(token.native)} className="gap-2 rounded-xl border border-slate-400 p-3">
                <Body>{token.label}</Body>
                {token.eligible && token.price && preview && (
                  <Body>
                    Estimated{' '}
                    {(preview.usd / token.price).toLocaleString(undefined, {
                      maximumFractionDigits: token.decimals > 12 ? 12 : token.decimals,
                    })}{' '}
                    {token.label} · {money(preview.usd, 'usd')}
                  </Body>
                )}
                <Body>{token.reason}</Body>
                <Body>
                  {token.fetchedAt
                    ? 'Price fetched ' + new Date(token.fetchedAt).toLocaleString()
                    : 'Price fetch time unavailable'}
                </Body>
                {token.eligible && (
                  <Action
                    title={busy ? 'Preparing payment…' : 'Review ' + token.label + ' payment'}
                    disabled={busy || !canReview || !preview}
                    onPress={() => review(token)}
                  />
                )}
              </View>
            ))}
          </>
        )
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
              <Heading>Confirm {networkName} payment</Heading>
              <Body>
                You pay {prepared.pay} (≈ {money(prepared.payerAmount, prepared.currency)}).
              </Body>
              {prepared.maxPay && <Body>Maximum swap input {prepared.maxPay}.</Body>}
              <Body>Organizer receives {prepared.receives}.</Body>
              <Body>Estimated network fee {sol(prepared.fee)}.</Body>
              {prepared.deposits?.map(({ label, amount }) => (
                <Body key={label}>
                  {label} {sol(amount)}.
                </Body>
              ))}
              {prepared.priceFetchedAt && (
                <Body>Price fetched {new Date(prepared.priceFetchedAt).toLocaleString()}</Body>
              )}
              <Attribution updatedAt={prepared.quote.updatedAt} />
              <Action
                title={busy ? 'Waiting for wallet…' : 'Sign and pay'}
                disabled={busy}
                onPress={() => {
                  if (!receiptKey || operation.current) return
                  if (!canReview) {
                    setPrepared(undefined)
                    setError(fullyPaid ? 'This bill is already fully paid.' : 'Could not verify the bill. Try again.')
                    return
                  }
                  if (
                    !rightNetwork ||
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
                        pay: prepared.maxPay ? 'Up to ' + prepared.maxPay : prepared.pay,
                        receives: prepared.receives,
                        payerAmount: prepared.payerAmount,
                        currency: prepared.currency,
                        updatedAt: prepared.quote.updatedAt,
                        priceFetchedAt: prepared.priceFetchedAt,
                      }
                      setSubmitted({ key: receiptKey, payment: sent })
                      await AsyncStorage.setItem(receiptKey, JSON.stringify(sent))
                    } catch (error) {
                      setError(
                        message(
                          error,
                          'The wallet or network could not submit the payment. Check your wallet activity before trying again.',
                        ),
                      )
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
