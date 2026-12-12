import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import Animated, {
  FadeInDown,
  FadeInUp,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { createSolanaDevnet, createSolanaMainnet } from '@wallet-ui/react-native-kit'
import { createSolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { encodeBill, explorer, money, readBills, sol, units } from '@/features/bills/bill'
import { quote, useRates, useSkrMint } from '@/features/bills/market'
import { paidShares, useBillPayments, type Payment } from '@/features/bills/payments'
import { usePaymentAlerts } from '@/features/bills/payment-alerts'
import { usdcMint } from '@/features/bills/ranking'
import {
  Action,
  Attribution,
  Avatar,
  Chip,
  Copy,
  EmptyState,
  ErrorText,
  Heading,
  message,
  ProgressBar,
  Raised,
  Screen,
} from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const devnet = createSolanaClient(createSolanaDevnet({ url: 'https://api.devnet.solana.com' }))
const mainnet = createSolanaClient(createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }))

const { color, radius, space, motion } = quits

function paymentAmount(payment: Payment, settlement: string) {
  return settlement === 'SOL' ? sol(payment.amount) : units(payment.amount, 6) + ' ' + settlement
}

function PaymentRow({ payment, settlement, net }: { payment: Payment; settlement: string; net: 'devnet' | 'mainnet' }) {
  const sgt = useHasSeekerGenesisToken(payment.payer)

  return (
    <Animated.View entering={FadeInUp.duration(motion.row).reduceMotion(ReduceMotion.System)} style={styles.row}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={'View payment on Explorer, paid ' + paymentAmount(payment, settlement)}
        onPress={() => void Linking.openURL(explorer(payment.signature, net))}
        style={({ pressed }) => [styles.payment, pressed && styles.pressed]}
      >
        <Avatar name={payment.payer} size={38} />
        <View style={styles.paymentDetails}>
          <View style={styles.payer}>
            <Copy type="monoBold">
              {payment.payer.slice(0, 4)}…{payment.payer.slice(-4)}
            </Copy>
            {sgt.data === true && <Chip verified>SGT</Chip>}
          </View>
          <Copy type="caption" tone="muted">
            {settlement === 'SOL' ? 'via SOL' : 'Received ' + settlement}
            {payment.time !== null &&
              ' · ' + new Date(payment.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Copy>
        </View>
        <Copy type="monoBold" tone="success" accessibilityLabel={'Paid ' + paymentAmount(payment, settlement)}>
          +{paymentAmount(payment, settlement)}
        </Copy>
      </Pressable>
    </Animated.View>
  )
}

function PaymentToast({ payments, settlement }: { payments?: Payment[]; settlement: string }) {
  const seen = useRef<Set<string> | undefined>(undefined)
  const [payment, setPayment] = useState<Payment>()
  const offset = useSharedValue(-120)

  useEffect(() => {
    if (!payments) return
    const known = seen.current
    if (known) {
      const incoming = payments.find((item) => !known.has(item.signature))
      for (const item of payments) known.add(item.signature)
      if (incoming) {
        const show = setTimeout(() => setPayment(incoming), 0)
        return () => clearTimeout(show)
      }
    } else {
      seen.current = new Set(payments.map((item) => item.signature))
    }
  }, [payments])

  useEffect(() => {
    if (!payment) return
    offset.value = withSpring(0, { damping: 14, stiffness: 180, reduceMotion: ReduceMotion.System })
    const hold = setTimeout(() => {
      offset.value = withTiming(-120, { duration: motion.toast, reduceMotion: ReduceMotion.System })
    }, motion.toastHold)
    const clear = setTimeout(() => setPayment(undefined), motion.toastHold + motion.toast)
    return () => {
      clearTimeout(hold)
      clearTimeout(clear)
    }
  }, [payment, offset])

  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }))
  if (!payment) return null
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.toast, animated]}>
      <View style={styles.toastMark}>
        <Copy type="title">q</Copy>
      </View>
      <View style={styles.toastText}>
        <Copy tone="paper" type="bold">
          Share received
        </Copy>
        <Copy tone="panelMuted" type="small">
          {paymentAmount(payment, settlement)} from {payment.payer.slice(0, 4)}…{payment.payer.slice(-4)}
        </Copy>
      </View>
    </Animated.View>
  )
}

function Check({ size = 22, stroke = color.paper }: { size?: number; stroke?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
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
    preview = bill ? quote(bill, bill.cur, rates.data) : null
  } catch (error) {
    quoteError = message(error)
  }
  if (!bill) {
    return (
      <Screen onBack={() => router.navigate('/')}>
        <EmptyState
          title={saved.isPending ? 'Loading bill…' : 'Bill not found'}
          body={saved.isPending ? undefined : 'This bill is not stored on this phone.'}
          action={saved.error ? <Action title="Try again" onPress={() => void saved.refetch()} /> : undefined}
        />
      </Screen>
    )
  }

  const link = encodeBill(bill)
  const received = payments.data ?? []
  const paid = paidShares(bill, received)
  const settled = paid >= bill.n
  const network = bill.net === 'mainnet' ? 'Mainnet' : 'Devnet'
  const share = money(Number(bill.total) / bill.n, bill.cur)
  const waiting = Math.max(0, bill.n - paid)
  return (
    <Screen
      tone="ink"
      onBack={() => router.navigate('/')}
      right={
        <View style={styles.live}>
          <View style={[styles.liveDot, settled && { backgroundColor: color.mint }]} />
          <Copy type="caption" tone="panelMuted">
            {settled ? 'Settled' : 'Live tracking'} · {network}
          </Copy>
        </View>
      }
      overlay={<PaymentToast key={bill.id} payments={payments.data} settlement={bill.settle} />}
      hero={
        <>
          <View style={styles.titleBlock}>
            <Heading tone="paper">{bill.note || 'Your bill'}</Heading>
            <Copy type="mono" tone="panelMuted">
              {money(Number(bill.total), bill.cur)} · {bill.n} people · receive {bill.settle}
            </Copy>
          </View>
          <Animated.View
            entering={FadeInDown.duration(motion.reveal).reduceMotion(ReduceMotion.System)}
            style={styles.qrWrap}
          >
            <Raised shadow={color.tomato} offset={7} borderRadius={radius.qr}>
              <View style={styles.qr} accessibilityLabel="Bill QR code">
                <View style={settled && styles.qrDim}>
                  <QRCode value={link} size={210} quietZone={6} color={color.ink} ecl="H" />
                  <View pointerEvents="none" style={styles.qrMarkLayer}>
                    <View style={styles.qrMark}>
                      <View style={styles.qrDash} />
                    </View>
                  </View>
                </View>
                {settled && (
                  <View pointerEvents="none" style={styles.stamp}>
                    <Copy type="title" tone="paper">
                      PAID
                    </Copy>
                  </View>
                )}
                <Copy type="small" style={styles.qrCaption}>
                  {settled ? 'Everyone has paid' : 'Scan with the Quits app'}
                </Copy>
              </View>
            </Raised>
          </Animated.View>
          <View style={styles.split}>
            <Copy type="share" tone="paper">
              {paid} of {bill.n} paid
            </Copy>
            <View style={styles.each}>
              <Copy type="monoBold" tone="paper">
                {share} each
              </Copy>
              {preview && (
                <Copy type="caption" tone="panelMuted">
                  ≈{' '}
                  {bill.settle === 'SOL'
                    ? preview.usdc.toFixed(2) + ' USDC'
                    : preview.settlement.toFixed(6) + ' ' + bill.settle}
                </Copy>
              )}
            </View>
          </View>
          <ProgressBar
            value={paid}
            total={bill.n}
            height={12}
            track={color.panelTrack}
            fill={settled ? color.mint : color.tomato}
          />
        </>
      }
      footer={
        <>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Action
                title="Copy link"
                secondary
                compact
                onPress={() => {
                  void Clipboard.setStringAsync(link).then(
                    () => setCopyState('Bill link copied.'),
                    () => setCopyState('Could not copy bill link.'),
                  )
                }}
              />
            </View>
            <View style={styles.flex}>
              <Action
                title="Share"
                compact
                shadow={false}
                onPress={() => void Share.share({ message: link }).catch(() => setCopyState('Could not open share.'))}
              />
            </View>
          </View>
          <Attribution updatedAt={preview?.updatedAt} />
        </>
      }
    >
      {settled && (
        <Animated.View
          entering={FadeInUp.duration(motion.row).reduceMotion(ReduceMotion.System)}
          style={styles.settled}
        >
          <View style={styles.settledMark}>
            <Check />
          </View>
          <View style={styles.flex}>
            <Copy type="title" tone="paper">
              Bill settled
            </Copy>
            <Copy type="small" tone="successText">
              Everyone paid their share of {money(Number(bill.total), bill.cur)}.
            </Copy>
          </View>
        </Animated.View>
      )}
      <View style={styles.rows}>
        <View style={[styles.row, styles.organizerRow]}>
          <View style={styles.payment}>
            <Avatar name="You" size={38} fill={color.tomato} />
            <View style={styles.paymentDetails}>
              <Copy type="bold">You</Copy>
              <Copy type="caption" tone="muted">
                Organizer · your share
              </Copy>
            </View>
            <Copy type="monoBold">{share}</Copy>
          </View>
        </View>
        {received.map((payment) => (
          <PaymentRow key={payment.signature} payment={payment} settlement={bill.settle} net={bill.net} />
        ))}
        {waiting > 0 && (
          <View style={styles.unpaid}>
            <View style={styles.unpaidMark}>
              <Copy type="bold" tone="muted">
                ?
              </Copy>
            </View>
            <Copy type="small" tone="muted">
              {paid === 0 && received.length === 0 ? 'Waiting for the first payment…' : `Waiting for ${waiting} more…`}
            </Copy>
          </View>
        )}
      </View>
      {!!copyState && (
        <Copy type="small" tone="muted" accessibilityLiveRegion="polite">
          {copyState}
        </Copy>
      )}
      {!alerts.enabled && (
        <Action title="Enable payment alerts" secondary compact onPress={() => void alerts.enable()} />
      )}
      <ErrorText
        message={
          alerts.error ||
          (payments.error && 'Could not refresh payments on Solana. The bill will keep checking.') ||
          (skr.error && message(skr.error)) ||
          (rates.error &&
            (rates.data
              ? 'Rate refresh failed. Showing the last rate, fetched at the time below.'
              : message(rates.error))) ||
          quoteError
        }
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  liveDot: { width: 8, height: 8, borderRadius: 8, backgroundColor: color.tomato },
  titleBlock: { gap: 6, marginTop: 4 },
  qrWrap: { alignItems: 'center', marginTop: 8, marginBottom: 6 },
  qr: {
    alignItems: 'center',
    gap: 8,
    padding: 16,
    backgroundColor: color.paper,
    borderRadius: radius.qr,
  },
  qrDim: { opacity: 0.25 },
  qrMarkLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrMark: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.tomato,
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  qrDash: { width: 22, borderBottomColor: color.ink, borderBottomWidth: 2, borderStyle: 'dashed' },
  qrCaption: { fontFamily: quits.font.semibold },
  stamp: {
    position: 'absolute',
    top: 92,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: color.success,
    transform: [{ rotate: '-8deg' }],
  },
  split: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space.row },
  each: { alignItems: 'flex-end' },
  actions: { flexDirection: 'row', gap: 10 },
  settled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.token,
    backgroundColor: color.success,
  },
  settledMark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: color.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rows: { gap: space.row },
  row: { borderRadius: radius.row, backgroundColor: color.surface },
  organizerRow: { backgroundColor: color.organizer },
  payment: {
    minHeight: 58,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentDetails: { flex: 1, gap: 2 },
  payer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unpaid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: color.dashed,
    borderRadius: radius.row,
    paddingHorizontal: 12,
    minHeight: 58,
  },
  unpaidMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: color.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    top: 10,
    left: space.screen,
    right: space.screen,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.block,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: color.ink,
    borderWidth: 1.5,
    borderColor: color.panelLine,
  },
  toastText: { flex: 1 },
  toastMark: {
    backgroundColor: color.tomato,
    borderRadius: 10,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
