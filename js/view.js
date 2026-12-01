// The camera's framing, as plain numbers, so the tests can check what the screen shows without a
// browser (js/render.js uses it to frame the room).
export const PITCH = 0.98;   // how far the camera looks down, in radians (about 56 degrees)
export const WALL_H = 1.5;   // wall height, in floor cells
export const MIN_TAP = 44;   // the smallest a thing may be on the screen, in pixels across

// Half the width and half the height of the view, in world units, for a canvas of w by h pixels and
// a floor of W by D cells. The room is framed as wide as its floor is at its widest turn (seen from
// a corner), so it never changes size while it turns; the slab's lip may run a little past the edge.
export function frame(w, h, [W, D]) {
  const diag = Math.hypot(W, D) + 0.3;
  const tall = diag * Math.sin(PITCH) + WALL_H * Math.cos(PITCH) + 0.4;
  const aspect = w / h;
  let halfW = diag / 2, halfH = tall / 2;
  if (halfW / halfH > aspect) halfH = halfW / aspect; else halfW = halfH * aspect;
  return { halfW, halfH };
}

// How many pixels one floor cell (and so one thing, which fills its cell) is across.
export const cellPixels = (w, h, grid) => w / (2 * frame(w, h, grid).halfW);
