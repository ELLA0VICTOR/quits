import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Unbounded_700Bold } from '@expo-google-fonts/unbounded/700Bold'
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold'
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular'
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium'
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold'
import { InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans/700Bold'
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular'
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono/600SemiBold'
import { useFonts } from 'expo-font'
import { usePathname } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { Tabs } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { quits } from '@/features/shell/theme'

void SplashScreen.preventAutoHideAsync()

const { color, font } = quits
const fontAssets = {
  [font.display]: Unbounded_700Bold,
  [font.wordmark]: Unbounded_800ExtraBold,
  [font.body]: InstrumentSans_400Regular,
  [font.medium]: InstrumentSans_500Medium,
  [font.semibold]: InstrumentSans_600SemiBold,
  [font.bold]: InstrumentSans_700Bold,
  [font.mono]: JetBrainsMono_400Regular,
  [font.monoBold]: JetBrainsMono_600SemiBold,
}

export default function Layout() {
  const [fontsReady, fontError] = useFonts(fontAssets)
  useEffect(() => {
    if (fontsReady || fontError) void SplashScreen.hideAsync()
  }, [fontsReady, fontError])
  if (!fontsReady && !fontError) return null

  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const pathname = usePathname()
  const billFlow = ['/bill', '/organizer', '/new-bill', '/scan'].includes(pathname)

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.paper },
        tabBarActiveTintColor: color.tomatoDark,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: color.muted,
        tabBarLabelStyle: { fontFamily: font.semibold },
        tabBarStyle: {
          backgroundColor: color.paper,
          borderTopColor: color.line,
          display: billFlow ? 'none' : 'flex',
        },
      }}
    >
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'construct' : 'construct-outline'} size={size} />
          ),
          title: 'Tools',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
