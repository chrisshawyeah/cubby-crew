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

// Change RULES when a change here makes a saved game play out differently: saves carry it and an old
// one is turned down.
export const RULES = 1;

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

// Two things overlap, one resting on the other, when their squares (one cell, two half-cells across)
// share any part of the floor.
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
  const over = things.map(() => []), under = things.map(() => []);
  for (let j = 0; j < things.length; j++) for (let i = 0; i < j; i++) {
    if (overlaps(things[i], things[j])) { over[i].push(j); under[j].push(i); }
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
export const free = (st, id) => st.where[id] === ROOM && st.level.over[id].every(j => st.where[j] !== ROOM);
export const freeThings = st => st.level.things.filter(t => free(st, t.id)).map(t => t.id);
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
// Returns { win, line: [{ id, tongs? } | { slot: true }], nodes, gaveUp }. gaveUp: it reached
// `limit` boards first. A win it finds is always a real win; with gaveUp false, no win means none.
export function solve(st0, { tongs = 0, slot = 0, limit = 200000 } = {}) {
  const seen = new Set();
  const line = [];
  let nodes = 0, gaveUp = false;
  const key = (st, t, s) => `${st.where.join('')}|${st.spots.map(c => (c ? c.q + ':' + c.n : '-')).join(',')}|${st.slots}|${t}|${s}`;
  const soon = st => { // how soon each kind's next cubby opens: open now = 0
    const at = new Map();
    st.spots.forEach(c => { if (c) { const k = st.level.queue[c.q].kind; if (!at.has(k)) at.set(k, 0); } });
    for (let q = st.next; q < st.level.queue.length; q++) { const k = st.level.queue[q].kind; if (!at.has(k)) at.set(k, q - st.next + 1); }
    return at;
  };
  const things = st0.level.things;
  const step = (st, move, t, s) => {
    line.push(move);
    const r = move.slot ? widenFor(st) : pick(move.tongs ? withTongs(st) : st, move.id, { tongs: !!move.tongs });
    if (go(r.st, t, s)) return true;
    line.pop();
    return false;
  };
  const go = (st, t, s) => {
    if (won(st)) return true;
    if (gaveUp) return false;
    const fr = freeThings(st);
    const k = key(st, t, s);
    if (seen.has(k)) return false;
    seen.add(k);
    if (++nodes > limit) { gaveUp = true; return false; }
    const at = soon(st);
    const opts = [];
    const plain = new Set();
    const full = basketFull(st);
    for (const id of fr) {
      const fit = fits(st, id);
      if (!fit && full) continue;
      const below = st.level.under[id].some(j => st.where[j] === ROOM);
      if (!below) { const pk = things[id].kind; if (plain.has(pk)) continue; plain.add(pk); }
      const frees = below ? st.level.under[id].filter(j => st.where[j] === ROOM && st.level.over[j].every(o => o === id || st.where[o] !== ROOM)).length : 0;
      opts.push({ id, fit, frees, at: at.get(things[id].kind) ?? 99 });
    }
    // Things that fit first, then those whose cubby opens soonest, then those that free the most.
    opts.sort((a, b) => (b.fit - a.fit) || a.at - b.at || b.frees - a.frees);
    for (const o of opts) if (step(st, { id: o.id }, t, s)) return true;
    // Then the helpers. +1 only with the basket full: a wider basket changes nothing until then. The
    // tongs on any covered thing they may take, full or not: taking one sooner can reach a cubby
    // before a free thing fills it, or basket a thing that rests on several.
    if (full && s > 0 && step(st, { slot: true }, t, s - 1)) return true;
    if (t > 0) {
      for (const th of things) {
        if (st.where[th.id] !== ROOM || free(st, th.id) || (full && !fits(st, th.id))) continue;
        if (step(st, { id: th.id, tongs: true }, t - 1, s)) return true;
      }
    }
    return false;
  };
  const win = go(st0, tongs, slot);
  return { win, line: win ? line.slice() : [], nodes, gaveUp };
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
    const r = solve(start(level), { tongs: t, slot: s, limit });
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
  for (const [t, s] of mixes(tongs, slot)) {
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
    const h = hint(this.st);
    if (!h) return null;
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
