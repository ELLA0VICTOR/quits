import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Linking, View } from 'react-native'
import { money, readBills } from '@/features/bills/bill'
import { Action, Body, Heading } from '@/features/bills/ui'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const router = useRouter()
  const { cluster } = useAppCluster()
  const { data: bills } = useQuery({ queryKey: ['local-bills'], queryFn: readBills, enabled: !!account })

  return (
    <ShellUiPage>
      {account ? (
        <>
          <View className="gap-3">
            <Action
              title="New bill"
              disabled={cluster.id !== 'solana:devnet' && cluster.id !== 'solana:mainnet'}
              onPress={() => router.push('/new-bill')}
            />
            <Action title="Scan to pay" secondary onPress={() => router.push('/scan')} />
          </View>
          <WalletFeatureConnected account={account} wallet={wallet} />
          {cluster.id === 'solana:devnet' && (
            <Action
              title="Get test SOL from Solana Faucet"
              secondary
              onPress={() => {
                void Linking.openURL('https://faucet.solana.com')
              }}
            />
          )}
          {!!bills?.some(({ bill }) => bill.to === account.address) && (
            <View className="gap-3">
              <Heading>Recent bills</Heading>
              {bills
                .filter(({ bill }) => bill.to === account.address)
                .slice(0, 15)
                .map(({ bill }) => (
                  <Action
                    key={bill.id}
                    title={(bill.note || 'Bill') + ' · ' + money(Number(bill.total), bill.cur)}
                    secondary
                    onPress={() => router.push({ pathname: '/organizer', params: { id: bill.id } })}
                  />
                ))}
            </View>
          )}
        </>
      ) : (
        <View className="gap-3">
          <Body>Connect a wallet to create or pay a bill.</Body>
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
          <Action title="Scan to pay" secondary onPress={() => router.push('/scan')} />
        </View>
      )}
    </ShellUiPage>
  )
}
