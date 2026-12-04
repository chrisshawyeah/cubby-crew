import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { LEVELS } from '../js/levels.js';
import { deal } from '../js/logic.js';
import { KINDS } from '../js/models.js';
import { N, heights, rest, plan } from '../js/rest.js';

// The models are checked as js/toon.js draws them (their triangles), not as js/rest.js measures them,
// so a wrong shape, stretch or turn in rest.js shows up here as a thing floating or sunk.
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => next(s === 'three' ? ${JSON.stringify(new URL('../vendor/three.module.js', import.meta.url).href)} : s, c);`));
const { build } = await import('../js/toon.js');

const FINE = 64;          // columns a cell each way for the drawn models: finer than rest.js's own
const FLOAT = 0.03;       // the most a thing's bottom may stand above what holds it, in cells
const SINK = 0.02;        // the most a model may pass into the one under it (the drawn balls and
                          // rings have flat facets, a hair inside the round shapes rest.js measures)
const Q = Math.PI / 2;

// The drawn model's highest and lowest point in each fine column, from points spread over every
// triangle of its geometry at its turn.
const drawn = new Map();
function drawnHeights(kind, turn) {
  const key = kind + turn;
  if (drawn.has(key)) return drawn.get(key);
  const g = build(KINDS[kind].parts(), turn * Q), P = g.attributes.position.array, I = g.index.array;
  const top = new Float32Array(FINE * FINE).fill(-Infinity), bot = new Float32Array(FINE * FINE).fill(Infinity);
  const col = v => Math.max(0, Math.min(FINE - 1, Math.floor((v + 0.5) * FINE)));
  const put = (x, y, z) => { const i = col(z) * FINE + col(x); if (y > top[i]) top[i] = y; if (y < bot[i]) bot[i] = y; };
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const size = Math.max(Math.hypot(P[a] - P[b], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 2] - P[c + 2]), Math.hypot(P[b] - P[c], P[b + 2] - P[c + 2]));
    const n = Math.max(1, Math.ceil(size / (0.4 / FINE)));
    for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
      const wa = 1 - (u + v) / n, wb = u / n, wc = v / n;
      put(P[a] * wa + P[b] * wb + P[c] * wc, P[a + 1] * wa + P[b + 1] * wb + P[c + 1] * wc, P[a + 2] * wa + P[b + 2] * wb + P[c + 2] * wc);
    }
  }
  g.dispose();
  const out = { top, bot };
  drawn.set(key, out);
  return out;
}

// For each thing in the room: how far its drawn bottom stands above what holds it (the floor or a
// drawn top under it; the least over every column), and the most it passes into any model under it.
function check(L, y) {
  const half = FINE / 2, found = [];
  for (const t of L.things) {
    if (Number.isNaN(y[t.id])) continue;
    const me = drawnHeights(t.kind, t.turn);
    let gap = Infinity, sink = 0, on = 'the floor';
    for (const b of me.bot) gap = Math.min(gap, y[t.id] + b);
    sink = Math.max(sink, -gap);
    for (const j of L.under[t.id]) {
      if (Number.isNaN(y[j])) continue;
      const o = L.things[j], them = drawnHeights(o.kind, o.turn);
      const sx = (t.x - o.x) * half, sz = (t.z - o.z) * half;
      for (let k = Math.max(0, -sz); k < Math.min(FINE, FINE - sz); k++) for (let i = Math.max(0, -sx); i < Math.min(FINE, FINE - sx); i++) {
        const d = y[t.id] + me.bot[k * FINE + i] - (y[j] + them.top[(k + sz) * FINE + i + sx]);
        if (!Number.isFinite(d)) continue;
        if (d < gap) { gap = d; on = `${o.kind} ${j}`; }
        sink = Math.max(sink, -d);
      }
    }
    found.push({ id: t.id, kind: t.kind, gap, sink, on });
  }
  return found;
}

test('the height maps are measured from the drawn models: a ball is round, a book is flat', () => {
  const ball = heights('ball', 0), book = heights('book', 0);
  const mid = (N / 2) * N + N / 2, edge = (N / 2) * N + 2;
  assert.ok(ball.top[mid] - ball.top[edge] > 0.15, 'the ball\'s top is not lower at its side than at its middle');
  assert.ok(Math.abs(ball.bot[mid]) < 0.01, `the ball's bottom at its middle is at ${ball.bot[mid].toFixed(3)}`);
  // A book lies flat: its bottom is level over the middle of it (its rounded edges rise a little).
  let i0 = N, i1 = -1, k0 = N, k1 = -1;
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) if (Number.isFinite(book.bot[k * N + i])) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); k0 = Math.min(k0, k); k1 = Math.max(k1, k); }
  const inI = i => i >= i0 + (i1 - i0) * 0.2 && i <= i1 - (i1 - i0) * 0.2, inK = k => k >= k0 + (k1 - k0) * 0.2 && k <= k1 - (k1 - k0) * 0.2;
  const bots = [];
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) if (inI(i) && inK(k)) bots.push(book.bot[k * N + i]);
  assert.ok(bots.length > 50 && bots.every(Number.isFinite), 'the book has no middle');
  assert.ok(Math.max(...bots) - Math.min(...bots) < 0.005, `the book's bottom runs from ${Math.min(...bots).toFixed(3)} to ${Math.max(...bots).toFixed(3)} over its middle`);
  // A quarter turn turns the maps with the model.
  for (const kind of Object.keys(KINDS)) {
    const a = heights(kind, 0), b = heights(kind, 1);
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      // (x, z) turned a quarter is (z, -x): column (i, k) at turn 0 is column (k, N - 1 - i) at turn 1.
      assert.equal(b.top[(N - 1 - i) * N + k], a.top[k * N + i], `${kind}: turn 1 is not turn 0 turned`);
    }
  }
});

test('every thing in every level\'s deal rests: none floats and none sinks into another', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    const y = rest(L, () => true);
    for (const f of check(L, y)) {
      assert.ok(f.gap <= FLOAT, `${spec.name}: ${f.kind} ${f.id} floats ${f.gap.toFixed(3)} above ${f.on}`);
      assert.ok(f.sink <= SINK, `${spec.name}: ${f.kind} ${f.id} sinks ${f.sink.toFixed(3)} into what is under it`);
    }
  }
});

// A thing the rules say has something on it (shaded, and refused when tapped) shows it: each thing on
// it stands over it, its drawn model above this one's in some column, not beside it.
test('every thing with something resting on it has that thing over it in the drawn models', () => {
  const half = FINE / 2;
  for (const spec of LEVELS) {
    const L = deal(spec);
    const y = rest(L, () => true);
    for (const t of L.things) {
      const me = drawnHeights(t.kind, t.turn);
      for (const j of L.over[t.id]) {
        const o = L.things[j], them = drawnHeights(o.kind, o.turn);
        const sx = (t.x - o.x) * half, sz = (t.z - o.z) * half;
        let over = false;
        for (let k = Math.max(0, -sz); k < Math.min(FINE, FINE - sz) && !over; k++) for (let i = Math.max(0, -sx); i < Math.min(FINE, FINE - sx); i++) {
          const d = y[j] + them.bot[(k + sz) * FINE + i + sx] - (y[t.id] + me.top[k * FINE + i]);
          if (Number.isFinite(d) && d >= -SINK) { over = true; break; }
        }
        assert.ok(over, `${spec.name}: ${o.kind} ${j} is said to rest on ${t.kind} ${t.id} but is not over it`);
      }
    }
  }
});

test('when things under others go, the rest settle onto what is left, and rise again when they come back', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    const all = rest(L, () => true);
    // Every third thing taken (as the tongs and plain taps take them), each of the three thirds: a deal
    // can stack things whose ids share a third (the Playroom's does), and then nothing is
    // under what goes. Across the three, something must fall.
    let fell = 0;
    for (const skip of [1, 2, 0]) {
      const here = L.things.map(t => t.id % 3 !== skip);
      const y = rest(L, here);
      for (const t of L.things) if (!here[t.id]) assert.ok(Number.isNaN(y[t.id]), `${spec.name}: ${t.id} is gone but has a height`);
      for (const f of check(L, y)) {
        assert.ok(f.gap <= FLOAT, `${spec.name}, a third taken: ${f.kind} ${f.id} floats ${f.gap.toFixed(3)} above ${f.on}`);
        assert.ok(f.sink <= SINK, `${spec.name}, a third taken: ${f.kind} ${f.id} sinks ${f.sink.toFixed(3)}`);
        assert.ok(y[f.id] <= all[f.id] + 1e-9, `${spec.name}: ${f.kind} ${f.id} rose when things under it went`);
        if (y[f.id] < all[f.id] - 1e-6) fell++;
      }
    }
    if (L.things.length > 20) assert.ok(fell > 0, `${spec.name}: nothing fell when a third of the things went`);
    // Put back (undo), each stands where it stood.
    const back = rest(L, L.things.map(() => true));
    assert.deepEqual(back, all);
  }
});

test('the heights are worked out fast enough to run on every move', () => {
  const spec = LEVELS.reduce((a, b) => (deal(b).things.length > deal(a).things.length ? b : a));
  const L = deal(spec);
  plan(L);
  const here = new Uint8Array(L.things.length).fill(1), out = new Float64Array(L.things.length);
  const t0 = performance.now();
  for (let n = 0; n < 100; n++) { here[n % here.length] = n & 1; rest(L, here, out); }
  const each = (performance.now() - t0) / 100;
  assert.ok(each < 1, `${spec.name}: ${each.toFixed(3)} ms a move`);
});
