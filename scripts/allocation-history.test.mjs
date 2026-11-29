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

test('latest official close snapshot still matches Day 133 holdings', () => {
  const s = load('2026-11-27-us.json');
  const data = snapshotToAllocData(s);
  assert.equal(s.total_usd, 142661.14);
  assert.equal(s.cash_usd, 34685.5);
  const qqq = s.holdings.find((h) => h.ticker === 'QQQ');
  const nvda = s.holdings.find((h) => h.ticker === 'NVDA');
  assert.equal(qqq.shares, 23.509493);
  assert.equal(qqq.display_shares, 23.51);
  assert.equal(nvda.shares, 20);
  assert.equal(nvda.shares_source, 'exact');
  assert.ok(data.items.find((x) => x.label === 'QQQ' && x.value === 15304.44));
});

test('us-index.json lists only complete snapshot dates, newest first, and omits known gaps', () => {
  const index = load('us-index.json');
  const files = fs
    .readdirSync(snapDir)
    .filter((f) => f.endsWith('-us.json'))
    .map((f) => f.replace(/-us\.json$/, ''))
    .sort((a, b) => b.localeCompare(a));
  assert.deepEqual(index.dates, files);
  assert.equal(index.as_of, '2026-11-27');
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
