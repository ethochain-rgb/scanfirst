'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isMint, buildReport, tradeFlow, alertFor } = require('../scan');

const NOW = Date.parse('2026-12-15T12:00:00Z');
const pool = (o) => ({ attributes: { address: o.addr || 'P1', name: 'X / SOL', reserve_in_usd: String(o.reserve), pool_created_at: new Date(NOW - o.ageH * 3600e3).toISOString(), volume_usd: { h24: '100' }, transactions: { h24: { buys: 1, sells: 1 } }, price_change_percentage: { h24: '0' } }, relationships: { dex: { data: { id: 'pumpswap' } } } });
const trade = (kind, usd, minAgo, from) => ({ attributes: { kind, volume_in_usd: String(usd), block_timestamp: new Date(NOW - minAgo * 60e3).toISOString(), tx_from_address: from, is_anomalous: false } });

test('isMint accepts base58 addresses and rejects junk', () => {
  assert.ok(isMint('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'));
  assert.ok(!isMint('0xabc'));
  assert.ok(!isMint('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB26O')); // O is not base58
});

test('fresh unlisted token with authorities on is high risk', () => {
  const r = buildReport({ mint: 'M', now: NOW,
    token: { attributes: { name: 'New', symbol: 'NEW', total_reserve_in_usd: '4000', volume_usd: { h24: '9000' } } },
    info: { attributes: { mint_authority: 'yes', freeze_authority: 'yes', holders: { count: 50, distribution_percentage: { top_10: '81' } } } },
    pools: [pool({ reserve: 4000, ageH: 3 })],
    trades: [trade('sell', 80, 1, 'a'), trade('sell', 20, 2, 'b'), trade('buy', 10, 3, 'c')] });
  const lv = Object.fromEntries(r.checks.map((c) => [c.id, c.level]));
  assert.deepStrictEqual([lv.mint, lv.freeze, lv.liquidity, lv.age, lv.holders, lv.flow], ['risk', 'risk', 'risk', 'risk', 'risk', 'risk']);
  assert.strictEqual(r.verdict, 'High risk');
  assert.strictEqual(r.attribution, 'Data by CoinGecko API');
});

test('listed issuer token with authorities on gets warnings, not red flags', () => {
  const r = buildReport({ mint: 'M', now: NOW,
    token: { attributes: { coingecko_coin_id: 'usd-coin', total_reserve_in_usd: '5000000', volume_usd: { h24: '9000000' } } },
    info: { attributes: { mint_authority: 'yes', freeze_authority: 'yes', holders: { count: 1000, distribution_percentage: { top_10: '20' } } } },
    pools: [pool({ reserve: 5e6, ageH: 5000 })], trades: [] });
  assert.strictEqual(r.checks.find((c) => c.id === 'mint').level, 'warn');
  assert.strictEqual(r.risks, 0);
});

test('missing holder data is reported as not indexed, not as spread out', () => {
  const r = buildReport({ mint: 'M', now: NOW, token: { attributes: { total_reserve_in_usd: '0' } }, info: { attributes: { holders: { count: 0, distribution_percentage: { top_10: '0.0' } } } }, pools: [pool({ reserve: 0, ageH: 0.1 })], trades: [] });
  assert.strictEqual(r.checks.find((c) => c.id === 'holders').level, 'info');
});

test('tradeFlow measures sell share by USD and the time window', () => {
  const f = tradeFlow([trade('sell', 30, 0, 'a'), trade('buy', 10, 10, 'a'), trade('sell', 60, 20, 'b')], NOW);
  assert.strictEqual(f.sellShare, 0.9);
  assert.strictEqual(f.uniqueWallets, 2);
  assert.strictEqual(Math.round(f.spanMinutes), 20);
});

test('alertFor fires on liquidity drop and price move thresholds', () => {
  const w = { baseReserveUsd: 100000, basePriceUsd: 1, liquidityDropPct: 30, priceMovePct: 20 };
  assert.deepStrictEqual(alertFor(w, { reserveUsd: 90000, priceUsd: 1.1 }), []);
  assert.deepStrictEqual(alertFor(w, { reserveUsd: 60000, priceUsd: 1 }).map((a) => a.kind), ['liquidity']);
  assert.deepStrictEqual(alertFor(w, { reserveUsd: 100000, priceUsd: 0.75 }).map((a) => a.kind), ['price']);
});
