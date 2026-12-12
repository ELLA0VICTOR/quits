import Ionicons from '@expo/vector-icons/Ionicons'
import type { Lamports } from '@solana/kit'
import { Account } from '@wallet-ui/react-native-kit'
import { Pressable, StyleSheet, View } from 'react-native'

import { Copy, ErrorText, Panel } from '@/features/bills/ui'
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
  const balanceText = value !== undefined ? formatLamports(value) : balance.isError ? 'Unable to load' : 'Loading...'
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = value !== undefined && balance.isError

  return (
    <Panel>
      <View style={styles.header}>
        <Copy type="bold" style={styles.label}>
          Balance
        </Copy>
        <Pressable
          accessibilityLabel="Refresh balance"
          accessibilityRole="button"
          hitSlop={10}
          disabled={balance.isFetching}
          onPress={() => void balance.refetch()}
        >
          <Ionicons color={quits.color.ink} name={balance.isFetching ? 'sync-outline' : 'refresh-outline'} size={20} />
        </Pressable>
      </View>
      <Copy type="monoBold">{balanceText}</Copy>
      {isStale && (
        <Copy type="small" tone="muted">
          Last known value. Refresh failed.
        </Copy>
      )}
      <ErrorText message={balance.isError ? formatError(balance.error) : undefined} />
    </Panel>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1 },
})
