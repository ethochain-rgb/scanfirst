import type { PriceRow, Watch } from './types'

export interface Trigger { kind: 'liquidity' | 'price'; changePct: number }

// Same rule as server/scan.js alertFor, kept in the app so alerts work from a background task.
export function alertFor(w: Watch, latest: PriceRow): Trigger[] {
  const out: Trigger[] = []
  if (w.baseReserveUsd && latest.reserveUsd != null) {
    const d = ((latest.reserveUsd - w.baseReserveUsd) / w.baseReserveUsd) * 100
    if (d <= -Math.abs(w.liquidityDropPct)) out.push({ kind: 'liquidity', changePct: d })
  }
  if (w.basePriceUsd && latest.priceUsd != null) {
    const d = ((latest.priceUsd - w.basePriceUsd) / w.basePriceUsd) * 100
    if (Math.abs(d) >= Math.abs(w.priceMovePct)) out.push({ kind: 'price', changePct: d })
  }
  return out
}

// One notification per watch per 6 hours, so a falling pool does not spam the phone.
export function shouldNotify(w: Watch, now = Date.now()): boolean {
  return !w.lastAlertAt || now - Date.parse(w.lastAlertAt) > 6 * 3600e3
}

export function alertText(w: Watch, t: Trigger[]): { title: string; body: string } {
  const parts = t.map((x) => (x.kind === 'liquidity' ? 'reserve ' + x.changePct.toFixed(0) + '%' : 'price ' + (x.changePct > 0 ? '+' : '') + x.changePct.toFixed(0) + '%'))
  return { title: w.symbol + ': ' + parts.join(', ') + ' since you scanned', body: 'Tap to re-scan before you act. Powered by CoinGecko API.' }
}
