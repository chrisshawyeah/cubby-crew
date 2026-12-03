// How long a frame takes in the biggest room at a phone's size, with the busy paths running: plays a
// level in headless Chromium at 390 x 844 (two device pixels a CSS pixel, as the game draws on a
// phone), its frames driven one by one (60 a second of game time, however slow the machine draws, as
// Blockers' tools/frames.mjs does), and times each frame twice: its JavaScript alone (the camera's
// move for that frame and every requestAnimationFrame callback: the 3D room and the effects layer),
// and that plus waiting for both canvases to be drawn (WebGL's finish() and a read of one pixel of the
// effects canvas). Meanwhile, every frame the view moves as a finger would move it: panning and
// zooming when the page has a camera that does (tools/playwright.mjs, __kit.view), else turning the
// room (today's one-finger drag); every few frames it taps a free thing at the pixel the stage shows
// it at (one that fits a cubby first, so the room goes on rather than filling the basket), and now
// and then it lights the lamp. A room that is won or stuck starts again. The taps and lamp run
// between frames, as a finger's events do; their own time is printed apart, and so is every timer
// callback's (work a page puts off with setTimeout, such as a lamp that thinks after a frame).
// Fails (exit code 1) when the busy frames' p95 JS time is over 4 ms or the page throws.
// Run: ~/.rpb-worktrees/cubby17-chrome.sh node tools/frames.mjs [level=12] [frames=600]
import { session, PHONE, KIT, roomDrawn } from './playwright.mjs';

const LEVEL = Number(process.argv[2] || 12), FRAMES = Number(process.argv[3] || 600);
const BUDGET_P95 = 4; // ms of JavaScript a busy frame, at the 95th percentile
if (!Number.isInteger(LEVEL) || LEVEL < 1 || !Number.isInteger(FRAMES) || FRAMES < 30) {
  console.error('usage: node tools/frames.mjs [level=12] [frames=600]');
  process.exit(2);
}

let bad = 0, fail = false;
await session(async ({ browser, url }) => {
  const context = await browser.newContext({ ...PHONE, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', e => { console.log('page error:', e.message); bad++; });
  page.on('console', m => { if (m.type() === 'error') console.log('console error:', m.text()); });
  await page.addInitScript(KIT);
  await page.addInitScript(() => {
    // Every lesson learnt, so the tests' frames are the game's, not the first visit's lines.
    try { localStorage.setItem('cubby-crew.taught', JSON.stringify({ basket: 1, lamp: 1, tongs: 1, slot: 1, undo: 1 })); } catch { /* none */ }
    const queue = [], wall = performance.now.bind(performance);
    let t = 0, base = 0;
    window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
    window.cancelAnimationFrame = () => {};
    performance.now = () => (base || (base = wall())) + t;
    window.__js = []; window.__drawn = []; window.__finish = [];
    // Work put off to a timer (the lamp thinks in a setTimeout after a frame) runs between frames,
    // on the page's one thread all the same: each timer callback is timed too.
    const later = window.setTimeout.bind(window);
    window.__timers = [];
    window.setTimeout = (fn, ms, ...a) => later(typeof fn !== 'function' ? fn : (...b) => {
      const t0 = wall();
      try { return fn(...b); } finally { window.__timers.push(wall() - t0); }
    }, ms, ...a);
    window.__move = null; // the camera's move for a frame, set by the check below
    window.__frame = ms => {
      if (!base) base = wall();
      t += ms;
      const t0 = wall();
      window.__move?.(t / 1000);
      for (const cb of queue.splice(0)) cb(base + t);
      const t1 = wall();
      const room = document.getElementById('room');
      const gl = room.getContext('webgl2') || room.getContext('webgl');
      gl?.finish();
      window.__finish.push(wall() - t1); // the 3D room's part of the wait (the rest is the effects layer's)
      document.getElementById('fx')?.getContext('2d')?.getImageData(0, 0, 1, 1);
      window.__js.push(t1 - t0);
      window.__drawn.push(wall() - t0);
    };
  });
  await page.goto(`${url}?level=${LEVEL}`);
  await roomDrawn(page, LEVEL, { manual: true });
  // The camera's move each frame: a slow figure of eight and a zoom that breathes between the whole
  // room and the stage's highest zoom (2.5 when it does not say), when the page can; else a slow
  // turn, as a finger dragging across the room does today.
  const how = await page.evaluate(() => {
    const v = window.__kit.view();
    if (v.pan || v.zoom) {
      let last = null;
      window.__move = s => {
        if (v.zoom) { const hi = v.zMax || 2.5; window.__kit.zoom((1 + hi) / 2 - (hi - 1) / 2 * Math.cos(s * 0.9)); }
        if (v.pan) {
          const p = { x: 60 * Math.sin(s * 1.3), y: 40 * Math.sin(s * 2.6) };
          if (last) window.__kit.pan(p.x - last.x, p.y - last.y);
          last = p;
        }
      };
      return `pan ${v.pan ? 'yes' : 'no'}, zoom ${v.zoom ? `yes, 1 to ${(v.zMax || 2.5).toFixed(2)} (1 = the whole room)` : 'no'}`;
    }
    const s = window.cubby.stage;
    if (typeof s.turn === 'function') { window.__move = () => s.turn(0.004); return 'no pan or zoom here: turning the room'; }
    return 'no camera moves found';
  });
  const frames = k => page.evaluate(k => { for (let i = 0; i < k; i++) window.__frame(1000 / 60); }, k);
  // The level's start: the room lands (and whatever the start shows).
  await frames(60);
  const start = await page.evaluate(() => ({ js: window.__js.splice(0), drawn: window.__drawn.splice(0), finish: window.__finish.splice(0) }));

  // One pick: a free thing that fits an open cubby first, else one the basket has room for; tapped
  // where the stage shows it, through the page's own tap (as the pointerup handler calls it).
  // The rules come from the page's own js/logic.js (the same module the page plays with).
  await page.evaluate(async () => { window.__logic = await import(new URL('js/logic.js', document.baseURI).href); });
  const pick = () => page.evaluate(() => {
    const c = window.cubby, st = c.game.st, L = window.__logic;
    if (c.mode !== 'play') return { again: c.mode };
    const free = c.freeThings();
    const fitsNow = id => (L.fits ? L.fits(st, id) : false);
    const order = [...free.filter(fitsNow), ...free.filter(id => !fitsNow(id))];
    for (const id of order) {
      const p = window.__kit.target(id);
      if (!p.ok) continue;
      c.tap(p.x, p.y);
      return { took: c.game.st !== st };
    }
    return { took: false };
  });
  const lampNow = () => page.evaluate(() => { const b = document.getElementById('lamp'); if (b && !b.disabled) b.click(); });
  let picks = 0, lamps = 0, restarts = 0;
  const tapMs = [], events = new Map(); // busy frame number -> what ran just before it
  for (let done = 0; done < FRAMES; done += 10) {
    if (done % 120 === 60) { const t0 = Date.now(); await lampNow(); lamps++; tapMs.push(Date.now() - t0); events.set(done, `lamp ${Date.now() - t0} ms`); }
    else if (done % 20 === 0) {
      const t0 = Date.now();
      const r = await pick();
      if (r.again) { await page.evaluate(n => window.cubby.start(n, { fresh: true }), LEVEL); restarts++; }
      else if (r.took) { picks++; tapMs.push(Date.now() - t0); events.set(done, `tap ${Date.now() - t0} ms`); }
    }
    await frames(10);
  }
  await page.waitForTimeout(50); // timers the last frames set off have run
  const play = await page.evaluate(() => ({ js: window.__js.splice(0), drawn: window.__drawn.splice(0), finish: window.__finish.splice(0), timers: window.__timers.splice(0), mode: window.cubby.mode, tidy: window.cubby.game.st.tidy, total: window.cubby.total() }));
  const sorted = a => a.slice().sort((x, y) => x - y);
  const at = (s, q) => s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0;
  const stats = ms => {
    const s = sorted(ms);
    return { p50: at(s, 0.5), p95: at(s, 0.95), max: at(s, 1), over16: ms.filter(v => v > 16).length, mean: s.reduce((a, b) => a + b, 0) / Math.max(1, s.length) };
  };
  const line = (name, ms) => {
    const r = stats(ms);
    return `  ${name.padEnd(11)} p50 ${r.p50.toFixed(2)} p95 ${r.p95.toFixed(2)} max ${r.max.toFixed(1)} mean ${r.mean.toFixed(2)} ms, ${r.over16} of ${ms.length} over 16 ms`;
  };
  const things = await page.evaluate(() => window.cubby.total());
  console.log(`level ${LEVEL} (${things} things), 390x844 at 2x, ${play.js.length} busy frames; camera: ${how}`);
  console.log(`  ${picks} picks, ${lamps} lamp presses, ${restarts} restarts; at the end ${play.tidy}/${play.total} put away (${play.mode})`);
  console.log(line('start JS', start.js));
  console.log(line('start drawn', start.drawn));
  console.log(line('busy JS', play.js));
  console.log(line('busy drawn', play.drawn));
  const tp = stats(tapMs);
  console.log(`  a tap or lamp press, between frames (round trip from node): p50 ${tp.p50} p95 ${tp.p95} max ${tp.max} ms`);
  // Timer callbacks between frames (setTimeout: the lamp's thinking, the game's own delays): a long
  // one holds the page as a long frame would, so the slowest are shown.
  const tm = stats(play.timers);
  console.log(`  timer callbacks between frames: ${play.timers.length}, p95 ${tm.p95.toFixed(1)} max ${tm.max.toFixed(1)} ms, ${tm.over16} over 16 ms`);
  // The slowest busy frames, and what ran between frames just before each (a tap or the lamp).
  const worst = play.drawn.map((d, i) => [i, d]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`  slowest busy frames: ${worst.map(([i, d]) => `#${i} JS ${play.js[i].toFixed(1)} drawn ${d.toFixed(1)} ms (3D finish ${play.finish[i].toFixed(1)})${events.has(i) ? ` (just after a ${events.get(i)})` : ''}`).join('; ')}`);
  const p95 = stats(play.js).p95;
  if (p95 > BUDGET_P95) { console.log(`FAIL: busy p95 JS ${p95.toFixed(2)} ms is over ${BUDGET_P95} ms`); fail = true; }
});
if (bad) console.log(`FAIL: ${bad} page error(s)`);
process.exitCode = bad || fail ? 1 : 0;
