// Screenshots of chosen rooms as a player sees them, to look at by eye: each level on a phone
// (390 x 844, three device pixels a CSS pixel, touch) and a laptop window (1280 x 800 at 2x), taken
// once the room has drawn and stopped moving, then once more mid-game after a few real taps (free
// things that fit a cubby first, tapped at the pixel the stage shows them at). Each shot is a fresh
// visit (nothing kept from the last), so the first room shows its first lesson line as a player sees it.
//   --levels=1,12     which levels (default 1 and 12)
//   --label=NAME      the folder's name under /tmp/cubby17-shots/ (default: the commit, short)
//   --out=DIR         another folder instead
//   --picks=N         taps before the mid-game shot (default 6; 0 for none)
//   --zoomed-out      the whole room in view first (when the page has a camera that zooms; it says
//                     when it has none, and the view is then the only one there is)
//   --zoom=Z          zoomed to Z first (1 = the whole room), when the page can
// Run: ~/.rpb-worktrees/cubby17-chrome.sh node tools/shots.mjs --levels=1,12 --label=base
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { session, PHONE, LAPTOP, KIT, roomDrawn } from './playwright.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([a-z-]+)(?:=(.*))?$/); if (!m) { console.error(`shots: not a flag: ${a}`); process.exit(2); } return [m[1], m[2] ?? true]; }));
const known = ['levels', 'label', 'out', 'picks', 'zoomed-out', 'zoom'];
for (const k of Object.keys(args)) if (!known.includes(k)) { console.error(`shots: unknown flag --${k} (flags: ${known.map(f => '--' + f).join(' ')})`); process.exit(2); }
const LEVELS = String(args.levels || '1,12').split(',').map(Number);
const PICKS = args.picks === undefined ? 6 : Number(args.picks);
const ZOOM = args.zoom === undefined ? null : Number(args.zoom);
if (!LEVELS.every(n => Number.isInteger(n) && n >= 1) || !(Number.isInteger(PICKS) && PICKS >= 0) || (ZOOM !== null && !(ZOOM > 0))) {
  console.error('usage: node tools/shots.mjs [--levels=1,12] [--label=NAME | --out=DIR] [--picks=6] [--zoomed-out] [--zoom=Z]');
  process.exit(2);
}
let label = args.label;
if (!label) { try { label = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' }).trim(); } catch { label = 'now'; } }
const OUT = args.out || `/tmp/cubby17-shots/${label}`;
await mkdir(OUT, { recursive: true });

const DEVICES = [['phone', { ...PHONE, deviceScaleFactor: 3 }], ['laptop', { ...LAPTOP, deviceScaleFactor: 2 }]];
let bad = 0;
const pad = n => String(n).padStart(2, '0');

// Waits until nothing in the room moves and the pictures in flight have landed (at most `ms`).
async function settle(page, ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end && !(await page.evaluate(() => window.__kit.still()))) await page.waitForTimeout(80);
  await page.waitForTimeout(900); // a picture flies 0.42 s, a full cubby leaves in 0.32 s (js/main.js)
}

await session(async ({ browser, url }) => {
  for (const n of LEVELS) {
    for (const [name, device] of DEVICES) {
      const context = await browser.newContext(device);
      const page = await context.newPage();
      page.on('pageerror', e => { console.log(`L${n} ${name}: page error: ${e.message}`); bad++; });
      await page.addInitScript(KIT);
      try {
        await page.goto(`${url}?level=${n}`);
        await roomDrawn(page, n);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 10000 }).catch(() => {});
        const view = await page.evaluate(() => window.__kit.view());
        let note = '';
        if (args['zoomed-out']) {
          const ok = await page.evaluate(() => window.__kit.reset() || window.__kit.zoom(1));
          note = ok ? ' (zoomed out)' : ' (no camera zoom here: the whole room is the only view)';
        }
        if (ZOOM !== null) {
          const ok = await page.evaluate(z => window.__kit.zoom(z), ZOOM);
          note += ok ? ` (zoom ${ZOOM})` : ' (no camera zoom here)';
        }
        await settle(page);
        const first = `${OUT}/L${pad(n)}-${name}.png`;
        await page.screenshot({ path: first });
        let mid = '';
        if (PICKS > 0) {
          let took = 0;
          await page.evaluate(async () => { window.__logic = await import(new URL('js/logic.js', document.baseURI).href); });
          for (let k = 0; k < PICKS; k++) {
            const p = await page.evaluate(() => {
              const c = window.cubby, st = c.game.st, L = window.__logic;
              if (c.mode !== 'play') return null;
              const free = c.freeThings();
              const order = [...free.filter(id => L.fits(st, id)), ...free.filter(id => !L.fits(st, id))];
              for (const id of order) { const t = window.__kit.target(id); if (t.ok) return t; }
              return null;
            });
            if (!p) break;
            if (name === 'phone') await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
            took++;
            await settle(page, 2000);
          }
          mid = `${OUT}/L${pad(n)}-${name}-mid.png`;
          await page.screenshot({ path: mid });
          mid = `, after ${took} picks ${mid}`;
        }
        const cam = view.pan || view.zoom ? `camera: pan ${view.pan ? 'yes' : 'no'}, zoom ${view.zoom ? 'yes' : 'no'}` : 'camera: no pan or zoom';
        console.log(`L${n} ${name}${note}: ${first}${mid} (${cam})`);
      } catch (e) {
        console.log(`L${n} ${name}: FAILED ${e.message.split('\n')[0]}`);
        bad++;
      } finally {
        await context.close();
      }
    }
  }
});
process.exitCode = bad ? 1 : 0;
