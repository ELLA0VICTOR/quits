import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { useEffect, useState } from 'react'
import { type Bill, money, sol, units } from './bill'
import type { Payment } from './payments'

const channelId = 'bill-payments'
const delivering = new Set<string>()

function prepareChannel() {
  return Notifications.setNotificationChannelAsync(channelId, {
    name: 'Bill payments',
    importance: AndroidImportance.HIGH,
  })
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export function usePaymentAlerts(bill?: Bill, payments?: Payment[]) {
  const [openedAt] = useState(() => Date.now())
  const [enabled, setEnabled] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void prepareChannel()
      .then(Notifications.getPermissionsAsync)
      .then(
        (permission) => setEnabled(permission.granted),
        () => {},
      )
  }, [])

  useEffect(() => {
    if (!enabled || !bill || !payments) return
    for (const payment of payments) {
      if (payment.time === null || payment.time < openedAt - 15_000) continue
      const identifier = 'quits:alert:' + bill.net + ':' + payment.signature
      if (delivering.has(identifier)) continue
      delivering.add(identifier)
      void (async () => {
        try {
          if (await AsyncStorage.getItem(identifier)) return
          const amount = bill.settle === 'SOL' ? sol(payment.amount) : units(payment.amount, 6) + ' ' + bill.settle
          const payer = payment.payer.slice(0, 4) + '…' + payment.payer.slice(-4)
          const share = money(Number(bill.total) / bill.n, bill.cur)
          await Notifications.scheduleNotificationAsync({
            identifier,
            content: {
              title: 'Payment received',
              body: `${payer} paid a ${share} share: ${amount} · ${bill.note || 'Quits bill'}`,
            },
            trigger: { channelId },
          })
          await AsyncStorage.setItem(identifier, 'sent')
        } catch {
          setError('The payment arrived. Android could not show its alert.')
        } finally {
          delivering.delete(identifier)
        }
      })()
    }
  }, [bill, enabled, openedAt, payments])

  async function enable() {
    try {
      await prepareChannel()
      const permission = await Notifications.requestPermissionsAsync()
      setEnabled(permission.granted)
      setError(permission.granted ? '' : 'Enable Quits notifications in Android settings to get payment alerts.')
    } catch {
      setError('Could not enable payment alerts. Try again.')
    }
  }

  return { enabled, enable, error }
}
