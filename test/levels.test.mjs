import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { LEVELS } from '../js/levels.js';
import { deal, needs, start, pick, widen, won } from '../js/logic.js';
import { KINDS, ROOMS, partsBox } from '../js/models.js';
import { LIFT, MIN_CLICK, MIN_TAP, MAX_ZOOM, V } from '../js/view.js';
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

// The room's canvas at the three sizes verify/config.ts checks, measured in a browser (3 December
// 2026, a laptop's cubbies down the left and its basket and helpers down the right): a phone of 390
// by 844, a laptop of 1280 by 800 and a short laptop of 1280 by 600.
const STAGES = { phone: [390, 511], laptop: [691, 718], 'short-laptop': [691, 527] };
// On each, the zoom buttons' column stands over the room's right side, 44 px wide and 8 px in, and the
// room is framed beside it with a 6 px gap (js/main.js fitSafe, js/render.js setSafe).
const BUTTONS = 58;
// Whether a point the camera projected shows in the part of the screen no button covers.
const inSafe = (s, v) => v.x >= -1 + 2 * s.safe.l / s.w - 1e-9 && v.x <= 1 - 2 * s.safe.r / s.w + 1e-9 &&
  v.y >= -1 + 2 * s.safe.b / s.h - 1e-9 && v.y <= 1 - 2 * s.safe.t / s.h + 1e-9;
// That part's middle, where the camera's aim shows, in the camera's -1..1 screen units.
const safeMid = s => [(s.safe.l - s.safe.r) / s.w, (s.safe.b - s.safe.t) / s.h];

// js/render.js imports three.js by its bare name, as the page's import map gives it; here that name
// points at the vendored copy, so the room's own camera and taps can be checked without a browser.
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => next(s === 'three' ? ${JSON.stringify(new URL('../vendor/three.module.js', import.meta.url).href)} : s, c);`));
const THREE = await import('three');
const { Stage, wallParts } = await import('../js/render.js');
const { lights, OUTLINE } = await import('../js/toon.js');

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
  s.setSafe(0, BUTTONS, 0, 0);
  const L = deal(spec);
  s.setLevel(L, spec, start(L));
  return s;
}

// The room zoomed all the way out, as the fit button shows it (js/render.js whole(), at once here).
const whole = s => (s.look(s.yaw, 1, 0, 0), s);

// The top corners of each thing's box are projected through the stage's real camera at every turn, so a wrong
// reach(), a stack resting at the wrong height or a framing that ignores the stack all fail here.
test('zoomed all the way out, every room shows every thing whole and clear of the zoom buttons, at every turn, at each size verify checks', () => {
  const v = new THREE.Vector3();
  for (const spec of LEVELS) {
    for (const [id, size] of Object.entries(STAGES)) {
      const s = whole(room(spec, size));
      for (let k = 0; k < 24; k++) {
        s.turn(Math.PI / 12);
        let most = -Infinity;
        for (const t of s.level.things) for (const x of [s.runs[t.id].box.x0, s.runs[t.id].box.x1]) for (const z of [s.runs[t.id].box.z0, s.runs[t.id].box.z1]) for (const y of [0, s.runs[t.id].box.y1]) {
          v.set(s.cellX(t) + x, s.y[t.id] + y, s.cellZ(t) + z).project(s.camera);
          most = Math.max(most, v.y);
          assert.ok(inSafe(s, v), `${spec.name} on the ${id}, turn ${k}: thing ${t.id} has a corner at (${v.x.toFixed(3)}, ${v.y.toFixed(3)}), under the zoom buttons or off the screen`);
        }
        // The view's top edge is at 1.
        assert.ok(most <= 1, `${spec.name} on the ${id}, turn ${k}: the top of a thing at ${most.toFixed(3)}, past the view's top`);
      }
    }
  }
});

// 44 pixels is a fingertip, and the phone is the only size verify checks that is held in a hand (the
// app and the web app keep to portrait). The two laptop sizes are played with a mouse, which needs
// less: 24 pixels is the smallest target WCAG 2.2 allows (2.5.8). A room starts zoomed in just enough
// for that (js/render.js fit(), home()), or whole where its cells are that big already, and the player
// may pan to every cell of it at every turn, at the start view's zoom and at the closest.
const started = (spec, size, least) => { const s = room(spec, size); s.least = least; s.fit(); return s; };
const pixelsAcross = s => s.w * s.camera.zoom / (s.camera.right - s.camera.left);
test('at the start view every floor cell is at least 44 pixels across on the phone (a finger) and 24 on the laptops (a mouse), and panning brings every cell into view', () => {
  const v = new THREE.Vector3();
  for (const [id, size] of Object.entries(STAGES)) {
    const least = id === 'phone' ? MIN_TAP : MIN_CLICK;
    for (const spec of LEVELS) {
      const s = started(spec, size, least), [W, D] = spec.grid;
      const px = pixelsAcross(s);
      assert.ok(px >= least - 1e-9, `${spec.name} on the ${id}: ${px.toFixed(1)} px at the start view`);
      assert.ok(Math.abs(s.gx) < 1e-9 && Math.abs(s.gz) < 1e-9, `${spec.name} on the ${id}: the start view aims at (${s.gx}, ${s.gz}), not the middle of the floor`);
      for (const zoom of [s.zStart, s.zMax]) {
        for (let k = 0; k < 4; k++) {
          const yaw = Math.PI / 4 + k * Math.PI / 2;
          for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
            const cx = x + 0.5 - W / 2, cz = z + 0.5 - D / 2;
            s.look(yaw, zoom, cx, cz);
            for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
              v.set(cx + dx, 0, cz + dz).project(s.camera);
              assert.ok(inSafe(s, v), `${spec.name} on the ${id}, zoom ${zoom.toFixed(2)}, turn ${k}: cell (${x}, ${z}) panned to shows its corner at (${v.x.toFixed(2)}, ${v.y.toFixed(2)}), off the screen or under the zoom buttons`);
            }
          }
        }
      }
    }
  }
});

// The zoom runs from the whole room to MAX_ZOOM times the start view, and however far the player
// drags, the room stays on the screen: the middle of the screen is over the floor and the screen
// inside the whole room's frame. Zoomed all the way out the room cannot be dragged at all.
test('the zoom stays between the whole room and its closest, and a drag never takes the room off the screen', () => {
  const v = new THREE.Vector3(), ray = new THREE.Vector3(), at = new THREE.Vector3();
  for (const [id, size] of Object.entries(STAGES)) {
    for (const spec of [LEVELS[0], LEVELS.at(-1)]) {
      const s = started(spec, size, id === 'phone' ? MIN_TAP : MIN_CLICK), [W, D] = spec.grid;
      const [w, h] = size;
      s.zoomAt(1000, w / 3, h / 4);
      assert.ok(Math.abs(s.zoom - s.zStart * MAX_ZOOM) < 1e-9, `${spec.name} on the ${id}: zoomed in to ${s.zoom.toFixed(2)}, past ${(s.zStart * MAX_ZOOM).toFixed(2)}`);
      for (const [dx, dy] of [[1e5, 0], [-1e5, 0], [0, 1e5], [0, -1e5], [1e5, 1e5], [-1e5, 1e5], [1e5, -1e5], [-1e5, -1e5]]) {
        for (const turn of [0, 1.1, Math.PI / 2]) {
          s.turn(turn);
          s.pan(dx, dy);
          // Where the ray through the middle of the screen meets the floor.
          s.camera.getWorldDirection(ray);
          at.copy(s.camera.position).addScaledVector(ray, -s.camera.position.y / ray.y);
          assert.ok(Math.abs(at.x) <= W / 2 + 1 && Math.abs(at.z) <= D / 2 + 1, `${spec.name} on the ${id}, dragged (${dx}, ${dy}) at turn ${turn}: the middle of the screen is over (${at.x.toFixed(1)}, ${at.z.toFixed(1)}), off the floor`);
          // The middle of the whole room's frame (its aim) shows no further out than the zoom allows.
          // (Measured from the middle of the part no button covers, which the frame fills at zoom 1.)
          v.set(0, LIFT, 0).project(s.camera);
          const [mx, my] = safeMid(s);
          assert.ok(Math.abs(v.x - mx) <= (s.zoom - 1) * s.sw / s.w + 1e-6 && Math.abs(v.y - my) <= (s.zoom - 1) * s.sh / s.h + 1e-6, `${spec.name} on the ${id}, dragged (${dx}, ${dy}): the screen runs past the room's frame`);
        }
      }
      s.zoomAt(1e-4, w / 2, h / 2);
      assert.equal(s.zoom, 1, `${spec.name} on the ${id}: zoomed out to ${s.zoom}, past the whole room`);
      for (const [dx, dy] of [[300, 0], [0, -300], [-200, 200]]) {
        s.pan(dx, dy);
        assert.ok(Math.hypot(s.gx, s.gz) < 1e-9, `${spec.name} on the ${id}: zoomed all the way out, a drag moved the room to (${s.gx}, ${s.gz})`);
      }
    }
  }
});

// A check run straight after the room turns (or is first built) reads the camera before the next
// frame draws, so the camera's matrices must already hold the new turn. The middle of the view shows
// at every turn, so a corner of the floor is checked too: turning the room by an angle shows it where
// the view before the turn showed that corner turned the other way. Checked at the start view and
// zoomed all the way out.
test('straight after the room is built or turned, the camera aims at the middle of the view beside the zoom buttons and shows the new turn', () => {
  for (const s of [room(LEVELS[0], STAGES.phone), whole(room(LEVELS.at(-1), STAGES.phone))]) {
    const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const dYaw of [0, 1.2, -2.5]) {
      const before = s.camera.clone();
      if (dYaw) s.turn(dYaw);
      v.set(0, LIFT, 0).project(s.camera);
      const [mx, my] = safeMid(s);
      assert.ok(Math.hypot(v.x - mx, v.y - my) < 1e-6, `after turning ${dYaw}: the aim shows at (${v.x.toFixed(3)}, ${v.y.toFixed(3)}), not (${mx.toFixed(3)}, ${my.toFixed(3)})`);
      const was = new THREE.Vector3(1, 0, 1).applyAxisAngle(up, -dYaw).project(before);
      v.set(1, 0, 1).project(s.camera);
      assert.ok(Math.hypot(v.x - was.x, v.y - was.y) < 1e-6, `after turning ${dYaw}: the corner shows at (${v.x.toFixed(3)}, ${v.y.toFixed(3)}), not (${was.x.toFixed(3)}, ${was.y.toFixed(3)})`);
    }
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
  // The thing whose model is nearest along the ray at a pixel, or a doughnut whose hole the ray goes
  // through nearer than that (what shows there is the doughnut's ring round it), or -1.
  const shown = (s, x, y) => {
    s.raycaster.setFromCamera(ndc.set(x / w * 2 - 1, 1 - y / h * 2), s.camera);
    const hit = s.raycaster.intersectObjects(s.fills, false)[0], ring = s.hollow(hit?.distance ?? Infinity);
    return ring >= 0 ? ring : hit ? hit.object.userData.ids[hit.instanceId] : -1;
  };
  for (const spec of LEVELS) {
    const s = room(spec, STAGES.phone);
    // The four corner views, by quarter turns from the one each room starts at.
    for (let k = 0; k < 4; k++) {
      s.turn(Math.PI / 2);
      for (const t of s.level.things) {
        const p = s.pointOf(t.id), at = shown(s, p.x, p.y);
        if (at === t.id) {
          assert.equal(s.thingAt(p.x, p.y, !s.free[t.id]), t.id, `${spec.name}, turn ${k}: a tap at the point of ${t.kind} ${t.id}`);
          continue;
        }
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

// A doughnut is a ring, so a ray through its middle passes through its hole to whatever it rests on.
// A tap there is still a tap on the doughnut, plain or with the tongs.
test('a tap on the middle of a doughnut takes the doughnut, not the thing under it', () => {
  let resting = 0;
  for (const spec of LEVELS.filter(sp => sp.kinds.includes('donut'))) {
    const s = room(spec, STAGES.phone);
    for (let k = 0; k < 4; k++) {
      s.turn(Math.PI / 2);
      for (const t of s.level.things) {
        if (t.kind !== 'donut' || !s.free[t.id]) continue;
        if (s.level.under[t.id].length) resting++;
        const p = s.screenOf(t.id);
        assert.equal(s.thingAt(p.x, p.y), t.id, `${spec.name}, turn ${k}: a tap on the middle of doughnut ${t.id}`);
        assert.equal(s.thingAt(p.x, p.y, true), t.id, `${spec.name}, turn ${k}: the tongs on the middle of doughnut ${t.id}`);
      }
    }
  }
  assert.ok(resting > 0, 'no doughnut rests on another thing, so nothing here was tried');
});

// Only a doughnut has a hole a tap goes through. Another thing's box has empty corners (a sock's
// above its foot), and a ray through the middle of that box may meet nothing of it there, so it is
// never taken as a tap on that thing.
test('only a doughnut is tapped through its middle', () => {
  const v = new THREE.Vector3(), ndc = new THREE.Vector2();
  for (const spec of LEVELS) {
    const s = room(spec, STAGES.phone);
    for (let k = 0; k < 4; k++) {
      s.turn(Math.PI / 2);
      for (const t of s.level.things) {
        const b = s.runs[t.id].box;
        v.set(s.cellX(t) + (b.x0 + b.x1) / 2, s.y[t.id] + (b.y0 + b.y1) / 2, s.cellZ(t) + (b.z0 + b.z1) / 2).project(s.camera);
        s.raycaster.setFromCamera(ndc.set(v.x, v.y), s.camera);
        const at = s.hollow(Infinity);
        assert.ok(at < 0 || s.level.things[at].kind === 'donut', `${spec.name}, turn ${k}: a ray through the middle of ${t.kind} ${t.id} goes through the hole of ${s.level.things[at]?.kind} ${at}`);
      }
    }
  }
});

// The camera aims low in the room (LIFT), and the far corner of the walls stands higher than most
// stacks, so on a wide screen the walls must be framed whole too: their capping rail and its outline.
test('zoomed all the way out, every room shows its walls whole, at every turn, at each size verify checks', () => {
  const v = new THREE.Vector3(), box = new THREE.Box3();
  for (const spec of LEVELS) {
    for (const [id, size] of Object.entries(STAGES)) {
      const s = whole(room(spec, size));
      for (let k = 0; k < 24; k++) {
        s.turn(Math.PI / 12);
        s.world.updateMatrixWorld(true);
        let most = -Infinity;
        for (const wall of s.walls.filter(g => g.visible)) {
          box.setFromObject(wall).expandByScalar(OUTLINE);
          for (let n = 0; n < 8; n++) most = Math.max(most, v.set(n & 1 ? box.max.x : box.min.x, n & 2 ? box.max.y : box.min.y, n & 4 ? box.max.z : box.min.z).project(s.camera).y);
        }
        assert.ok(most <= 1, `${spec.name} on the ${id}, turn ${k}: the top of a wall at ${most.toFixed(3)}, past the view's top`);
      }
    }
  }
});

// A thing on the floor stands at y = 0 (sync()), so the floor's top, its rug's included, may rise only
// a hair above that, or the bottom of every thing on the rug is sunk in it; the soft shadows under
// the things lie just above the floor.
test('the rug lies flat on the floor, so things stand on it rather than in it', () => {
  const s = room(LEVELS[0], STAGES.phone);
  const top = s.world.children.find(o => o.isMesh && !o.isInstancedMesh).geometry.boundingBox.max.y;
  assert.ok(top <= 0.01, `the floor's top, rug and all, is at ${top.toFixed(3)}`);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (const t of s.level.things.filter(t => s.y[t.id] === 0)) {
    p.setFromMatrixPosition((s.blobs.getMatrixAt(t.id, m), m));
    assert.ok(p.y > top && p.y <= top + 0.01, `the shadow under ${t.kind} ${t.id} is at ${p.y.toFixed(3)}, the floor's top at ${top.toFixed(3)}`);
  }
});

// The tree and the cloud in the window are outside, painted on its glass: they lie on the glass, in
// front of it so they show, but behind the window's bars and never over its frame.
test('the tree and the cloud in the window stay on its glass, behind its bars', () => {
  for (const along of new Set(LEVELS.flatMap(spec => spec.grid))) {
    const parts = wallParts(along, ROOMS.bedroom);
    const glass = partsBox(parts.filter(p => p.c === '#a6e0ff'));
    const bars = parts.filter(p => p.c === 'white').slice(1).map(p => partsBox([p]));
    for (const p of parts.filter(p => ['#52c75e', '#b06a3b', '#ffffff'].includes(p.c))) {
      const b = partsBox([p]), at = `${p.c} at a wall ${along} long`;
      assert.ok(b.x0 >= glass.x0 - 1e-9 && b.x1 <= glass.x1 + 1e-9 && b.y0 >= glass.y0 - 1e-9 && b.y1 <= glass.y1 + 1e-9, `${at}: past the glass, over the frame`);
      assert.ok(b.z1 > glass.z1, `${at}: behind the glass`);
      for (const bar of bars) assert.ok(b.z1 < bar.z1, `${at}: its front ${b.z1.toFixed(3)} is in front of a bar's ${bar.z1.toFixed(3)}`);
    }
  }
});

// The wall's parts of different colours never share a flat face in one plane where they overlap (they
// would flicker as the room turns), and the trunk in its window is rounded like every outlined part
// (its outline closes), an outline's width above the glass's foot and clear of the glass in front.
test('the wall\'s parts share no flat face, and the trunk in its window is rounded, on the glass', () => {
  for (const along of new Set(LEVELS.flatMap(spec => spec.grid))) {
    const parts = wallParts(along, ROOMS.bedroom), boxes = parts.filter(p => p.s[0] === 'box');
    for (const [i, a] of boxes.entries()) for (const c of boxes.slice(i + 1)) {
      if (a.c === c.c) continue;
      const A = partsBox([a]), C = partsBox([c]);
      for (const [ax, lo, hi] of [['x', 'x0', 'x1'], ['y', 'y0', 'y1'], ['z', 'z0', 'z1']]) {
        // Two faces facing the same way in one plane; the floor hides those facing down.
        const same = [lo, hi].filter(e => Math.abs(A[e] - C[e]) < 1e-3 && e !== 'y0');
        const meet = ['x', 'y', 'z'].filter(o => o !== ax).every(o => Math.min(A[o + '1'], C[o + '1']) - Math.max(A[o + '0'], C[o + '0']) > 1e-3);
        assert.ok(!same.length || !meet, `a wall ${along} long: the ${a.c} and ${c.c} boxes share a face at ${ax} = ${A[same[0]]?.toFixed(3)}`);
      }
    }
    const glass = partsBox(parts.filter(p => p.c === '#a6e0ff'));
    const trunk = parts.find(p => p.c === '#b06a3b'), b = partsBox([trunk]);
    assert.ok(trunk.s[4] > 0, `a wall ${along} long: the trunk is a sharp box`);
    assert.ok(b.y0 >= glass.y0 + OUTLINE - 1e-9, `a wall ${along} long: the trunk's outline runs below the glass, at ${(b.y0 - OUTLINE).toFixed(3)}`);
    assert.ok(b.z1 - glass.z1 > 1e-3, `a wall ${along} long: the trunk's front is ${(b.z1 - glass.z1).toFixed(4)} in front of the glass`);
  }
});

// With reduced motion asked for, the rest of the game keeps still (js/fx.js, sync()); so does the
// lamp's glow (a steady light, without its pulse or bob) and a refused tap (no shake).
test('with reduced motion on, the lamp\'s glow holds still and a refused tap does not shake the thing', () => {
  const was = globalThis.window;
  globalThis.window = { matchMedia: q => ({ matches: q.includes('reduce') }) };
  try {
    const s = room(LEVELS[0], STAGES.phone);
    const t = s.level.things[0], [mesh, i] = s.slot[t.id], m = new THREE.Matrix4(), c = new THREE.Color();
    const look = () => { s.writeThings(); mesh.getMatrixAt(i, m); mesh.getColorAt(i, c); return m.elements.map(x => x.toFixed(6)).join() + c.getHexString(); };
    const plain = look();
    s.glow(t.id);
    const seen = new Set();
    for (const time of [0.05, 0.1, 0.17, 0.25, 0.4]) { s.time = time; seen.add(look()); }
    assert.equal(seen.size, 1, 'the glowing thing changes its size or its light as time goes on');
    assert.ok(!seen.has(plain), 'the lamp no longer lights the thing');
    s.shake(t.id);
    assert.equal(s.shakes.size, 0, 'a refused tap shakes the thing');
  } finally {
    if (was === undefined) delete globalThis.window; else globalThis.window = was;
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
