// The 3D room: a floating diorama seen from a corner, its floor heaped with things made of little
// bevelled cubes (the same cubes as Crumble Crew's). The two walls nearest the camera are left out,
// so the room stays open to the player however it is turned. A thing with something resting on it
// is shaded; the lamp makes one glow; picked things vanish (js/fx.js flies their picture to the
// shelf or the basket) and what rested on a thing taken with the tongs drops down.
import * as THREE from 'three';
import { COLORS, ROOMS, thingVoxels, heightOf, furniture } from './models.js';
import { PITCH, WALL_H, LIFT, V, frame, reach } from './view.js';

const SHADE = 0.52;              // how dark a covered thing is
const GRAVITY = 30;
const TAP_SLOP = 30;             // pixels: a tap that misses every thing takes the nearest free one this close
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const tmpM = new THREE.Matrix4(), tmpC = new THREE.Color(), white = new THREE.Color('#ffffff');
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const COVERED = new THREE.Color('#6f78a3');

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#f3c9a6', 1.7));
    const sun = new THREE.DirectionalLight('#ffffff', 2.0);
    sun.position.set(5, 12, 7);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight('#bcd8ff', 0.7);
    rim.position.set(-8, 5, -6);
    this.scene.add(rim);
    const faces = makeFaceTextures();
    this.faces = faces;
    this.cubeGeo = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.MeshStandardMaterial({ map: faces.color, normalMap: faces.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5, metalness: 0.02 });
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
    this.yaw = Math.PI / 4;
    this.raycaster = new THREE.Raycaster();
    this.glowId = -1; this.glowUntil = 0;
    this.shakes = new Map();
    this.time = 0;
    this.resize();
  }

  // Build the room and its things for a level (dealt, with its line in js/levels.js for the room and
  // its furniture), with the board as it stands.
  setLevel(level, spec, st) {
    const roomName = spec.room;
    for (const m of [...this.world.children]) { this.world.remove(m); m.geometry !== this.cubeGeo && m.geometry?.dispose(); m.dispose?.(); }
    // The lamp's glow and any shake belong to the room that was; ids start again in this one.
    this.glowId = -1; this.glowUntil = 0;
    this.shakes.clear();
    this.level = level;
    const [W, D] = level.grid;
    this.W = W; this.D = D;
    const room = ROOMS[roomName] || ROOMS.bedroom;
    this.room = room;
    // Floor: half-cell tiles in two shades, a slab under them.
    const floor = [];
    for (let x = 0; x < W * 2; x++) for (let z = 0; z < D * 2; z++) floor.push([x * 0.5 - W / 2 + 0.25, -0.125, z * 0.5 - D / 2 + 0.25, 0.5, 0.25, 0.5, room.floor[(x + z) % 2]]);
    this.world.add(this.blocks(floor));
    const slab = this.blocks([[0, -0.45, 0, W + 0.3, 0.4, D + 0.3, room.trim]]);
    this.world.add(slab);
    // Four walls; render() shows the two away from the camera.
    this.walls = [];
    const wall = (side) => {
      const list = [];
      const along = side < 2 ? D : W;
      for (let a = 0; a < along * 2; a++) for (let h = 0; h < WALL_H * 2; h++) {
        const t = a * 0.5 - along / 2 + 0.25, y = h * 0.5 + 0.25;
        const mid = Math.abs(t) < along * 0.22 && h >= 1;
        const color = h === 0 ? room.trim : mid ? '#bfe6ff' : room.wall;
        const thick = 0.25;
        if (side === 0) list.push([-W / 2 - thick / 2, y, t, thick, 0.5, 0.5, color]);
        if (side === 1) list.push([W / 2 + thick / 2, y, t, thick, 0.5, 0.5, color]);
        if (side === 2) list.push([t, y, -D / 2 - thick / 2, 0.5, 0.5, thick, color]);
        if (side === 3) list.push([t, y, D / 2 + thick / 2, 0.5, 0.5, thick, color]);
      }
      const m = this.blocks(list);
      this.world.add(m);
      return m;
    };
    for (let s = 0; s < 4; s++) this.walls.push(wall(s));
    // Furniture in the kept cells.
    const keep = spec.keep || [];
    if (keep.length) {
      const [kx, kz] = keep[0];
      const FV = 1 / 6; // furniture is drawn 6 voxels to a cell (js/models.js)
      const vox = furniture(room.furniture, room).map(([x, y, z, c]) => [kx - W / 2 + (x + 0.5) * FV, (y + 0.5) * FV, kz - D / 2 + (z + 0.5) * FV, FV, FV, FV, c]);
      if (vox.length) this.world.add(this.blocks(vox));
    }
    // The things: one instanced mesh, a run of voxels for each.
    const runs = [];
    let count = 0;
    for (const t of level.things) {
      const vox = thingVoxels(t.kind, t.look, t.turn);
      runs.push({ start: count, vox, h: heightOf(t.kind) * V });
      count += vox.length;
    }
    this.things = new THREE.InstancedMesh(this.cubeGeo, this.mat, Math.max(1, count));
    this.things.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.owner = new Int32Array(count);
    this.base = [];
    runs.forEach((r, id) => {
      r.vox.forEach((v, k) => { this.owner[r.start + k] = id; this.base[r.start + k] = new THREE.Color(COLORS[v[3]] || v[3]); });
    });
    this.runs = runs;
    this.world.add(this.things);
    this.y = level.things.map(() => null);
    this.vy = level.things.map(() => 0);
    this.gone = level.things.map(() => false);
    this.shadow.scale.set((W + D) * 0.95, (W + D) * 0.95, 1);
    this.shadow.position.y = -1.4;
    this.top = reach(level);
    this.sync(st, false);
    this.fit();
  }

  // Plain blocks: [x, y, z, sx, sy, sz, colour] each, as one instanced mesh.
  blocks(list) {
    const m = new THREE.InstancedMesh(this.cubeGeo, this.mat, Math.max(1, list.length));
    list.forEach(([x, y, z, sx, sy, sz, c], i) => {
      tmpM.makeScale(sx, sy, sz).setPosition(x, y, z);
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, tmpC.set(c));
    });
    return m;
  }

  // Where a thing's square sits on the floor (its middle), in world units.
  cellX(t) { return t.x / 2 + 0.5 - this.W / 2; }
  cellZ(t) { return t.z / 2 + 0.5 - this.D / 2; }

  // Bring the room in line with the board: things taken vanish, the rest settle on what is under
  // them (falling when a thing under them went), covered ones shaded.
  sync(st, animate = true) {
    this.st = st;
    const things = this.level.things;
    const top = []; // where each thing still in the room rests
    for (const t of things) {
      const inRoom = st.where[t.id] === 0;
      if (!inRoom) { this.gone[t.id] = true; continue; }
      this.gone[t.id] = false;
      let y = 0;
      for (const j of this.level.under[t.id]) if (st.where[j] === 0) y = Math.max(y, top[j]);
      top[t.id] = y + this.runs[t.id].h;
      const rest = y;
      if (this.y[t.id] === null || !animate || calm() || this.y[t.id] < rest) { this.y[t.id] = rest; this.vy[t.id] = 0; }
      this.runs[t.id].rest = rest;
    }
    this.free = things.map(t => st.where[t.id] === 0 && this.level.over[t.id].every(j => st.where[j] !== 0));
    // Place the cubes now rather than on the next frame, so a tap or a check before that frame finds
    // each thing where it stands, not as a cube at the middle of the floor.
    this.writeThings();
    this.dirty = true;
  }

  // The lamp: make this thing glow for a few seconds.
  glow(id, seconds = 4) { this.glowId = id; this.glowUntil = this.time + seconds; this.dirty = true; }
  // The lamp's glow goes out now.
  clearGlow() { this.glowId = -1; this.glowUntil = 0; this.dirty = true; }
  shake(id) { this.shakes.set(id, this.time); }

  writeThings() {
    const m = this.things;
    for (const t of this.level.things) {
      const r = this.runs[t.id];
      const gone = this.gone[t.id];
      const shade = this.free[t.id] ? 1 : SHADE;
      const glowing = t.id === this.glowId && this.time < this.glowUntil;
      const g = glowing ? 0.35 + 0.3 * Math.sin(this.time * 9) : 0;
      let dx = 0;
      const sh = this.shakes.get(t.id);
      if (sh !== undefined) {
        const e = this.time - sh;
        if (e > 0.35) this.shakes.delete(t.id); else dx = Math.sin(e * 60) * 0.06 * (1 - e / 0.35);
      }
      const cx = this.cellX(t) + dx, cz = this.cellZ(t), cy = this.y[t.id] ?? 0;
      for (let k = 0; k < r.vox.length; k++) {
        const i = r.start + k;
        if (gone) { m.setMatrixAt(i, ZERO); continue; }
        const [x, y, z] = r.vox[k];
        tmpM.makeScale(V, V, V).setPosition(cx + x * V, cy + (y + 0.5) * V, cz + z * V);
        m.setMatrixAt(i, tmpM);
        tmpC.copy(this.base[i]).multiplyScalar(shade);
        if (!this.free[t.id]) tmpC.lerp(COVERED, 0.3);
        if (g) tmpC.lerp(white, g);
        m.setColorAt(i, tmpC);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.renderer.setSize(this.w, this.h, false);
    this.viewDirty = true;
    this.fit();
  }

  // Frame the room: the whole floor and walls, as wide as the room is at its widest turn, so it never
  // changes size while it turns.
  fit() {
    if (!this.W) return;
    const { halfW, halfH } = frame(this.w, this.h, [this.W, this.D], this.top);
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
    this.camera.updateProjectionMatrix();
    this.place();
  }

  place() {
    this.viewDirty = true;
    const d = 20;
    this.camera.position.set(Math.sin(this.yaw) * Math.cos(PITCH) * d, Math.sin(PITCH) * d + LIFT, Math.cos(this.yaw) * Math.cos(PITCH) * d);
    this.camera.lookAt(0, LIFT, 0);
    // lookAt() leaves the camera's world matrices on the old turn until the next frame draws, so
    // they are brought up to date here: a tap or a check before then reads the room as it now stands.
    this.camera.updateMatrixWorld();
    // The two walls on the far side from the camera stand; the near two are left out.
    if (this.walls) {
      const cx = Math.sin(this.yaw), cz = Math.cos(this.yaw);
      this.walls[0].visible = cx > -0.05;
      this.walls[1].visible = cx < 0.05;
      this.walls[2].visible = cz > -0.05;
      this.walls[3].visible = cz < 0.05;
    }
  }

  turn(dYaw) { this.yaw += dYaw; this.place(); }

  // The thing under a point on the screen (client pixels): the nearest one the ray meets, or, when
  // that one has something on it (it cannot be taken), a free one further along the same ray; when
  // the ray meets none, the nearest free one within TAP_SLOP pixels. -1 for none. With `any` (the
  // tongs), simply the nearest one the ray meets, or the nearest one of any within TAP_SLOP.
  thingAt(px, py, any = false) {
    if (!this.level) return -1;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.things, false);
    let first = -1;
    for (const h of hits) {
      const id = this.owner[h.instanceId];
      if (this.gone[id]) continue;
      if (first < 0) { first = id; if (any || this.free[id]) return id; }
      else if (this.free[id]) return id;
    }
    if (first >= 0) return first;
    let best = -1, bestD = TAP_SLOP;
    for (const t of this.level.things) {
      if (this.gone[t.id] || (!any && !this.free[t.id])) continue;
      const p = this.screenOf(t.id);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bestD) { bestD = d; best = t.id; }
    }
    return best;
  }

  // A point on the screen where this thing shows and a tap takes it (its middle when that works,
  // else the top or a side of one of its cubes), in client pixels. The point must have this thing in
  // front: a plain tap there takes a free thing and the tongs take a covered one, and the lamp's
  // rings land on the thing itself rather than on one in front of it.
  pointOf(id) {
    const mid = this.screenOf(id);
    if (this.thingAt(mid.x, mid.y, true) === id) return mid;
    const t = this.level.things[id], run = this.runs[id];
    const rect = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3();
    // A thing under another often shows only the sides of its cubes, so they are tried after the top.
    for (const [x, y, z] of [...run.vox].sort((a, b) => b[1] - a[1])) {
      for (const [dx, dy, dz] of [[0, 0.9, 0], [0.4, 0.5, 0], [-0.4, 0.5, 0], [0, 0.5, 0.4], [0, 0.5, -0.4]]) {
        v.set(this.cellX(t) + (x + dx) * V, (this.y[id] ?? 0) + (y + dy) * V, this.cellZ(t) + (z + dz) * V).project(this.camera);
        const p = { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
        if (this.thingAt(p.x, p.y, true) === id) return p;
      }
    }
    return mid;
  }

  // A thing's middle on the screen, in client pixels.
  screenOf(id) {
    const t = this.level.things[id];
    const v = new THREE.Vector3(this.cellX(t), (this.y[id] ?? 0) + this.runs[id].h / 2, this.cellZ(t)).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  render(dt) {
    this.time += dt;
    if (!this.level) return;
    // Things whose support went fall to where they now rest.
    let moving = false;
    for (const t of this.level.things) {
      if (this.gone[t.id]) continue;
      const rest = this.runs[t.id].rest;
      if (this.y[t.id] > rest + 1e-4) {
        this.vy[t.id] -= GRAVITY * dt;
        this.y[t.id] = Math.max(rest, this.y[t.id] + this.vy[t.id] * dt);
        if (this.y[t.id] === rest) this.vy[t.id] = 0;
        moving = true;
      }
    }
    const changed = moving || this.dirty || this.shakes.size || this.time < this.glowUntil + 0.1;
    if (changed) { this.writeThings(); this.dirty = false; }
    // Draw only when something moved: a still room costs the phone nothing.
    if (changed || this.viewDirty) { this.renderer.render(this.scene, this.camera); this.viewDirty = false; }
  }

  // Pictures of each kind, for the shelf and the basket: { kind: dataURL }. Drawn once, on a small
  // canvas of their own.
  pictures(kinds, size = 96) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    let r;
    try { r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return {}; }
    r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#f3c9a6', 1.8));
    const sun = new THREE.DirectionalLight('#ffffff', 2.1);
    sun.position.set(5, 12, 7);
    scene.add(sun);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    cam.position.set(Math.sin(0.6) * 3, 2.2, Math.cos(0.6) * 3);
    cam.lookAt(0, 0.38, 0);
    cam.updateMatrixWorld();
    const out = {}, p = new THREE.Vector3();
    for (const kind of kinds) {
      const vox = thingVoxels(kind, 0, 0);
      const m = new THREE.InstancedMesh(this.cubeGeo, this.mat, vox.length);
      let maxY = 0;
      for (const v of vox) maxY = Math.max(maxY, v[1]);
      // The picture is framed to the model: every corner of its cubes as the camera sees them, with
      // a little room round them, so no part of it is cut off at the picture's edge.
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      vox.forEach(([x, y, z, c], i) => {
        tmpM.makeScale(V * 1.25, V * 1.25, V * 1.25).setPosition(x * V * 1.25, (y + 0.5 - (maxY + 1) / 2) * V * 1.25 + 0.38, z * V * 1.25);
        m.setMatrixAt(i, tmpM);
        m.setColorAt(i, tmpC.set(COLORS[c] || c));
        for (let k = 0; k < 8; k++) {
          p.set((k & 1) - 0.5, (k >> 1 & 1) - 0.5, (k >> 2) - 0.5).applyMatrix4(tmpM).applyMatrix4(cam.matrixWorldInverse);
          x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
        }
      });
      const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.1;
      Object.assign(cam, { left: (x0 + x1) / 2 - half, right: (x0 + x1) / 2 + half, top: (y0 + y1) / 2 + half, bottom: (y0 + y1) / 2 - half });
      cam.updateProjectionMatrix();
      scene.add(m);
      r.render(scene, cam);
      out[kind] = canvas.toDataURL('image/png');
      scene.remove(m);
      m.dispose();
    }
    r.dispose();
    r.forceContextLoss?.();
    return out;
  }
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grd.addColorStop(0, 'rgba(60,70,120,0.28)');
  grd.addColorStop(1, 'rgba(60,70,120,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Crumble Crew's cube face: a groove at the edge and a bevel, so every voxel reads on its own.
function makeFaceTextures() {
  const N = 64, B = 0.09;
  const color = document.createElement('canvas');
  const normal = document.createElement('canvas');
  color.width = color.height = normal.width = normal.height = N;
  const gc = color.getContext('2d'), gn = normal.getContext('2d');
  const ci = gc.createImageData(N, N), ni = gn.createImageData(N, N);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const u = (px + 0.5) / N, v = (py + 0.5) / N;
      const e = Math.min(u, 1 - u, v, 1 - v);
      const shade = e < B ? 0.74 + 0.26 * Math.pow(e / B, 0.6) : 1 - 0.04 * Math.max(0, 0.5 - e) / 0.5;
      const o = (py * N + px) * 4;
      ci.data[o] = ci.data[o + 1] = ci.data[o + 2] = Math.round(255 * shade);
      ci.data[o + 3] = 255;
      const k = t => (t < B ? (1 - t / B) ** 1.5 * 0.85 : 0);
      const nx = k(1 - u) - k(u), ny = k(v) - k(1 - v);
      const len = Math.hypot(nx, ny, 1);
      ni.data[o] = Math.round((nx / len * 0.5 + 0.5) * 255);
      ni.data[o + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
      ni.data[o + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      ni.data[o + 3] = 255;
    }
  }
  gc.putImageData(ci, 0, 0); gn.putImageData(ni, 0, 0);
  const tc = new THREE.CanvasTexture(color);
  tc.colorSpace = THREE.SRGBColorSpace;
  const tn = new THREE.CanvasTexture(normal);
  return { color: tc, normal: tn };
}
