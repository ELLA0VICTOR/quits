import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { isAddress, type Address } from '@solana/kit'
import { createSolanaMainnet, useMobileWallet } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { type Bill, decodeBill, explorer, money, sol } from '@/features/bills/bill'
import { localCurrency, type Quote, quote, useCurrencies, useRates, useSkrMint } from '@/features/bills/market'
import { confirmPayment, paidShares, prepareBillPayment, useBillPayments } from '@/features/bills/payments'
import { prepareMainnetPayment, TokenExcludedError } from '@/features/bills/mainnet-payment'
import { type RankedToken, usdcMint, useRanking } from '@/features/bills/ranking'
import {
  Action,
  Attribution,
  Body,
  Chip,
  Copy,
  CurrencyPicker,
  ErrorText,
  Field,
  Heading,
  message,
  Panel,
  Screen,
  TokenDot,
} from '@/features/bills/ui'
import { useReducedMotion } from '@/features/shell/data-access/use-reduced-motion'
import { quits } from '@/features/shell/theme'
import { SafeAreaView } from 'react-native-safe-area-context'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const { color, radius, space } = quits
const mainnetPreview = createSolanaClient(createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }))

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
  const [selection, selectToken] = useState<{ bill: string; key: string }>()
  const [skipped, setSkipped] = useState<Record<string, string>>({})
  const reducedMotion = useReducedMotion()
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
    preview = bill ? quote(bill, cur, rates.data) : null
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
            priceFetchedAt: rates.data?.upstreamFetchedAt,
          }))
        : token && mint
          ? prepareMainnetPayment(bill, preview, token, mint, options)
          : Promise.reject(new Error('Choose a payment token.'))
    void tx
      .then((value) => setPrepared({ ...value, quote: preview, currency: cur, payer: account.address }))
      .catch((error) => {
        if (error instanceof TokenExcludedError && token) {
          setSkipped((current) => ({ ...current, [bill.id + ':' + tokenKey(token)]: error.message }))
          setError(token.label + ' was skipped: ' + error.message + '. Choose another token.')
        } else setError(message(error, 'The network could not prepare this payment. Try again.'))
      })
      .finally(() => {
        operation.current = false
        setBusy(false)
      })
  }

  if (!bill)
    return (
      <Screen fullHeight>
        <ErrorText message={invalid} />
        <Action title="Scan a bill" onPress={() => router.replace('/scan')} />
      </Screen>
    )

  if (payment)
    return (
      <Screen fullHeight right={<Chip>{networkName}</Chip>}>
        <Panel>
          <Heading>{confirmation.data ? 'Payment confirmed' : 'Payment submitted'}</Heading>
          <Copy type="share" tone={confirmation.data ? 'success' : 'ink'}>
            {payment.pay ?? sol(BigInt(payment.lamports ?? '0'))} · {money(payment.payerAmount, payment.currency)}
          </Copy>
          {payment.receives && <Body>Organizer receives {payment.receives}</Body>}
          {payment.currency !== bill.cur && <Body>Bill share {money(Number(bill.total) / bill.n, bill.cur)}</Body>}
        </Panel>
        {payment.priceFetchedAt && <Body>Price fetched {new Date(payment.priceFetchedAt).toLocaleString()}</Body>}
        <Copy type="mono" selectable style={styles.signature}>
          {payment.signature}
        </Copy>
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
      </Screen>
    )

  const cards = (ranking.data?.cards ?? [])
    .map((token) => {
      const reason = skipped[bill.id + ':' + tokenKey(token)]
      return reason ? { ...token, eligible: false, reason } : token
    })
    .sort((a, b) => Number(b.eligible) - Number(a.eligible))
  const best = cards.find((token) => token.eligible)
  const selected =
    (selection?.bill === bill.id && cards.find((token) => token.eligible && tokenKey(token) === selection.key)) || best
  const isDevnet = bill.net === 'devnet'
  const tokenLabel = isDevnet ? 'SOL' : selected?.label
  const showRanking = !!account && !fullyPaid && (isDevnet || !!eligibleOwner)
  const fetchedAt = rates.data?.upstreamFetchedAt
  const footer = (
    <>
      {!fullyPaid &&
        (!account ? (
          <WalletUiConnectButton connect={wallet.connect} />
        ) : tokenLabel ? (
          <Action
            title={busy ? 'Preparing payment…' : 'Pay with ' + tokenLabel}
            disabled={!rightNetwork || !preview || !canReview || account.address === bill.to || busy}
            onPress={() => review(isDevnet ? undefined : selected)}
          />
        ) : null)}
      <Attribution updatedAt={preview?.updatedAt} />
    </>
  )

  return (
    <Screen
      fullHeight
      right={<CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} compact />}
      footer={footer}
    >
      <View style={styles.organizer}>
        <Copy tone="muted">Pay</Copy>
        <Copy type="monoBold">
          {bill.to.slice(0, 4)}…{bill.to.slice(-4)}
        </Copy>
        {sgt.data === true && <Chip verified>Seeker verified</Chip>}
      </View>
      {!!bill.note && (
        <Copy type="small" tone="muted">
          {bill.note}
        </Copy>
      )}
      <View style={styles.share}>
        <Copy type="small" tone="muted">
          Your share
        </Copy>
        {preview && <Copy type="big">{money(preview.payerAmount, cur)}</Copy>}
        <Copy type="small" tone="muted">
          = {money(Number(bill.total) / bill.n, bill.cur)}
          {fetchedAt &&
            ' · rate fetched ' + new Date(fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Copy>
      </View>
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
          (rates.error &&
            (rates.data
              ? 'Rate refresh failed. Showing the last rate, fetched at the time below.'
              : message(rates.error, 'Could not load the exchange rate.'))) ||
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
      {fullyPaid && (
        <Panel>
          <Heading>Bill fully paid</Heading>
          <Body>All {bill.n} shares are accounted for.</Body>
        </Panel>
      )}
      {showRanking && (
        <>
          <Copy type="medium">Pay with</Copy>
          {isDevnet ? (
            preview && (
              <>
                <TokenCard
                  symbol="SOL"
                  reason="Devnet: SOL only"
                  amount={sol(preview.lamports).replace(/ SOL$/, '')}
                  best
                  selected
                />
                <MainnetRankingPreview shareUsd={preview.usd} />
              </>
            )
          ) : (
            <>
              {ranking.isFetching && <Body>Checking mainnet balances and liquidity…</Body>}
              {ranking.data && !ranking.data.pnlAvailable && <Body>Profit/loss unavailable</Body>}
              {ranking.data?.cards.length === 0 && <Body>No spendable tokens found in this wallet.</Body>}
              <View style={styles.cards}>
                {cards.map((token) => (
                  <TokenCard
                    key={tokenKey(token)}
                    symbol={token.label}
                    reason={token.reason}
                    amount={preview ? tokenAmount(token, preview.usd) : undefined}
                    value={preview && tokenAmount(token, preview.usd) ? money(preview.usd, 'usd') : undefined}
                    fetched={fetchedLabel(token)}
                    best={token === best}
                    selected={token === selected}
                    excluded={!token.eligible}
                    onPress={token.eligible ? () => selectToken({ bill: bill.id, key: tokenKey(token) }) : undefined}
                  />
                ))}
              </View>
            </>
          )}
        </>
      )}
      <Modal
        visible={!!prepared}
        transparent
        animationType={reducedMotion ? 'none' : 'slide'}
        onRequestClose={() => {
          if (!busy) setPrepared(undefined)
        }}
      >
        {prepared && (
          <SafeAreaView style={styles.sheetBackdrop} edges={['bottom']}>
            <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet} alwaysBounceVertical={false}>
              <Copy type="display" tone="paper">
                Confirm {networkName} payment
              </Copy>
              <SheetRow
                label="You pay"
                value={prepared.pay + ' (≈ ' + money(prepared.payerAmount, prepared.currency) + ').'}
              />
              {prepared.maxPay && <SheetRow label="Maximum swap input" value={prepared.maxPay + '.'} />}
              <SheetRow label="Organizer receives" value={prepared.receives + '.'} />
              <SheetRow label="Estimated network fee" value={sol(prepared.fee) + '.'} />
              {prepared.deposits?.map(({ label, amount }) => (
                <SheetRow key={label} label={label} value={sol(amount) + '.'} />
              ))}
              {prepared.priceFetchedAt && (
                <SheetRow label="Price fetched" value={new Date(prepared.priceFetchedAt).toLocaleString()} />
              )}
              <Attribution inverse updatedAt={prepared.quote.updatedAt} />
              <Action
                inverse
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
              <Action title="Cancel" inverse secondary disabled={busy} onPress={() => setPrepared(undefined)} />
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </Screen>
  )
}

function tokenKey(token: RankedToken) {
  return token.mint + String(token.native)
}

function tokenAmount(token: RankedToken, shareUsd: number) {
  return token.eligible && token.price
    ? (shareUsd / token.price).toLocaleString(undefined, { maximumFractionDigits: Math.min(12, token.decimals) })
    : undefined
}

function fetchedLabel(token: RankedToken) {
  return token.fetchedAt
    ? 'Price fetched ' + new Date(token.fetchedAt).toLocaleString()
    : 'Price fetch time unavailable'
}

/** Read-only: ranks a mainnet address's holdings for a USDC settlement. The Devnet payment still uses SOL. */
function MainnetRankingPreview({ shareUsd }: { shareUsd: number }) {
  const [input, setInput] = useState('')
  const [owner, setOwner] = useState<Address>()
  const [invalid, setInvalid] = useState(false)
  const ranking = useRanking(mainnetPreview, owner, usdcMint, shareUsd)
  const cards = ranking.data?.cards ?? []
  const best = cards.find((token) => token.eligible)
  return (
    <View style={styles.preview}>
      <Copy type="medium">Preview a mainnet ranking</Copy>
      <Copy type="small" tone="muted">
        Enter any mainnet address to see how Quits would rank its tokens for this share settled in USDC. Nothing is
        signed. This Devnet payment still uses SOL.
      </Copy>
      <Field
        accessibilityLabel="Mainnet address to preview"
        placeholder="Mainnet address"
        value={input}
        onChangeText={(value) => {
          setInput(value)
          setInvalid(false)
        }}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Action
        title={ranking.isFetching ? 'Checking mainnet balances and liquidity…' : 'Preview ranking'}
        secondary
        disabled={!input.trim() || ranking.isFetching}
        onPress={() => {
          const value = input.trim()
          if (isAddress(value)) setOwner(value)
          else setInvalid(true)
        }}
      />
      <ErrorText
        message={
          (invalid && 'Enter a valid Solana address.') ||
          (ranking.error && message(ranking.error, 'Could not load that wallet or its market data.')) ||
          undefined
        }
      />
      {owner && ranking.data && (
        <>
          <Copy type="small" tone="muted">
            Preview using the mainnet holdings of {owner.slice(0, 4)}…{owner.slice(-4)}
          </Copy>
          {!ranking.data.pnlAvailable && <Body>Profit/loss unavailable</Body>}
          {cards.length === 0 && <Body>No spendable tokens found in this wallet.</Body>}
          <View style={styles.cards}>
            {cards.map((token) => (
              <TokenCard
                key={tokenKey(token)}
                symbol={token.label}
                reason={token.reason}
                amount={tokenAmount(token, shareUsd)}
                value={tokenAmount(token, shareUsd) ? money(shareUsd, 'usd') : undefined}
                fetched={fetchedLabel(token)}
                best={token === best}
                excluded={!token.eligible}
              />
            ))}
          </View>
        </>
      )}
    </View>
  )
}

function TokenCard({
  symbol,
  reason,
  amount,
  value,
  fetched,
  best = false,
  selected = false,
  excluded = false,
  onPress,
}: {
  symbol: string
  reason: string
  amount?: string
  value?: string
  fetched?: string
  best?: boolean
  selected?: boolean
  excluded?: boolean
  onPress?: () => void
}) {
  const body = (
    <>
      <TokenDot symbol={symbol.length > 6 ? '?' : symbol} />
      <View style={styles.tokenDetails}>
        <Copy type="bold" style={styles.tokenName}>
          {symbol}
        </Copy>
        <Copy type="caption" tone="muted">
          {reason}
        </Copy>
        {!!fetched && (
          <Copy type="caption" tone="muted">
            {fetched}
          </Copy>
        )}
      </View>
      <View style={styles.tokenValue}>
        <Copy type="monoBold">{excluded ? 'skip' : amount}</Copy>
        {!!value && (
          <Copy type="caption" tone="muted">
            {value}
          </Copy>
        )}
      </View>
    </>
  )
  const style = [styles.card, (best || selected) && styles.selected, best && styles.best, excluded && styles.excluded]
  return (
    <View style={best && styles.shadowContainer}>
      {best && <View pointerEvents="none" style={styles.shadow} />}
      {onPress ? (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected, checked: selected }}
          onPress={onPress}
          style={style}
        >
          {body}
        </Pressable>
      ) : (
        <View style={style}>{body}</View>
      )}
    </View>
  )
}

function SheetRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.sheetRow}>
      <Copy type="bold" tone="paper">
        {label}
      </Copy>
      <Copy type="mono" tone="panelMuted">
        {value}
      </Copy>
    </View>
  )
}

const styles = StyleSheet.create({
  organizer: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.row },
  share: { gap: 2 },
  cards: { gap: 8 },
  preview: { gap: space.block, marginTop: space.block },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: radius.token,
    borderWidth: quits.border.token,
    borderColor: color.line,
    backgroundColor: color.paper,
  },
  selected: { borderColor: color.ink },
  best: { backgroundColor: color.best },
  shadowContainer: { marginRight: quits.shadow.bestToken, marginBottom: quits.shadow.bestToken },
  shadow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.ink,
    borderRadius: radius.token,
    transform: [{ translateX: quits.shadow.bestToken }, { translateY: quits.shadow.bestToken }],
  },
  excluded: { opacity: 0.45 },
  tokenDetails: { flex: 1 },
  tokenName: { fontSize: 12 },
  tokenValue: { alignItems: 'flex-end', maxWidth: '38%' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.overlay },
  sheetScroll: {
    flexGrow: 0,
    maxHeight: '86%',
    backgroundColor: color.ink,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
  },
  sheet: { gap: space.block, padding: space.screen },
  sheetRow: { paddingTop: space.block, gap: 4, borderTopWidth: 1, borderColor: color.panelLine, borderStyle: 'dashed' },
  signature: { padding: 12, borderRadius: radius.row, backgroundColor: color.surface },
})
