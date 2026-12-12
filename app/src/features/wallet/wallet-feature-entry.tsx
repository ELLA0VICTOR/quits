import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createSolanaRpc, devnet, lamports } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { Linking, StyleSheet, View } from 'react-native'
import { money, readBills } from '@/features/bills/bill'
import { confirmPayment } from '@/features/bills/payments'
import { Action, Body, ErrorText, Heading, message, Panel, Screen } from '@/features/bills/ui'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ClusterUiSelect } from '@/features/cluster/ui/cluster-ui-select'
import { quits } from '@/features/shell/theme'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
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

  return (
    <Screen right={<ClusterUiSelect contentWidth={280} compact />}>
      {account ? (
        <>
          <Panel>
            <Heading>Split a bill</Heading>
            <Action
              title="New bill"
              disabled={cluster.id !== 'solana:devnet' && cluster.id !== 'solana:mainnet'}
              onPress={() => router.push('/new-bill')}
            />
            <Action title="Scan to pay" secondary onPress={() => router.push('/scan')} />
          </Panel>
          <WalletFeatureConnected account={account} wallet={wallet} />
          {cluster.id === 'solana:devnet' && (
            <View style={styles.group}>
              <Action
                title={airdrop.isPending ? 'Requesting test SOL…' : 'Airdrop 1 Devnet SOL'}
                secondary
                disabled={airdrop.isPending}
                onPress={() => airdrop.mutate(account.address)}
              />
              {airdrop.isSuccess && <Body>Devnet SOL received.</Body>}
              <ErrorText
                message={
                  airdrop.error
                    ? message(airdrop.error, 'Could not confirm the airdrop. Refresh your balance before retrying.')
                    : undefined
                }
              />
              <Action
                title="Open Solana Faucet"
                secondary
                onPress={() =>
                  void Clipboard.setStringAsync(account.address)
                    .then(() => Linking.openURL('https://faucet.solana.com'))
                    .catch(() => Linking.openURL('https://faucet.solana.com'))
                }
              />
            </View>
          )}
          {bills?.some(({ bill }) => bill.to === account.address) ? (
            <View style={styles.group}>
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
          ) : (
            <Body>Bills you create will appear here.</Body>
          )}
        </>
      ) : (
        <Panel>
          <Heading>Connect your wallet</Heading>
          <Body>Connect a Solana Mobile wallet to create or pay a bill.</Body>
          <WalletUiConnectButton connect={connect}>Connect Wallet</WalletUiConnectButton>
          <Action title="Scan to pay" secondary onPress={() => router.push('/scan')} />
        </Panel>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({ group: { gap: quits.space.block } })
