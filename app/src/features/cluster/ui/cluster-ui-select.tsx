import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import type { Href } from 'expo-router'
import { Select } from 'heroui-native/select'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { quits } from '@/features/shell/theme'

const CLUSTER_SETTINGS_VALUE = 'cluster-settings'
const SETTINGS_CLUSTER_HREF = '/settings/cluster' as Href
const networkHints: Partial<Record<string, string>> = {
  'solana:devnet': 'Test SOL, free airdrops',
  'solana:mainnet': 'Real funds: USDC or SKR bills',
}

export function ClusterUiSelect({
  contentWidth = 'trigger',
  triggerClassName = 'w-full',
  compact = false,
}: {
  contentWidth?: 'trigger' | number
  triggerClassName?: string
  compact?: boolean
}) {
  const { cluster: activeCluster, clusters, setCluster } = useAppCluster()
  const router = useRouter()
  // Quits bills only exist on Devnet and Mainnet, so the compact picker hides the rest.
  const shown = compact
    ? clusters.filter((cluster) => cluster.id === 'solana:devnet' || cluster.id === 'solana:mainnet')
    : clusters

  return (
    <Select
      onValueChange={(option) => {
        if (option) {
          if (option.value === CLUSTER_SETTINGS_VALUE) {
            router.push(SETTINGS_CLUSTER_HREF)
            return
          }

          const nextCluster = clusters.find((cluster) => cluster.id === option.value)
          if (!nextCluster?.isEnabled) {
            return
          }

          setCluster(option.value as SolanaClusterId)
        }
      }}
      value={{ label: activeCluster.label, value: activeCluster.id }}
    >
      <Select.Trigger
        className={compact ? 'rounded-full border-0 px-3 py-1' : triggerClassName}
        style={compact ? { backgroundColor: quits.color.chip, minHeight: 28 } : undefined}
      >
        <Select.Value
          placeholder="Select cluster"
          style={compact ? { color: quits.color.ink, fontFamily: quits.font.semibold, fontSize: 12 } : undefined}
        />
      </Select.Trigger>
      <Select.Portal>
        <Select.Overlay />
        <Select.Content
          align={compact ? 'end' : 'start'}
          placement="bottom"
          presentation="popover"
          width={contentWidth}
        >
          <Select.ListLabel>{compact ? 'Network' : 'Cluster'}</Select.ListLabel>
          {shown.map((cluster) => (
            <Select.Item
              className={!cluster.isEnabled ? 'opacity-50' : undefined}
              disabled={!cluster.isEnabled}
              key={cluster.id}
              label={cluster.label}
              value={cluster.id}
            >
              <View className="flex-1 gap-1">
                <Select.ItemLabel className={!cluster.isEnabled ? 'text-muted' : undefined} />
                {compact ? (
                  <Select.ItemDescription>{networkHints[cluster.id] ?? cluster.url}</Select.ItemDescription>
                ) : cluster.url ? (
                  <Select.ItemDescription>{cluster.url}</Select.ItemDescription>
                ) : null}
              </View>
            </Select.Item>
          ))}
          {!compact && (
            <Select.Item label="Cluster settings" value={CLUSTER_SETTINGS_VALUE}>
              <View className="flex-1 gap-1">
                <Select.ItemLabel />
                <Select.ItemDescription>Manage clusters in Settings</Select.ItemDescription>
              </View>
            </Select.Item>
          )}
        </Select.Content>
      </Select.Portal>
    </Select>
  )
}
