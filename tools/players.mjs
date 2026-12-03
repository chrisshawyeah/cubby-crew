// Test players that measure a level. They play through js/logic.js, the same rules as the game.
//   reader  sees what the screen shows: the open cubbies, the next one in line and the free things.
//           It puts in a thing that fits when there is one; otherwise it baskets a thing whose cubby
//           is next in line, or (more often than not) a thing of a kind already waiting, or any
//           free thing.
//   random  taps any free thing it can.
// With `helped`, the reader also uses the level's helpers as a player would: the lamp when the
// basket has one slot or none left (and follows it), and when stuck the +1, then the tongs on a
// covered thing that fits an open cubby. Undo is left out: a player who undoes and tries again is
// the planner, slowly.
import { start, pick, widen, freeThings, fits, basketFull, stuck, won, upNext, free, helpersLeft, deal, needs, hint } from '../js/logic.js';
import { rng } from '../js/logic.js';
import { Worker, isMainThread, workerData } from 'node:worker_threads';

function choose(list, r) { return list[Math.floor(r() * list.length)]; }

function readerPick(st, r) {
  const fr = freeThings(st);
  const fit = fr.filter(id => fits(st, id));
  if (fit.length) return choose(fit, r);
  if (basketFull(st)) return null;
  const kindOf = id => st.level.things[id].kind;
  const nx = upNext(st);
  const soon = nx ? fr.filter(id => kindOf(id) === nx.kind) : [];
  if (soon.length) return choose(soon, r);
  const waiting = new Set(st.basket.map(kindOf));
  const same = fr.filter(id => waiting.has(kindOf(id)));
  if (same.length && r() < 0.6) return choose(same, r);
  return choose(fr, r);
}

function randomPick(st, r) {
  const fr = freeThings(st).filter(id => fits(st, id) || !basketFull(st));
  return fr.length ? choose(fr, r) : null;
}

// Play one game; returns { win, helpers } (helpers: how many it used).
export function play(level, who, seed, helped = false) {
  const r = rng(seed * 7919 + 17);
  let st = start(level), used = 0, lamps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (won(st)) return { win: true, helpers: used };
    if (helped && lamps < level.helpers.lamp && st.basket.length >= st.slots - 1 && !stuck(st)) {
      const h = hint(st, 20000);
      // As in the game (Game.useLamp), a lamp that lights nothing is not spent.
      if (h) { lamps++; used++; }
      // The +1 or tongs the lamp lights is a helper of its own, counted as in the stuck branch below.
      if (h && h.slot) { st = widen(st).st; used++; continue; }
      if (h) { const r1 = pick(st, h.id, { tongs: !!h.tongs }); if (r1) { st = r1.st; if (h.tongs) used++; continue; } }
    }
    if (stuck(st)) {
      if (!helped) return { win: false, helpers: used };
      if (helpersLeft(st, 'slot') > 0) { st = widen(st).st; used++; continue; }
      if (helpersLeft(st, 'tongs') > 0) {
        const grab = st.level.things.filter(t => st.where[t.id] === 0 && !free(st, t.id) && fits(st, t.id));
        if (grab.length) { st = pick(st, choose(grab, r).id, { tongs: true }).st; used++; continue; }
      }
      return { win: false, helpers: used };
    }
    const id = who === 'random' ? randomPick(st, r) : readerPick(st, r);
    if (id === null) return { win: false, helpers: used };
    st = pick(st, id).st;
  }
  throw new Error('a game that never ends');
}

// Helped plays are the slow ones (the lamp searches). With `threads` above 1 (CUBBY_THREADS in the
// environment sets it for every rate() and measure()), they are shared among that many worker
// threads: each play is the same game as before (its own seed), so the share won is the same, only
// sooner. This thread waits for them, so rate() and measure() still answer at once.
const THREADS = Math.max(1, Math.floor(Number(process.env.CUBBY_THREADS) || 1));

export function rate(level, who, plays = 300, helped = false, threads = THREADS) {
  if (helped) plays = Math.min(plays, 200);
  if (helped && threads > 1 && plays > 1) return winsShared(level, who, plays, Math.min(threads, plays)) / plays;
  let wins = 0;
  for (let k = 1; k <= plays; k++) if (play(level, who, k, helped).win) wins++;
  return wins / plays;
}

// The helped plays 1..plays, thread w taking w+1, w+1+threads, ... Each writes its plays' ends into
// shared memory (1 won, 2 lost, 3 broke) and counts itself done in the last slot.
function winsShared(level, who, plays, threads) {
  const res = new Int32Array(new SharedArrayBuffer(4 * (plays + 1)));
  for (let w = 0; w < threads; w++) {
    new Worker(new URL(import.meta.url), { workerData: { cubbyPlays: true, level, who, plays, w, threads, res } }).unref();
  }
  for (let done; (done = Atomics.load(res, plays)) < threads;) {
    if (Atomics.wait(res, plays, done, 600000) === 'timed-out') throw new Error('players: the threads took over 10 minutes');
  }
  let wins = 0;
  for (let k = 1; k <= plays; k++) {
    // A play that broke in its thread is played again here, so its error shows as it would alone.
    const end = res[k - 1] === 1 || res[k - 1] === 2 ? res[k - 1] : play(level, who, k, true).win ? 1 : 2;
    if (end === 1) wins++;
  }
  return wins;
}

if (!isMainThread && workerData && workerData.cubbyPlays) {
  const { level, who, plays, w, threads, res } = workerData;
  try {
    for (let k = 1 + w; k <= plays; k += threads) {
      try { res[k - 1] = play(level, who, k, true).win ? 1 : 2; } catch { res[k - 1] = 3; }
    }
  } finally {
    Atomics.add(res, plays, 1);
    Atomics.notify(res, plays);
  }
}

// Everything the checks look at, for one dealt level. With `spec.reader` and `early`, it stops at
// the first measure outside its band (the cheap ones first), leaving the rest out.
export function measure(spec, plays = 300, early = false, threads = THREADS) {
  const level = deal(spec);
  const m = { things: level.things.length, cubbies: level.queue.length };
  const outside = (v, band) => early && band && (v < band[0] - 1e-9 || v > band[1] + 1e-9);
  m.reader = rate(level, 'reader', plays);
  if (outside(m.reader, spec.reader)) return m;
  m.random = rate(level, 'random', plays);
  const need = needs(level);
  m.needs = need ? need.total : null; m.sure = need ? need.sure : false; m.line = need ? need.line.length : 0;
  if (early && m.needs !== spec.needs) return m;
  m.helped = rate(level, 'reader', plays, true, threads);
  return m;
}

// What a measure misses against its level's line: a list of words, empty when it passes.
export function misses(spec, m) {
  const out = [];
  if (m.needs === undefined) out.push('needs not measured');
  else if (m.needs === null) out.push('not proven winnable with its helpers');
  else if (m.needs !== spec.needs) out.push(`needs ${m.needs} helpers, not ${spec.needs}`);
  else if (m.needs > 0 && !m.sure) out.push('not proven to need a helper: the search without one gave up');
  // Asked as "inside?", so a rate that is not a number (no plays) is a miss too.
  const band = (name, v, [lo, hi]) => { if (!(v >= lo - 1e-9 && v <= hi + 1e-9)) out.push(`${name} ${pct(v)} outside ${pct(lo)}-${pct(hi)}`); };
  band('reader', m.reader, spec.reader);
  if (m.helped === undefined) out.push('helped not measured'); else band('helped', m.helped, spec.helped);
  return out;
}

export const pct = v => `${Math.round(v * 100)}%`;
