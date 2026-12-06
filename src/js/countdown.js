/* Top N countdown template: pure state and layout helpers.
   Slots are stored best-first (index 0 is #1). The reveal runs the other way,
   from #N up to #1, so `revealed` counts how many slots are showing, starting
   from the bottom of the ranking. Drawing stays in prototype.js. */

export var COUNTDOWN_MIN = 3;
export var COUNTDOWN_MAX = 10;
export var COUNTDOWN_DEFAULT = 5;

export function clampCount(n){
  n = Math.round(Number(n));
  if (!isFinite(n)) n = COUNTDOWN_DEFAULT;
  return Math.max(COUNTDOWN_MIN, Math.min(COUNTDOWN_MAX, n));
}

export function makeSlot(title){
  return { title: title || '', media: null };
}

export function makeSlots(n){
  var out = [];
  for (var i = 0; i < clampCount(n); i++) out.push(makeSlot(''));
  return out;
}

/* Returns a new list of length n, keeping existing slots in place,
   plus the slots that fell off the end so callers can release their media. */
export function resizeSlots(slots, n){
  n = clampCount(n);
  var kept = slots.slice(0, n), dropped = slots.slice(n);
  while (kept.length < n) kept.push(makeSlot(''));
  return { slots: kept, dropped: dropped };
}

export function isRevealed(i, n, revealed){
  return revealed > 0 && i >= n - revealed;
}

/* Index of the slot that was revealed last (the one on screen), or -1. */
export function currentIndex(n, revealed){
  return revealed > 0 ? n - Math.min(revealed, n) : -1;
}

export function nextRevealed(n, revealed){
  return Math.min(n, revealed + 1);
}

export function defaultTitle(n){
  return 'Top ' + n + ' countdown';
}

/* Splits the area between `top` and `bottom` into a hero card (the current
   reveal) and a compact list of all N ranks underneath it. */
export function countdownGeo(top, bottom, n, width){
  var pad = 16, gap = 12, area = bottom - top - pad * 2;
  var rowH = Math.max(34, Math.min(64, Math.floor(area * 0.45 / n)));
  var listH = rowH * n;
  var heroH = Math.max(120, area - listH - gap);
  return {
    hero: { x: pad, y: top + pad, w: width - pad * 2, h: heroH },
    list: { x: pad, y: top + pad + heroH + gap, w: width - pad * 2, rowH: rowH }
  };
}
