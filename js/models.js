// The things and the room's furniture, drawn in code as little grids of cubes. x runs left to
// right, y is up, z toward the front. A thing stands on a floor cell of 6 by 6 voxels and keeps to
// at most 5 by 5 of it, so neighbours never touch.
//
// To add a kind: write a function below that returns its voxels for a look (0 is the one the game
// draws; 1 and 2 are spare colourings), add it to KINDS with its name and its cubby's colour, then
// use it in a level's `kinds` (js/levels.js). Each kind needs its own shape and, within a level, its
// own `main` colour (at least a quarter of its cubes; the tests check both).

export const COLORS = {
  red: '#ff4b5c', orange: '#ff9a2e', yellow: '#ffd23f', green: '#36c46f', teal: '#1fc6bd',
  blue: '#3f7cff', purple: '#9a5cf5', pink: '#ff6fb3', white: '#f7f2e8', brown: '#a2683f',
  charcoal: '#3a3e4b', cream: '#ffd7a3', grey: '#a7aec0', terracotta: '#e0714a', tan: '#c98a4b',
  lilac: '#c7a6ff', sky: '#9fd8ff', mint: '#8fe3b0', honey: '#e8a948', choc: '#7a4a2e', leaf: '#2fa05a',
  navy: '#2d3f8f', rose: '#ffb3c7', black: '#2a2a33', teddy: '#c98f5c',
};

// v(list, x0, x1, y0, y1, z0, z1, colour): fill a box of voxels (both ends included).
function box(out, x0, x1, y0, y1, z0, z1, c) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) out.push([x, y, z, c]);
  return out;
}
// Later voxels replace earlier ones at the same place.
function tidy(list) {
  const m = new Map();
  for (const v of list) m.set(`${v[0]},${v[1]},${v[2]}`, v);
  return [...m.values()].filter(v => v[3]);
}

const pickLook = (look, options) => options[look % options.length];

export const KINDS = {
  book: { main: 'blue', name: 'Books', crate: '#9fd8ff', make(look) {
    const c = pickLook(look, ['blue', 'red', 'green']);
    const o = [];
    box(o, 0, 4, 0, 0, 0, 3, c); box(o, 0, 4, 2, 2, 0, 3, c);
    box(o, 0, 3, 1, 1, 0, 3, 'white'); box(o, 4, 4, 1, 1, 0, 3, c);
    box(o, 1, 2, 2, 2, 1, 2, 'yellow');
    return tidy(o);
  } },
  sock: { main: 'pink', name: 'Socks', crate: '#ffc2dc', make(look) {
    const [c, s] = pickLook(look, [['pink', 'white'], ['teal', 'white'], ['orange', 'yellow']]);
    const o = [];
    box(o, 1, 2, 0, 4, 1, 2, c); box(o, 1, 4, 0, 1, 1, 2, c);
    box(o, 1, 2, 4, 4, 1, 2, s); box(o, 1, 2, 2, 2, 1, 2, s); box(o, 4, 4, 0, 1, 1, 2, s);
    return tidy(o);
  } },
  teddy: { main: 'teddy', name: 'Teddies', crate: '#f2c99a', make(look) {
    const [c, m] = pickLook(look, [['teddy', 'cream'], ['honey', 'cream'], ['grey', 'white']]);
    const o = [];
    box(o, 1, 3, 0, 2, 1, 3, c); box(o, 0, 0, 0, 0, 2, 3, c); box(o, 4, 4, 0, 0, 2, 3, c);
    box(o, 1, 3, 3, 5, 1, 3, c); box(o, 1, 1, 6, 6, 2, 2, c); box(o, 3, 3, 6, 6, 2, 2, c);
    box(o, 2, 2, 3, 3, 4, 4, m); box(o, 2, 2, 1, 1, 4, 4, m);
    box(o, 1, 1, 4, 4, 4, 4, 'black'); box(o, 3, 3, 4, 4, 4, 4, 'black');
    return tidy(o);
  } },
  ball: { main: 'orange', name: 'Balls', crate: '#ffd0a6', make(look) {
    const [c, seam] = pickLook(look, [['orange', 'black'], ['red', 'white'], ['yellow', 'blue']]);
    const o = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 5; z++) {
      if ((x - 2) ** 2 + (y - 2) ** 2 + (z - 2) ** 2 <= 5.5) o.push([x, y, z, x === 2 || y === 2 ? seam : c]);
    }
    return o;
  } },
  duck: { main: 'yellow', name: 'Ducks', crate: '#ffe48a', make(look) {
    const c = pickLook(look, ['yellow', 'white', 'pink']);
    const o = [];
    box(o, 0, 3, 0, 1, 1, 3, c); box(o, 0, 0, 2, 2, 2, 2, c);
    box(o, 2, 3, 2, 3, 1, 3, c); box(o, 4, 4, 2, 2, 2, 2, 'orange');
    box(o, 3, 3, 3, 3, 1, 1, 'black'); box(o, 3, 3, 3, 3, 3, 3, 'black');
    return tidy(o);
  } },
  block: { main: 'green', name: 'Blocks', crate: '#c9e8a4', make(look) {
    const [c, l] = pickLook(look, [['green', 'white'], ['blue', 'yellow'], ['red', 'white']]);
    const o = [];
    box(o, 0, 3, 0, 3, 0, 3, c);
    // a letter, a little plus, on the top and the faces you see
    for (const [x, y, z] of [[1, 3, 1], [2, 3, 1], [1, 3, 2], [2, 3, 2], [1, 1, 3], [2, 1, 3], [1, 2, 3], [2, 2, 3], [3, 1, 1], [3, 2, 1], [3, 1, 2], [3, 2, 2]]) o.push([x, y, z, l]);
    return tidy(o);
  } },
  car: { main: 'red', name: 'Cars', crate: '#ffb8b8', make(look) {
    const c = pickLook(look, ['red', 'blue', 'orange']);
    const o = [];
    box(o, 0, 4, 1, 2, 1, 3, c); box(o, 1, 3, 3, 3, 1, 3, 'sky'); box(o, 1, 3, 4, 4, 1, 3, c);
    for (const x of [0, 4]) for (const z of [1, 3]) o.push([x, 0, z, 'black']);
    box(o, 4, 4, 2, 2, 1, 1, 'yellow'); box(o, 4, 4, 2, 2, 3, 3, 'yellow');
    return tidy(o);
  } },
  mug: { main: 'purple', name: 'Mugs', crate: '#d9c8ff', make(look) {
    const [c, d] = pickLook(look, [['purple', 'white'], ['teal', 'white'], ['white', 'red']]);
    const o = [];
    box(o, 0, 2, 0, 3, 1, 3, c); box(o, 1, 1, 3, 3, 2, 2, 'choc');
    box(o, 3, 3, 1, 1, 2, 2, c); box(o, 3, 3, 2, 2, 2, 2, c); box(o, 3, 3, 3, 3, 2, 2, c); box(o, 4, 4, 1, 3, 2, 2, c);
    box(o, 0, 2, 2, 2, 3, 3, d);
    return tidy(o);
  } },
  apple: { main: 'red', name: 'Apples', crate: '#ffb7a8', make(look) {
    const c = pickLook(look, ['red', 'green', 'yellow']);
    const o = [];
    box(o, 1, 3, 0, 3, 1, 3, c); box(o, 0, 0, 1, 2, 1, 3, c); box(o, 4, 4, 1, 2, 1, 3, c);
    box(o, 1, 3, 1, 2, 0, 0, c); box(o, 1, 3, 1, 2, 4, 4, c);
    box(o, 2, 2, 4, 5, 2, 2, 'choc'); box(o, 3, 4, 5, 5, 2, 2, 'leaf');
    return tidy(o);
  } },
  donut: { main: 'pink', name: 'Doughnuts', crate: '#ffd1e6', make(look) {
    const ic = pickLook(look, ['pink', 'choc', 'white']);
    const o = [];
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) {
      const d = (x - 2) ** 2 + (z - 2) ** 2;
      if (d < 1 || d > 6) continue;
      o.push([x, 0, z, 'honey']);
      o.push([x, 1, z, (x * 3 + z) % 5 === 0 ? 'yellow' : (x + z * 2) % 7 === 0 ? 'teal' : ic]);
    }
    return o;
  } },
  bottle: { main: 'teal', name: 'Bottles', crate: '#b9eee6', make(look) {
    const c = pickLook(look, ['teal', 'lilac', 'green']);
    const o = [];
    box(o, 1, 2, 0, 3, 1, 2, c); box(o, 1, 2, 1, 2, 3, 3, 'white');
    box(o, 1, 2, 4, 4, 1, 2, c); box(o, 1, 1, 5, 5, 1, 1, 'white'); box(o, 1, 1, 6, 6, 1, 1, 'red');
    return tidy(o);
  } },
  plant: { main: 'green', name: 'Plants', crate: '#c7f0c9', make(look) {
    const [p, l] = pickLook(look, [['terracotta', 'green'], ['white', 'leaf'], ['sky', 'green']]);
    const o = [];
    box(o, 1, 3, 0, 1, 1, 3, p); box(o, 1, 3, 2, 2, 1, 3, 'choc');
    box(o, 2, 2, 3, 5, 2, 2, l); box(o, 1, 1, 4, 4, 2, 2, l); box(o, 0, 0, 5, 5, 2, 2, l);
    box(o, 3, 3, 4, 4, 2, 2, l); box(o, 4, 4, 5, 5, 2, 2, l); box(o, 2, 2, 4, 4, 1, 1, l); box(o, 2, 2, 5, 5, 0, 0, l);
    box(o, 2, 2, 4, 4, 3, 3, l); box(o, 2, 2, 5, 5, 4, 4, l);
    return tidy(o);
  } },
  shoe: { main: 'navy', name: 'Shoes', crate: '#cfd6ff', make(look) {
    const c = pickLook(look, ['navy', 'red', 'green']);
    const o = [];
    box(o, 0, 4, 0, 0, 1, 3, 'white'); box(o, 0, 4, 1, 1, 1, 3, c); box(o, 0, 1, 2, 2, 1, 3, c); box(o, 0, 0, 3, 3, 1, 3, c);
    box(o, 2, 3, 1, 1, 2, 2, 'white');
    return tidy(o);
  } },
  cap: { main: 'white', name: 'Caps', crate: '#ffd6d6', make(look) {
    const [c, b] = pickLook(look, [['white', 'red'], ['blue', 'yellow'], ['green', 'white']]);
    const o = [];
    box(o, 0, 3, 0, 1, 0, 3, c); box(o, 1, 2, 2, 2, 1, 2, c); box(o, 4, 4, 0, 0, 0, 3, b);
    box(o, 1, 1, 2, 2, 1, 1, b);
    return tidy(o);
  } },
  clock: { main: 'pink', name: 'Clocks', crate: '#ffd0ea', make(look) {
    const c = pickLook(look, ['pink', 'teal', 'yellow']);
    const o = [];
    box(o, 0, 4, 0, 3, 1, 2, c); box(o, 1, 3, 1, 2, 3, 3, 'white'); box(o, 2, 2, 2, 2, 3, 3, 'black');
    box(o, 0, 0, 4, 4, 1, 2, 'grey'); box(o, 4, 4, 4, 4, 1, 2, 'grey'); box(o, 2, 2, 4, 4, 1, 1, c);
    return tidy(o);
  } },
  gift: { main: 'purple', name: 'Gifts', crate: '#e7c9ff', make(look) {
    const [c, r] = pickLook(look, [['purple', 'yellow'], ['red', 'white'], ['teal', 'pink']]);
    const o = [];
    box(o, 0, 4, 0, 2, 0, 4, c);
    box(o, 2, 2, 0, 2, 0, 4, r); box(o, 0, 4, 0, 2, 2, 2, r);
    box(o, 1, 1, 3, 3, 2, 2, r); box(o, 3, 3, 3, 3, 2, 2, r); box(o, 2, 2, 3, 3, 1, 1, r); box(o, 2, 2, 3, 3, 3, 3, r);
    return tidy(o);
  } },
  crayon: { main: 'yellow', name: 'Crayons', crate: '#ffe7a8', make(look) {
    const c = pickLook(look, ['yellow', 'red', 'green']);
    const o = [];
    box(o, 0, 3, 0, 1, 1, 2, c); box(o, 1, 2, 0, 1, 1, 2, 'white'); box(o, 4, 4, 0, 1, 1, 2, 'cream');
    o.push([5, 0, 1, c]);
    // Pulled in to the 5 voxels before tidy(), so the tip's coloured cube replaces the cream one there.
    return tidy(o.map(([x, y, z, k]) => [Math.min(x, 4), y, z, k]));
  } },
  rocket: { main: 'sky', name: 'Rockets', crate: '#c4d3ff', make(look) {
    const c = pickLook(look, ['red', 'blue', 'purple']);
    const o = [];
    box(o, 1, 2, 0, 4, 1, 2, 'sky'); box(o, 1, 2, 5, 5, 1, 2, c); box(o, 1, 2, 3, 3, 3, 3, 'white');
    box(o, 0, 0, 0, 1, 1, 2, c); box(o, 3, 3, 0, 1, 1, 2, c);
    return tidy(o);
  } },
};

// How tall each kind stands, in voxels (stacks are built from these).
export function heightOf(kind) {
  if (!KINDS[kind]._h) KINDS[kind]._h = Math.max(...KINDS[kind].make(0).map(v => v[1])) + 1;
  return KINDS[kind]._h;
}

// A thing's voxels, centred on its cell: [x, y, z, colour name] with x and z from -2 to 2 (a 5 by 5
// footprint whose middle is 0), turned a quarter at a time. Every thing of a kind wears its kind's
// first look, so a kind is one shape and one colouring wherever it lies (the other looks are spares).
export function thingVoxels(kind, look, turn) {
  const vs = KINDS[kind].make(0);
  let minX = 9, maxX = -9, minZ = 9, maxZ = -9;
  for (const [x, , z] of vs) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  return vs.map(([x, y, z, c]) => {
    let dx = x - cx, dz = z - cz;
    for (let k = 0; k < turn; k++) [dx, dz] = [-dz, dx];
    return [dx, y, dz, c];
  });
}

// The room's look, one per level's `room`: floor tiles, walls, and a piece of furniture in the
// cells the level keeps clear (`keep`).
export const ROOMS = {
  bedroom: { floor: ['#f3d9b8', '#ead0ad'], wall: '#fff1e2', trim: '#f2c4a8', furniture: 'bed' },
  playroom: { floor: ['#d9f0ff', '#c9e6fb'], wall: '#fff6d6', trim: '#ffcf8a', furniture: 'chest' },
  kitchen: { floor: ['#ffffff', '#e7e9f2'], wall: '#e8fbf3', trim: '#9fd8c4', furniture: 'counter' },
  bathroom: { floor: ['#e3f4ff', '#cfe8fb'], wall: '#f4fbff', trim: '#9fd8ff', furniture: 'tub' },
  study: { floor: ['#e6c9a3', '#dcbd95'], wall: '#f1ecff', trim: '#c7a6ff', furniture: 'desk' },
  garage: { floor: ['#d7dbe4', '#cdd1db'], wall: '#eef0f5', trim: '#a7aec0', furniture: 'bench' },
  laundry: { floor: ['#fdeef6', '#f6e0ec'], wall: '#f8fcff', trim: '#ffb3c7', furniture: 'washer' },
  attic: { floor: ['#d8b48c', '#cda97f'], wall: '#f7e6d0', trim: '#c98a4b', furniture: 'trunk' },
  studio: { floor: ['#fbf3e4', '#f1e6d1'], wall: '#fffaf2', trim: '#ff9a2e', furniture: 'easel' },
  greenhouse: { floor: ['#d6efd0', '#c8e6c0'], wall: '#effcf0', trim: '#36c46f', furniture: 'planter' },
  beach: { floor: ['#ffe8b8', '#f8dda6'], wall: '#e6f7ff', trim: '#1fc6bd', furniture: 'surf' },
  treehouse: { floor: ['#c99c6c', '#bd8f60'], wall: '#f3e2c8', trim: '#2fa05a', furniture: 'ladder' },
};

// Furniture, in voxels of the same size as the things', standing in a 6 by 6 cell (or two).
export function furniture(name, room) {
  const o = [];
  const t = room.trim;
  switch (name) {
    case 'bed': box(o, 0, 11, 0, 2, 0, 5, '#a2683f'); box(o, 0, 11, 3, 3, 0, 5, '#ffffff'); box(o, 4, 11, 4, 4, 0, 5, t); box(o, 0, 2, 4, 4, 1, 4, '#ffffff'); box(o, 0, 0, 3, 7, 0, 5, '#a2683f'); break;
    case 'chest': box(o, 0, 5, 0, 3, 0, 4, '#e8a948'); box(o, 0, 5, 4, 4, 0, 4, t); box(o, 2, 3, 2, 2, 5, 5, '#3a3e4b'); break;
    case 'counter': box(o, 0, 17, 0, 4, 0, 4, '#ffffff'); box(o, 0, 17, 5, 5, 0, 5, t); for (let x = 1; x < 17; x += 6) box(o, x, x + 3, 2, 2, 5, 5, '#a7aec0'); break;
    case 'tub': box(o, 0, 5, 0, 3, 0, 9, '#ffffff'); box(o, 1, 4, 3, 3, 1, 8, '#9fd8ff'); box(o, 2, 3, 4, 5, 0, 0, '#a7aec0'); break;
    case 'desk': box(o, 0, 11, 4, 4, 0, 4, '#c98a4b'); box(o, 0, 0, 0, 3, 0, 4, '#a2683f'); box(o, 11, 11, 0, 3, 0, 4, '#a2683f'); box(o, 4, 6, 5, 7, 1, 1, '#3a3e4b'); break;
    case 'bench': box(o, 0, 11, 3, 3, 0, 5, '#a2683f'); box(o, 0, 1, 0, 2, 0, 5, '#3a3e4b'); box(o, 10, 11, 0, 2, 0, 5, '#3a3e4b'); box(o, 3, 5, 4, 4, 1, 2, '#ff4b5c'); break;
    case 'washer': box(o, 0, 5, 0, 5, 0, 5, '#ffffff'); box(o, 1, 4, 1, 4, 5, 5, '#a7aec0'); box(o, 2, 3, 2, 3, 5, 5, '#9fd8ff'); box(o, 6, 11, 0, 5, 0, 5, '#ffffff'); box(o, 7, 10, 1, 4, 5, 5, '#a7aec0'); break;
    case 'trunk': box(o, 0, 5, 0, 3, 0, 4, '#7a4a2e'); box(o, 0, 5, 4, 4, 0, 4, '#a2683f'); box(o, 0, 5, 2, 2, 5, 5, '#e8a948'); break;
    case 'easel': box(o, 1, 1, 0, 8, 2, 2, '#a2683f'); box(o, 4, 4, 0, 8, 2, 2, '#a2683f'); box(o, 0, 5, 3, 7, 3, 3, '#ffffff'); box(o, 1, 2, 4, 5, 4, 4, '#ff6fb3'); box(o, 3, 4, 5, 6, 4, 4, '#3f7cff'); break;
    case 'planter': box(o, 0, 5, 0, 2, 0, 11, '#e0714a'); box(o, 0, 5, 3, 3, 0, 11, '#7a4a2e'); for (let z = 1; z < 11; z += 3) box(o, 2, 3, 4, 6, z, z + 1, '#36c46f'); break;
    case 'surf': box(o, 2, 3, 0, 11, 0, 0, '#1fc6bd'); box(o, 2, 3, 2, 9, 1, 1, '#ffd23f'); box(o, 0, 5, 0, 0, 0, 5, '#ffe8b8'); break;
    case 'ladder': box(o, 0, 0, 0, 11, 2, 2, '#a2683f'); box(o, 5, 5, 0, 11, 2, 2, '#a2683f'); for (let y = 1; y < 11; y += 3) box(o, 0, 5, y, y, 2, 2, '#c98a4b'); break;
  }
  // The boxes overlap (water in the tub, a pillow on the bed); the later one keeps the place.
  return tidy(o);
}
