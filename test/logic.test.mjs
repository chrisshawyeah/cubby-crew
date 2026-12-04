import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  deal, start, pick, widen, canPick, free, freeThings, fits, stuck, won, solve, needs, hint, Game, levelPrint, RULES, overlaps, upNext,
  helpersLeft, basketFull, rng, mixes,
} from '../js/logic.js';
import { LEVELS } from '../js/levels.js';
import { meets } from '../js/rest.js';
import { play, misses, rate } from '../tools/players.mjs';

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

test('resting is both ways round: a thing is on another exactly when it is later, they overlap and their models meet', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    for (const t of L.things) {
      for (const j of L.over[t.id]) {
        assert.ok(j > t.id); assert.ok(L.under[j].includes(t.id)); assert.ok(overlaps(t, L.things[j])); assert.ok(meets(L.things[j], t));
      }
      for (const o of L.things) if (o.id > t.id && overlaps(t, o) && meets(o, t)) assert.ok(L.over[t.id].includes(o.id), `${spec.name}: ${o.id} on ${t.id}`);
    }
  }
  // Two bottles whose squares overlap only at a corner do not meet (their thin shapes miss); stacked, they do.
  const bottle = (x, z) => ({ kind: 'bottle', turn: 0, x, z });
  assert.ok(overlaps(bottle(0, 0), bottle(1, 1)) && !meets(bottle(1, 1), bottle(0, 0)));
  assert.ok(meets(bottle(0, 0), bottle(0, 0)));
});

test('never two cubbies of one kind side by side on the shelf at the start, nor right behind each other in line', () => {
  for (const spec of LEVELS) {
    const L = deal(spec);
    for (let q = 1; q < L.queue.length; q++) {
      const near = L.queue.slice(Math.max(0, q - L.open + 1), q).map(c => c.kind);
      // The shelf at the start never repeats a kind. Further on, a line can run out of other kinds near
      // its end; elsewhere it never repeats inside the window.
      if (q < Math.max(L.open, L.queue.length - L.open)) assert.ok(!near.includes(L.queue[q].kind), `${spec.name}: cubby ${q}`);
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

// A line of moves from the start, played on a fresh board: does it tidy the room?
const tidies = (L, line) => {
  let st = start(L);
  for (const m of line) { const r = m.slot ? widen(st) : pick(st, m.id, { tongs: !!m.tongs }); if (!r) return false; st = r.st; }
  return won(st);
};

test('the planner tries the tongs before the basket is full, and on a covered thing that goes to the basket', () => {
  // The second ball rests on the book and the plant, the first ball on it. Taking the free ball fills
  // the one-slot basket and nothing can follow. The tongs on the second ball, while the basket is
  // still empty, basket it and free the book and the plant; the ball cubby then takes both balls.
  const L = make(
    [{ kind: 'book', x: 0, z: 0 }, { kind: 'plant', x: 0, z: 2 }, { kind: 'ball', x: 1, z: 1 }, { kind: 'ball', x: 2, z: 1 }],
    [{ kind: 'book', size: 1 }, { kind: 'plant', size: 1 }, { kind: 'ball', size: 2 }],
    { helpers: { tongs: 1 } },
  );
  const r = solve(start(L), { tongs: 1 });
  assert.ok(r.win && !r.gaveUp);
  assert.deepEqual(r.line[0], { id: 2, tongs: true });
  assert.ok(tidies(L, r.line));
  assert.equal(needs(L).total, 1);
});

test('the planner tries every order when two cubbies of one kind can be open at once', () => {
  // Three books lie under a plant under a ball; an apple and a book lie free. The apple first fills its
  // cubby and opens the three-book cubby left of the one-book cubby, so the free book goes there and
  // the one-book cubby never fills: stuck. The book first fills the one-book cubby, then the apple
  // opens the plant cubby and it all goes away, with no helper.
  const L = make(
    [{ kind: 'book', x: 0, z: 0 }, { kind: 'book', x: 0, z: 0 }, { kind: 'book', x: 0, z: 0 }, { kind: 'plant', x: 0, z: 0 }, { kind: 'ball', x: 0, z: 0 },
      { kind: 'apple', x: 6, z: 0 }, { kind: 'book', x: 9, z: 0 }],
    [{ kind: 'apple', size: 1 }, { kind: 'book', size: 1 }, { kind: 'book', size: 3 }, { kind: 'plant', size: 1 }, { kind: 'ball', size: 1 }],
    { open: 2 },
  );
  const r = solve(start(L));
  assert.ok(r.win);
  assert.ok(tidies(L, r.line));
  assert.equal(needs(L)?.total, 0);
});

test('the lamp lights nothing, and is not spent, on a room the planner has proven lost', () => {
  const L = trap();
  const g = new Game(L);
  g.play({ id: 3 }); // the wrong book: no way through from here (see the planner test above)
  assert.equal(hint(g.st), null);
  assert.equal(g.useLamp(), null);
  assert.equal(g.lamps, 0);
});

test('the helped test player spends a lamp only when it lights something, as the game does', () => {
  // The apple lies under the book and the ball, and the one-slot basket takes only one of them: lost
  // from the start, so the lamp lights nothing.
  const L = make(
    [{ kind: 'apple', x: 2, z: 0 }, { kind: 'book', x: 1, z: 0 }, { kind: 'ball', x: 3, z: 0 }],
    [{ kind: 'apple', size: 1 }, { kind: 'book', size: 1 }, { kind: 'ball', size: 1 }],
  );
  assert.deepEqual(play(L, 'reader', 1, true), { win: false, helpers: 0 });
});

// The fewest helpers that still tidy the room from a board (each mix of those left, fewest first),
// or null when none does.
function fewest(st) {
  for (const [t, s] of mixes(helpersLeft(st, 'tongs'), helpersLeft(st, 'slot'))) if (solve(st, { tongs: t, slot: s, limit: 60000 }).win) return t + s;
  return null;
}

test('once the room needs helpers, the lamp lights a pick that keeps to the fewest of them', () => {
  // A hasty player on the rooms with two tongs and a +1 mostly takes a thing that fits, else any
  // free thing, by its own luck, for as many picks as the room has things (in a room dug gently from
  // the top, the boards that need a helper may come late). On each of its first three boards that
  // cannot be tidied without a helper, the pick the lamp lights, with the helper it spends, must leave a room that the fewest
  // helpers still tidy. Searched with every helper at once, the old lamp spent more on 6 of these
  // plays (levels 9, 11 and 12), and on levels 10 and 12 in the review that found it.
  let checked = 0;
  const bad = [];
  for (const n of [9, 10, 11, 12]) {
    const level = deal(LEVELS[n - 1]);
    for (let seed = 1; seed <= 20; seed++) {
      const r = rng(seed * 31 + n);
      let st = start(level), seen = 0;
      for (let k = 0; k < level.things.length && !won(st) && seen < 3; k++) {
        if (!solve(st, { limit: 60000 }).win) {
          const least = fewest(st);
          if (least === null) break;
          const h = hint(st);
          assert.ok(h && h.sure, `level ${n}, play ${seed}: no sure pick lit on a room the helpers still tidy`);
          const next = h.slot ? widen(st) : pick(st, h.id, { tongs: !!h.tongs });
          const spent = next.st.used.tongs + next.st.used.slot - st.used.tongs - st.used.slot;
          // A pick that leaves a room no helpers tidy is wrong too (null would count as 0 in the sum).
          const after = fewest(next.st);
          if (after === null || after + spent !== least) bad.push(`level ${n}, play ${seed}, pick ${k}`);
          checked++; seen++;
        }
        const fr = freeThings(st), fit = fr.filter(id => fits(st, id));
        const pool = fit.length && r() < 0.7 ? fit : basketFull(st) ? fit : fr;
        if (!pool.length) break;
        st = pick(st, pool[Math.floor(r() * pool.length)]).st;
      }
    }
  }
  assert.ok(checked >= 60, `only ${checked} boards needed helpers`);
  assert.deepEqual(bad, [], 'the lit pick spends more helpers than the room needs');
});

test('the helped test player counts the tongs a lamp lights as a helper of its own', () => {
  // The tongs-first room above: the one-slot basket is always at its last slot, so each of the three
  // lamps is lit, and the first lights the tongs on the covered ball. Three lamps and the tongs: four.
  const L = make(
    [{ kind: 'book', x: 0, z: 0 }, { kind: 'plant', x: 0, z: 2 }, { kind: 'ball', x: 1, z: 1 }, { kind: 'ball', x: 2, z: 1 }],
    [{ kind: 'book', size: 1 }, { kind: 'plant', size: 1 }, { kind: 'ball', size: 2 }],
    { helpers: { tongs: 1 } },
  );
  assert.deepEqual(hint(start(L)), { id: 2, tongs: true, sure: true });
  assert.deepEqual(play(L, 'reader', 1, true), { win: true, helpers: 4 });
});

test('the seed picker turns down a level it does not have, and reads --upto N as a count, not a level', () => {
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools/pick-seeds.mjs', import.meta.url)), ...a], { encoding: 'utf8', timeout: 60000 });
  const bad = run('99');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /usage:/);
  const two = run('1', '--list', '--upto', '2');
  assert.equal(two.status, 0);
  assert.match(two.stdout, /^level 1: \d seeds pass$/m);
  assert.doesNotMatch(two.stdout, /^level 2/m);
});

test('the seed picker turns down flags and values it does not take, stops on a broken try, and writes only seeds it can place', () => {
  // On a copy of the tool and the files it reads (every tool, as the picker may use the others), so
  // even a picker that writes when it should not leaves the real js/levels.js alone.
  const dir = mkdtempSync(join(tmpdir(), 'pick-seeds-'));
  const tools = readdirSync(new URL('../tools/', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => `tools/${f}`);
  for (const f of ['package.json', 'js/logic.js', 'js/rest.js', 'js/models.js', 'js/levels.js', ...tools]) {
    mkdirSync(join(dir, dirname(f)), { recursive: true });
    copyFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), join(dir, f));
  }
  const levels = join(dir, 'js/levels.js'), was = readFileSync(levels, 'utf8');
  const run = (...a) => spawnSync(process.execPath, [join(dir, 'tools/pick-seeds.mjs'), ...a], { encoding: 'utf8', timeout: 60000 });
  try {
    for (const a of [['1', '--write=false'], ['1', '--upto='], ['1', '--set', '{}'], ['1', '--set=[]']]) {
      const r = run(...a);
      assert.equal(r.status, 2, a.join(' '));
      assert.match(r.stderr, /usage:/, a.join(' '));
    }
    assert.equal(readFileSync(levels, 'utf8'), was, '--write=false writes nothing');
    // Every deal of this one throws: that is an error to show, not "no seed passes".
    assert.notEqual(run('1', '--set={"kinds":null}', '--upto', '1').status, 0);
    // Level 1 written "seed: 1}" leaves 11 such lines for 12 levels: the first is level 2's, not 1's.
    // (Level 1, whose seed 1 passes, so the picker gets as far as writing.)
    writeFileSync(levels, was.replace('seed: 1 }', 'seed: 1}'));
    const r = run('1', '--write', '--upto', '1');
    assert.notEqual(r.status, 0);
    assert.equal(readFileSync(levels, 'utf8'), was.replace('seed: 1 }', 'seed: 1}'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the difficulty tool turns down a level it does not have and no plays, and a rate that is not a number misses', () => {
  const run = (a, plays) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools/difficulty.mjs', import.meta.url)), a],
    { encoding: 'utf8', timeout: 60000, env: { ...process.env, PLAYS: plays } });
  for (const [a, plays] of [['99', '300'], ['1', '0'], ['1', 'abc']]) {
    const r = run(a, plays);
    assert.equal(r.status, 2, `${a} PLAYS=${plays}`);
    assert.match(r.stderr, /usage:/);
  }
  const spec = LEVELS[0];
  assert.deepEqual(misses(spec, { needs: spec.needs, sure: true, reader: NaN, helped: NaN }), [
    `reader NaN% outside ${Math.round(spec.reader[0] * 100)}%-${Math.round(spec.reader[1] * 100)}%`,
    `helped NaN% outside ${Math.round(spec.helped[0] * 100)}%-${Math.round(spec.helped[1] * 100)}%`,
  ]);
});

test('the planner finds the fewest helpers among every mix the level gives', () => {
  // Two +1s tidy this room and no fewer helpers do; two tongs and a +1 tidy it too, so trying that mix
  // before two +1s would count three.
  const a = make(
    [{ kind: 'c', x: 1, z: 1 }, { kind: 'b', x: 3, z: 1 }, { kind: 'b', x: 1, z: 1 }, { kind: 'd', x: 2, z: 1 }, { kind: 'a', x: 3, z: 2 }, { kind: 'd', x: 1, z: 0 }, { kind: 'c', x: 1, z: 1 }],
    [{ kind: 'a', size: 1 }, { kind: 'b', size: 2 }, { kind: 'c', size: 2 }, { kind: 'd', size: 2 }],
    { helpers: { tongs: 2, slot: 2 } },
  );
  const n = needs(a);
  assert.deepEqual([n.tongs, n.slot, n.total, n.sure], [0, 2, 2, true]);
  // Four things rest on the first, the basket takes one, and there are no tongs: it takes three +1s.
  const b = make(
    [{ kind: 'a', x: 2, z: 2 }, { kind: 'b', x: 1, z: 2 }, { kind: 'c', x: 3, z: 2 }, { kind: 'd', x: 2, z: 1 }, { kind: 'e', x: 2, z: 3 }],
    ['a', 'b', 'c', 'd', 'e'].map(kind => ({ kind, size: 1 })),
    { helpers: { slot: 3 } },
  );
  assert.equal(needs(b)?.total, 3);
});

test('tongs on a free thing are not spent: nothing rests on it', () => {
  const L = trap();
  L.helpers.tongs = 1;
  const r = pick(start(L), 3, { tongs: true }); // the far book, free
  assert.equal(r.st.used.tongs, 0);
  assert.ok(pick(r.st, 0, { tongs: true }), 'the tongs are still there for a covered thing');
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

test('every line the planner finds wins when played through the rules, the quick plays too', () => {
  // Boards along a hasty player's games on three levels, and on deep, crowded rooms of the test's own
  // (so the quick plays, which only a search that runs out tries, are met whatever the levels
  // become); the planner searches each with the helpers left, and its line is played again here
  // through pick() and widen(), as a player would.
  const deep = { name: 'Deep', kinds: ['rocket', 'car', 'teddy', 'crayon', 'gift', 'book', 'ball', 'block'], per: 6, size: [3, 4],
    open: 3, basket: 5, grid: [11, 10], piles: 12, layers: 4, flip: 0.85, mess: 0.3, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, seed: 14 };
  const rooms = [LEVELS[5], LEVELS[8], LEVELS[11], deep, { ...deep, seed: 15 }, { ...deep, flip: 0.8, seed: 22 }];
  const replay = (st, line) => {
    for (const m of line) {
      const r = m.slot ? widen(st) : pick(st, m.id, { tongs: !!m.tongs });
      if (!r) return false;
      st = r.st;
    }
    return won(st);
  };
  let wins = 0, quick = 0;
  const bad = [];
  for (const [n, spec] of rooms.entries()) {
    for (let seed = 1; seed <= 4; seed++) {
      const r = rng(seed * 101 + n);
      let st = start(deal(spec));
      for (let k = 0; k < 40 && !won(st); k++) {
        if (k % 10 === 0) {
          const res = solve(st, { tongs: helpersLeft(st, 'tongs'), slot: helpersLeft(st, 'slot'), limit: 8000, quick: true });
          if (res.win) { wins++; if (res.rolls) quick++; if (!replay(st, res.line)) bad.push(`${spec.name}, play ${seed}, pick ${k}`); }
        }
        const fr = freeThings(st), fit = fr.filter(id => fits(st, id));
        const pool = fit.length ? fit : basketFull(st) ? [] : fr;
        if (!pool.length) break;
        st = pick(st, pool[Math.floor(r() * pool.length)]).st;
      }
    }
  }
  assert.deepEqual(bad, [], 'a line that does not win');
  assert.ok(wins >= 20 && quick >= 3, `only ${wins} wins, ${quick} by quick plays`);
});

test('the lamp worker (js/lamp.js) answers as hint() does, for a level and boards sent as messages', async () => {
  // The worker's side, without a browser: `self` stands in for the worker's global, and each
  // message goes through structuredClone as postMessage would send it.
  const out = [];
  const prev = globalThis.self;
  globalThis.self = { postMessage: m => out.push(structuredClone(m)) };
  try {
    await import('../js/lamp.js');
    const send = m => globalThis.self.onmessage({ data: structuredClone(m) });
    const level = deal(LEVELS[5]);
    send({ type: 'hint', ask: 0, board: {} });
    assert.equal(out.pop().type, 'error', 'a board before its level');
    send({ type: 'level', level });
    const r = rng(7);
    let st = start(level);
    for (let k = 1; k <= 4 && !won(st); k++) {
      for (let i = 0; i < 8; i++) {
        const fr = freeThings(st).filter(id => fits(st, id) || !basketFull(st));
        if (!fr.length) break;
        st = pick(st, fr[Math.floor(r() * fr.length)]).st;
      }
      const { level: _, ...board } = st;
      send({ type: 'hint', ask: k, board });
      assert.deepEqual(out.pop(), { type: 'hint', ask: k, hint: hint(st) });
    }
  } finally {
    globalThis.self = prev;
  }
});

test('helped plays shared among threads win the same share as on one', () => {
  let some = 0;
  for (const n of [3, 4, 6]) {
    const level = deal(LEVELS[n - 1]);
    const one = rate(level, 'reader', 30, true, 1), three = rate(level, 'reader', 30, true, 3);
    assert.equal(three, one, `level ${n}`);
    if (one > 0) some++;
  }
  assert.ok(some > 0, 'every share was 0: nothing to compare');
});

test('a lamp answered elsewhere is spent as useLamp() spends it', () => {
  const g = new Game(deal(LEVELS[0]));
  assert.equal(g.spendLamp(null), null);
  assert.equal(g.lamps, 0, 'nothing lit, nothing spent');
  const h = hint(g.st);
  assert.deepEqual(g.spendLamp(h), h);
  assert.equal(g.lamps, 1);
  for (let k = 0; k < 5; k++) g.spendLamp(h);
  assert.equal(g.left('lamp'), 0);
  assert.equal(g.spendLamp(h), null, 'none left');
});
