import test from 'node:test';
import assert from 'node:assert/strict';
import {
  X_POST_EXPORT,
  exportPixelSize,
  fitContentInFrame,
  xPostContentBox,
} from '../src/lib/snapshot.js';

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
