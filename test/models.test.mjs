import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { KINDS, ROOMS, furniture, thingVoxels } from '../js/models.js';
import { Fx } from '../js/fx.js';

// Two cubes at one place draw over each other in two colours, so each place holds one cube.
const doubled = vox => {
  const seen = new Set(), twice = [];
  for (const [x, y, z] of vox) {
    const at = `${x},${y},${z}`;
    if (seen.has(at)) twice.push(at);
    seen.add(at);
  }
  return twice;
};

test('every thing has one cube to a place and keeps to 5 by 5 voxels of its cell, in every look and turn', () => {
  for (const [kind, K] of Object.entries(KINDS)) {
    for (const look of [0, 1, 2]) {
      const vox = K.make(look);
      assert.deepEqual(doubled(vox), [], `${kind}, look ${look}: doubled cubes`);
      for (const axis of [0, 2]) {
        const span = Math.max(...vox.map(v => v[axis])) - Math.min(...vox.map(v => v[axis])) + 1;
        assert.ok(span <= 5, `${kind}, look ${look}: ${span} voxels along ${axis ? 'z' : 'x'}`);
      }
    }
    for (let turn = 0; turn < 4; turn++) {
      for (const [x, , z] of thingVoxels(kind, 0, turn)) {
        assert.ok(Math.abs(x) <= 2 && Math.abs(z) <= 2, `${kind}, turn ${turn}: a cube at ${x}, ${z}`);
      }
    }
  }
});

test('every piece of furniture has one cube to a place and stands in the cells its rooms keep clear', () => {
  for (const spec of LEVELS) {
    const room = ROOMS[spec.room];
    const vox = furniture(room.furniture, room);
    assert.deepEqual(doubled(vox), [], `${room.furniture}: doubled cubes`);
    // Furniture is drawn 6 voxels to a cell from the first kept cell (js/render.js).
    const [kx, kz] = spec.keep[0];
    const kept = new Set(spec.keep.map(([x, z]) => `${x},${z}`));
    for (const [x, , z] of vox) {
      const cell = `${kx + Math.floor(x / 6)},${kz + Math.floor(z / 6)}`;
      assert.ok(kept.has(cell), `${spec.name}: ${room.furniture} has a cube in cell ${cell}`);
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
