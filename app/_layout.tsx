import { Inter_400Regular, Inter_500Medium, useFonts } from '@expo-google-fonts/inter'
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono'
import * as Notifications from 'expo-notifications'
import { router, Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { colors } from '@/constants/theme'
import '@/lib/alerts'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, JetBrainsMono_400Regular })

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {})
  }, [loaded])

  // Tapping a watchlist notification opens a fresh scan of that token.
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const mint = r?.notification.request.content.data?.mint
      if (typeof mint === 'string') router.push({ pathname: '/report/[mint]', params: { mint } })
    }
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {})
    const sub = Notifications.addNotificationResponseReceivedListener(open)
    return () => sub.remove()
  }, [])

  if (!loaded) return null
  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }} />
      <StatusBar style="light" />
    </AppProviders>
  )
}
