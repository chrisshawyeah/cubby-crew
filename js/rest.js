// Where each thing rests: on the floor, or on the real top of the models under it, so nothing floats
// above what holds it and nothing sinks into it. Plain numbers, no three.js, so the tests run it in Node.
//
// Each kind's model (js/models.js) is measured once per quarter turn as two small height maps over
// its cell (N by N columns, x across and z toward the front, from -0.5 to 0.5): the highest point of
// the model in each column (its top) and the lowest (its bottom), or none where the model does not
// reach. They are read from the very triangles js/toon.js draws (its rounded boxes, low balls,
// pucks, rings, cones, domes and capsules, with the same corners), stretched, turned and placed as
// it builds them, so a thing rests on the faces the player sees, not on a rounder shape inside or
// outside them. A column's top is the highest of its points and its bottom the lowest, so a thing
// resting by these maps never sinks into another.
//
// A thing in the room covers x..x+2 and z..z+2 in half-cells (js/logic.js deal); one resting over
// another at a half-cell's offset meets it N/2 columns over. Things come bottom first, so what is
// under a thing (level.under) is always worked out before it.
import { KINDS } from './models.js';

export const N = 64;            // columns a cell each way (even: a half-cell is N/2 of them)
const STEP = 0.4 / N;           // how far apart the points spread over a triangle are, across

// ---- the triangles of a part, as js/toon.js draws it -----------------------------------------

// A grid of corners (rows of `cols` points, each [x, y, z]) cut into triangles as three.js cuts it:
// each square split along the diagonal from its top-left to bottom-right corner (`main`) or the other.
function grid(rows, main, tri) {
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) {
    const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1];
    if (main) { tri(a, b, d); tri(a, c, d); } else { tri(a, c, b); tri(c, d, b); }
  }
}
const range = n => Array.from({ length: n + 1 }, (_, i) => i);
// A profile ([radius, y] from the bottom up) turned round the up axis in `seg` steps (LatheGeometry).
const lathe = (pts, seg, tri) => grid(pts.map(([r, y]) => range(seg).map(i => { const t = i / seg * 2 * Math.PI; return [r * Math.sin(t), y, r * Math.cos(t)]; })), false, tri);

// js/toon.js's rbox(): a box of n by n squares a face, its outer squares pulled onto the rounding.
function rbox(w, h, d, r, n, tri) {
  n = Math.max(4, Math.ceil(n / 2) * 2);
  const half = [w / 2, h / 2, d / 2];
  r = Math.max(0.004, Math.min(r, ...half.map(x => x * 0.9)));
  const inner = half.map(x => x - r), m = n / 2, flat = Math.max(1, m - 2);
  const at = (k, ax) => { const a = Math.abs(k), s = Math.sign(k); return a === m ? s * half[ax] : a > flat ? s * (half[ax] - 0.62 * r) : s * inner[ax] * (a / flat); };
  const pull = p => {
    const c = p.map((v, a) => Math.max(-inner[a], Math.min(inner[a], v)));
    const nx = p[0] - c[0], ny = p[1] - c[1], nz = p[2] - c[2], len = Math.hypot(nx, ny, nz) || 1;
    return [c[0] + nx / len * r, c[1] + ny / len * r, c[2] + nz / len * r];
  };
  box(n, (u, v, w, ku, kv, kw) => { const p = [0, 0, 0]; p[u] = at(ku, u); p[v] = at(kv, v); p[w] = at(kw, w); return pull(p); }, tri);
}
// three.js's BoxGeometry faces, n squares a side: `put(u, v, w, ku, kv, kw)` gives the corner with
// steps ku, kv along the face's two axes and kw (+-n/2) across, in steps of -n/2..n/2.
function box(n, put, tri) {
  const m = n / 2;
  for (const [u, v, w, du, dv, side] of [[2, 1, 0, -1, -1, 1], [2, 1, 0, 1, -1, -1], [0, 2, 1, 1, 1, 1], [0, 2, 1, 1, -1, -1], [0, 1, 2, 1, -1, 1], [0, 1, 2, -1, -1, -1]]) {
    grid(range(n).map(iy => range(n).map(ix => put(u, v, w, (ix - m) * du, (iy - m) * dv, m * side))), false, tri);
  }
}

// Every triangle of one shape, as js/toon.js's shape() makes it (the same corner counts), centred the
// same way (a dome stands on y = 0, the rest on their middles).
function triangles([kind, a, b, c, d], tri) {
  switch (kind) {
    case 'box': {
      if (d === 0) return box(2, (u, v, w, ku, kv, kw) => { const p = [0, 0, 0], s = [a / 2, b / 2, c / 2]; p[u] = ku * s[u]; p[v] = kv * s[v]; p[w] = kw * s[w]; return p; }, tri);
      const r = d ?? 0.06;
      return rbox(a, b, c, r, r >= 0.12 && Math.max(a, b, c) > 0.5 ? 6 : 4, tri);
    }
    case 'ball': {
      const ws = a < 0.08 ? 6 : a < 0.2 ? 9 : 12, hs = a < 0.08 ? 5 : a < 0.2 ? 7 : 9;
      return grid(range(hs).map(iy => range(ws).map(ix => { const u = ix / ws * 2 * Math.PI, v = iy / hs * Math.PI; return [-a * Math.cos(u) * Math.sin(v), a * Math.cos(v), a * Math.sin(u) * Math.sin(v)]; })), true, tri);
    }
    case 'puck': {
      const h = c, r = Math.min(d ?? 0.04, h / 2 * 0.9, a * 0.9, b * 0.9), pts = [[0, -h / 2]];
      const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 2; i++) { const t = a0 + (a1 - a0) * i / 2; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } };
      arc(b - r, -h / 2 + r, -Math.PI / 2, 0); arc(a - r, h / 2 - r, 0, Math.PI / 2); pts.push([0, h / 2]);
      return lathe(pts, Math.max(a, b) < 0.12 ? 8 : Math.max(a, b) < 0.6 ? 14 : 48, tri);
    }
    case 'ring': {
      const radial = b < 0.05 ? 4 : 7, tubular = a < 0.15 ? 10 : 18;
      return grid(range(radial).map(j => range(tubular).map(i => { const u = i / tubular * 2 * Math.PI, v = j / radial * 2 * Math.PI, R = a + b * Math.cos(v); return [R * Math.cos(u), R * Math.sin(u), b * Math.sin(v)]; })), true, tri);
    }
    case 'cone': return lathe([[0, -b / 2], [a * 0.96, -b / 2], [a, -b / 2 + 0.02], [a * 0.12, b / 2 - 0.02], [0, b / 2]], a < 0.12 ? 8 : 12, tri);
    case 'dome': return lathe([[0, 0], [a, 0], ...[1, 2, 3, 4, 5].map(i => [Math.cos(i / 5 * Math.PI / 2) * a, Math.sin(i / 5 * Math.PI / 2) * b])], a < 0.2 ? 10 : 14, tri);
    case 'caps': {
      // CapsuleGeometry(a, b, caps, around): a ring of corners for each step of the bottom cap, the
      // straight middle and the top cap.
      const caps = a < 0.08 ? 2 : 3, around = a < 0.08 ? 6 : 10, rows = [];
      for (let g = 0; g <= 2 * caps + 1; g++) {
        let y, r;
        if (g <= caps) { const s = g / caps * Math.PI / 2; y = -b / 2 - a * Math.cos(s); r = a * Math.sin(s); }
        else if (g === caps + 1) { y = b / 2; r = a; }
        else { const s = (g - caps - 1) / caps * Math.PI / 2; y = b / 2 + a * Math.sin(s); r = a * Math.cos(s); }
        rows.push(range(around).map(t => { const q = t / around * 2 * Math.PI; return [-r * Math.cos(q), y, r * Math.sin(q)]; }));
      }
      return grid(rows, false, tri);
    }
    default: throw new Error(`no shape ${kind}`);
  }
}

// ---- a kind's two height maps ------------------------------------------------------------------

const cache = new Map();

// A kind's height maps at a quarter turn (0 to 3, turned as js/render.js turns things): { top, bot },
// each N * N numbers, column (i across x, k along z) at [k * N + i]; -Infinity (top) and Infinity
// (bottom) where the model does not reach. `n` columns a cell each way (N unless a test asks finer).
export function heights(kind, turn = 0, n = N) {
  const key = `${kind}/${n}`;
  if (!cache.has(key)) cache.set(key, measure(KINDS[kind].parts(), n));
  return cache.get(key)[((turn % 4) + 4) % 4];
}

// The four quarter turns' height maps of a list of parts (js/models.js), n columns a cell each way:
// points spread over every triangle (about STEP apart across), each in the column it falls in.
export function measure(parts, n = N) {
  const maps = [0, 1, 2, 3].map(() => ({ top: new Float64Array(n * n).fill(-Infinity), bot: new Float64Array(n * n).fill(Infinity), n }));
  // A point on the line between two columns (a face at x = 0 or at a quarter, say) goes in both, so
  // either neighbour holds it, whichever way float rounding would tip it when the model is turned.
  const lo = v => Math.max(0, Math.min(n - 1, Math.floor((v + 0.5) * n - 1e-7)));
  const hi = v => Math.max(0, Math.min(n - 1, Math.floor((v + 0.5) * n + 1e-7)));
  const put = (x, y, z) => {
    // The quarter turns about the up axis: (x, z) to (z, -x), (-x, -z), (-z, x).
    for (let q = 0; q < 4; q++) {
      const X = q === 0 ? x : q === 1 ? z : q === 2 ? -x : -z, Z = q === 0 ? z : q === 1 ? -x : q === 2 ? -z : x;
      const m = maps[q], i0 = lo(X), i1 = hi(X), k1 = hi(Z);
      for (let k = lo(Z); k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const c = k * n + i;
        if (y > m.top[c]) m.top[c] = y;
        if (y < m.bot[c]) m.bot[c] = y;
      }
    }
  };
  const step = 0.4 / n;
  for (const { s, p, r = [0, 0, 0], k = [1, 1, 1] } of parts) {
    const cz = Math.cos(r[2]), sz = Math.sin(r[2]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cx = Math.cos(r[0]), sx = Math.sin(r[0]);
    // A corner stretched, then turned about z, then y, then x (three.js's XYZ order), then placed.
    const place = ([x, y, z]) => {
      x *= k[0]; y *= k[1]; z *= k[2];
      let t = x * cz - y * sz; y = x * sz + y * cz; x = t;
      t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
      t = y * cx - z * sx; z = y * sx + z * cx; y = t;
      return [x + p[0], y + p[1], z + p[2]];
    };
    triangles(s, (A, B, C) => {
      const [ax, ay, az] = place(A), [bx, by, bz] = place(B), [qx, qy, qz] = place(C);
      const size = Math.max(Math.hypot(ax - bx, az - bz), Math.hypot(ax - qx, az - qz), Math.hypot(bx - qx, bz - qz));
      const m = Math.max(1, Math.ceil(size / step));
      for (let u = 0; u <= m; u++) for (let v = 0; u + v <= m; v++) {
        const wa = 1 - (u + v) / m, wb = u / m, wc = v / m;
        put(ax * wa + bx * wb + qx * wc, ay * wa + by * wb + qy * wc, az * wa + bz * wb + qz * wc);
      }
    });
  }
  return maps;
}

// ---- resting -------------------------------------------------------------------------------------

const plans = new WeakMap();

// Whether two things' models, standing where they were dealt, meet in some column, so one can rest
// on the other. Squares that overlap can still miss each other (a round ball beside a bottle's thin
// neck); then neither holds the other, and the rules (deal() in js/logic.js) do not have one on the
// other either, so what is drawn and what may be picked agree.
export function meets(a, b) {
  const half = N / 2, A = heights(a.kind, a.turn), B = heights(b.kind, b.turn);
  const sx = (a.x - b.x) * half, sz = (a.z - b.z) * half;
  for (let k = Math.max(0, -sz); k < Math.min(N, N - sz); k++) for (let i = Math.max(0, -sx); i < Math.min(N, N - sx); i++) {
    if (A.bot[k * N + i] < Infinity && B.top[(k + sz) * N + i + sx] > -Infinity) return true;
  }
  return false;
}

// For each thing, what may hold it: [j, lift, j, lift, ...] for each thing j under it (level.under)
// whose model meets it in some column, `lift` how high above j's foot this thing's foot is when it
// rests on j (the most, over the columns both models fill, of j's top less this thing's bottom).
// Worked out once a level and kept.
export function plan(level) {
  if (plans.has(level)) return plans.get(level);
  const half = N / 2;
  const out = level.things.map(t => {
    const me = heights(t.kind, t.turn), list = [];
    for (const j of level.under[t.id]) {
      const o = level.things[j], them = heights(o.kind, o.turn);
      // Column (i, k) of this thing is column (i + sx, k + sz) of the one under it.
      const sx = (t.x - o.x) * half, sz = (t.z - o.z) * half;
      let lift = -Infinity;
      for (let k = Math.max(0, -sz); k < Math.min(N, N - sz); k++) for (let i = Math.max(0, -sx); i < Math.min(N, N - sx); i++) {
        const d = them.top[(k + sz) * N + i + sx] - me.bot[k * N + i];
        if (d > lift) lift = d;
      }
      if (lift > -Infinity) list.push(j, lift);
    }
    return list;
  });
  plans.set(level, out);
  return out;
}

// How high each thing's foot (its model's y = 0) stands: on the floor (0) or on the highest of the
// things still in the room under it, where its bottom meets their tops. `present` says which are in
// the room: an array (truthy for each one in) or a function of the id. Into `out` (made if not
// given), NaN for a thing not in the room.
export function rest(level, present, out = new Array(level.things.length)) {
  const p = plan(level), call = typeof present === 'function';
  for (let id = 0; id < level.things.length; id++) {
    if (!(call ? present(id) : present[id])) { out[id] = NaN; continue; }
    let y = 0;
    const list = p[id];
    for (let n = 0; n < list.length; n += 2) {
      const j = list[n];
      if (call ? present(j) : present[j]) { const at = out[j] + list[n + 1]; if (at > y) y = at; }
    }
    out[id] = y;
  }
  return out;
}

// The lowest point of a kind's model, at its foot's height: 0 for one that stands on the floor.
export function lowest(kind) {
  const { bot } = heights(kind, 0);
  let low = Infinity;
  for (const b of bot) if (b < low) low = b;
  return low;
}

