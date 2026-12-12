import { useState } from 'react'
import { FlatList, Linking, Modal, Pressable, Text, TextInput, View } from 'react-native'
import type { TextInputProps } from 'react-native'
import { formatError } from '@/features/wallet/util/format-error'

export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  secondary?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      className={
        'min-h-12 justify-center rounded-2xl px-4 py-3 ' +
        (secondary ? 'border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900' : 'bg-indigo-700') +
        (disabled ? ' opacity-50' : '')
      }
    >
      <Text
        className={
          'text-center text-base font-semibold ' + (secondary ? 'text-slate-900 dark:text-white' : 'text-white')
        }
      >
        {title}
      </Text>
    </Pressable>
  )
}

export function Body({ children }: { children: React.ReactNode }) {
  return <Text className="text-base text-slate-800 dark:text-slate-100">{children}</Text>
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <Text className="text-2xl font-bold text-slate-900 dark:text-white">{children}</Text>
}

export function Panel({ children }: { children: React.ReactNode }) {
  return (
    <View className="gap-2 rounded-3xl border border-indigo-100 bg-indigo-50 p-4 dark:border-slate-700 dark:bg-slate-900">
      {children}
    </View>
  )
}

export function Field({ className, ...props }: TextInputProps) {
  return (
    <TextInput
      {...props}
      placeholderTextColor="#64748b"
      className={
        'min-h-12 rounded-xl border border-slate-400 px-3 text-base text-slate-950 dark:text-white ' + (className ?? '')
      }
    />
  )
}

export function ErrorText({ message }: { message?: string }) {
  return message ? (
    <Text
      accessibilityRole="alert"
      className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800 dark:bg-red-950 dark:text-red-200"
    >
      {message}
    </Text>
  ) : null
}

export function Attribution({ updatedAt }: { updatedAt?: number }) {
  return (
    <View className="gap-1">
      {updatedAt && <Body>Reference rate: mainnet market data · {new Date(updatedAt).toLocaleString()}</Body>}
      <Text
        accessibilityRole="link"
        className="text-base text-indigo-700 underline dark:text-indigo-300"
        onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
      >
        Data by CoinGecko API
      </Text>
    </View>
  )
}

export function CurrencyPicker({
  value,
  currencies,
  onSelect,
}: {
  value: string
  currencies?: string[]
  onSelect: (currency: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  return (
    <>
      <Action
        title={'Currency ' + value.toUpperCase()}
        secondary
        disabled={!currencies?.length}
        onPress={() => {
          setSearch('')
          setOpen(true)
        }}
      />
      <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="slide">
        <View className="flex-1 gap-3 bg-white p-4 pt-12 dark:bg-black">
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
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onSelect(item)
                  setOpen(false)
                }}
                className="min-h-12 justify-center border-b border-slate-300 px-3"
              >
                <Body>{item.toUpperCase()}</Body>
              </Pressable>
            )}
          />
          <Attribution />
          <Action title="Close" secondary onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </>
  )
}

export function message(error: unknown, fallback?: string) {
  return formatError(error, fallback)
}
