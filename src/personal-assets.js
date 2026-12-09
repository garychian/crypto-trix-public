/**
 * 总资产构成 — homepage donut of the owner's personal total assets by category.
 * Data: /data/personal-assets.json (edit the numbers there). Values are shown as given,
 * two decimals, with no currency symbol — the unit is not specified.
 * Reuses the site's allocation donut (src/allocation-chart.js); every category is its own
 * slice (no 其他) and slices follow the JSON order, starting at 12 o'clock clockwise.
 */
import { renderAllocation } from './allocation-chart.js';

const plain2 = (v) =>
  Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function renderPersonalAssets() {
  const el = document.getElementById('personal-assets');
  if (!el) return;
  let data = null;
  try {
    const res = await fetch('/data/personal-assets.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch {
    el.hidden = true;
    return;
  }
  const items = (Array.isArray(data && data.items) ? data.items : [])
    .map((x) => ({ label: String((x && x.label) || ''), value: Number(x && x.value) }))
    .filter((x) => x.label && Number.isFinite(x.value) && x.value > 0);
  if (!items.length) {
    el.hidden = true;
    return;
  }
  renderAllocation(
    el,
    { items, cash: null },
    {
      title: (data && data.title) || '总资产构成',
      meta: () => (data && data.subtitle) || '个人总资产 · 按类别',
      centerLabel: (data && data.center_label) || '合计',
      centerSub: '',
      fmtLegend: plain2,
      fmtCenter: plain2,
      fmtHover: plain2,
      maxNamed: Infinity, // every category its own slice, never 其他
      preserveOrder: true,
    }
  );
}
