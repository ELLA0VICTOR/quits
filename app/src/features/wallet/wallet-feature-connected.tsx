import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { Action } from '@/features/bills/ui'
import { quits } from '@/features/shell/theme'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const router = useRouter()

  return (
    <View style={{ gap: quits.space.block }}>
      <WalletFeatureAccount account={account} disconnect={wallet.disconnect} />
      <WalletFeatureBalance account={account} />
      <Action title="Activity" secondary onPress={() => router.push('/activity')} />
    </View>
  )
}
