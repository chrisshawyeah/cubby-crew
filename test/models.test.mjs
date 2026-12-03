import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { LEVELS } from '../js/levels.js';
import { KINDS, ROOMS, COLORS, furniture, partsBox, thingBox, decor, MARGIN, WALL_TOP } from '../js/models.js';
import { Fx } from '../js/fx.js';

// js/toon.js imports three.js by its bare name, as the page's import map gives it; here that name
// points at the vendored copy, so the cartoon shapes are built and measured without a browser.
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => next(s === 'three' ? ${JSON.stringify(new URL('../vendor/three.module.js', import.meta.url).href)} : s, c);`));
const THREE = await import('three');
const { build, blobTexture, rbox } = await import('../js/toon.js');

// Every model and piece of furniture, by name, as its list of parts.
const MODELS = [
  ...Object.entries(KINDS).map(([kind, K]) => [kind, K.parts()]),
  ...Object.values(ROOMS).map(room => [room.furniture, furniture(room.furniture, room)]),
];

// Every part is a shape the cartoon builder knows (js/toon.js), in a colour of the palette or a hex.
const SHAPES = new Set(['box', 'ball', 'puck', 'ring', 'cone', 'dome', 'caps']);
const known = (part, who) => {
  assert.ok(SHAPES.has(part.s[0]), `${who}: a part of shape ${part.s[0]}`);
  assert.ok(COLORS[part.c] || /^#[0-9a-f]{6}$/i.test(part.c), `${who}: a part in ${part.c}`);
  assert.ok(part.s.slice(1).every(n => n === undefined || Number.isFinite(n)) && part.p.every(Number.isFinite), `${who}: a part with a size or place that is not a number`);
};

test('every thing keeps within its cell at every turn, stands on its floor, and is about as tall as it says', () => {
  for (const [kind, K] of Object.entries(KINDS)) {
    for (const part of K.parts()) known(part, kind);
    for (let turn = 0; turn < 4; turn++) {
      const b = thingBox(kind, turn);
      // Half a cell each way, and a little for a part turned at a slant (its box is larger than it).
      for (const [lo, hi, axis] of [[b.x0, b.x1, 'x'], [b.z0, b.z1, 'z']]) {
        assert.ok(lo >= -0.53 && hi <= 0.53, `${kind}, turn ${turn}: from ${lo.toFixed(2)} to ${hi.toFixed(2)} along ${axis}`);
      }
      assert.ok(b.y0 >= -0.02 && b.y0 <= 0.03, `${kind}: its lowest point at ${b.y0.toFixed(2)}, not on the floor`);
      // What rests on it rests at its height: a model much shorter leaves things floating, much
      // taller and they sink into it.
      assert.ok(Math.abs(b.y1 - K.tall) <= 0.08, `${kind}: ${b.y1.toFixed(2)} tall, but stacks rest at ${K.tall}`);
    }
  }
});

// Every thing is drawn about as finely as the others (the most detailed of the first kinds, the car,
// is 2,336 triangles): a room deals many of each, so one heavy kind slows every room it is in.
const triangles = parts => { const g = build(parts); const n = (g.index ? g.index.count : g.attributes.position.count) / 3; g.dispose(); return n; };
test('every thing is about as detailed as the others: at most 2,400 triangles', () => {
  for (const [kind, K] of Object.entries(KINDS)) {
    const n = triangles(K.parts());
    assert.ok(n <= 2400, `${kind}: ${n} triangles`);
  }
});

// The levels need kinds of many colours: within a level no two share a main colour (test/levels.test.mjs).
test('the kinds come in at least 12 main colours', () => {
  const mains = new Set(Object.values(KINDS).map(K => K.main));
  assert.ok(mains.size >= 12, `only ${mains.size}: ${[...mains].join(', ')}`);
  for (const K of Object.values(KINDS)) assert.ok(COLORS[K.main], `${K.name}: main ${K.main} is not in the palette`);
});

// A level that keeps no floor cells (every level since the rooms grew, 17 December 2026) has its
// room's signature furniture in the decoration instead: one piece, the first, standing on the floor
// in the margin against a back wall, never over the play floor, outside the walls or above them.
test('every room\'s signature furniture stands in the margin against a back wall, never on the play floor', () => {
  for (const spec of LEVELS) {
    if (spec.keep?.length) continue;
    const [W, D] = spec.grid;
    const hx = W / 2 + MARGIN, hz = D / 2 + MARGIN, e = 0.005;
    const sig = decor(spec.room, W, D).filter(p => p.furniture);
    assert.equal(sig.length, 1, `${spec.name}: ${sig.length} pieces marked as the ${ROOMS[spec.room].furniture}`);
    const [p] = sig;
    for (const part of p.parts) known(part, `${spec.name} ${ROOMS[spec.room].furniture}`);
    assert.ok(p.side === 0 || p.side === 2, `${spec.name}: the ${ROOMS[spec.room].furniture} stands against wall ${p.side}, not a back wall`);
    const b = partsBox(p.parts, p.turn);
    const x0 = b.x0 + p.at[0], x1 = b.x1 + p.at[0], y0 = b.y0 + p.at[1], y1 = b.y1 + p.at[1], z0 = b.z0 + p.at[2], z1 = b.z1 + p.at[2];
    const where = `x ${x0.toFixed(2)}..${x1.toFixed(2)}, y ${y0.toFixed(2)}..${y1.toFixed(2)}, z ${z0.toFixed(2)}..${z1.toFixed(2)}`;
    assert.ok(y0 >= -0.01 && y0 <= 0.05 && y1 <= WALL_TOP, `${spec.name}: the ${ROOMS[spec.room].furniture} is not on the floor under the wall's top: ${where}`);
    assert.ok(x0 >= -hx - e && x1 <= hx + e && z0 >= -hz - e && z1 <= hz + e, `${spec.name}: the ${ROOMS[spec.room].furniture} goes outside the walls: ${where}`);
    const over = x0 < W / 2 - e && x1 > -W / 2 + e && z0 < D / 2 - e && z1 > -D / 2 + e;
    assert.ok(!over, `${spec.name}: the ${ROOMS[spec.room].furniture} stands over the play floor: ${where}`);
  }
});

// A level that still keeps cells clear has its furniture drawn in them, from the corner of the first
// (js/render.js).
test('every piece of furniture stands in the cells its rooms keep clear', () => {
  for (const spec of LEVELS) {
    const room = ROOMS[spec.room];
    const parts = furniture(room.furniture, room);
    assert.ok(parts.length, `${spec.name}: no ${room.furniture}`);
    for (const part of parts) known(part, room.furniture);
    if (!spec.keep?.length) continue;
    // Furniture is placed from the corner of the first kept cell (js/render.js).
    const [kx, kz] = spec.keep[0];
    const kept = new Set(spec.keep.map(([x, z]) => `${x},${z}`));
    for (const part of parts) {
      known(part, room.furniture);
      const b = partsBox([part]);
      // Every cell the part crosses, a hair in from its sides (one that only touches a cell's edge is
      // not in it), the middle ones of a long part too.
      const span = (lo, hi) => {
        const a = Math.floor(Math.min(lo + 0.02, (lo + hi) / 2)), z = Math.floor(Math.max(hi - 0.02, (lo + hi) / 2));
        return Array.from({ length: z - a + 1 }, (_, i) => a + i);
      };
      for (const x of span(b.x0, b.x1)) for (const z of span(b.z0, b.z1)) {
        const cell = `${kx + x},${kz + z}`;
        assert.ok(kept.has(cell), `${spec.name}: ${room.furniture} has a ${part.s[0]} in cell ${cell}`);
      }
    }
  }
});

// A rounded box's faces are flat out to where its rounding starts, so the toon shading lies evenly
// on a wall, a rug or a tub's water, and a thin wide panel or a small clock hand is no pyramid.
test('a rounded box keeps each face flat out to its rounding, a thin wide panel and a small one too', () => {
  for (const [name, parts] of MODELS) {
    for (const { s, c } of parts.filter(({ s }) => s[0] === 'box')) {
      const g = build([{ s, c, p: [0, 0, 0] }]);
      const P = g.attributes.position, N = g.attributes.normal;
      const half = [s[1] / 2, s[2] / 2, s[3] / 2], r = s[4] ?? 0.06;
      for (let ax = 0; ax < 3; ax++) for (const o of [0, 1, 2].filter(o => o !== ax)) {
        let reach = 0;
        for (let i = 0; i < P.count; i++) if (Math.abs(N.getComponent(i, ax)) > 0.9999) reach = Math.max(reach, Math.abs(P.getComponent(i, o)));
        assert.ok(reach >= half[o] - r - 1e-6, `${name}: a ${s.slice(1, 4).join(' by ')} box faces flat along ${'xyz'[ax]} only to ${reach.toFixed(3)} of ${half[o].toFixed(3)} along ${'xyz'[o]}`);
      }
      g.dispose();
    }
  }
});

// rbox() asked for too few squares a face, or an odd number, still makes a whole rounded box: as wide
// each way from its middle, every corner with a normal, and each face flat out to its rounding.
test('a rounded box asked for two, three or five squares a face is still whole, even and flat', () => {
  const half = [0.5, 0.25, 0.4], r = 0.1;
  for (const n of [2, 3, 5]) {
    const g = rbox(1, 0.5, 0.8, r, n), P = g.attributes.position, N = g.attributes.normal;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (let ax = 0; ax < 3; ax++) {
      assert.ok(Math.abs(min.getComponent(ax) + half[ax]) < 1e-6 && Math.abs(max.getComponent(ax) - half[ax]) < 1e-6, `n = ${n}: from ${min.getComponent(ax).toFixed(3)} to ${max.getComponent(ax).toFixed(3)} along ${'xyz'[ax]}`);
      for (const o of [0, 1, 2].filter(o => o !== ax)) {
        let reach = 0;
        for (let i = 0; i < P.count; i++) if (Math.abs(N.getComponent(i, ax)) > 0.9999) reach = Math.max(reach, Math.abs(P.getComponent(i, o)));
        assert.ok(reach >= half[o] - r - 1e-6, `n = ${n}: faces flat along ${'xyz'[ax]} only to ${reach.toFixed(3)} of ${half[o]} along ${'xyz'[o]}`);
      }
    }
    for (let i = 0; i < N.count; i++) assert.ok(Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 1e-6, `n = ${n}: a corner with no normal`);
    g.dispose();
  }
});

// The outline pushes each corner out along its normal, so the copies of one corner (a cone's tip, a
// dome's top, a box's edge) must face one way, or the outline opens a hole there.
test('every part\'s outline stays closed: the copies of a corner face one way', () => {
  for (const [name, parts] of MODELS) for (const part of parts) {
    const g = build([part]), P = g.attributes.position, N = g.attributes.normal, seen = new Map();
    for (let i = 0; i < P.count; i++) {
      const at = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(4)).join(), n = [N.getX(i), N.getY(i), N.getZ(i)];
      const o = seen.get(at) ?? seen.set(at, n).get(at);
      assert.ok(Math.hypot(o[0] - n[0], o[1] - n[1], o[2] - n[2]) < 1e-3, `${name}: a ${part.s[0]}'s corner at ${at} faces two ways`);
    }
    g.dispose();
  }
});

// Two parts of different colours with flat faces in one plane, facing the same way where they
// overlap (a drink in its mug, a dial on its clock, a sticker on its block), flicker as the room
// turns: the depth buffer cannot tell which is in front. A box has six flat faces and a puck two, at
// the ends of its axis; a face counts wherever the part's turn leaves it square to x, y or z. A face
// turned down is never drawn: the room's camera and the pictures' both look down (js/render.js).
test('no two parts of different colours share a flat face where they overlap', () => {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const [name, parts] of MODELS) {
    const faces = [];
    for (const p of parts.filter(p => p.s[0] === 'box' || p.s[0] === 'puck')) {
      const b = partsBox([p]), lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
      for (const own of p.s[0] === 'box' ? axes : [axes[1]]) {
        const w = new THREE.Vector3(...own).applyEuler(new THREE.Euler(...(p.r || [0, 0, 0])));
        const ax = [w.x, w.y, w.z].findIndex(v => Math.abs(v) > 0.9999);
        if (ax >= 0) for (const side of [0, 1]) if (ax !== 1 || side) faces.push({ c: p.c, hex: (COLORS[p.c] || p.c).toLowerCase(), ax, side, at: (side ? hi : lo)[ax], lo, hi });
      }
    }
    for (const [i, A] of faces.entries()) for (const B of faces.slice(i + 1)) {
      if (A.hex === B.hex || A.ax !== B.ax || A.side !== B.side || Math.abs(A.at - B.at) > 1e-3) continue;
      const over = [0, 1, 2].every(o => o === A.ax || (A.lo[o] < B.hi[o] && B.lo[o] < A.hi[o]));
      assert.ok(!over, `${name}: a ${A.c} face and a ${B.c} face both at ${'xyz'[A.ax]} = ${A.at.toFixed(3)}`);
    }
  }
});

// The page draws in sRGB (js/render.js), so the shadow's brown is read as sRGB too, or it comes out
// a pale tan.
test('the soft shadow is the warm brown it is drawn in', () => {
  const t = blobTexture(8);
  assert.equal(t.colorSpace, THREE.SRGBColorSpace);
  t.dispose();
});

test('a doughnut\'s sprinkles lie flat on its icing, each turned its own way', () => {
  const ways = KINDS.donut.parts().filter(p => p.s[0] === 'caps').map(p => new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...p.r)));
  assert.ok(ways.length > 2);
  for (const w of ways) assert.ok(Math.abs(w.y) < 0.01, `a sprinkle stands ${w.y.toFixed(2)} up`);
  const turns = new Set(ways.map(w => ((Math.atan2(w.z, w.x) + Math.PI) % Math.PI).toFixed(2)));
  assert.equal(turns.size, ways.length, 'some sprinkles lie the same way');
});

// The flat layer the models' pictures fly on (js/fx.js), on a canvas that only notes what is drawn.
function layer() {
  const drawn = [];
  const g = new Proxy({ globalAlpha: 1, drawImage() { drawn.push(this.globalAlpha); } }, { get: (o, k) => k in o ? o[k] : () => {} });
  globalThis.window = { devicePixelRatio: 1, innerWidth: 390, innerHeight: 844 };
  return { fx: new Fx({ getContext: () => g }), drawn };
}
const picture = { complete: true, naturalWidth: 96 };

// Every pick starts a flight and a ring together, and the ring fades out sooner than the flight ends.
test('a flying picture is drawn at full strength while a ring fades beside it', () => {
  try {
    const { fx, drawn } = layer();
    fx.fly(picture, 10, 10, () => ({ x: 200, y: 600 }));
    fx.ring(10, 10, '#ffffff', 6, 26, 0.3, 3);
    for (let k = 0; k < 4; k++) fx.update(0.07);
    assert.deepEqual(drawn, [1, 1, 1, 1]);
  } finally {
    delete globalThis.window;
  }
});

test('when the board jumps, the flights and rings go at once and no flight lands', () => {
  try {
    const { fx, drawn } = layer();
    let landed = 0;
    fx.fly(picture, 10, 10, () => ({ x: 200, y: 600 }), { onEnd: () => landed++ });
    fx.ring(10, 10, '#ffffff', 6, 26, 0.3, 3);
    fx.update(0.1);
    fx.cancel();
    assert.equal(fx.busy, false);
    fx.update(1);
    assert.equal(landed, 0);
    assert.equal(drawn.length, 1);
  } finally {
    delete globalThis.window;
  }
});

// The room's decoration (js/models.js decor()): each room is a lived-in cartoon room for every play
// floor the levels use, with all of it in the margin round the play floor or on the walls.
const GRIDS = [[8, 8], [9, 9], [11, 10], [13, 12], [13, 13]];
const placed = p => {
  const b = partsBox(p.parts, p.turn);
  return { x0: b.x0 + p.at[0], x1: b.x1 + p.at[0], y0: b.y0 + p.at[1], y1: b.y1 + p.at[1], z0: b.z0 + p.at[2], z1: b.z1 + p.at[2] };
};

test('every room has at least 8 pieces of decoration, each on a wall or always shown', () => {
  for (const room of Object.keys(ROOMS)) for (const [W, D] of GRIDS) {
    const pieces = decor(room, W, D);
    assert.ok(pieces.length >= 8, `${room} ${W}x${D}: ${pieces.length} pieces`);
    for (const [i, p] of pieces.entries()) {
      assert.ok([0, 1, 2, 3, null].includes(p.side), `${room} piece ${i}: side ${p.side}`);
      assert.ok(Array.isArray(p.parts) && p.parts.length, `${room} piece ${i}: no parts`);
      assert.ok(p.at.length === 3 && p.at.every(Number.isFinite) && Number.isFinite(p.turn), `${room} piece ${i}: where`);
    }
    // most of it on the two walls the camera starts looking at
    const back = pieces.filter(p => p.side === 0 || p.side === 2).length;
    assert.ok(back >= pieces.length / 2, `${room} ${W}x${D}: only ${back} of ${pieces.length} on the back walls`);
  }
});

test('the decoration stays in the margin or on its wall: never over the play floor, outside the walls or above them', () => {
  const e = 0.005;
  for (const room of Object.keys(ROOMS)) for (const [W, D] of GRIDS) {
    const hx = W / 2 + MARGIN, hz = D / 2 + MARGIN;
    for (const [i, p] of decor(room, W, D).entries()) {
      const b = placed(p), at = `${room} ${W}x${D} piece ${i} (side ${p.side})`;
      assert.ok(b.y0 >= -0.01 && b.y1 <= WALL_TOP + 1e-9, `${at}: from ${b.y0.toFixed(3)} to ${b.y1.toFixed(3)} high`);
      assert.ok(b.x0 >= -hx - e && b.x1 <= hx + e && b.z0 >= -hz - e && b.z1 <= hz + e, `${at}: through a wall`);
      const over = b.x0 < W / 2 - e && b.x1 > -W / 2 + e && b.z0 < D / 2 - e && b.z1 > -D / 2 + e;
      assert.ok(!over, `${at}: over the play floor (x ${b.x0.toFixed(2)} to ${b.x1.toFixed(2)}, z ${b.z0.toFixed(2)} to ${b.z1.toFixed(2)})`);
      // a piece on a wall stands against that wall: its back within the margin of it
      const gap = [b.x0 + hx, hx - b.x1, b.z0 + hz, hz - b.z1][p.side];
      if (p.side !== null) assert.ok(gap <= MARGIN, `${at}: ${gap.toFixed(2)} from its wall`);
      // a piece always shown lies flat (a rug): it hides nothing as the room turns
      if (p.side === null) assert.ok(b.y1 <= 0.05, `${at}: shown always yet ${b.y1.toFixed(2)} high`);
    }
  }
});

test('a room\'s decoration costs at most 60,000 triangles', () => {
  for (const room of Object.keys(ROOMS)) {
    const n = decor(room, 13, 12).reduce((a, p) => a + triangles(p.parts), 0);
    assert.ok(n <= 60000, `${room}: ${n} triangles`);
  }
});

test('every room names a wallpaper pattern and its colour', () => {
  for (const [key, room] of Object.entries(ROOMS)) {
    assert.ok(['stripes', 'dots', 'tiles', 'bricks', 'planks'].includes(room.pattern), `${key}: pattern ${room.pattern}`);
    assert.match(room.accent, /^#[0-9a-f]{6}$/, `${key}: accent ${room.accent}`);
  }
});
