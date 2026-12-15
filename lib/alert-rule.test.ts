import { describe, expect, it } from 'vitest'
import { alertFor, alertText, shouldNotify } from './alert-rule'
import type { Watch } from './types'

const w: Watch = { mint: 'M', symbol: 'TEST', addedAt: '2026-12-15T00:00:00Z', basePriceUsd: 1, baseReserveUsd: 100000, priceMovePct: 20, liquidityDropPct: 30 }

describe('alerts', () => {
  it('stays quiet inside thresholds', () => expect(alertFor(w, { priceUsd: 1.1, reserveUsd: 80000, change24h: 0 })).toEqual([]))
  it('fires on a liquidity drop', () => expect(alertFor(w, { priceUsd: 1, reserveUsd: 50000, change24h: 0 }).map((t) => t.kind)).toEqual(['liquidity']))
  it('fires on a move either way', () => {
    expect(alertFor(w, { priceUsd: 1.25, reserveUsd: 100000, change24h: 0 }).map((t) => t.kind)).toEqual(['price'])
    expect(alertFor(w, { priceUsd: 0.7, reserveUsd: 100000, change24h: 0 }).map((t) => t.kind)).toEqual(['price'])
  })
  it('rate limits notifications', () => {
    const now = Date.parse('2026-12-15T12:00:00Z')
    expect(shouldNotify({ ...w, lastAlertAt: '2026-12-15T10:00:00Z' }, now)).toBe(false)
    expect(shouldNotify({ ...w, lastAlertAt: '2026-12-15T05:00:00Z' }, now)).toBe(true)
  })
  it('writes a short notification', () => expect(alertText(w, [{ kind: 'liquidity', changePct: -42.4 }]).title).toBe('TEST: reserve -42% since you scanned'))
})
