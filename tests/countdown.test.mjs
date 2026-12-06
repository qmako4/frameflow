import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTDOWN_MAX, COUNTDOWN_MIN, clampCount, countdownGeo, currentIndex,
  defaultTitle, isRevealed, makeSlots, nextRevealed, resizeSlots
} from '../src/js/countdown.js';

test('clampCount keeps N between 3 and 10', () => {
  assert.equal(clampCount(1), COUNTDOWN_MIN);
  assert.equal(clampCount(50), COUNTDOWN_MAX);
  assert.equal(clampCount('7'), 7);
  assert.equal(clampCount('abc'), 5);
});

test('reveal counts down from #N to #1', () => {
  const n = 5;
  const order = [];
  for (let r = 0; r < n; r = nextRevealed(n, r)) order.push(currentIndex(n, nextRevealed(n, r)) + 1);
  assert.deepEqual(order, [5, 4, 3, 2, 1]);
  assert.equal(currentIndex(n, 0), -1);
  assert.equal(nextRevealed(n, n), n);
});

test('isRevealed hides ranks above the current one', () => {
  assert.equal(isRevealed(4, 5, 0), false);
  assert.equal(isRevealed(4, 5, 1), true);
  assert.equal(isRevealed(3, 5, 1), false);
  assert.equal(isRevealed(0, 5, 5), true);
});

test('resizeSlots keeps existing slots and reports dropped ones', () => {
  const slots = makeSlots(5);
  slots[0].title = 'Best';
  slots[4].title = 'Fifth';
  const grown = resizeSlots(slots, 7);
  assert.equal(grown.slots.length, 7);
  assert.equal(grown.slots[0].title, 'Best');
  assert.equal(grown.dropped.length, 0);
  const shrunk = resizeSlots(slots, 3);
  assert.equal(shrunk.slots.length, 3);
  assert.deepEqual(shrunk.dropped.map(s => s.title), ['', 'Fifth']);
});

test('countdownGeo fits hero and list inside the area for every N', () => {
  for (const top of [76, 496]) {
    for (let n = COUNTDOWN_MIN; n <= COUNTDOWN_MAX; n++) {
      const g = countdownGeo(top, 1280, n, 720);
      assert.ok(g.hero.y >= top);
      assert.ok(g.hero.h >= 120);
      assert.ok(g.list.y + g.list.rowH * n <= 1280, `n=${n} top=${top} overflows`);
    }
  }
  assert.equal(defaultTitle(7), 'Top 7 countdown');
});
