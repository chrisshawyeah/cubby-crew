import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deal, start, pick, widen, canPick, free, freeThings, fits, stuck, won, solve, needs, hint, Game, levelPrint, RULES, overlaps, upNext,
} from '../js/logic.js';
import { LEVELS } from '../js/levels.js';

// A level by hand: things bottom first ({ kind, x, z } in half-cells), the line of cubbies, and settings.
function make(things, queue, { open = 1, basket = 1, helpers = {} } = {}) {
  const ts = things.map((t, id) => ({ id, layer: 0, turn: 0, look: 0, ...t }));
  const over = ts.map(() => []), under = ts.map(() => []);
  for (let j = 0; j < ts.length; j++) for (let i = 0; i < j; i++) if (overlaps(ts[i], ts[j])) { over[i].push(j); under[j].push(i); }
  return { name: 'test', seed: 0, grid: [8, 8], things: ts, over, under, queue, open, basket, helpers: { lamp: 3, undo: 3, tongs: 0, slot: 0, ...helpers } };
}

// The trap that broke the first planner: taking a free thing that fits is not always safe. x and y
// are both books and fit the open books cubby (room for one). y rests on w, the plant, with v, the
// ball, beside it. Taking x first sends y to the one-slot basket, and v has nowhere to go: stuck.
// Taking y first frees w, the plant cubby opens the second books cubby for x, and it all goes away.
const trap = () => make(
  [{ kind: 'plant', x: 2, z: 0 }, { kind: 'book', x: 1, z: 0 }, { kind: 'ball', x: 3, z: 0 }, { kind: 'book', x: 8, z: 0 }],
  [{ kind: 'book', size: 1 }, { kind: 'plant', size: 1 }, { kind: 'book', size: 1 }, { kind: 'ball', size: 1 }],
);

test('a deal is the same every time for a seed, and another seed deals another room', () => {
  const a = deal(LEVELS[5]), b = deal(LEVELS[5]), c = deal({ ...LEVELS[5], seed: LEVELS[5].seed + 1 });
  assert.deepEqual(a.things, b.things);
  assert.deepEqual(a.queue, b.queue);
  assert.notDeepEqual(a.things.map(t => [t.x, t.z, t.kind]), c.things.map(t => [t.x, t.z, t.kind]));
});

test('every level deals as many things of a kind as its cubbies of that kind hold, inside the floor, stacks no taller than its layers', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    const want = {}, got = {};
    for (const c of L.queue) want[c.kind] = (want[c.kind] || 0) + c.size;
    for (const t of L.things) got[t.kind] = (got[t.kind] || 0) + 1;
    assert.deepEqual(got, want, spec.name);
    const [W, D] = spec.grid;
    for (const t of L.things) {
      assert.ok(t.x >= 0 && t.z >= 0 && t.x <= W * 2 - 2 && t.z <= D * 2 - 2, `${spec.name}: thing ${t.id} off the floor`);
      assert.ok(t.layer < spec.layers, `${spec.name}: thing ${t.id} too high`);
      for (const [kx, kz] of spec.keep || []) assert.ok(!overlaps(t, { x: kx * 2, z: kz * 2 }), `${spec.name}: thing ${t.id} on the furniture`);
    }
  }
});

test('resting is both ways round: a thing is on another exactly when it is later and they overlap', () => {
  const L = deal(LEVELS[8]);
  for (const t of L.things) {
    for (const j of L.over[t.id]) { assert.ok(j > t.id); assert.ok(L.under[j].includes(t.id)); assert.ok(overlaps(t, L.things[j])); }
    for (const o of L.things) if (o.id > t.id && overlaps(t, o)) assert.ok(L.over[t.id].includes(o.id));
  }
});

test('never two cubbies of one kind side by side on the shelf at the start, nor right behind each other in line', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    for (let q = 1; q < L.queue.length; q++) {
      const near = L.queue.slice(Math.max(0, q - L.open + 1), q).map(c => c.kind);
      // A line can run out of other kinds near its end; elsewhere it never repeats inside the window.
      if (q < L.queue.length - L.open) assert.ok(!near.includes(L.queue[q].kind), `${spec.name}: cubby ${q}`);
    }
  }
});

test('a free thing that fits goes into its cubby; one that does not goes to the basket', () => {
  const L = trap();
  let st = start(L);
  assert.deepEqual(freeThings(st).sort(), [1, 2, 3]);
  assert.ok(!free(st, 0));
  const r = pick(st, 1);
  assert.deepEqual(r.events.map(e => e.t), ['cubby', 'filled', 'opened']);
  st = r.st;
  assert.equal(st.tidy, 1);
  assert.equal(L.queue[st.spots[0].q].kind, 'plant');
  const r2 = pick(st, 2);
  assert.deepEqual(r2.events.map(e => e.t), ['basket']);
  assert.deepEqual(r2.st.basket, [2]);
});

test('a covered thing cannot be picked, a full basket takes nothing more, and the tongs reach under', () => {
  const L = trap();
  L.helpers.tongs = 1;
  const st = start(L);
  assert.deepEqual(canPick(st, 0), { ok: false, why: 'covered' });
  const t = pick(st, 0, { tongs: true });
  assert.ok(t, 'tongs pick a covered thing');
  assert.equal(t.st.used.tongs, 1);
  assert.equal(t.st.where[0], 1, 'the plant had no open cubby, so it went to the basket');
  assert.deepEqual(canPick(t.st, 2), { ok: false, why: 'full' });
  assert.deepEqual(canPick(t.st, 1, { tongs: true }), { ok: false, why: 'no-tongs' });
});

test('a cubby that fills opens the next, which takes its kind out of the basket, and the room is won', () => {
  const L = trap();
  let st = start(L);
  for (const id of [1, 2]) st = pick(st, id).st; // book in, ball to the basket
  const r = pick(st, 0);                            // plant fills its cubby; the second books cubby opens
  assert.deepEqual(r.events.map(e => e.t), ['cubby', 'filled', 'opened']);
  const end = pick(r.st, 3);                        // the last book; the ball cubby opens and takes the ball
  assert.deepEqual(end.events.map(e => e.t), ['cubby', 'filled', 'opened', 'pulled', 'filled', 'opened', 'won']);
  assert.ok(won(end.st));
  assert.equal(upNext(end.st), null);
});

test('stuck: the basket full and nothing free fits', () => {
  const L = trap();
  let st = start(L);
  st = pick(st, 3).st; // the wrong book first
  st = pick(st, 1).st; // the other book waits in the basket
  assert.ok(stuck(st));
  assert.ok(!fits(st, 2));
});

test('the planner finds the way through the trap that greedy picking falls into, and proves the wrong start lost', () => {
  const L = trap();
  const r = solve(start(L));
  assert.ok(r.win);
  assert.equal(r.line[0].id, 1, 'it starts with the book that frees the plant');
  const wrong = solve(pick(start(L), 3).st);
  assert.ok(!wrong.win && !wrong.gaveUp, 'after the wrong book there is no way through');
  const n = needs(L);
  assert.equal(n.total, 0);
  assert.ok(n.sure);
});

test('the planner uses +1 when it has to, and only then', () => {
  const L = trap();
  L.helpers.slot = 1;
  const st = pick(pick(start(L), 3).st, 1).st; // stuck after the wrong book
  assert.ok(!solve(st).win);
  const r = solve(st, { slot: 1 });
  assert.ok(r.win);
  assert.deepEqual(r.line[0], { slot: true });
  const w = widen(st);
  assert.equal(w.st.slots, 2);
  assert.equal(widen(w.st), null, 'only as many +1s as the level gives');
});

test('the lamp lights a pick from which the room can still be tidied', () => {
  const L = trap();
  const h = hint(start(L));
  assert.equal(h.id, 1);
  assert.ok(h.sure);
});

test('a game undoes, saves and comes back exactly; a save from another level or rules is turned down', () => {
  const spec = LEVELS[3], L = deal(spec), print = levelPrint(L);
  const g = new Game(L);
  const line = needs(L).line;
  for (const m of line.slice(0, 6)) assert.ok(g.play(m));
  const before = g.st;
  assert.ok(g.play(line[6]));
  assert.ok(g.undo());
  assert.deepEqual([...g.st.where], [...before.where]);
  assert.equal(g.undos, 1);
  const data = JSON.parse(JSON.stringify(g.save(print)));
  const back = Game.restore(L, data, print);
  assert.deepEqual([...back.st.where], [...g.st.where]);
  assert.deepEqual(back.st.basket, g.st.basket);
  assert.equal(back.undos, 1);
  assert.equal(Game.restore(L, data, 'other'), null);
  assert.equal(Game.restore(L, { ...data, rules: RULES + 1 }, print), null);
  assert.equal(Game.restore(L, { ...data, moves: [{ id: 99999 }] }, print), null);
  assert.equal(Game.restore(L, { ...data, undos: -1 }, print), null);
  assert.equal(Game.restore(L, 'junk', print), null);
  for (let k = 0; k < L.helpers.undo - 1; k++) { g.play(line[g.moves.length]); g.undo(); }
  assert.ok(!g.canUndo(), 'no more undos than the level gives');
});

test('a clean tidy is one with no helper at all', () => {
  const L = trap();
  const g = new Game(L);
  for (const m of solve(start(L)).line) g.play(m);
  assert.ok(won(g.st));
  assert.ok(g.clean);
  const g2 = new Game(L);
  g2.useLamp();
  assert.ok(!g2.clean);
});
