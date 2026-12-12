import { useEffect, useState } from 'react'
import type { PropsWithChildren, ReactNode } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import type { StyleProp, TextInputProps, TextProps, ViewStyle } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { useReducedMotion } from '@/features/shell/data-access/use-reduced-motion'
import { avatarColor, quits, textOn, tokenColor } from '@/features/shell/theme'
import { formatError } from '@/features/wallet/util/format-error'

const { color, font, radius, space, motion } = quits

export type Tone =
  'muted' | 'ink' | 'paper' | 'panelMuted' | 'success' | 'placeholder' | 'tomatoText' | 'onTomatoMuted' | 'successText'
type Type =
  | 'body'
  | 'small'
  | 'caption'
  | 'medium'
  | 'bold'
  | 'mono'
  | 'monoBold'
  | 'display'
  | 'title'
  | 'share'
  | 'big'
  | 'hero'
  | 'wordmark'

export type ScreenTone = 'paper' | 'tomato' | 'ink' | 'success'
const screenFill: Record<ScreenTone, string> = {
  paper: color.paper,
  tomato: color.tomato,
  ink: color.ink,
  success: color.success,
}
const onScreen = (tone: ScreenTone): Tone => (tone === 'ink' || tone === 'success' ? 'paper' : 'ink')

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

export function Heading({ children, tone = 'ink' }: PropsWithChildren<{ tone?: Tone }>) {
  return (
    <Copy type="display" tone={tone} accessibilityRole="header">
      {children}
    </Copy>
  )
}

export function SectionTitle({ title, right, tone = 'ink' }: { title: string; right?: ReactNode; tone?: Tone }) {
  return (
    <View style={styles.section}>
      <Copy type="title" tone={tone} accessibilityRole="header">
        {title}
      </Copy>
      {typeof right === 'string' ? (
        <Copy type="small" tone={tone === 'paper' ? 'panelMuted' : 'muted'}>
          {right}
        </Copy>
      ) : (
        right
      )}
    </View>
  )
}

// A hard, unblurred offset shadow, like the landing page. Android has no hard box-shadow,
// so the shadow is a solid shape drawn behind the content.
export function Raised({
  children,
  offset = 5,
  shadow = color.ink,
  borderRadius = radius.token,
  style,
}: PropsWithChildren<{ offset?: number; shadow?: string; borderRadius?: number; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[{ marginRight: offset, marginBottom: offset }, style]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { top: offset, left: offset, right: -offset, bottom: -offset, borderRadius, backgroundColor: shadow },
        ]}
      />
      {children}
    </View>
  )
}

type ActionTone = 'primary' | 'secondary' | 'accent' | 'inverse' | 'ghost'

export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
  inverse = false,
  tone,
  shadow,
  loading = false,
  icon,
  compact = false,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  secondary?: boolean
  inverse?: boolean
  tone?: ActionTone
  // Colour of the hard shadow under the button; false for none.
  shadow?: string | false
  loading?: boolean
  icon?: ReactNode
  compact?: boolean
}) {
  const kind: ActionTone = tone ?? (inverse ? (secondary ? 'ghost' : 'inverse') : secondary ? 'secondary' : 'primary')
  const fill = {
    primary: color.ink,
    secondary: color.paper,
    accent: color.tomato,
    inverse: color.paper,
    ghost: 'transparent',
  }[kind]
  const label: Tone = {
    primary: 'paper',
    secondary: 'ink',
    accent: 'ink',
    inverse: 'ink',
    ghost: inverse ? 'paper' : 'ink',
  }[kind] as Tone
  const under =
    shadow === undefined ? (kind === 'primary' ? color.tomato : kind === 'accent' ? color.tomatoDeep : false) : shadow
  const off = disabled || loading

  return (
    <View style={[styles.actionWrap, !!under && { backgroundColor: under, paddingBottom: 4 }, off && styles.disabled]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: off, busy: loading }}
        accessibilityLabel={title}
        onPress={onPress}
        disabled={off}
        style={({ pressed }) => [
          styles.action,
          compact && styles.actionCompact,
          { backgroundColor: fill },
          kind === 'secondary' && styles.actionOutline,
          kind === 'ghost' && inverse && styles.actionGhostInverse,
          pressed && (under ? { transform: [{ translateY: 4 }] } : { transform: [{ scale: 0.97 }] }),
        ]}
      >
        {loading ? (
          <ActivityIndicator color={color[label]} />
        ) : (
          <View style={styles.actionInner}>
            {icon}
            <Copy type="bold" tone={label} style={[styles.actionLabel, compact && styles.actionLabelCompact]}>
              {title}
            </Copy>
          </View>
        )}
      </Pressable>
    </View>
  )
}

export function Chip({
  children,
  verified = false,
  dark = false,
  onPress,
  disabled = false,
  label,
}: PropsWithChildren<{
  verified?: boolean
  dark?: boolean
  onPress?: () => void
  disabled?: boolean
  label?: string
}>) {
  const content = (
    <>
      {verified && <View style={styles.verifiedDot} />}
      <Copy type="caption" style={[styles.chipText, verified && styles.verifiedText, dark && styles.darkChipText]}>
        {children}
      </Copy>
    </>
  )
  const style = [styles.chip, verified && styles.verifiedChip, dark && styles.darkChip, disabled && styles.disabled]
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressedSmall]}
      hitSlop={10}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  )
}

export function BackButton({ onPress, tone = 'paper' }: { onPress: () => void; tone?: ScreenTone }) {
  const stroke = color[onScreen(tone)]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={onPress}
      style={({ pressed }) => [
        styles.back,
        { borderColor: tone === 'ink' ? color.panelLine : tone === 'success' ? color.paper : color.ink },
        pressed && styles.pressedSmall,
      ]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path d="M15 5l-7 7 7 7" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  )
}

export function QuitsHeader({
  right,
  onBack,
  title,
  tone = 'paper',
}: {
  right?: ReactNode
  onBack?: () => void
  title?: string
  tone?: ScreenTone
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <BackButton onPress={onBack} tone={tone} />
      ) : (
        <Copy type="wordmark" tone={onScreen(tone)}>
          quits
        </Copy>
      )}
      {!!title && (
        <Copy type="title" tone={onScreen(tone)} style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Copy>
      )}
      <View style={[styles.headerRight, !!title && styles.headerBalance]}>{right}</View>
    </View>
  )
}

export function Screen({
  children,
  right,
  footer,
  overlay,
  tone = 'paper',
  hero,
  onBack,
  title,
  scroll = true,
}: PropsWithChildren<{
  right?: ReactNode
  footer?: ReactNode
  fullHeight?: boolean
  overlay?: ReactNode
  // Background behind the header and hero.
  tone?: ScreenTone
  // Full-bleed coloured block under the header. Content then sits on a white sheet that overlaps it.
  hero?: ReactNode
  onBack?: () => void
  title?: string
  scroll?: boolean
}>) {
  const insets = useSafeAreaInsets()
  const sheet = !!hero
  const bottomFill = sheet ? color.paper : screenFill[tone]
  const body = (
    <>
      <View style={[styles.top, { backgroundColor: screenFill[tone] }, sheet && styles.topWithSheet]}>
        <QuitsHeader right={right} onBack={onBack} title={title} tone={tone} />
        {hero}
      </View>
      <View
        style={[
          sheet ? styles.sheet : styles.plain,
          { backgroundColor: bottomFill },
          !footer && { paddingBottom: 20 + insets.bottom },
        ]}
      >
        {children}
      </View>
    </>
  )
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: screenFill[tone] }]} edges={['top']}>
      <View style={[styles.screen, { backgroundColor: bottomFill }]}>
        {scroll ? (
          <ScrollView
            style={{ backgroundColor: sheet ? screenFill[tone] : bottomFill }}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View style={styles.scroll}>{body}</View>
        )}
        {footer && (
          <View style={[styles.footer, { backgroundColor: bottomFill, paddingBottom: insets.bottom + 14 }]}>
            {footer}
          </View>
        )}
      </View>
      {overlay}
    </SafeAreaView>
  )
}

// Official logos, bundled so they show offline. Unknown tokens fall back to a letter tile.
const tokenLogos: Record<string, number> = {
  SOL: require('../../../assets/tokens/sol.png'),
  'WRAPPED SOL': require('../../../assets/tokens/sol.png'),
  USDC: require('../../../assets/tokens/usdc.png'),
  SKR: require('../../../assets/tokens/skr.jpg'),
}

export function TokenDot({
  symbol,
  initial = false,
  fill,
  size = 40,
}: {
  symbol: string
  initial?: boolean
  fill?: string
  size?: number
}) {
  const logo = tokenLogos[symbol.toUpperCase()]
  if (logo) {
    return (
      <View style={[styles.tokenLogo, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image source={logo} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      </View>
    )
  }
  const short = symbol.length > 6 ? '?' : symbol
  const background = fill ?? tokenColor(short)
  const text = initial ? short[0] : short
  return (
    <View
      style={[styles.tokenDot, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: background }]}
    >
      <Text
        style={[styles.tokenLabel, { color: textOn(background), fontSize: text.length > 3 ? size * 0.24 : size * 0.3 }]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  )
}

export function Avatar({ name, size = 36, fill }: { name: string; size?: number; fill?: string }) {
  const background = fill ?? avatarColor(name)
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tokenDot, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: background }]}
    >
      <Text style={[styles.tokenLabel, { color: textOn(background), fontSize: size * 0.38 }]}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  )
}

export function Panel({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.panel, style]}>{children}</View>
}

export function ProgressBar({
  value,
  total,
  track = color.chip,
  fill = color.tomato,
  height = 10,
}: {
  value: number
  total: number
  track?: string
  fill?: string
  height?: number
}) {
  const reduced = useReducedMotion()
  const ratio = total > 0 ? Math.min(1, value / total) : 0
  const progress = useSharedValue(reduced ? ratio : 0)
  useEffect(() => {
    progress.value = reduced
      ? ratio
      : withTiming(ratio, {
          duration: motion.progress,
          easing: Easing.bezier(0.2, 0.8, 0.2, 1),
          reduceMotion: ReduceMotion.System,
        })
  }, [progress, ratio, reduced])
  const animated = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }))
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: value }}
      style={[styles.track, { height, borderRadius: height, backgroundColor: track }]}
    >
      <Animated.View style={[styles.fill, { borderRadius: height, backgroundColor: fill }, animated]} />
    </View>
  )
}

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput {...props} placeholderTextColor={color.placeholder} style={[styles.field, style]} />
}

export function ErrorText({
  message,
  title,
  actionTitle,
  onAction,
}: {
  message?: string
  title?: string
  actionTitle?: string
  onAction?: () => void
}) {
  if (!message) return null
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" style={styles.errorIcon}>
        <Circle cx={12} cy={12} r={9} stroke={color.tomatoText} strokeWidth={2.2} />
        <Path d="M12 7v6M12 16.5v.5" stroke={color.tomatoText} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
      <View style={styles.errorBody}>
        {!!title && (
          <Copy type="bold" tone="tomatoText">
            {title}
          </Copy>
        )}
        <Copy type="small" style={styles.errorText}>
          {message}
        </Copy>
      </View>
      {!!actionTitle && onAction && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.errorAction, pressed && styles.pressedSmall]}
        >
          <Copy type="bold" style={styles.errorActionLabel}>
            {actionTitle}
          </Copy>
        </Pressable>
      )}
    </View>
  )
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
        <Path d="M12 8h32v40l-5-4-5 4-6-4-6 4-5-4-5 4z" stroke={color.ink} strokeWidth={2.4} strokeLinejoin="round" />
        <Path d="M19 20h18M19 28h12" stroke={color.tomato} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
      <Copy type="title" style={styles.center}>
        {title}
      </Copy>
      {!!body && (
        <Copy type="small" tone="muted" style={styles.center}>
          {body}
        </Copy>
      )}
      {action}
    </View>
  )
}

export function Attribution({
  updatedAt,
  inverse = false,
  tone,
}: {
  updatedAt?: number
  inverse?: boolean
  tone?: Tone
}) {
  const text: Tone = tone ?? (inverse ? 'panelMuted' : 'muted')
  return (
    <View style={styles.attribution}>
      {!!updatedAt && (
        <Copy type="caption" tone={text} style={styles.center}>
          Reference rate · {new Date(updatedAt).toLocaleString()}
        </Copy>
      )}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Data by CoinGecko API"
        hitSlop={14}
        onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
      >
        <Copy type="caption" tone={inverse ? 'paper' : text === 'muted' ? 'ink' : text} style={styles.attributionLink}>
          Data by CoinGecko API
        </Copy>
      </Pressable>
    </View>
  )
}

// Everyday currencies first, with names; CoinGecko lists crypto units first, which is the wrong order at a table.
const currencyNames: Record<string, string> = {
  usd: 'US dollar',
  eur: 'Euro',
  gbp: 'British pound',
  ngn: 'Nigerian naira',
  kes: 'Kenyan shilling',
  zar: 'South African rand',
  inr: 'Indian rupee',
  jpy: 'Japanese yen',
  cny: 'Chinese yuan',
  krw: 'South Korean won',
  cad: 'Canadian dollar',
  aud: 'Australian dollar',
  brl: 'Brazilian real',
  mxn: 'Mexican peso',
  aed: 'UAE dirham',
  sgd: 'Singapore dollar',
  chf: 'Swiss franc',
  try: 'Turkish lira',
  php: 'Philippine peso',
  idr: 'Indonesian rupiah',
  vnd: 'Vietnamese dong',
  thb: 'Thai baht',
  pln: 'Polish zloty',
  hkd: 'Hong Kong dollar',
}
const everyday = Object.keys(currencyNames)

function orderCurrencies(currencies: string[], value: string) {
  const first = [value, ...everyday].filter(
    (code, index, list) => currencies.includes(code) && list.indexOf(code) === index,
  )
  return [...first, ...currencies.filter((code) => !first.includes(code))]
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={!currencies?.length}
          onPress={openPicker}
          hitSlop={6}
          style={({ pressed }) => [styles.pill, !currencies?.length && styles.disabled, pressed && styles.pressedSmall]}
        >
          <Copy type="bold" style={styles.pillText}>
            {value.toUpperCase()} ▾
          </Copy>
        </Pressable>
      ) : (
        <Action title={label} secondary disabled={!currencies?.length} onPress={openPicker} />
      )}
      <Modal
        visible={open}
        onRequestClose={() => setOpen(false)}
        animationType={reducedMotion ? 'none' : 'slide'}
        statusBarTranslucent
      >
        <SafeAreaView style={[styles.screen, { backgroundColor: color.tomato }]} edges={['top']}>
          <View style={styles.pickerTop}>
            <QuitsHeader tone="tomato" onBack={() => setOpen(false)} title="Choose currency" />
            <Field
              accessibilityLabel="Search currency codes"
              placeholder="Search, e.g. naira, eur, usd"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              style={styles.pickerSearch}
            />
          </View>
          <View style={styles.pickerSheet}>
            <FlatList
              data={orderCurrencies(currencies ?? [], value).filter((currency) => {
                const query = search.trim().toLowerCase()
                return currency.includes(query) || !!currencyNames[currency]?.toLowerCase().includes(query)
              })}
              keyExtractor={(currency) => currency}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerList}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item === value }}
                  onPress={() => {
                    onSelect(item)
                    setOpen(false)
                  }}
                  style={({ pressed }) => [
                    styles.currency,
                    item === value && styles.currencySelected,
                    pressed && styles.pressedSmall,
                  ]}
                >
                  <Copy type="monoBold" tone={item === value ? 'paper' : 'ink'} style={styles.currencyCode}>
                    {item.toUpperCase()}
                  </Copy>
                  {currencyNames[item] && (
                    <Copy type="small" tone={item === value ? 'paper' : 'muted'} style={styles.flexText}>
                      {currencyNames[item]}
                    </Copy>
                  )}
                </Pressable>
              )}
            />
            <View style={styles.pickerFoot}>
              <Attribution />
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  )
}

export function message(error: unknown, fallback?: string) {
  return formatError(error, fallback)
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  top: { paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 4, gap: space.block },
  topWithSheet: { paddingBottom: 44 },
  sheet: {
    flexGrow: 1,
    marginTop: -28,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    paddingHorizontal: space.screen,
    paddingTop: 22,
    paddingBottom: 20,
    gap: space.block,
  },
  plain: { flexGrow: 1, paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 20, gap: space.block },
  footer: { gap: 10, paddingHorizontal: space.screen, paddingTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, gap: 10 },
  headerTitle: { flex: 1, textAlign: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBalance: { minWidth: 48, justifyContent: 'flex-end' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  copy: { fontFamily: font.body, fontSize: 15, lineHeight: 21, includeFontPadding: false },
  body: { fontFamily: font.body },
  small: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
  medium: { fontFamily: font.semibold },
  bold: { fontFamily: font.bold },
  mono: { fontFamily: font.mono, fontSize: 14, lineHeight: 19, fontVariant: ['tabular-nums'] },
  monoBold: { fontFamily: font.monoBold, fontSize: 14, lineHeight: 19, fontVariant: ['tabular-nums'] },
  display: { fontFamily: font.wordmark, fontSize: 30, lineHeight: 32, letterSpacing: -1 },
  title: { fontFamily: font.wordmark, fontSize: 20, lineHeight: 24, letterSpacing: -0.5 },
  share: {
    fontFamily: font.wordmark,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  big: { fontFamily: font.wordmark, fontSize: 64, lineHeight: 66, letterSpacing: -3, fontVariant: ['tabular-nums'] },
  hero: { fontFamily: font.wordmark, fontSize: 44, lineHeight: 46, letterSpacing: -1.8, fontVariant: ['tabular-nums'] },
  wordmark: { fontFamily: font.wordmark, fontSize: 28, lineHeight: 32, letterSpacing: -1.1 },
  actionWrap: { borderRadius: radius.button },
  action: {
    minHeight: 56,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radius.button,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionCompact: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 14 },
  actionInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  actionOutline: { borderWidth: 2, borderColor: color.ink },
  actionGhostInverse: { borderWidth: 2, borderColor: color.paper },
  actionLabel: { textAlign: 'center', fontSize: 17 },
  actionLabelCompact: { fontSize: 15 },
  disabled: { opacity: 0.4 },
  pressedSmall: { transform: [{ scale: 0.96 }] },
  chip: {
    backgroundColor: color.chip,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  chipText: { fontFamily: font.semibold, fontSize: 12.5, color: color.ink },
  darkChip: { backgroundColor: color.ink },
  darkChipText: { color: color.paper },
  verifiedChip: { backgroundColor: color.cobaltTint },
  verifiedText: { color: color.cobalt },
  verifiedDot: { width: 7, height: 7, borderRadius: radius.chip, backgroundColor: color.cobalt },
  back: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenDot: { alignItems: 'center', justifyContent: 'center' },
  tokenLabel: { fontFamily: font.bold, includeFontPadding: false },
  tokenLogo: { overflow: 'hidden', backgroundColor: color.ink },
  panel: { backgroundColor: color.surface, borderRadius: radius.token, padding: 16, gap: space.block },
  track: { overflow: 'hidden', width: '100%' },
  fill: { height: '100%' },
  field: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: color.line,
    borderRadius: radius.row,
    color: color.ink,
    fontFamily: font.mono,
    fontSize: 15,
    paddingHorizontal: 14,
    backgroundColor: color.surface,
  },
  error: {
    backgroundColor: color.organizer,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.row,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  errorIcon: { marginTop: 1 },
  errorBody: { flex: 1, gap: 2 },
  errorText: { color: '#5c4d45' },
  errorAction: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: color.ink,
    backgroundColor: color.paper,
    justifyContent: 'center',
    alignSelf: 'center',
  },
  errorActionLabel: { fontSize: 13 },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: color.dashed,
    borderRadius: radius.token,
  },
  attribution: { alignItems: 'center', gap: 2, paddingVertical: 4 },
  attributionLink: { textDecorationLine: 'underline', textAlign: 'center', fontFamily: font.semibold },
  center: { textAlign: 'center' },
  separator: { height: space.row },
  pill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 2,
    borderColor: color.ink,
    backgroundColor: color.paper,
    justifyContent: 'center',
    alignSelf: 'center',
  },
  pillText: { fontSize: 14 },
  pickerTop: { paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 40, gap: 14 },
  pickerSearch: { backgroundColor: color.paper, borderColor: color.ink, borderWidth: 2 },
  pickerSheet: {
    flex: 1,
    marginTop: -26,
    backgroundColor: color.paper,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    overflow: 'hidden',
  },
  pickerList: { padding: space.screen },
  pickerFoot: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line },
  currency: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.row,
    backgroundColor: color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  currencySelected: { backgroundColor: color.ink },
  currencyCode: { width: 52 },
  flexText: { flex: 1 },
})
