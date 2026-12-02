import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { KINDS, ROOMS, COLORS, furniture, partsBox, thingBox } from '../js/models.js';
import { Fx } from '../js/fx.js';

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

test('every piece of furniture stands in the cells its rooms keep clear', () => {
  for (const spec of LEVELS) {
    const room = ROOMS[spec.room];
    const parts = furniture(room.furniture, room);
    assert.ok(parts.length, `${spec.name}: no ${room.furniture}`);
    // Furniture is placed from the corner of the first kept cell (js/render.js).
    const [kx, kz] = spec.keep[0];
    const kept = new Set(spec.keep.map(([x, z]) => `${x},${z}`));
    for (const part of parts) {
      known(part, room.furniture);
      const b = partsBox([part]);
      for (const x of [b.x0 + 0.02, b.x1 - 0.02]) for (const z of [b.z0 + 0.02, b.z1 - 0.02]) {
        const cell = `${kx + Math.floor(x)},${kz + Math.floor(z)}`;
        assert.ok(kept.has(cell), `${spec.name}: ${room.furniture} has a ${part.s[0]} in cell ${cell}`);
      }
    }
  }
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
