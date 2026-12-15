export function usd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return 'n/a'
  const a = Math.abs(n)
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M'
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K'
  if (a >= 1) return '$' + n.toFixed(2)
  if (a === 0) return '$0'
  // small token prices: keep 3 significant digits
  return '$' + n.toPrecision(3)
}
export function pct(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return 'n/a'
  return (n > 0 ? '+' : '') + n.toFixed(digits) + '%'
}
export function short(addr: string, n = 4): string {
  return addr.length <= n * 2 + 3 ? addr : addr.slice(0, n) + '...' + addr.slice(-n)
}
export function ago(iso: string, now = Date.now()): string {
  const m = (now - Date.parse(iso)) / 60e3
  if (!Number.isFinite(m)) return ''
  if (m < 1) return 'just now'
  if (m < 60) return Math.round(m) + ' min ago'
  if (m < 48 * 60) return Math.round(m / 60) + ' h ago'
  return Math.round(m / 1440) + ' days ago'
}
export function ageHours(h: number | null): string {
  if (h == null) return 'n/a'
  if (h < 1) return Math.round(h * 60) + ' min'
  if (h < 48) return h.toFixed(1) + ' h'
  if (h < 24 * 730) return Math.round(h / 24) + ' days'
  return (h / 24 / 365).toFixed(1) + ' years'
}
