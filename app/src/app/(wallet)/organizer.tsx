import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Linking, Pressable, StyleSheet, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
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
  Body,
  Chip,
  Copy,
  ErrorText,
  Heading,
  message,
  Screen,
  TokenDot,
} from '@/features/bills/ui'
import { useReducedMotion } from '@/features/shell/data-access/use-reduced-motion'
import { quits } from '@/features/shell/theme'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const devnet = createSolanaClient(createSolanaDevnet({ url: 'https://api.devnet.solana.com' }))
const mainnet = createSolanaClient(createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }))

const { color, radius, space, motion } = quits

function paymentAmount(payment: Payment, settlement: string) {
  return settlement === 'SOL' ? sol(payment.amount) : units(payment.amount, 6) + ' ' + settlement
}

function PaymentRow({
  payment,
  settlement,
  net,
  reduced,
}: {
  payment: Payment
  settlement: string
  net: 'devnet' | 'mainnet'
  reduced: boolean
}) {
  const sgt = useHasSeekerGenesisToken(payment.payer)
  const [visible] = useState(() => new Animated.Value(0))

  useEffect(() => {
    if (reduced) {
      visible.setValue(1)
      return
    }
    const animation = Animated.timing(visible, { toValue: 1, duration: motion.row, useNativeDriver: true })
    animation.start()
    return () => animation.stop()
  }, [reduced, visible])

  return (
    <Animated.View
      style={[
        styles.row,
        {
          opacity: visible,
          transform: [{ translateY: visible.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        },
      ]}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={'View payment on Explorer, paid ' + paymentAmount(payment, settlement)}
        onPress={() => void Linking.openURL(explorer(payment.signature, net))}
        style={styles.payment}
      >
        <TokenDot symbol={settlement} size={22} initial />
        <View style={styles.paymentDetails}>
          <View style={styles.payer}>
            <Copy type="mono">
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

function Progress({ paid, total, reduced }: { paid: number; total: number; reduced: boolean }) {
  const [progress] = useState(() => new Animated.Value(paid / total))

  useEffect(() => {
    if (reduced) {
      progress.setValue(paid / total)
      return
    }
    const animation = Animated.timing(progress, {
      toValue: paid / total,
      duration: motion.progress,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    })
    animation.start()
    return () => animation.stop()
  }, [paid, total, progress, reduced])

  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: paid }}>
      <Animated.View
        style={[styles.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
      />
    </View>
  )
}

function PaymentToast({
  payments,
  settlement,
  reduced,
}: {
  payments?: Payment[]
  settlement: string
  reduced: boolean
}) {
  const seen = useRef<Set<string> | undefined>(undefined)
  const [payment, setPayment] = useState<Payment>()
  const [progress] = useState(() => new Animated.Value(0))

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
    if (reduced) progress.setValue(1)
    else Animated.timing(progress, { toValue: 1, duration: motion.toast, useNativeDriver: true }).start()
    const hold = setTimeout(() => {
      if (reduced) {
        progress.setValue(0)
        setPayment(undefined)
      } else {
        Animated.timing(progress, { toValue: 0, duration: motion.toast, useNativeDriver: true }).start(
          ({ finished }) => {
            if (finished) setPayment(undefined)
          },
        )
      }
    }, motion.toastHold)
    return () => {
      clearTimeout(hold)
      progress.stopAnimation()
    }
  }, [payment, progress, reduced])

  if (!payment) return null
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-65, 0] }) }],
        },
      ]}
    >
      <View style={styles.toastMark}>
        <Copy type="wordmark">q</Copy>
      </View>
      <View>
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
  const reduced = useReducedMotion()
  if (!bill) {
    return (
      <Screen fullHeight>
        <Body>{saved.isPending ? 'Loading bill…' : 'Bill unavailable on this device.'}</Body>
        {saved.error && <Action title="Try again" onPress={() => void saved.refetch()} />}
      </Screen>
    )
  }

  const link = encodeBill(bill)
  const received = payments.data ?? []
  const paid = paidShares(bill, received)
  const network = bill.net === 'mainnet' ? 'Mainnet' : 'Devnet'
  const share = money(Number(bill.total) / bill.n, bill.cur)
  return (
    <Screen
      fullHeight
      right={<Chip>{network}</Chip>}
      overlay={<PaymentToast key={bill.id} payments={payments.data} settlement={bill.settle} reduced={reduced} />}
    >
      <View>
        <Heading>{bill.note || 'Your bill'}</Heading>
        <Copy type="small" tone="muted">
          {money(Number(bill.total), bill.cur)} · {bill.n} people · receive {bill.settle}
        </Copy>
      </View>
      <View style={styles.qr} accessibilityLabel="Bill QR code">
        <QRCode value={link} size={225} quietZone={8} color={color.ink} ecl="H" />
        <View pointerEvents="none" style={styles.qrMark}>
          <View style={styles.qrDash} />
        </View>
      </View>
      <View style={styles.split}>
        <Copy type="small" tone="muted">
          Each pays
        </Copy>
        <Copy type="share">{share}</Copy>
      </View>
      <View style={styles.progressGroup}>
        <View style={styles.split}>
          <Copy>
            <Copy type="bold">
              {paid} of {bill.n}
            </Copy>{' '}
            paid
          </Copy>
          {preview && (
            <Copy type="small" tone="muted">
              ≈{' '}
              {bill.settle === 'SOL'
                ? preview.usdc.toFixed(2) + ' USDC'
                : preview.settlement.toFixed(6) + ' ' + bill.settle}{' '}
              each
            </Copy>
          )}
        </View>
        <Progress paid={paid} total={bill.n} reduced={reduced} />
      </View>
      <View style={styles.rows}>
        <View style={[styles.row, styles.organizerRow]}>
          <View style={styles.payment}>
            <TokenDot symbol="Y" size={22} fill={color.tomato} />
            <View style={styles.paymentDetails}>
              <Copy type="mono">You</Copy>
              <Copy type="caption" tone="muted">
                paid the bill
              </Copy>
            </View>
            <Copy type="monoBold">share</Copy>
          </View>
        </View>
        {received.map((payment) => (
          <PaymentRow
            key={payment.signature}
            payment={payment}
            settlement={bill.settle}
            net={bill.net}
            reduced={reduced}
          />
        ))}
        {Array.from({ length: bill.n - paid }, (_, index) => (
          <View style={styles.unpaid} key={index}>
            <Copy type="mono" tone="placeholder">
              Waiting for a share
            </Copy>
          </View>
        ))}
      </View>
      {paid === bill.n && (
        <Copy type="bold" tone="success">
          Bill fully paid.
        </Copy>
      )}
      <Attribution updatedAt={preview?.updatedAt} />
      <Action
        title="Copy bill link"
        secondary
        onPress={() => {
          void Clipboard.setStringAsync(link).then(
            () => setCopyState('Bill link copied.'),
            () => setCopyState('Could not copy bill link.'),
          )
        }}
      />
      {!!copyState && (
        <Copy type="small" tone="muted">
          {copyState}
        </Copy>
      )}
      {!alerts.enabled && <Action title="Enable payment alerts" secondary onPress={() => void alerts.enable()} />}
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
  qr: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    backgroundColor: color.paper,
    borderColor: color.ink,
    borderWidth: quits.border.qr,
    borderRadius: radius.qr,
  },
  qrMark: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.tomato,
    width: 37,
    height: 37,
    borderRadius: 8,
  },
  qrDash: { width: 20, borderBottomColor: color.ink, borderBottomWidth: 2, borderStyle: 'dashed' },
  split: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.row },
  progressGroup: { gap: 5 },
  track: { height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: color.chip },
  fill: { height: '100%', borderRadius: 8, backgroundColor: color.tomato },
  rows: { gap: space.row },
  row: { borderRadius: radius.row, backgroundColor: color.surface },
  organizerRow: { backgroundColor: color.organizer },
  payment: { paddingVertical: 7, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  paymentDetails: { flex: 1 },
  payer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unpaid: {
    borderWidth: quits.border.token,
    borderStyle: 'dashed',
    borderColor: color.dashed,
    borderRadius: radius.row,
    paddingHorizontal: 11,
    minHeight: 34,
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    top: 16,
    left: space.screen,
    right: space.screen,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.block,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.qr,
    backgroundColor: color.ink,
  },
  toastMark: {
    backgroundColor: color.tomato,
    borderRadius: 8,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
