import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isCompleteUsSnapshot, snapshotToAllocData } from '../src/lib/allocation-history.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const snapDir = path.join(root, 'public/data/snapshots');

function load(name) {
  return JSON.parse(fs.readFileSync(path.join(snapDir, name), 'utf8'));
}

test('every US snapshot file used by the picker is complete and has no SGOV/IQQ/TBIL line', () => {
  const files = fs.readdirSync(snapDir).filter((f) => f.endsWith('-us.json'));
  assert.ok(files.length >= 40, 'expected the existing official close snapshots');
  for (const f of files) {
    const s = load(f);
    assert.equal(s.date + '-us.json', f);
    assert.ok(isCompleteUsSnapshot(s), f + ' should be selectable');
    const data = snapshotToAllocData(s);
    assert.ok(data, f);
    assert.equal(data.date, s.date);
    assert.ok(data.items.every((x) => x.label !== 'SGOV' && x.label !== 'IQQ' && x.label !== 'TBIL'));
    assert.ok(data.items.length === s.holdings.length);
    assert.equal(data.cash, s.cash_usd);
  }
});

test('latest official close snapshot still matches Day 156 holdings', () => {
  const s = load('2026-12-31-us.json');
  const data = snapshotToAllocData(s);
  assert.equal(s.total_usd, 149858.79);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  const nvda = s.holdings.find((h) => h.ticker === 'NVDA');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.display_shares, 24.59);
  assert.equal(nvda.shares, 20);
  assert.equal(nvda.shares_source, 'exact');
  assert.ok(data.items.find((x) => x.label === 'QQQ' && x.value === 16291.75));
  const msft = s.holdings.find((h) => h.ticker === 'MSFT');
  assert.equal(msft.shares, 18.188236);
  assert.equal(msft.display_shares, 18);
});

test('Day 155 12/30 snapshot stays frozen after the 12/31 check-in', () => {
  const s = load('2026-12-30-us.json');
  assert.equal(s.total_usd, 150170.35);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16466.59);
  assert.equal(qqq.price, 669.63);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});

test('Day 154 12/29 snapshot stays frozen after the 12/30 check-in', () => {
  const s = load('2026-12-29-us.json');
  assert.equal(s.total_usd, 150524.21);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16591.76);
  assert.equal(qqq.price, 674.72);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});

test('Day 153 12/28 snapshot stays frozen after the 12/29 check-in', () => {
  const s = load('2026-12-28-us.json');
  assert.equal(s.total_usd, 151122.22);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16688.89);
  assert.equal(qqq.price, 678.67);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});

test('Day 152 12/24 snapshot stays frozen after the 12/28 check-in', () => {
  const s = load('2026-12-24-us.json');
  assert.equal(s.total_usd, 152154.9);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16742.25);
  assert.equal(qqq.price, 680.84);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});

test('Day 151 12/23 snapshot stays frozen after the 12/24 check-in', () => {
  const s = load('2026-12-23-us.json');
  assert.equal(s.total_usd, 151741.75);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16654.22);
  assert.equal(qqq.price, 677.26);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});


test('Day 150 12/22 snapshot stays frozen after the 12/23 check-in', () => {
  const s = load('2026-12-22-us.json');
  assert.equal(s.total_usd, 150821.11);
  assert.equal(s.cash_usd, 36339.78);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16455.77);
  assert.equal(qqq.price, 669.19);
  const spcx = s.holdings.find((h) => h.ticker === 'SPCX');
  assert.equal(spcx.shares, 42);
});

test('Day 149 12/21 snapshot stays frozen after the 12/22 check-in', () => {
  const s = load('2026-12-21-us.json');
  assert.equal(s.total_usd, 151228.29);
  assert.equal(s.cash_usd, 36497.72);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16672.17);
  assert.equal(qqq.price, 677.99);
  const msft = s.holdings.find((h) => h.ticker === 'MSFT');
  assert.equal(msft.shares, 18.188236);
});

test('Day 148 12/18 snapshot stays frozen after the 12/21 check-in', () => {
  const s = load('2026-12-18-us.json');
  assert.equal(s.total_usd, 150953.62);
  assert.equal(s.cash_usd, 38337.72);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16669.95);
  assert.equal(qqq.price, 677.9);
  const msft = s.holdings.find((h) => h.ticker === 'MSFT');
  assert.equal(msft.shares, 14.188236);
});

test('Day 147 12/17 snapshot stays frozen after the 12/18 check-in', () => {
  const s = load('2026-12-17-us.json');
  assert.equal(s.total_usd, 147937.49);
  assert.equal(s.cash_usd, 38526.99);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 16411.51);
  assert.equal(qqq.price, 667.39);
});

test('Day 146 12/16 snapshot stays frozen after the 12/17 check-in', () => {
  const s = load('2026-12-16-us.json');
  assert.equal(s.total_usd, 143463.27);
  assert.equal(s.cash_usd, 38526.99);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.mv, 15711.91);
  assert.equal(qqq.price, 638.94);
});

test('Day 145 12/15 snapshot stays frozen after the 12/16 check-in', () => {
  const s = load('2026-12-15-us.json');
  assert.equal(s.total_usd, 138450.23);
  assert.equal(s.cash_usd, 34776.79);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.915086);
  assert.equal(qqq.mv, 14983.52);
  assert.equal(qqq.price, 626.53);
});

test('Day 144 12/14 snapshot stays frozen after the 12/15 check-in', () => {
  const s = load('2026-12-14-us.json');
  assert.equal(s.total_usd, 138481.85);
  assert.equal(s.cash_usd, 34875.49);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 14896.07);
  assert.equal(qqq.price, 631.8);
});

test('Day 143 12/11 snapshot stays frozen after the 12/14 check-in', () => {
  const s = load('2026-12-11-us.json');
  assert.equal(s.total_usd, 138092.79);
  assert.equal(s.cash_usd, 34874.96);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15102.84);
  assert.equal(qqq.price, 640.57);
});

test('Day 142 12/10 snapshot stays frozen after the 12/11 check-in', () => {
  const s = load('2026-12-10-us.json');
  assert.equal(s.total_usd, 136765.64);
  assert.equal(s.cash_usd, 34375.86);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 14914.93);
  assert.equal(qqq.price, 632.6);
});

test('Day 141 12/09 snapshot stays frozen after the 12/10 check-in', () => {
  const s = load('2026-12-09-us.json');
  assert.equal(s.total_usd, 139007.01);
  assert.equal(s.cash_usd, 34375.86);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15412.18);
  assert.equal(qqq.price, 653.69);
});

test('Day 140 12/08 snapshot stays frozen after the 12/09 check-in', () => {
  const s = load('2026-12-08-us.json');
  assert.equal(s.total_usd, 140506.75);
  assert.equal(s.cash_usd, 34375.86);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15318.81);
  assert.equal(qqq.price, 649.73);
});

test('Day 133 11/27 snapshot stays frozen after the 11/30 check-in', () => {
  const s = load('2026-11-27-us.json');
  assert.equal(s.total_usd, 142661.14);
  assert.equal(s.cash_usd, 34685.5);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.509493);
  assert.equal(qqq.mv, 15304.44);
  assert.equal(qqq.price, 650.99);
});

test('Day 134 11/30 snapshot stays frozen after the 12/01 check-in', () => {
  const s = load('2026-11-30-us.json');
  assert.equal(s.total_usd, 145000.65);
  assert.equal(s.cash_usd, 34685.5);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.509493);
  assert.equal(qqq.mv, 15472.77);
  assert.equal(qqq.price, 658.15);
});

test('Day 135 12/01 snapshot revised for 12/01 IQQ buy and DRAM roll', () => {
  const s = load('2026-12-01-us.json');
  assert.equal(s.total_usd, 147213.82);
  assert.equal(s.cash_usd, 34732.74);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15796.96);
  assert.equal(qqq.price, 670.01);
});

test('Day 136 12/02 snapshot revised for positions booked from 12/01', () => {
  const s = load('2026-12-02-us.json');
  assert.equal(s.total_usd, 146833.74);
  assert.equal(s.cash_usd, 34732.74);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15708.54);
  assert.equal(qqq.price, 666.26);
});

test('Day 137 12/03 snapshot revised for positions booked from 12/01', () => {
  const s = load('2026-12-03-us.json');
  assert.equal(s.total_usd, 146861.47);
  assert.equal(s.cash_usd, 34732.74);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15847.65);
  assert.equal(qqq.price, 672.16);
});

test('Day 138 12/04 snapshot revised for 12/01 bookings and 12/04 SGOV dividend', () => {
  const s = load('2026-12-04-us.json');
  assert.equal(s.total_usd, 143672.12);
  assert.equal(s.cash_usd, 34832.91);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15429.15);
  assert.equal(qqq.price, 654.41);
});


test('Day 139 12/07 snapshot revised for 12/07 trades including TBIL sale proceeds', () => {
  const s = load('2026-12-07-us.json');
  assert.equal(s.total_usd, 140066.83);
  assert.equal(s.cash_usd, 34375.86);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  assert.equal(qqq.shares, 23.577193);
  assert.equal(qqq.mv, 15187.48);
  assert.equal(qqq.price, 644.16);
});

test('us-index.json lists only complete snapshot dates, newest first, and omits known gaps', () => {
  const index = load('us-index.json');
  const files = fs
    .readdirSync(snapDir)
    .filter((f) => f.endsWith('-us.json'))
    .map((f) => f.replace(/-us\.json$/, ''))
    .sort((a, b) => b.localeCompare(a));
  assert.deepEqual(index.dates, files);
  assert.equal(index.as_of, '2026-12-31');
  assert.equal(index.count, files.length);
  for (const gap of ['2026-10-05', '2026-10-08', '2026-10-12', '2026-10-15', '2026-11-26']) {
    assert.ok(!index.dates.includes(gap), 'must not invent ' + gap);
  }
});

test('incomplete or cash-equivalent stock rows are rejected rather than shown', () => {
  const base = load('2026-11-27-us.json');
  assert.equal(isCompleteUsSnapshot({ ...base, cash_usd: null }), false);
  assert.equal(isCompleteUsSnapshot({ ...base, holdings: [] }), false);
  assert.equal(
    isCompleteUsSnapshot({
      ...base,
      holdings: [...base.holdings, { ticker: 'SGOV', shares: 257, price: 100.71, mv: 25882.47 }],
    }),
    false
  );
  assert.equal(
    isCompleteUsSnapshot({
      ...base,
      holdings: [...base.holdings, { ticker: 'IQQ', shares: 30, price: 21.6, mv: 648 }],
    }),
    false
  );
  assert.equal(snapshotToAllocData({ date: '2026-11-26', cash_usd: 1, total_usd: 1, holdings: [] }), null);
});

import { unitCostOf, costTotalOf, snapshotToHoldingsView, round2 } from '../src/lib/allocation-history.js';

const holdings = JSON.parse(fs.readFileSync(path.join(root, 'public/data/holdings.json'), 'utf8'));

test('every complete snapshot has reconstructable shares, unit cost, and cost total', () => {
  const files = fs.readdirSync(snapDir).filter((f) => f.endsWith('-us.json'));
  for (const f of files) {
    const s = load(f);
    const view = snapshotToHoldingsView(s);
    assert.ok(view, f);
    assert.equal(view.date, s.date);
    assert.equal(view.rows.length, s.holdings.length);
    for (const row of view.rows) {
      assert.ok(row.ticker && row.ticker !== 'SGOV' && row.ticker !== 'IQQ' && row.ticker !== 'TBIL', f + ' ' + row.ticker);
      assert.ok(row.shares != null && Number.isFinite(row.shares), f + ' ' + row.ticker + ' shares');
      assert.ok(row.cost_total != null && Number.isFinite(row.cost_total), f + ' ' + row.ticker + ' cost_total');
      assert.ok(row.cost != null && Number.isFinite(row.cost), f + ' ' + row.ticker + ' unit cost');
      assert.equal(row.cost, round2(row.cost_total / row.shares));
    }
  }
});

test('latest 12/31 unit costs and shares still match the official Day 156 ledger', () => {
  const s = load('2026-12-31-us.json');
  const view = snapshotToHoldingsView(s);
  assert.equal(s.total_usd, 149858.79);
  assert.equal(s.cash_usd, 36339.78);
  assert.equal(holdings.as_of, '2026-12-31');
  assert.equal(holdings.day, 156);
  assert.equal(holdings.total_assets_usd, 149858.79);
  assert.equal(holdings.cash_usd, 36339.78);
  const official = Object.fromEntries(holdings.holdings.map((h) => [h.ticker, h]));
  assert.equal(view.rows.length, holdings.holdings.length);
  for (const row of view.rows) {
    const o = official[row.ticker];
    assert.ok(o, row.ticker);
    assert.equal(row.shares, o.shares);
    assert.equal(row.cost_total, o.costTotal);
    assert.equal(row.cost, o.cost);
    assert.equal(row.mv, o.mv);
  }
  const qqq = view.rows.find((r) => r.ticker === 'QQQ');
  const nvda = view.rows.find((r) => r.ticker === 'NVDA');
  assert.equal(qqq.shares, 24.59058);
  assert.equal(qqq.display_shares, 24.59);
  assert.equal(qqq.cost, 651.79);
  assert.equal(qqq.cost_total, 16027.94);
  assert.equal(nvda.shares, 20);
  assert.equal(nvda.cost, 151.55);
  assert.equal(nvda.cost_total, 3031.05);
  assert.ok(!view.rows.some((r) => r.ticker === 'SGOV' || r.ticker === 'IQQ'));
  const msft = view.rows.find((r) => r.ticker === 'MSFT');
  assert.equal(msft.shares, 18.188236);
  assert.equal(msft.display_shares, 18);
  assert.equal(msft.cost_total, 7331.05);
  assert.equal(msft.cost, 403.07);
});

test('11/20 and 11/23 mid-range trade dates keep booked QQQ-equivalent and NVDA cost basis', () => {
  const d20 = snapshotToHoldingsView(load('2026-11-20-us.json'));
  const d23 = snapshotToHoldingsView(load('2026-11-23-us.json'));
  const q20 = d20.rows.find((r) => r.ticker === 'QQQ');
  const q23 = d23.rows.find((r) => r.ticker === 'QQQ');
  const n20 = d20.rows.find((r) => r.ticker === 'NVDA');
  const n23 = d23.rows.find((r) => r.ticker === 'NVDA');
  // 11/20: IQQ buy booked as QQQ-equivalent; NVDA trim to 5 shares at existing 126.21 basis
  assert.equal(q20.shares, 23.84715);
  assert.equal(q20.display_shares, 23.85);
  assert.equal(q20.shares_source, 'inferred');
  assert.equal(q20.cost_total, 15631.82);
  assert.equal(q20.cost, 655.5);
  assert.equal(n20.shares, 5);
  assert.equal(n20.cost, 126.21);
  assert.equal(n20.cost_total, 631.05);
  // 11/23: sell 110 IQQ → −3.722256 QQQ-eq at average cost; buy 15 NVDA @ 160
  assert.equal(q23.shares, 20.124894);
  assert.equal(q23.cost_total, 13191.88);
  assert.equal(q23.cost, 655.5);
  assert.equal(n23.shares, 20);
  assert.equal(n23.cost, 151.55);
  assert.equal(n23.cost_total, 3031.05);
  assert.ok(!d20.rows.some((r) => r.ticker === 'IQQ' || r.ticker === 'SGOV'));
  assert.ok(!d23.rows.some((r) => r.ticker === 'IQQ' || r.ticker === 'SGOV'));
});

test('early 2026-09-18 snapshot uses stored shares and cost_total, not close-derived cost', () => {
  const s = load('2026-09-18-us.json');
  const view = snapshotToHoldingsView(s);
  const tsla = view.rows.find((r) => r.ticker === 'TSLA');
  const qqq = view.rows.find((r) => r.ticker === 'QQQ');
  const nvda = view.rows.find((r) => r.ticker === 'NVDA');
  const amd = view.rows.find((r) => r.ticker === 'AMD');
  assert.equal(tsla.shares, 101);
  assert.equal(tsla.cost_total, 21911.95);
  assert.equal(tsla.cost, 216.95);
  assert.notEqual(tsla.cost, tsla.price);
  assert.equal(qqq.shares, 15.14);
  assert.equal(qqq.cost_total, 9090.66);
  assert.equal(qqq.cost, 600.44);
  assert.equal(nvda.shares, 36);
  assert.equal(nvda.cost, 109.23);
  assert.equal(nvda.cost_total, 3932.28);
  assert.equal(amd.shares, 10);
  assert.equal(amd.cost, 74.59);
  assert.equal(s.cash_usd, 34188.41);
  assert.equal(s.total_usd, 143528);
});

test('unit cost is never invented from the close price when cost basis is missing', () => {
  const cost = unitCostOf({ ticker: 'QQQ', shares: 10, price: 650, mv: 6500 });
  assert.equal(cost, null);
  assert.equal(costTotalOf({ ticker: 'QQQ', shares: 10, price: 650, mv: 6500 }), null);
  assert.equal(unitCostOf({ ticker: 'QQQ', shares: 10, cost_total: 6526.2 }), 652.62);
});
