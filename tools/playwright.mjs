// Playwright for the browser checks, from one place: the repo's own node_modules (npm i --no-save
// playwright), else ~/code, else ~/code/designjourneys (which has one). When none is there it says
// so, instead of each check failing later on a missing chromium. Also what every check shares: the
// WebGL flags (swiftshader, so a box with no GPU draws), a browser and server that close on every way
// out, and a small kit put into the page (window.__kit) that finds the camera's pan and zoom, if the
// page has them, and says whether a point on the screen would take a given thing.
//   import { chromium, session } from './playwright.mjs';
//   await session(async ({ browser, url }) => { ... });
// Headless Chromium on the shared box runs only through the team's wrapper:
//   ~/.rpb-worktrees/cubby17-chrome.sh node tools/<check>.mjs ...
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { serve } from './serve.mjs';

const req = from => { try { return createRequire(from)('playwright'); } catch { return null; } };
const home = homedir();
const found = req(new URL('../package.json', import.meta.url)) || req(home + '/code/package.json') || req(home + '/code/designjourneys/package.json');
if (!found) throw new Error('Playwright is missing: install it in this repo (npm i --no-save playwright) or in ~/code or ~/code/designjourneys');
export const { chromium } = found;

export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// A server and a browser for `run`, both closed however it ends: a throw, a return, or a signal
// (the wrapper's timeout sends SIGTERM; Ctrl-C sends SIGINT).
export async function session(run, { root } = {}) {
  const { url, close } = await serve(root ? { root } : {});
  let browser = null, closing = null;
  const shut = () => (closing ||= Promise.allSettled([browser?.close(), close()]));
  const onSignal = sig => { shut().finally(() => process.exit(sig === 'SIGINT' ? 130 : 143)); };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    browser = await chromium.launch({ args: GL_ARGS });
    return await run({ browser, url });
  } finally {
    await shut();
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
}

// A phone (390 x 844 CSS pixels, touch) and a laptop window, as the checks use them.
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
export const LAPTOP = { viewport: { width: 1280, height: 800 } };

// Waits until the room is drawn: the 3D stage has arrived and drawn the level the page is on, and
// two frames have gone by (so the picture on the screen is that level's, not a blank canvas).
// With `manual` (rAF driven by hand, tools/frames.mjs) it does not wait for frames.
export async function roomDrawn(page, level, { timeout = 120000, manual = false } = {}) {
  await page.waitForFunction(n => {
    const c = window.cubby;
    return !!(c && c.stage && c.level === n && c.game && (c.stage.level ?? true));
  }, level, { timeout, polling: 100 });
  if (!manual) await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
}

// The kit put into the page before it loads (page.addInitScript(KIT)). Everything is looked up when
// it is used, so a page whose camera or stage changes keeps working:
//   __kit.view()          { pan, zoom, reset, focus }: which camera moves the page offers (by name,
//                         on window.cubby.view, else on the stage), each true or false
//   __kit.pan(dx, dy)     moves the view by that many screen pixels (as a finger dragging it would)
//   __kit.zoom(z)         zooms to z (1 = the whole room; bigger is closer)
//   __kit.reset()         back to the whole room
//   __kit.focus(id)       brings a thing into the middle of the view
//   __kit.target(id)      { x, y, ok, why }: the pixel a finger would tap to take thing `id`, and
//                         whether a tap there takes it now (on the room's canvas, not under a bar or
//                         card, and the stage's own thingAt finds that very thing there)
//   __kit.still()         true when nothing in the room is moving (things falling, a shake)
// The names it looks for, the first one found wins: pan: pan, panBy; zoom: zoomTo, setZoom, zoom
// (or zoomBy, times the zoom now or being glided to); reset: reset, whole, fit; focus: focus, show,
// reveal, centre, center, else panTo(x, z) to the thing's spot on the floor. A page with none of them
// just gets false for each, and the checks go on without.
export const KIT = () => {
  const api = () => {
    const c = window.cubby;
    const cands = [c?.view, c?.camera, c?.stage?.view, c?.stage].filter(Boolean);
    const find = names => {
      for (const o of cands) for (const k of names) if (typeof o[k] === 'function') return { o, k };
      return null;
    };
    return {
      pan: find(['pan', 'panBy']),
      zoomTo: find(['zoomTo', 'setZoom', 'zoom']),
      zoomBy: find(['zoomBy']),
      reset: find(['reset', 'whole']) || (c?.view ? find(['fit']) : null),
      focus: find(['focus', 'show', 'reveal', 'centre', 'center']),
      panTo: find(['panTo']),
    };
  };
  const call = (f, ...a) => { if (!f) return false; f.o[f.k](...a); return true; };
  window.__kit = {
    view() { const a = api(); return { pan: !!a.pan, zoom: !!(a.zoomTo || a.zoomBy), reset: !!a.reset, focus: !!(a.focus || a.panTo) }; },
    pan(dx, dy) { return call(api().pan, dx, dy); },
    zoom(z) {
      const a = api();
      if (a.zoomTo) return call(a.zoomTo, z);
      if (a.zoomBy) {
        // Relative: by the zoom it is on its way to (a glide under way) or at now.
        const o = a.zoomBy.o, now = Number(o.glideT < o.glideDur ? o.toZoom : o.zoom) || 1;
        return call(a.zoomBy, z / now);
      }
      return false;
    },
    reset() { return call(api().reset); },
    focus(id) {
      const a = api();
      if (a.focus) return call(a.focus, id);
      // A camera that glides to a spot on the floor (panTo(x, z), the stage's own floor units).
      const s = window.cubby?.stage, t = s?.level?.things?.[id];
      if (a.panTo && t && typeof s.cellX === 'function') return call(a.panTo, s.cellX(t), s.cellZ(t));
      return false;
    },
    target(id) {
      const s = window.cubby?.stage;
      if (!s) return { x: 0, y: 0, ok: false, why: 'no stage' };
      const p = s.pointOf ? s.pointOf(id) : s.screenOf(id);
      const x = Math.round(p.x), y = Math.round(p.y);
      if (!(x >= 0 && y >= 0 && x < innerWidth && y < innerHeight)) return { x, y, ok: false, why: 'off screen' };
      const top = document.elementFromPoint(x, y);
      if (!top || top.id !== 'room') return { x, y, ok: false, why: `under ${top ? (top.id || top.className || top.tagName) : 'nothing'}` };
      const tongs = document.body.classList.contains('tongs-on');
      const at = s.thingAt(x, y, tongs);
      return at === id ? { x, y, ok: true } : { x, y, ok: false, why: `a tap there takes ${at}` };
    },
    still() {
      const s = window.cubby?.stage;
      if (!s) return false;
      if (typeof s.still === 'function') return !!s.still();
      if (typeof s.busy === 'function') return !s.busy();
      if (s.shakes?.size) return false;
      if (s.glideT < s.glideDur) return false; // the camera gliding to a view
      if (Array.isArray(s.y) && Array.isArray(s.runs) && s.level) {
        for (const t of s.level.things) if (!s.gone?.[t.id] && s.runs[t.id] && s.y[t.id] > s.runs[t.id].rest + 1e-4) return false;
      }
      return true;
    },
  };
};
