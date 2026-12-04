// The 3D room: a floating cartoon diorama seen from a corner, its floor heaped with chunky rounded
// things (js/models.js, drawn by js/toon.js with soft toon shading and a warm brown outline). The
// two walls nearest the camera are left out, so the room stays open to the player however it is
// turned. A thing with something resting on it is shaded; the lamp makes one glow; picked things
// vanish (js/fx.js flies their picture to the shelf or the basket) and what rested on a thing taken
// with the tongs drops down.
import * as THREE from 'three';
import { ROOMS, KINDS, thingBox, furniture, MARGIN, decor, partsBox } from './models.js';
import { build, merge, toonMaterial, outlineMaterial, lights, blobTexture, OUTLINE } from './toon.js';
import { PITCH, WALL_H, LIFT, frame, reach } from './view.js';
import { outer, wallReach, MIN_TAP, MIN_CLICK, MAX_ZOOM } from './view.js';
import { rest } from './rest.js';
const NO_INSET = Object.freeze({ l: 0, r: 0, t: 0, b: 0 });

const SHADE = 0.8;               // how dark a covered thing is (it also takes on a cool lilac)
const GRAVITY = 30;
const TAP_SLOP = 30;             // pixels: a tap that misses every thing takes the nearest free one this close
// Whether the player asked for reduced motion. The query is made once per window and kept (its
// `matches` follows the setting live), so a glowing frame asks without making a new query object.
let motionOf = null, motion = null;
const calm = () => {
  const w = globalThis.window;
  if (w !== motionOf) { motionOf = w; motion = w?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null; }
  return !!motion?.matches;
};
const tmpM = new THREE.Matrix4(), tmpC = new THREE.Color(), white = new THREE.Color('#ffffff');
const tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const COVERED = new THREE.Color('#8f86c4');
const Q = Math.PI / 2;
const GLASS = '#a6e0ff'; // a window's glass, the wall's own and the decoration's (js/models.js PIECE.window)

// Every kind's model, built once and kept for every room that uses it.
const kindGeo = new Map();
const geoOf = kind => {
  if (!kindGeo.has(kind)) { const g = build(KINDS[kind].parts()); g.userData.keep = true; kindGeo.set(kind, g); }
  return kindGeo.get(kind);
};

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
    // The sun stands at the upper left of the room's first turn, and turn() turns it with the camera.
    this.sun = lights(this.scene);
    this.materials();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    // A soft warm shadow under the floating room.
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, opacity: 0.35, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
    this.yaw = Math.PI / 4;
    this.raycaster = new THREE.Raycaster();
    this.glowId = -1; this.glowUntil = 0;
    this.shakes = new Map();
    this.time = 0;
    this.resize();
  }

  // The toon fill, the outline and the soft shadow under each thing on the floor. Made here rather
  // than only in the constructor so a stage the tests build without one still has them.
  materials() {
    this.mat ??= toonMaterial();
    this.ink ??= outlineMaterial();
    this.blob ??= blobTexture();
    this.blobMat ??= new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, opacity: 0.58, depthWrite: false });
  }

  // A model and its outline, as one group (furniture, walls, the slab).
  solid(parts, turn = 0) { return this.solidOf(build(parts, turn)); }
  solidOf(g) {
    const group = new THREE.Group();
    const ink = new THREE.Mesh(g, this.ink);
    // Outlines draw after everything filled, so the depth test throws away the hidden part of each
    // (most of it) before it is shaded.
    ink.renderOrder = 1;
    group.add(new THREE.Mesh(g, this.mat), ink);
    return group;
  }

  // Build the room and its things for a level (dealt, with its line in js/levels.js for the room and
  // its furniture), with the board as it stands.
  setLevel(level, spec, st) {
    this.materials();
    const roomName = spec.room;
    const dropped = new Set();
    this.world.traverse(o => { if (o.geometry && !o.geometry.userData.keep && !dropped.has(o.geometry)) { dropped.add(o.geometry); o.geometry.dispose(); } });
    for (const m of [...this.world.children]) { this.world.remove(m); m.dispose?.(); }
    // The lamp's glow and any shake belong to the room that was; ids start again in this one.
    this.glowId = -1; this.glowUntil = 0;
    this.shakes.clear();
    this.level = level;
    const [W, D] = level.grid;
    this.W = W; this.D = D;
    const room = ROOMS[roomName] || ROOMS.bedroom;
    this.room = room;
    // The room's floor runs MARGIN cells past the play floor (where the things lie) on every side,
    // for the room's furniture and decoration; the walls stand at its outer edge.
    const FW = W + 2 * MARGIN, FD = D + 2 * MARGIN;
    this.FW = FW; this.FD = FD;
    // The slab the room stands on, rounded and outlined; a darker grout under the tiles; the tiles,
    // one a cell in two shades, lined up with the play floor's cells (the last row at the walls cut
    // to fit). The margin's tiles are a shade darker, so the play floor reads as the lit middle.
    this.world.add(this.solid([{ s: ['box', FW + 0.34, 0.5, FD + 0.34, 0.14], c: room.trim, p: [0, -0.27, 0] }]));
    const tiles = [{ s: ['box', FW, 0.06, FD, 0], c: shadeOf(room.floor[1], 0.82), p: [0, -0.04, 0] }];
    const out = Math.ceil(MARGIN), margin = [shadeOf(room.floor[0], 0.95), shadeOf(room.floor[1], 0.95)];
    for (let x = -out; x < W + out; x++) for (let z = -out; z < D + out; z++) {
      const x0 = Math.max(x, -MARGIN), x1 = Math.min(x + 1, W + MARGIN), z0 = Math.max(z, -MARGIN), z1 = Math.min(z + 1, D + MARGIN);
      const play = x >= 0 && x < W && z >= 0 && z < D;
      tiles.push({ s: ['box', x1 - x0 - 0.06, 0.08, z1 - z0 - 0.06, 0], c: (play ? room.floor : margin)[(x + z) & 1], p: [(x0 + x1) / 2 - W / 2, -0.04, (z0 + z1) / 2 - D / 2] });
    }
    // A round rug in the middle of the play floor, where the heap is: a band, a field and a middle in
    // light tints of the room's trim (an oval on a floor longer one way). It lies all but flush with
    // the tiles (its top a hair above them), as the things on it stand where the floor is.
    const RX = W * 0.46, RZ = D * 0.46;
    tiles.push({ s: ['puck', 1, 1, 0.03, 0.012], k: [RX, 1, RZ], c: shadeOf(room.trim, 1.16), p: [0, -0.012, 0] });
    tiles.push({ s: ['puck', 1, 1, 0.032, 0.012], k: [RX - 0.3, 1, RZ - 0.3], c: shadeOf(room.trim, 1.46), p: [0, -0.011, 0] });
    tiles.push({ s: ['puck', 1, 1, 0.034, 0.012], k: [RX * 0.34, 1, RZ * 0.34], c: shadeOf(room.trim, 1.24), p: [0, -0.0105, 0] });
    this.world.add(new THREE.Mesh(build(tiles), this.mat));
    // The windows the decoration hangs (a piece with glass), each as [x0, x1, y0, y1] along its wall
    // in the wall's own frame (x along it, as wallParts and paper; a piece is turned as its wall is).
    const pieces = decor(roomName, W, D), turns = [Q, -Q, 0, Math.PI], holes = [[], [], [], []];
    for (const p of pieces) {
      if (p.side == null || !p.parts.some(q => q.c === GLASS)) continue;
      const b = partsBox(p.parts), at = p.at || [0, 0, 0];
      const x = tmpP.set(at[0], 0, at[2]).applyAxisAngle(UP, -turns[p.side]).x;
      holes[p.side].push([x + b.x0 - 0.02, x + b.x1 + 0.02, at[1] + b.y0 - 0.02, at[1] + b.y1 + 0.02]);
    }
    // A room whose decoration hangs windows has those alone; one with none gets the walls' own.
    const own = !holes.some(h => h.length);
    // Four walls at the floor's outer edge; place() shows the two away from the camera.
    this.walls = [0, 1, 2, 3].map(side => {
      const along = side < 2 ? FD : FW;
      const turn = turns[side];
      const g = this.solid(wallParts(along, room, own), turn);
      // The paper's pattern is paint on the plaster: filled, with no outline of its own, kept off
      // the windows on this wall.
      const paint = paper(along, room, own ? [windowHole(along)] : holes[side]);
      if (paint) {
        const m = new THREE.Mesh(paint.applyMatrix4(new THREE.Matrix4().makeRotationY(turn)), this.mat);
        m.userData.paper = true; // (the tests find it by this)
        g.add(m);
      }
      const t = 0.1;
      if (side === 0) g.position.set(-FW / 2 - t, 0, 0);
      if (side === 1) g.position.set(FW / 2 + t, 0, 0);
      if (side === 2) g.position.set(0, 0, -FD / 2 - t);
      if (side === 3) g.position.set(0, 0, FD / 2 + t);
      this.world.add(g);
      return g;
    });
    // The room's decoration (js/models.js decor): the pieces against or on one wall merged into one
    // outlined solid, a child of that wall's group so it hides and shows with the wall; the pieces
    // standing free in one more, always shown.
    const sides = new Map();
    for (const piece of pieces) {
      const key = piece.side ?? 'free';
      if (!sides.has(key)) sides.set(key, []);
      const at = piece.at || [0, 0, 0];
      sides.get(key).push([build(piece.parts, piece.turn || 0), new THREE.Matrix4().makeTranslation(at[0], at[1], at[2])]);
    }
    for (const [key, list] of sides) {
      const g = this.solidOf(merge(list));
      g.userData.decor = key; // which wall it stands with, or 'free' (the tests find it by this)
      if (key === 'free') { this.world.add(g); continue; }
      // `at` is in the room's own frame; the wall's group stands out at the wall.
      const wall = this.walls[key];
      g.position.copy(wall.position).negate();
      wall.add(g);
    }
    // Furniture in the kept cells, only for a level that keeps some (the room's main furniture is
    // otherwise among its decoration, marked `furniture: true`, in the margin).
    const keep = spec.keep || [];
    if (keep.length) {
      const parts = furniture(room.furniture, room);
      if (parts.length) {
        const f = this.solid(parts);
        f.position.set(keep[0][0] - W / 2, 0, keep[0][1] - D / 2);
        this.world.add(f);
      }
    }
    // The things: for each kind, one instanced mesh of its model and one of its outline, sharing
    // where each copy stands; and one of soft shadows for the things on the floor.
    this.fills = [];
    this.slot = [];
    const byKind = new Map();
    for (const t of level.things) { if (!byKind.has(t.kind)) byKind.set(t.kind, []); byKind.get(t.kind).push(t.id); }
    for (const [kind, ids] of byKind) {
      const g = geoOf(kind);
      const fill = new THREE.InstancedMesh(g, this.mat, ids.length);
      const ink = new THREE.InstancedMesh(g, this.ink, ids.length);
      fill.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      ink.instanceMatrix = fill.instanceMatrix;
      fill.frustumCulled = ink.frustumCulled = false;
      ink.renderOrder = 1;
      fill.userData.ids = ids;
      ids.forEach((id, i) => { this.slot[id] = [fill, i]; fill.setColorAt(i, white); });
      this.fills.push(fill);
      this.world.add(fill, ink);
    }
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(plane, this.blobMat, Math.max(1, level.things.length));
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = -1;
    this.world.add(this.blobs);
    const n = level.things.length;
    this.runs = level.things.map(t => ({ box: thingBox(t.kind, t.turn), rest: 0 }));
    this.y = level.things.map(() => null);
    this.vy = level.things.map(() => 0);
    this.gone = level.things.map(() => false);
    this.free = level.things.map(() => false);
    // Which things are in the room and where each rests on what is under it (js/rest.js), kept here
    // so a move works them out again without making anything new.
    this.here = new Uint8Array(n);
    this.restY = new Float64Array(n);
    this.shadow.scale.set((FW + FD) * 1.05, (FW + FD) * 1.05, 1);
    this.shadow.position.y = -1.4;
    // Framed as high as the highest stack, or as the far corner of the walls where that shows higher:
    // the top of their capping rail (0.04 above WALL_H), its outer side 0.22 out from the floor's
    // edge (the wall's 0.1 gap and half the rail's depth), and the outline round it.
    this.top = Math.max(reach(level), Math.hypot(FW / 2 + 0.22 + OUTLINE, FD / 2 + 0.22 + OUTLINE) * Math.sin(PITCH) + (WALL_H + 0.04 + OUTLINE - LIFT) * Math.cos(PITCH));
    this.sync(st, false);
    this.fit();
  }

  // Where a thing's square sits on the floor (its middle), in world units.
  cellX(t) { return t.x / 2 + 0.5 - this.W / 2; }
  cellZ(t) { return t.z / 2 + 0.5 - this.D / 2; }

  // Bring the room in line with the board: things taken vanish, the rest settle on what is under
  // them (falling when a thing under them went), covered ones shaded.
  sync(st, animate = true) {
    this.st = st;
    const things = this.level.things, n = things.length, here = this.here, still = !animate || calm();
    for (let id = 0; id < n; id++) here[id] = st.where[id] === 0 ? 1 : 0;
    // Each thing rests on the real tops of the models still under it (js/rest.js). One whose support
    // went falls there (render()); one whose support came back (an undo) is there at once.
    rest(this.level, here, this.restY);
    for (let id = 0; id < n; id++) {
      if (!here[id]) { this.gone[id] = true; continue; }
      this.gone[id] = false;
      const r = this.restY[id];
      if (this.y[id] === null || still || this.y[id] < r) { this.y[id] = r; this.vy[id] = 0; }
      this.runs[id].rest = r;
      let free = true;
      const over = this.level.over[id];
      for (let k = 0; k < over.length; k++) if (here[over[k]]) { free = false; break; }
      this.free[id] = free;
    }
    for (let id = 0; id < n; id++) if (!here[id]) this.free[id] = false;
    // Place the things now rather than on the next frame, so a tap or a check before that frame
    // finds each where it stands, not at the middle of the floor.
    this.writeThings();
    this.dirty = true;
  }

  // The lamp: make this thing glow for a few seconds.
  glow(id, seconds = 4) { this.glowId = id; this.glowUntil = this.time + seconds; this.dirty = true; }
  // The lamp's glow goes out now.
  clearGlow() { this.glowId = -1; this.glowUntil = 0; this.dirty = true; }
  shake(id) { if (!calm()) this.shakes.set(id, this.time); }

  // Write where each thing stands and how it is lit into the instanced meshes. Runs on every frame
  // something moves, so it makes nothing new.
  writeThings() {
    const things = this.level.things;
    for (let id = 0; id < things.length; id++) {
      const t = things[id], s = this.slot[id], m = s[0], i = s[1];
      if (this.gone[t.id]) { m.setMatrixAt(i, ZERO); this.blobs.setMatrixAt(t.id, ZERO); continue; }
      const free = this.free[t.id];
      const glowing = t.id === this.glowId && this.time < this.glowUntil;
      // With reduced motion asked for, the glow is a steady light, without its pulse and bob.
      const still = glowing && calm();
      const g = glowing ? (still ? 0.45 : 0.3 + 0.25 * Math.sin(this.time * 9)) : 0;
      let dx = 0;
      const sh = this.shakes.get(t.id);
      if (sh !== undefined) {
        const e = this.time - sh;
        if (e > 0.35) this.shakes.delete(t.id); else dx = Math.sin(e * 60) * 0.06 * (1 - e / 0.35);
      }
      const cx = this.cellX(t) + dx, cz = this.cellZ(t), cy = this.y[t.id] ?? 0;
      // A glowing thing bobs a little bigger in time with its light.
      const grow = glowing && !still ? 1 + 0.06 * (0.5 + 0.5 * Math.sin(this.time * 9)) : 1;
      tmpM.compose(tmpP.set(cx, cy, cz), tmpQ.setFromAxisAngle(UP, t.turn * Q), tmpS.set(grow, grow, grow));
      m.setMatrixAt(i, tmpM);
      tmpC.copy(white);
      if (!free) tmpC.multiplyScalar(SHADE).lerp(COVERED, 0.38);
      if (g) tmpC.lerp(white, g).multiplyScalar(1 + g * 0.6);
      m.setColorAt(i, tmpC);
      // A soft shadow on the floor under a thing that stands on it.
      const b = this.runs[t.id].box;
      if (cy < 0.01) this.blobs.setMatrixAt(t.id, tmpM.makeScale((b.x1 - b.x0) * 1.35 + 0.1, 1, (b.z1 - b.z0) * 1.35 + 0.1).setPosition(cx, 0.008, cz));
      else this.blobs.setMatrixAt(t.id, ZERO);
    }
    for (let k = 0; k < this.fills.length; k++) {
      const m = this.fills[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.blobs.instanceMatrix.needsUpdate = true;
    // The bounds a ray is first tried against are brought up to date only when a tap needs them.
    this.bounds = false;
  }

  // The instanced meshes' bounds as the things now stand, for the rays of taps (thingAt, pointOf).
  hits() {
    if (!this.bounds) { for (const m of this.fills) m.computeBoundingSphere(); this.bounds = true; }
    return this.raycaster.intersectObjects(this.fills, false);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.renderer.setSize(this.w, this.h, false);
    this.viewDirty = true;
    this.fit();
  }

  // Frame the room. At zoom 1 it shows whole: the whole floor (the play floor and its margin) as wide
  // as it is at its widest turn, so it never changes size while it turns, and as high as its stacks or
  // the far corner of its walls show. A new room starts at the start view (home()); a new size keeps
  // the zoom and the spot looked at, within the new limits (an untouched view stays the start view).
  fit() {
    if (!this.W) return;
    const size = outer([this.W, this.D]);
    const top = Math.max(this.top ?? 0, wallReach(size, OUTLINE));
    // Framed in the safe part of the canvas (setSafe()): the camera still draws the whole canvas, but
    // its aim shows at the safe part's middle and the whole room fits inside that part.
    const { l, r, t, b } = this.safe ?? NO_INSET;
    this.sw = Math.max(1, this.w - l - r); this.sh = Math.max(1, this.h - t - b);
    const { halfW, halfH } = frame(this.sw, this.sh, size, top);
    this.halfW = halfW; this.halfH = halfH;
    const u = 2 * halfW / this.sw; // world units a pixel at zoom 1 (frame() keeps them square)
    // The frame's half size and its middle's offset from the aim, at zoom 1 (place() applies the zoom).
    this.lens = { hw: halfW + (l + r) * u / 2, hh: halfH + (t + b) * u / 2, cx: (r - l) * u / 2, cy: (t - b) * u / 2 };
    // A floor cell under a finger needs MIN_TAP pixels, under a mouse MIN_CLICK (set by the tests).
    this.least ??= globalThis.matchMedia?.('(pointer: coarse)').matches === false ? MIN_CLICK : MIN_TAP;
    this.zStart = Math.max(1, this.least * 2 * halfW / this.sw);
    this.zMax = this.zStart * MAX_ZOOM;
    this.glideT = this.glideDur = 0;
    if (this.framed !== this.level) { this.framed = this.level; this.home(); return; }
    this.look(this.yaw, this.moved ? this.zoom : this.zStart, this.gx, this.gz);
  }

  // The part of the canvas no button stands over, as CSS pixels in from its left, right, top and bottom
  // (the page measures its zoom buttons' column): the room is framed whole, aimed and panned inside
  // it, so no playable thing is left under a button when the room shows whole, and a pan brings any
  // thing out from under one. Each inset is kept under a third of its side.
  setSafe(l, r, t, b) {
    const cap = (v, side) => Math.max(0, Math.min(v || 0, (side || 0) / 3));
    l = cap(l, this.w); r = cap(r, this.w); t = cap(t, this.h); b = cap(b, this.h);
    const s = this.safe;
    if (s && s.l === l && s.r === r && s.t === t && s.b === b) return;
    this.safe = { l, r, t, b };
    this.viewDirty = true;
    this.fit();
  }

  place() {
    this.viewDirty = true;
    const d = 20, gx = this.gx ?? 0, gz = this.gz ?? 0;
    // The camera looks at the spot on the floor (raised by LIFT) the player has panned to, from the
    // room's corner at its turn; its zoom is a multiple of the whole room's.
    const z = this.camera.zoom = this.zoom ?? 1;
    // three.js zooms about the frame's middle, so where the frame is off-centre (setSafe()) its
    // offset is shrunk by the zoom here: the aim stays at the middle of the safe part at any zoom.
    if (this.lens) {
      const { hw, hh, cx, cy } = this.lens;
      Object.assign(this.camera, { left: cx / z - hw, right: cx / z + hw, top: cy / z + hh, bottom: cy / z - hh });
    }
    this.camera.updateProjectionMatrix();
    this.camera.position.set(gx + Math.sin(this.yaw) * Math.cos(PITCH) * d, Math.sin(PITCH) * d + LIFT, gz + Math.cos(this.yaw) * Math.cos(PITCH) * d);
    this.camera.lookAt(gx, LIFT, gz);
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

  // ---- the player's view: zoom, pan and turn (the page's pinch, drag, wheel, buttons and keys) ----
  // The view is the turn (yaw), the zoom (1 is the whole room) and the spot on the floor at the middle
  // of the screen (gx, gz: floor cells from the middle of the play floor, at the camera's aim height).

  // Set the view, kept within its limits: the zoom between the whole room and MAX_ZOOM times the
  // start view's; the middle of the screen over the play floor, and the screen inside the whole
  // room's frame (so at zoom 1 the room shows whole and still, and the room never leaves the screen).
  look(yaw, zoom, gx, gz) {
    zoom = Math.min(this.zMax, Math.max(1, zoom));
    const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(PITCH);
    gx = Math.min(this.W / 2, Math.max(-this.W / 2, gx || 0));
    gz = Math.min(this.D / 2, Math.max(-this.D / 2, gz || 0));
    // Where that spot shows, from the middle of the whole room's frame (along the screen's x and up).
    const ox = gx * c - gz * s, oy = -sp * (gx * s + gz * c);
    const mx = this.halfW * (1 - 1 / zoom), my = this.halfH * (1 - 1 / zoom);
    if (Math.abs(ox) > mx || Math.abs(oy) > my) {
      const x = Math.min(mx, Math.max(-mx, ox)), q = -Math.min(my, Math.max(-my, oy)) / sp;
      gx = x * c + q * s; gz = -x * s + q * c;
    }
    // The sun turns with the camera, so the room is lit the same way at every turn.
    if (yaw !== this.yaw) this.sun.position.applyAxisAngle(UP, yaw - this.yaw);
    this.yaw = yaw; this.zoom = zoom; this.gx = gx; this.gz = gz;
    this.place();
    this.onView?.();
  }

  // The start view: zoomed just enough that a floor cell is `least` pixels across (or the whole room
  // where it is that big already), aimed at the middle of the play floor.
  home() { this.glideT = this.glideDur = 0; this.moved = false; this.look(this.yaw, this.zStart, 0, 0); }
  // The whole room, gliding there.
  whole() { this.glide(this.yaw, 1, 0, 0); }

  // Turn the room by dYaw radians at once (turn) or gliding (spin), about the spot at the middle of
  // the screen, so what the player looks at stays in sight.
  turn(dYaw) { this.moved = true; this.glideT = this.glideDur = 0; this.look(this.yaw + dYaw, this.zoom, this.gx, this.gz); }
  spin(dYaw) { this.glide((this.glideT < this.glideDur ? this.toYaw : this.yaw) + dYaw, this.zoom, this.gx, this.gz); }

  // Pan by a drag of (dx, dy) pixels: the room follows the finger.
  pan(dx, dy) {
    const upp = 2 * this.halfW / this.zoom / (this.sw ?? this.w);
    this.shift(-dx * upp, dy * upp, this.zoom);
  }

  // Zoom by `f` about a point on the screen (client pixels): what shows there stays under it.
  zoomAt(f, px, py) {
    const r = this.canvas.getBoundingClientRect();
    const z1 = Math.min(this.zMax, Math.max(1, this.zoom * f)), k = 1 / this.zoom - 1 / z1;
    const { l, t } = this.safe ?? NO_INSET, sw = this.sw ?? r.width, sh = this.sh ?? r.height;
    // The point, from the middle of the safe part at zoom 1, in world units along the screen's x and up.
    this.shift(((px - r.left - l) / sw * 2 - 1) * this.halfW * k, (1 - (py - r.top - t) / sh * 2) * this.halfH * k, z1);
  }

  // Move the middle of the screen by (dx, dy) world units along the screen's x and up, at zoom z: a
  // move up the screen is a move across the floor, away from the camera, of dy / sin(PITCH).
  shift(dx, dy, z) {
    this.moved = true; this.glideT = this.glideDur = 0;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const ox = this.gx * c - this.gz * s + dx, q = this.gx * s + this.gz * c - dy / Math.sin(PITCH);
    this.look(this.yaw, z, ox * c + q * s, -ox * s + q * c);
  }

  // Zoom by `f` about the middle of the screen, gliding (the + and - buttons, the keys).
  zoomBy(f) { this.glide(this.yaw, (this.glideT < this.glideDur ? this.toZoom : this.zoom) * f, this.gx, this.gz); }
  // Glide so a spot on the floor (gx, gz) is at the middle of the screen (the lamp's pick, off screen).
  panTo(gx, gz) { this.glide(this.yaw, this.zoom, gx, gz); }

  // Whether a thing's middle shows in the safe part of the screen (setSafe()), at least `inset` pixels
  // in from its edges.
  shows(id, inset = 0) {
    const p = this.screenOf(id), r = this.canvas.getBoundingClientRect(), { l, r: rr, t, b } = this.safe ?? NO_INSET;
    return p.x >= r.left + l + inset && p.x <= r.right - rr - inset && p.y >= r.top + t + inset && p.y <= r.bottom - b - inset;
  }
  // The zoom as the page shows it: 1 at the start view.
  get zoomShown() { return this.zoom / this.zStart; }

  // A glide to a view over a third of a second (at once with reduced motion asked for), stepped by
  // render(). Plain numbers, so a glide makes nothing new each frame.
  glide(yaw, zoom, gx, gz) {
    this.moved = true;
    zoom = Math.min(this.zMax, Math.max(1, zoom));
    if (calm()) { this.glideT = this.glideDur = 0; return this.look(yaw, zoom, gx, gz); }
    this.fromYaw = this.yaw; this.fromZoom = this.zoom; this.fromX = this.gx; this.fromZ = this.gz;
    this.toYaw = yaw; this.toZoom = zoom; this.toX = gx; this.toZ = gz;
    this.glideT = 0; this.glideDur = 0.34;
  }
  // One step of the glide under way, if any (the page calls it each frame, before render()).
  steer(dt) { if (this.glideT < this.glideDur) this.stepGlide(dt); }
  stepGlide(dt) {
    this.glideT = Math.min(this.glideDur, this.glideT + dt);
    const u = this.glideT / this.glideDur, e = u * u * (3 - 2 * u);
    // Zoomed by equal steps (a multiple each frame), so it eases in and out alike.
    const z = this.fromZoom * Math.pow(this.toZoom / this.fromZoom, e);
    this.look(this.fromYaw + (this.toYaw - this.fromYaw) * e, z, this.fromX + (this.toX - this.fromX) * e, this.fromZ + (this.toZ - this.fromZ) * e);
  }

  // The thing under a point on the screen (client pixels). A tap takes the nearest thing the ray
  // meets; when that one has something on it (it cannot be taken), a free one further along the same
  // ray; when the ray meets none, the nearest free one within TAP_SLOP pixels. -1 for none. With
  // `any` (the tongs), simply the nearest one the ray meets, or the nearest one of any within TAP_SLOP.
  thingAt(px, py, any = false) {
    if (!this.level) return -1;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.hits();
    // A ray through the middle of a thing that meets nothing there (a doughnut's hole) is on that thing.
    let first = this.hollow(hits.find(h => !this.gone[h.object.userData.ids[h.instanceId]])?.distance ?? Infinity);
    if (first >= 0 && (any || this.free[first])) return first;
    for (const h of hits) {
      const id = h.object.userData.ids[h.instanceId];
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

  // The nearest doughnut still in the room whose hole the ray (the raycaster's) goes through nearer
  // than `dist` along it, where the ray meets no model. Its hole is the middle of its honey ring (0.16
  // up, 0.26 round with a tube of 0.16 on seven sides, js/models.js), 0.12 across from its middle.
  // Only a doughnut has a hole: the empty corner of another thing's box (a sock's, above its foot) is
  // not that thing. -1 for none.
  // The ray is in the hole from where it comes down through the top of the ring (0.32 up): what it
  // meets after that (the top of a thing beneath that rises into the hole, now that things rest on
  // their models' real shapes, js/rest.js) is seen through the hole, so it is still the doughnut's.
  hollow(dist) {
    const { origin: o, direction: d } = this.raycaster.ray;
    let best = -1;
    for (const t of this.level.things) {
      if (this.gone[t.id] || t.kind !== 'donut') continue;
      const y = this.y[t.id] ?? 0, s = (y + 0.16 - o.y) / d.y, top = (y + 0.32 - o.y) / d.y;
      if (top < dist && Math.hypot(o.x + s * d.x - this.cellX(t), o.z + s * d.z - this.cellZ(t)) < 0.12) { dist = top; best = t.id; }
    }
    return best;
  }

  // A point on the screen where this thing shows and a tap takes it (its middle when that works,
  // else a point on the top or a side of the box its model fills), in client pixels. The point must
  // have this thing's own model in front: a plain tap there takes a free thing and the tongs take a
  // covered one, and the lamp's rings land on the thing itself rather than on one in front of it or
  // on the empty floor beside it (where a tap within TAP_SLOP would take it too). Its middle when no
  // part of it shows.
  pointOf(id) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2();
    // Whether this thing's model is the first one still in the room that the ray at p meets, and not
    // seen through the hole of one in front of it (a tap there takes that one, hollow()).
    const shows = p => {
      this.raycaster.setFromCamera(ndc.set(((p.x - rect.left) / rect.width) * 2 - 1, -((p.y - rect.top) / rect.height) * 2 + 1), this.camera);
      const hit = this.hits().find(h => !this.gone[h.object.userData.ids[h.instanceId]]);
      const ring = hit ? this.hollow(hit.distance) : -1;
      return hit?.object.userData.ids[hit.instanceId] === id && (ring < 0 || ring === id);
    };
    const mid = this.screenOf(id);
    if (shows(mid)) return mid;
    const t = this.level.things[id], b = this.runs[id].box, y0 = this.y[id] ?? 0;
    const v = new THREE.Vector3();
    const lerp = (a, c, f) => a + (c - a) * f;
    // A thing under another often shows only its sides, so they are tried after the top.
    const spots = [];
    for (const fy of [0.85, 0.6, 0.35, 0.15]) for (const [fx, fz] of [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8], [0.2, 0.2], [0.8, 0.8], [0.2, 0.8], [0.8, 0.2], [0.02, 0.5], [0.98, 0.5], [0.5, 0.02], [0.5, 0.98]]) spots.push([fx, fy, fz]);
    for (const [fx, fy, fz] of spots) {
      v.set(this.cellX(t) + lerp(b.x0, b.x1, fx), y0 + lerp(b.y0, b.y1, fy), this.cellZ(t) + lerp(b.z0, b.z1, fz)).project(this.camera);
      const p = { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
      if (shows(p)) return p;
    }
    // A round model can show where none of those points lands: then a grid of pixels over the box it
    // fills on the screen, the one nearest its middle first.
    let x0 = Infinity, x1 = -Infinity, ya = Infinity, yb = -Infinity;
    for (let n = 0; n < 8; n++) {
      v.set(this.cellX(t) + (n & 1 ? b.x1 : b.x0), y0 + (n & 2 ? b.y1 : b.y0), this.cellZ(t) + (n & 4 ? b.z1 : b.z0)).project(this.camera);
      const x = rect.left + (v.x + 1) / 2 * rect.width, y = rect.top + (1 - v.y) / 2 * rect.height;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
    }
    const grid = [];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) grid.push({ x: x0 + (x1 - x0) * (i + 0.5) / 12, y: ya + (yb - ya) * (j + 0.5) / 12 });
    grid.sort((a, c) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(c.x - mid.x, c.y - mid.y));
    for (const p of grid) if (shows(p)) return p;
    return mid;
  }

  // A thing's middle on the screen, in client pixels.
  screenOf(id) {
    const t = this.level.things[id], b = this.runs[id].box;
    const v = new THREE.Vector3(this.cellX(t) + (b.x0 + b.x1) / 2, (this.y[id] ?? 0) + (b.y0 + b.y1) / 2, this.cellZ(t) + (b.z0 + b.z1) / 2).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  render(dt) {
    this.time += dt;
    if (!this.level) return;
    // Things whose support went fall to where they now rest.
    let moving = false;
    for (let id = 0; id < this.level.things.length; id++) {
      if (this.gone[id]) continue;
      const rest = this.runs[id].rest;
      if (this.y[id] > rest + 1e-4) {
        this.vy[id] -= GRAVITY * dt;
        this.y[id] = Math.max(rest, this.y[id] + this.vy[id] * dt);
        if (this.y[id] === rest) this.vy[id] = 0;
        moving = true;
      }
    }
    const changed = moving || this.dirty || this.shakes.size || this.time < this.glowUntil + 0.1;
    if (changed) { this.writeThings(); this.dirty = false; }
    // Draw only when something moved: a still room costs the phone nothing.
    if (changed || this.viewDirty) { this.renderer.render(this.scene, this.camera); this.viewDirty = false; }
  }

  // Pictures of each kind, for the shelf and the basket: { kind: dataURL }. Drawn once, on a small
  // canvas of their own, in the same toon look with a slightly bolder outline.
  pictures(kinds, size = 96) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    let r;
    try { r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return {}; }
    r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    lights(scene);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    const ink = outlineMaterial(OUTLINE * 1.5);
    const out = {}, p = new THREE.Vector3();
    for (const kind of kinds) {
      const g = geoOf(kind);
      const box = g.boundingBox;
      const mid = box.getCenter(new THREE.Vector3());
      cam.position.set(mid.x + Math.sin(0.6) * 3, mid.y + 1.9, mid.z + Math.cos(0.6) * 3);
      cam.lookAt(mid);
      cam.updateMatrixWorld();
      // The picture is framed to the model: every corner of its box as the camera sees it, with a
      // little room round it, so no part of it is cut off at the picture's edge.
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        p.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
      }
      const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.02 + OUTLINE * 2;
      Object.assign(cam, { left: (x0 + x1) / 2 - half, right: (x0 + x1) / 2 + half, top: (y0 + y1) / 2 + half, bottom: (y0 + y1) / 2 - half });
      cam.updateProjectionMatrix();
      const fill = new THREE.Mesh(g, this.mat), line = new THREE.Mesh(g, ink);
      scene.add(fill, line);
      r.render(scene, cam);
      out[kind] = canvas.toDataURL('image/png');
      scene.remove(fill, line);
    }
    ink.dispose();
    r.dispose();
    r.forceContextLoss?.();
    return out;
  }
}

// A colour made darker (f below 1) or lighter (above 1), as #hex.
function shadeOf(hex, f) {
  const c = new THREE.Color(hex);
  return '#' + (f < 1 ? c.multiplyScalar(f) : c.lerp(white, f - 1)).getHexString();
}

// A wall, along x and facing +z, `along` cells long (and a little longer, to close the corner): a
// plaster panel, a band of panelling below, a skirting board, a capping rail and a window with its
// frame and cross, all rounded and outlined.
// A wall along x, facing +z. With `window` (for a room whose decoration hangs no window of its own,
// js/models.js decor) it has one of its own in the middle: a frame, glass, a tree and a cloud outside.
export function wallParts(along, room, window = true) {
  const len = along + 0.4, w = room.wall, trim = room.trim, band = shadeOf(room.wall, 0.93);
  const wall = [
    { s: ['box', len, WALL_H, 0.16, 0.05], c: w, p: [0, WALL_H / 2, 0] },
    // The panelling and the rails run a hair past the plaster and past each other, so at the wall's
    // open end no two of their end faces lie in one plane (they would flicker as the room turns).
    { s: ['box', len + 0.01, 0.46, 0.2, 0.05], c: band, p: [0, 0.27, 0] },
    { s: ['box', len + 0.02, 0.1, 0.24, 0.04], c: trim, p: [0, 0.05, 0] },
    { s: ['box', len + 0.02, 0.07, 0.22, 0.03], c: shadeOf(trim, 1.25), p: [0, 0.52, 0] },
    { s: ['box', len + 0.02, 0.08, 0.24, 0.04], c: trim, p: [0, WALL_H, 0] },
  ];
  if (!window) return wall;
  return [
    ...wall,
    { s: ['box', Math.min(1.3, along * 0.36), 0.74, 0.22, 0.06], c: 'white', p: [0.1, 0.98, 0] },
    { s: ['box', Math.min(1.1, along * 0.3), 0.58, 0.23, 0.03], c: GLASS, p: [0.1, 0.98, 0] },
    // A tree and a cloud outside, painted on the glass: thin, so they show in front of the glass (its
    // face at 0.115) yet stay behind the bars (theirs at 0.12), and within the glass, off the frame.
    // The trunk is rounded like every outlined part (a sharp box's outline opens at its corners), and
    // stands an outline's width above the glass's foot, so its outline stays off the frame below.
    { s: ['ball', 0.15], c: '#52c75e', p: [0.1 + Math.min(1.1, along * 0.3) * 0.24, 0.88, 0.114], k: [1.3, 1.1, 0.036] },
    { s: ['box', 0.05, 0.13, 0.008, 0.004], c: '#b06a3b', p: [0.1 + Math.min(1.1, along * 0.3) * 0.24, 0.785, 0.1155] },
    { s: ['ball', 0.09], c: '#ffffff', p: [0.1 - Math.min(1.1, along * 0.3) * 0.34, 1.12, 0.114], k: [1.6, 0.7, 0.06] },
    // The cross's bars run a little past the glass into the frame, so their ends share no plane with its edges.
    { s: ['box', 0.05, 0.6, 0.24, 0.02], c: 'white', p: [0.1, 0.98, 0] },
    { s: ['box', Math.min(1.1, along * 0.3) + 0.02, 0.05, 0.24, 0.02], c: 'white', p: [0.1, 0.98, 0] },
  ];
}

// The wall's paper (the room's `pattern` in its `accent`, js/models.js ROOMS): flat shapes painted a
// hair in front of the plaster's face (0.08), between the rail over the panelling (0.555) and the
// capping rail (1.46), within the wall's own length (a piece past it would show at an open corner)
// and off the windows (`holes`, each [x0, x1, y0, y1] on the wall: by default the wall's own window,
// wallParts). Along x, facing +z, as wallParts; null for a room with none.
export const PAPER = { y0: 0.575, y1: 1.44, z: 0.084 };
export function windowHole(along) {
  const w = Math.min(1.3, along * 0.36) / 2 + 0.04;
  return [0.1 - w, 0.1 + w, 0.98 - 0.41, 0.98 + 0.41];
}
export function paper(along, room, holes = [windowHole(along)]) {
  const kind = room.pattern;
  if (!kind || !room.accent) return null;
  const { y0, y1, z } = PAPER, half = along / 2 - 0.02;
  const pos = [], idx = [];
  // A rectangle (cut to the paper) or a disc of radius r, unless it would touch a window.
  const shape = (x0, x1, ya, yb, r = 0) => {
    x0 = Math.max(x0, -half); x1 = Math.min(x1, half); ya = Math.max(ya, y0); yb = Math.min(yb, y1);
    if (x1 - x0 < 0.01 || yb - ya < 0.01) return;
    for (const h of holes) if (x1 > h[0] && x0 < h[1] && yb > h[2] && ya < h[3]) return;
    const base = pos.length / 3;
    if (!r) {
      pos.push(x0, ya, z, x1, ya, z, x1, yb, z, x0, yb, z);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      return;
    }
    const cx = (x0 + x1) / 2, cy = (ya + yb) / 2, n = 10;
    pos.push(cx, cy, z);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z); }
    for (let i = 0; i < n; i++) idx.push(base, base + 1 + i, base + 1 + (i + 1) % n);
  };
  const H = y1 - y0;
  if (kind === 'stripes') for (let x = -half; x < half; x += 0.32) shape(x + 0.1, x + 0.22, y0, y1);
  else if (kind === 'planks') for (let x = -half + 0.26; x < half; x += 0.26) shape(x - 0.014, x + 0.014, y0, y1);
  else if (kind === 'dots') {
    const rows = Math.max(2, Math.round(H / 0.29));
    for (let j = 0; j < rows; j++) {
      const cy = y0 + (j + 0.5) * H / rows;
      for (let x = -half + (j % 2 ? 0.3 : 0.15); x < half - 0.06; x += 0.3) shape(x - 0.055, x + 0.055, cy - 0.055, cy + 0.055, 0.055);
    }
  } else if (kind === 'tiles' || kind === 'bricks') {
    const [bw, bh, gap] = kind === 'tiles' ? [0.28, 0.28, 0.035] : [0.36, 0.15, 0.035];
    const rows = Math.max(2, Math.round(H / (bh + gap)));
    const rh = H / rows;
    for (let j = 0; j < rows; j++) {
      const off = kind === 'bricks' && j % 2 ? bw / 2 : 0;
      for (let x = -half - off; x < half; x += bw + gap) shape(x + gap / 2, x + bw + gap / 2, y0 + j * rh + gap / 2, y0 + (j + 1) * rh - gap / 2);
    }
  } else return null;
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(), count = pos.length / 3, c = new THREE.Color(room.accent);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(count).fill([0, 0, 1]).flat(), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(count).fill([c.r, c.g, c.b]).flat(), 3));
  g.setIndex(idx);
  return g;
}
