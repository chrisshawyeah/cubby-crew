// The rules of Tiddier, pure: no page, no 3D. The game (js/main.js), the tests (test/) and the
// test players (tools/players.mjs) all play through these functions, so what they prove is what the
// player gets.
//
// A room holds things of a few kinds, piled up. A thing is *free* when nothing rests on it. Tap a
// free thing: it goes into the leftmost open cubby of its kind that has room; if no open cubby wants
// it, it waits in the basket. A cubby that fills is carried off and the next cubby in line opens in
// its place, taking every thing of its kind out of the basket (as many as it holds). Fill every cubby
// and the room is tidy. With the basket full, a free thing that no open cubby wants cannot be picked;
// when no free thing fits a cubby either, the player is *stuck*: out of room.
//
// Helpers, a few per level (the level says how many): the lamp lights a pick that still wins
// (solve() below), undo takes back the last pick (the game keeps every state), tongs pick one thing
// even with others resting on it, and +1 widens the basket by one slot.

import { meets } from './rest.js';

// Change RULES when a change here makes a saved game play out differently: saves carry it and an old
// one is turned down. 2: a thing rests on another only where their models meet (17 December 2026).
export const RULES = 2;

// ---- dealing a level --------------------------------------------------------------------------

// A small, fast seeded random number generator (mulberry32): the same seed always deals the same room.
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, r) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Two things overlap when their squares (one cell, two half-cells across) share any part of the
// floor; the later one rests on the other when their models meet there too (deal() below).
export const overlaps = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.z - b.z) < 2;

// Deal a level from its line in js/levels.js. Everything comes from `seed`:
//   kinds   the kinds of things in the room (names in js/models.js)
//   per     cubbies of each kind (a number, or a list, one per kind)
//   size    things each cubby holds (a number, or [least, most])
//   open    cubbies open on the shelf at once
//   basket  slots in the basket
//   grid    [width, depth] of the floor, in cells
//   piles   how many piles the things are heaped into
//   layers  the most things in one stack
//   flip    0 to 1: 0 heaps the things whose cubbies come first on top (easy), 1 buries them (hard)
//   mess    how far from that order the heaping strays, as a part of the line of cubbies
//   keep    cells by the back walls kept clear for the room's furniture, [x, z] each
// Returns { things: [{ id, kind, x, z, layer }], over: [[ids resting on it]], under, queue: [{ kind, size }], ... }
// where x and z are in half-cells (a thing covers x..x+2, z..z+2) and things come bottom first.
export function deal(spec) {
  const r = rng(spec.seed);
  const kinds = spec.kinds.slice();
  const per = kinds.map((_, k) => (Array.isArray(spec.per) ? spec.per[k] : spec.per ?? 2));
  const sizeOf = () => (Array.isArray(spec.size) ? spec.size[0] + Math.floor(r() * (spec.size[1] - spec.size[0] + 1)) : spec.size ?? 3);
  const queue = [];
  kinds.forEach((kind, k) => { for (let n = 0; n < per[k]; n++) queue.push({ kind, size: sizeOf() }); });
  shuffle(queue, r);
  // Never two cubbies of one kind on the shelf at once: a cubby too close behind another of its kind
  // swaps with a later one that is not.
  const open = spec.open ?? 3;
  for (let q = 1; q < queue.length; q++) {
    const near = k => queue.slice(Math.max(0, k - open + 1), k).map(c => c.kind);
    if (!near(q).includes(queue[q].kind)) continue;
    for (let j = q + 1; j < queue.length; j++) {
      if (near(q).includes(queue[j].kind)) continue;
      [queue[q], queue[j]] = [queue[j], queue[q]];
      break;
    }
  }
  // Things, each tagged with where its cubby stands in the line.
  const raw = [];
  queue.forEach((c, q) => { for (let n = 0; n < c.size; n++) raw.push({ kind: c.kind, q }); });
  const Q = queue.length, flip = spec.flip ?? 0.5, mess = spec.mess ?? 0.5;
  for (const t of raw) t.key = (flip * 2 - 1) * t.q + (r() * 2 - 1) * mess * Q;
  raw.sort((a, b) => a.key - b.key);
  // Heap them: each lands near one of the piles, on top of whatever is already there, never in a
  // stack taller than `layers`.
  const [W, D] = spec.grid ?? [6, 6];
  const maxX = W * 2 - 2, maxZ = D * 2 - 2;
  const kept = (spec.keep ?? []).map(([x, z]) => ({ x: x * 2, z: z * 2 }));
  const layers = spec.layers ?? 3;
  // Piles spread over the floor: each the best of a few random spots, the one farthest from the
  // piles already placed and from the furniture.
  const piles = [];
  for (let p = 0; p < (spec.piles ?? 3); p++) {
    let best = null, bestD = -1;
    for (let k = 0; k < 12; k++) {
      const c = { x: 1 + r() * (maxX - 2), z: 1 + r() * (maxZ - 2) };
      const d = Math.min(99, ...piles.map(o => Math.hypot(o.x - c.x, o.z - c.z)), ...kept.map(o => Math.hypot(o.x + 1 - c.x, o.z + 1 - c.z) * 0.8));
      if (d > bestD) { bestD = d; best = c; }
    }
    piles.push(best);
  }
  const things = [];
  const layerAt = (x, z) => {
    let top = -1;
    for (const o of things) if (overlaps(o, { x, z })) top = Math.max(top, o.layer);
    return top + 1;
  };
  raw.forEach((t, i) => {
    const pile = piles[i % piles.length];
    let best = null;
    for (let tries = 0; tries < 40; tries++) {
      const spread = 2.5 + tries * 0.25;
      const x = Math.max(0, Math.min(maxX, Math.round(pile.x + (r() * 2 - 1) * spread)));
      const z = Math.max(0, Math.min(maxZ, Math.round(pile.z + (r() * 2 - 1) * spread)));
      if (kept.some(k => overlaps(k, { x, z }))) continue;
      const layer = layerAt(x, z);
      if (layer >= layers) continue;
      best = { x, z, layer };
      if (r() < 0.75) break; // mostly the first spot that fits, sometimes look a little wider
    }
    if (!best) { // the pile is full to the brim: anywhere on the floor that has room
      for (let z = 0; z <= maxZ && !best; z += 2) for (let x = 0; x <= maxX && !best; x += 2) {
        if (kept.some(k => overlaps(k, { x, z }))) continue;
        const layer = layerAt(x, z);
        if (layer < layers) best = { x, z, layer };
      }
    }
    if (!best) throw new Error(`level "${spec.name}": no room on the floor for ${raw.length} things`);
    things.push({ id: i, kind: t.kind, ...best, turn: Math.floor(r() * 4), look: Math.floor(r() * 3) });
  });
  // One rests on another when it came later, their squares overlap and their models meet (js/rest.js
  // stacks them so). Squares that overlap only at a corner the models do not reach hold nothing:
  // the thing under shows free and is free.
  const over = things.map(() => []), under = things.map(() => []);
  for (let j = 0; j < things.length; j++) for (let i = 0; i < j; i++) {
    if (overlaps(things[i], things[j]) && meets(things[j], things[i])) { over[i].push(j); under[j].push(i); }
  }
  return {
    name: spec.name, seed: spec.seed, grid: [W, D], things, over, under, queue,
    open: spec.open ?? 3, basket: spec.basket ?? 5,
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1, ...(spec.helpers || {}) },
  };
}

// ---- the board -------------------------------------------------------------------------------

// Where every thing is: 0 in the room, 1 in the basket, 2 in a cubby.
const ROOM = 0, BASKET = 1, CUBBY = 2;

// The board at the start of a level.
export function start(level) {
  const st = {
    level,
    where: new Uint8Array(level.things.length),
    basket: [],                  // ids, in the order they came in
    spots: [],                   // the open cubbies, left to right: { q, n } (q: its place in the line), or null once the line runs out
    next: 0,                     // the next cubby in line to open
    slots: level.basket,
    used: { lamp: 0, undo: 0, tongs: 0, slot: 0 },
    tidy: 0,                     // things in cubbies
    picks: 0,
  };
  for (let s = 0; s < level.open; s++) st.spots.push(openNext(st));
  return st;
}

function openNext(st) {
  if (st.next >= st.level.queue.length) return null;
  return { q: st.next++, n: 0 };
}

export function clone(st) {
  return {
    level: st.level, where: st.where.slice(), basket: st.basket.slice(),
    spots: st.spots.map(s => (s ? { q: s.q, n: s.n } : null)), next: st.next, slots: st.slots,
    used: { ...st.used }, tidy: st.tidy, picks: st.picks,
  };
}

export const total = st => st.level.things.length;
export const won = st => st.tidy === st.level.things.length;
// Free: in the room with nothing resting on it.
export function free(st, id) {
  const w = st.where;
  if (w[id] !== ROOM) return false;
  const on = st.level.over[id];
  for (let i = 0; i < on.length; i++) if (w[on[i]] === ROOM) return false;
  return true;
}
// In order of id (the test players' choices depend on it).
export function freeThings(st) {
  const out = [];
  for (let id = 0; id < st.where.length; id++) if (free(st, id)) out.push(id);
  return out;
}
// The next cubby in line, shown faded beside the shelf (null when there is none).
export const upNext = st => (st.next < st.level.queue.length ? st.level.queue[st.next] : null);

// The open cubby a thing of this kind would go into now: the leftmost of its kind with room, or -1.
export function spotFor(st, kind) {
  for (let s = 0; s < st.spots.length; s++) {
    const c = st.spots[s];
    if (c && st.level.queue[c.q].kind === kind && c.n < st.level.queue[c.q].size) return s;
  }
  return -1;
}
export const fits = (st, id) => spotFor(st, st.level.things[id].kind) >= 0;
export const basketFull = st => st.basket.length >= st.slots;

// Stuck: not tidy, the basket full and no free thing fits an open cubby. Only a helper can go on.
export function stuck(st) {
  if (won(st) || !basketFull(st)) return false;
  return !freeThings(st).some(id => fits(st, id));
}

// Can this thing be picked now? { ok: true } or { ok: false, why: 'covered' | 'full' | 'gone' | 'no-tongs' }.
export function canPick(st, id, { tongs = false } = {}) {
  if (!(id >= 0 && id < st.where.length) || st.where[id] !== ROOM) return { ok: false, why: 'gone' };
  if (tongs && st.used.tongs >= st.level.helpers.tongs) return { ok: false, why: 'no-tongs' };
  if (!tongs && !free(st, id)) return { ok: false, why: 'covered' };
  if (!fits(st, id) && basketFull(st)) return { ok: false, why: 'full' };
  return { ok: true };
}

// Pick a thing. Returns the new board and what happened, in order, for the game to show:
//   { t: 'cubby', id, spot }         the thing went into the cubby at that spot
//   { t: 'basket', id }              ... into the basket
//   { t: 'filled', spot, kind }      that cubby filled and is carried off
//   { t: 'opened', spot, kind }      the next cubby opened there (none when the line has run out)
//   { t: 'pulled', id, spot }        a thing in the basket went into the cubby that just opened
//   { t: 'won' }
// The board passed in is never changed. Returns null when the pick is not allowed (canPick says why).
export function pick(st0, id, { tongs = false } = {}) {
  if (!canPick(st0, id, { tongs }).ok) return null;
  const st = clone(st0);
  const events = [];
  // The tongs are spent only on a thing that something rests on: a free thing needs none.
  if (tongs && !free(st0, id)) st.used.tongs++;
  st.picks++;
  const kind = st.level.things[id].kind;
  const s = spotFor(st, kind);
  if (s >= 0) {
    st.where[id] = CUBBY;
    st.spots[s].n++;
    st.tidy++;
    events.push({ t: 'cubby', id, spot: s });
    settle(st, s, events);
  } else {
    st.where[id] = BASKET;
    st.basket.push(id);
    events.push({ t: 'basket', id });
  }
  if (won(st)) events.push({ t: 'won' });
  return { st, events };
}

// A cubby that is full leaves; the next in line opens in its place and takes its kind out of the basket.
function settle(st, s, events) {
  for (;;) {
    const c = st.spots[s];
    if (!c) return;
    const size = st.level.queue[c.q].size;
    if (c.n < size) return;
    events.push({ t: 'filled', spot: s, kind: st.level.queue[c.q].kind });
    st.spots[s] = openNext(st);
    const nc = st.spots[s];
    events.push({ t: 'opened', spot: s, kind: nc ? st.level.queue[nc.q].kind : null });
    if (!nc) return;
    const kind = st.level.queue[nc.q].kind, cap = st.level.queue[nc.q].size;
    for (let k = 0; k < st.basket.length && nc.n < cap;) {
      const id = st.basket[k];
      if (st.level.things[id].kind === kind) {
        st.basket.splice(k, 1);
        st.where[id] = CUBBY;
        nc.n++;
        st.tidy++;
        events.push({ t: 'pulled', id, spot: s });
      } else k++;
    }
  }
}

// +1: the basket takes one more thing, for the rest of the level.
export function widen(st0) {
  if (st0.used.slot >= st0.level.helpers.slot) return null;
  const st = clone(st0);
  st.used.slot++;
  st.slots++;
  return { st, events: [{ t: 'widened' }] };
}

export const helpersLeft = (st, name) => st.level.helpers[name] - st.used[name];

// ---- the planner -------------------------------------------------------------------------------

// Search for a winning line from this board, knowing everything (the whole line of cubbies too).
// It may use up to `tongs` tongs and `slot` +1s more than the board has used. It tries every free
// thing, those that fit an open cubby first, then the helpers, and remembers every board it has
// seen. One shortcut, safe: free things of one kind with nothing left under them are all alike, so
// it tries one of them. (Taking a thing that fits at once, without trying anything else, is not
// safe: it can take the last place in a cubby that a thing covering something else needed, and
// even with room for all of its kind, a cubby it fills sooner can open the next one left of another
// cubby of that next kind, which then takes the things meant for the other.)
// Returns { win, line: [{ id, tongs? } | { slot: true }], nodes, gaveUp, rolls }. gaveUp: it reached
// `limit` boards first. `quick` (needs() uses it) adds quick plays when a short search runs out;
// rolls counts them. A win it finds is always a real win (its line is played again through
// pick() before it is returned); with gaveUp false, no win means none.
//
// For speed it plays on one board of its own, changed in place and changed back, not through
// pick(): the same rules, kept as counts. A board it remembers is the set of things still in the
// room, the open cubbies and how full they are, the basket's size and the helpers left. That is
// all that decides what can still happen: which things wait in the basket follows from them (every
// thing of a kind out of the room is in a filled cubby, an open one or the basket), and things in
// the basket go out by kind, so which one of a kind waits does not matter.
export function solve(st0, { tongs = 0, slot = 0, limit = 200000, quick = false } = {}) {
  const P = planFor(st0.level);
  const { n, K, kind, overS, overF, underS, underF, Q, qKind, qSize } = P;
  const O = st0.spots.length;
  // The board, as counts: in the room or not; how many things in the room rest on each (cover) and
  // lie under each (below); the room as bits for the remembered boards.
  const inRoom = new Uint8Array(n), cover = new Int32Array(n), below = new Int32Array(n);
  const W = (n + 15) >> 4, words = new Uint16Array(W);
  for (let i = 0; i < n; i++) if (st0.where[i] === ROOM) { inRoom[i] = 1; words[i >> 4] |= 1 << (i & 15); }
  for (let i = 0; i < n; i++) {
    if (!inRoom[i]) continue;
    for (let a = underS[i]; a < underS[i + 1]; a++) cover[underF[a]]++;
    for (let a = overS[i]; a < overS[i + 1]; a++) below[overF[a]]++;
  }
  const spotQ = new Int32Array(O), spotN = new Int32Array(O);
  st0.spots.forEach((c, s) => { spotQ[s] = c ? c.q : -1; spotN[s] = c ? c.n : 0; });
  const bask = new Int32Array(K);
  for (const id of st0.basket) bask[kind[id]]++;
  let next = st0.next, tidy = st0.tidy, slots = st0.slots, bLen = st0.basket.length;

  let roomHash = 0;
  for (let i = 0; i < n; i++) if (inRoom[i]) roomHash ^= P.zob[i];
  // The free things (in the room, nothing on them) as bits too, kept up as things leave and come
  // back, so a board's free things are found without looking at every thing.
  const FW = (n + 31) >> 5, freeW = new Int32Array(FW);
  for (let i = 0; i < n; i++) if (inRoom[i] && !cover[i]) freeW[i >> 5] |= 1 << (i & 31);
  const leave = id => {
    inRoom[id] = 0; words[id >> 4] ^= 1 << (id & 15); roomHash ^= P.zob[id];
    freeW[id >> 5] &= ~(1 << (id & 31));
    for (let a = underS[id]; a < underS[id + 1]; a++) { const j = underF[a]; if (--cover[j] === 0 && inRoom[j]) freeW[j >> 5] |= 1 << (j & 31); }
    for (let a = overS[id]; a < overS[id + 1]; a++) below[overF[a]]--;
  };
  const back = id => {
    inRoom[id] = 1; words[id >> 4] ^= 1 << (id & 15); roomHash ^= P.zob[id];
    for (let a = underS[id]; a < underS[id + 1]; a++) { const j = underF[a]; if (++cover[j] === 1) freeW[j >> 5] &= ~(1 << (j & 31)); }
    for (let a = overS[id]; a < overS[id + 1]; a++) below[overF[a]]++;
    if (!cover[id]) freeW[id >> 5] |= 1 << (id & 31);
  };
  // pick() and settle(), on the counts.
  const fitK = new Int32Array(K);
  const fitsNow = () => {
    fitK.fill(-1);
    for (let i = O - 1; i >= 0; i--) { const q = spotQ[i]; if (q >= 0 && spotN[i] < qSize[q]) fitK[qKind[q]] = i; }
  };
  const settle = s => {
    for (;;) {
      const q = spotQ[s];
      if (q < 0 || spotN[s] < qSize[q]) return;
      if (next >= Q) { spotQ[s] = -1; spotN[s] = 0; return; }
      const nq = next++, kk = qKind[nq], m = Math.min(bask[kk], qSize[nq]);
      spotQ[s] = nq; spotN[s] = m; bask[kk] -= m; bLen -= m; tidy += m;
    }
  };
  const take = id => {
    const k = kind[id];
    let s = -1;
    for (let i = 0; i < O; i++) { const q = spotQ[i]; if (q >= 0 && qKind[q] === k && spotN[i] < qSize[q]) { s = i; break; } }
    leave(id);
    if (s >= 0) { spotN[s]++; tidy++; settle(s); } else { bask[k]++; bLen++; }
  };
  // What a move changes besides the room, kept per depth and put back after.
  const F = 2 * O + K + 4, depthMax = n + slot + 2;
  const frames = new Int32Array(depthMax * F);
  const save = d => {
    let o = d * F;
    for (let i = 0; i < O; i++) { frames[o++] = spotQ[i]; frames[o++] = spotN[i]; }
    for (let k = 0; k < K; k++) frames[o++] = bask[k];
    frames[o++] = next; frames[o++] = tidy; frames[o++] = slots; frames[o] = bLen;
  };
  const restore = d => {
    let o = d * F;
    for (let i = 0; i < O; i++) { spotQ[i] = frames[o++]; spotN[i] = frames[o++]; }
    for (let k = 0; k < K; k++) bask[k] = frames[o++];
    next = frames[o++]; tidy = frames[o++]; slots = frames[o++]; bLen = frames[o];
  };

  // The boards seen, in a table of their own: each kept whole (as 16-bit words) and found by a
  // hash of it, so two boards are the same only when every word is. The room's part of the hash is
  // kept up as things leave and come back (a random number per thing, xor-ed in).
  const KL = W + 2 * O + 3, kbuf = new Uint16Array(KL);
  let tab = new Int32Array(1 << 13), store = new Uint16Array((1 << 11) * KL), count = 0;
  const hashOf = () => {
    let h = roomHash;
    for (let i = W; i < KL; i++) { h = Math.imul(h ^ kbuf[i], 0x01000193); h ^= h >>> 15; }
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return h ^ (h >>> 16);
  };
  const place = (t2, h, e) => {
    const mask = (t2.length >> 1) - 1;
    let p = h & mask;
    while (t2[2 * p + 1]) p = (p + 1) & mask;
    t2[2 * p] = h; t2[2 * p + 1] = e + 1;
  };
  // True when this board was seen before; else it is added.
  const seenBefore = () => {
    const h = hashOf(), mask = (tab.length >> 1) - 1;
    for (let p = h & mask; ; p = (p + 1) & mask) {
      const e = tab[2 * p + 1];
      if (!e) break;
      if (tab[2 * p] !== h) continue;
      let o = (e - 1) * KL, i = 0;
      while (i < KL && store[o] === kbuf[i]) { o++; i++; }
      if (i === KL) return true;
    }
    if (count * 4 >= tab.length) {
      const t2 = new Int32Array(tab.length * 2);
      for (let p = 0; p < tab.length; p += 2) if (tab[p + 1]) place(t2, tab[p], tab[p + 1] - 1);
      tab = t2;
    }
    if ((count + 1) * KL > store.length) { const s2 = new Uint16Array(store.length * 2); s2.set(store); store = s2; }
    store.set(kbuf, count * KL); place(tab, h, count); count++;
    return false;
  };
  const line = [];
  let nodes = 0, gaveUp = false;
  const at = new Int32Array(K), plain = new Int32Array(K).fill(-1);
  const opts = new Int32Array(depthMax * n), score = new Int32Array(depthMax * n);
  let lim = limit;
  const go = (d, t, s, top) => {
    if (top !== undefined) lim = top;
    if (tidy === n) return true;
    if (gaveUp) return false;
    for (let i = 0; i < W; i++) kbuf[i] = words[i];
    for (let i = 0; i < O; i++) { kbuf[W + 2 * i] = spotQ[i] + 1; kbuf[W + 2 * i + 1] = spotN[i]; }
    kbuf[W + 2 * O] = slots; kbuf[W + 2 * O + 1] = t; kbuf[W + 2 * O + 2] = s;
    if (seenBefore()) return false;
    if (++nodes > lim) { gaveUp = true; return false; }
    // How soon each kind's next cubby opens: open now = 0, none = 99.
    at.fill(-1);
    for (let i = 0; i < O; i++) if (spotQ[i] >= 0) at[qKind[spotQ[i]]] = 0;
    for (let q = next; q < Q; q++) if (at[qKind[q]] < 0) at[qKind[q]] = q - next + 1;
    fitsNow();
    const full = bLen >= slots;
    // Things that fit first, then those whose cubby opens soonest, then those that free the most
    // (in order of id when alike: a steady sort).
    const base = d * n;
    let cnt = 0;
    for (let w = 0; w < FW; w++) for (let bits = freeW[w]; bits; bits &= bits - 1) {
      const id = (w << 5) | (31 - Math.clz32(bits & -bits)); // the free things, in order of id
      const k = kind[id], fit = fitK[k] >= 0;
      if (!fit && full) continue;
      let frees = 0;
      if (below[id] === 0) { if (plain[k] === nodes) continue; plain[k] = nodes; }
      else for (let a = underS[id]; a < underS[id + 1]; a++) { const j = underF[a]; if (inRoom[j] && cover[j] === 1) frees++; }
      const sc = (fit ? 0 : 1000000) + (at[k] < 0 ? 99 : at[k]) * 1000 + (999 - frees);
      let p = base + cnt++;
      while (p > base && score[p - 1] > sc) { score[p] = score[p - 1]; opts[p] = opts[p - 1]; p--; }
      score[p] = sc; opts[p] = id;
    }
    for (let o = 0; o < cnt; o++) {
      const id = opts[base + o];
      save(d); take(id); line.push({ id });
      if (go(d + 1, t, s)) return true;
      line.pop(); restore(d); back(id);
    }
    // Then the helpers. +1 only with the basket full: a wider basket changes nothing until then. The
    // tongs on any covered thing they may take, full or not: taking one sooner can reach a cubby
    // before a free thing fills it, or basket a thing that rests on several.
    if (full && s > 0) {
      save(d); slots++; line.push({ slot: true });
      if (go(d + 1, t, s - 1)) return true;
      line.pop(); restore(d);
    }
    if (t > 0) {
      fitsNow();
      for (let id = 0; id < n; id++) {
        if (!inRoom[id] || !cover[id] || (full && fitK[kind[id]] < 0)) continue;
        save(d); take(id); line.push({ id, tongs: true });
        if (go(d + 1, t - 1, s)) return true;
        line.pop(); restore(d); back(id);
        fitsNow();
      }
    }
    return false;
  };
  // With `quick`, quick plays to the end: each pick by a rule of thumb with some luck (the luck
  // seeded from the board, so the same board gets the same answer). A play that tidies the room is
  // a win like any other (and is played again through pick() below). They spend at most a quarter
  // of `limit` in picks; the search after them still has all of `limit`.
  const moves = new Int32Array(depthMax);
  const digCost = new Float64Array(n), dig = new Int32Array(n), mark = new Int32Array(n);
  let stamp = 0;
  const roll = (rand, t, s) => {
    let d = 0;
    for (;;) {
      if (tidy === n) break;
      fitsNow();
      const full = bLen >= slots;
      let best = -1, bestSc = -1e9;
      // A thing that fits: one that something else rests on or that uncovers the most, first.
      for (let w = 0; w < FW; w++) for (let bits = freeW[w]; bits; bits &= bits - 1) {
        const id = (w << 5) | (31 - Math.clz32(bits & -bits));
        if (fitK[kind[id]] < 0) continue;
        let frees = 0;
        for (let a = underS[id]; a < underS[id + 1]; a++) { const j = underF[a]; if (inRoom[j] && cover[j] === 1) frees++; }
        const sc = (below[id] > 0 ? 40 : 0) + frees * 10 + rand() * ROLL_FIT;
        if (sc > bestSc) { bestSc = sc; best = id; }
      }
      // The move, coded: a thing's id, -1 for the +1, -2 - id for the tongs; NONE when there is none.
      let code = best >= 0 ? best : NONE;
      if (best < 0 && !full) {
        // Else into the basket: one that uncovers a thing that fits, of a kind whose cubby comes soon.
        at.fill(-1);
        for (let i = 0; i < O; i++) if (spotQ[i] >= 0) at[qKind[spotQ[i]]] = 0;
        for (let q = next; q < Q; q++) if (at[qKind[q]] < 0) at[qKind[q]] = q - next + 1;
        // The dig: for each covered thing that fits, the things above it, each costing a basket
        // slot (half for a kind whose cubby is next in line); a free one among them is worth the
        // cheapest dig it is part of.
        digCost.fill(1e9);
        for (let x = 0; x < n; x++) {
          if (!inRoom[x] || !cover[x] || fitK[kind[x]] < 0) continue;
          stamp++;
          let top = 0, cost = 0, sp = 0;
          for (let a = overS[x]; a < overS[x + 1]; a++) { const y = overF[a]; if (inRoom[y] && mark[y] !== stamp) { mark[y] = stamp; dig[sp++] = y; } }
          while (top < sp) {
            const y = dig[top++];
            cost += fitK[kind[y]] >= 0 ? 0 : at[kind[y]] === 1 ? 1 : 2;
            for (let a = overS[y]; a < overS[y + 1]; a++) { const z = overF[a]; if (inRoom[z] && mark[z] !== stamp) { mark[z] = stamp; dig[sp++] = z; } }
          }
          for (let i = 0; i < sp; i++) { const y = dig[i]; if (!cover[y] && cost < digCost[y]) digCost[y] = cost; }
        }
        for (let w = 0; w < FW; w++) for (let bits = freeW[w]; bits; bits &= bits - 1) {
          const id = (w << 5) | (31 - Math.clz32(bits & -bits));
          let frees = 0;
          for (let a = underS[id]; a < underS[id + 1]; a++) { const j = underF[a]; if (inRoom[j] && cover[j] === 1) frees++; }
          const k = kind[id];
          const sc = -Math.min(digCost[id], 60) * ROLL_DIG - (at[k] < 0 ? 99 : at[k]) * ROLL_AT + frees * ROLL_FREE + rand() * ROLL_LUCK;
          if (sc > bestSc) { bestSc = sc; best = id; }
        }
        if (best >= 0) code = best;
      } else if (best < 0) {
        if (s > 0) { code = -1; s--; } else if (t > 0) {
          // Stuck: the tongs on a covered thing that fits.
          for (let id = 0; id < n; id++) {
            if (!inRoom[id] || !cover[id] || fitK[kind[id]] < 0) continue;
            const sc = rand();
            if (sc > bestSc) { bestSc = sc; best = id; }
          }
          if (best >= 0) { code = -2 - best; t--; }
        }
      }
      if (code === NONE) break;
      save(d); moves[d++] = code;
      if (code === -1) slots++; else take(code >= 0 ? code : -2 - code);
    }
    const ok = tidy === n;
    // A win as minus one more than its length (a board already tidy is not searched, so never 0).
    if (ok) for (let i = 0; i < d; i++) { const c = moves[i]; line.push(c === -1 ? { slot: true } : c >= 0 ? { id: c } : { id: -2 - c, tongs: true }); }
    for (let i = d - 1; i >= 0; i--) { const c = moves[i]; restore(i); if (c !== -1) back(c >= 0 ? c : -2 - c); }
    return ok ? -1 - d : d;
  };
  // Without `quick`, the search alone. With it, a short search first: most boards it settles, one
  // way or the other, and then the answer is the full search's own. Only when it runs out do the
  // quick plays go, then the full search afresh. (The lamp searches without them: a quick play's
  // line is a win, but the search from the board after its first pick need not find the rest, so
  // the lamp's next pick could cost more helpers than the room needs.)
  const fresh = () => {
    if (count) { tab.fill(0); count = 0; }
    // plain[] is stamped with the node count, which starts again from 0.
    nodes = 0; gaveUp = false; line.length = 0; plain.fill(-1);
  };
  let win = go(0, tongs, slot, quick ? Math.min(limit, FIRST) : limit);
  let rolls = 0;
  if (quick && !win && gaveUp && limit > FIRST) {
    fresh();
    const rand = rng((roomHash ^ Math.imul(tidy + 1, 0x9e3779b1) ^ (slots << 8) ^ (tongs << 4) ^ slot) >>> 0);
    for (let steps = 0, cap = limit >> 2; steps < cap && !win;) {
      rolls++;
      const r = roll(rand, tongs, slot);
      if (r < 0) win = true;
      else if (r === 0) break; // no move at all from here: every quick play ends the same way
      else steps += r;
    }
    if (!win) win = go(0, tongs, slot, limit);
  }
  if (win) {
    // Played again through the rules themselves: a line that does not win is a fault here, never a lamp.
    let st = st0;
    for (const m of line) {
      const r = m.slot ? widenFor(st) : pick(m.tongs ? withTongs(st) : st, m.id, { tongs: !!m.tongs });
      if (!r) throw new Error('planner: its line breaks the rules');
      st = r.st;
    }
    if (!won(st)) throw new Error('planner: its line does not tidy the room');
  }
  return { win, line: win ? line.slice() : [], nodes, gaveUp, rolls };
}
const NONE = -1e9, FIRST = 3000, ROLL_FIT = 15, ROLL_DIG = 10, ROLL_AT = 3, ROLL_FREE = 2, ROLL_LUCK = 10;

// The level, laid out once for the planner: kinds as numbers, what rests on what as flat lists.
const plans = new WeakMap();
function planFor(level) {
  let p = plans.get(level);
  if (p) return p;
  const n = level.things.length;
  const names = new Map();
  for (const c of level.queue) if (!names.has(c.kind)) names.set(c.kind, names.size);
  for (const t of level.things) if (!names.has(t.kind)) names.set(t.kind, names.size);
  const flat = lists => {
    const s = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) s[i + 1] = s[i] + lists[i].length;
    const f = new Int32Array(s[n]);
    for (let i = 0; i < n; i++) f.set(lists[i], s[i]);
    return [s, f];
  };
  const [overS, overF] = flat(level.over), [underS, underF] = flat(level.under);
  const r = rng(0x5eed + n);
  p = {
    zob: Int32Array.from(level.things, () => (r() * 4294967296) | 0),
    n, K: names.size, kind: Int32Array.from(level.things, t => names.get(t.kind)), overS, overF, underS, underF,
    Q: level.queue.length, qKind: Int32Array.from(level.queue, c => names.get(c.kind)), qSize: Int32Array.from(level.queue, c => c.size),
  };
  plans.set(level, p);
  return p;
}

// The planner's helpers come from its own budget, not the level's: boards it makes carry a copy of
// the level that allows one more. Only its line leaves solve().
function widenFor(st) { return widen({ ...st, level: { ...st.level, helpers: { ...st.level.helpers, slot: st.used.slot + 1 } } }); }
function withTongs(st) { return { ...st, level: { ...st.level, helpers: { ...st.level.helpers, tongs: st.used.tongs + 1 } } }; }

// Every mix of up to `tongs` tongs and `slot` +1s, the fewest helpers first (at the same count, +1s
// before tongs): the order needs() and the lamp search them in.
export function mixes(tongs, slot) {
  const tries = [];
  for (let t = 0; t <= tongs; t++) for (let s = 0; s <= slot; s++) tries.push([t, s]);
  return tries.sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0]);
}

// The fewest helpers a level needs, by the planner: { tongs, slot, total, line, sure } or null when
// it finds no win even with all the level gives. sure: every smaller number of helpers was searched
// to the end with no win (false when a search gave up, so fewer might do).
export function needs(level, limit = 200000) {
  let sure = true;
  for (const [t, s] of mixes(level.helpers.tongs, level.helpers.slot)) {
    const r = solve(start(level), { tongs: t, slot: s, limit, quick: true });
    if (r.win) return { tongs: t, slot: s, total: t + s, line: r.line, sure };
    if (r.gaveUp) sure = false;
  }
  return null;
}

// The lamp: a pick that still wins from here with the helpers left, or, when the planner finds none
// within its budget, a free thing that fits, or else one whose cubby is next in line.
export function hint(st, limit = 30000) {
  // Every mix of the helpers left is tried, the fewest first (at the same count, +1s before tongs),
  // as needs() does. Searched with every helper at once, the planner tries the helpers inside the
  // first pick before it tries the next pick, so it could light a pick whose line spends two or
  // three helpers while another pick still tidies the room with one, or with none.
  const tongs = helpersLeft(st, 'tongs'), slot = helpersLeft(st, 'slot');
  // Every helper left is searched first: run to the end without a win, it proves the room lost from
  // here (fewer helpers win nothing more), so there is no pick to light and no smaller mix to search.
  const all = solve(st, { tongs, slot, limit });
  if (!all.win && !all.gaveUp) return null;
  // The line it found spends some of them: a mix with at least as many of each is already known to
  // win, so it is not searched again; its first pick is lit when the smaller mixes come to nothing.
  const spent = all.win && all.line.length ? [all.line.filter(m => m.tongs).length, all.line.filter(m => m.slot).length] : null;
  for (const [t, s] of mixes(tongs, slot)) {
    if (spent && t >= spent[0] && s >= spent[1]) return { ...all.line[0], sure: true };
    const r = t === tongs && s === slot ? all : solve(st, { tongs: t, slot: s, limit });
    if (r.win && r.line.length) return { ...r.line[0], sure: true };
  }
  if (!all.gaveUp) return null;
  const fr = freeThings(st);
  const fit = fr.find(id => fits(st, id));
  if (fit !== undefined) return { id: fit, sure: false };
  const nx = upNext(st);
  const soon = nx && fr.find(id => st.level.things[id].kind === nx.kind);
  if (soon !== undefined && soon !== null && !basketFull(st)) return { id: soon, sure: false };
  return null;
}

// ---- a game in play, with undo, kept and brought back ------------------------------------------

// The moves of a game are all a save needs: the board is dealt again from the level and the moves
// played on it. Each move is { id, tongs? } or { slot: true }; undos are counted on their own.
export class Game {
  constructor(level) {
    this.level = level;
    this.states = [start(level)];
    this.moves = [];
    this.undos = 0;
    this.lamps = 0;
  }
  get st() { return this.states[this.states.length - 1]; }
  // The helpers used so far, undos and lamps included (they are not part of the board).
  usedOf(name) {
    if (name === 'undo') return this.undos;
    if (name === 'lamp') return this.lamps;
    return this.st.used[name];
  }
  left(name) { return this.level.helpers[name] - this.usedOf(name); }
  play(move) {
    const r = move.slot ? (this.left('slot') > 0 ? widen(this.st) : null) : pick(this.st, move.id, { tongs: !!move.tongs });
    if (!r) return null;
    this.states.push(r.st);
    this.moves.push(move.slot ? { slot: true } : (move.tongs ? { id: move.id, tongs: true } : { id: move.id }));
    return r.events;
  }
  canUndo() { return this.moves.length > 0 && this.left('undo') > 0; }
  undo() {
    if (!this.canUndo()) return null;
    const move = this.moves.pop();
    this.states.pop();
    this.undos++;
    return move;
  }
  useLamp() {
    if (this.left('lamp') <= 0) return null;
    return this.spendLamp(hint(this.st));
  }
  // The lamp's answer for this board worked out elsewhere (js/lamp.js, off the page's thread): spent
  // as useLamp() spends it, so a lamp that lights nothing (null) is not spent.
  spendLamp(h) {
    if (this.left('lamp') <= 0 || !h) return null;
    this.lamps++;
    return h;
  }
  // A clean tidy: won with no helper at all.
  get clean() { return this.undos === 0 && this.lamps === 0 && this.st.used.tongs === 0 && this.st.used.slot === 0; }
  save(print) { return { rules: RULES, print, moves: this.moves, undos: this.undos, lamps: this.lamps }; }
  // Bring a save back. Anything wrong in it (another version of the level, a move that is not
  // allowed, numbers out of range) and it is turned down: null.
  static restore(level, data, print) {
    if (!data || typeof data !== 'object' || data.rules !== RULES || data.print !== print || !Array.isArray(data.moves)) return null;
    const g = new Game(level);
    const count = v => (Number.isInteger(v) && v >= 0 && v <= 99 ? v : null);
    const undos = count(data.undos), lamps = count(data.lamps);
    if (undos === null || lamps === null || undos > level.helpers.undo || lamps > level.helpers.lamp) return null;
    g.undos = undos; g.lamps = lamps;
    if (data.moves.length > level.things.length * 2 + 10) return null;
    for (const m of data.moves) {
      if (!m || typeof m !== 'object') return null;
      const move = m.slot === true ? { slot: true } : { id: m.id, tongs: m.tongs === true };
      if (!move.slot && !Number.isInteger(move.id)) return null;
      if (!g.play(move)) return null;
    }
    return g;
  }
}

// A level's fingerprint: what it deals. A save from a level dealt differently is turned down.
export function levelPrint(level) {
  let h = 2166136261 >>> 0;
  const feed = s => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
  feed(JSON.stringify([RULES, level.grid, level.open, level.basket, level.helpers, level.queue, level.things.map(t => [t.kind, t.x, t.z])]));
  return h.toString(36);
}
