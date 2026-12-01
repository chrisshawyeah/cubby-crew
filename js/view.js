// The camera's framing, as plain numbers, so the tests can check what the screen shows without a
// browser (js/render.js uses it to frame the room).
import { heightOf, thingVoxels } from './models.js';

export const PITCH = 0.98;   // how far the camera looks down, in radians (about 56 degrees)
export const WALL_H = 1.5;   // wall height, in floor cells
export const LIFT = (WALL_H * 0.5 - 0.3) * 0.5; // how high above the floor the camera aims
export const V = 1 / 5;      // a voxel, as a part of a floor cell: a thing (5 across) fills its cell
export const MIN_TAP = 44;   // the smallest a thing may be under a finger (the phone), in pixels across

// How far above the camera's aim a freshly dealt room's highest cube shows, in world units, at the
// turn that lifts it most (when its corner points straight away from the camera).
export function reach(level) {
  const [W, D] = level.grid, top = [];
  let most = 0;
  for (const t of level.things) {
    let y0 = 0;
    for (const j of level.under[t.id]) y0 = Math.max(y0, top[j]);
    top[t.id] = y0 + heightOf(t.kind) * V;
    const cx = t.x / 2 + 0.5 - W / 2, cz = t.z / 2 + 0.5 - D / 2;
    for (const [x, y, z] of thingVoxels(t.kind, t.look, t.turn)) for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
      const far = Math.hypot(cx + (x + dx) * V, cz + (z + dz) * V);
      most = Math.max(most, far * Math.sin(PITCH) + (y0 + (y + 1) * V - LIFT) * Math.cos(PITCH));
    }
  }
  return most;
}

// Half the width and half the height of the view, in world units, for a canvas of w by h pixels and
// a floor of W by D cells. The room is framed as wide as its floor is at its widest turn (seen from
// a corner), so it never changes size while it turns; the slab's lip may run a little past the edge.
// It is framed as tall as its walls, or as its highest stack when that reaches higher (`top`, from
// reach()), so a tall pile at the back never runs off the top on a wide, short screen.
export function frame(w, h, [W, D], top = 0) {
  const diag = Math.hypot(W, D) + 0.3;
  const tall = diag * Math.sin(PITCH) + WALL_H * Math.cos(PITCH) + 0.4;
  const aspect = w / h;
  let halfW = diag / 2, halfH = Math.max(tall / 2, top + 0.1);
  if (halfW / halfH > aspect) halfH = halfW / aspect; else halfW = halfH * aspect;
  return { halfW, halfH };
}

// How many pixels one floor cell is across.
export const cellPixels = (w, h, grid, top) => w / (2 * frame(w, h, grid, top).halfW);
