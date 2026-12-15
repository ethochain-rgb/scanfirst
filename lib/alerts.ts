import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { alertFor, alertText, shouldNotify } from './alert-rule'
import { api } from './api'
import { store } from './store'

export const WATCH_TASK = 'scanfirst-watchlist-check'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
})

// Runs in the background (Android WorkManager, about every 15 minutes at best) and from the Check now button.
export async function checkWatchlist(): Promise<{ checked: number; alerts: number }> {
  const watches = await store.watches()
  if (!watches.length) return { checked: 0, alerts: 0 }
  const { prices, checkedAt } = await api.prices(watches.map((w) => w.mint))
  let alerts = 0
  const next = []
  for (const w of watches) {
    const p = prices[w.mint]
    let updated = { ...w, lastCheckedAt: checkedAt }
    if (p) {
      updated = { ...updated, lastPriceUsd: p.priceUsd, lastReserveUsd: p.reserveUsd }
      const t = alertFor(w, p)
      if (t.length && shouldNotify(w)) {
        const { title, body } = alertText(w, t)
        await Notifications.scheduleNotificationAsync({ content: { title, body, data: { mint: w.mint } }, trigger: null })
        updated.lastAlertAt = new Date().toISOString()
        alerts++
      }
    }
    next.push(updated)
  }
  await store.saveWatches(next)
  return { checked: watches.length, alerts }
}

TaskManager.defineTask(WATCH_TASK, async () => {
  try {
    await checkWatchlist()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function ensureAlertsReady(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync('alerts', { name: 'Watchlist alerts', importance: Notifications.AndroidImportance.HIGH })
  const perm = await Notifications.getPermissionsAsync()
  const granted = perm.granted || (await Notifications.requestPermissionsAsync()).granted
  if (!(await TaskManager.isTaskRegisteredAsync(WATCH_TASK))) {
    await BackgroundTask.registerTaskAsync(WATCH_TASK, { minimumInterval: 15 })
  }
  return granted
}

export async function sendTestNotification() {
  await Notifications.scheduleNotificationAsync({
    content: { title: 'ScanFirst alerts are on', body: 'You will get a notification when a watched token crosses your limits.' },
    trigger: null,
  })
}
