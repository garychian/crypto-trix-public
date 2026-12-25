/**
 * Label placement for the 净值走势 NAV chart (src/equity-chart.js).
 *
 * Deposit markers used to draw every 「入金 +$X」 label on one fixed row at the
 * top of the plot, and the end-value label ($150,954) floats just above the
 * last point. On a phone-width chart in 「一年」/「全部」 the deposits of
 * Oct–Dec sit close together near the right edge, so their labels — and the
 * end-value label — landed on the same row and overprinted each other.
 *
 * layoutNavLabels() places every deposit label and the end-value label as
 * boxes, checks all pairs for overlap, and moves labels that would collide:
 *  - deposit labels keep their preferred side of the marker, clamped inside
 *    the plot; colliding ones are pushed DOWN into lower rows (lanes). Labels
 *    are processed right-to-left so the newest deposit (nearest the end value)
 *    stays on the top row and the guide line of an older one never runs
 *    through a newer label.
 *  - the top padding grows with the number of rows, so stacked labels sit in
 *    a band above the curve instead of on top of it.
 *  - the end-value label keeps its default spot (above-left of the end dot)
 *    when that is free; otherwise it tries below the dot, left of the dot,
 *    above the deposit-label band, then steps upward. It is always clamped
 *    inside the SVG so it can't clip at the right edge.
 */

export const DEP_FONT = 11;
export const END_FONT = 12;

/** Rough text width (px) when no canvas measurement is available (tests / SSR). */
export function estimateTextWidth(text, fontSize, weight = 800) {
  let em = 0;
  for (const ch of String(text)) {
    if (ch.codePointAt(0) > 0x2e80) em += 1.0; // CJK
    else if (ch === ' ') em += 0.3;
    else if (/[0-9$+.,−-]/.test(ch)) em += 0.64;
    else em += 0.6;
  }
  return em * fontSize * (weight >= 700 ? 1.02 : 1);
}

const rectsOverlap = (a, b, gx = 0, gy = 0) =>
  a.x0 < b.x1 + gx && b.x0 < a.x1 + gx && a.y0 < b.y1 + gy && b.y0 < a.y1 + gy;

/**
 * @param {object} o
 * @param {number} o.W svg width (px)
 * @param {number} o.H svg height (px)
 * @param {{t:number,r:number,b:number,l:number}} o.pad base padding
 * @param {{min:number,max:number}} o.scale y-scale domain (from yScale)
 * @param {{equity:number, dep?: {amount:number}}[]} o.slice visible points
 * @param {(text:string, kind:'dep'|'end') => number} [o.measure] text width in px
 * @param {number} [o.depFont]
 * @param {number} [o.endFont]
 * @returns {{padTop:number, deposits:Array, end:object|null, laneCount:number}}
 */
export function layoutNavLabels({
  W,
  H,
  pad,
  scale,
  slice,
  measure = (t, kind) => estimateTextWidth(t, kind === 'end' ? END_FONT : DEP_FONT),
  depFont = DEP_FONT,
  endFont = END_FONT,
}) {
  const n = slice.length;
  const narrow = W < 420;
  const rowH = depFont + (narrow ? 4 : 5); // vertical pitch between label rows
  const gapX = narrow ? 5 : 7; // min horizontal gap between labels
  const left = pad.l;
  const right = W - pad.r;
  const innerW = right - left;
  const px = (i) => left + (n > 1 ? (i / (n - 1)) * innerW : innerW / 2);

  const deps = [];
  slice.forEach((p, i) => {
    if (p.dep) deps.push({ i, x: px(i), amount: p.dep.amount, text: p.dep.text });
  });

  // Horizontal span of each deposit label: right of the marker unless that
  // would run past the plot's right edge, then left of it; finally clamped.
  for (const d of deps) {
    d.w = measure(d.text, 'dep');
    const off = 8;
    if (d.x + off + d.w <= right) {
      d.x0 = d.x + off;
    } else if (d.x - off - d.w >= left) {
      d.x0 = d.x - off - d.w;
    } else {
      d.x0 = d.x + off;
    }
    d.x0 = Math.max(left, Math.min(d.x0, right - d.w));
    d.x1 = d.x0 + d.w;
  }

  // Row (lane) assignment, right-to-left: first row whose labels don't overlap.
  const rows = [];
  const order = [...deps].sort((a, b) => b.x - a.x || b.i - a.i);
  for (const d of order) {
    let lane = 0;
    for (;;) {
      const row = rows[lane] || (rows[lane] = []);
      if (!row.some((o) => d.x0 < o.x1 + gapX && o.x0 < d.x1 + gapX)) {
        row.push(d);
        d.lane = lane;
        break;
      }
      lane++;
    }
  }
  const laneCount = rows.length;

  // Top padding: keep the original look with 0–1 rows; otherwise reserve a band
  // for the stacked rows above the plot so labels don't sit on the curve.
  const firstBase = 3 + depFont; // baseline of row 0 (≈ previous yTop + 11)
  const bandBottom = laneCount > 1 ? firstBase + (laneCount - 1) * rowH + 4 : 0;
  const padTop = laneCount > 1 ? Math.max(pad.t, bandBottom + (narrow ? 8 : 10)) : pad.t;

  const innerH = H - padTop - pad.b;
  const py = (v) => padTop + (1 - (v - scale.min) / (scale.max - scale.min || 1)) * innerH;
  const yBot = H - pad.b;

  const out = deps.map((d) => {
    const baseline = firstBase + d.lane * rowH;
    const y = py(slice[d.i].equity);
    return {
      i: d.i,
      x: d.x,
      y,
      text: d.text,
      lane: d.lane,
      labelX: d.x0,
      anchor: 'start',
      baseline,
      // guide line: from just under this label down to the bottom of the plot
      lineTop: baseline + 4,
      lineBottom: yBot,
      box: { x0: d.x0, x1: d.x1, y0: baseline - depFont + 1, y1: baseline + 3 },
    };
  });

  // End-value label
  let end = null;
  if (n) {
    const ex = px(n - 1);
    const ey = py(slice[n - 1].equity);
    const text = slice[n - 1].endText;
    const w = measure(text, 'end');
    const asc = endFont * 0.78;
    const desc = endFont * 0.22;
    const mk = (xRight, baseline, anchor, place) => {
      const x0 = anchor === 'end' ? xRight - w : xRight;
      return {
        x: xRight,
        baseline,
        anchor,
        place,
        box: { x0, x1: x0 + w, y0: baseline - asc, y1: baseline + desc },
      };
    };
    const clampX = (c) => {
      let dx = 0;
      if (c.box.x1 > W - 2) dx = W - 2 - c.box.x1;
      if (c.box.x0 + dx < 2) dx = 2 - c.box.x0;
      if (dx) {
        c.x += dx;
        c.box.x0 += dx;
        c.box.x1 += dx;
      }
      return c;
    };
    const obstacles = out.map((d) => d.box);
    // marker dots (deposit rings + end dot) should stay uncovered too
    const dots = out.map((d) => ({ x0: d.x - 6, x1: d.x + 6, y0: d.y - 6, y1: d.y + 6 }));
    dots.push({ x0: ex - 6, x1: ex + 6, y0: ey - 6, y1: ey + 6 });
    const free = (c) =>
      c.box.y0 >= 1 &&
      c.box.y1 <= (c.place === 'below-dots-low' ? H - 2 : yBot) &&
      !obstacles.some((b) => rectsOverlap(c.box, b, 3, 2)) &&
      !dots.some((b) => rectsOverlap(c.box, b, 1, 1));

    const cands = [];
    cands.push(clampX(mk(ex - 4, ey - 14, 'end', 'above')));
    cands.push(clampX(mk(ex - 4, ey + 12 + asc, 'end', 'below')));
    // left of the end dot, vertically centred on it
    cands.push(clampX(mk(ex - 12, ey + asc / 2, 'end', 'left')));
    // above the topmost deposit-label row
    const topRow = out.length ? Math.min(...out.map((d) => d.box.y0)) : firstBase - depFont;
    cands.push(clampX(mk(ex - 4, topRow - 4 - desc, 'end', 'above-band')));
    // stacked just above the default spot, stepping up
    for (let k = 1; k <= laneCount + 1; k++) {
      cands.push(clampX(mk(ex - 4, ey - 14 - k * rowH, 'end', 'above-step')));
    }
    // just below the end dot and every deposit marker dot near the right edge
    const dotsBottom = Math.max(...dots.map((b) => b.y1));
    cands.push(clampX(mk(ex - 4, dotsBottom + 3 + asc, 'end', 'below-dots')));
    // Crowded narrow charts: many deposit rows push the label band down onto the
    // end label's default spot. The bottom padding (axis dates) has room, so let
    // the below-dots fallback sit lower, down to the SVG edge, when needed.
    for (let k = 1; k <= 4; k++) {
      cands.push(clampX(mk(ex - 4, dotsBottom + 3 + asc + k * 4, 'end', 'below-dots-low')));
    }
    end = cands.find(free) || cands[0];
    end.text = text;
    end.ex = ex;
    end.ey = ey;
  }

  return { padTop, deposits: out, end, laneCount, py };
}

/** True if any two placed label boxes overlap (used by tests). */
export function findLabelCollisions(layout, gapX = 0, gapY = 0) {
  const boxes = layout.deposits.map((d) => ({ name: d.text, ...d.box }));
  if (layout.end) boxes.push({ name: layout.end.text, ...layout.end.box });
  const hits = [];
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++)
      if (rectsOverlap(boxes[a], boxes[b], gapX, gapY)) hits.push([boxes[a].name, boxes[b].name]);
  return hits;
}
