// The camera's framing, as plain numbers, so the tests can check what the screen shows without a
// browser (js/render.js uses it to frame the room).
import { thingBox } from './models.js';
import { rest } from './rest.js';

export const PITCH = 0.98;   // how far the camera looks down, in radians (about 56 degrees)
export const WALL_H = 1.5;   // wall height, in floor cells
export const LIFT = (WALL_H * 0.5 - 0.3) * 0.5; // how high above the floor the camera aims
export const V = 1 / 5;      // the unit things' heights are counted in (js/models.js heightOf), a fifth of a floor cell
export const MIN_TAP = 44;   // the smallest a thing may be under a finger (the phone), in pixels across

// How far above the camera's aim a freshly dealt room's highest point shows, in world units, at the
// turn that lifts it most (when its corner points straight away from the camera). Each thing counts
// as the box its model fills (js/models.js, thingBox) at its own turn, resting where js/rest.js
// rests it on the things under it.
export function reach(level) {
  const [W, D] = level.grid, ys = rest(level, () => true);
  let most = 0;
  for (const t of level.things) {
    const y0 = ys[t.id];
    const cx = t.x / 2 + 0.5 - W / 2, cz = t.z / 2 + 0.5 - D / 2;
    const b = thingBox(t.kind, t.turn);
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) {
      const far = Math.hypot(cx + x, cz + z);
      most = Math.max(most, far * Math.sin(PITCH) + (y0 + b.y1 - LIFT) * Math.cos(PITCH));
    }
  }
  return most;
}

// Half the width and half the height of the view, in world units, for a canvas of w by h pixels and
// a floor of W by D cells. The room is framed as wide as its floor is at its widest turn (seen from
// a corner), so it never changes size while it turns; the slab's lip may run a little past the edge.
// It is framed as tall as `top`, the highest point it shows above the camera's aim (js/render.js
// setLevel: its highest stack, from reach(), or the far corner of its walls where that is higher), so
// neither a tall pile at the back nor the walls run off the top on a wide, short screen.
export function frame(w, h, [W, D], top) {
  const diag = Math.hypot(W, D) + 0.3;
  const aspect = w / h;
  let halfW = diag / 2, halfH = top + 0.1;
  if (halfW / halfH > aspect) halfH = halfW / aspect; else halfW = halfH * aspect;
  return { halfW, halfH };
}

// How many pixels one floor cell is across.
export const cellPixels = (w, h, grid, top) => w / (2 * frame(w, h, grid, top).halfW);
