// Turns whatever the camera or clipboard gave us into a Solana mint address, if there is one.
// Handles: a bare mint, solana: URIs (Solana Pay, including spl-token=), and links from
// CoinGecko, GeckoTerminal, pump.fun, Solscan, Jupiter, Birdeye, DexScreener and similar.
const BASE58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const EXACT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isMint(s: string): boolean {
  return EXACT.test(s)
}

export interface Parsed { mint: string; via: 'address' | 'solana-pay-token' | 'solana-uri' | 'link' }

export function parseScanned(raw: string): Parsed | null {
  const text = (raw || '').trim()
  if (!text) return null
  if (isMint(text)) return { mint: text, via: 'address' }
  if (/^solana:/i.test(text)) {
    const rest = text.slice(7)
    const [path, query = ''] = rest.split('?')
    const params = new URLSearchParams(query)
    const token = params.get('spl-token')
    if (token && isMint(token)) return { mint: token, via: 'solana-pay-token' }
    const p = decodeURIComponent(path)
    if (isMint(p)) return { mint: p, via: 'solana-uri' }
    return null
  }
  if (/^https?:\/\//i.test(text)) {
    // Prefer the last path segment that looks like an address (pool or token pages put it last).
    const noQuery = text.split(/[?#]/)[0]
    const matches = noQuery.match(BASE58) || []
    const exactSegs = noQuery.split('/').filter(isMint)
    const pick = exactSegs[exactSegs.length - 1] || matches[matches.length - 1]
    if (pick) return { mint: pick, via: 'link' }
    const q = text.split('?')[1]
    if (q) {
      for (const v of new URLSearchParams(q).values()) if (isMint(v)) return { mint: v, via: 'link' }
    }
    return null
  }
  const any = text.match(BASE58)
  return any && any.length === 1 ? { mint: any[0], via: 'address' } : null
}
