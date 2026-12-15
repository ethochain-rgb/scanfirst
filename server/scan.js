// Pure scoring rules for ScanFirst. No network, no secrets. Every check cites the CoinGecko field it read.
'use strict';

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
function isMint(s) { return typeof s === 'string' && BASE58.test(s); }

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const HOUR = 3600e3;

function poolSummary(p, now) {
  const a = p.attributes || {};
  const created = a.pool_created_at ? Date.parse(a.pool_created_at) : null;
  const tx = (a.transactions && a.transactions.h24) || {};
  return {
    address: a.address,
    name: a.name,
    dex: p.relationships && p.relationships.dex && p.relationships.dex.data ? p.relationships.dex.data.id : null,
    reserveUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd && a.volume_usd.h24),
    buys24h: num(tx.buys), sells24h: num(tx.sells),
    priceChange24h: num(a.price_change_percentage && a.price_change_percentage.h24),
    createdAt: a.pool_created_at || null,
    ageHours: created ? (now - created) / HOUR : null,
  };
}

// trades: CoinGecko pool trades (latest first). kind is relative to the scanned mint when ?token=<mint> is passed.
function tradeFlow(trades, now) {
  const rows = (trades || []).map((t) => t.attributes || {}).filter((t) => !t.is_anomalous);
  if (!rows.length) return null;
  let buyUsd = 0, sellUsd = 0, buys = 0, sells = 0;
  const wallets = new Set();
  for (const t of rows) {
    const v = num(t.volume_in_usd) || 0;
    if (t.kind === 'sell') { sellUsd += v; sells++; } else { buyUsd += v; buys++; }
    if (t.tx_from_address) wallets.add(t.tx_from_address);
  }
  const times = rows.map((t) => Date.parse(t.block_timestamp)).filter(Number.isFinite);
  const spanMin = times.length > 1 ? (Math.max(...times) - Math.min(...times)) / 60e3 : 0;
  const lastMinAgo = times.length ? (now - Math.max(...times)) / 60e3 : null;
  const total = buyUsd + sellUsd;
  return { trades: rows.length, buys, sells, buyUsd, sellUsd, sellShare: total > 0 ? sellUsd / total : null, uniqueWallets: wallets.size, spanMinutes: spanMin, lastTradeMinutesAgo: lastMinAgo };
}

function check(id, level, title, detail, source) { return { id, level, title, detail, source }; }
const usd = (n) => n == null ? 'n/a' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? '$' + (n / 1e3).toFixed(1) + 'K' : '$' + n.toFixed(0);
const pct = (n, d = 1) => n == null ? 'n/a' : n.toFixed(d) + '%';
function age(h) { if (h == null) return 'unknown'; if (h < 1) return Math.round(h * 60) + ' min'; if (h < 48) return h.toFixed(1) + ' h'; if (h < 24 * 730) return (h / 24).toFixed(0) + ' days'; return (h / 24 / 365).toFixed(1) + ' years'; }

// Builds the plain-language report. Inputs are the raw CoinGecko JSON bodies (data objects).
function buildReport({ mint, token, info, pools, holders, trades, now = Date.now() }) {
  const t = (token && token.attributes) || {};
  const i = (info && info.attributes) || {};
  const ps = (pools || []).map((p) => poolSummary(p, now)).sort((a, b) => (b.reserveUsd || 0) - (a.reserveUsd || 0));
  const flow = tradeFlow(trades, now);
  const checks = [];

  // 1. Mint and freeze authority (Token Info security fields).
  // Issuer managed tokens listed on CoinGecko (stablecoins, wrapped assets) keep these on by design, so they get a warning, not a red flag.
  const listed = !!(t.coingecko_coin_id || i.coingecko_coin_id);
  const issuerNote = ' Common for stablecoins and issuer managed tokens listed on CoinGecko, so check who the issuer is.';
  if (i.mint_authority === 'yes') checks.push(check('mint', listed ? 'warn' : 'risk', 'Mint authority is still on', 'Someone can still create more of this token, which can dilute every holder.' + (listed ? issuerNote : ''), 'tokens/{mint}/info mint_authority'));
  else if (i.mint_authority === 'no') checks.push(check('mint', 'ok', 'Mint authority is off', 'No one can create more of this token.', 'tokens/{mint}/info mint_authority'));
  else checks.push(check('mint', 'info', 'Mint authority unknown', 'CoinGecko has no mint authority data for this token yet.', 'tokens/{mint}/info mint_authority'));
  if (i.freeze_authority === 'yes') checks.push(check('freeze', listed ? 'warn' : 'risk', 'Freeze authority is on', 'The issuer can freeze token accounts, so you might not be able to sell.' + (listed ? issuerNote : ''), 'tokens/{mint}/info freeze_authority'));
  else if (i.freeze_authority === 'no') checks.push(check('freeze', 'ok', 'Freeze authority is off', 'Your tokens cannot be frozen by the issuer.', 'tokens/{mint}/info freeze_authority'));
  else checks.push(check('freeze', 'info', 'Freeze authority unknown', 'CoinGecko has no freeze authority data for this token yet.', 'tokens/{mint}/info freeze_authority'));
  if (i.is_honeypot === 'yes') checks.push(check('honeypot', 'risk', 'Flagged as a honeypot', 'CoinGecko flags this token as one you may be unable to sell.', 'tokens/{mint}/info is_honeypot'));

  // 2. Liquidity: sum of reserve_in_usd over the token's top pools (what you would trade against).
  // tokens/{mint} total_reserve_in_usd is kept separately; it is what the price alerts compare against.
  const totalReserve = num(t.total_reserve_in_usd);
  const poolLiquidity = ps.length ? ps.reduce((s, p) => s + (p.reserveUsd || 0), 0) : null;
  if (poolLiquidity != null) {
    const lvl = poolLiquidity < 10e3 ? 'risk' : poolLiquidity < 50e3 ? 'warn' : 'ok';
    const msg = lvl === 'risk' ? 'Very thin. A small sell can move the price a lot.' : lvl === 'warn' ? 'Thin. Larger orders will slip.' : 'Enough depth for ordinary sized trades.';
    checks.push(check('liquidity', lvl, 'Liquidity ' + usd(poolLiquidity) + ' in the top ' + ps.length + ' pool' + (ps.length === 1 ? '' : 's'), msg, 'tokens/{mint}/pools reserve_in_usd'));
  }

  // 3. Pool age (oldest pool found)
  const ages = ps.map((p) => p.ageHours).filter((h) => h != null);
  if (ages.length) {
    const oldest = Math.max(...ages);
    const lvl = oldest < 24 ? 'risk' : oldest < 24 * 7 ? 'warn' : 'ok';
    const msg = lvl === 'risk' ? 'Launched within the last day. Most new pools stop trading soon after launch.' : lvl === 'warn' ? 'Less than a week of trading history.' : 'Has traded for more than a week.';
    checks.push(check('age', lvl, 'Oldest pool is ' + age(oldest) + ' old', msg, 'tokens/{mint}/pools pool_created_at'));
  }

  // 4. Holder concentration
  const top10 = num(i.holders && i.holders.distribution_percentage && i.holders.distribution_percentage.top_10);
  const holderCount = num(i.holders && i.holders.count);
  if (!holderCount || top10 == null || top10 === 0) {
    checks.push(check('holders', 'info', 'Holder data not indexed yet', 'CoinGecko has not counted holders for this token yet, which usually means it is very new.', 'tokens/{mint}/info holders'));
  } else {
    const lvl = top10 > 50 ? 'risk' : top10 > 30 ? 'warn' : 'ok';
    const count = num(i.holders && i.holders.count);
    checks.push(check('holders', lvl, 'Top 10 wallets hold ' + pct(top10), (count != null ? count.toLocaleString('en-US') + ' holders. ' : '') + (lvl === 'ok' ? 'Supply is fairly spread out.' : 'A few wallets can move the market. Some of them may be pools or exchanges.'), 'tokens/{mint}/info holders.distribution_percentage.top_10'));
  }
  const dev = num(i.developer_holding_percentage);
  if (dev != null && dev > 5) checks.push(check('dev', dev > 15 ? 'risk' : 'warn', 'Developer wallet holds ' + pct(dev), 'The creator can sell a large share into the pool.', 'tokens/{mint}/info developer_holding_percentage'));

  // 5. Sell pressure in the main pool's latest trades
  if (flow && flow.sellShare != null) {
    const s = flow.sellShare * 100;
    const lvl = s > 70 ? 'risk' : s > 55 ? 'warn' : 'ok';
    const span = flow.spanMinutes < 90 ? Math.max(1, Math.round(flow.spanMinutes)) + ' min' : (flow.spanMinutes / 60).toFixed(1) + ' h';
    checks.push(check('flow', lvl, 'Sells are ' + pct(s, 0) + ' of recent volume', 'Last ' + flow.trades + ' trades in the main pool, covering ' + span + ', from ' + flow.uniqueWallets + ' wallets.', 'pools/{pool}/trades kind, volume_in_usd'));
  }

  // 6. Activity vs liquidity
  const vol = num(t.volume_usd && t.volume_usd.h24);
  if (vol != null && poolLiquidity) {
    const turn = vol / poolLiquidity;
    if (turn < 0.05) checks.push(check('activity', 'warn', 'Barely trading', usd(vol) + ' traded in 24h against ' + usd(poolLiquidity) + ' of liquidity.', 'tokens/{mint} volume_usd.h24'));
    else checks.push(check('activity', 'ok', usd(vol) + ' traded in 24h', 'Active market relative to its liquidity.', 'tokens/{mint} volume_usd.h24'));
  }

  const risks = checks.filter((c) => c.level === 'risk').length;
  const warns = checks.filter((c) => c.level === 'warn').length;
  const verdict = risks >= 2 ? 'High risk' : risks === 1 || warns >= 3 ? 'Caution' : warns > 0 ? 'Mostly clear' : 'No red flags found';

  return {
    mint,
    name: t.name || i.name || null,
    symbol: t.symbol || i.symbol || null,
    imageUrl: (i.image && i.image.small) || t.image_url || null,
    priceUsd: num(t.price_usd),
    fdvUsd: num(t.fdv_usd),
    totalReserveUsd: totalReserve,
    poolLiquidityUsd: poolLiquidity,
    volume24hUsd: vol,
    gtScore: num(i.gt_score),
    holdersCount: num(i.holders && i.holders.count),
    topHolders: ((holders && holders.attributes && holders.attributes.holders) || []).slice(0, 5).map((h) => ({ rank: h.rank, label: h.label || null, percentage: num(h.percentage) })),
    pools: ps.slice(0, 5),
    flow,
    checks,
    risks, warns, verdict,
    checkedAt: new Date(now).toISOString(),
    attribution: 'Data by CoinGecko API',
  };
}

// Alert rule used by the app's background task (copied into the app; kept here for tests and docs).
function alertFor(watch, latest) {
  const out = [];
  if (watch.baseReserveUsd && latest.reserveUsd != null) {
    const d = (latest.reserveUsd - watch.baseReserveUsd) / watch.baseReserveUsd * 100;
    if (d <= -Math.abs(watch.liquidityDropPct)) out.push({ kind: 'liquidity', changePct: d });
  }
  if (watch.basePriceUsd && latest.priceUsd != null) {
    const d = (latest.priceUsd - watch.basePriceUsd) / watch.basePriceUsd * 100;
    if (Math.abs(d) >= Math.abs(watch.priceMovePct)) out.push({ kind: 'price', changePct: d });
  }
  return out;
}

module.exports = { isMint, buildReport, tradeFlow, poolSummary, alertFor };
