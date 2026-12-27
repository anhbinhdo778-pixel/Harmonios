// Run with node --experimental-strip-types --test tests/duo_viewport.mjs (Node 22.6+).
import assert from 'node:assert/strict';
import test from 'node:test';
import { fitDuoWindow, fitsBootPanel } from '../harmonios/src/main/ets/model/DuoViewport.ts';

test('only foldable Pura X Max variants use the stable guest panel', () => {
  assert.equal(fitsBootPanel('HOP-AL00 ', true), true);
  assert.equal(fitsBootPanel('HOP-AL00', false), false);
  assert.equal(fitsBootPanel('MRT-AL10', true), false);
  assert.equal(fitsBootPanel('HOP-AL00X', true), false);
  assert.equal(fitsBootPanel('HOP-AL10X', true), false);
});

test('HOP-AL10 accepts trimmed model names and requires a foldable host', () => {
  assert.equal(fitsBootPanel('HOP-AL10', true), true);
  assert.equal(fitsBootPanel(' \tHOP-AL10 ', true), true);
  assert.equal(fitsBootPanel('HOP-AL10', false), false);
});

const outer = [1398, 2034];
const inner = [2853, 2007];
const portrait = [1264, 1848];
const wide = [1848, 1264];
const expanded = [1828, 2584];
const sequence = [portrait, expanded, [800, 1200], [1200, 1200], wide, [740.5, 515.75], portrait];

for (const [width, height, panel, landscape] of [
  [...expanded, outer, false],
  [2584, 1828, inner, true],
]) {
  test(`Pura X Max fills ${width}x${height} with the ${panel} panel`, () => {
    assert.deepEqual(fitDuoWindow(width, height, ...panel, landscape), {
      width, height, scale: Math.min(width / (panel[0] / 3), height / (panel[1] / 3)),
    });
  });
}

test('fill includes both 5% boundaries and contains just outside them', () => {
  for (const width of [95, 105]) {
    assert.deepEqual(fitDuoWindow(width, 200, 300, 600, false),
      { width, height: 200, scale: Math.min(width / 100, 1) });
  }
  assert.deepEqual(fitDuoWindow(94, 200, 300, 600, false), { width: 94, height: 188, scale: 0.94 });
  assert.deepEqual(fitDuoWindow(106, 200, 300, 600, false), { width: 100, height: 200, scale: 1 });
});

for (const panel of [outer, inner]) {
  for (const landscape of [false, true]) {
    test(`keep ${panel} in ${landscape ? "landscape" : "portrait"} across resizes`, () => {
      const views = sequence.map(([width, height]) => {
        const view = fitDuoWindow(width, height, ...panel, landscape);
        assert.ok(view.scale > 0 && Number.isFinite(view.scale));
        assert.ok(view.width <= width + 1e-6 && view.height <= height + 1e-6);
        assert.ok(Math.min(width - view.width, height - view.height) < 1e-6);
        assert.equal(view.width > view.height, landscape);
        const expected = Math.max(...panel) / Math.min(...panel);
        const target = landscape ? expected : 1 / expected;
        if (Math.abs(width / height - target) / target <= 0.05) {
          assert.deepEqual([view.width, view.height], [width, height]);
        } else {
          assert.ok(Math.abs(view.width / view.height - target) < 1e-6);
        }
        return view;
      });
      assert.deepEqual(views[0], views.at(-1));
    });
  }
}

test('rotation swaps the drawable dimensions without switching guest panels', () => {
  const a = fitDuoWindow(...portrait, ...outer, false);
  const b = fitDuoWindow(...wide, ...outer, true);
  assert.deepEqual([a.width, a.height], [b.height, b.width]);
});

test('uniform guest scale fits both axes and reaches at least one viewport edge', () => {
  for (const [w, h] of sequence) {
    for (const panel of [outer, inner]) {
      const landscape = panel === inner;
      const view = fitDuoWindow(w, h, ...panel, landscape);
      const x = (w - view.width) / 2;
      const y = (h - view.height) / 2;
      const right = x + panel[0] / 3 * view.scale;
      const bottom = y + panel[1] / 3 * view.scale;
      const gapX = w - x - right;
      const gapY = h - y - bottom;
      assert.ok(gapX >= -1e-6 && gapY >= -1e-6);
      assert.ok(Math.min(gapX, gapY) < 1e-6);
      if (Math.abs(w / h / (panel[0] / panel[1]) - 1) > 0.05) {
        assert.ok(Math.max(gapX, gapY) < 1e-6);
      }
    }
  }
});
