import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEquitySeries } from '../src/equity-chart.js';
import { layoutNavLabels, findLabelCollisions } from '../src/lib/nav-labels.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkins = JSON.parse(fs.readFileSync(path.join(root, 'public/data/fund-checkins.json'), 'utf8'));
const capital = JSON.parse(fs.readFileSync(path.join(root, 'public/data/capital.json'), 'utf8'));

// Mirrors of the chart's own helpers (kept private in equity-chart.js).
const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
function filterRange(points, key) {
  const last = pd(points.at(-1).date);
  if (key === 'week' || key === 'month') {
    let from;
    if (key === 'week') { const mon = new Date(last); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7)); from = iso(mon); }
    else from = iso(new Date(last.getFullYear(), last.getMonth(), 1));
    const f = points.filter((p) => p.date >= from);
    return f.length ? f : points.slice(-1);
  }
  const days = { quarter: 92, year: 365, all: Infinity }[key];
  if (!Number.isFinite(days)) return points;
  const c = new Date(last); c.setDate(c.getDate() - (days - 1));
  const f = points.filter((p) => pd(p.date) >= c);
  return f.length >= 2 ? f : points.slice(-Math.min(points.length, 5));
}
function nice(raw) { const p = 10 ** Math.floor(Math.log10(raw || 1)); const r = raw / p; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p; }
function yScale(v) {
  const lo = Math.min(...v), hi = Math.max(...v);
  const range = hi - lo || Math.max(Math.abs(hi) * 0.02, 1);
  const step = nice((range * 1.35) / 3);
  return { min: Math.floor((lo - range * 0.1) / step) * step, max: Math.ceil((hi + range * 0.2) / step) * step };
}
const fmtFull = (v) => '$' + Math.round(v).toLocaleString('en-US');
const padFor = (W) => ({ t: 16, r: W < 420 ? 14 : 20, b: 30, l: W < 420 ? 40 : 50 });

function layoutFor(points, W, H, range) {
  const slice = filterRange(points, range);
  const n = slice.length;
  const ls = slice.map((p, i) => {
    const r = { equity: p.equity };
    if (p.deposit) r.dep = { amount: p.deposit, text: '入金 +$' + Math.round(Math.abs(p.deposit)).toLocaleString('en-US') };
    if (i === n - 1) r.endText = fmtFull(p.equity);
    return r;
  });
  return { slice, L: layoutNavLabels({ W, H, pad: padFor(W), scale: yScale(slice.map((p) => p.equity)), slice: ls }) };
}

const RANGES = ['week', 'month', 'quarter', 'year', 'all'];

test('NAV labels: current deposits never overlap on mobile, desktop or export widths', () => {
  const pts = buildEquitySeries(checkins, 150821.11, capital.deposits);
  for (let W = 280; W <= 1400; W += 5) {
    for (const H of [200, 240, 280]) {
      for (const range of RANGES) {
        const { slice, L } = layoutFor(pts, W, H, range);
        const tag = `${W}x${H} ${range}`;
        assert.deepEqual(findLabelCollisions(L, 2, 1), [], tag);
        for (const b of [...L.deposits.map((d) => d.box), L.end.box]) {
          assert.ok(b.x0 >= 0 && b.x1 <= W && b.y0 >= 0 && b.y1 <= H, `in bounds ${tag}`);
        }
        if (L.deposits.length) {
          const curveTop = Math.min(...slice.map((p) => L.py(p.equity)));
          const labBot = Math.max(...L.deposits.map((d) => d.box.y1));
          assert.ok(labBot <= curveTop - 2, `labels above curve ${tag}`);
        }
      }
    }
  }
});

test('NAV labels: phone-width 一年 view staggers the four deposits into separate rows', () => {
  const pts = buildEquitySeries(checkins, 150821.11, capital.deposits);
  const { L } = layoutFor(pts, 340, 200, 'year');
  assert.equal(L.deposits.length, 4);
  assert.equal(L.laneCount, 4);
  assert.ok(L.padTop > 16, 'extra top headroom for stacked rows');
  assert.equal(new Set(L.deposits.map((d) => d.baseline)).size, 4);
  const newest = L.deposits.reduce((a, b) => (b.i > a.i ? b : a));
  assert.equal(newest.lane, 0);
  for (const d of L.deposits) assert.ok(d.lineTop > d.baseline && d.lineTop < d.y);
});

test('NAV labels: future deposits close to the end date still separate from the end value', () => {
  const deps = [
    ...capital.deposits,
    { date: '2026-12-15', amount_usd: 900 },
    { date: '2026-12-17', amount_usd: 1500 },
    { date: '2026-12-18', amount_usd: 3000 },
  ];
  const pts = buildEquitySeries(checkins, 150821.11, deps);
  for (const W of [300, 335, 375, 390, 430, 600, 800, 1200]) {
    for (const range of RANGES) {
      const { L } = layoutFor(pts, W, 200, range);
      assert.deepEqual(findLabelCollisions(L, 2, 1), [], `${W} ${range}`);
      assert.ok(L.end.box.x1 <= W && L.end.box.x0 >= 0, 'end label inside svg');
    }
  }
});

test('NAV labels: a single deposit keeps the original top padding', () => {
  const pts = buildEquitySeries(checkins, 150821.11, capital.deposits);
  // Pin the W52 window (posting dates through 2026-12-25). Later weeks, including W53, have no deposit.
  const w52 = pts.filter((p) => p.date <= '2026-12-25');
  const { L } = layoutFor(w52, 340, 200, 'week'); // W52 week view holds only the 12/22 deposit
  assert.equal(L.deposits.length, 1);
  assert.equal(L.padTop, 16);
});
