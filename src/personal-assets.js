/**
 * 总资产构成 — homepage donut of the owner's personal total assets by category, percentages only.
 * Data: /data/personal-assets.json — each item carries a "pct" weight (share of the total, in %).
 * No absolute amounts are stored or displayed: the legend shows category + %, the idle center is
 * empty, and hovering / tapping a slice shows only its name and %.
 * Reuses the site's allocation donut (src/allocation-chart.js); every category is its own
 * slice (no 其他) and slices follow the JSON order, starting at 12 o'clock clockwise.
 */
import { renderAllocation } from './allocation-chart.js';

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
    .map((x) => ({ label: String((x && x.label) || ''), value: Number(x && x.pct) }))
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
      meta: () => (data && data.subtitle) || '个人总资产 · 按类别占比',
      centerLabel: '',
      centerSub: '',
      hideAmounts: true,
      maxNamed: Infinity, // every category its own slice, never 其他
      preserveOrder: true,
    }
  );
}
