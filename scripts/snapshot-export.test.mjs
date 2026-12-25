import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  X_POST_EXPORT,
  exportPixelSize,
  fitContentInFrame,
  xPostContentBox,
} from '../src/lib/snapshot.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HIDDEN_HOLDINGS_COLS = ['股数', '买入单价', '买入价值'];

test('every snap export uses the chosen X 16:9 pixel size (2× 1600×900)', () => {
  const s = exportPixelSize();
  assert.equal(s.aspect, '16:9');
  assert.equal(s.cssWidth, 1600);
  assert.equal(s.cssHeight, 900);
  assert.equal(s.pixelRatio, 2);
  assert.equal(s.width, 3200);
  assert.equal(s.height, 1800);
  assert.equal(s.width / s.height, 16 / 9);
  assert.equal(s.cssWidth / s.cssHeight, 16 / 9);
  assert.equal(s.width, s.cssWidth * s.pixelRatio);
  assert.equal(s.height, s.cssHeight * s.pixelRatio);
  assert.equal(X_POST_EXPORT.width, 3200);
  assert.equal(X_POST_EXPORT.height, 1800);
});

test('content box sits between the header and footer inside the 16:9 artboard', () => {
  const box = xPostContentBox();
  const x = X_POST_EXPORT;
  assert.equal(box.x, x.padX);
  assert.equal(box.y, x.headerH);
  assert.equal(box.width, x.cssWidth - x.padX * 2);
  assert.equal(box.height, x.cssHeight - x.headerH - x.footerGap - x.footerH);
  assert.ok(box.width > 1400, 'content width should leave room for the holdings table');
  assert.ok(box.height > 700, 'content height should fit a compact 14-row book');
  assert.ok(box.y + box.height + x.footerGap + x.footerH === x.cssHeight);
});

test('tall cards (old holdings ~1.43:1) are scaled to fit and never cropped', () => {
  const box = xPostContentBox();
  // Previous production holdings export was 2700×1890 at PR 2 → ~1350×945 CSS
  const fit = fitContentInFrame(1350, 945, box);
  assert.ok(fit.scale <= 1);
  assert.ok(fit.width <= box.width + 1e-9);
  assert.ok(fit.height <= box.height + 1e-9);
  assert.ok(Math.abs(fit.width / 1350 - fit.scale) < 1e-12);
  assert.ok(Math.abs(fit.height / 945 - fit.scale) < 1e-12);
  // entire source is visible (contain), not a center crop
  assert.ok(fit.x >= box.x - 1e-9);
  assert.ok(fit.y >= box.y - 1e-9);
  assert.ok(fit.x + fit.width <= box.x + box.width + 1e-9);
  assert.ok(fit.y + fit.height <= box.y + box.height + 1e-9);
});

test('a compact holdings card that already fits is not upscaled or cropped', () => {
  const box = xPostContentBox();
  const fit = fitContentInFrame(box.width, 520, box);
  assert.equal(fit.scale, 1);
  assert.equal(fit.width, box.width);
  assert.equal(fit.height, 520);
  assert.equal(fit.x, box.x);
  assert.ok(Math.abs(fit.y - (box.y + (box.height - 520) / 2)) < 0.51);
});

test('short narrow cards stay at native size and are centred in the frame', () => {
  const box = xPostContentBox();
  const fit = fitContentInFrame(800, 240, box);
  assert.equal(fit.scale, 1);
  assert.equal(fit.width, 800);
  assert.equal(fit.height, 240);
  assert.ok(Math.abs(fit.x - (box.x + (box.width - 800) / 2)) < 0.51);
  assert.ok(Math.abs(fit.y - (box.y + (box.height - 240) / 2)) < 0.51);
});

test('page holdings tables and the X export omit 股数, 买入单价, and 买入价值', () => {
  const html = fs.readFileSync(path.join(root, 'fund.html'), 'utf8');
  const start = html.indexOf('id="holdings-scroll"');
  const end = html.indexOf('</thead>', start);
  assert.ok(start >= 0 && end > start, 'holdings thead should exist');
  const thead = html.slice(start, end);
  for (const col of HIDDEN_HOLDINGS_COLS) {
    assert.equal(thead.includes('>' + col + '<'), false, 'fund.html thead should not show ' + col);
  }

  const js = fs.readFileSync(path.join(root, 'src/fund.js'), 'utf8');
  const live = js.slice(js.indexOf('const LIVE_HOLDINGS_THEAD'), js.indexOf('const HIST_HOLDINGS_THEAD'));
  const hist = js.slice(js.indexOf('const HIST_HOLDINGS_THEAD'), js.indexOf('function holdingsPanelEls'));
  assert.ok(live.includes('LIVE_HOLDINGS_THEAD') && hist.includes('HIST_HOLDINGS_THEAD'));
  for (const col of HIDDEN_HOLDINGS_COLS) {
    assert.equal(live.includes('>' + col + '<'), false, 'live thead should not show ' + col);
    assert.equal(hist.includes('>' + col + '<'), false, 'historical thead should not show ' + col);
  }
  assert.equal(js.includes('shareCells'), false, 'share/cost cells must not be rendered');
  assert.equal(js.includes('成本 $'), false, '较成本 tooltip must not reveal unit cost');

  const css = fs.readFileSync(path.join(root, 'src/styles/fund.css'), 'utf8');
  const exportCss = css.slice(css.indexOf('.snap-export-holdings {'));
  assert.ok(exportCss.includes('.snap-export-holdings'));
  // Export must not list the hidden columns as kept, and must not leave them visible
  assert.equal(exportCss.includes('Kept: 标的, 股数'), false);
  for (const col of HIDDEN_HOLDINGS_COLS) {
    assert.equal(
      exportCss.includes('keep 标的, ' + col) || exportCss.includes(', ' + col + ','),
      false,
      'export CSS should not keep ' + col
    );
  }
  assert.match(exportCss, /keep 标的, 现价, 涨跌/);
});

import { holdingsExportMetrics } from '../src/lib/snapshot.js';

test('holdings export type is large at 14 rows and eases down for 15–18 rows', () => {
  const m14 = holdingsExportMetrics(14);
  assert.ok(m14.ticker >= 22 && m14.ticker <= 24, 'ticker ~22–24px at 14 rows, got ' + m14.ticker);
  assert.ok(m14.num >= 20 && m14.num <= 22, 'numbers ~20–22px at 14 rows, got ' + m14.num);
  assert.ok(m14.weight >= 16 && m14.weight <= 18, 'weight ~16–18px at 14 rows, got ' + m14.weight);
  assert.ok(m14.head >= 14, 'column headers enlarged, got ' + m14.head);
  assert.equal(m14.fillHeight, xPostContentBox().height);
  let prev = m14;
  for (const n of [15, 16, 17, 18]) {
    const m = holdingsExportMetrics(n);
    assert.ok(m.ticker <= prev.ticker && m.num <= prev.num, 'type should not grow with more rows');
    assert.ok(m.ticker >= 16 && m.num >= 15, 'type stays legible at ' + n + ' rows');
    prev = m;
  }
  // degenerate input falls back to a sane size
  assert.equal(holdingsExportMetrics(0).ticker, holdingsExportMetrics(1).ticker);
});

test('holdings export decoration stays export-only and keeps the privacy rules', () => {
  const js = fs.readFileSync(path.join(root, 'src/lib/snapshot.js'), 'utf8');
  assert.match(js, /prepareHoldingsExport\(built\.clone\)/);
  assert.match(js, /hx-bar/, 'weight bar added to the export clone');
  const css = fs.readFileSync(path.join(root, 'src/styles/fund.css'), 'utf8');
  // large-type rules only target the export clone
  for (const line of css.split('\n')) {
    if (/--hx-|\.hx-bar|hx-pill/.test(line) && line.includes('{')) {
      assert.ok(line.includes('.snap-export-holdings'), 'export-only selector: ' + line.trim());
    }
  }
});

// ── 4:5 portrait holdings export (X check-in card) ──
import {
  X_PORTRAIT_EXPORT,
  buildPortraitHTML,
  portraitRowMetrics,
  fmtSignedUsd,
  fmtSignedPct,
  signClass,
  heroLabel,
  isoWeek,
} from '../src/lib/holdings-portrait.js';

const portraitSample = (n = 14, over = {}) => {
  const base = ['TSLA', 'QQQ', 'GOOGL', 'VOO', 'MSFT', 'SPCX', 'AMZN', 'META', 'AMD', 'BRK.B', 'PLTR', 'NVDA', 'AAPL', 'EUV'];
  const rows = [];
  for (let i = 0; i < n; i++) {
    rows.push({
      ticker: base[i] || 'T' + i,
      weight: Math.max(0.5, 25 - i * 1.7),
      price: 100 + i,
      cp: i % 3 === 0 ? -0.46 : 0.27,
      costRet: base[i] === 'AMD' || base[i] === 'PLTR' ? null : 12.3,
      shares: 97,
      cost: 211.25,
    });
  }
  return {
    day: 149,
    closeDate: '2026-12-21',
    postDate: '2026-12-22',
    dayPnl: 274.67,
    totalAssets: 151228.29,
    stocksMV: 114730.57,
    cash: 36497.72,
    week: { pct: 0.18, pnl: 275 },
    ytd: { pct: 9.81, pnl: 13505 },
    rows,
    ...over,
  };
};

test('portrait holdings export is 4:5, 1080×1350 @2× = 2160×2700', () => {
  const x = X_PORTRAIT_EXPORT;
  assert.equal(x.aspect, '4:5');
  assert.equal(x.cssWidth, 1080);
  assert.equal(x.cssHeight, 1350);
  assert.equal(x.pixelRatio, 2);
  assert.equal(x.width, 2160);
  assert.equal(x.height, 2700);
  assert.equal(x.width / x.height, 4 / 5);
  assert.ok(x.width / x.height >= 3 / 4, 'within X uncropped single-image range (>= 3:4)');
  const html = buildPortraitHTML(portraitSample());
  assert.match(html, /width:1080px;height:1350px/);
});

test('only the holdings card opts into the 4:5 portrait format', () => {
  const js = fs.readFileSync(path.join(root, 'src/fund.js'), 'utf8');
  assert.equal((js.match(/format: 'portrait-4x5'/g) || []).length, 1);
  const holdingsBlock = js.slice(js.indexOf("'holdings',"), js.indexOf("'#dividend-card'"));
  assert.match(holdingsBlock, /format: 'portrait-4x5'/);
  const snap = fs.readFileSync(path.join(root, 'src/lib/snapshot.js'), 'utf8');
  assert.match(snap, /opts\.format === 'portrait-4x5'/);
  // other cards still framed on the 16:9 canvas
  assert.equal(exportPixelSize().width, 3200);
  assert.equal(exportPixelSize().height, 1800);
});

test('portrait card renders the mock-up hierarchy from live data', () => {
  const html = buildPortraitHTML(portraitSample());
  for (const s of [
    '财富自由基金',
    '· Day 149',
    '持仓 Holdings · 14 只',
    '美股收盘',
    '2026-12-21',
    '发布 2026-12-22',
    '当日盈利 · 12/21 收盘',
    '+$275',
    '总资产',
    '$151,228',
    '股票 $114,730.57 · 现金 $36,497.72',
    '本周 W52',
    '+0.18%',
    '今年收益',
    '+9.81%',
    '+$13,505',
    '>标的<',
    '>权重<',
    '>现价<',
    '>当日涨跌<',
    '>较成本<',
    '@CryptoTrix1',
    '#NFA · Not financial advice',
    'grid-template-columns:1.55fr 1fr 1fr',
  ]) {
    assert.ok(html.includes(s), 'portrait card should contain ' + s);
  }
  // rows sorted by weight descending
  const order = [...html.matchAll(/font-weight:800;letter-spacing:\.25px;font-size:[\d.]+px">([A-Z.]+)</g)].map((m) => m[1]);
  assert.equal(order[0], 'TSLA');
  assert.equal(order.length, 14);
});

test('portrait row metrics: 14 rows = mock-up type, 15–18 rows ease down and stay legible', () => {
  const m14 = portraitRowMetrics(14);
  assert.equal(m14.ticker, 34);
  assert.equal(m14.price, 28);
  assert.equal(m14.pill, 27);
  assert.equal(portraitRowMetrics(10).ticker, 34, 'fewer rows keep the 14-row type');
  let prev = m14;
  for (const n of [15, 16, 17, 18]) {
    const m = portraitRowMetrics(n);
    assert.ok(m.ticker < prev.ticker, 'ticker eases down at ' + n);
    assert.ok(m.ticker >= 24 && m.pill >= 19, 'still legible at ' + n);
    prev = m;
  }
  for (const n of [10, 14, 15, 18, 22]) {
    const html = buildPortraitHTML(portraitSample(n));
    assert.ok(html.includes('data-rows="' + n + '"'));
    assert.ok(html.includes('持仓 Holdings · ' + n + ' 只'));
    assert.match(html, /height:1350px/);
  }
});

test('portrait card never shows shares, unit cost, cost dollars or IQQ', () => {
  const d = portraitSample();
  d.rows.push({ ticker: 'IQQ', weight: 0.4, price: 20, cp: 0.1, costRet: 1, shares: 5 });
  const html = buildPortraitHTML(d);
  for (const bad of ['股数', '买入单价', '买入价值', 'IQQ', '成本 $', '211.25']) {
    assert.equal(html.includes(bad), false, 'portrait card must not contain ' + bad);
  }
  assert.ok(html.includes('较成本'));
  const fund = fs.readFileSync(path.join(root, 'src/fund.js'), 'utf8');
  const prov = fund.slice(fund.indexOf('registerPortraitData(() => {'), fund.indexOf("'#stat-cards'"));
  assert.ok(prov.includes('registerPortraitData'));
  for (const bad of ['shares', 'cost:', 'costTotal', 'costPer']) {
    assert.equal(prov.includes(bad), false, 'portrait data provider must not pass ' + bad);
  }
});

test('portrait sign formatting and hero label', () => {
  assert.equal(fmtSignedUsd(274.67), '+$275');
  assert.equal(fmtSignedUsd(-1234.4), '-$1,234');
  assert.equal(fmtSignedUsd(0), '+$0');
  assert.equal(fmtSignedUsd(null), '—');
  assert.equal(fmtSignedPct(0.18), '+0.18%');
  assert.equal(fmtSignedPct(-6.67), '-6.67%');
  assert.equal(signClass(0), 'up');
  assert.equal(signClass(-0.01), 'dn');
  assert.equal(signClass(null), 'na');
  assert.equal(heroLabel(275, '2026-12-21'), '当日盈利 · 12/21 收盘');
  assert.equal(heroLabel(-275, '2026-12-21'), '当日亏损 · 12/21 收盘');
  assert.equal(heroLabel(0.2, '2026-12-21'), '当日盈亏 · 12/21 收盘');
  assert.equal(isoWeek('2026-12-21'), 52);
  assert.equal(isoWeek('2027-01-04'), 1);
  const loss = buildPortraitHTML(portraitSample(14, { dayPnl: -812.3, week: { pct: -1.2, pnl: -1800 } }));
  assert.ok(loss.includes('当日亏损 · 12/21 收盘'));
  assert.ok(loss.includes('-$812'));
  assert.ok(loss.includes('-1.20%'));
  assert.ok(loss.includes('#F6465D'));
});

// ── portrait hero 当日盈利: settled check-in precedence ──
import { resolvePortraitDayPnl } from '../src/lib/holdings-portrait.js';

const day149 = {
  asOf: '2026-12-21',
  checkins: { series: [{ close_date: '2026-12-18', pnl: 3016, day: 148 }, { close_date: '2026-12-21', pnl: 275, day: 149 }] },
  dailyPnl: { close_date: '2026-12-21', pnl_usd: 274.67 },
  quotePnl: 304.1, // raw Σ shares×(close − prevClose), inflated by the 12/21 MSFT 4-share buy
};

test('portrait hero uses the official settled check-in P&L when the market is closed', () => {
  assert.equal(resolvePortraitDayPnl({ ...day149, marketOpen: false, liveQuotes: true }), 275);
  const html = buildPortraitHTML(portraitSample(14, { dayPnl: resolvePortraitDayPnl({ ...day149, marketOpen: false }) }));
  assert.ok(html.includes('当日盈利 · 12/21 收盘'));
  assert.ok(html.includes('+$275'));
  assert.equal(html.includes('+$304'), false);
  // weekend / holiday: still settled
  assert.equal(resolvePortraitDayPnl({ ...day149, marketOpen: false, liveQuotes: false }), 275);
});

test('portrait hero falls back to holdings daily_pnl, then the quote sum, when closed without a check-in', () => {
  assert.equal(resolvePortraitDayPnl({ ...day149, checkins: { series: [{ close_date: '2026-12-18', pnl: 3016 }] }, marketOpen: false }), 274.67);
  assert.equal(resolvePortraitDayPnl({ ...day149, checkins: null, marketOpen: false }), 274.67);
  // stale daily_pnl (other close date) is not reused
  assert.equal(resolvePortraitDayPnl({ ...day149, checkins: null, dailyPnl: { close_date: '2026-12-18', pnl_usd: 3016 }, marketOpen: false }), 304.1);
  assert.equal(resolvePortraitDayPnl({ ...day149, checkins: null, dailyPnl: null, marketOpen: false }), 304.1);
});

test('portrait hero keeps the live intraday quote sum while the regular session is open', () => {
  assert.equal(resolvePortraitDayPnl({ ...day149, marketOpen: true, liveQuotes: true }), 304.1);
  // open clock but quotes fell back to the snapshot → still the settled close
  assert.equal(resolvePortraitDayPnl({ ...day149, marketOpen: true, liveQuotes: false }), 275);
});

test('portrait data provider resolves the hero through resolvePortraitDayPnl', () => {
  const fund = fs.readFileSync(path.join(root, 'src/fund.js'), 'utf8');
  const prov = fund.slice(fund.indexOf('registerPortraitData(() => {'), fund.indexOf("'#stat-cards'"));
  assert.match(prov, /resolvePortraitDayPnl\(\{/);
  assert.match(prov, /marketOpen: marketStatus\(\)\.open/);
  assert.match(fund, /quotePnl: dailyPnL/);
});
