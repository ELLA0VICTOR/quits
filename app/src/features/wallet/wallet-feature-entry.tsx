import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createSolanaRpc, devnet, lamports } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeInRight, FadeInUp, ReduceMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path, Rect } from 'react-native-svg'
import { money, readBills } from '@/features/bills/bill'
import { confirmPayment } from '@/features/bills/payments'
import { Action, Avatar, Copy, EmptyState, ErrorText, message, Raised, Screen, SectionTitle } from '@/features/bills/ui'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ClusterUiSelect } from '@/features/cluster/ui/cluster-ui-select'
import { quits } from '@/features/shell/theme'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { UserFacingError } from '@/features/wallet/util/format-error'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const router = useRouter()
  const { client, cluster } = useAppCluster()
  const queries = useQueryClient()
  const { data: bills } = useQuery({ queryKey: ['local-bills'], queryFn: readBills, enabled: !!account })
  const airdrop = useMutation({
    mutationFn: async (owner: NonNullable<typeof account>['address']) => {
      if (cluster.id !== 'solana:devnet') return
      const signature = await createSolanaRpc(devnet(cluster.url))
        .requestAirdrop(owner, lamports(1_000_000_000n))
        .send()
        .catch(() => {
          throw new UserFacingError('The Devnet RPC could not send test SOL. Use the Solana Faucet below.')
        })
      await confirmPayment(client, signature)
      await queries.invalidateQueries({ queryKey: ['get-balance', cluster.id, cluster.url, owner] })
    },
  })

  const insets = useSafeAreaInsets()
  const network = <ClusterUiSelect contentWidth={280} compact />
  const canCreate = cluster.id === 'solana:devnet' || cluster.id === 'solana:mainnet'

  if (!account)
    return (
      <Screen tone="tomato" right={network}>
        <Copy type="big" style={styles.headline}>
          Split the bill. Pay with whatever you hold.
        </Copy>
        <LoopIllustration />
        <View style={[styles.connectPanel, { marginBottom: -20 - insets.bottom, paddingBottom: 28 + insets.bottom }]}>
          <WalletUiConnectButton connect={connect}>Connect wallet</WalletUiConnectButton>
          <Action title="Scan a bill first" secondary onPress={() => router.push('/scan')} />
          <Copy type="small" tone="muted" style={styles.center}>
            Works with any Solana Mobile wallet. Nothing is signed until you confirm.
          </Copy>
        </View>
      </Screen>
    )

  const mine = bills?.filter(({ bill }) => bill.to === account.address).slice(0, 15) ?? []
  return (
    <Screen
      tone="tomato"
      right={network}
      hero={
        <View style={styles.hero}>
          <WalletFeatureAccount account={account} disconnect={wallet.disconnect} />
          <WalletFeatureBalance account={account} />
        </View>
      }
    >
      <View style={styles.tiles}>
        <Tile
          title="New bill"
          dark
          disabled={!canCreate}
          onPress={() => router.push('/new-bill')}
          icon={
            <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
              <Rect x={3} y={3} width={7} height={7} rx={1.5} stroke={quits.color.paper} strokeWidth={2} />
              <Rect x={14} y={3} width={7} height={7} rx={1.5} stroke={quits.color.paper} strokeWidth={2} />
              <Rect x={3} y={14} width={7} height={7} rx={1.5} stroke={quits.color.paper} strokeWidth={2} />
              <Path d="M14 14h3v3M21 14v7h-7" stroke={quits.color.tomato} strokeWidth={2} />
            </Svg>
          }
        />
        <Tile
          title="Scan to pay"
          onPress={() => router.push('/scan')}
          icon={
            <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
              <Path
                d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M3 12h18"
                stroke={quits.color.ink}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          }
        />
      </View>

      <SectionTitle title="Your bills" right="Stored on this phone" />
      {mine.length ? (
        <View style={styles.list}>
          {mine.map(({ bill, createdAt }, index) => (
            <Animated.View
              key={bill.id}
              entering={FadeInUp.delay(index * 40)
                .duration(350)
                .reduceMotion(ReduceMotion.System)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={(bill.note || 'Bill') + ', ' + money(Number(bill.total), bill.cur)}
                onPress={() => router.push({ pathname: '/organizer', params: { id: bill.id } })}
                style={({ pressed }) => [styles.bill, pressed && styles.pressed]}
              >
                <Avatar name={bill.note || 'Bill'} size={44} />
                <View style={styles.flex}>
                  <View style={styles.billTop}>
                    <Copy type="bold" numberOfLines={1} style={styles.flex}>
                      {bill.note || 'Bill'}
                    </Copy>
                    <Copy type="monoBold">{money(Number(bill.total), bill.cur)}</Copy>
                  </View>
                  <Copy type="caption" tone="muted">
                    {bill.n} people · {bill.net === 'mainnet' ? 'Mainnet' : 'Devnet'} · receive {bill.settle} ·{' '}
                    {new Date(createdAt).toLocaleDateString()}
                  </Copy>
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </View>
      ) : (
        <EmptyState
          title="No bills yet"
          body="Start one at the table. Bills you create will appear here."
          action={canCreate ? <Action title="New bill" compact onPress={() => router.push('/new-bill')} /> : undefined}
        />
      )}

      {cluster.id === 'solana:devnet' && (
        <View style={styles.tools}>
          <Copy type="caption" tone="muted">
            Devnet tools
          </Copy>
          <View style={styles.toolRow}>
            <ToolButton
              title={airdrop.isPending ? 'Requesting…' : 'Airdrop SOL'}
              disabled={airdrop.isPending}
              onPress={() => airdrop.mutate(account.address)}
            />
            <ToolButton
              title="Faucet"
              onPress={() =>
                void Clipboard.setStringAsync(account.address)
                  .then(() => Linking.openURL('https://faucet.solana.com'))
                  .catch(() => Linking.openURL('https://faucet.solana.com'))
              }
            />
            <ToolButton title="Activity" onPress={() => router.push('/activity')} />
          </View>
          {airdrop.isSuccess && (
            <Copy type="small" tone="success">
              Devnet SOL received.
            </Copy>
          )}
          <ErrorText
            message={
              airdrop.error
                ? message(airdrop.error, 'Could not confirm the airdrop. Refresh your balance before retrying.')
                : undefined
            }
          />
        </View>
      )}
      {cluster.id !== 'solana:devnet' && <ToolButton title="Activity" onPress={() => router.push('/activity')} />}
    </Screen>
  )
}

function Tile({
  title,
  icon,
  dark = false,
  disabled = false,
  onPress,
}: {
  title: string
  icon: React.ReactNode
  dark?: boolean
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Raised shadow={dark ? quits.color.sun : quits.color.ink} offset={5} borderRadius={22} style={styles.flex}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.tile,
          dark && styles.tileDark,
          disabled && styles.off,
          pressed && { transform: [{ translateX: 3 }, { translateY: 3 }] },
        ]}
      >
        {icon}
        <Copy type="title" tone={dark ? 'paper' : 'ink'}>
          {title}
        </Copy>
      </Pressable>
    </Raised>
  )
}

function ToolButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, disabled && styles.off, pressed && styles.pressed]}
    >
      <Copy type="bold" style={styles.toolLabel}>
        {title}
      </Copy>
    </Pressable>
  )
}

// The core loop, drawn: a bill QR and payments landing. No amounts, so nothing reads as a real balance.
function LoopIllustration() {
  const rows = [
    { name: 'Ama', line: 'paid via JUP', dark: true, rotate: '3deg' },
    { name: 'Kofi', line: 'paid via BONK', dark: false, rotate: '-2deg' },
    { name: 'You', line: 'waiting…', dark: false, dashed: true, rotate: '2deg' },
  ]
  return (
    <View style={styles.loop} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Raised offset={6} borderRadius={18} style={styles.ticketWrap}>
        <View style={styles.ticket}>
          <Svg width={92} height={92} viewBox="0 0 12 12">
            <Path
              d="M0 0h3v3H0zM9 0h3v3H9zM0 9h3v3H0zM4 1h1v1H4zM6 0h2v1H6zM5 3h1v2H5zM1 5h2v1H1zM8 5h2v1H8zM10 7h1v2h-1zM4 9h2v1H4zM7 10h1v2H7zM9 9h1v1H9z"
              fill={quits.color.ink}
            />
            <Rect x={4.5} y={4.5} width={3} height={3} rx={0.6} fill={quits.color.tomato} />
          </Svg>
          <Copy type="monoBold" style={styles.ticketText}>
            SCAN TO PAY
          </Copy>
        </View>
      </Raised>
      <View style={styles.loopRows}>
        {rows.map((row, index) => (
          <Animated.View
            key={row.name}
            entering={FadeInRight.delay(250 + index * 300)
              .duration(450)
              .reduceMotion(ReduceMotion.System)}
          >
            <View
              style={[
                styles.loopRow,
                row.dark && styles.loopRowDark,
                row.dashed && styles.loopRowDashed,
                { transform: [{ rotate: row.rotate }] },
              ]}
            >
              <Avatar name={row.name} size={30} />
              <View>
                <Copy type="bold" tone={row.dark ? 'paper' : 'ink'} style={styles.loopName}>
                  {row.name}
                </Copy>
                <Copy type="caption" tone={row.dark ? 'panelMuted' : 'ink'}>
                  {row.line}
                </Copy>
              </View>
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.75 },
  off: { opacity: 0.4 },
  headline: { fontSize: 46, lineHeight: 46, letterSpacing: -2, marginTop: 8 },
  connectPanel: {
    marginTop: 'auto',
    marginHorizontal: -quits.space.screen,
    marginBottom: -20,
    paddingHorizontal: quits.space.screen,
    paddingTop: 24,
    paddingBottom: 28,
    gap: 12,
    backgroundColor: quits.color.paper,
    borderTopLeftRadius: quits.radius.panel,
    borderTopRightRadius: quits.radius.panel,
  },
  loop: { height: 230, marginVertical: 8 },
  ticketWrap: { position: 'absolute', left: 6, top: 16, transform: [{ rotate: '-6deg' }] },
  ticket: {
    width: 140,
    height: 160,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: quits.color.ink,
    backgroundColor: quits.color.paper,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ticketText: { fontSize: 11 },
  loopRows: { position: 'absolute', right: 0, top: 26, width: 186, gap: 8 },
  loopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: quits.color.ink,
    backgroundColor: quits.color.paper,
  },
  loopRowDark: { backgroundColor: quits.color.ink },
  loopRowDashed: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  loopName: { fontSize: 14 },
  hero: { gap: 18, paddingTop: 6 },
  tiles: { flexDirection: 'row', gap: 14, marginTop: -2 },
  tile: {
    height: 128,
    padding: 16,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: quits.color.ink,
    backgroundColor: quits.color.paper,
    justifyContent: 'space-between',
  },
  tileDark: { backgroundColor: quits.color.ink },
  list: { gap: 10 },
  bill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 72,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: quits.color.line,
    backgroundColor: quits.color.paper,
  },
  billTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tools: { gap: 8, marginTop: 6 },
  toolRow: { flexDirection: 'row', gap: 6, padding: 6, borderRadius: 16, backgroundColor: quits.color.surface },
  tool: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: quits.color.paper,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  toolLabel: { fontSize: 13 },
})
