import Ionicons from '@expo/vector-icons/Ionicons'
import type { Lamports } from '@solana/kit'
import { Account } from '@wallet-ui/react-native-kit'
import { Pressable, StyleSheet, View } from 'react-native'

import { Copy, ErrorText } from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatError } from './util/format-error'

export const LAMPORTS_PER_SOL = 1_000_000_000n
function formatLamports(lamports: Lamports) {
  const fractional = lamports % LAMPORTS_PER_SOL
  const whole = lamports / LAMPORTS_PER_SOL

  if (fractional === 0n) {
    return `${whole.toLocaleString()} SOL`
  }

  const fractionalDisplay = fractional.toString().padStart(9, '0').replace(/0+$/, '')
  return `${whole.toLocaleString()}.${fractionalDisplay} SOL`
}

export function WalletFeatureBalance({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const value = balance.data?.value
  const balanceText = value !== undefined ? formatLamports(value) : balance.isError ? 'Unable to load' : 'Loading…'
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = value !== undefined && balance.isError
  const [amount, unit] = value !== undefined ? balanceText.split(' ') : [balanceText, '']

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Copy type="small" style={styles.label}>
          Wallet balance
        </Copy>
        <Pressable
          accessibilityLabel="Refresh balance"
          accessibilityRole="button"
          hitSlop={14}
          disabled={balance.isFetching}
          onPress={() => void balance.refetch()}
        >
          <Ionicons color={quits.color.ink} name={balance.isFetching ? 'sync-outline' : 'refresh-outline'} size={18} />
        </Pressable>
      </View>
      <Copy type="hero" numberOfLines={1} adjustsFontSizeToFit>
        {amount}
        {!!unit && <Copy type="title"> {unit}</Copy>}
      </Copy>
      {isStale && (
        <Copy type="small" tone="onTomatoMuted">
          Last known value. Refresh failed.
        </Copy>
      )}
      <ErrorText message={balance.isError ? formatError(balance.error) : undefined} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: quits.font.semibold },
})
