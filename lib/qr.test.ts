import { describe, expect, it } from 'vitest'
import { parseScanned } from './qr'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

describe('parseScanned', () => {
  it('accepts a bare mint', () => expect(parseScanned('  ' + BONK + ' ')).toEqual({ mint: BONK, via: 'address' }))
  it('reads spl-token from a Solana Pay request', () =>
    expect(parseScanned('solana:9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM?amount=5&spl-token=' + USDC + '&label=Shop')).toEqual({ mint: USDC, via: 'solana-pay-token' }))
  it('reads a solana: uri with no params', () => expect(parseScanned('solana:' + BONK)?.mint).toBe(BONK))
  it('reads token pages', () => {
    expect(parseScanned('https://pump.fun/coin/' + BONK)?.mint).toBe(BONK)
    expect(parseScanned('https://www.geckoterminal.com/solana/tokens/' + BONK + '?utm=x')?.mint).toBe(BONK)
    expect(parseScanned('https://jup.ag/swap/SOL-' + BONK)?.mint).toBe(BONK)
    expect(parseScanned('https://example.com/?outputMint=' + BONK)?.mint).toBe(BONK)
  })
  it('rejects text with no address', () => {
    expect(parseScanned('hello world')).toBeNull()
    expect(parseScanned('https://coingecko.com/en/coins/bonk')).toBeNull()
    expect(parseScanned('')).toBeNull()
  })
})
