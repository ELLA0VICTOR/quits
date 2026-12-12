import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { makeBill, money, saveBill } from '@/features/bills/bill'
import { localCurrency, quote, useCurrencies, useRates, useSkrMint } from '@/features/bills/market'
import {
  Action,
  Attribution,
  Chip,
  Copy,
  CurrencyPicker,
  ErrorText,
  message,
  Raised,
  Screen,
} from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'

const { color, font } = quits
const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del']

// Same limits the bill validation applies: up to 10 integer digits and 6 decimals.
function typeKey(total: string, key: string) {
  if (key === 'del') return total.slice(0, -1)
  const next = total === '0' && key !== '.' ? key : total + key
  return /^\d{0,10}(\.\d{0,6})?$/.test(next) ? (next.startsWith('.') ? '0' + next : next) : total
}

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

  const networkLabel = net === 'mainnet' ? 'Mainnet' : net === 'devnet' ? 'Devnet' : cluster.label
  const [whole, decimals] = (total || '0').split('.')

  return (
    <Screen
      tone="tomato"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      title="New bill"
      right={<Chip dark>{networkLabel}</Chip>}
      footer={
        <>
          <Action
            title={saving ? 'Creating bill…' : 'Create bill and show QR'}
            shadow={color.tomatoDeep}
            loading={saving}
            disabled={!account || !net || !ready || !preview || saving || (settle === 'SKR' && !skr.data)}
            onPress={() => {
              if (!account || !net || saving) return
              setSaving(true)
              setError('')
              void (async () => {
                try {
                  const bill = makeBill({
                    to: account.address,
                    total,
                    cur,
                    n,
                    net,
                    settle,
                    note: note.trim() || undefined,
                  })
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
          <Attribution updatedAt={preview?.updatedAt} tone="onTomatoMuted" />
        </>
      }
    >
      <View style={styles.amount}>
        <CurrencyPicker value={cur} currencies={currencies.data} onSelect={selectCurrency} compact />
        <Copy
          type="big"
          style={styles.total}
          adjustsFontSizeToFit
          numberOfLines={1}
          accessibilityLabel={'Total amount ' + (total || '0') + ' ' + cur.toUpperCase()}
        >
          {whole}
          {decimals !== undefined && <Copy type="big">.{decimals}</Copy>}
          {decimals === undefined && (
            <Copy type="big" tone="onTomatoMuted">
              .00
            </Copy>
          )}
        </Copy>
        <TextInput
          accessibilityLabel="What is the bill for"
          placeholder="What's it for? (optional)"
          placeholderTextColor={color.onTomatoMuted}
          maxLength={40}
          value={note}
          onChangeText={setNote}
          style={styles.note}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fewer people"
            disabled={n <= 2}
            onPress={() => setPeople(String(Math.max(2, (Number.isInteger(n) ? n : 2) - 1)))}
            style={({ pressed }) => [styles.step, n <= 2 && styles.off, pressed && styles.pressed]}
          >
            <Copy type="title">−</Copy>
          </Pressable>
          <View style={styles.count} accessibilityLabel={people + ' people including you'}>
            <Copy type="share">{people}</Copy>
            <Copy type="caption" tone="muted">
              {n === 1 ? 'person' : 'people'}
            </Copy>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More people"
            disabled={n >= 20}
            onPress={() => setPeople(String(Math.min(20, (Number.isInteger(n) ? n : 1) + 1)))}
            style={({ pressed }) => [styles.step, styles.stepDark, n >= 20 && styles.off, pressed && styles.pressed]}
          >
            <Copy type="title" tone="paper">
              +
            </Copy>
          </Pressable>
        </View>
        <Raised shadow={color.sun} offset={4} borderRadius={18} style={styles.flex}>
          <View style={styles.each} accessibilityLiveRegion="polite">
            <Copy type="caption" tone="panelMuted">
              Each pays
            </Copy>
            <Copy type="monoBold" tone="paper" numberOfLines={1} adjustsFontSizeToFit>
              {preview ? money(preview.share, cur) : '—'}
            </Copy>
            <Copy type="caption" tone="panelMuted" numberOfLines={2}>
              {preview
                ? settle === 'SKR' && !skr.data
                  ? 'Loading SKR…'
                  : '≈ ' +
                    (settle === 'SOL' ? preview.usdc.toFixed(2) : preview.settlement.toFixed(2)) +
                    ' ' +
                    (settle === 'SOL' ? 'USDC' : settle)
                : ready && rates.isFetching
                  ? 'Fetching rate…'
                  : 'Enter a total'}
            </Copy>
          </View>
        </Raised>
      </View>

      {net === 'mainnet' ? (
        <View style={styles.segment} accessibilityRole="radiogroup">
          {(['USDC', 'SKR'] as const).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: receive === option }}
              onPress={() => setReceive(option)}
              style={[styles.segmentItem, receive === option && styles.segmentOn]}
            >
              <Copy type="bold" tone={receive === option ? 'paper' : 'ink'}>
                Receive {option}
              </Copy>
            </Pressable>
          ))}
        </View>
      ) : (
        <Copy type="small" style={styles.centerText}>
          People includes you · you receive SOL on Devnet
        </Copy>
      )}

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
        actionTitle={currencies.error || rates.error || (settle === 'SKR' && skr.error) ? 'Retry' : undefined}
        onAction={() => {
          void currencies.refetch()
          if (ready) void rates.refetch()
          if (settle === 'SKR') void skr.refetch()
        }}
      />

      <View style={styles.keypad}>
        {keys.map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={key === 'del' ? 'Delete' : key === '.' ? 'Decimal point' : key}
            onPress={() => setTotal((value) => typeKey(value, key))}
            onLongPress={key === 'del' ? () => setTotal('') : undefined}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
          >
            <Copy type="share" style={styles.keyLabel}>
              {key === 'del' ? '⌫' : key}
            </Copy>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  amount: { alignItems: 'center', gap: 10, paddingTop: 8 },
  total: { textAlign: 'center', fontSize: 64, lineHeight: 70 },
  note: {
    minHeight: 48,
    minWidth: 240,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: color.glass,
    textAlign: 'center',
    fontFamily: font.semibold,
    fontSize: 15,
    color: color.ink,
  },
  row: { flexDirection: 'row', gap: 10, alignItems: 'stretch', marginTop: 6 },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: color.ink,
    backgroundColor: color.paper,
    marginBottom: 4,
  },
  step: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: color.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDark: { backgroundColor: color.ink },
  off: { opacity: 0.35 },
  pressed: { transform: [{ scale: 0.94 }] },
  count: { flex: 1, alignItems: 'center' },
  each: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: color.ink,
  },
  segment: { flexDirection: 'row', gap: 6, padding: 5, borderRadius: 16, backgroundColor: color.glass },
  segmentItem: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: color.ink },
  centerText: { textAlign: 'center' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  key: {
    width: '31.5%',
    flexGrow: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#ffffff26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: { backgroundColor: '#ffffff59', transform: [{ scale: 0.96 }] },
  keyLabel: { fontFamily: font.monoBold },
})
