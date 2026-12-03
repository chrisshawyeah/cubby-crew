// The things and the room's furniture, drawn in code as chunky cartoon models: each is a list of
// rounded parts (js/toon.js turns a list into one outlined, toon-shaded geometry). x runs left to
// right, y is up, z toward the front, in floor cells (a cell is 1). A thing stands on the floor of
// its cell, keeps within it (x and z from -0.5 to 0.5) so neighbours never touch, and stands `tall`
// cells high: what rests on it rests at that height. Nothing here needs three.js or a page.
//
// A part: { s: shape, c: colour (a name in COLORS or a #hex), p: [x, y, z] (its middle; a dome's
// base), r: [x, y, z] turns in radians (applied z, then y, then x), k: [x, y, z] stretch }.
// Shapes: ['box', w, h, d, rounding], ['ball', r], ['puck', top r, bottom r, h, rounding],
// ['ring', r, tube] (standing upright, facing z), ['cone', r, h], ['dome', r, h], ['caps', r, length].
//
// To add a kind: write its parts below, add it to KINDS with its name, its cubby's colour, its
// height and its `main` colour, then use it in a level's `kinds` (js/levels.js). Each kind needs its
// own shape and, within a level, its own main colour (at least a quarter of it; the tests check both).

// A bright cartoon palette: saturated and warm, whites a warm ivory, darks warm too.
export const COLORS = {
  red: '#ff4f58', orange: '#ff9324', yellow: '#ffd23a', green: '#52c75e', teal: '#22c3b4',
  blue: '#3f86ff', purple: '#9d5cf6', pink: '#ff73b2', white: '#fff8ec', brown: '#b06a3b',
  charcoal: '#3f3a4a', cream: '#ffe2b8', grey: '#b7bccb', terracotta: '#ec7249', tan: '#dca063',
  lilac: '#c9a8ff', sky: '#86cdff', mint: '#8fe6b4', honey: '#f2ab3c', choc: '#7a4529', leaf: '#2f9f4f',
  navy: '#3550b8', rose: '#ffb1c6', black: '#2e2a35', teddy: '#d9975c', peach: '#ffc79c',
};

const P = (s, c, p, r, k) => ({ s, c, p, ...(r ? { r } : {}), ...(k ? { k } : {}) });
const TAU = Math.PI * 2, Q = Math.PI / 2;
const around = (n, f) => Array.from({ length: n }, (_, i) => f(i * TAU / n, i));

export const KINDS = {
  book: { main: 'blue', name: 'Books', crate: '#9fd8ff', tall: 0.62, parts: () => [
    P(['box', 0.96, 0.13, 0.76, 0.05], 'blue', [0, 0.065, 0]),
    P(['box', 0.84, 0.36, 0.68, 0.03], 'white', [0.04, 0.3, 0]),
    P(['box', 0.96, 0.13, 0.76, 0.05], 'blue', [0, 0.535, 0]),
    P(['box', 0.17, 0.6, 0.76, 0.07], 'blue', [-0.4, 0.3, 0]),
    P(['box', 0.42, 0.03, 0.32, 0.015], 'yellow', [0.08, 0.605, 0]),
    P(['box', 0.06, 0.18, 0.03, 0.01], 'red', [0.2, 0.36, 0.38]),
  ] },
  sock: { main: 'pink', name: 'Socks', crate: '#ffc2dc', tall: 0.98, parts: () => [
    P(['caps', 0.17, 0.5], 'pink', [-0.12, 0.52, 0]),
    P(['caps', 0.17, 0.36], 'pink', [0.05, 0.17, 0], [0, 0, Q]),
    P(['ball', 0.172], 'white', [0.24, 0.17, 0]),
    P(['ball', 0.15], 'white', [-0.17, 0.15, 0]),
    P(['puck', 0.19, 0.19, 0.14, 0.05], 'white', [-0.12, 0.9, 0]),
    P(['puck', 0.176, 0.176, 0.07, 0.02], 'white', [-0.12, 0.62, 0]),
  ] },
  teddy: { main: 'teddy', name: 'Teddies', crate: '#f2c99a', tall: 1.36, parts: () => [
    P(['ball', 0.3], 'teddy', [0, 0.38, -0.02], null, [1.05, 1.1, 0.95]),
    P(['ball', 0.19], 'cream', [0, 0.36, 0.17], null, [1, 1.1, 0.6]),
    P(['ball', 0.31], 'teddy', [0, 0.96, 0]),
    ...[-1, 1].flatMap(s => [
      P(['ball', 0.11], 'teddy', [s * 0.22, 1.2, -0.03]),
      P(['ball', 0.06], 'cream', [s * 0.22, 1.2, 0.05], null, [1, 1, 0.5]),
      P(['ball', 0.042], 'black', [s * 0.115, 1.02, 0.26]),
      P(['caps', 0.085, 0.2], 'teddy', [s * 0.3, 0.47, 0.06], [0, 0, s * 0.5]),
      P(['ball', 0.13], 'teddy', [s * 0.17, 0.12, 0.14], null, [1, 0.9, 1.2]),
    ]),
    P(['ball', 0.12], 'cream', [0, 0.88, 0.24], null, [1.15, 0.9, 0.8]),
    P(['ball', 0.048], 'black', [0, 0.92, 0.34]),
    // A red scarf round the neck and its knot, so a teddy reads as one from behind too.
    P(['ring', 0.21, 0.06], 'red', [0, 0.68, 0], [Q, 0, 0], [1, 1, 0.9]),
    P(['ball', 0.08], 'red', [0.12, 0.62, 0.2], null, [1, 1.2, 0.7]),
    P(['ball', 0.08], 'cream', [0, 0.2, -0.3]),
  ] },
  ball: { main: 'orange', name: 'Balls', crate: '#ffd0a6', tall: 0.95, parts: () => [
    P(['ball', 0.47], 'orange', [0, 0.475, 0]),
    P(['ring', 0.469, 0.012], 'choc', [0, 0.475, 0]),
    P(['ring', 0.469, 0.012], 'choc', [0, 0.475, 0], [0, Q, 0]),
    P(['ring', 0.469, 0.012], 'choc', [0, 0.475, 0], [Q, 0, 0]),
  ] },
  duck: { main: 'yellow', name: 'Ducks', crate: '#ffe48a', tall: 0.8, parts: () => [
    P(['ball', 0.3], 'yellow', [-0.05, 0.27, 0], null, [1.35, 0.9, 1.05]),
    P(['ball', 0.12], 'yellow', [-0.33, 0.42, 0], [0, 0, -0.7], [1.35, 0.75, 0.85]),
    P(['ball', 0.21], 'yellow', [0.17, 0.59, 0]),
    P(['ball', 0.1], 'orange', [0.37, 0.55, 0], null, [1.2, 0.55, 1.1]),
    ...[-1, 1].flatMap(s => [
      P(['ball', 0.04], 'black', [0.3, 0.66, s * 0.12]),
      P(['ball', 0.14], 'honey', [-0.08, 0.33, s * 0.28], null, [1.4, 0.8, 0.35]),
    ]),
  ] },
  block: { main: 'green', name: 'Blocks', crate: '#c9e8a4', tall: 0.78, parts: () => [
    P(['box', 0.76, 0.76, 0.76, 0.12], 'green', [0, 0.38, 0]),
    P(['box', 0.44, 0.44, 0.04, 0.06], 'yellow', [0, 0.38, 0.375]),
    P(['box', 0.44, 0.44, 0.04, 0.06], 'yellow', [0, 0.38, -0.375]),
    P(['box', 0.04, 0.44, 0.44, 0.06], 'pink', [0.375, 0.38, 0]),
    P(['box', 0.04, 0.44, 0.44, 0.06], 'pink', [-0.375, 0.38, 0]),
    P(['box', 0.44, 0.04, 0.44, 0.06], 'sky', [0, 0.755, 0]),
  ] },
  car: { main: 'red', name: 'Cars', crate: '#ffb8b8', tall: 0.84, parts: () => [
    P(['box', 0.96, 0.34, 0.56, 0.14], 'red', [0, 0.36, 0]),
    P(['box', 0.5, 0.3, 0.48, 0.12], 'red', [-0.06, 0.66, 0]),
    P(['box', 0.42, 0.17, 0.5, 0.06], 'sky', [-0.06, 0.68, 0]),
    P(['box', 0.52, 0.17, 0.38, 0.06], 'sky', [-0.06, 0.68, 0]),
    ...[-1, 1].flatMap(sx => [-1, 1].flatMap(sz => [
      P(['puck', 0.16, 0.16, 0.1, 0.03], 'charcoal', [sx * 0.29, 0.16, sz * 0.26], [Q, 0, 0]),
      P(['puck', 0.06, 0.06, 0.1, 0.02], 'grey', [sx * 0.29, 0.16, sz * 0.27], [Q, 0, 0]),
    ])),
    P(['ball', 0.06], 'yellow', [0.43, 0.4, 0.16]), P(['ball', 0.06], 'yellow', [0.43, 0.4, -0.16]),
  ] },
  mug: { main: 'purple', name: 'Mugs', crate: '#d9c8ff', tall: 0.62, parts: () => [
    P(['puck', 0.29, 0.27, 0.6, 0.06], 'purple', [-0.06, 0.3, 0]),
    P(['puck', 0.24, 0.24, 0.04, 0.015], 'choc', [-0.06, 0.585, 0]),
    P(['ring', 0.15, 0.055], 'purple', [0.24, 0.32, 0]),
    P(['ball', 0.08], 'white', [-0.06, 0.33, 0.27], null, [1, 1, 0.35]),
  ] },
  apple: { main: 'red', name: 'Apples', crate: '#ffb7a8', tall: 0.95, parts: () => [
    P(['ball', 0.43], 'red', [0, 0.4, 0], null, [1, 0.92, 1]),
    P(['caps', 0.035, 0.14], 'choc', [0.02, 0.84, 0], [0, 0, -0.2]),
    P(['ball', 0.13], 'leaf', [0.15, 0.87, 0], [0, 0, -0.5], [1, 0.3, 0.55]),
    P(['ball', 0.08], 'white', [-0.18, 0.56, 0.27], null, [1, 1.3, 0.5]),
  ] },
  donut: { main: 'pink', name: 'Doughnuts', crate: '#ffd1e6', tall: 0.34, parts: () => [
    P(['ring', 0.26, 0.16], 'honey', [0, 0.16, 0], [Q, 0, 0]),
    P(['ring', 0.26, 0.145], 'pink', [0, 0.22, 0], [Q, 0, 0], [1, 1, 0.7]),
    ...around(7, (a, i) => P(['caps', 0.022, 0.06], ['white', 'yellow', 'sky', 'mint'][i % 4], [Math.cos(a) * 0.27, 0.325, Math.sin(a) * 0.27], [0, a * 1.7, Q])),
  ] },
  bottle: { main: 'teal', name: 'Bottles', crate: '#b9eee6', tall: 1.22, parts: () => [
    P(['puck', 0.21, 0.21, 0.78, 0.08], 'teal', [0, 0.39, 0]),
    P(['ball', 0.21], 'teal', [0, 0.78, 0], null, [1, 0.6, 1]),
    P(['puck', 0.085, 0.085, 0.2, 0.03], 'teal', [0, 0.98, 0]),
    P(['puck', 0.115, 0.115, 0.16, 0.04], 'red', [0, 1.13, 0]),
    P(['puck', 0.216, 0.216, 0.3, 0.02], 'white', [0, 0.4, 0]),
    P(['ball', 0.07], 'teal', [0, 0.42, 0.2], null, [0.8, 1.1, 0.4]),
    P(['box', 0.05, 0.4, 0.03, 0.02], 'white', [-0.1, 0.68, 0.17]),
  ] },
  plant: { main: 'green', name: 'Plants', crate: '#c7f0c9', tall: 1.12, parts: () => [
    P(['puck', 0.3, 0.22, 0.42, 0.05], 'terracotta', [0, 0.21, 0]),
    P(['puck', 0.33, 0.33, 0.1, 0.04], 'terracotta', [0, 0.42, 0]),
    P(['puck', 0.27, 0.27, 0.04, 0.01], 'choc', [0, 0.47, 0]),
    ...around(5, (a, i) => P(['ball', 0.3], i % 2 ? 'leaf' : 'green', [Math.cos(a) * 0.14, 0.74, Math.sin(a) * 0.14], [0, Math.PI - a, 0.55], [0.4, 1, 0.55])),
    P(['ball', 0.3], 'green', [0, 0.82, 0], null, [0.4, 1, 0.5]),
  ] },
  shoe: { main: 'purple', name: 'Shoes', crate: '#e3d4ff', tall: 0.64, parts: () => [
    P(['box', 0.92, 0.14, 0.42, 0.07], 'white', [0, 0.07, 0]),
    P(['ball', 0.24], 'purple', [0.22, 0.2, 0], null, [1.15, 0.75, 0.85]),
    P(['box', 0.55, 0.36, 0.4, 0.14], 'purple', [-0.12, 0.3, 0]),
    P(['box', 0.36, 0.2, 0.4, 0.1], 'purple', [-0.24, 0.52, 0]),
    P(['ball', 0.12], 'charcoal', [-0.22, 0.61, 0], null, [1.3, 0.3, 1]),
    P(['box', 0.32, 0.06, 0.41, 0.03], 'white', [-0.1, 0.3, 0]),
    P(['box', 0.05, 0.03, 0.3, 0.015], 'white', [0.02, 0.48, 0]),
    P(['box', 0.05, 0.03, 0.3, 0.015], 'white', [0.12, 0.42, 0]),
  ] },
  cap: { main: 'white', name: 'Caps', crate: '#ffd6d6', tall: 0.42, parts: () => [
    P(['dome', 0.33, 0.36], 'white', [-0.08, 0.02, 0]),
    P(['puck', 0.335, 0.335, 0.05, 0.02], 'red', [-0.08, 0.045, 0]),
    P(['ball', 0.12], 'red', [0.19, 0.2, 0], null, [0.3, 1, 1]),
    P(['puck', 0.27, 0.27, 0.05, 0.025], 'red', [0.21, 0.045, 0], null, [1, 1, 1.1]),
    P(['ball', 0.05], 'red', [-0.08, 0.38, 0]),
  ] },
  clock: { main: 'pink', name: 'Clocks', crate: '#ffd0ea', tall: 0.92, parts: () => [
    P(['puck', 0.36, 0.36, 0.26, 0.08], 'pink', [0, 0.46, 0], [Q, 0, 0]),
    P(['puck', 0.28, 0.28, 0.04, 0.015], 'white', [0, 0.46, 0.13], [Q, 0, 0]),
    P(['box', 0.035, 0.18, 0.02, 0.01], 'black', [0, 0.53, 0.155]),
    P(['box', 0.14, 0.035, 0.02, 0.01], 'black', [0.06, 0.46, 0.155]),
    P(['ball', 0.03], 'black', [0, 0.46, 0.16]),
    ...[-1, 1].flatMap(s => [
      P(['dome', 0.14, 0.12], 'yellow', [s * 0.2, 0.76, 0], [0, 0, -s * 0.5]),
      P(['ball', 0.06], 'charcoal', [s * 0.2, 0.08, 0]),
    ]),
    P(['ball', 0.045], 'yellow', [0, 0.85, 0]),
  ] },
  gift: { main: 'purple', name: 'Gifts', crate: '#e7c9ff', tall: 0.84, parts: () => [
    P(['box', 0.78, 0.56, 0.78, 0.08], 'purple', [0, 0.28, 0]),
    P(['box', 0.86, 0.14, 0.86, 0.06], 'lilac', [0, 0.6, 0]),
    P(['box', 0.14, 0.58, 0.8, 0.03], 'yellow', [0, 0.3, 0]),
    P(['box', 0.8, 0.58, 0.14, 0.03], 'yellow', [0, 0.3, 0]),
    P(['box', 0.15, 0.15, 0.88, 0.03], 'yellow', [0, 0.6, 0]),
    P(['box', 0.88, 0.15, 0.15, 0.03], 'yellow', [0, 0.6, 0]),
    P(['ball', 0.13], 'yellow', [-0.11, 0.73, 0], [0, 0, 0.5], [1.2, 0.7, 0.6]),
    P(['ball', 0.13], 'yellow', [0.11, 0.73, 0], [0, 0, -0.5], [1.2, 0.7, 0.6]),
    P(['ball', 0.06], 'honey', [0, 0.71, 0]),
  ] },
  crayon: { main: 'yellow', name: 'Crayons', crate: '#ffe7a8', tall: 0.3, parts: () => [
    P(['puck', 0.15, 0.15, 0.7, 0.04], 'yellow', [-0.12, 0.15, 0], [0, 0, Q]),
    P(['cone', 0.15, 0.26], 'yellow', [0.36, 0.15, 0], [0, 0, -Q]),
    P(['puck', 0.156, 0.156, 0.4, 0.02], 'white', [-0.14, 0.15, 0], [0, 0, Q]),
    P(['puck', 0.162, 0.162, 0.04, 0.01], 'charcoal', [-0.3, 0.15, 0], [0, 0, Q]),
    P(['puck', 0.162, 0.162, 0.04, 0.01], 'charcoal', [0.02, 0.15, 0], [0, 0, Q]),
  ] },
  rocket: { main: 'sky', name: 'Rockets', crate: '#c4d3ff', tall: 1.24, parts: () => [
    P(['caps', 0.23, 0.38], 'sky', [0, 0.5, 0]),
    P(['cone', 0.2, 0.4], 'red', [0, 1.04, 0]),
    P(['puck', 0.14, 0.17, 0.12, 0.03], 'charcoal', [0, 0.07, 0]),
    P(['puck', 0.235, 0.235, 0.06, 0.02], 'red', [0, 0.74, 0]),
    P(['puck', 0.11, 0.11, 0.05, 0.02], 'white', [0, 0.56, 0.215], [Q, 0, 0]),
    P(['puck', 0.075, 0.075, 0.06, 0.02], 'blue', [0, 0.56, 0.225], [Q, 0, 0]),
    ...around(3, a => P(['box', 0.06, 0.34, 0.24, 0.03], 'red', [Math.cos(a) * 0.26, 0.2, Math.sin(a) * 0.26], [0, Q - a, 0])),
  ] },
  // The bigger rooms' kinds (17dec): each its own outline and, mostly, its own main colour.
  dinosaur: { main: 'leaf', name: 'Dinosaurs', crate: '#b5e3a8', tall: 0.98, parts: () => [
    P(['ball', 0.26], 'leaf', [-0.04, 0.36, 0], null, [1.3, 1, 0.95]),
    P(['ball', 0.17], 'mint', [0.04, 0.3, 0.1], null, [1.4, 1, 0.8]),
    ...[-1, 1].flatMap(sx => [-1, 1].map(sz => P(['puck', 0.075, 0.085, 0.2, 0.03], 'leaf', [sx * 0.16 - 0.03, 0.1, sz * 0.13]))),
    P(['caps', 0.09, 0.26], 'leaf', [0.22, 0.62, 0], [0, 0, -0.5]),
    P(['ball', 0.14], 'leaf', [0.32, 0.84, 0], null, [1.25, 0.95, 1]),
    P(['cone', 0.13, 0.34], 'leaf', [-0.33, 0.3, 0], [0, 0, Q]),
    ...[-1, 1].flatMap(s => [
      P(['ball', 0.035], 'black', [0.38, 0.9, s * 0.1]),
      P(['ball', 0.022], 'charcoal', [0.49, 0.83, s * 0.04]),
    ]),
    ...[-0.24, -0.05, 0.12].map((x, i) => P(['cone', 0.06, 0.13], 'orange', [x, 0.6 + (i === 1 ? 0.03 : 0), 0], [0, 0, -0.2])),
  ] },
  robot: { main: 'grey', name: 'Robots', crate: '#dfe3ec', tall: 1.12, parts: () => [
    ...[-1, 1].flatMap(s => [
      P(['box', 0.14, 0.24, 0.2, 0.05], 'charcoal', [s * 0.12, 0.12, 0]),
      P(['caps', 0.06, 0.2], 'grey', [s * 0.32, 0.43, 0], [0, 0, s * 0.2]),
      P(['ball', 0.07], 'charcoal', [s * 0.35, 0.26, 0]),
      P(['puck', 0.06, 0.06, 0.06, 0.02], 'red', [s * 0.22, 0.8, 0], [0, 0, Q]),
      P(['ball', 0.055], 'yellow', [s * 0.09, 0.83, 0.16], null, [1, 1, 0.5]),
    ]),
    P(['box', 0.5, 0.4, 0.36, 0.08], 'grey', [0, 0.43, 0]),
    P(['box', 0.26, 0.16, 0.04, 0.02], 'sky', [0, 0.45, 0.18]),
    P(['ball', 0.035], 'red', [-0.06, 0.45, 0.205]), P(['ball', 0.035], 'yellow', [0.06, 0.45, 0.205]),
    P(['puck', 0.08, 0.08, 0.06, 0.02], 'charcoal', [0, 0.645, 0]),
    P(['box', 0.42, 0.3, 0.32, 0.1], 'grey', [0, 0.81, 0]),
    P(['box', 0.16, 0.03, 0.02, 0.01], 'charcoal', [0, 0.73, 0.165]),
    P(['caps', 0.02, 0.1], 'charcoal', [0, 1.0, 0]),
    P(['ball', 0.05], 'red', [0, 1.07, 0]),
  ] },
  kite: { main: 'mint', name: 'Kites', crate: '#c8f5da', tall: 1.12, parts: () => [
    // A diamond in four smaller diamonds: two mint, two pink, a little thinner so no face is shared.
    ...[[0, 1], [0, -1], [-1, 0], [1, 0]].map(([x, y], i) => P(['box', 0.28, 0.28, i < 2 ? 0.06 : 0.05, 0.02], i < 2 ? 'mint' : 'pink', [x * 0.198, 0.7 + y * 0.198, 0], [0, 0, Q / 2])),
    P(['caps', 0.02, 0.76], 'brown', [0, 0.7, 0.035]),
    P(['caps', 0.02, 0.76], 'brown', [0, 0.7, 0.04], [0, 0, Q]),
    P(['puck', 0.15, 0.17, 0.06, 0.03], 'brown', [0, 0.03, 0]),
    P(['caps', 0.025, 0.24], 'brown', [0, 0.18, -0.04]),
    ...[[0.12, 0.22, 0.08, 'red'], [0.2, 0.12, 0.2, 'yellow'], [0.12, 0.05, 0.33, 'sky']].map(([x, y, z, c]) => P(['ball', 0.05], c, [x, y, z], null, [1.5, 0.7, 0.8])),
    P(['caps', 0.012, 0.36], 'charcoal', [0.12, 0.15, 0.2], [0.9, 0, 0.3]),
  ] },
  drum: { main: 'red', name: 'Drums', crate: '#ffc1b8', tall: 0.63, parts: () => [
    P(['puck', 0.35, 0.35, 0.44, 0.04], 'red', [0, 0.26, 0]),
    P(['puck', 0.37, 0.37, 0.08, 0.03], 'yellow', [0, 0.04, 0]),
    P(['puck', 0.37, 0.37, 0.08, 0.03], 'yellow', [0, 0.48, 0]),
    P(['puck', 0.33, 0.33, 0.04, 0.015], 'white', [0, 0.52, 0]),
    ...around(8, (a, i) => P(['caps', 0.018, 0.36], 'white', [Math.cos(a) * 0.355, 0.26, Math.sin(a) * 0.355], [0, -a - Q, i % 2 ? 0.5 : -0.5])),
    ...[-1, 1].flatMap(s => [
      P(['caps', 0.025, 0.46], 'tan', [0, 0.57 + (s > 0 ? 0.03 : 0), 0], [0, s * 0.5, Q]),
      P(['ball', 0.045], 'cream', [-Math.cos(s * 0.5) * 0.25, 0.57 + (s > 0 ? 0.03 : 0), Math.sin(s * 0.5) * 0.25]),
    ]),
  ] },
  piggy: { main: 'rose', name: 'Piggy banks', crate: '#ffd9e4', tall: 0.8, parts: () => [
    P(['ball', 0.3], 'rose', [-0.02, 0.38, 0], null, [1.3, 1, 1]),
    ...[-1, 1].flatMap(sx => [-1, 1].map(sz => P(['puck', 0.07, 0.07, 0.14, 0.03], 'rose', [sx * 0.18, 0.07, sz * 0.14]))),
    P(['puck', 0.11, 0.11, 0.1, 0.03], 'pink', [0.4, 0.38, 0], [0, 0, Q]),
    ...[-1, 1].flatMap(s => [
      P(['ball', 0.025], 'choc', [0.452, 0.38, s * 0.04]),
      P(['ball', 0.035], 'black', [0.3, 0.5, s * 0.1]),
      P(['cone', 0.07, 0.12], 'pink', [0.18, 0.66, s * 0.14], [s * 0.3, 0, -0.2]),
    ]),
    P(['box', 0.18, 0.03, 0.05, 0.01], 'charcoal', [-0.05, 0.67, 0]),
    P(['puck', 0.08, 0.08, 0.025, 0.01], 'honey', [-0.05, 0.72, 0], [Q, 0, 0]),
    P(['ring', 0.05, 0.016], 'pink', [-0.41, 0.45, 0], [0, Q, 0]),
  ] },
  train: { main: 'navy', name: 'Trains', crate: '#b8c4f0', tall: 0.84, parts: () => [
    P(['box', 0.92, 0.1, 0.4, 0.04], 'charcoal', [0, 0.2, 0]),
    ...[-1, 1].flatMap(s => [
      P(['puck', 0.13, 0.13, 0.06, 0.03], 'red', [-0.24, 0.13, s * 0.23], [Q, 0, 0]),
      P(['puck', 0.13, 0.13, 0.06, 0.03], 'red', [0.08, 0.13, s * 0.23], [Q, 0, 0]),
      P(['ball', 0.035], 'yellow', [0.08, 0.13, s * 0.265]),
    ]),
    P(['puck', 0.17, 0.17, 0.5, 0.05], 'navy', [0.15, 0.42, 0], [0, 0, Q]),
    P(['puck', 0.07, 0.1, 0.22, 0.03], 'charcoal', [0.28, 0.68, 0]),
    P(['puck', 0.11, 0.11, 0.06, 0.025], 'red', [0.28, 0.8, 0]),
    P(['dome', 0.08, 0.08], 'honey', [0.06, 0.57, 0]),
    P(['box', 0.36, 0.42, 0.44, 0.06], 'navy', [-0.27, 0.46, 0]),
    P(['box', 0.46, 0.07, 0.52, 0.03], 'red', [-0.27, 0.71, 0]),
    P(['box', 0.16, 0.14, 0.45, 0.03], 'sky', [-0.27, 0.53, 0]),
    P(['cone', 0.12, 0.12], 'red', [0.45, 0.16, 0], [0, 0, -Q]),
    P(['ball', 0.05], 'yellow', [0.44, 0.52, 0]),
  ] },
  teapot: { main: 'terracotta', name: 'Teapots', crate: '#fac2a6', tall: 0.73, parts: () => [
    P(['puck', 0.2, 0.22, 0.06, 0.02], 'terracotta', [0, 0.03, 0]),
    P(['ball', 0.3], 'terracotta', [0, 0.3, 0], null, [1.15, 0.9, 1.15]),
    P(['puck', 0.35, 0.35, 0.06, 0.02], 'cream', [0, 0.33, 0]),
    ...around(6, a => P(['ball', 0.03], 'red', [Math.cos(a) * 0.35, 0.33, Math.sin(a) * 0.35], null, [1, 1, 1])),
    P(['dome', 0.18, 0.1], 'terracotta', [0, 0.53, 0]),
    P(['ball', 0.06], 'cream', [0, 0.67, 0]),
    P(['caps', 0.055, 0.24], 'terracotta', [0.34, 0.38, 0], [0, 0, -0.75]),
    P(['ring', 0.13, 0.035], 'terracotta', [-0.33, 0.33, 0]),
  ] },
  trumpet: { main: 'honey', name: 'Trumpets', crate: '#fbdca6', tall: 0.42, parts: () => [
    P(['cone', 0.16, 0.3], 'honey', [0.32, 0.18, 0], [0, 0, Q]),
    P(['ring', 0.155, 0.025], 'honey', [0.47, 0.18, 0], [0, Q, 0]),
    P(['caps', 0.04, 0.6], 'honey', [-0.04, 0.18, 0], [0, 0, Q]),
    P(['caps', 0.04, 0.44], 'honey', [-0.08, 0.18, 0.14], [0, 0, Q]),
    P(['ring', 0.07, 0.04], 'honey', [-0.3, 0.18, 0.07], [Q, 0, 0]),
    P(['cone', 0.05, 0.1], 'grey', [-0.42, 0.18, 0], [0, 0, -Q]),
    ...[-0.1, 0.02, 0.14].flatMap(x => [
      P(['puck', 0.045, 0.045, 0.16, 0.02], 'honey', [x, 0.28, 0.02]),
      P(['puck', 0.055, 0.055, 0.04, 0.015], 'white', [x, 0.385, 0.02]),
    ]),
  ] },
  headphones: { main: 'lilac', name: 'Headphones', crate: '#e6d8ff', tall: 0.74, parts: () => [
    // The band, an arch of short rods from one cup over to the other.
    ...Array.from({ length: 6 }, (_, i) => {
      const t = Math.PI * (i + 0.5) / 6;
      return P(['caps', 0.045, 0.12], 'lilac', [Math.cos(t) * 0.3, 0.4 + Math.sin(t) * 0.3, 0], [0, 0, t]);
    }),
    ...[-1, 1].flatMap(s => [
      P(['box', 0.06, 0.12, 0.07, 0.025], 'grey', [s * 0.31, 0.4, 0]),
      P(['puck', 0.17, 0.17, 0.13, 0.04], 'lilac', [s * 0.33, 0.19, 0], [0, 0, Q]),
      P(['puck', 0.14, 0.14, 0.08, 0.035], 'charcoal', [s * 0.24, 0.19, 0], [0, 0, Q]),
      P(['puck', 0.09, 0.09, 0.03, 0.012], 'pink', [s * 0.405, 0.19, 0], [0, 0, Q]),
    ]),
  ] },
  seashell: { main: 'peach', name: 'Seashells', crate: '#ffe2cc', tall: 0.61, parts: () => [
    // A scallop standing on its hinge: a flat fan, ridges spread over its front.
    P(['dome', 0.48, 0.48], 'peach', [0, 0.08, 0], null, [1, 1, 0.2]),
    ...[-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map(t => P(['caps', 0.05, 0.42], 'cream', [Math.sin(t) * 0.27, 0.08 + Math.cos(t) * 0.27, 0.05], [0, 0, -t])),
    P(['box', 0.34, 0.12, 0.16, 0.05], 'peach', [0, 0.06, 0]),
    P(['ball', 0.07], 'white', [0.27, 0.07, 0.27]),
  ] },
};

// How tall each kind stands, in fifths of a cell (V in js/view.js): stacks are built from these.
export function heightOf(kind) {
  return KINDS[kind].tall * 5;
}

// The box a list of parts fills, turned `turn` radians about the up axis: { x0, x1, y0, y1, z0, z1 }.
// Each part's own box is turned with it, so this is a little larger than the model where a part is
// turned at a slant, never smaller.
export function partsBox(parts, turn = 0) {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const { s, p, r = [0, 0, 0], k = [1, 1, 1] } of parts) {
    const [kind, a, bb, c] = s;
    let h = kind === 'box' ? [a / 2, bb / 2, c / 2] : kind === 'ball' ? [a, a, a] : kind === 'puck' ? [Math.max(a, bb), c / 2, Math.max(a, bb)]
      : kind === 'ring' ? [a + bb, a + bb, bb] : kind === 'cone' ? [a, bb / 2, a] : kind === 'dome' ? [a, bb / 2, a] : [a, bb / 2 + a, a];
    const mid = kind === 'dome' ? [0, bb / 2, 0] : [0, 0, 0];
    h = h.map((x, i) => x * Math.abs(k[i]));
    for (let n = 0; n < 8; n++) {
      let v = [mid[0] * k[0] + (n & 1 ? h[0] : -h[0]), mid[1] * k[1] + (n & 2 ? h[1] : -h[1]), mid[2] * k[2] + (n & 4 ? h[2] : -h[2])];
      v = rot(v, r);
      v = [v[0] + p[0], v[1] + p[1], v[2] + p[2]];
      const cy = Math.cos(turn), sy = Math.sin(turn);
      v = [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy];
      b.x0 = Math.min(b.x0, v[0]); b.x1 = Math.max(b.x1, v[0]);
      b.y0 = Math.min(b.y0, v[1]); b.y1 = Math.max(b.y1, v[1]);
      b.z0 = Math.min(b.z0, v[2]); b.z1 = Math.max(b.z1, v[2]);
    }
  }
  return b;
}
// A point turned as three.js turns a part (Euler order XYZ: about z first, then y, then x).
function rot([x, y, z], [ax, ay, az]) {
  let c = Math.cos(az), s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ay); s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(ax); s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  return [x, y, z];
}

// A thing's box at a turn (quarter turns, 0 to 3), on the floor of its cell.
export const thingBox = (kind, turn = 0) => partsBox(KINDS[kind].parts(), turn * Q);

// The room's look, one per level's `room`: floor tiles, walls and their trim, and a piece of
// furniture in the cells the level keeps clear (`keep`). `pattern` is the walls' paper above the
// band ('stripes', 'dots', 'tiles', 'bricks' or 'planks'), drawn in `accent` on the `wall` colour.
export const ROOMS = {
  bedroom: { floor: ['#f6d2a2', '#ecc28e'], wall: '#fff0d9', trim: '#ff9e8a', furniture: 'bed', pattern: 'stripes', accent: '#ffd9cf' },
  playroom: { floor: ['#bfe6ff', '#a9dafb'], wall: '#fff3c4', trim: '#ffb347', furniture: 'chest', pattern: 'dots', accent: '#ffe08a' },
  kitchen: { floor: ['#fffaf0', '#ffd6c2'], wall: '#dff7ec', trim: '#5cc9a7', furniture: 'counter', pattern: 'tiles', accent: '#bfeedd' },
  bathroom: { floor: ['#dff2ff', '#bfe3fb'], wall: '#f3fbff', trim: '#62b8f2', furniture: 'tub', pattern: 'tiles', accent: '#d4eeff' },
  study: { floor: ['#e8c193', '#dbb27f'], wall: '#efe6ff', trim: '#a982f0', furniture: 'desk', pattern: 'stripes', accent: '#e0d2ff' },
  garage: { floor: ['#d9dde8', '#c9ceda'], wall: '#f0f2f7', trim: '#7f89a6', furniture: 'bench', pattern: 'bricks', accent: '#dde1ea' },
  laundry: { floor: ['#e4d8ff', '#d6c7fb'], wall: '#f3faff', trim: '#ff8fb2', furniture: 'washer', pattern: 'dots', accent: '#dcefff' },
  attic: { floor: ['#f0d3a8', '#e6c595'], wall: '#f9e4c6', trim: '#c27d45', furniture: 'trunk', pattern: 'planks', accent: '#efd2aa' },
  studio: { floor: ['#fdf0dc', '#f4e0c2'], wall: '#fffaf0', trim: '#ff9324', furniture: 'easel', pattern: 'dots', accent: '#ffe2c0' },
  greenhouse: { floor: ['#d2f0c8', '#bfe6b3'], wall: '#eefcef', trim: '#3fb85f', furniture: 'planter', pattern: 'stripes', accent: '#d7f5d9' },
  beach: { floor: ['#ffe7ae', '#f8d995'], wall: '#e2f6ff', trim: '#22c3b4', furniture: 'surf', pattern: 'stripes', accent: '#c8ecff' },
  treehouse: { floor: ['#ecc690', '#e0b87e'], wall: '#f6e2c2', trim: '#3f9f55', furniture: 'ladder', pattern: 'planks', accent: '#ebcfa3' },
};

// The room's piece of furniture as parts, in cells from the corner of the first cell the level keeps
// clear (x and z from 0), within the cells it keeps.
export function furniture(name, room) {
  const t = room.trim;
  const legs = (x0, x1, z0, z1, h, c) => [x0, x1].flatMap(x => [z0, z1].map(z => P(['box', 0.09, h, 0.09, 0.03], c, [x, h / 2, z])));
  switch (name) {
    case 'bed': return [
      P(['box', 1.9, 0.3, 0.9, 0.08], 'brown', [1, 0.15, 0.5]),
      P(['box', 1.82, 0.18, 0.84, 0.08], 'white', [1, 0.38, 0.5]),
      P(['box', 1.12, 0.2, 0.88, 0.09], t, [1.4, 0.42, 0.5]),
      P(['box', 0.16, 0.22, 0.9, 0.08], 'white', [0.86, 0.43, 0.5]),
      P(['box', 0.4, 0.16, 0.66, 0.08], 'white', [0.32, 0.55, 0.5]),
      P(['box', 0.14, 0.8, 0.92, 0.07], 'brown', [0.07, 0.4, 0.5]),
      P(['ball', 0.07], 'honey', [0.07, 0.82, 0.08]), P(['ball', 0.07], 'honey', [0.07, 0.82, 0.92]),
      P(['box', 0.1, 0.46, 0.92, 0.05], 'brown', [1.93, 0.23, 0.5]),
    ];
    case 'chest': return [
      P(['box', 0.86, 0.5, 0.7, 0.07], 'honey', [0.5, 0.25, 0.45]),
      P(['box', 0.9, 0.14, 0.74, 0.06], 'red', [0.5, 0.56, 0.45]),
      P(['box', 0.14, 0.14, 0.04, 0.02], 'yellow', [0.5, 0.44, 0.81]),
      P(['ball', 0.08], 'white', [0.24, 0.26, 0.8], null, [1, 1, 0.3]),
      P(['ball', 0.06], t, [0.76, 0.22, 0.8], null, [1, 1, 0.3]),
    ];
    case 'counter': return [
      P(['box', 2.9, 0.7, 0.82, 0.05], 'white', [1.5, 0.35, 0.45]),
      P(['box', 2.98, 0.1, 0.92, 0.04], t, [1.5, 0.75, 0.48]),
      ...[0, 1, 2, 3].flatMap(i => [
        P(['box', 0.62, 0.5, 0.04, 0.03], 'cream', [0.42 + i * 0.72, 0.36, 0.87]),
        P(['ball', 0.04], 'charcoal', [0.62 + i * 0.72, 0.46, 0.9]),
      ]),
      P(['ball', 0.16], 'red', [2.5, 0.94, 0.45], null, [1, 0.85, 1]),
      P(['ball', 0.04], 'charcoal', [2.5, 1.09, 0.45]),
      P(['caps', 0.035, 0.12], 'red', [2.68, 0.98, 0.45], [0, 0, -0.9]),
    ];
    case 'tub': return [
      P(['box', 0.9, 0.52, 1.86, 0.2], 'white', [0.5, 0.31, 1]),
      P(['box', 0.74, 0.06, 1.7, 0.03], 'sky', [0.5, 0.545, 1]),
      P(['ball', 0.1], 'white', [0.4, 0.6, 0.6]), P(['ball', 0.08], 'white', [0.6, 0.6, 0.8]), P(['ball', 0.12], 'white', [0.45, 0.6, 1.4]),
      ...legs(0.12, 0.88, 0.12, 1.88, 0.08, 'honey'),
      P(['caps', 0.04, 0.24], 'grey', [0.5, 0.74, 0.2], [Q, 0, 0]),
      P(['puck', 0.05, 0.05, 0.12, 0.02], 'grey', [0.5, 0.74, 0.1], [Q, 0, 0]),
    ];
    case 'desk': return [
      P(['box', 1.9, 0.1, 0.84, 0.04], 'tan', [1, 0.74, 0.45]),
      ...legs(0.1, 1.9, 0.1, 0.8, 0.7, 'brown'),
      P(['box', 0.5, 0.26, 0.76, 0.05], 'tan', [1.6, 0.55, 0.45]),
      P(['ball', 0.04], 'charcoal', [1.6, 0.55, 0.84]),
      P(['puck', 0.12, 0.14, 0.05, 0.02], t, [0.3, 0.815, 0.35]),
      P(['caps', 0.025, 0.3], t, [0.3, 0.98, 0.35], [0, 0, 0.3]),
      P(['cone', 0.14, 0.18], 'yellow', [0.36, 1.16, 0.35], [0, 0, -0.6]),
      P(['box', 0.56, 0.08, 0.56, 0.04], t, [0.5, 0.45, 1.45]),
      P(['box', 0.56, 0.48, 0.08, 0.04], t, [0.5, 0.72, 1.72]),
      ...legs(0.27, 0.73, 1.22, 1.68, 0.42, 'brown'),
    ];
    case 'bench': return [
      P(['box', 1.9, 0.12, 0.86, 0.04], 'brown', [1, 0.66, 0.45]),
      ...legs(0.1, 1.9, 0.1, 0.8, 0.62, 'charcoal'),
      P(['box', 1.8, 0.06, 0.7, 0.03], 'tan', [1, 0.22, 0.45]),
      P(['box', 0.5, 0.24, 0.3, 0.05], 'red', [0.5, 0.84, 0.45]),
      P(['ring', 0.08, 0.02], 'charcoal', [0.5, 0.98, 0.45]),
      P(['puck', 0.13, 0.13, 0.22, 0.03], 'blue', [1.45, 0.83, 0.4]),
      P(['puck', 0.1, 0.1, 0.16, 0.03], 'yellow', [1.15, 0.3, 0.45]),
    ];
    case 'washer': return [
      P(['box', 0.88, 0.88, 0.84, 0.1], 'white', [0.5, 0.44, 0.45]),
      P(['puck', 0.27, 0.27, 0.06, 0.03], 'grey', [0.5, 0.4, 0.87], [Q, 0, 0]),
      P(['puck', 0.2, 0.2, 0.07, 0.03], 'sky', [0.5, 0.4, 0.88], [Q, 0, 0]),
      P(['box', 0.78, 0.13, 0.05, 0.02], t, [0.5, 0.79, 0.87]),
      P(['ball', 0.04], 'yellow', [0.75, 0.79, 0.9]), P(['ball', 0.04], 'mint', [0.63, 0.79, 0.9]),
      P(['puck', 0.34, 0.28, 0.42, 0.05], 'honey', [1.5, 0.21, 0.45]),
      P(['ball', 0.16], 'rose', [1.42, 0.44, 0.4], null, [1.2, 0.6, 1]),
      P(['ball', 0.14], 'mint', [1.6, 0.46, 0.52], null, [1.2, 0.6, 1]),
      P(['ball', 0.12], 'sky', [1.5, 0.5, 0.32], null, [1.2, 0.6, 1]),
    ];
    case 'trunk': return [
      P(['box', 0.88, 0.5, 0.7, 0.08], 'choc', [0.5, 0.25, 0.45]),
      P(['box', 0.9, 0.2, 0.72, 0.1], 'brown', [0.5, 0.58, 0.45]),
      P(['box', 0.08, 0.72, 0.74, 0.02], 'honey', [0.2, 0.36, 0.45]),
      P(['box', 0.08, 0.72, 0.74, 0.02], 'honey', [0.8, 0.36, 0.45]),
      P(['box', 0.12, 0.14, 0.04, 0.02], 'yellow', [0.5, 0.47, 0.82]),
    ];
    case 'easel': return [
      P(['caps', 0.03, 1.1], 'brown', [0.3, 0.6, 0.48], [0.12, 0, 0.12]),
      P(['caps', 0.03, 1.1], 'brown', [0.7, 0.6, 0.48], [0.12, 0, -0.12]),
      P(['caps', 0.03, 1.1], 'brown', [0.5, 0.58, 0.2], [-0.25, 0, 0]),
      P(['box', 0.74, 0.04, 0.12, 0.02], 'brown', [0.5, 0.64, 0.58]),
      P(['box', 0.74, 0.56, 0.05, 0.02], 'white', [0.5, 0.95, 0.52], [-0.12, 0, 0]),
      P(['ball', 0.1], 'sky', [0.36, 1.02, 0.56], null, [1.3, 1, 0.25]),
      P(['ball', 0.09], 'pink', [0.6, 0.9, 0.56], null, [1.4, 1, 0.25]),
      P(['ball', 0.07], 'yellow', [0.5, 1.12, 0.54], null, [1.3, 1, 0.25]),
      P(['puck', 0.26, 0.24, 0.06, 0.02], 'red', [1.5, 0.5, 0.45]),
      ...legs(1.35, 1.65, 0.3, 0.6, 0.47, 'brown'),
      P(['puck', 0.08, 0.08, 0.12, 0.02], 'blue', [1.42, 0.59, 0.4]),
      P(['puck', 0.07, 0.07, 0.1, 0.02], 'yellow', [1.6, 0.58, 0.52]),
    ];
    case 'planter': return [
      P(['box', 0.86, 0.42, 1.86, 0.06], 'terracotta', [0.5, 0.21, 1]),
      P(['box', 0.76, 0.05, 1.76, 0.02], 'choc', [0.5, 0.43, 1]),
      ...[0.4, 1, 1.6].flatMap((z, i) => [
        ...around(4, a => P(['ball', 0.2], i % 2 ? 'leaf' : 'green', [0.5 + Math.cos(a) * 0.1, 0.6, z + Math.sin(a) * 0.1], [0, Math.PI - a, 0.6], [0.4, 1, 0.55])),
        P(['ball', 0.09], ['pink', 'yellow', 'red'][i], [0.5, 0.82, z]),
        P(['ball', 0.04], 'yellow', [0.5, 0.86, z + 0.08]),
      ]),
    ];
    case 'surf': return [
      P(['caps', 0.2, 1.0], 'teal', [0.4, 0.72, 0.5], [0, 0, 0.22], [1, 1, 0.22]),
      P(['box', 0.06, 1.0, 0.1, 0.02], 'yellow', [0.4, 0.72, 0.5], [0, 0, 0.22]),
      P(['puck', 0.14, 0.11, 0.2, 0.03], 'yellow', [0.72, 0.1, 0.72]),
      P(['ring', 0.12, 0.012], 'red', [0.72, 0.2, 0.72]),
      P(['box', 0.28, 0.03, 0.4, 0.01], 'pink', [0.72, 0.015, 0.25]),
    ];
    case 'ladder': return [
      ...[0.3, 0.7].map(z => P(['caps', 0.04, 1.36], 'brown', [0.28, 0.72, z], [0, 0, 0.22])),
      ...[0.25, 0.55, 0.85, 1.15].map(y => P(['box', 0.06, 0.05, 0.4, 0.02], 'tan', [0.3 - (y - 0.72) * 0.22, y, 0.5])),
      P(['box', 0.7, 0.5, 0.7, 0.06], 'tan', [1.5, 0.25, 0.45]),
      P(['box', 0.72, 0.06, 0.72, 0.02], 'brown', [1.5, 0.36, 0.45]),
      P(['box', 0.72, 0.06, 0.72, 0.02], 'brown', [1.5, 0.14, 0.45]),
      P(['puck', 0.1, 0.12, 0.08, 0.03], 'charcoal', [1.5, 0.54, 0.45]),
      P(['ball', 0.09], 'yellow', [1.5, 0.66, 0.45]),
    ];
    default: return [];
  }
}

// ---- the decorated room (Work 17dec) ------------------------------------------------------------
// The room's floor runs MARGIN cells past the play floor (the level's `grid`) on every side; the
// walls stand at that outer edge. Things are only ever dealt on the play floor; the margin holds the
// room's furniture and decoration.
export const MARGIN = 1.5;

// The room's decoration, one list of pieces per room: { parts, at: [x, y, z], turn, side }.
// `at` is in floor cells from the middle of the play floor (the same frame js/render.js puts things
// in: x across, y up, z toward the front); `turn` is radians about the up axis; `side` is the wall
// the piece stands against or hangs on (0 the -x wall, 1 the +x wall, 2 the back -z wall, 3 the front
// +z wall, as js/render.js numbers its walls), so it hides with that wall when the wall faces the
// camera, or null for a piece that always shows (only low rugs). Pieces stay in the margin or on the
// walls, never over the play floor, and no higher than the wall (WALL_TOP).
//
// Each piece is drawn facing its wall's room side: x along the wall (its middle at 0), y up from the
// floor (or from the height it hangs at), z out of the wall into the room (the wall's face at 0).
// The camera starts looking at walls 0 and 2, so they and the corner between them hold the tall
// furniture; walls 1 and 3 hold lower pieces, and every wall has something on it for when the room
// turns.
export const WALL_TOP = 1.5;
const box = (w, h, d, c, x, y, z, r = 0.04) => P(['box', w, h, d, r], c, [x, y, z]);
const ball = (r, c, x, y, z, k) => P(['ball', r], c, [x, y, z], null, k);
const puck = (rt, rb, h, c, x, y, z, rot, rr = 0.02) => P(['puck', rt, rb, h, rr], c, [x, y, z], rot);
const caps = (r, len, c, x, y, z, rot) => P(['caps', r, len], c, [x, y, z], rot);
const feet = (w, d, h, c, z0 = 0) => [-1, 1].flatMap(sx => [-1, 1].map(sz => box(0.08, h, 0.08, c, sx * (w / 2 - 0.07), h / 2, z0 + d / 2 + sz * (d / 2 - 0.07), 0.03)));
// Parts moved by [x, y, z] (to set a small piece on a bigger one).
const at = (parts, [x, y, z]) => parts.map(p => ({ ...p, p: [p.p[0] + x, p.p[1] + y, p.p[2] + z] }));

// Small things that stand on a shelf or a table, on its top at y 0.
const SMALL = {
  pot: c => [puck(0.07, 0.055, 0.1, c, 0, 0.05, 0), ...around(3, a => ball(0.07, 'leaf', Math.cos(a) * 0.03, 0.15, Math.sin(a) * 0.03, [0.6, 1.2, 0.6])), ball(0.06, 'green', 0, 0.19, 0, [0.7, 1.1, 0.7])],
  jar: c => [puck(0.055, 0.055, 0.14, c, 0, 0.07, 0, null, 0.025), puck(0.045, 0.045, 0.03, 'white', 0, 0.155, 0)],
  books: cs => cs.map((c, i) => box(0.06, 0.2 + (i % 2) * 0.04, 0.17, c, (i - (cs.length - 1) / 2) * 0.07, 0.1 + (i % 2) * 0.02, 0, 0.015)),
  vase: c => [ball(0.07, c, 0, 0.07, 0), caps(0.025, 0.06, c, 0, 0.16, 0), ball(0.04, 'pink', -0.03, 0.24, 0), ball(0.04, 'yellow', 0.03, 0.26, 0.01)],
  lamp: c => [puck(0.07, 0.08, 0.04, 'charcoal', 0, 0.02, 0), caps(0.02, 0.22, 'charcoal', 0, 0.18, 0), puck(0.08, 0.15, 0.16, c, 0, 0.36, 0)],
  ball: c => [ball(0.09, c, 0, 0.09, 0), P(['ring', 0.089, 0.01], 'white', [0, 0.09, 0])],
  bottle: c => [puck(0.045, 0.05, 0.16, c, 0, 0.08, 0, null, 0.02), puck(0.02, 0.02, 0.05, 'white', 0, 0.18, 0)],
  frame: c => [box(0.18, 0.22, 0.03, c, 0, 0.11, -0.03, 0.012), box(0.13, 0.16, 0.035, 'sky', 0, 0.11, -0.03, 0.01)],
};

// The pieces, each in its own frame (above).
const PIECE = {
  // A window on the wall, with curtains, a rod and a sill, and a hill and a cloud outside. Hangs at
  // y 0: its glass from 0.67 to 1.29 above the floor when hung at 0.
  window(w, curtain, view = 'hill') {
    const y = 0.98, h = 0.62;
    const out = view === 'sea'
      ? [box(w - 0.004, h * 0.38, 0.056, 'blue', 0, y - h * 0.31, 0.028, 0.01), ball(0.1, 'yellow', w * 0.25, y + h * 0.2, 0.06, [1, 1, 0.05])]
      : view === 'leaves'
        ? around(4, (a, i) => ball(0.13, i % 2 ? 'leaf' : 'green', Math.cos(a) * w * 0.26, y + Math.sin(a) * h * 0.22, 0.06, [1.3, 0.9, 0.05]))
        : [P(['dome', w * 0.28, 0.2], 'green', [w * 0.18, y - h / 2 + 0.01, 0.06], null, [1, 1, 0.05]), ball(0.11, 'white', -w * 0.2, y + h * 0.2, 0.06, [1.7, 0.7, 0.05])];
    return [
      box(w, h, 0.05, '#a6e0ff', 0, y, 0.025, 0.01),
      ...out,
      ...[-1, 1].flatMap(s => [
        box(w + 0.16, 0.08, 0.09, 'white', 0, y + s * (h / 2 + 0.04), 0.045, 0.03),
        box(0.08, h, 0.09, 'white', s * (w / 2 + 0.04), y, 0.045, 0.03),
      ]),
      box(0.04, h, 0.08, 'white', 0, y, 0.04, 0.015),
      box(w, 0.04, 0.08, 'white', 0, y, 0.04, 0.015),
      box(w + 0.34, 0.06, 0.16, 'white', 0, y - h / 2 - 0.1, 0.08, 0.03),
      ...[-1, 1].flatMap(s => [
        box(0.22, h + 0.26, 0.05, curtain, s * (w / 2 + 0.12), y - 0.04, 0.125, 0.03),
        ball(0.05, curtain, s * (w / 2 + 0.12), y - 0.1, 0.16, [1.7, 0.6, 0.6]),
        ball(0.04, 'honey', s * (w / 2 + 0.33), y + h / 2 + 0.13, 0.12),
      ]),
      caps(0.025, w + 0.6, 'brown', 0, y + h / 2 + 0.13, 0.12, [0, 0, Q]),
    ];
  },
  // A round window, as in an attic or a treehouse.
  porthole(r, frame) {
    return [
      P(['ring', r, 0.05], frame, [0, 0, 0.05]),
      puck(r, r, 0.06, '#a6e0ff', 0, 0, 0.03, [Q, 0, 0], 0.01),
      box(0.04, r * 2, 0.08, frame, 0, 0, 0.05, 0.015),
      box(r * 2, 0.04, 0.08, frame, 0, 0, 0.05, 0.015),
    ];
  },
  // A framed picture, its middle at y 0.
  picture(w, h, frame, bg, art) {
    const iw = w - 0.12, ih = h - 0.12, z = 0.062;
    const draw = {
      sun: () => [P(['dome', iw * 0.42, ih * 0.42], 'green', [-iw * 0.06, -ih / 2 + 0.005, z], null, [1, 1, 0.08]), ball(Math.min(iw, ih) * 0.15, 'yellow', iw * 0.24, ih * 0.2, z, [1, 1, 0.12])],
      flower: () => [box(0.03, ih * 0.5, 0.01, 'leaf', 0, -ih * 0.2, z, 0.005), ...around(5, a => ball(ih * 0.1, 'pink', Math.cos(a) * ih * 0.12, ih * 0.1 + Math.sin(a) * ih * 0.12, z, [1, 1, 0.12])), ball(ih * 0.08, 'yellow', 0, ih * 0.1, z + 0.004, [1, 1, 0.12])],
      boat: () => [box(iw * 0.9, ih * 0.22, 0.01, 'blue', 0, -ih * 0.36, z, 0.005), box(iw * 0.4, ih * 0.1, 0.012, 'red', 0, -ih * 0.18, z + 0.002, 0.03), P(['cone', iw * 0.16, ih * 0.42], 'white', [0.02, ih * 0.1, z], null, [1, 1, 0.08])],
      heart: () => [ball(iw * 0.16, 'red', -iw * 0.12, ih * 0.06, z, [1, 1, 0.1]), ball(iw * 0.16, 'red', iw * 0.12, ih * 0.06, z, [1, 1, 0.1]), P(['cone', iw * 0.27, ih * 0.36], 'red', [0, -ih * 0.16, z], [0, 0, Math.PI], [1, 1, 0.1])],
      stripes: () => ['red', 'yellow', 'teal'].map((c, i) => box(iw * 0.8, ih * 0.16, 0.01, c, 0, (i - 1) * ih * 0.28, z, 0.005)),
      dots: () => around(5, (a, i) => ball(Math.min(iw, ih) * 0.11, ['red', 'yellow', 'blue', 'green', 'orange'][i], Math.cos(a) * iw * 0.26, Math.sin(a) * ih * 0.26, z, [1, 1, 0.1])),
      map: () => [ball(iw * 0.2, 'green', -iw * 0.12, ih * 0.08, z, [1.2, 0.8, 0.08]), ball(iw * 0.14, 'green', iw * 0.22, -ih * 0.18, z, [1, 0.8, 0.08]), ball(0.035, 'red', iw * 0.24, ih * 0.24, z + 0.004, [1, 1, 0.3])],
    }[art]();
    return [box(w, h, 0.05, frame, 0, 0, 0.025, 0.02), box(iw, ih, 0.055, bg, 0, 0, 0.0275, 0.01), ...draw];
  },
  // A round wall clock, its middle at y 0.
  clock(c, r = 0.2) {
    return [
      puck(r, r, 0.06, c, 0, 0, 0.03, [Q, 0, 0], 0.025),
      puck(r * 0.8, r * 0.8, 0.07, 'white', 0, 0, 0.035, [Q, 0, 0], 0.015),
      box(0.025, r * 0.55, 0.02, 'black', 0, r * 0.22, 0.075, 0.01),
      box(r * 0.4, 0.025, 0.02, 'black', r * 0.16, 0, 0.08, 0.01),
      ball(0.022, 'black', 0, 0, 0.085),
      ...around(4, a => ball(0.018, c, Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, 0.072, [1, 1, 0.5])),
    ];
  },
  // A shelf on the wall at y 0, things standing on it.
  shelf(w, things, c = 'brown') {
    const n = things.length;
    return [
      box(w, 0.05, 0.26, c, 0, 0, 0.13, 0.02),
      ...[-1, 1].map(s => box(0.04, 0.16, 0.18, c, s * (w / 2 - 0.12), -0.1, 0.09, 0.015)),
      ...things.flatMap((t, i) => at(t, [(i - (n - 1) / 2) * (w / n), 0.025, 0.14])),
    ];
  },
  mirror(w, h, frame) {
    return [
      ball(0.5, frame, 0, 0, 0.025, [w, h, 0.05]),
      ball(0.5, '#d8f1ff', 0, 0, 0.035, [w - 0.1, h - 0.1, 0.05]),
      ball(0.06, 'white', -w * 0.18, h * 0.2, 0.06, [0.5, 1.5, 0.15]),
    ];
  },
  // A row of little flags on a string, as on a party wall.
  bunting(w, cs) {
    const n = Math.max(4, Math.round(w / 0.3));
    return [
      caps(0.012, w, 'charcoal', 0, 0, 0.04, [0, 0, Q]),
      ...Array.from({ length: n }, (_, i) => P(['cone', 0.09, 0.2], cs[i % cs.length], [(i - (n - 1) / 2) * (w / n), -0.1, 0.05], [0, 0, Math.PI], [1, 1, 0.15])),
    ];
  },
  // Coat hooks on a board, with a coat and a hat.
  hooks(cs) {
    return [
      box(0.9, 0.12, 0.05, 'brown', 0, 0, 0.025, 0.02),
      ...[-0.3, 0, 0.3].map(x => ball(0.035, 'honey', x, 0, 0.08)),
      box(0.26, 0.5, 0.1, cs[0], -0.3, -0.28, 0.1, 0.08),
      P(['dome', 0.14, 0.12], cs[1], [0.3, -0.06, 0.17]),
      caps(0.06, 0.4, cs[2] ?? cs[0], 0, -0.25, 0.08),
    ];
  },
  bed(blanket, pillow, wood = 'brown') {
    return [
      ...feet(2.2, 1.12, 0.1, 'choc', 0.06),
      box(2.2, 0.26, 1.12, wood, 0, 0.23, 0.62, 0.06),
      box(2.06, 0.2, 1.04, 'white', 0, 0.44, 0.62, 0.08),
      box(1.4, 0.22, 1.1, blanket, 0.33, 0.47, 0.62, 0.08),
      box(0.14, 0.24, 1.12, 'white', -0.41, 0.48, 0.62, 0.06),
      box(0.42, 0.16, 0.7, pillow, -0.78, 0.6, 0.62, 0.07),
      ball(0.1, 'yellow', 0.55, 0.62, 0.62, [1, 0.5, 1]),
      box(0.14, 0.96, 1.16, wood, -1.12, 0.48, 0.62, 0.06),
      box(0.12, 0.62, 1.16, wood, 1.12, 0.31, 0.62, 0.05),
      ...[0.06, 1.18].flatMap(z => [ball(0.075, 'honey', -1.12, 0.98, z), ball(0.065, 'honey', 1.12, 0.64, z)]),
    ];
  },
  wardrobe(w, body, door) {
    return [
      ...feet(w, 0.56, 0.06, 'choc', 0.02),
      box(w, 1.24, 0.56, body, 0, 0.68, 0.3, 0.06),
      box(w + 0.08, 0.08, 0.62, door, 0, 1.33, 0.3, 0.03),
      ...[-1, 1].flatMap(s => [
        box(w / 2 - 0.06, 1.08, 0.04, door, s * (w / 4), 0.68, 0.595, 0.03),
        ball(0.035, 'honey', s * 0.07, 0.72, 0.63),
      ]),
      puck(0.15, 0.15, 0.1, 'pink', -w * 0.2, 1.42, 0.3, null, 0.03),
      box(0.3, 0.06, 0.32, 'sky', w * 0.22, 1.4, 0.3, 0.025),
    ];
  },
  bookcase(w, wood, cs = ['red', 'blue', 'yellow', 'green', 'purple', 'orange', 'teal']) {
    const books = [];
    for (const [k, y] of [0.07, 0.46, 0.85].entries()) {
      let x = -w / 2 + 0.1;
      for (let i = 0; x < w / 2 - 0.2 && i < 6; i++) {
        const bw = 0.07 + ((i + k) % 3) * 0.015, bh = 0.24 + ((i * 2 + k) % 3) * 0.04;
        if ((i + k) % 4 === 3) { x += 0.08; continue; }
        books.push(box(bw, bh, 0.24, cs[(i + k * 3) % cs.length], x + bw / 2, y + bh / 2, 0.2, 0.015));
        x += bw + 0.012;
      }
    }
    return [
      ...[-1, 1].map(s => box(0.06, 1.24, 0.36, wood, s * (w / 2 - 0.03), 0.62, 0.18, 0.025)),
      box(w - 0.04, 1.2, 0.04, shadeHex(wood), 0, 0.62, 0.025, 0.015),
      ...[0.045, 0.44, 0.83, 1.22].map(y => box(w - 0.1, 0.05, 0.34, wood, 0, y, 0.18, 0.015)),
      ...books,
      ...at(SMALL.jar('terracotta'), [w * 0.25, 1.245, 0.18]),
    ];
  },
  dresser(w, body, front, top = []) {
    return [
      ...feet(w, 0.46, 0.06, 'choc', 0.02),
      box(w, 0.64, 0.46, body, 0, 0.38, 0.25, 0.05),
      ...[0.2, 0.39, 0.58].flatMap(y => [box(w - 0.12, 0.15, 0.04, front, 0, y, 0.49, 0.03), ball(0.03, 'honey', 0, y, 0.52)]),
      ...at(top, [0, 0.7, 0.25]),
    ];
  },
  sofa(w, c, cushion, pillows = ['yellow', 'pink']) {
    return [
      ...feet(w - 0.1, 0.78, 0.08, 'choc', 0.04),
      box(w, 0.3, 0.82, c, 0, 0.23, 0.45, 0.08),
      box(w - 0.1, 0.46, 0.24, c, 0, 0.56, 0.16, 0.1),
      ...[-1, 1].flatMap(s => [
        box(0.2, 0.52, 0.84, c, s * (w / 2 - 0.1), 0.38, 0.45, 0.09),
        box(w / 2 - 0.24, 0.14, 0.6, cushion, s * (w / 4 - 0.02), 0.44, 0.52, 0.06),
      ]),
      ...pillows.map((p, i) => ball(0.15, p, (i ? 1 : -1) * (w / 2 - 0.38), 0.62, 0.33, [1, 1, 0.5])),
    ];
  },
  armchair(c, cushion) { return PIECE.sofa(0.92, c, cushion, ['white']); },
  floorLamp(shade, z = 0.35) {
    return [
      puck(0.17, 0.19, 0.05, 'charcoal', 0, 0.025, z, null, 0.02),
      caps(0.025, 1.0, 'charcoal', 0, 0.58, z),
      puck(0.14, 0.24, 0.26, shade, 0, 1.18, z, null, 0.03),
      ball(0.03, 'honey', 0, 1.35, z),
    ];
  },
  // A big plant in a pot, standing on its own (its middle at x 0, z 0).
  plant(pot = 'terracotta', leaves = ['leaf', 'green'], tall = 1.0) {
    return [
      puck(0.24, 0.18, 0.38, pot, 0, 0.19, 0, null, 0.05),
      puck(0.26, 0.26, 0.08, pot, 0, 0.38, 0, null, 0.03),
      puck(0.21, 0.21, 0.03, 'choc', 0, 0.42, 0, null, 0.01),
      ...around(6, (a, i) => P(['ball', 0.32], leaves[i % 2], [Math.cos(a) * 0.17, 0.42 + tall * 0.36, Math.sin(a) * 0.17], [0, Math.PI - a, 0.55], [0.36, tall, 0.5])),
      P(['ball', 0.3], leaves[1], [0, 0.42 + tall * 0.42, 0], null, [0.36, tall, 0.45]),
    ];
  },
  sideTable(c, top = []) {
    return [
      puck(0.24, 0.24, 0.05, c, 0, 0.5, 0.3, null, 0.02),
      caps(0.035, 0.42, c, 0, 0.27, 0.3),
      puck(0.14, 0.16, 0.04, c, 0, 0.02, 0.3, null, 0.015),
      ...at(top, [0, 0.525, 0.3]),
    ];
  },
  // A low chest or box against a wall: toys, logs, laundry.
  toyBox(c, lid, peeks = []) {
    return [
      box(0.9, 0.46, 0.56, c, 0, 0.24, 0.3, 0.06),
      box(0.94, 0.1, 0.6, lid, 0, 0.5, 0.3, 0.04),
      ball(0.06, 'white', -0.22, 0.26, 0.58, [1, 1, 0.35]), ball(0.05, 'yellow', 0.2, 0.3, 0.58, [1, 1, 0.35]),
      ...at(peeks, [0, 0.55, 0.3]),
    ];
  },
  beanbag(c) { return [ball(0.38, c, 0, 0.3, 0.42, [1.1, 0.8, 1]), ball(0.22, c, 0, 0.56, 0.28, [1.2, 0.8, 0.8])]; },
  // A low round rug, flat on the floor (its middle at 0).
  rug(r, outer, inner) { return [puck(r, r, 0.024, outer, 0, 0.012, 0, null, 0.01), puck(r * 0.72, r * 0.72, 0.028, inner, 0, 0.014, 0, null, 0.01), puck(r * 0.4, r * 0.4, 0.032, outer, 0, 0.016, 0, null, 0.01)]; },
  mat(w, d, outer, inner) { return [box(w, 0.024, d, outer, 0, 0.012, 0, 0.012), box(w - 0.2, 0.028, d - 0.2, inner, 0, 0.014, 0, 0.012)]; },
  // Kitchen
  counter(len, top, door) {
    const n = Math.max(2, Math.floor(len / 0.55));
    return [
      box(len - 0.06, 0.08, 0.56, 'choc', 0, 0.04, 0.3, 0.02),
      box(len, 0.72, 0.62, 'white', 0, 0.44, 0.32, 0.04),
      box(len + 0.06, 0.08, 0.68, top, 0, 0.84, 0.34, 0.03),
      ...Array.from({ length: n }, (_, i) => [box(len / n - 0.08, 0.6, 0.04, door, (i - (n - 1) / 2) * (len / n), 0.44, 0.645, 0.03), ball(0.03, 'charcoal', (i - (n - 1) / 2) * (len / n) + (i % 2 ? -1 : 1) * (len / n / 2 - 0.12), 0.62, 0.67)]).flat(),
      // a sink with its tap, and a hob with a red kettle on its front ring
      box(0.52, 0.03, 0.4, 'grey', -len * 0.22, 0.885, 0.36, 0.012),
      caps(0.025, 0.22, 'grey', -len * 0.22, 0.98, 0.12), caps(0.025, 0.14, 'grey', -len * 0.22, 1.09, 0.19, [Q, 0, 0]),
      ...[-1, 1].flatMap(s => [puck(0.1, 0.1, 0.03, 'charcoal', len * 0.26 + s * 0.14, 0.895, 0.24), puck(0.08, 0.08, 0.03, 'charcoal', len * 0.26 + s * 0.14, 0.895, 0.48)]),
      ball(0.15, 'red', len * 0.26 - 0.14, 1.03, 0.48, [1, 0.85, 1]), ball(0.035, 'charcoal', len * 0.26 - 0.14, 1.17, 0.48),
      P(['cone', 0.04, 0.14], 'red', [len * 0.26 - 0.01, 1.05, 0.48], [0, 0, -1.0]),
      // wall cupboards above
      box(len * 0.42, 0.3, 0.24, 'white', len * 0.24, 1.3, 0.12, 0.04),
      ...[-1, 1].map(s => box(len * 0.21 - 0.06, 0.24, 0.03, door, len * 0.24 + s * len * 0.105, 1.3, 0.255, 0.02)),
    ];
  },
  // A rail of pans and a ladle, on the wall at y 0.
  pans() {
    return [
      caps(0.02, 0.9, 'grey', 0, 0, 0.06, [0, 0, Q]),
      ...[['red', -0.3, 0.13], ['teal', 0.02, 0.11], ['orange', 0.3, 0.09]].flatMap(([c, x, r]) => [
        caps(0.018, 0.14, 'charcoal', x, -0.1, 0.08),
        puck(r, r, 0.05, c, x, -0.2 - r, 0.07, [Q, 0, 0], 0.02),
      ]),
    ];
  },
  fridge(c) {
    return [
      box(0.78, 1.36, 0.66, c, 0, 0.72, 0.35, 0.09),
      box(0.72, 0.4, 0.04, c, 0, 1.15, 0.69, 0.04),
      box(0.72, 0.82, 0.04, c, 0, 0.5, 0.69, 0.04),
      caps(0.025, 0.24, 'grey', 0.28, 1.12, 0.73), caps(0.025, 0.4, 'grey', 0.28, 0.66, 0.73),
      ...[['red', -0.2, 1.2], ['yellow', -0.05, 1.08], ['blue', -0.18, 0.7]].map(([c2, x, y]) => ball(0.04, c2, x, y, 0.715, [1, 1, 0.5])),
      box(0.22, 0.28, 0.012, 'white', -0.1, 0.78, 0.716, 0.005),
      box(0.12, 0.1, 0.004, 'pink', -0.1, 0.8, 0.723, 0.002),
    ];
  },
  table(c, cloth) {
    return [
      puck(0.4, 0.4, 0.05, c, 0, 0.66, 0, null, 0.02),
      puck(0.42, 0.42, 0.02, cloth, 0, 0.695, 0, null, 0.008),
      caps(0.05, 0.56, c, 0, 0.34, 0),
      puck(0.2, 0.22, 0.04, c, 0, 0.02, 0, null, 0.015),
      ...at(SMALL.vase('sky'), [0.05, 0.705, 0]),
    ];
  },
  stool(c, seat) {
    return [
      ...around(3, a => caps(0.025, 0.46, c, Math.cos(a) * 0.12, 0.25, Math.sin(a) * 0.12, [-Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15])),
      puck(0.17, 0.16, 0.07, seat, 0, 0.5, 0, null, 0.03),
    ];
  },
  // Bathroom
  tub(trim) {
    return [
      box(1.9, 0.54, 0.92, 'white', 0, 0.36, 0.5, 0.22),
      box(1.74, 0.05, 0.76, 'sky', 0, 0.6, 0.5, 0.02),
      ...[[-0.5, 0.34, 0.12], [-0.3, 0.6, 0.1], [0.2, 0.42, 0.13], [0.5, 0.65, 0.09]].map(([x, z, r]) => ball(r, 'white', x, 0.64, z)),
      ...[-0.75, 0.75].flatMap(x => [0.14, 0.86].map(z => ball(0.07, 'honey', x, 0.07, z))),
      caps(0.035, 0.26, 'grey', -0.82, 0.82, 0.1), caps(0.03, 0.14, 'grey', -0.82, 0.94, 0.17, [Q, 0, 0]),
      ball(0.07, 'yellow', 0.35, 0.68, 0.45), ball(0.05, 'yellow', 0.42, 0.75, 0.45), ball(0.025, 'orange', 0.47, 0.75, 0.45, [1.4, 0.6, 1]),
      box(1.9, 0.06, 0.94, trim, 0, 0.65, 0.5, 0.03),
    ];
  },
  toilet() {
    return [
      puck(0.16, 0.13, 0.36, 'white', 0, 0.18, 0.4, null, 0.05),
      ball(0.22, 'white', 0, 0.4, 0.42, [0.9, 0.35, 1.1]),
      ball(0.2, 'sky', 0, 0.46, 0.42, [0.85, 0.12, 1.05]),
      box(0.46, 0.4, 0.2, 'white', 0, 0.68, 0.12, 0.07),
      box(0.5, 0.06, 0.24, 'white', 0, 0.9, 0.12, 0.03),
      box(0.08, 0.04, 0.03, 'grey', 0.14, 0.8, 0.235, 0.012),
    ];
  },
  basin(trim) {
    return [
      caps(0.09, 0.5, 'white', 0, 0.35, 0.28),
      puck(0.26, 0.18, 0.18, 'white', 0, 0.78, 0.3, null, 0.06),
      puck(0.2, 0.2, 0.03, 'sky', 0, 0.865, 0.3, null, 0.01),
      caps(0.022, 0.16, 'grey', 0, 0.95, 0.1), caps(0.02, 0.1, 'grey', 0, 1.02, 0.15, [Q, 0, 0]),
      ...at(SMALL.bottle(trim), [0.16, 0.87, 0.12]),
    ];
  },
  towels(cs) {
    return [
      caps(0.022, 0.86, 'grey', 0, 0, 0.08, [0, 0, Q]),
      ...cs.map((c, i) => box(0.26, 0.44, 0.06, c, (i - (cs.length - 1) / 2) * 0.3, -0.2, 0.09, 0.04)),
    ];
  },
  // Study
  desk(top, leg, things) {
    return [
      box(1.6, 0.08, 0.7, top, 0, 0.76, 0.38, 0.03),
      ...feet(1.6, 0.7, 0.72, leg, 0.03),
      box(0.42, 0.42, 0.62, top, 0.52, 0.5, 0.38, 0.04),
      ...[0.4, 0.6].map(y => ball(0.03, 'honey', 0.52, y, 0.7)),
      // a screen and a mug
      box(0.56, 0.36, 0.05, 'charcoal', -0.22, 1.1, 0.2, 0.03),
      box(0.48, 0.28, 0.055, 'sky', -0.22, 1.1, 0.2, 0.015),
      caps(0.03, 0.12, 'charcoal', -0.22, 0.88, 0.2),
      box(0.4, 0.03, 0.16, 'grey', -0.22, 0.815, 0.5, 0.012),
      ...at(things, [0.5, 0.8, 0.3]),
      // the chair in front
      box(0.48, 0.07, 0.46, 'red', -0.2, 0.46, 1.0, 0.03),
      box(0.46, 0.4, 0.07, 'red', -0.2, 0.72, 1.2, 0.03),
      caps(0.03, 0.4, 'charcoal', -0.2, 0.25, 1.0),
      puck(0.2, 0.2, 0.04, 'charcoal', -0.2, 0.025, 1.0, null, 0.015),
    ];
  },
  globe(stand) {
    return [
      puck(0.14, 0.16, 0.05, stand, 0, 0.025, 0.3, null, 0.02), caps(0.025, 0.2, stand, 0, 0.16, 0.3),
      ball(0.2, 'blue', 0, 0.46, 0.3),
      ball(0.1, 'green', 0.06, 0.52, 0.42, [1.2, 0.9, 0.6]), ball(0.08, 'green', -0.1, 0.4, 0.4, [1, 1.1, 0.6]),
      P(['ring', 0.23, 0.018], stand, [0, 0.46, 0.3], [0, Q, 0.4]),
    ];
  },
  // Garage
  workbench(top, things) {
    return [
      box(2.0, 0.1, 0.72, top, 0, 0.7, 0.4, 0.03),
      ...feet(2.0, 0.72, 0.66, 'charcoal', 0.04),
      box(1.9, 0.05, 0.62, 'tan', 0, 0.22, 0.4, 0.02),
      // a red toolbox, a blue can and a vice
      box(0.46, 0.22, 0.26, 'red', -0.5, 0.86, 0.4, 0.05), caps(0.02, 0.24, 'charcoal', -0.5, 1.0, 0.4, [0, 0, Q]),
      puck(0.1, 0.1, 0.2, 'blue', 0.35, 0.85, 0.36), puck(0.06, 0.06, 0.03, 'grey', 0.35, 0.965, 0.36),
      box(0.18, 0.12, 0.14, 'charcoal', 0.8, 0.81, 0.62, 0.03),
      puck(0.14, 0.12, 0.2, 'yellow', -0.6, 0.35, 0.4, null, 0.04), puck(0.12, 0.12, 0.2, 'green', 0.1, 0.35, 0.4, null, 0.04),
      ...at(things, [0, 0.75, 0.4]),
    ];
  },
  pegboard(w) {
    return [
      box(w, 0.6, 0.04, 'tan', 0, 0, 0.02, 0.02),
      // a hammer, a saw, a spanner and pliers
      caps(0.025, 0.36, 'brown', -w * 0.32, -0.04, 0.06), box(0.16, 0.06, 0.06, 'grey', -w * 0.32, 0.16, 0.06, 0.02),
      box(0.36, 0.14, 0.02, 'grey', -w * 0.06, 0.08, 0.055, 0.01), box(0.1, 0.12, 0.05, 'red', -w * 0.06 - 0.22, 0.08, 0.06, 0.02),
      caps(0.022, 0.3, 'blue', w * 0.16, -0.06, 0.06), P(['ring', 0.04, 0.02], 'blue', [w * 0.16, 0.12, 0.06]),
      caps(0.02, 0.26, 'red', w * 0.34 - 0.04, -0.06, 0.06, [0, 0, 0.2]), caps(0.02, 0.26, 'red', w * 0.34 + 0.04, -0.06, 0.06, [0, 0, -0.2]),
    ];
  },
  tyres(n = 3) {
    return Array.from({ length: n }, (_, i) => [P(['ring', 0.26, 0.11], 'charcoal', [0, 0.11 + i * 0.22, 0], [Q, 0, 0]), puck(0.16, 0.16, 0.12, 'grey', 0, 0.11 + i * 0.22, 0, null, 0.02)]).flat();
  },
  toolChest(c) {
    return [
      box(0.7, 0.86, 0.48, c, 0, 0.47, 0.26, 0.05),
      ...[0.2, 0.38, 0.56, 0.74].map(y => box(0.62, 0.14, 0.03, shadeHex(COLORS[c] || c, 1.2), 0, y, 0.515, 0.02)),
      ...[0.2, 0.38, 0.56, 0.74].map(y => box(0.3, 0.03, 0.03, 'grey', 0, y + 0.03, 0.54, 0.012)),
      ...[-0.25, 0.25].flatMap(x => [0.06, 0.46].map(z => ball(0.05, 'charcoal', x, 0.05, z))),
    ];
  },
  bike(c) {
    return [
      ...[-0.42, 0.42].flatMap(x => [P(['ring', 0.28, 0.035], 'charcoal', [x, 0.31, 0.3]), ball(0.04, 'grey', x, 0.31, 0.3)]),
      caps(0.03, 0.56, c, -0.06, 0.48, 0.3, [0, 0, -1.2]), caps(0.03, 0.46, c, 0.2, 0.48, 0.3, [0, 0, 0.55]),
      caps(0.03, 0.42, c, -0.22, 0.4, 0.3, [0, 0, 0.5]),
      box(0.2, 0.05, 0.1, 'charcoal', -0.2, 0.68, 0.3, 0.025),
      caps(0.025, 0.3, 'charcoal', 0.36, 0.76, 0.3, [Q, 0, 0]),
    ];
  },
  cone() { return [box(0.36, 0.04, 0.36, 'orange', 0, 0.02, 0, 0.015), P(['cone', 0.14, 0.5], 'orange', [0, 0.27, 0]), puck(0.1, 0.1, 0.07, 'white', 0, 0.28, 0, null, 0.01)]; },
  // Laundry
  washer(trim, dryer) {
    return [
      box(0.84, 0.86, 0.72, 'white', 0, 0.45, 0.38, 0.09),
      puck(0.27, 0.27, 0.06, 'grey', 0, 0.4, 0.74, [Q, 0, 0], 0.03),
      puck(0.2, 0.2, 0.07, dryer ? 'cream' : 'sky', 0, 0.4, 0.745, [Q, 0, 0], 0.03),
      box(0.76, 0.12, 0.04, trim, 0, 0.8, 0.74, 0.02),
      ball(0.035, 'yellow', 0.26, 0.8, 0.76), ball(0.035, 'mint', 0.14, 0.8, 0.76),
      ...(dryer ? [ball(0.09, 'pink', -0.05, 0.38, 0.72, [1.2, 0.8, 0.5])] : [ball(0.06, 'white', 0.06, 0.45, 0.74, [1, 1, 0.4]), ball(0.04, 'white', -0.06, 0.36, 0.74, [1, 1, 0.4])]),
    ];
  },
  basket(c, clothes) {
    return [
      puck(0.3, 0.24, 0.4, c, 0, 0.2, 0, null, 0.06),
      P(['ring', 0.3, 0.03], shadeHex(COLORS[c] || c, 0.85), [0, 0.4, 0], [Q, 0, 0]),
      ...clothes.map((cl, i) => ball(0.14, cl, (i - 1) * 0.12, 0.43 + (i % 2) * 0.04, (i % 2 ? 0.06 : -0.06), [1.2, 0.6, 1])),
    ];
  },
  // A clothes line with socks and a shirt pegged on it, on the wall at y 0.
  line(w, cs) {
    return [
      caps(0.01, w, 'charcoal', 0, 0, 0.06, [0, 0, Q]),
      ...[-1, 1].map(s => ball(0.03, 'brown', s * w / 2, 0, 0.04)),
      ...cs.map((c, i) => i % 2
        ? box(0.28, 0.3, 0.04, c, (i - (cs.length - 1) / 2) * (w / cs.length), -0.16, 0.07, 0.04)
        : caps(0.06, 0.18, c, (i - (cs.length - 1) / 2) * (w / cs.length), -0.15, 0.07)),
    ];
  },
  ironingBoard() {
    return [
      caps(0.022, 0.9, 'grey', -0.1, 0.4, 0.4, [0, 0, 0.7]), caps(0.022, 0.9, 'grey', 0.1, 0.4, 0.4, [0, 0, -0.7]),
      ball(0.5, 'sky', 0, 0.74, 0.4, [1.6, 0.06, 0.4]),
      box(0.2, 0.08, 0.12, 'red', 0.4, 0.81, 0.4, 0.04), caps(0.02, 0.12, 'charcoal', 0.4, 0.88, 0.4, [0, 0, Q]),
    ];
  },
  // Attic
  trunk(wood, band) {
    return [
      box(1.0, 0.5, 0.62, wood, 0, 0.25, 0.34, 0.07),
      box(1.02, 0.22, 0.64, shadeHex(COLORS[wood] || wood, 1.15), 0, 0.6, 0.34, 0.1),
      ...[-0.3, 0.3].map(x => box(0.08, 0.76, 0.66, band, x, 0.38, 0.34, 0.02)),
      box(0.12, 0.14, 0.04, 'yellow', 0, 0.48, 0.67, 0.02),
    ];
  },
  boxes() {
    return [
      box(0.6, 0.44, 0.5, 'tan', -0.1, 0.22, 0.3, 0.03), box(0.5, 0.04, 0.505, 'honey', -0.1, 0.42, 0.3, 0.01),
      box(0.44, 0.36, 0.4, 'tan', 0.0, 0.62, 0.28, 0.03),
      box(0.3, 0.26, 0.3, 'cream', 0.32, 0.13, 0.45, 0.03),
    ];
  },
  rockingHorse(c) {
    return [
      ...[0.2, 0.5].map(z => ball(0.5, 'red', 0, 0.13, z, [1.1, 0.26, 0.06])),
      ...[-1, 1].flatMap(sx => [0.2, 0.5].map(z => caps(0.035, 0.2, c, sx * 0.2, 0.3, z))),
      ball(0.22, c, 0, 0.5, 0.35, [1.4, 0.8, 0.75]),
      caps(0.07, 0.2, c, 0.26, 0.68, 0.35, [0, 0, -0.5]),
      ball(0.1, c, 0.36, 0.84, 0.35, [1.4, 0.8, 0.7]),
      ball(0.06, 'brown', 0.22, 0.78, 0.35, [1, 1.6, 0.8]),
      box(0.2, 0.05, 0.3, 'red', -0.02, 0.665, 0.35, 0.02),
      caps(0.04, 0.14, 'brown', -0.34, 0.56, 0.35, [0, 0, 0.9]),
      ...[-1, 1].map(s => ball(0.022, 'black', 0.4, 0.88, 0.35 + s * 0.06)),
    ];
  },
  dressForm(c) {
    return [
      puck(0.14, 0.17, 0.04, 'choc', 0, 0.02, 0.3), caps(0.025, 0.5, 'choc', 0, 0.3, 0.3),
      ball(0.2, c, 0, 0.72, 0.3, [1, 1.3, 0.8]), puck(0.08, 0.06, 0.08, c, 0, 1.0, 0.3), ball(0.05, 'choc', 0, 1.08, 0.3),
      puck(0.26, 0.17, 0.26, shadeHex(COLORS[c] || c, 0.85), 0, 0.5, 0.3, null, 0.04),
    ];
  },
  // Studio
  easel(canvas) {
    return [
      caps(0.03, 1.2, 'brown', -0.24, 0.64, 0.45, [0.12, 0, 0.12]), caps(0.03, 1.2, 'brown', 0.24, 0.64, 0.45, [0.12, 0, -0.12]),
      caps(0.03, 1.2, 'brown', 0, 0.63, 0.2, [-0.22, 0, 0]),
      box(0.74, 0.04, 0.12, 'brown', 0, 0.62, 0.55, 0.02),
      box(0.7, 0.56, 0.05, canvas, 0, 0.94, 0.5, 0.02),
      ball(0.1, 'sky', -0.14, 1.02, 0.53, [1.3, 1, 0.25]), ball(0.09, 'pink', 0.1, 0.9, 0.53, [1.4, 1, 0.25]), ball(0.07, 'yellow', 0, 1.12, 0.53, [1.3, 1, 0.25]),
    ];
  },
  paintTable(top) {
    return [
      box(0.9, 0.06, 0.5, top, 0, 0.58, 0.3, 0.025),
      ...feet(0.9, 0.5, 0.55, 'brown', 0.05),
      ...['red', 'blue', 'yellow', 'green'].map((c, i) => puck(0.06, 0.06, 0.12, c, -0.3 + i * 0.2, 0.67, 0.24, null, 0.02)),
      ball(0.16, 'cream', 0.1, 0.62, 0.42, [1.3, 0.12, 1]),
      ...['red', 'blue', 'yellow'].map((c, i) => ball(0.03, c, 0.02 + i * 0.07, 0.64, 0.42 + (i % 2) * 0.05)),
    ];
  },
  canvases() {
    return [
      box(0.6, 0.76, 0.04, 'white', 0, 0.38, 0.12, 0.02),
      box(0.5, 0.6, 0.04, 'sky', 0.1, 0.3, 0.2, 0.02),
      box(0.42, 0.46, 0.04, 'peach', -0.12, 0.23, 0.28, 0.02),
      ball(0.08, 'yellow', -0.12, 0.28, 0.305, [1, 1, 0.15]),
    ].map((p, i) => i < 3 ? { ...p, r: [-0.12, 0, 0] } : p);
  },
  // Greenhouse
  planter(len) {
    const n = Math.max(2, Math.floor(len / 0.5));
    return [
      box(len, 0.42, 0.7, 'terracotta', 0, 0.21, 0.38, 0.06),
      box(len - 0.1, 0.05, 0.6, 'choc', 0, 0.43, 0.38, 0.02),
      ...Array.from({ length: n }, (_, i) => {
        const x = (i - (n - 1) / 2) * (len / n);
        return [
          ...around(4, a => P(['ball', 0.2], i % 2 ? 'leaf' : 'green', [x + Math.cos(a) * 0.08, 0.62, 0.38 + Math.sin(a) * 0.08], [0, Math.PI - a, 0.6], [0.4, 1, 0.55])),
          ball(0.08, ['pink', 'yellow', 'red', 'orange'][i % 4], x, 0.82, 0.38),
        ];
      }).flat(),
    ];
  },
  plantShelf(w) {
    return [
      ...[-1, 1].map(s => box(0.05, 1.2, 0.4, 'brown', s * (w / 2 - 0.025), 0.6, 0.22, 0.02)),
      ...[0.3, 0.72].map(y => box(w, 0.05, 0.42, 'tan', 0, y, 0.22, 0.02)),
      ...[[-0.3, 0.325, 'terracotta'], [0.05, 0.325, 'sky'], [0.32, 0.325, 'terracotta'], [-0.2, 0.745, 'cream'], [0.2, 0.745, 'terracotta']].flatMap(([x, y, c]) => at(SMALL.pot(c), [x * w, y, 0.22])),
    ];
  },
  cactus() {
    return [
      puck(0.16, 0.13, 0.24, 'terracotta', 0, 0.12, 0, null, 0.04),
      caps(0.1, 0.4, 'leaf', 0, 0.48, 0),
      caps(0.055, 0.14, 'leaf', 0.13, 0.52, 0, [0, 0, -0.3]), caps(0.05, 0.1, 'leaf', -0.12, 0.44, 0, [0, 0, 0.3]),
      ball(0.05, 'pink', 0, 0.78, 0),
    ];
  },
  wateringCan(c) {
    return [
      puck(0.14, 0.15, 0.26, c, 0, 0.13, 0, null, 0.04),
      caps(0.03, 0.3, c, 0.2, 0.26, 0, [0, 0, -0.9]),
      puck(0.05, 0.03, 0.04, c, 0.33, 0.36, 0, [0, 0, -0.9]),
      P(['ring', 0.1, 0.022], c, [-0.04, 0.3, 0], [0, 0, 0]),
    ];
  },
  // Beach
  surfboards() {
    return [['teal', -0.32, 0.12], ['pink', 0, 0], ['yellow', 0.32, -0.12]].flatMap(([c, x, t]) => [
      P(['caps', 0.2, 0.9], c, [x, 0.69, 0.2], [-0.18, 0, t], [1, 1, 0.22]),
      P(['box', 0.05, 0.9, 0.08, 0.02], 'white', [x, 0.69, 0.2], [-0.18, 0, t]),
    ]);
  },
  umbrella(a, b) {
    return [
      caps(0.03, 1.12, 'white', 0, 0.6, 0),
      puck(0.1, 0.12, 0.06, 'white', 0, 0.03, 0, null, 0.02),
      P(['dome', 0.56, 0.22], a, [0, 1.12, 0]),
      ...around(8, t => ball(0.07, b, Math.cos(t) * 0.52, 1.13, Math.sin(t) * 0.52)),
      ball(0.05, b, 0, 1.36, 0),
    ];
  },
  deckChair(c) {
    return [
      ...[-0.3, 0.3].flatMap(x => [caps(0.025, 0.9, 'tan', x, 0.32, 0.45, [-0.9, 0, 0]), caps(0.025, 0.7, 'tan', x, 0.26, 0.45, [0.9, 0, 0])]),
      box(0.56, 0.86, 0.03, c, 0, 0.36, 0.45, 0.015),
      ...[-0.18, 0.18].map(x => box(0.1, 0.86, 0.034, 'white', x, 0.36, 0.45, 0.015)),
    ].map((p, i) => i > 3 ? { ...p, r: [-0.95, 0, 0] } : p);
  },
  lifeRing() { return [P(['ring', 0.22, 0.07], 'red', [0, 0, 0.07]), ...around(4, a => box(0.1, 0.09, 0.16, 'white', Math.cos(a + 0.78) * 0.22, Math.sin(a + 0.78) * 0.22, 0.07, 0.03))]; },
  sandcastle() {
    return [
      box(0.6, 0.24, 0.5, 'tan', 0, 0.12, 0, 0.05),
      ...[-0.2, 0.2].map(x => puck(0.11, 0.13, 0.3, 'tan', x, 0.38, 0, null, 0.03)),
      puck(0.14, 0.16, 0.24, 'tan', 0, 0.36, 0, null, 0.03),
      P(['cone', 0.12, 0.16], 'honey', [0, 0.56, 0]),
      caps(0.01, 0.16, 'charcoal', 0.2, 0.6, 0), P(['cone', 0.06, 0.08], 'red', [0.24, 0.65, 0], [0, 0, -Q], [1, 1, 0.3]),
      puck(0.12, 0.09, 0.18, 'blue', 0.42, 0.09, 0.2, null, 0.03), caps(0.02, 0.3, 'yellow', 0.42, 0.24, 0.32, [0.6, 0, 0]),
    ];
  },
  palm() {
    return [
      puck(0.24, 0.18, 0.34, 'sky', 0, 0.17, 0, null, 0.05), puck(0.2, 0.2, 0.03, 'tan', 0, 0.34, 0, null, 0.01),
      ...[0.5, 0.68, 0.86].map((y, i) => puck(0.07 - i * 0.008, 0.08 - i * 0.008, 0.18, 'brown', i * 0.03, y, 0, null, 0.03)),
      ...around(6, (a, i) => P(['ball', 0.34], i % 2 ? 'leaf' : 'green', [0.06 + Math.cos(a) * 0.24, 1.05, Math.sin(a) * 0.24], [0, -a, -0.5], [1, 0.12, 0.3])),
    ];
  },
  // Treehouse
  ladder(h = 1.36) {
    return [
      ...[-0.22, 0.22].map(x => caps(0.04, h, 'brown', x, h / 2 + 0.04, 0.24, [-0.18, 0, 0])),
      ...[0.2, 0.48, 0.76, 1.04, 1.3].filter(y => y < h).map(y => box(0.5, 0.05, 0.07, 'tan', 0, y, 0.24 - (y - h / 2 - 0.04) * 0.18, 0.02)),
    ];
  },
  lantern(c) {
    return [
      puck(0.1, 0.12, 0.04, 'charcoal', 0, 0, 0.14), ball(0.09, 'yellow', 0, 0.12, 0.14),
      ...around(4, a => caps(0.012, 0.18, 'charcoal', Math.cos(a) * 0.09, 0.12, 0.14 + Math.sin(a) * 0.09)),
      P(['cone', 0.12, 0.1], c, [0, 0.27, 0.14]), P(['ring', 0.04, 0.012], 'charcoal', [0, 0.36, 0.14]),
      box(0.04, 0.04, 0.14, 'charcoal', 0, 0.38, 0.09, 0.015),
    ];
  },
  telescope(c) {
    return [
      ...around(3, a => caps(0.022, 0.62, 'brown', Math.cos(a) * 0.14, 0.33, 0.35 + Math.sin(a) * 0.14, [-Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22])),
      puck(0.07, 0.09, 0.56, c, 0.05, 0.72, 0.35, [0, 0, -1.0], 0.03),
      puck(0.1, 0.1, 0.06, 'honey', 0.28, 0.87, 0.35, [0, 0, -1.0], 0.02),
    ];
  },
  branch() {
    return [
      caps(0.07, 1.1, 'brown', 0, 0, 0.08, [0, 0, Q - 0.2]),
      caps(0.04, 0.4, 'brown', 0.3, 0.2, 0.08, [0, 0, -0.4]),
      ...[[-0.5, 0.2], [-0.1, 0.24], [0.4, 0.42], [0.6, 0.18], [0.15, 0.4]].map(([x, y], i) => ball(0.16, i % 2 ? 'leaf' : 'green', x, y, 0.12, [1.3, 0.9, 0.5])),
    ];
  },
  // A tree trunk growing up in the corner, with roots, a knot hole, a stub of a branch and leaves
  // at the top.
  treeTrunk() {
    return [
      puck(0.3, 0.36, 1.46, 'brown', 0, 0.73, 0, null, 0.06),
      ...around(5, a => ball(0.14, 'brown', Math.cos(a + 0.3) * 0.34, 0.085, Math.sin(a + 0.3) * 0.34, [1.5, 0.6, 1.5])),
      ...[0.35, 0.8, 1.15].map((y, i) => puck(0.305 - y * 0.04, 0.31 - y * 0.04, 0.03, 'choc', 0, y + i * 0.05, 0, [0.06 * (i - 1), 0, 0.05], 0.01)),
      ball(0.08, 'choc', 0.08, 0.62, 0.3, [1, 1.3, 0.45]),
      caps(0.06, 0.26, 'brown', 0.3, 1.08, 0.22, [0.6, 0, -0.9]),
      ...[[0.42, 1.24, 0.3], [0.0, 1.32, 0.12], [-0.22, 1.28, 0.3], [0.16, 1.26, 0.42]].map(([x, y, z], i) => ball(0.16, i % 2 ? 'leaf' : 'green', x, y, z, [1.2, 0.8, 1.1])),
    ];
  },
  crate(c, things = []) {
    return [
      box(0.64, 0.4, 0.5, c, 0, 0.2, 0.3, 0.03),
      ...[0.12, 0.28].map(y => box(0.66, 0.05, 0.52, shadeHex(COLORS[c] || c, 0.82), 0, y, 0.3, 0.012)),
      ...at(things, [0, 0.4, 0.3]),
    ];
  },
};

// A colour a shade lighter (f > 1) or darker (f < 1), as a #hex.
function shadeHex(c, f = 0.85) {
  const hex = COLORS[c] || c, n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

// Each room's decoration, as a list of [side, along, piece, height, out]: `along` is where along its
// wall the piece's middle stands (in floor cells, the wall's middle at 0, measured along x for the
// back and front walls and along z for the side walls), `height` how high it hangs, `out` how far its
// frame sits from the wall (a free-standing piece's middle). `a` and `b` are half the play floor's
// width and depth; the corners of the room, a square of MARGIN each way, start beyond them.
const C = MARGIN / 2; // the middle of a corner square, past the play floor's edge
const LAYOUT = {
  bedroom: (a, b) => [
    [2, -a + 1.3, PIECE.bed('pink', 'white'), 0, 0.06],
    [2, -a + 1.3, PIECE.picture(0.7, 0.4, 'honey', 'sky', 'sun'), 1.27, 0.01],
    [2, 0.6, PIECE.window(1.1, 'red'), 0, 0.01],
    [2, a - 0.6, PIECE.dresser(1.0, 'white', 'rose', [...at(SMALL.lamp('yellow'), [-0.25, 0, 0]), ...at(SMALL.frame('pink'), [0.2, 0, 0.1])]), 0, 0.06],
    [2, a - 0.6, PIECE.mirror(0.5, 0.6, 'honey'), 1.18, 0.01],
    [0, -C - b, PIECE.plant(), 0, C],
    [0, -b + 0.7, PIECE.wardrobe(1.1, 'white', 'sky'), 0, 0.06],
    [0, 0.6, PIECE.shelf(1.0, [SMALL.books(['red', 'blue', 'yellow']), SMALL.jar('teal'), SMALL.pot('terracotta')]), 0.95, 0.01],
    [0, b - 1.0, PIECE.sideTable('honey', SMALL.vase('purple')), 0, 0.06],
    [0, b - 1.0, PIECE.clock('teal'), 1.05, 0.01],
    [1, 0, PIECE.toyBox('blue', 'yellow', SMALL.ball('red')), 0, 0.06],
    [1, -b + 0.8, PIECE.picture(0.5, 0.6, 'white', 'rose', 'heart'), 1.0, 0.01],
    [3, a - 1.2, PIECE.beanbag('purple'), 0, 0.06],
    [3, -a + 1.2, PIECE.bunting(1.6, ['pink', 'yellow', 'sky']), 1.3, 0.01],
    [null, [a + C, b + C], PIECE.rug(0.62, 'pink', 'white')],
    [2, a + C, PIECE.floorLamp('pink', 0), 0, C],
    [0, b + C, PIECE.plant('white', ['leaf', 'green'], 0.8), 0, C],
    [2, -a + 2.85, PIECE.sideTable('white', SMALL.lamp('pink')), 0, 0.06],
    [2, a - 1.85, PIECE.bookcase(0.9, 'honey'), 0, 0.06],
    [0, -b + 2.7, PIECE.desk('honey', 'white', SMALL.books(['pink', 'sky', 'yellow'])), 0, 0.06],
    [0, 0.6, PIECE.crate('rose', SMALL.ball('yellow')), 0, 0.06],
    [0, b - 1.9, PIECE.plant('yellow'), 0, 0.5],
  ],
  playroom: (a, b) => [
    [2, -a + 0.8, PIECE.toyBox('honey', 'red', [...at(SMALL.ball('blue'), [-0.2, 0, 0]), ...at(SMALL.ball('yellow'), [0.2, 0, 0])]), 0, 0.06],
    [2, a - 0.9, PIECE.clock('orange'), 1.1, 0.01],
    [2, -a + 2.4, PIECE.bookcase(0.9, 'sky'), 0, 0.06],
    [2, 0.9, PIECE.window(1.0, 'yellow'), 0, 0.01],
    [2, a - 0.9, PIECE.beanbag('orange'), 0, 0.06],
    [0, -C - b, PIECE.rockingHorse('honey'), 0, C - 0.35],
    [0, -b + 1.2, PIECE.picture(0.6, 0.5, 'red', 'white', 'dots'), 1.0, 0.01],
    [0, 0.2, PIECE.sofa(1.6, 'teal', 'mint'), 0, 0.06],
    [0, 0.2, PIECE.picture(0.8, 0.4, 'yellow', 'sky', 'boat'), 1.15, 0.01],
    [0, b - 0.7, PIECE.floorLamp('pink'), 0, 0.06],
    [1, -b + 1.0, PIECE.crate('red', SMALL.books(['yellow', 'blue', 'green'])), 0, 0.06],
    [1, 0.2, PIECE.bunting(Math.min(2 * b - 1, 3.0), ['red', 'yellow', 'blue', 'green']), 1.32, 0.01],
    [3, 0, PIECE.crate('blue', SMALL.ball('pink')), 0, 0.06],
    [null, [a + C, b + C], PIECE.rug(0.62, 'yellow', 'sky')],
    [null, [-a - C, b + C], PIECE.mat(1.1, 1.1, 'green', 'mint')],
    [2, a + C, PIECE.plant('yellow'), 0, C],
    [0, b + C, PIECE.beanbag('pink'), 0, C - 0.42],
    [0, (-b - 0.8) / 2, PIECE.toyBox('teal', 'yellow', SMALL.ball('red')), 0, 0.06],
    [0, (b - 0.2) / 2, PIECE.plant('sky'), 0, 0.5],
    [2, a - 1.9, PIECE.crate('yellow', SMALL.books(['red', 'blue', 'green'])), 0, 0.06],
  ],
  kitchen: (a, b) => [
    [2, -a + 1.5, PIECE.counter(2.8, 'teal', 'mint'), 0, 0.06],
    [2, 0.9, PIECE.window(0.9, 'red'), 0, 0.01],
    [2, a - 0.6, PIECE.fridge('white'), 0, 0.06],
    [0, -C - b, PIECE.plant('yellow'), 0, C],
    [0, -b + 0.7, PIECE.shelf(1.0, [SMALL.jar('red'), SMALL.jar('yellow'), SMALL.jar('teal'), SMALL.pot('terracotta')]), 1.0, 0.01],
    [0, 0.1, PIECE.clock('red'), 1.1, 0.01],
    [0, b - 0.9, PIECE.dresser(1.0, 'mint', 'white', [...at(SMALL.vase('yellow'), [-0.2, 0, 0]), ...at(SMALL.bottle('red'), [0.2, 0, 0])]), 0, 0.06],
    [0, 0.1, PIECE.table('honey', 'red'), 0, 0.6],
    [1, -b + 1.0, PIECE.stool('brown', 'red'), 0, 0.4],
    [1, 0.3, PIECE.picture(0.5, 0.6, 'teal', 'cream', 'flower'), 1.0, 0.01],
    [3, a - 1.0, PIECE.basket('honey', ['red', 'yellow', 'green']), 0, 0.45],
    [null, [a + C, b + C], PIECE.mat(1.0, 1.0, 'red', 'white')],
    [2, a + C, PIECE.plant('terracotta'), 0, C],
    [0, b + C, PIECE.stool('brown', 'red'), 0, C],
    [1, -b + 1.0, PIECE.pans(), 1.2, 0.01],
    [0, (-b - 0.3) / 2, PIECE.dresser(1.0, 'white', 'mint', [...at(SMALL.jar('red'), [-0.22, 0, 0]), ...at(SMALL.pot('terracotta'), [0.2, 0, 0])]), 0, 0.06],
    [0, (b - 0.4) / 2, PIECE.crate('tan', [...at(SMALL.ball('red'), [-0.15, 0, 0]), ...at(SMALL.ball('green'), [0.15, 0, 0])]), 0, 0.06],
    [2, a - 1.7, PIECE.dresser(0.9, 'mint', 'white', SMALL.pot('terracotta')), 0, 0.06],
  ],
  bathroom: (a, b) => [
    [2, -a + 1.2, PIECE.tub('blue'), 0, 0.06],
    [2, -a + 1.2, PIECE.towels(['pink', 'yellow']), 1.4, 0.01],
    [2, 0.7, PIECE.basin('pink'), 0, 0.06],
    [2, 0.7, PIECE.mirror(0.56, 0.62, 'sky'), 1.15, 0.01],
    [2, a - 0.7, PIECE.toilet(), 0, 0.06],
    [0, -C - b, PIECE.plant('white'), 0, C],
    [0, -b + 1.0, PIECE.shelf(1.0, [SMALL.bottle('pink'), SMALL.bottle('teal'), SMALL.jar('yellow')], 'white'), 1.0, 0.01],
    [0, 0.2, PIECE.window(0.9, 'sky'), 0, 0.01],
    [0, b - 0.8, PIECE.basket('white', ['sky', 'pink', 'white']), 0, 0.4],
    [1, 0, PIECE.towels(['teal', 'white', 'sky']), 1.1, 0.01],
    [3, 0, PIECE.dresser(0.9, 'white', 'sky', SMALL.pot('teal')), 0, 0.06],
    [null, [-a - C, -b - C + 0.9], PIECE.mat(1.0, 0.6, 'blue', 'sky')],
    [null, [a + C, b + C], PIECE.rug(0.5, 'teal', 'white')],
    [2, a + C, PIECE.basket('sky', ['white', 'pink', 'white']), 0, C],
    [2, a - 0.7, PIECE.picture(0.4, 0.5, 'white', 'sky', 'boat'), 1.22, 0.01],
    [0, b + C, PIECE.plant('sky', ['green', 'leaf'], 0.8), 0, C],
    [0, (-b - 0.6) / 2, PIECE.stool('white', 'sky'), 0, 0.4],
    [0, (b - 0.6) / 2, PIECE.plant('pink', ['green', 'leaf'], 0.9), 0, 0.5],
    [2, a - 2.05, PIECE.dresser(0.8, 'white', 'pink', SMALL.bottle('sky')), 0, 0.06],
    [2, (-a + 2.2) / 2, PIECE.sideTable('white', SMALL.vase('pink')), 0, 0.06],
  ],
  study: (a, b) => [
    [2, -a + 1.0, PIECE.desk('tan', 'brown', SMALL.lamp('purple')), 0, 0.06],
    [2, (-a + 1.45) / 2, PIECE.picture(0.6, 0.45, 'brown', 'cream', 'map'), 1.0, 0.01],
    [2, 0.5, PIECE.window(1.0, 'purple'), 0, 0.01],
    [2, a - 0.6, PIECE.bookcase(1.0, 'brown'), 0, 0.06],
    [0, -C - b, PIECE.floorLamp('yellow', 0.2), 0, C - 0.2],
    [0, -b + 0.7, PIECE.bookcase(1.0, 'brown', ['navy', 'red', 'honey', 'leaf', 'purple']), 0, 0.06],
    [0, 0.3, PIECE.armchair('purple', 'lilac'), 0, 0.06],
    [0, 0.3, PIECE.clock('brown', 0.22), 1.15, 0.01],
    [0, b - 0.7, PIECE.sideTable('brown', SMALL.books(['red', 'navy'])), 0, 0.06],
    [1, 0, PIECE.globe('brown'), 0, 0.06],
    [1, -b + 0.8, PIECE.picture(0.5, 0.6, 'honey', 'sky', 'boat'), 1.0, 0.01],
    [3, 0, PIECE.crate('tan', SMALL.books(['blue', 'yellow', 'red'])), 0, 0.06],
    [null, [a + C, b + C], PIECE.rug(0.62, 'purple', 'lilac')],
    [2, a + C, PIECE.plant('white'), 0, C],
    [0, b + C, PIECE.crate('brown', SMALL.books(['red', 'navy', 'honey'])), 0, C - 0.3],
    [0, (-b + 1) / 2, PIECE.bookcase(0.9, 'brown', ['teal', 'honey', 'red', 'navy']), 0, 0.06],
    [0, (b + 0.1) / 2, PIECE.floorLamp('honey'), 0, 0.06],
    [2, a - 1.9, PIECE.plant('terracotta', ['leaf', 'green'], 1.0), 0, 0.5],
  ],
  garage: (a, b) => [
    [2, -a + 1.3, PIECE.workbench('brown', []), 0, 0.06],
    [2, -a + 1.3, PIECE.pegboard(1.6), 1.12, 0.01],
    [2, 0.8, PIECE.window(0.8, 'grey'), 0, 0.01],
    [2, a - 0.5, PIECE.toolChest('red'), 0, 0.06],
    [0, -C - b, PIECE.tyres(4), 0, C],
    [0, -b + 1.0, PIECE.bike('blue'), 0, 0.06],
    [0, 0.6, PIECE.shelf(1.1, [SMALL.jar('blue'), SMALL.jar('red'), SMALL.bottle('green'), SMALL.jar('yellow')], 'charcoal'), 1.0, 0.01],
    [0, b - 0.7, PIECE.crate('tan', SMALL.ball('orange')), 0, 0.06],
    [1, 0, PIECE.hooks(['orange', 'yellow', 'charcoal']), 1.2, 0.01],
    [1, -b + 0.8, PIECE.cone(), 0, 0.45],
    [3, a - 1.0, PIECE.cone(), 0, 0.45],
    [3, -a + 1.2, PIECE.crate('blue', SMALL.jar('red')), 0, 0.06],
    [null, [a + C, b + C], PIECE.mat(1.0, 1.0, 'charcoal', 'grey')],
    [2, a + C, PIECE.cone(), 0, C],
    [0, b + C, PIECE.crate('red', SMALL.jar('blue')), 0, C - 0.3],
    [0, -b / 2 + 0.3, PIECE.toolChest('blue'), 0, 0.06],
    [0, b / 2 + 0.5, PIECE.tyres(2), 0, 0.45],
    [2, a - 1.75, PIECE.crate('green', SMALL.jar('yellow')), 0, 0.06],
  ],
  laundry: (a, b) => [
    [2, -a + 0.6, PIECE.washer('pink', false), 0, 0.06],
    [2, -a + 1.55, PIECE.washer('pink', true), 0, 0.06],
    [2, -a + 1.1, PIECE.shelf(1.6, [SMALL.bottle('pink'), SMALL.bottle('sky'), SMALL.jar('yellow'), SMALL.bottle('mint')], 'white'), 1.1, 0.01],
    [2, 0.9, PIECE.window(0.9, 'pink'), 0, 0.01],
    [2, a - 0.7, PIECE.basket('honey', ['pink', 'sky', 'yellow']), 0, 0.4],
    [0, -C - b, PIECE.plant('sky'), 0, C],
    [0, -b + 1.1, PIECE.line(1.5, ['red', 'sky', 'yellow', 'pink', 'mint']), 1.25, 0.01],
    [0, 0.3, PIECE.ironingBoard(), 0, 0.06],
    [0, b - 0.8, PIECE.dresser(0.9, 'white', 'lilac', SMALL.vase('pink')), 0, 0.06],
    [1, 0, PIECE.hooks(['sky', 'pink']), 1.2, 0.01],
    [3, 0, PIECE.basket('white', ['red', 'white', 'blue']), 0, 0.45],
    [null, [a + C, b + C], PIECE.rug(0.6, 'lilac', 'white')],
    [2, a + C, PIECE.plant('white'), 0, C],
    [0, b + C, PIECE.basket('sky', ['white', 'pink', 'yellow']), 0, C],
    [0, (-b - 0.5) / 2, PIECE.toyBox('sky', 'white', SMALL.ball('pink')), 0, 0.06],
    [0, (b + 0.3) / 2, PIECE.plant('pink'), 0, 0.5],
    [2, a - 1.75, PIECE.crate('pink', SMALL.bottle('sky')), 0, 0.06],
  ],
  attic: (a, b) => [
    [2, -a + 0.9, PIECE.trunk('choc', 'honey'), 0, 0.06],
    [2, -a + 0.9, PIECE.picture(0.6, 0.45, 'honey', 'cream', 'sun'), 1.1, 0.01],
    [2, 0.5, PIECE.porthole(0.34, 'brown'), 1.0, 0.01],
    [2, a - 0.8, PIECE.boxes(), 0, 0.06],
    [0, -C - b, PIECE.dressForm('rose'), 0, C - 0.3],
    [0, -b + 1.2, PIECE.armchair('green', 'cream'), 0, 0.06],
    [0, 0.6, PIECE.rockingHorse('cream'), 0, 0.06],
    [0, b - 0.8, PIECE.floorLamp('honey'), 0, 0.06],
    [0, -b + 1.2, PIECE.clock('brown'), 1.15, 0.01],
    [1, 0, PIECE.crate('tan', SMALL.books(['red', 'brown', 'navy'])), 0, 0.06],
    [1, -b + 0.8, PIECE.mirror(0.5, 0.7, 'honey'), 1.05, 0.01],
    [3, -a + 1.0, PIECE.boxes(), 0, 0.06],
    [null, [a + C, b + C], PIECE.rug(0.62, 'terracotta', 'cream')],
    [2, a + C, PIECE.plant('cream', ['green', 'leaf'], 0.8), 0, C],
    [0, b + C, PIECE.boxes(), 0, C - 0.35],
    [2, -1.0, PIECE.bookcase(0.9, 'choc', ['honey', 'red', 'navy', 'leaf']), 0, 0.06],
    [2, 0.5, PIECE.toyBox('brown', 'honey'), 0, 0.06],
    [2, a - 1.9, PIECE.crate('tan', SMALL.frame('pink')), 0, 0.06],
    [0, (-b + 2.4) / 2 - 0.2, PIECE.sideTable('choc', SMALL.lamp('honey')), 0, 0.06],
    [0, (b + 0.3) / 2, PIECE.trunk('teal', 'honey'), 0, 0.06],
  ],
  studio: (a, b) => [
    [2, -a + 0.7, PIECE.easel('white'), 0, 0.06],
    [2, -a + 1.9, PIECE.paintTable('tan'), 0, 0.06],
    [2, 0.6, PIECE.window(1.2, 'orange'), 0, 0.01],
    [2, a - 0.6, PIECE.canvases(), 0, 0.06],
    [2, a - 0.6, PIECE.picture(0.55, 0.45, 'red', 'white', 'stripes'), 1.15, 0.01],
    [0, -C - b, PIECE.plant('white'), 0, C],
    [0, -b + 0.8, PIECE.picture(0.6, 0.6, 'blue', 'yellow', 'flower'), 1.0, 0.01],
    [0, 0.1, PIECE.shelf(1.1, [SMALL.jar('red'), SMALL.jar('blue'), SMALL.jar('yellow'), SMALL.vase('green')]), 0.95, 0.01],
    [0, 0.1, PIECE.stool('brown', 'orange'), 0, 0.45],
    [0, b - 0.8, PIECE.picture(0.45, 0.55, 'teal', 'cream', 'dots'), 1.0, 0.01],
    [1, 0, PIECE.paintTable('mint'), 0, 0.06],
    [3, 0, PIECE.crate('orange', [...at(SMALL.jar('blue'), [-0.15, 0, 0]), ...at(SMALL.jar('red'), [0.15, 0, 0])]), 0, 0.06],
    [null, [a + C, b + C], PIECE.rug(0.62, 'orange', 'cream')],
    [2, a + C, PIECE.plant('terracotta'), 0, C],
    [0, b + C, PIECE.canvases(), 0, C - 0.2],
    [0, (-b - 0.4) / 2, PIECE.easel('teal'), 0, 0.06],
    [0, (b + 0.1) / 2, PIECE.plant('orange'), 0, 0.5],
    [2, a - 1.75, PIECE.crate('teal', [...at(SMALL.jar('yellow'), [-0.15, 0, 0]), ...at(SMALL.jar('green'), [0.15, 0, 0])]), 0, 0.06],
  ],
  greenhouse: (a, b) => [
    [2, -a + 1.2, PIECE.planter(2.2), 0, 0.21],
    [2, -a + 1.2, PIECE.window(1.2, 'green', 'leaves'), 0, 0.01],
    [2, 0.9, PIECE.plantShelf(1.1), 0, 0.06],
    [2, a - 0.6, PIECE.plant('terracotta', ['leaf', 'green'], 1.3), 0, 0.5],
    [0, -C - b, PIECE.plant('cream', ['green', 'leaf'], 1.2), 0, C],
    [0, -b + 1.0, PIECE.plantShelf(1.1), 0, 0.06],
    [0, 0.4, PIECE.window(1.0, 'green', 'leaves'), 0, 0.01],
    [0, 0.4, PIECE.planter(1.2), 0, 0.21],
    [0, b - 0.7, PIECE.cactus(), 0, 0.35],
    [1, -b + 0.8, PIECE.wateringCan('blue'), 0, 0.35],
    [1, 0.4, PIECE.cactus(), 0, 0.35],
    [3, 0, PIECE.crate('tan', SMALL.pot('terracotta')), 0, 0.06],
    [null, [a + C, b + C], PIECE.mat(1.0, 1.0, 'green', 'mint')],
    [2, a + C, PIECE.wateringCan('green'), 0, C],
    [0, b + C, PIECE.plant('terracotta', ['leaf', 'green'], 1.1), 0, C],
    [0, (-b + 1.1) / 2, PIECE.plant('terracotta', ['green', 'leaf'], 1.0), 0, 0.5],
    [0, (b + 0.6) / 2, PIECE.planter(1.0), 0, 0.21],
    [2, (-a + 2.6) / 2, PIECE.cactus(), 0, 0.35],
    [2, a - 1.7, PIECE.plant('white', ['leaf', 'green'], 0.9), 0, 0.5],
  ],
  beach: (a, b) => [
    [2, -a + 0.9, PIECE.surfboards(), 0, 0.06],
    [2, 0.4, PIECE.window(1.2, 'teal', 'sea'), 0, 0.01],
    [2, a - 0.9, PIECE.deckChair('red'), 0, 0.06],
    [2, a - 0.9, PIECE.lifeRing(), 1.05, 0.01],
    [0, -C - b, PIECE.umbrella('red', 'white'), 0, C],
    [0, -b + 1.2, PIECE.palm(), 0, 0.7],
    [0, 0.3, PIECE.picture(0.7, 0.45, 'teal', 'sky', 'boat'), 1.05, 0.01],
    [0, 0.3, PIECE.sandcastle(), 0, 0.5],
    [0, b - 0.8, PIECE.deckChair('yellow'), 0, 0.06],
    [1, 0, PIECE.bunting(1.4, ['teal', 'yellow', 'red']), 1.3, 0.01],
    [1, -b + 1.0, PIECE.crate('sky', SMALL.ball('red')), 0, 0.06],
    [3, 0, PIECE.crate('honey', [...at(SMALL.bottle('teal'), [-0.15, 0, 0]), ...at(SMALL.ball('red'), [0.15, 0, 0])]), 0, 0.06],
    [null, [a + C, b + C], PIECE.mat(1.1, 0.7, 'red', 'white')],
    [2, a + C, PIECE.umbrella('teal', 'yellow'), 0, C],
    [0, b + C, PIECE.sandcastle(), 0, C],
    [0, (-b + 1.7) / 2, PIECE.surfboards(), 0, 0.06],
    [0, (b + 0.6) / 2 - 0.1, PIECE.umbrella('yellow', 'white'), 0, 0.6],
    [2, (-a + 1.2) / 2, PIECE.palm(), 0, 0.7],
    [2, a - 1.7, PIECE.crate('sky', SMALL.bottle('teal')), 0, 0.06],
  ],
  treehouse: (a, b) => [
    [2, -a + 0.6, PIECE.ladder(), 0, 0.06],
    [2, -a + 2.0, PIECE.branch(), 0.85, 0.01],
    [2, 0.6, PIECE.porthole(0.32, 'brown'), 1.0, 0.01],
    [2, a - 0.9, PIECE.bunting(1.6, ['red', 'yellow', 'green', 'blue']), 1.32, 0.01],
    [2, a - 0.9, PIECE.beanbag('green'), 0, 0.06],
    [0, -C - b, PIECE.treeTrunk(), 0, C],
    [2, a - 2.4, PIECE.telescope('navy'), 0, 0.06],
    [0, -b + 1.0, PIECE.lantern('red'), 1.05, 0.01],
    [0, 0.1, PIECE.picture(0.7, 0.5, 'brown', 'cream', 'map'), 1.0, 0.01],
    [0, 0.1, PIECE.crate('tan', SMALL.books(['red', 'blue', 'yellow'])), 0, 0.06],
    [0, b - 0.8, PIECE.toyBox('brown', 'leaf', SMALL.ball('orange')), 0, 0.06],
    [1, 0, PIECE.branch(), 0.85, 0.01],
    [3, 0, PIECE.crate('brown', SMALL.jar('yellow')), 0, 0.06],
    [null, [a + C, b + C], PIECE.rug(0.62, 'leaf', 'honey')],
    [2, a + C, PIECE.plant('terracotta'), 0, C],
    [0, b + C, PIECE.beanbag('orange'), 0, C - 0.42],
    [2, -a + 2.0, PIECE.crate('tan', SMALL.jar('yellow')), 0, 0.06],
    [0, (-b - 0.2) / 2, PIECE.bookcase(0.8, 'brown', ['red', 'leaf', 'honey', 'blue']), 0, 0.06],
    [0, (b + 0.4) / 2, PIECE.beanbag('teal'), 0, 0.06],
    [2, 0.6, PIECE.toyBox('leaf', 'honey'), 0, 0.06],
  ],
};

// The room's decoration for a play floor W by D cells: pieces as above. The first piece of every
// room is its signature furniture (ROOMS[room].furniture: the bed, the counter, the tub...), marked
// `furniture: true`; it stands in the margin against a back wall, as no level keeps floor cells for it.
export function decor(roomKey, W, D) {
  const lay = LAYOUT[roomKey] || LAYOUT.bedroom;
  const hx = W / 2 + MARGIN, hz = D / 2 + MARGIN;
  return lay(W / 2, D / 2).map(([side, along, parts, y = 0, out = 0], i) => {
    const mark = i === 0 ? { furniture: true } : {};
    if (side === null) return { parts, at: [along[0], 0, along[1]], turn: 0, side: null, ...mark };
    const at = side === 0 ? [-hx + out, y, along] : side === 1 ? [hx - out, y, along] : side === 2 ? [along, y, -hz + out] : [along, y, hz - out];
    return { parts, at, turn: [Q, -Q, 0, Math.PI][side], side, ...mark };
  });
}
