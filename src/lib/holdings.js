/**
 * Load canonical public holdings from /data/holdings.json.
 * Falls back to src/data/demo.js if the fetch fails.
 */
import {
  DEMO_HOLDINGS,
  DEMO_OPTIONS,
  DEMO_CASH,
  DEMO_NOTES,
  FUND_CFG,
} from '../data/demo.js';
import { loadCapital, computeYtd } from './capital.js';

/**
 * Cumulative P&L of ALL current stock positions vs. their cost (cash excluded):
 *   pnl = Σ(market value − costTotal), pct = pnl / Σ costTotal.
 * Market value = mv (snapshot) or price × shares. Rows without cost are skipped.
 */
export function positionsPnl(holdings) {
  let cost = 0;
  let mv = 0;
  let n = 0;
  (holdings || []).forEach((h) => {
    const c = h.costTotal != null ? Number(h.costTotal) : null;
    const m = h.mv != null ? Number(h.mv) : h.price != null ? Number(h.price) * Number(h.shares) : null;
    if (c == null || m == null || !Number.isFinite(c) || !Number.isFinite(m)) return;
    cost += c;
    mv += m;
    n++;
  });
  if (!n || !(cost > 0)) return { cost: null, mv: null, pnl: null, pct: null };
  return { cost, mv, pnl: mv - cost, pct: ((mv - cost) / cost) * 100 };
}

function normalizeHolding(h) {
  const shares = Number(h.shares);
  const cost = h.cost != null ? Number(h.cost) : null;
  const costTotal =
    h.costTotal != null
      ? Number(h.costTotal)
      : cost != null && Number.isFinite(shares)
        ? Math.round(cost * shares * 100) / 100
        : null;
  const out = {
    ticker: String(h.ticker || h.symbol || '').toUpperCase(),
    shares,
    cost,
    costTotal,
  };
  if (h.weight != null && Number.isFinite(Number(h.weight))) out.weight = Number(h.weight);
  if (h.price != null) out.price = Number(h.price);
  if (h.mv != null) out.mv = Number(h.mv);
  return out;
}

function normalizeOption(o) {
  return {
    symbol: String(o.symbol || '').toUpperCase(),
    type: o.type || 'SELL PUT',
    strike: Number(o.strike),
    expiry: o.expiry,
    premium: Number(o.premium) || 0,
    qty: Number(o.qty) > 0 ? Number(o.qty) : 1,
  };
}

function demoFallback() {
  return {
    as_of: '2026-09-20',
    day: 67,
    goal_usd: FUND_CFG.goal,
    cash_usd: DEMO_CASH,
    cum_cost_usd: null,
    cum_pnl_usd: null,
    cum_return_pct: null,
    total_assets_usd: 141378,
    handle: FUND_CFG.handle,
    sub: FUND_CFG.sub,
    start: FUND_CFG.start,
    note: null,
    holdings: DEMO_HOLDINGS.map((h) => ({ ...h })),
    options: DEMO_OPTIONS.map((o) => ({ ...o })),
    notes: { ...DEMO_NOTES },
    prices: Object.fromEntries(
      DEMO_HOLDINGS.filter((h) => h.price != null).map((h) => [h.ticker, h.price])
    ),
    capital: null,
    ytd: null,
    source: 'demo',
  };
}

/**
 * @returns {Promise<{
 *   as_of: string|null,
 *   day: number|null,
 *   goal_usd: number,
 *   cash_usd: number,
 *   cum_cost_usd: number|null,   // Σ cost of current stock positions (no cash)
 *   cum_pnl_usd: number|null,    // Σ(market value − cost), no cash
 *   cum_return_pct: number|null, // cum_pnl_usd / cum_cost_usd
 *   total_assets_usd: number|null,
 *   annual_return_target_pct: number|null,
 *   annual_return_year: number|null,
 *   handle: string,
 *   sub: string,
 *   start: string,
 *   holdings: object[],
 *   options: object[],
 *   notes: object,
 *   prices: Record<string, number>|null,
 *   capital: object|null,   // public/data/capital.json
 *   ytd: {base,profit,pct,start,deposits}|null,  // year-to-date incl. deposits (see capital.js)
 *   source: 'live'|'demo'
 * }>}
 */
export async function loadHoldingsData() {
  try {
    const bust = new Date().toISOString().slice(0, 10);
    const res = await fetch(`/data/holdings.json?d=${bust}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const capital = await loadCapital();
    const holdingsN = Array.isArray(j.holdings) ? j.holdings.map(normalizeHolding) : [];
    const pos = positionsPnl(holdingsN);
    if (!Array.isArray(j.holdings) || !j.holdings.length) throw new Error('empty holdings');

    return {
      as_of: j.as_of || null,
      day: j.day != null ? Number(j.day) : null,
      goal_usd: Number(j.goal_usd) || FUND_CFG.goal,
      cash_usd: j.cash_usd != null ? Number(j.cash_usd) : DEMO_CASH,
      cum_cost_usd: pos.cost,
      cum_pnl_usd: pos.pnl,
      cum_return_pct: pos.pct,
      total_assets_usd: j.total_assets_usd != null ? Number(j.total_assets_usd) : null,
      daily_pnl: j.daily_pnl || null,
      annual_return_target_pct:
        j.annual_return_target_pct != null ? Number(j.annual_return_target_pct) : null,
      annual_return_year: j.annual_return_year != null ? Number(j.annual_return_year) : null,
      handle: (j.handle || FUND_CFG.handle).toUpperCase().replace(/^@/, ''),
      sub: j.sub || FUND_CFG.sub,
      start: j.start || FUND_CFG.start,
      note: j.note || null,
      holdings: j.holdings.map(normalizeHolding),
      options: Array.isArray(j.options) ? j.options.map(normalizeOption) : [],
      notes: j.notes && typeof j.notes === 'object' ? { ...j.notes } : { ...DEMO_NOTES },
      prices: j.prices && typeof j.prices === 'object' ? { ...j.prices } : null,
      capital,
      ytd: computeYtd(
        j.total_assets_usd != null ? Number(j.total_assets_usd) : null,
        capital
      ),
      source: 'live',
    };
  } catch {
    return demoFallback();
  }
}

/** Badge text for holdings source */
export function holdingsSourceBadge(data) {
  if (data?.source === 'live' && data.as_of) {
    return '仓库持仓 · ' + data.as_of;
  }
  if (data?.source === 'live') return '仓库持仓';
  return '示例持仓';
}

/**
 * Headline total = broker anchor (holdings.json total_assets_usd, as_of close)
 *   + Σ shares × (live price − anchor price).  Anchor prices = holdings.json `prices`
 *   (official close on as_of). Cash/SGOV held constant. Only live quotes move it.
 * @returns {{ total:number|null, anchor:number|null, delta:number, n:number, live:boolean }}
 */
export function markToMarketTotal(data, prices) {
  const anchor =
    data && data.total_assets_usd != null && Number.isFinite(Number(data.total_assets_usd))
      ? Number(data.total_assets_usd)
      : null;
  const live = !!(prices && prices.__source === 'live');
  if (anchor == null || !live || !data.prices) return { total: anchor, anchor, delta: 0, n: 0, live };
  let delta = 0;
  let n = 0;
  for (const h of data.holdings || []) {
    const key = String(h.ticker || '').toUpperCase();
    const p0 = Number(data.prices[key]);
    const q = prices[key];
    const p1 = q && q.price != null ? Number(q.price) : NaN;
    const sh = Number(h.shares);
    if (!Number.isFinite(p0) || !Number.isFinite(p1) || !Number.isFinite(sh)) continue;
    delta += sh * (p1 - p0);
    n++;
  }
  return { total: anchor + delta, anchor, delta, n, live };
}

/** Landing helper: fetch live quotes and return data with marked-to-market total/ytd. */
export async function loadHoldingsMarked() {
  const data = await loadHoldingsData();
  if (data.source !== 'live') return data;
  try {
    const { fetchPrices } = await import('./prices.js');
    const syms = [...new Set(data.holdings.map((h) => h.ticker))];
    const prices = await fetchPrices(syms);
    const m = markToMarketTotal(data, prices);
    if (m.total == null || m.n === 0) return data;
    return {
      ...data,
      anchor_total_usd: m.anchor,
      mtm_delta_usd: m.delta,
      total_assets_usd: m.total,
      ytd: computeYtd(m.total, data.capital),
    };
  } catch {
    return data;
  }
}
