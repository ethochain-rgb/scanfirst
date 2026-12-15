import { describe, expect, it } from 'vitest'
import { attestationMessage, extractSignature, memoText } from './attest'
import type { Report } from './types'

const r = { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'Bonk', verdict: 'Mostly clear', risks: 0, warns: 1, checkedAt: '2026-12-15T12:00:00.000Z',
  checks: [{ id: 'mint', level: 'ok' }, { id: 'holders', level: 'warn' }] } as unknown as Report

describe('attestation', () => {
  it('names the token, verdict, checks, time and signer', () => {
    const m = attestationMessage(r, 'WALLET')
    expect(m).toContain('Token: Bonk DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')
    expect(m).toContain('Checks: mint=ok holders=warn')
    expect(m).toContain('Signer: WALLET')
    expect(m).toContain('Powered by CoinGecko API')
  })
  it('keeps the memo short', () => expect(memoText(r, 'x'.repeat(88)).length).toBeLessThan(120))
  it('pulls the signature out of a signed payload', () => {
    const msg = new Uint8Array([1, 2, 3])
    const sig = new Uint8Array(64).fill(7)
    expect(extractSignature(new Uint8Array([...msg, ...sig]), msg)).toEqual(sig)
    expect(extractSignature(sig, msg)).toEqual(sig)
  })
})
