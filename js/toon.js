// The cartoon look, in code: chunky rounded shapes, soft toon shading in three tones and a warm brown
// outline. js/models.js describes every thing and piece of furniture as a list of plain parts
// ({ s: shape, c: colour, p: position, r: turn, k: stretch }); this turns a list into one geometry
// with a colour at each corner, so a whole thing draws at once. Nothing here needs a page, so the
// tests build every model in Node.
import * as THREE from 'three';
import { COLORS } from './models.js';

export const INK = '#4a2c1d';    // the outline's warm dark brown (never black)
export const OUTLINE = 0.028;    // its width, in world units (a floor cell is 1): about 1.5 points on a phone

// A box of w by h by d with every edge rounded to radius r. It starts as a box of n by n squares a
// face, and its outer squares are pulled onto the rounding, so the normals run smoothly round each
// edge; the outline (the surface pushed out along them) then closes at the corners without gaps.
export function rbox(w, h, d, r = 0.08, n = 6) {
  // A flat middle and a rounding each side need at least four squares a face, and an even number so
  // both sides of a face round alike.
  n = Math.max(4, Math.ceil(n / 2) * 2);
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const half = [w / 2, h / 2, d / 2];
  r = Math.max(0.004, Math.min(r, ...half.map(x => x * 0.9)));
  const inner = half.map(x => x - r);
  // A face's squares: the middle ones evenly over the flat part out to where the rounding starts, the
  // outer one or two on the rounding, so the curve is sampled at about 0, 21, 45, 69 and 90 degrees
  // (0, 45 and 90 with four squares a face) and a flat face keeps its normals flat to its edge.
  const m = n / 2, flat = Math.max(1, m - 2);
  const at = (u, ax) => {
    const k = Math.round(u * n), a = Math.abs(k), s = Math.sign(k);
    if (a === m) return s * half[ax];
    if (a > flat) return s * (half[ax] - 0.62 * r);
    return s * inner[ax] * (a / flat);
  };
  const pos = g.attributes.position, nor = g.attributes.normal;
  const p = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = at(pos.getX(i), 0); p[1] = at(pos.getY(i), 1); p[2] = at(pos.getZ(i), 2);
    for (let a = 0; a < 3; a++) c[a] = Math.max(-inner[a], Math.min(inner[a], p[a]));
    const nx = p[0] - c[0], ny = p[1] - c[1], nz = p[2] - c[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / len, ny / len, nz / len);
    pos.setXYZ(i, c[0] + nx / len * r, c[1] + ny / len * r, c[2] + nz / len * r);
  }
  return g;
}

// A rounded puck: a cylinder of radius rb at the bottom and rt at the top, h tall, its two rims
// rounded to radius r, standing on its middle (y from -h/2 to h/2).
export function puck(rt, rb, h, r = 0.04, seg = 18) {
  r = Math.min(r, h / 2 * 0.9, rt * 0.9, rb * 0.9);
  const pts = [new THREE.Vector2(0, -h / 2)];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 2; i++) { const a = a0 + (a1 - a0) * i / 2; pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); } };
  arc(rb - r, -h / 2 + r, -Math.PI / 2, 0);
  arc(rt - r, h / 2 - r, 0, Math.PI / 2);
  pts.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(pts, seg);
}

// A lathe gives its top point the normal of the last slope, turned round with each copy of the
// point, so the copies face apart and the outline (pushed out along them) opens at the tip. A dome's
// top and a cone's rounded tip face straight up.
function lathe(pts, seg) {
  const g = new THREE.LatheGeometry(pts, seg), N = g.attributes.normal;
  for (let i = pts.length - 1; i < N.count; i += pts.length) N.setXYZ(i, 0, 1, 0);
  return g;
}

// A dome: half of a ball of radius r squashed to h tall, its flat side down at y = 0.
export function dome(r, h, seg = 16) {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0)];
  for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * h)); }
  return lathe(pts, seg);
}

// A cone of radius r at the bottom, h tall, standing on its middle, its tip a little rounded.
export function cone(r, h, seg = 16) {
  const pts = [new THREE.Vector2(0, -h / 2), new THREE.Vector2(r * 0.96, -h / 2), new THREE.Vector2(r, -h / 2 + 0.02), new THREE.Vector2(r * 0.12, h / 2 - 0.02), new THREE.Vector2(0, h / 2)];
  return lathe(pts, seg);
}

// One part's geometry, centred (a dome stands on y = 0). Small parts get fewer corners: they are
// a few pixels across on a phone, and the room has many of them. A box with no rounding (0) is a
// plain box, for floor tiles.
function shape([kind, a, b, c, d]) {
  switch (kind) {
    case 'box': { if (d === 0) return new THREE.BoxGeometry(a, b, c); const r = d ?? 0.06; return rbox(a, b, c, r, r >= 0.12 && Math.max(a, b, c) > 0.5 ? 6 : 4); }
    case 'ball': return new THREE.SphereGeometry(a, a < 0.08 ? 6 : a < 0.2 ? 9 : 12, a < 0.08 ? 5 : a < 0.2 ? 7 : 9);
    case 'puck': return puck(a, b, c, d ?? 0.04, Math.max(a, b) < 0.12 ? 8 : Math.max(a, b) < 0.6 ? 14 : 48);
    case 'ring': return new THREE.TorusGeometry(a, b, b < 0.05 ? 4 : 7, a < 0.15 ? 10 : 18);
    case 'cone': return cone(a, b, a < 0.12 ? 8 : 12);
    case 'dome': return dome(a, b, a < 0.2 ? 10 : 14);
    case 'caps': return new THREE.CapsuleGeometry(a, b, a < 0.08 ? 2 : 3, a < 0.08 ? 6 : 10);
    default: throw new Error(`no shape ${kind}`);
  }
}

const tmpM = new THREE.Matrix4(), tmpN = new THREE.Matrix3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpC = new THREE.Color();

// Merge parts into one geometry with a colour at each corner. `turn` turns the whole model about the
// up axis (quarter turns for things lying in the room).
export function build(parts, turn = 0) {
  const pos = [], nor = [], col = [], idx = [];
  const whole = new THREE.Matrix4().makeRotationY(turn);
  for (const part of parts) {
    const g = shape(part.s);
    tmpE.set(...(part.r || [0, 0, 0]));
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(tmpP.set(...part.p), tmpQ, tmpS.set(...(part.k || [1, 1, 1]))).premultiply(whole);
    tmpN.getNormalMatrix(tmpM);
    tmpC.set(COLORS[part.c] || part.c);
    const P = g.attributes.position, N = g.attributes.normal, base = pos.length / 3;
    for (let i = 0; i < P.count; i++) {
      tmpV.fromBufferAttribute(P, i).applyMatrix4(tmpM); pos.push(tmpV.x, tmpV.y, tmpV.z);
      tmpV.fromBufferAttribute(N, i).applyMatrix3(tmpN).normalize(); nor.push(tmpV.x, tmpV.y, tmpV.z);
      col.push(tmpC.r, tmpC.g, tmpC.b);
    }
    // A stretch that turns the shape inside out (one negative axis) would turn its faces away.
    const flip = tmpM.determinant() < 0;
    if (g.index) for (let i = 0; i < g.index.count; i += 3) {
      const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
      idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
    } else for (let i = 0; i < P.count; i += 3) idx.push(base + i, base + (flip ? i + 2 : i + 1), base + (flip ? i + 1 : i + 2));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// Geometries made by build() joined into one, each first moved by its own matrix (or left where it
// is for none), so many pieces draw at once: [[geometry, matrix or null], ...]. The pieces are disposed.
export function merge(list) {
  const pos = [], nor = [], col = [], idx = [];
  for (const [g, m] of list) {
    if (m) g.applyMatrix4(m);
    const base = pos.length / 3;
    for (const [to, a] of [[pos, g.attributes.position.array], [nor, g.attributes.normal.array], [col, g.attributes.color.array]]) for (let i = 0; i < a.length; i++) to.push(a[i]);
    for (const i of g.index.array) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// Soft toon shading: the sun's light falls in three steps (shadow, mid, lit) rather than a smooth
// slope; the sky's light fills the shadows so they stay warm and never go dark.
export function toonMaterial(opts = {}) {
  const steps = new Uint8Array([120, 190, 255]);
  const ramp = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...opts });
}

// The outline: the model drawn again a little larger, inside out, in the dark brown, so only a rim
// shows round it. Each corner is pushed out along its normal by `width` world units.
export function outlineMaterial(width = OUTLINE, color = INK) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normal * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => `outline-${width}`;
  return m;
}

// The warm light of the cartoon rooms: a sky that fills from above, a low warm bounce from the
// floor, and a sun from the upper left of the view (it turns with the camera, so the room is lit
// the same way at every turn).
export function lights(scene) {
  scene.add(new THREE.HemisphereLight('#fff6e6', '#f2b98f', 1.35));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.6);
  sun.position.set(-4, 10, 6);
  scene.add(sun);
  return sun;
}

// A soft round shadow (a radial fade from a warm brown), drawn as numbers so it needs no page.
export function blobTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
    const a = Math.max(0, 1 - d) ** 1.4;
    const i = (y * size + x) * 4;
    data[i] = 92; data[i + 1] = 52; data[i + 2] = 32; data[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
