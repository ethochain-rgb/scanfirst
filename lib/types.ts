import type { Level } from '@/constants/theme'

export interface Check { id: string; level: Level; title: string; detail: string; source: string }
export interface PoolRow { address: string; name: string; dex: string | null; reserveUsd: number | null; volume24hUsd: number | null; ageHours: number | null; createdAt: string | null }
export interface Flow { trades: number; buys: number; sells: number; buyUsd: number; sellUsd: number; sellShare: number | null; uniqueWallets: number; spanMinutes: number; lastTradeMinutesAgo: number | null }
export interface Report {
  mint: string; name: string | null; symbol: string | null; imageUrl: string | null
  priceUsd: number | null; fdvUsd: number | null; totalReserveUsd: number | null; poolLiquidityUsd: number | null; volume24hUsd: number | null
  gtScore: number | null; holdersCount: number | null
  topHolders: { rank: number; label: string | null; percentage: number | null }[]
  pools: PoolRow[]; flow: Flow | null; checks: Check[]; risks: number; warns: number; verdict: string
  checkedAt: string; attribution: string
}
export interface PriceRow { priceUsd: number | null; reserveUsd: number | null; change24h: number | null }
export interface Watch {
  mint: string; symbol: string; addedAt: string
  basePriceUsd: number | null; baseReserveUsd: number | null
  priceMovePct: number; liquidityDropPct: number
  lastCheckedAt?: string; lastPriceUsd?: number | null; lastReserveUsd?: number | null; lastAlertAt?: string
}
export interface Attestation { mint: string; symbol: string; verdict: string; message: string; signature: string; wallet: string; signedAt: string; memoTx?: string }
export interface HistoryItem { mint: string; symbol: string | null; name: string | null; verdict: string; risks: number; warns: number; checkedAt: string }
