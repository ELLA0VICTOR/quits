import Ionicons from '@expo/vector-icons/Ionicons'
import { Account } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Chip, Copy } from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureAccount({ account, disconnect }: { account: Account; disconnect: () => Promise<void> }) {
  const label = account.label ?? 'Mobile wallet'
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)

  async function handleDisconnect() {
    if (isDisconnecting) {
      return
    }

    setIsDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsDisconnecting(false)
    }
  }

  return (
    <View style={styles.row}>
      <View style={styles.label}>
        <Copy type="bold" numberOfLines={1}>
          {label}
        </Copy>
        <Copy type="mono" numberOfLines={1}>
          {skrDomain ? `${skrDomain} · ${ellipsify(account.address)}` : ellipsify(account.address)}
        </Copy>
      </View>
      {isSeekerVerified && <Chip verified>Seeker verified</Chip>}
      <Pressable
        accessibilityLabel="Disconnect wallet"
        accessibilityRole="button"
        disabled={isDisconnecting}
        onPress={() => void handleDisconnect()}
        style={({ pressed }) => [styles.power, pressed && styles.pressed]}
      >
        <Ionicons color={quits.color.ink} name="power-outline" size={20} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: quits.space.row },
  label: { flex: 1, gap: 2 },
  power: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: quits.color.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.95 }] },
})
