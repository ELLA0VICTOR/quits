import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { isAddress, type Address } from '@solana/kit'
import { createSolanaMainnet, useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeInUp, ReduceMotion, SlideInDown, ZoomIn } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { type Bill, decodeBill, explorer, money, sol } from '@/features/bills/bill'
import { localCurrency, type Quote, quote, useCurrencies, useRates, useSkrMint } from '@/features/bills/market'
import {
  confirmPayment,
  paidShares,
  PaymentExpiredError,
  prepareBillPayment,
  useBillPayments,
} from '@/features/bills/payments'
import { prepareMainnetPayment, TokenExcludedError } from '@/features/bills/mainnet-payment'
import { type RankedToken, usdcMint, useRanking } from '@/features/bills/ranking'
import {
  Action,
  Attribution,
  Avatar,
  Chip,
  Copy,
  CurrencyPicker,
  EmptyState,
  ErrorText,
  Field,
  message,
  Raised,
  Screen,
  SectionTitle,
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
  validUntil?: string
}

export default function PayBill() {
  const { d } = useLocalSearchParams<{ d?: string }>()
  const router = useRouter()
  const wallet = useMobileWallet()
  const { account, getTransactionSigner } = wallet
  const { client, cluster, setCluster } = useAppCluster()
  const currencies = useCurrencies()
  const [currency, selectCurrency] = useState('')
  const [error, setError] = useState('')
  const [prepared, setPrepared] = useState<Prepared>()
  const [submitted, setSubmitted] = useState<{ key: string; payment: Payment }>()
  const [busy, setBusy] = useState(false)
  const [selection, selectToken] = useState<{ bill: string; key: string }>()
  const [skipped, setSkipped] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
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
      await confirmPayment(client, payment!.signature, payment!.validUntil, payment!.updatedAt)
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
  const settleCoin = bill?.settle === 'SKR' ? rates.data?.seeker : rates.data?.['usd-coin']
  const ranking = useRanking(
    client,
    eligibleOwner,
    mint,
    preview?.usd,
    settleCoin?.usd ? { usd: settleCoin.usd, fetchedAt: rates.data?.upstreamFetchedAt } : undefined,
  )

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

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))

  if (!bill)
    return (
      <Screen onBack={goBack}>
        <ErrorText
          title="That's not a Quits bill"
          message={invalid}
          actionTitle="Scan again"
          onAction={() => router.replace('/scan')}
        />
      </Screen>
    )

  if (payment) {
    const confirmed = !!confirmation.data
    const expired = confirmation.error instanceof PaymentExpiredError
    return (
      <Screen
        tone={confirmed ? 'success' : 'ink'}
        right={<Chip dark={!confirmed}>{networkName}</Chip>}
        footer={
          <>
            <Action
              title="View on Explorer"
              tone="inverse"
              shadow={false}
              onPress={() => {
                void Linking.openURL(explorer(payment.signature, bill.net))
              }}
            />
            {expired && (
              <Action
                title="Pay again"
                inverse
                onPress={() => {
                  // The expired transaction can never land, so clear its receipt and return to the payment screen.
                  void AsyncStorage.removeItem(receiptKey!).then(() => {
                    setSubmitted(undefined)
                    void receipt.refetch()
                  })
                }}
              />
            )}
            {!confirmed && !expired && (
              <Action
                title={confirmation.isFetching ? 'Checking confirmation…' : 'Check confirmation'}
                inverse
                secondary
                disabled={confirmation.isFetching || !rightNetwork}
                onPress={() => {
                  void confirmation.refetch()
                }}
              />
            )}
            <Action title="Done" inverse secondary onPress={() => router.dismissTo('/')} />
            <Attribution updatedAt={payment.updatedAt} tone={confirmed ? 'successText' : 'panelMuted'} inverse />
          </>
        }
      >
        <View style={styles.receiptTop}>
          <Animated.View entering={ZoomIn.springify().damping(12).reduceMotion(ReduceMotion.System)}>
            <Raised shadow={color.ink} offset={5} borderRadius={44}>
              <View style={styles.receiptMark}>
                <Svg width={44} height={44} viewBox="0 0 24 24" fill="none">
                  {confirmed ? (
                    <Path
                      d="M5 12.5l4.5 4.5L19 7.5"
                      stroke={color.success}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <Path d="M12 6v6l4 2" stroke={color.ink} strokeWidth={2.6} strokeLinecap="round" />
                  )}
                </Svg>
              </View>
            </Raised>
          </Animated.View>
          <Copy type="title" tone="paper" style={styles.center}>
            {confirmed ? "You're quits." : expired ? 'Payment expired' : 'Payment submitted'}
          </Copy>
          <Copy type="big" tone="paper" style={styles.center} adjustsFontSizeToFit numberOfLines={1}>
            {money(payment.payerAmount, payment.currency)}
          </Copy>
          <Copy type="small" tone={confirmed ? 'successText' : 'panelMuted'} style={styles.center}>
            to {bill.to.slice(0, 4)}…{bill.to.slice(-4)}
            {bill.note ? ' for ' + bill.note : ''}
          </Copy>
        </View>
        <Animated.View entering={FadeInUp.delay(120).duration(450).reduceMotion(ReduceMotion.System)}>
          <View style={styles.stub}>
            <StubLine label="Sent" value={payment.pay ?? sol(BigInt(payment.lamports ?? '0'))} />
            {payment.receives && <StubLine label="Organizer got" value={payment.receives} />}
            <StubLine label="Bill share" value={money(Number(bill.total) / bill.n, bill.cur)} />
            {payment.priceFetchedAt && (
              <StubLine label="Price fetched" value={new Date(payment.priceFetchedAt).toLocaleString()} />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy transaction signature"
              onPress={() => {
                void Clipboard.setStringAsync(payment.signature).then(() => setCopied(true))
              }}
              style={styles.stubTx}
            >
              <Copy type="mono" tone="muted">
                TX
              </Copy>
              <Copy type="monoBold">
                {payment.signature.slice(0, 6)}…{payment.signature.slice(-6)} {copied ? '· copied' : '· copy'}
              </Copy>
            </Pressable>
          </View>
          <TornEdge />
        </Animated.View>
        <ErrorText
          message={
            error ||
            (confirmation.error &&
              message(confirmation.error, 'Could not check confirmation. Try the lookup again.')) ||
            (!rightNetwork ? 'Switch to ' + networkName + ' to check confirmation.' : undefined)
          }
        />
      </Screen>
    )
  }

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
            title={
              busy
                ? 'Preparing payment…'
                : 'Pay ' + (preview ? money(preview.payerAmount, cur) + ' ' : '') + 'with ' + tokenLabel
            }
            loading={busy}
            disabled={!rightNetwork || !preview || !canReview || account.address === bill.to || busy}
            onPress={() => review(isDevnet ? undefined : selected)}
          />
        ) : null)}
      <Attribution updatedAt={preview?.updatedAt} />
    </>
  )

  return (
    <Screen
      tone="tomato"
      onBack={goBack}
      right={
        <>
          <CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} compact />
          <View>
            <Chip dark>{networkName}</Chip>
          </View>
        </>
      }
      footer={footer}
      hero={
        <View style={styles.hero}>
          <View style={styles.organizer}>
            <Avatar name={bill.to} size={42} fill={color.ink} />
            <View style={styles.flex}>
              <Copy type="bold" numberOfLines={1}>
                {bill.note || 'Quits bill'}
              </Copy>
              <Copy type="mono">
                to {bill.to.slice(0, 4)}…{bill.to.slice(-4)}
              </Copy>
            </View>
            {sgt.data === true && <Chip verified>Seeker</Chip>}
          </View>
          <View>
            <Copy type="small" style={styles.label}>
              Your share
            </Copy>
            {preview ? (
              <Copy type="big" adjustsFontSizeToFit numberOfLines={1}>
                {money(preview.payerAmount, cur)}
              </Copy>
            ) : (
              <Copy type="big" tone="onTomatoMuted">
                {rates.isPending ? '…' : '—'}
              </Copy>
            )}
            <Copy type="mono">
              = {money(Number(bill.total) / bill.n, bill.cur)}
              {fetchedAt &&
                ' · rate ' + new Date(fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Copy>
            {rates.isPending && (
              <Copy type="small" tone="onTomatoMuted">
                Fetching market rates…
              </Copy>
            )}
          </View>
        </View>
      }
    >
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
      {!rightNetwork && (
        <Action
          title={'Switch to ' + networkName}
          onPress={() => setCluster(('solana:' + bill.net) as SolanaClusterId)}
        />
      )}
      {(rates.error || currencies.error || skr.error || ranking.error || tracking.error) && (
        <Action
          title="Try again"
          secondary
          compact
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
        <EmptyState title="Bill fully paid" body={`All ${bill.n} shares are accounted for. Nothing left to pay.`} />
      )}
      {showRanking && (
        <>
          <SectionTitle title="Pay with" right={isDevnet ? 'Devnet: SOL only' : 'Ranked for you'} />
          {isDevnet ? (
            preview && (
              <>
                <TokenCard
                  symbol="SOL"
                  reason="Devnet payments use SOL"
                  amount={sol(preview.lamports).replace(/ SOL$/, '')}
                  unit="SOL"
                  best
                  selected
                />
                <MainnetRankingPreview shareUsd={preview.usd} />
              </>
            )
          ) : (
            <>
              {ranking.isFetching && !ranking.data && (
                <Copy type="small" tone="muted">
                  Checking mainnet balances and liquidity…
                </Copy>
              )}
              {ranking.data && !ranking.data.pnlAvailable && (
                <Copy type="small" tone="muted">
                  Profit/loss unavailable
                </Copy>
              )}
              {ranking.data?.cards.length === 0 && (
                <EmptyState title="Nothing to pay with" body="No spendable tokens found in this wallet." />
              )}
              <View style={styles.cards}>
                {cards.map((token) => (
                  <TokenCard
                    key={tokenKey(token)}
                    symbol={token.label}
                    reason={token.reason}
                    amount={preview ? tokenAmount(token, preview.usd) : undefined}
                    unit={token.label}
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
        statusBarTranslucent
        animationType={reducedMotion ? 'none' : 'fade'}
        onRequestClose={() => {
          if (!busy) setPrepared(undefined)
        }}
      >
        {prepared && (
          <View style={styles.sheetBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.flex}
              onPress={() => {
                if (!busy) setPrepared(undefined)
              }}
            />
            <Animated.View
              entering={SlideInDown.springify().damping(20).stiffness(220).reduceMotion(ReduceMotion.System)}
              style={styles.sheetPanel}
            >
              <SafeAreaView edges={['bottom']}>
                <ScrollView contentContainerStyle={styles.sheet} alwaysBounceVertical={false}>
                  <View style={styles.handle} />
                  <View style={styles.sheetHead}>
                    <Copy type="display" tone="paper" style={styles.flex}>
                      Confirm payment
                    </Copy>
                    <View style={styles.sheetChip}>
                      <Copy type="caption" style={styles.sheetChipText}>
                        {networkName}
                      </Copy>
                    </View>
                  </View>
                  <View style={styles.payCard}>
                    <TokenDot symbol={prepared.pay.split(' ').pop() ?? '?'} size={46} />
                    <View style={styles.flex}>
                      <Copy type="small" tone="panelMuted">
                        You pay
                      </Copy>
                      <Copy type="share" tone="paper" adjustsFontSizeToFit numberOfLines={1}>
                        {prepared.pay}
                      </Copy>
                    </View>
                    <Copy type="mono" tone="panelMuted">
                      ≈ {money(prepared.payerAmount, prepared.currency)}
                    </Copy>
                  </View>
                  {prepared.maxPay && <SheetRow label="Maximum swap input" value={prepared.maxPay} />}
                  <SheetRow label="Organizer receives" value={prepared.receives} />
                  <SheetRow label="Network fee (est.)" value={sol(prepared.fee)} />
                  {prepared.deposits?.map(({ label, amount }) => (
                    <SheetRow key={label} label={label} value={sol(amount)} />
                  ))}
                  {prepared.priceFetchedAt && (
                    <SheetRow label="Price fetched" value={new Date(prepared.priceFetchedAt).toLocaleString()} />
                  )}
                  {!isDevnet && (
                    <View style={styles.atomic}>
                      <Copy type="small" tone="panelMuted">
                        One transaction: the swap and the payment land together, or nothing happens.
                      </Copy>
                    </View>
                  )}
                  <Attribution inverse updatedAt={prepared.quote.updatedAt} />
                  <Action
                    tone="accent"
                    title={busy ? 'Waiting for wallet…' : 'Sign and pay'}
                    loading={busy}
                    disabled={busy}
                    onPress={() => {
                      if (!receiptKey || operation.current) return
                      if (!canReview) {
                        setPrepared(undefined)
                        setError(
                          fullyPaid ? 'This bill is already fully paid.' : 'Could not verify the bill. Try again.',
                        )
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
                            validUntil: prepared.validUntil(),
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
            </Animated.View>
          </View>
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
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [owner, setOwner] = useState<Address>()
  const [invalid, setInvalid] = useState(false)
  const ranking = useRanking(mainnetPreview, owner, usdcMint, shareUsd)
  const cards = ranking.data?.cards ?? []
  const best = cards.find((token) => token.eligible)
  return (
    <View style={styles.preview}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.previewToggle, pressed && styles.pressed]}
      >
        <View style={styles.flex}>
          <Copy type="bold">See how a mainnet wallet would rank</Copy>
          <Copy type="caption" tone="muted">
            Preview only. Nothing is signed, and this Devnet payment still uses SOL.
          </Copy>
        </View>
        <Copy type="title">{open ? '−' : '+'}</Copy>
      </Pressable>
      {open && (
        <>
          <Field
            accessibilityLabel="Mainnet address to preview"
            placeholder="Any mainnet address"
            value={input}
            onChangeText={(value) => {
              setInput(value)
              setInvalid(false)
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Action
            title={ranking.isFetching ? 'Checking balances and liquidity…' : 'Preview ranking'}
            secondary
            compact
            loading={ranking.isFetching}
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
                Ranking for {owner.slice(0, 4)}…{owner.slice(-4)}, settled in USDC
              </Copy>
              {!ranking.data.pnlAvailable && (
                <Copy type="small" tone="muted">
                  Profit/loss unavailable
                </Copy>
              )}
              {cards.length === 0 && (
                <EmptyState title="Nothing to rank" body="No spendable tokens found in this wallet." />
              )}
              <View style={styles.cards}>
                {cards.map((token) => (
                  <TokenCard
                    key={tokenKey(token)}
                    symbol={token.label}
                    reason={token.reason}
                    amount={tokenAmount(token, shareUsd)}
                    unit={token.label}
                    value={tokenAmount(token, shareUsd) ? money(shareUsd, 'usd') : undefined}
                    fetched={fetchedLabel(token)}
                    best={token === best}
                    excluded={!token.eligible}
                    preview
                  />
                ))}
              </View>
            </>
          )}
        </>
      )}
    </View>
  )
}

function TokenCard({
  symbol,
  reason,
  amount,
  unit,
  value,
  fetched,
  best = false,
  selected = false,
  excluded = false,
  preview = false,
  onPress,
}: {
  symbol: string
  reason: string
  amount?: string
  unit?: string
  value?: string
  fetched?: string
  best?: boolean
  selected?: boolean
  excluded?: boolean
  preview?: boolean
  onPress?: () => void
}) {
  const highlight = !preview && (selected || (best && !onPress))
  const body = (
    <>
      <TokenDot symbol={symbol} size={44} />
      <View style={styles.flex}>
        <View style={styles.tokenTitle}>
          <Copy type="bold" style={styles.tokenName} numberOfLines={1}>
            {symbol}
          </Copy>
          {best && !excluded && (
            <View style={[styles.badge, preview && styles.badgePreview]}>
              <Copy type="caption" tone={preview ? 'ink' : 'paper'} style={styles.badgeText}>
                {preview ? 'PREVIEW BEST' : 'BEST'}
              </Copy>
            </View>
          )}
        </View>
        <Copy type="small" tone="muted">
          {excluded ? 'Skipped: ' + reason : reason}
        </Copy>
        {!!fetched && !excluded && (
          <Copy type="caption" tone="muted">
            {fetched}
          </Copy>
        )}
      </View>
      {!excluded && (
        <View style={styles.tokenValue}>
          <Copy type="monoBold" numberOfLines={1} adjustsFontSizeToFit>
            {amount}
          </Copy>
          {!!(value || unit) && (
            <Copy type="caption" tone="muted">
              {value ?? unit}
            </Copy>
          )}
        </View>
      )}
    </>
  )
  const style = [styles.card, highlight && styles.selected, preview && styles.previewCard, excluded && styles.excluded]
  const card = onPress ? (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  )
  return highlight ? (
    <Raised shadow={color.tomato} offset={5} borderRadius={radius.token}>
      {card}
    </Raised>
  ) : (
    card
  )
}

function SheetRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.sheetRow}>
      <Copy type="small" tone="panelMuted">
        {label}
      </Copy>
      <Copy type="mono" tone="paper" style={styles.sheetValue}>
        {value}
      </Copy>
    </View>
  )
}

function StubLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stubLine}>
      <Copy type="mono" tone="muted">
        {label.toUpperCase()}
      </Copy>
      <Copy type="monoBold" style={styles.stubValue}>
        {value}
      </Copy>
    </View>
  )
}

function TornEdge() {
  const teeth = 18
  const width = 100 / teeth
  let d = 'M0 0H100V2'
  for (let i = teeth - 1; i >= 0; i--) d += `L${i * width + width / 2} 8L${i * width} 2`
  d += 'Z'
  return (
    <Svg width="100%" height={10} viewBox="0 0 100 8" preserveAspectRatio="none">
      <Path d={d} fill={color.paper} />
    </Svg>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.75 },
  hero: { gap: 16, paddingTop: 6 },
  organizer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontFamily: quits.font.semibold },
  cards: { gap: 10 },
  preview: { gap: space.block, marginTop: 4 },
  previewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    padding: 14,
    borderRadius: radius.token,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: color.dashed,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    minHeight: 68,
    borderRadius: radius.token,
    borderWidth: 1.5,
    borderColor: color.line,
    backgroundColor: color.paper,
  },
  selected: { borderColor: color.ink, borderWidth: 2, backgroundColor: color.best },
  previewCard: { borderStyle: 'dashed', borderColor: color.dashed },
  excluded: { opacity: 0.6, borderStyle: 'dashed', borderColor: color.dashed },
  tokenTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tokenName: { fontSize: 16, flexShrink: 1 },
  tokenValue: { alignItems: 'flex-end', maxWidth: '40%' },
  badge: { backgroundColor: color.ink, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgePreview: { backgroundColor: color.chip },
  badgeText: { fontFamily: quits.font.bold, fontSize: 11 },
  sheetBackdrop: { flex: 1, backgroundColor: color.overlay },
  sheetPanel: {
    maxHeight: '90%',
    backgroundColor: color.ink,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  sheet: { gap: space.block, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 18 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 5, backgroundColor: color.panelLine },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  sheetChip: { backgroundColor: color.tomato, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  sheetChipText: { color: color.ink, fontFamily: quits.font.bold },
  payCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: color.inkSoft,
    marginVertical: 4,
  },
  sheetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1.5,
    borderColor: color.panelLine,
    borderStyle: 'dashed',
  },
  sheetValue: { flexShrink: 1, textAlign: 'right' },
  atomic: { padding: 12, borderRadius: 14, backgroundColor: color.inkSoft },
  receiptTop: { alignItems: 'center', gap: 8, paddingTop: 12, paddingBottom: 8 },
  receiptMark: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: color.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stub: {
    backgroundColor: color.paper,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
  },
  stubLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  stubValue: { flexShrink: 1, textAlign: 'right' },
  stubTx: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 48,
    alignItems: 'center',
    marginTop: 6,
    borderTopWidth: 1.5,
    borderTopColor: color.dashed,
    borderStyle: 'dashed',
  },
})
