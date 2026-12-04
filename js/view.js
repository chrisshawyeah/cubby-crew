// The camera's framing, as plain numbers, so the tests can check what the screen shows without a
// browser (js/render.js uses it to frame the room).
import { heightOf, thingBox, MARGIN } from './models.js';
import { rest } from './rest.js';

export const PITCH = 0.98;   // how far the camera looks down, in radians (about 56 degrees)
export const WALL_H = 1.5;   // wall height, in floor cells
export const LIFT = (WALL_H * 0.5 - 0.3) * 0.5; // how high above the floor the camera aims
export const V = 1 / 5;      // the unit things' heights are counted in (js/models.js heightOf), a fifth of a floor cell
export const MIN_TAP = 44;   // the smallest a floor cell may be under a finger (the phone), in pixels across, at the start view
export const MIN_CLICK = 24; // ... and under a mouse (a laptop): the smallest target WCAG 2.2 allows (2.5.8)
export const MAX_ZOOM = 2.5; // how far in the player may zoom, as a share of the start view's zoom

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

// How many pixels one floor cell is across, with the room framed whole (`size` is what is framed:
// the whole floor, outer(grid)).
export const cellPixels = (w, h, size, top) => w / (2 * frame(w, h, size, top).halfW);

// The whole floor: the play floor (the level's grid) and the margin round it, where the walls stand.
export const outer = ([W, D]) => [W + 2 * MARGIN, D + 2 * MARGIN];

// How far above the camera's aim the far corner of the walls shows, for a whole floor of `size`:
// the top of their capping rail (0.04 above WALL_H), its outer side 0.22 out from the floor's edge
// (the wall's 0.1 gap and half the rail's depth), and the outline (`ink`, js/toon.js OUTLINE) round it.
export function wallReach([W, D], ink) {
  return Math.hypot(W / 2 + 0.22 + ink, D / 2 + 0.22 + ink) * Math.sin(PITCH) + (WALL_H + 0.04 + ink - LIFT) * Math.cos(PITCH);
}

// The zoom the room starts at, as a multiple of the whole room's: 1 (whole) when every floor cell
// is at least `least` pixels across that way, else just enough that one is.
export const startZoom = (w, h, grid, top, least) => Math.max(1, least / cellPixels(w, h, outer(grid), top));
