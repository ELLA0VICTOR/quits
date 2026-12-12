import { useState } from 'react'
import type { PropsWithChildren, ReactNode } from 'react'
import { FlatList, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import type { TextInputProps, TextProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useReducedMotion } from '@/features/shell/data-access/use-reduced-motion'
import { quits, tokenColor } from '@/features/shell/theme'
import { formatError } from '@/features/wallet/util/format-error'

const { color, font, radius, space } = quits
type Tone = 'muted' | 'ink' | 'paper' | 'panelMuted' | 'success' | 'placeholder'
type Type =
  'body' | 'small' | 'caption' | 'medium' | 'bold' | 'mono' | 'monoBold' | 'display' | 'share' | 'big' | 'wordmark'

export function Copy({
  tone = 'ink',
  type = 'body',
  style,
  ...props
}: TextProps & {
  tone?: Tone
  type?: Type
}) {
  return <Text {...props} style={[styles.copy, styles[type], { color: color[tone] }, style]} />
}

export function Body({ children }: PropsWithChildren) {
  return <Copy>{children}</Copy>
}

export function Heading({ children }: PropsWithChildren) {
  return <Copy type="display">{children}</Copy>
}

export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
  inverse = false,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  secondary?: boolean
  inverse?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: inverse || secondary ? color.line : color.panelLine }}
      style={({ pressed }) => [
        styles.action,
        inverse
          ? secondary
            ? styles.actionInverseSecondary
            : styles.actionInverse
          : secondary
            ? styles.actionSecondary
            : styles.actionPrimary,
        (disabled || pressed) && styles.disabled,
      ]}
    >
      <Copy
        type="bold"
        tone={secondary ? (inverse ? 'paper' : 'ink') : inverse ? 'ink' : 'paper'}
        style={styles.actionLabel}
      >
        {title}
      </Copy>
    </Pressable>
  )
}

export function Chip({
  children,
  verified = false,
  onPress,
  disabled = false,
  label,
}: PropsWithChildren<{
  verified?: boolean
  onPress?: () => void
  disabled?: boolean
  label?: string
}>) {
  const content = (
    <>
      {verified && <View style={styles.verifiedDot} />}
      <Copy type="caption" style={[styles.chipText, verified && styles.verifiedText]}>
        {children}
      </Copy>
    </>
  )
  const style = [styles.chip, verified && styles.verifiedChip, disabled && styles.disabled]
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={style}
      hitSlop={10}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  )
}

export function QuitsHeader({ right }: { right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <Copy type="wordmark">quits</Copy>
      {right}
    </View>
  )
}

export function Screen({
  children,
  right,
  footer,
  fullHeight = false,
  overlay,
}: PropsWithChildren<{
  right?: ReactNode
  footer?: ReactNode
  fullHeight?: boolean
  overlay?: ReactNode
}>) {
  return (
    <SafeAreaView style={styles.screen} edges={fullHeight ? ['top', 'bottom'] : ['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <QuitsHeader right={right} />
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
      {overlay}
    </SafeAreaView>
  )
}

export function TokenDot({
  symbol,
  initial = false,
  fill,
  size = 28,
}: {
  symbol: string
  initial?: boolean
  fill?: string
  size?: number
}) {
  return (
    <View style={[styles.tokenDot, { width: size, height: size, backgroundColor: fill ?? tokenColor(symbol) }]}>
      <Copy tone="paper" type="caption" style={styles.tokenLabel}>
        {initial ? symbol[0] : symbol}
      </Copy>
    </View>
  )
}

export function Panel({ children }: PropsWithChildren) {
  return <View style={styles.panel}>{children}</View>
}

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput {...props} placeholderTextColor={color.muted} style={[styles.field, style]} />
}

export function ErrorText({ message }: { message?: string }) {
  return message ? (
    <Copy accessibilityRole="alert" style={styles.error}>
      {message}
    </Copy>
  ) : null
}

export function Attribution({ updatedAt, inverse = false }: { updatedAt?: number; inverse?: boolean }) {
  return (
    <View style={styles.attribution}>
      {!!updatedAt && (
        <Copy type="caption" tone={inverse ? 'panelMuted' : 'muted'} style={styles.center}>
          Reference rate: mainnet market data · {new Date(updatedAt).toLocaleString()}
        </Copy>
      )}
      <Copy
        type="caption"
        tone={inverse ? 'panelMuted' : 'muted'}
        accessibilityRole="link"
        style={styles.attributionLink}
        onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
      >
        Data by CoinGecko API
      </Copy>
    </View>
  )
}

export function CurrencyPicker({
  value,
  currencies,
  onSelect,
  compact = false,
}: {
  value: string
  currencies?: string[]
  onSelect: (currency: string) => void
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const reducedMotion = useReducedMotion()
  const label = 'Currency ' + value.toUpperCase()
  const openPicker = () => {
    setSearch('')
    setOpen(true)
  }

  return (
    <>
      {compact ? (
        <Chip label={label} disabled={!currencies?.length} onPress={openPicker}>
          {value.toUpperCase()}
        </Chip>
      ) : (
        <Action title={label} secondary disabled={!currencies?.length} onPress={openPicker} />
      )}
      <Modal visible={open} onRequestClose={() => setOpen(false)} animationType={reducedMotion ? 'none' : 'slide'}>
        <SafeAreaView style={[styles.screen, styles.content]}>
          <QuitsHeader right={<Chip>{value.toUpperCase()}</Chip>} />
          <Heading>Choose currency</Heading>
          <Field
            accessibilityLabel="Search currency codes"
            placeholder="Search currency codes"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          <FlatList
            data={currencies?.filter((currency) => currency.includes(search.trim().toLowerCase()))}
            keyExtractor={(currency) => currency}
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onSelect(item)
                  setOpen(false)
                }}
                style={styles.currency}
              >
                <Copy type="monoBold">{item.toUpperCase()}</Copy>
              </Pressable>
            )}
          />
          <Attribution />
          <Action title="Close" secondary onPress={() => setOpen(false)} />
        </SafeAreaView>
      </Modal>
    </>
  )
}

export function message(error: unknown, fallback?: string) {
  return formatError(error, fallback)
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { gap: space.block, padding: space.screen },
  footer: { gap: space.block, paddingHorizontal: space.screen, paddingTop: space.block, paddingBottom: 10 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 25,
    gap: space.row,
  },
  copy: { fontFamily: font.body, fontSize: 13, includeFontPadding: false },
  body: { fontFamily: font.body },
  small: { fontFamily: font.body, fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: font.medium, fontSize: 10, lineHeight: 14 },
  medium: { fontFamily: font.semibold },
  bold: { fontFamily: font.bold },
  mono: { fontFamily: font.mono, fontSize: 11 },
  monoBold: { fontFamily: font.monoBold, fontSize: 11 },
  display: { fontFamily: font.display, fontSize: 17, lineHeight: 21, letterSpacing: -0.51 },
  share: { fontFamily: font.display, fontSize: 15, lineHeight: 20, letterSpacing: -0.45 },
  big: { fontFamily: font.wordmark, fontSize: 30, lineHeight: 37, letterSpacing: -0.9 },
  wordmark: { fontFamily: font.wordmark, fontSize: 15, lineHeight: 20, letterSpacing: -0.45 },
  action: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.button,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actionLabel: { textAlign: 'center', fontSize: 14 },
  actionPrimary: { backgroundColor: color.ink },
  actionSecondary: { backgroundColor: color.surface, borderColor: color.line, borderWidth: 1 },
  actionInverse: { backgroundColor: color.paper },
  actionInverseSecondary: { borderWidth: 1, borderColor: color.panelLine },
  disabled: { opacity: 0.5 },
  chip: {
    backgroundColor: color.chip,
    borderRadius: radius.chip,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  chipText: { fontFamily: font.semibold, fontSize: 10.5 },
  verifiedChip: { backgroundColor: color.cobaltTint },
  verifiedText: { color: color.cobalt },
  verifiedDot: { width: 7, height: 7, borderRadius: radius.chip, backgroundColor: color.cobalt },
  tokenDot: { borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
  tokenLabel: { fontFamily: font.bold, fontSize: 8.5 },
  panel: { backgroundColor: color.surface, borderRadius: radius.row, padding: 12, gap: space.block },
  field: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.row,
    color: color.ink,
    fontFamily: font.mono,
    fontSize: 14,
    paddingHorizontal: 12,
    backgroundColor: color.surface,
  },
  error: {
    backgroundColor: color.organizer,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.row,
    borderLeftWidth: 3,
    borderLeftColor: color.tomatoDark,
  },
  attribution: { alignItems: 'center', gap: 4 },
  attributionLink: { fontSize: 9.5, textDecorationLine: 'underline', textAlign: 'center', padding: 3 },
  center: { textAlign: 'center' },
  separator: { height: space.row },
  currency: {
    minHeight: 45,
    paddingHorizontal: 12,
    borderRadius: radius.row,
    backgroundColor: color.surface,
    justifyContent: 'center',
  },
})
