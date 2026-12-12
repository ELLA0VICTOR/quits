import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold'
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold'
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular'
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium'
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold'
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold'
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular'
import { GeistMono_600SemiBold } from '@expo-google-fonts/geist-mono/600SemiBold'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { Tabs } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { quits } from '@/features/shell/theme'

void SplashScreen.preventAutoHideAsync()

const { color, font } = quits
const fontAssets = {
  [font.display]: BricolageGrotesque_700Bold,
  [font.wordmark]: BricolageGrotesque_800ExtraBold,
  [font.body]: Geist_400Regular,
  [font.medium]: Geist_500Medium,
  [font.semibold]: Geist_600SemiBold,
  [font.bold]: Geist_700Bold,
  [font.mono]: GeistMono_400Regular,
  [font.monoBold]: GeistMono_600SemiBold,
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

// The template's Wallet / Tools / Settings tabs stay registered (routes and MWA wiring are untouched),
// but the bar is hidden: Quits is one flow, and the network switch lives in the home header chip.
function AppTabs() {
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
          display: 'none',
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
