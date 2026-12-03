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
// furniture in the cells the level keeps clear (`keep`).
export const ROOMS = {
  bedroom: { floor: ['#f6d2a2', '#ecc28e'], wall: '#fff0d9', trim: '#ff9e8a', furniture: 'bed' },
  playroom: { floor: ['#bfe6ff', '#a9dafb'], wall: '#fff3c4', trim: '#ffb347', furniture: 'chest' },
  kitchen: { floor: ['#fffaf0', '#ffd6c2'], wall: '#dff7ec', trim: '#5cc9a7', furniture: 'counter' },
  bathroom: { floor: ['#dff2ff', '#bfe3fb'], wall: '#f3fbff', trim: '#62b8f2', furniture: 'tub' },
  study: { floor: ['#e8c193', '#dbb27f'], wall: '#efe6ff', trim: '#a982f0', furniture: 'desk' },
  garage: { floor: ['#d9dde8', '#c9ceda'], wall: '#f0f2f7', trim: '#7f89a6', furniture: 'bench' },
  laundry: { floor: ['#e4d8ff', '#d6c7fb'], wall: '#f3faff', trim: '#ff8fb2', furniture: 'washer' },
  attic: { floor: ['#f0d3a8', '#e6c595'], wall: '#f9e4c6', trim: '#c27d45', furniture: 'trunk' },
  studio: { floor: ['#fdf0dc', '#f4e0c2'], wall: '#fffaf0', trim: '#ff9324', furniture: 'easel' },
  greenhouse: { floor: ['#d2f0c8', '#bfe6b3'], wall: '#eefcef', trim: '#3fb85f', furniture: 'planter' },
  beach: { floor: ['#ffe7ae', '#f8d995'], wall: '#e2f6ff', trim: '#22c3b4', furniture: 'surf' },
  treehouse: { floor: ['#ecc690', '#e0b87e'], wall: '#f6e2c2', trim: '#3f9f55', furniture: 'ladder' },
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
// camera, or null for a piece that always shows. Pieces stay in the margin or on the walls, never
// over the play floor. (Filled in by the decoration work; empty until then.)
export function decor(roomKey, W, D) {
  return [];
}
