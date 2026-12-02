import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { LEVELS } from '../js/levels.js';
import { deal, needs, start, pick, widen, won } from '../js/logic.js';
import { KINDS, ROOMS, partsBox } from '../js/models.js';
import { cellPixels, reach, LIFT, MIN_TAP, V } from '../js/view.js';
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
  // A kind's main colour covers at least a quarter of its model, counted by the size of each part's box.
  for (const [kind, K] of Object.entries(KINDS)) {
    const size = part => { const b = partsBox([part]); return (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0); };
    const parts = K.parts();
    const all = parts.reduce((a, p) => a + size(p), 0);
    const share = parts.filter(p => p.c === K.main).reduce((a, p) => a + size(p), 0) / all;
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

// The room's canvas at the three sizes verify/config.ts checks, measured in a browser (2 December
// 2026, with the cartoon look's taller bars): a phone of 390 by 844, a laptop of 1280 by 800 and a
// short laptop of 1280 by 600.
const STAGES = { phone: [390, 511], laptop: [520, 432], 'short-laptop': [520, 283] };

// js/render.js imports three.js by its bare name, as the page's import map gives it; here that name
// points at the vendored copy, so the room's own camera and taps can be checked without a browser.
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => next(s === 'three' ? ${JSON.stringify(new URL('../vendor/three.module.js', import.meta.url).href)} : s, c);`));
const THREE = await import('three');
const { Stage } = await import('../js/render.js');
const { lights } = await import('../js/toon.js');

// A dealt room as js/render.js builds it on a canvas of w by h pixels, with its own camera, framing,
// sun, materials and models; only the WebGL drawing is left out (Node has none), and nothing here needs it.
function room(spec, [w, h]) {
  const s = Object.create(Stage.prototype);
  Object.assign(s, {
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) }, w, h,
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50), raycaster: new THREE.Raycaster(),
    world: new THREE.Group(), sun: lights(new THREE.Scene()),
    shadow: new THREE.Mesh(), yaw: Math.PI / 4, glowId: -1, glowUntil: 0, shakes: new Map(), time: 0,
  });
  const L = deal(spec);
  s.setLevel(L, spec, start(L));
  return s;
}

// The top corners of each thing's box are projected through the stage's real camera at every turn, so a wrong
// reach(), a stack resting at the wrong height or a framing that ignores the stack all fail here.
test('every room shows its tallest stack whole, at every turn, at each size verify checks', () => {
  const v = new THREE.Vector3();
  for (const spec of LEVELS) {
    for (const [id, size] of Object.entries(STAGES)) {
      const s = room(spec, size);
      for (let k = 0; k < 24; k++) {
        s.turn(Math.PI / 12);
        let most = -Infinity;
        for (const t of s.level.things) for (const x of [s.runs[t.id].box.x0, s.runs[t.id].box.x1]) for (const z of [s.runs[t.id].box.z0, s.runs[t.id].box.z1]) {
          v.set(s.cellX(t) + x, s.y[t.id] + s.runs[t.id].box.y1, s.cellZ(t) + z).project(s.camera);
          most = Math.max(most, v.y);
        }
        // The view's top edge is at 1.
        assert.ok(most <= 1, `${spec.name} on the ${id}, turn ${k}: the top of a thing at ${most.toFixed(3)}, past the view's top`);
      }
    }
  }
});

// 44 pixels is a fingertip, and the phone is the only size verify checks that is held in a hand (the
// app and the web app keep to portrait). The two laptop sizes are played with a mouse, which needs
// less: 24 pixels is the smallest target WCAG 2.2 allows (2.5.8), and their cells are 27 or more.
const MIN_CLICK = 24;
test('every floor cell is at least 44 pixels across on the phone (a finger), and 24 on the laptops (a mouse)', () => {
  for (const [id, [w, h]] of Object.entries(STAGES)) {
    const least = id === 'phone' ? MIN_TAP : MIN_CLICK;
    for (const spec of LEVELS) {
      const px = cellPixels(w, h, spec.grid, reach(deal(spec)));
      assert.ok(px >= least, `${spec.name} on the ${id}: ${px.toFixed(1)} px`);
    }
  }
});

// A check run straight after the room turns (or is first built) reads the camera before the next
// frame draws, so the camera's matrices must already hold the new turn. The middle of the view shows
// at every turn, so a corner of the floor is checked too: turning the room by an angle shows it where
// the view before the turn showed that corner turned the other way.
test('straight after the room is built or turned, the camera aims at the middle of the view and shows the new turn', () => {
  const s = room(LEVELS[0], STAGES.phone);
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const dYaw of [0, 1.2, -2.5]) {
    const before = s.camera.clone();
    if (dYaw) s.turn(dYaw);
    v.set(0, LIFT, 0).project(s.camera);
    assert.ok(Math.hypot(v.x, v.y) < 1e-6, `after turning ${dYaw}: the aim shows at (${v.x.toFixed(3)}, ${v.y.toFixed(3)})`);
    const was = new THREE.Vector3(1, 0, 1).applyAxisAngle(up, -dYaw).project(before);
    v.set(1, 0, 1).project(s.camera);
    assert.ok(Math.hypot(v.x - was.x, v.y - was.y) < 1e-6, `after turning ${dYaw}: the corner shows at (${v.x.toFixed(3)}, ${v.y.toFixed(3)}), not (${was.x.toFixed(3)}, ${was.y.toFixed(3)})`);
  }
});

// The sun turns with the camera (js/toon.js), so whichever way the room is turned its near sides
// are lit from the upper left of the view, never from behind. Its direction as the camera sees it
// stays the same at every turn.
test('the sun turns with the room, so the room is lit the same way at every turn', () => {
  const s = room(LEVELS[0], STAGES.phone);
  const seen = () => s.sun.position.clone().transformDirection(s.camera.matrixWorldInverse);
  const first = seen();
  for (const dYaw of [Math.PI / 2, 1.2, -2.5, Math.PI]) {
    s.turn(dYaw);
    const now = seen();
    assert.ok(now.distanceTo(first) < 1e-6, `after turning ${dYaw}: the sun at (${now.x.toFixed(2)}, ${now.y.toFixed(2)}, ${now.z.toFixed(2)}) as the camera sees it, not (${first.x.toFixed(2)}, ${first.y.toFixed(2)}, ${first.z.toFixed(2)})`);
  }
});

// The things, the floor and the walls are drawn in the room's own toon material (js/toon.js), the one
// a stage makes for itself.
test('the room is drawn in its own toon material', () => {
  const s = room(LEVELS[0], STAGES.phone);
  assert.ok(s.mat.isMeshToonMaterial, `the room's material is a ${s.mat.type}`);
  assert.ok(s.mat.gradientMap && s.mat.vertexColors, 'the toon material has its steps and the models\' colours');
  for (const f of s.fills) assert.equal(f.material, s.mat);
});

// The lamp rings a thing at pointOf(), and the journeys click there. The thing's own model must be in
// front at that point (a plain tap takes a free thing there, the tongs a covered one), never the empty
// floor beside it, whenever a patch of it shows. What shows is read from the room itself, ray by ray
// over a grid of pixels across the thing that is finer than pointOf's own and falls between its
// samples, not from pointOf's samples or thingAt's rules for taps.
test('the point found for a thing has its model in front whenever a patch of it shows', () => {
  const [w, h] = STAGES.phone, v = new THREE.Vector3(), ndc = new THREE.Vector2();
  // The thing whose model is nearest along the ray at a pixel, or -1.
  const shown = (s, x, y) => {
    s.raycaster.setFromCamera(ndc.set(x / w * 2 - 1, 1 - y / h * 2), s.camera);
    const hit = s.raycaster.intersectObjects(s.fills, false)[0];
    return hit ? hit.object.userData.ids[hit.instanceId] : -1;
  };
  for (const spec of LEVELS) {
    const s = room(spec, STAGES.phone);
    // The four corner views, by quarter turns from the one each room starts at.
    for (let k = 0; k < 4; k++) {
      s.turn(Math.PI / 2);
      for (const t of s.level.things) {
        const p = s.pointOf(t.id), at = shown(s, p.x, p.y);
        if (at === t.id) continue;
        // A grid of 16 by 16 pixels over the box the thing fills on the screen (pointOf tries 12 by 12,
        // and no pixel of one is a pixel of the other); a patch of 4 by 4 of them all showing it, a
        // quarter of the box each way, is a part a finger could find.
        const b = s.runs[t.id].box;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let n = 0; n < 8; n++) {
          v.set(s.cellX(t) + (n & 1 ? b.x1 : b.x0), s.y[t.id] + (n & 2 ? b.y1 : b.y0), s.cellZ(t) + (n & 4 ? b.z1 : b.z0)).project(s.camera);
          const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const grid = [];
        for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) grid[i * 16 + j] = shown(s, x0 + (x1 - x0) * (i + 0.5) / 16, y0 + (y1 - y0) * (j + 0.5) / 16) === t.id;
        let patch = false;
        for (let i = 0; i < 13 && !patch; i++) for (let j = 0; j < 13 && !patch; j++) {
          patch = [0, 1, 2, 3].every(a => [0, 1, 2, 3].every(c => grid[(i + a) * 16 + j + c]));
        }
        assert.ok(!patch, `${spec.name}, turn ${k}: a patch of the ${s.free[t.id] ? 'free' : 'covered'} ${t.kind} (${t.id}) shows, but its point (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) shows ${at}`);
      }
    }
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
