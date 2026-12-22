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
