// ScanFirst proxy: the only place the CoinGecko key lives. The Android app calls this, never CoinGecko directly.
'use strict';
const http = require('node:http');
const { isMint, buildReport } = require('./scan');

const PORT = Number(process.env.PORT || 8787);
const KEY = process.env.COINGECKO_API_KEY || '';
const PRO = !!KEY && process.env.COINGECKO_PLAN !== 'demo';
const BASE = PRO ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
const HEADER = process.env.COINGECKO_PLAN === 'demo' ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key';

const cache = new Map();
let cgCalls = 0;
async function cg(path, ttlMs) {
  const hit = cache.get(path);
  if (hit && hit.exp > Date.now()) return hit.body;
  const headers = { accept: 'application/json' };
  if (KEY) headers[HEADER] = KEY;
  cgCalls++;
  const res = await fetch(BASE + path, { headers, signal: AbortSignal.timeout(15000) });
  if (res.status === 404) { const body = { data: null, notFound: true }; cache.set(path, { body, exp: Date.now() + ttlMs }); return body; }
  if (!res.ok) throw Object.assign(new Error('CoinGecko ' + res.status + ' on ' + path.split('?')[0].replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, '{addr}')), { status: res.status });
  const body = await res.json();
  cache.set(path, { body, exp: Date.now() + ttlMs });
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return body;
}

const hits = new Map();
function limited(ip) {
  const now = Date.now(); const w = hits.get(ip) || [];
  const recent = w.filter((t) => now - t < 60e3); recent.push(now); hits.set(ip, recent);
  return recent.length > 90;
}

const N = '/onchain/networks/solana';
async function scan(mint) {
  const [token, info, pools, holders] = await Promise.all([
    cg(N + '/tokens/' + mint, 60e3),
    cg(N + '/tokens/' + mint + '/info', 300e3),
    cg(N + '/tokens/' + mint + '/pools?page=1', 60e3),
    cg(N + '/tokens/' + mint + '/top_holders', 300e3).catch(() => ({ data: null })),
  ]);
  if (token.notFound || !token.data) return null;
  const poolList = pools.data || [];
  const main = poolList.slice().sort((a, b) => Number(b.attributes.reserve_in_usd || 0) - Number(a.attributes.reserve_in_usd || 0))[0];
  let trades = [];
  if (main) trades = (await cg(N + '/pools/' + main.attributes.address + '/trades?token=' + mint, 60e3).catch(() => ({ data: [] }))).data || [];
  return buildReport({ mint, token: token.data, info: info.data, pools: poolList, holders: holders.data, trades });
}

async function prices(mints) {
  const body = await cg('/onchain/simple/networks/solana/token_price/' + mints.join(',') + '?include_total_reserve_in_usd=true&include_24hr_price_change=true', 30e3);
  const a = (body.data && body.data.attributes) || {};
  const out = {};
  for (const m of mints) {
    const p = a.token_prices && a.token_prices[m];
    const r = a.total_reserve_in_usd && a.total_reserve_in_usd[m];
    out[m] = { priceUsd: p != null ? Number(p) : null, reserveUsd: r != null ? Number(r) : null, change24h: a.h24_price_change_percentage && a.h24_price_change_percentage[m] != null ? Number(a.h24_price_change_percentage[m]) : null };
  }
  return { prices: out, checkedAt: new Date().toISOString(), attribution: 'Data by CoinGecko API' };
}

async function discover(list) {
  const path = list === 'new' ? N + '/new_pools?page=1' : N + '/trending_pools?page=1&duration=1h';
  const body = await cg(path, 60e3);
  const seen = new Set(); const items = [];
  for (const p of body.data || []) {
    const id = p.relationships && p.relationships.base_token && p.relationships.base_token.data && p.relationships.base_token.data.id;
    const mint = id ? id.replace(/^solana_/, '') : null;
    if (!mint || seen.has(mint) || mint === 'So11111111111111111111111111111111111111112') continue;
    seen.add(mint);
    const a = p.attributes;
    items.push({ mint, name: a.name, dex: p.relationships.dex && p.relationships.dex.data && p.relationships.dex.data.id, reserveUsd: Number(a.reserve_in_usd) || 0, createdAt: a.pool_created_at });
    if (items.length >= 12) break;
  }
  return { list: list === 'new' ? 'new' : 'trending', items, attribution: 'Data by CoinGecko API' };
}

function send(res, code, obj, maxAge) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': maxAge ? 'public, max-age=' + maxAge : 'no-store' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  try {
    if (url.pathname === '/healthz') return send(res, 200, { ok: true, keyConfigured: !!KEY, cacheEntries: cache.size, coingeckoCalls: cgCalls });
    if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
    if (limited(ip)) return send(res, 429, { error: 'Too many requests, wait a minute' });
    let m;
    if ((m = url.pathname.match(/^\/api\/scan\/([^/]+)$/))) {
      if (!isMint(m[1])) return send(res, 400, { error: 'That is not a Solana token address' });
      const report = await scan(m[1]);
      if (!report) return send(res, 404, { error: 'CoinGecko has no Solana pools for this token' });
      return send(res, 200, report, 30);
    }
    if (url.pathname === '/api/prices') {
      const mints = String(url.searchParams.get('mints') || '').split(',').filter(Boolean);
      if (!mints.length || mints.length > 30 || !mints.every(isMint)) return send(res, 400, { error: 'Pass 1 to 30 Solana mints as ?mints=a,b' });
      return send(res, 200, await prices(mints), 15);
    }
    if (url.pathname === '/api/discover') return send(res, 200, await discover(url.searchParams.get('list')), 30);
    if (url.pathname === '/') return send(res, 200, { name: 'ScanFirst proxy', endpoints: ['/healthz', '/api/scan/:mint', '/api/prices?mints=', '/api/discover?list=trending|new'], attribution: 'Data by CoinGecko API' });
    return send(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(new Date().toISOString(), req.method, url.pathname.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, '{addr}'), e.message);
    return send(res, e.status === 429 ? 503 : 502, { error: e.status === 429 ? 'Data source is busy, try again shortly' : 'Could not reach market data' });
  }
});
server.listen(PORT, () => console.log('ScanFirst proxy on :' + PORT + (KEY ? ' (key configured)' : ' (no key: public API, low limits)')));
