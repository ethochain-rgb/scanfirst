import type { Report } from './types'

// The text the wallet signs. Plain, human readable, and specific to one scan.
export function attestationMessage(r: Report, wallet: string): string {
  return [
    'ScanFirst scan attestation',
    'Token: ' + (r.symbol || 'unknown') + ' ' + r.mint,
    'Verdict: ' + r.verdict + ' (' + r.risks + ' red flags, ' + r.warns + ' warnings)',
    'Checks: ' + r.checks.map((c) => c.id + '=' + c.level).join(' '),
    'Data checked at: ' + r.checkedAt,
    'Source: Powered by CoinGecko API',
    'Signer: ' + wallet,
    'I reviewed this scan before deciding. This is not financial advice.',
  ].join('\n')
}

// Short memo for the optional devnet receipt (Memo program, well under the size limit).
export function memoText(r: Report, signatureB58: string): string {
  return 'ScanFirst v1 ' + r.mint + ' ' + r.verdict.toLowerCase().replace(/ /g, '-') + ' r' + r.risks + 'w' + r.warns + ' att:' + signatureB58.slice(0, 16)
}

// MWA wallets return the signed payload (message followed by the 64 byte signature) or the bare signature.
export function extractSignature(signed: Uint8Array, message: Uint8Array): Uint8Array {
  if (signed.length === 64) return signed
  if (signed.length === message.length + 64) return signed.slice(message.length)
  return signed.slice(Math.max(0, signed.length - 64))
}
