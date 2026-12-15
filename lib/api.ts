import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppConfig } from '@/constants/app-config'

// Optional override set from the Watchlist screen (Server section), for when the proxy moves.
let override: string | null | undefined
export async function proxyBase(): Promise<string> {
  if (override === undefined) override = await AsyncStorage.getItem('proxyUrl').catch(() => null)
  return override || AppConfig.proxyUrl
}
export async function setProxyOverride(url: string | null) {
  override = url ? url.trim().replace(/\/+$/, '') : null
  if (override) await AsyncStorage.setItem('proxyUrl', override)
  else await AsyncStorage.removeItem('proxyUrl')
}
import type { PriceRow, Report } from './types'

async function get<T>(path: string): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000) // free Render instances can take ~30s to wake
  try {
    const res = await fetch((await proxyBase()) + path, { signal: ctrl.signal })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.error || 'Request failed (' + res.status + ')')
    return body as T
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  scan: (mint: string) => get<Report>('/api/scan/' + mint),
  prices: (mints: string[]) => get<{ prices: Record<string, PriceRow>; checkedAt: string }>('/api/prices?mints=' + mints.join(',')),
  discover: (list: 'trending' | 'new') =>
    get<{ items: { mint: string; name: string; dex: string; reserveUsd: number; createdAt: string }[] }>('/api/discover?list=' + list),
}
