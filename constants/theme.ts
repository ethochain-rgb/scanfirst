export const colors = {
  bg: '#0F141B',
  card: 'rgba(255,255,255,0.045)',
  cardStrong: 'rgba(255,255,255,0.07)',
  border: 'rgba(255,255,255,0.09)',
  text: '#E6EDF3',
  muted: '#8B98A5',
  faint: '#5C6875',
  accent: '#7DD3C0',
  ok: '#86D9A8',
  warn: '#F2C46D',
  risk: '#F28B82',
  info: '#9DB4D0',
}

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  mono: 'JetBrainsMono_400Regular',
}

export type Level = 'ok' | 'warn' | 'risk' | 'info'
export const levelColor = (l: Level) => colors[l]
export const verdictColor = (v: string) =>
  v === 'High risk' ? colors.risk : v === 'Caution' ? colors.warn : v === 'Mostly clear' ? colors.info : colors.ok
