/**
 * 4:5 portrait "X check-in" card for the Holdings 「保存为图片」 export only.
 *
 * 1080×1350 logical px rendered at 2× → 2160×2700 PNG (X shows a single 4:5 image uncropped and it
 * fills the most vertical space in the phone timeline). Layout mirrors the approved mock-up
 * (A 4:5 竖版): header (logo, 财富自由基金 · Day N, 持仓 Holdings · n 只, 美股收盘 / 发布 dates),
 * hero 当日盈利, 3-column stats (总资产 · 本周 Wxx · 今年收益), holdings table
 * (标的 · 权重 + gold bar · 现价 · 当日涨跌 · 较成本), footer (@CryptoTrix1 · #NFA).
 *
 * Every value comes from the live page state via the data provider registered by fund.js
 * (registerPortraitData) — nothing is hardcoded. Privacy: only ticker, weight, price, daily % and
 * 较成本 % are read; shares / 买入单价 / 买入价值 / cost dollars never reach this card.
 */

export const X_PORTRAIT_EXPORT = {
  cssWidth: 1080,
  cssHeight: 1350,
  pixelRatio: 2,
  width: 2160,
  height: 2700,
  aspect: '4:5',
};

const GREEN = '#0ECB81';
const RED = '#F6465D';
const GOLD = '#F0B90B';
const MUTED = '#9AA3B2';

const LOGO_SVG =
  '<svg class="xp-logo" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<rect width="64" height="64" rx="14" fill="#0B0D10"/>' +
  '<rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#F0B90B" stroke-opacity="0.55" stroke-width="2"/>' +
  '<path d="M30.8 24.2A11 11 0 1 0 30.8 39.8" fill="none" stroke="#E8EBF0" stroke-width="6.5"/>' +
  '<path d="M35 20h20v6.5h-6.75V44h-6.5V26.5H35z" fill="#F0B90B"/></svg>';

let provider = null;

/** fund.js registers a function returning the current live check-in data (or null if not ready). */
export function registerPortraitData(fn) {
  provider = typeof fn === 'function' ? fn : null;
}

export function getPortraitData() {
  try {
    return provider ? provider() : null;
  } catch {
    return null;
  }
}

/**
 * Hero 当日盈利 for the 4:5 portrait export.
 *
 * The raw quote sum Σ shares×(price − prevClose) counts the whole day's move on shares bought that
 * day (e.g. 12/21 MSFT 4 @ $460 → +$304 instead of the settled +$275). So when the US regular
 * session is NOT in progress and the page is showing the settled close (holdings.as_of):
 *   1. the official check-in in fund-checkins.json whose close_date === holdings.as_of (heatmap value)
 *   2. else holdings.json daily_pnl (if numeric and dated to as_of)
 *   3. else the quote sum.
 * While the regular session is in progress (and the quotes are live) the live intraday quote sum is kept.
 */
export function resolvePortraitDayPnl({ asOf, checkins, dailyPnl, quotePnl, marketOpen = false, liveQuotes = true } = {}) {
  const quote = num(quotePnl);
  if (marketOpen && liveQuotes) return quote;
  const series = Array.isArray(checkins) ? checkins : checkins && Array.isArray(checkins.series) ? checkins.series : [];
  if (asOf) {
    const hit = [...series].reverse().find((r) => r && r.close_date === asOf && num(r.pnl) != null);
    if (hit) return num(hit.pnl);
    if (dailyPnl && typeof dailyPnl === 'object' && dailyPnl.close_date === asOf && num(dailyPnl.pnl_usd) != null) {
      return num(dailyPnl.pnl_usd);
    }
  }
  return quote;
}

const finite = (v) => v != null && Number.isFinite(Number(v));
const num = (v) => (finite(v) ? Number(v) : null);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** '+$275' / '-$275' / '+$0' (rounded to the dollar, ASCII minus like the mock-up). */
export function fmtSignedUsd(v) {
  const n = num(v);
  if (n == null) return '—';
  const r = Math.round(n);
  return (r < 0 ? '-' : '+') + '$' + Math.abs(r).toLocaleString('en-US');
}

export function fmtUsd(v, digits = 0) {
  const n = num(v);
  if (n == null) return '—';
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** '+0.18%' / '-6.67%' */
export function fmtSignedPct(v, digits = 2) {
  const n = num(v);
  if (n == null) return '—';
  return (n >= 0 ? '+' : '') + n.toFixed(digits) + '%';
}

/** 'up' for >= 0, 'dn' for < 0, 'na' for missing. */
export function signClass(v) {
  const n = num(v);
  if (n == null) return 'na';
  return n < 0 ? 'dn' : 'up';
}

export function heroLabel(v, closeDate) {
  const n = num(v);
  const md = mdOf(closeDate);
  const word = n == null || Math.round(n) === 0 ? '当日盈亏' : n < 0 ? '当日亏损' : '当日盈利';
  return word + (md ? ' · ' + md + ' 收盘' : '');
}

/** '2026-12-21' → '12/21' */
export function mdOf(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ''));
  return m ? Number(m[2]) + '/' + Number(m[3]) : '';
}

/** ISO-8601 week number of a YYYY-MM-DD date (2026-12-21 → 52). */
export function isoWeek(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - y0) / 86400000 + 1) / 7);
}

/**
 * Type scale (logical px on the 1080×1350 frame) by holding count. 14 rows = the approved mock-up;
 * more rows ease the type and row padding down so every row fits the table area; fewer rows keep the
 * 14-row type and the rows stretch to fill the frame.
 */
export function portraitRowMetrics(rowCount) {
  const n = Math.max(1, Math.round(Number(rowCount) || 1));
  const k = n <= 14 ? 1 : Math.max(0.66, 14 / n);
  const r1 = (v) => Math.round(v * 10) / 10;
  return {
    rows: n,
    k: r1(k * 1000) / 1000,
    ticker: r1(34 * k),
    weight: r1(25 * k),
    price: r1(28 * k),
    pill: r1(27 * k),
    head: r1(20 * Math.max(k, 0.8)),
    barW: Math.round(125 * k),
    barH: r1(11 * Math.max(k, 0.75)),
    pillW: Math.round(135 * Math.max(k, 0.85)),
    pillPad: r1(4 * k),
  };
}

const COLOR = { up: GREEN, dn: RED, na: '#6B7280' };

function pill(text, cls, m) {
  const bg = cls === 'up' ? 'rgba(14,203,129,.14)' : cls === 'dn' ? 'rgba(246,70,93,.15)' : 'rgba(255,255,255,.05)';
  return (
    '<span style="display:inline-block;border-radius:7px;font-weight:700;text-align:center;white-space:nowrap;' +
    'color:' + COLOR[cls] + ';background:' + bg + ';font-size:' + m.pill + 'px;padding:' + m.pillPad + 'px 0;width:' + m.pillW + 'px">' +
    esc(text) + '</span>'
  );
}

/** Public display ticker: never expose IQQ (booked as QQQ-equivalent). */
function displayTicker(t) {
  const s = String(t || '').toUpperCase();
  return s === 'IQQ' ? 'QQQ' : s;
}

export function buildPortraitHTML(data, metrics) {
  const d = data || {};
  const rows = (Array.isArray(d.rows) ? d.rows : [])
    .map((r) => ({
      ticker: displayTicker(r.ticker),
      weight: num(r.weight),
      price: num(r.price),
      cp: num(r.cp),
      costRet: num(r.costRet),
    }))
    .sort((a, b) => (b.weight || 0) - (a.weight || 0));
  const m = metrics || portraitRowMetrics(rows.length || 14);
  const maxW = rows.reduce((mx, r) => (r.weight > mx ? r.weight : mx), 0);
  const count = rows.length;

  const dayPnl = num(d.dayPnl);
  const heroCls = signClass(dayPnl);
  const total = num(d.totalAssets);
  const stocks = num(d.stocksMV);
  const cash = num(d.cash);
  const wk = d.week || null;
  const yt = d.ytd || null;
  const weekNo = d.weekNo != null ? d.weekNo : isoWeek(d.closeDate);

  const stat = (label, value, valueColor, sub, subColor, first) =>
    '<div style="border-left:1.5px solid rgba(240,185,11,.35);padding-left:' + (first ? 17 : 17) + 'px;min-width:0">' +
    '<div style="color:' + MUTED + ';font-weight:500;font-size:21px;white-space:nowrap">' + esc(label) + '</div>' +
    '<div style="font-weight:700;line-height:1.15;font-size:39px;color:' + valueColor + ';white-space:nowrap">' + esc(value) + '</div>' +
    '<div style="font-size:' + (first ? 17 : 18) + 'px;margin-top:2px;font-weight:600;color:' + subColor + ';white-space:nowrap">' + esc(sub) + '</div>' +
    '</div>';

  const stocksSub =
    stocks != null && cash != null
      ? '股票 ' + fmtUsd(stocks, 2) + ' · 现金 ' + fmtUsd(cash, 2)
      : stocks != null
        ? '股票 ' + fmtUsd(stocks, 2)
        : '';

  const rowsHTML = rows
    .map((r, i) => {
      const barPct = maxW > 0 && r.weight > 0 ? Math.max(3, (r.weight / maxW) * 100) : 0;
      const cpTxt = r.cp == null ? '—' : fmtSignedPct(r.cp);
      const crTxt = r.costRet == null ? '—' : fmtSignedPct(r.costRet);
      return (
        '<div style="flex:1;display:grid;align-items:center;grid-template-columns:165px 1fr 150px 165px 180px;padding:0 20px;' +
        'border-bottom:0.5px solid rgba(255,255,255,.05);' + (i % 2 === 0 ? 'background:rgba(255,255,255,.028);' : '') + 'min-height:0">' +
        '<div style="color:#fff;font-weight:800;letter-spacing:.25px;font-size:' + m.ticker + 'px">' + esc(r.ticker) + '</div>' +
        '<div style="display:flex;align-items:center;gap:13px">' +
        '<span style="display:inline-block;width:' + m.barW + 'px;height:' + m.barH + 'px;background:rgba(255,255,255,.08);border-radius:99px;overflow:hidden">' +
        '<span style="display:block;height:100%;width:' + barPct.toFixed(1) + '%;background:linear-gradient(90deg,#C9970A,#F0B90B);border-radius:99px"></span></span>' +
        '<span style="color:#D6DAE2;font-weight:600;font-size:' + m.weight + 'px">' + (r.weight == null ? '—' : r.weight.toFixed(1) + '%') + '</span></div>' +
        '<div style="text-align:right;color:#E8EBF0;font-weight:600;font-size:' + m.price + 'px">' + (r.price == null ? '—' : fmtUsd(r.price, 2)) + '</div>' +
        '<div style="text-align:right">' + pill(cpTxt, r.cp == null ? 'na' : signClass(r.cp), m) + '</div>' +
        '<div style="text-align:right">' + pill(crTxt, r.costRet == null ? 'na' : signClass(r.costRet), m) + '</div>' +
        '</div>'
      );
    })
    .join('');

  return (
    '<div class="xp-card" data-rows="' + count + '" style="width:1080px;height:1350px;box-sizing:border-box;position:relative;overflow:hidden;' +
    'padding:42px 45px 32px;display:flex;flex-direction:column;color:#E8EBF0;' +
    'font-family:Inter,\'PingFang SC\',\'Hiragino Sans GB\',\'Microsoft YaHei\',\'Noto Sans CJK SC\',\'Noto Sans SC\',sans-serif;' +
    'font-variant-numeric:tabular-nums;font-feature-settings:\'tnum\' 1;' +
    'background:radial-gradient(120% 70% at 0% 0%, rgba(240,185,11,.10) 0%, rgba(240,185,11,0) 55%),' +
    'radial-gradient(90% 60% at 100% 100%, rgba(240,185,11,.05) 0%, rgba(240,185,11,0) 60%), #0B0D10">' +
    // header
    '<div style="display:flex;justify-content:space-between;align-items:center">' +
    '<div style="display:flex;align-items:center;gap:18px">' +
    LOGO_SVG.replace('class="xp-logo"', 'style="display:block;width:64px;height:64px"') +
    '<div><div style="font-weight:700;color:#fff;letter-spacing:.25px;font-size:36px">财富自由基金 <span style="color:' + GOLD + '">· Day ' +
    esc(d.day != null ? d.day : '—') + '</span></div>' +
    '<div style="color:' + GOLD + ';font-weight:500;font-size:21px">持仓 Holdings · ' + count + ' 只</div></div></div>' +
    '<div style="text-align:right;color:' + MUTED + ';line-height:1.35;font-size:20px"><div>美股收盘 <b style="color:#E8EBF0;font-weight:700">' +
    esc(d.closeDate || '—') + '</b></div><div>发布 ' + esc(d.postDate || '—') + '</div></div></div>' +
    // hero
    '<div style="margin-top:22px">' +
    '<div style="color:' + MUTED + ';font-weight:500;letter-spacing:1px;font-size:25px">' + esc(heroLabel(dayPnl, d.closeDate)) + '</div>' +
    '<div style="font-weight:800;letter-spacing:-1px;line-height:1;font-size:125px;margin-top:7px;color:' + COLOR[heroCls === 'na' ? 'na' : heroCls] + '">' +
    esc(fmtSignedUsd(dayPnl)) + '</div></div>' +
    // stats — first column wider (1.55fr) so 股票 … · 现金 … keeps room before the divider
    '<div style="margin-top:20px"><div style="display:grid;grid-template-columns:1.55fr 1fr 1fr;column-gap:14px">' +
    stat('总资产', fmtUsd(total), '#fff', stocksSub, MUTED, true) +
    stat('本周' + (weekNo != null ? ' W' + weekNo : ''), wk && wk.pct != null ? fmtSignedPct(wk.pct) : '—',
      wk && wk.pct != null ? COLOR[signClass(wk.pct)] : '#6B7280',
      wk && wk.pnl != null ? fmtSignedUsd(wk.pnl) : '—', wk && wk.pnl != null ? COLOR[signClass(wk.pnl)] : '#6B7280') +
    stat('今年收益', yt && yt.pct != null ? fmtSignedPct(yt.pct) : '—',
      yt && yt.pct != null ? COLOR[signClass(yt.pct)] : '#6B7280',
      yt && yt.pnl != null ? fmtSignedUsd(yt.pnl) : '—', yt && yt.pnl != null ? COLOR[signClass(yt.pnl)] : '#6B7280') +
    '</div></div>' +
    // table
    '<div style="margin-top:22px;flex:1;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;' +
    'border:1px solid rgba(240,185,11,.16);background:rgba(255,255,255,.012);min-height:0">' +
    '<div style="display:grid;align-items:center;grid-template-columns:165px 1fr 150px 165px 180px;padding:13px 20px;' +
    'border-bottom:1px solid rgba(240,185,11,.22);background:rgba(240,185,11,.05);color:#8B93A3;font-weight:600;letter-spacing:.5px;font-size:' + m.head + 'px">' +
    '<div>标的</div><div>权重</div><div style="text-align:right">现价</div><div style="text-align:right">当日涨跌</div><div style="text-align:right">较成本</div></div>' +
    '<div style="flex:1;display:flex;flex-direction:column;min-height:0">' + rowsHTML + '</div></div>' +
    // footer
    '<div style="margin-top:22px"><div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(240,185,11,.22);' +
    'font-size:21px;padding-top:17px"><span style="color:' + GOLD + ';font-weight:700">@CryptoTrix1</span>' +
    '<span style="color:#6B7280;font-weight:500">#NFA · Not financial advice</span></div></div>' +
    '</div>'
  );
}
