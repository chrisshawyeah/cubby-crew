import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { deal, needs, start, pick, widen, won } from '../js/logic.js';
import { KINDS, ROOMS } from '../js/models.js';
import { cellPixels, frame, reach, MIN_TAP } from '../js/view.js';
import { measure, misses, pct } from '../tools/players.mjs';

test('there are at least 10 levels, each with its room, its kinds and its helpers', () => {
  assert.ok(LEVELS.length >= 10);
  for (const spec of LEVELS) {
    assert.ok(ROOMS[spec.room], `${spec.name}: room ${spec.room}`);
    for (const k of spec.kinds) assert.ok(KINDS[k], `${spec.name}: kind ${k}`);
    assert.equal(new Set(spec.kinds).size, spec.kinds.length, `${spec.name}: a kind twice`);
    for (const h of ['lamp', 'undo', 'tongs', 'slot']) assert.ok(spec.helpers[h] >= 1, `${spec.name}: no ${h}`);
  }
});

test('within a level no two kinds share a main colour, so shape and colour both tell them apart', () => {
  for (const [kind, K] of Object.entries(KINDS)) {
    const vox = K.make(0);
    const share = vox.filter(v => v[3] === K.main).length / vox.length;
    assert.ok(share >= 0.25, `${kind} is only ${Math.round(share * 100)}% ${K.main}`);
  }
  for (const spec of LEVELS) {
    const seen = new Map();
    for (const k of spec.kinds) {
      const c = KINDS[k].main;
      assert.ok(!seen.has(c), `${spec.name}: ${k} and ${seen.get(c)} are both ${c}`);
      seen.set(c, k);
    }
  }
});

// The room's canvas at the three sizes verify/config.ts checks, measured in a browser (1 December
// 2026): a phone of 390 by 844, a laptop of 1280 by 800 and a short laptop of 1280 by 600.
const STAGES = { phone: [390, 515], laptop: [520, 471], 'short-laptop': [520, 309] };

test('every room, framed for its tallest stack, shows that stack whole at each size verify checks', () => {
  for (const spec of LEVELS) {
    const top = reach(deal(spec));
    for (const [id, [w, h]] of Object.entries(STAGES)) {
      const { halfH } = frame(w, h, spec.grid, top);
      assert.ok(halfH > top, `${spec.name} on the ${id}: the top cube at ${top.toFixed(2)}, the view's top at ${halfH.toFixed(2)}`);
    }
  }
});

test('on the phone every floor cell is at least 44 pixels across', () => {
  const [w, h] = STAGES.phone;
  for (const spec of LEVELS) {
    const px = cellPixels(w, h, spec.grid, reach(deal(spec)));
    assert.ok(px >= MIN_TAP, `${spec.name}: ${px.toFixed(1)} px`);
  }
});

// Each level, proven and measured as its line in js/levels.js says (see the top of that file).
for (const [i, spec] of LEVELS.entries()) {
  test(`level ${i + 1}, ${spec.name}: proven tidy without helpers, and as hard as its line says`, () => {
    const L = deal(spec);
    const n = needs(L);
    assert.ok(n, 'the planner finds a way to tidy it');
    assert.equal(n.total, spec.needs);
    // The planner's line, played on a fresh board, tidies the room.
    let st = start(L);
    for (const m of n.line) {
      const r = m.slot ? widen(st) : pick(st, m.id, { tongs: !!m.tongs });
      assert.ok(r, `move ${JSON.stringify(m)} is allowed`);
      st = r.st;
    }
    assert.ok(won(st));
    const m = measure(spec, 300);
    const miss = misses(spec, m);
    assert.deepEqual(miss, [], `reader ${pct(m.reader)}, helped ${pct(m.helped)}, random ${pct(m.random)}`);
  });
}

test('the curve: level 1 nearly always tidies, and from level 6 the reader mostly needs its helpers', () => {
  assert.ok(LEVELS[0].reader[0] >= 0.95);
  for (const spec of LEVELS.slice(5)) assert.ok(spec.helped[0] - spec.reader[1] >= -0.05 || spec.reader[1] <= 0.65, spec.name);
  // Helpers always make a level easier to tidy than without, in its bands.
  for (const spec of LEVELS) assert.ok(spec.helped[0] >= spec.reader[0], spec.name);
});
