/**
 * Historical 仓位分布 + per-stock cost basis for the US fund page.
 * Only dates with a complete official close snapshot are selectable.
 * Missing sessions are omitted, never interpolated.
 *
 * Unit cost (买入单价) uses the site's booked convention: broker diluted
 * average cost, cost = round(cost_total / shares, 2). Never derived from
 * the close price. SGOV / IQQ / TBIL never appear as holdings rows.
 */
const INDEX_URL = '/data/snapshots/us-index.json';

export function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function isCompleteUsSnapshot(s) {
  if (!s || !s.date || !Array.isArray(s.holdings) || !s.holdings.length) return false;
  if (s.total_usd == null || s.cash_usd == null) return false;
  if (!Number.isFinite(Number(s.total_usd)) || !Number.isFinite(Number(s.cash_usd))) return false;
  return s.holdings.every((h) => {
    const ticker = String(h && h.ticker ? h.ticker : '').toUpperCase();
    if (!ticker || ticker === 'SGOV' || ticker === 'IQQ' || ticker === 'TBIL') return false;
    if (h.mv != null && Number.isFinite(Number(h.mv))) return true;
    return Number.isFinite(Number(h.price)) && Number.isFinite(Number(h.shares));
  });
}

export function costTotalOf(h) {
  if (!h) return null;
  if (h.cost_total != null && Number.isFinite(Number(h.cost_total))) return Number(h.cost_total);
  if (h.costTotal != null && Number.isFinite(Number(h.costTotal))) return Number(h.costTotal);
  const shares = Number(h.shares);
  const unit = h.cost != null ? Number(h.cost) : null;
  if (Number.isFinite(shares) && Number.isFinite(unit)) return round2(shares * unit);
  return null;
}

/**
 * Average cost per share (买入单价). Prefer a stored `cost` field when present
 * and finite; otherwise derive from booked cost total / shares. Returns null
 * rather than inventing a cost from the close price.
 */
export function unitCostOf(h) {
  if (!h) return null;
  if (h.cost != null && Number.isFinite(Number(h.cost))) return Number(h.cost);
  const shares = Number(h.shares);
  const total = costTotalOf(h);
  if (!Number.isFinite(shares) || shares === 0 || !Number.isFinite(total)) return null;
  return round2(total / shares);
}

export function snapshotToAllocData(s) {
  if (!isCompleteUsSnapshot(s)) return null;
  const items = s.holdings
    .map((h) => {
      const mv = h.mv != null && Number.isFinite(Number(h.mv)) ? Number(h.mv) : Number(h.price) * Number(h.shares);
      return { label: String(h.ticker).toUpperCase(), value: mv };
    })
    .filter((x) => Number.isFinite(x.value) && x.value > 0);
  if (!items.length) return null;
  return {
    date: s.date,
    items,
    cash: Number(s.cash_usd),
    total: Number(s.total_usd),
  };
}

/** Per-stock shares / unit cost / cost total for a complete US close snapshot. */
export function snapshotToHoldingsView(s) {
  if (!isCompleteUsSnapshot(s)) return null;
  const rows = s.holdings.map((h) => {
    const ticker = String(h.ticker).toUpperCase();
    const shares = Number(h.shares);
    const price = h.price != null && Number.isFinite(Number(h.price)) ? Number(h.price) : null;
    const mv =
      h.mv != null && Number.isFinite(Number(h.mv))
        ? Number(h.mv)
        : price != null && Number.isFinite(shares)
          ? round2(price * shares)
          : null;
    const cost_total = costTotalOf(h);
    const cost = unitCostOf(h);
    const display_shares =
      h.display_shares != null && Number.isFinite(Number(h.display_shares)) ? Number(h.display_shares) : null;
    const shares_source = h.shares_source === 'exact' || h.shares_source === 'inferred' ? h.shares_source : null;
    return {
      ticker,
      shares: Number.isFinite(shares) ? shares : null,
      display_shares,
      shares_source,
      cost,
      cost_total,
      price,
      mv,
    };
  });
  return {
    date: s.date,
    cash: Number(s.cash_usd),
    total: Number(s.total_usd),
    rows,
  };
}

export async function loadUsAllocIndex() {
  const res = await fetch(`${INDEX_URL}?d=${new Date().toISOString().slice(0, 10)}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  const dates = [...new Set((j && Array.isArray(j.dates) ? j.dates : []).filter(Boolean))].sort((a, b) =>
    b.localeCompare(a)
  );
  return { as_of: j.as_of || dates[0] || null, dates, note: (j && j.note) || '' };
}

export async function loadUsAllocSnapshot(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const res = await fetch(`/data/snapshots/${date}-us.json`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const j = await res.json();
  if (!j || j.date !== date) return null;
  const alloc = snapshotToAllocData(j);
  if (!alloc) return null;
  const view = snapshotToHoldingsView(j);
  return { ...alloc, holdings: view ? view.rows : [] };
}

/**
 * Bind the date <select> + prev/next on the fund allocation panel.
 * Viewing a past date updates the donut and the holdings breakdown for that
 * close; it never writes official holdings state.
 * @returns {{selectDate:(d:string)=>Promise<void>, isLatest:()=>boolean}|null}
 */
export function bindAllocDateControl(panel, opts) {
  if (!panel) return null;
  const select = panel.querySelector('#alloc-date');
  const prevBtn = panel.querySelector('#alloc-date-prev');
  const nextBtn = panel.querySelector('#alloc-date-next');
  const ctrl = panel.querySelector('[data-alloc-controls]');
  if (!select || !ctrl) return null;

  const dates = (opts.dates || []).slice().sort((a, b) => b.localeCompare(a));
  const latest = opts.latest;
  if (!dates.length || !latest) {
    ctrl.hidden = true;
    return null;
  }
  if (!dates.includes(latest)) dates.unshift(latest);

  select.innerHTML = dates
    .map((d) => {
      const label = d === latest ? '最新 · ' + d : d;
      return '<option value="' + d + '">' + label + '</option>';
    })
    .join('');
  select.value = latest;
  ctrl.hidden = false;

  const idxOf = (d) => dates.indexOf(d);
  const syncButtons = () => {
    const i = idxOf(select.value);
    if (prevBtn) prevBtn.disabled = i < 0 || i >= dates.length - 1; // older = further down the newest-first list
    if (nextBtn) nextBtn.disabled = i <= 0;
    panel.classList.toggle('is-historical', select.value !== latest);
  };

  let inflight = 0;
  const selectDate = async (date) => {
    const target = dates.includes(date) ? date : latest;
    select.value = target;
    syncButtons();
    const token = ++inflight;
    await opts.onSelect(target, target === latest);
    if (token !== inflight) return;
    syncButtons();
  };

  select.addEventListener('change', () => {
    selectDate(select.value);
  });
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const i = idxOf(select.value);
      if (i >= 0 && i < dates.length - 1) selectDate(dates[i + 1]);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const i = idxOf(select.value);
      if (i > 0) selectDate(dates[i - 1]);
    });
  }
  syncButtons();
  return {
    selectDate,
    isLatest: () => select.value === latest,
    latest,
    dates,
  };
}
