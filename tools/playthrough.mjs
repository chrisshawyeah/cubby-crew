// Plays whole rooms to the end in the real page, with real taps, and checks the win card shows.
// For each level: opens it fresh on a phone-sized page (390 x 844, touch, one device pixel a CSS
// pixel for speed), gets a winning line from the page's own planner (js/logic.js needs(), run in the
// page on the very room it dealt), and plays it: each pick is a touch tap at the pixel where the
// stage shows that thing (its pointOf), after checking a tap there takes that very thing (on the
// room's canvas, not under a bar, and the stage's thingAt finds it). A thing that cannot be tapped
// where it is gets the view moved first: the camera's focus or pan when the page has them
// (tools/playwright.mjs __kit), else a drag across the room, as a finger would. Tongs and +1 are
// tapped on their buttons, or on the Basket full card when it is up (it comes a moment after the
// basket fills with nothing that fits). Between taps it waits for the room to stop moving.
// When the planner finds no win within its budget, it plays on step by step: a free thing that fits
// an open cubby, else one for the next cubby, else one of a kind already waiting, else +1, else the
// tongs on a thing that fits, asking the planner again every few picks (a smaller room solves
// sooner) and following its line once it finds one.
// Prints per level: won or not, picks, helpers, view moves, seconds. Exit code 1 when a level is
// not won or the page throws.
//   node tools/playthrough.mjs [levels: 1-12 (default) | 1,2 | 5] [--limit=200000] [--laptop]
// Run: ~/.rpb-worktrees/cubby17-chrome.sh node tools/playthrough.mjs 1,2
import { session, PHONE, LAPTOP, KIT, roomDrawn } from './playwright.mjs';

const pos = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const spec = pos[0] || '1-12';
const LEVELS = spec.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(spec.split('-').map(Number)) : spec.split(',').map(Number);
const LIMIT = Number(flags.limit || 200000);
const LAPTOP_MODE = !!flags.laptop;
if (!LEVELS.length || !LEVELS.every(n => Number.isInteger(n) && n >= 1) || !(LIMIT > 0) || Object.keys(flags).some(k => !['limit', 'laptop'].includes(k))) {
  console.error('usage: node tools/playthrough.mjs [1-12 | 1,2 | 5] [--limit=200000] [--laptop]');
  process.exit(2);
}

let bad = 0;
const rows = [];

// Waits until nothing in the room moves (at most `ms`), then a beat for the pictures in flight.
async function settle(page, ms = 3000, beat = 60) {
  const end = Date.now() + ms;
  while (Date.now() < end && !(await page.evaluate(() => window.__kit.still()))) await page.waitForTimeout(40);
  if (beat) await page.waitForTimeout(beat);
}

// In the page: the planner's line from the board as it stands, or null (none found in `limit`).
const PLAN = ([limit, whole]) => {
  const c = window.cubby, L = window.__logic, g = c.game;
  if (whole && g.moves.length === 0) {
    const r = L.needs(g.level, limit);
    return r ? { line: r.line, sure: r.sure } : null;
  }
  const r = L.solve(g.st, { tongs: g.left('tongs'), slot: g.left('slot'), limit });
  return r.win ? { line: r.line, sure: !r.gaveUp } : null;
};

// In the page: one pick when the planner has no line, as a careful player picks.
const STEP = () => {
  const c = window.cubby, L = window.__logic, g = c.game, st = g.st;
  const free = L.freeThings(st), full = L.basketFull(st);
  const kind = id => st.level.things[id].kind;
  const fit = free.find(id => L.fits(st, id));
  if (fit !== undefined) return { id: fit };
  if (!full) {
    const nx = L.upNext(st);
    const soon = nx && free.find(id => kind(id) === nx.kind);
    if (soon !== undefined && soon !== null) return { id: soon };
    const waiting = new Set(st.basket.map(kind)); // the basket holds ids
    const same = free.find(id => waiting.has(kind(id)));
    if (same !== undefined) return { id: same };
    if (free.length) return { id: free[0] };
  }
  if (g.left('slot') > 0) return { slot: true };
  if (g.left('tongs') > 0) {
    const any = st.level.things.find(t => !free.includes(t.id) && L.fits(st, t.id) && L.canPick(st, t.id, { tongs: true }).ok);
    if (any) return { id: any.id, tongs: true };
  }
  return null;
};

await session(async ({ browser, url }) => {
  for (const n of LEVELS) {
    const t0 = Date.now();
    const device = LAPTOP_MODE ? { ...LAPTOP, deviceScaleFactor: 1 } : { ...PHONE, deviceScaleFactor: 1 };
    const context = await browser.newContext(device);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); bad++; });
    await page.addInitScript(KIT);
    const row = { level: n, won: false, picks: 0, helpers: '', viewMoves: 0, plan: '', why: '' };
    try {
      await page.goto(`${url}?level=${n}`);
      await roomDrawn(page, n);
      await page.evaluate(async () => { window.__logic = await import(new URL('js/logic.js', document.baseURI).href); });
      const view = await page.evaluate(() => window.__kit.view());
      const things = await page.evaluate(() => window.cubby.total());
      const tp = Date.now();
      let plan = await page.evaluate(PLAN, [LIMIT, true]);
      row.plan = plan ? `planner ${plan.line.length} moves in ${((Date.now() - tp) / 1000).toFixed(1)} s` : `planner found none in ${((Date.now() - tp) / 1000).toFixed(1)} s; step by step`;
      let line = plan ? plan.line.slice() : [];
      let sinceAsk = 0;
      const tapAt = async (x, y) => { if (LAPTOP_MODE) await page.mouse.click(x, y); else await page.touchscreen.tap(x, y); };
      const button = async id => { const b = await page.locator(`#${id}`).boundingBox(); if (!b) throw new Error(`no #${id} button`); await tapAt(b.x + b.width / 2, b.y + b.height / 2); };
      // Brings thing `id` to where a tap takes it; returns its pixel, or throws saying why not.
      const reach = async id => {
        let t = await page.evaluate(id => window.__kit.target(id), id);
        for (let k = 0; !t.ok && k < 8; k++) {
          row.viewMoves++;
          if (view.focus && k === 0) await page.evaluate(id => window.__kit.focus(id), id);
          else if (view.pan) {
            const vw = await page.evaluate(() => { const r = document.getElementById('room').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            const dx = vw.x - t.x, dy = vw.y - t.y, s = k % 2 ? -1 : 1; // which way pan moves the room is the page's; both are tried
            await page.evaluate(([dx, dy]) => window.__kit.pan(dx, dy), [s * dx, s * dy]);
          } else {
            // A finger dragging across the room (today it turns the room; a panning camera moves it).
            const r = await page.locator('#room').boundingBox();
            const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
            await page.mouse.move(cx, cy); await page.mouse.down();
            for (let s = 1; s <= 6; s++) await page.mouse.move(cx + s * 15, cy);
            await page.mouse.up();
          }
          await settle(page, 1500, 30);
          t = await page.evaluate(id => window.__kit.target(id), id);
        }
        if (!t.ok) throw new Error(`thing ${id} cannot be tapped (${t.why}) at ${t.x},${t.y}`);
        return t;
      };
      // A choice on the Basket full card ('+1 slot', 'Tongs'), tapped as a player taps it.
      const option = async text => {
        const b = await page.locator('#card-opts button.opt', { hasText: text }).first().boundingBox().catch(() => null);
        if (!b) throw new Error(`the Basket full card has no '${text}'`);
        await tapAt(b.x + b.width / 2, b.y + b.height / 2);
      };
      for (let guard = 0; guard < things * 3 + 20; guard++) {
        // Stuck (the basket full, nothing free fits): the Basket full card comes a moment later and
        // the room behind it takes no taps, so wait for it (unless the tongs are in hand: no card).
        await page.waitForFunction(() => {
          const c = window.cubby;
          return c.mode !== 'play' || !window.__logic.stuck(c.game.st) || document.body.classList.contains('tongs-on');
        }, null, { timeout: 3000, polling: 50 }).catch(() => {});
        const mode = await page.evaluate(() => window.cubby.mode);
        if (mode !== 'play' && mode !== 'stuck') break;
        if (!line.length) {
          // No line: ask the planner again every 5 picks (with a smaller budget), else pick by hand.
          if (sinceAsk >= 5) {
            sinceAsk = 0;
            plan = await page.evaluate(PLAN, [Math.min(LIMIT, 20000), false]);
            if (plan) { line = plan.line.slice(); row.plan += `; then a line of ${line.length} found`; }
          }
          if (!line.length) {
            const m = await page.evaluate(STEP);
            if (!m) { row.why = 'no pick left (the basket full, no +1 or tongs to use)'; break; }
            line = [m]; sinceAsk++;
          }
        }
        const move = line.shift();
        const before = await page.evaluate(() => window.cubby.game.moves.length);
        let t = null;
        const onCard = mode === 'stuck';
        if (move.slot) { if (onCard) await option('+1 slot'); else await button('slot'); }
        else {
          if (move.tongs) { if (onCard) await option('Tongs'); else await button('tongs'); }
          else if (onCard) throw new Error(`the Basket full card is up and the next move is a plain pick of ${move.id}`);
          if (onCard) await settle(page, 1500, 60);
          t = await reach(move.id);
          await tapAt(t.x, t.y);
        }
        const last = await page.evaluate(() => { const g = window.cubby.game; return { n: g.moves.length, m: g.moves[g.moves.length - 1] }; });
        if (last.n !== before + 1 || (!move.slot && last.m.id !== move.id)) {
          // What is at that point now, to say why the tap went elsewhere.
          const now = t && await page.evaluate(([id, x, y]) => {
            const s = window.cubby.stage, top = document.elementFromPoint(x, y);
            return { target: window.__kit.target(id), thingAt: s.thingAt(x, y, document.body.classList.contains('tongs-on')), top: top ? top.id || top.className || top.tagName : null, zoom: s.zoom, glide: s.glideDur ? `${s.glideT}/${s.glideDur}` : null, focus: document.activeElement?.id || null };
          }, [move.id, t.x, t.y]);
          throw new Error(`the tap for ${JSON.stringify(move)} at ${t ? `${t.x},${t.y}` : 'its button'} did not take it (moves ${before} -> ${last.n}, last ${JSON.stringify(last.m)})${now ? `; now there: ${JSON.stringify(now)}` : ''}`);
        }
        row.picks++;
        await settle(page);
      }
      // The win card: Room tidy! (or Every room is tidy!) once the last pictures land.
      const card = await page.waitForFunction(() => {
        const v = document.getElementById('card-veil'), h = document.getElementById('card-title');
        return v && !v.hidden && /tidy/i.test(h?.textContent || '') ? h.textContent : false;
      }, null, { timeout: 8000, polling: 100 }).then(h => h.jsonValue()).catch(() => null);
      const end = await page.evaluate(() => { const g = window.cubby.game; return { mode: window.cubby.mode, tidy: g.st.tidy, total: window.cubby.total(), tongs: g.st.used.tongs, slot: g.st.used.slot }; });
      row.won = !!card && end.mode === 'won';
      row.helpers = `tongs ${end.tongs}, +1 ${end.slot}`;
      if (!row.won) row.why = `${row.why ? row.why + ': ' : ''}${end.tidy}/${end.total} put away, mode ${end.mode}, ${card ? 'card' : 'no win card'}`;
      else row.card = card;
      row.camera = view.pan || view.zoom || view.focus ? `focus ${view.focus ? 'yes' : 'no'}, pan ${view.pan ? 'yes' : 'no'}` : 'no camera API';
    } catch (e) {
      row.why = e.message.split('\n')[0];
    } finally {
      await context.close();
    }
    if (errors.length) row.why += ` page errors: ${errors.slice(0, 3).join(' | ')}`;
    row.seconds = (Date.now() - t0) / 1000;
    rows.push(row);
    if (!row.won) bad++;
    console.log(`L${String(n).padStart(2)} ${row.won ? 'WON ' : 'LOST'} ${String(row.picks).padStart(3)} moves  ${row.seconds.toFixed(1).padStart(6)} s  helpers: ${row.helpers || '-'}  view moves ${row.viewMoves}  (${row.plan}${row.camera ? '; ' + row.camera : ''})${row.why ? '  WHY: ' + row.why : ''}`);
  }
});
const wins = rows.filter(r => r.won).length;
console.log(`${wins} of ${rows.length} rooms won${wins ? `, the win card shown for ${wins === rows.length ? 'each' : 'each won one'}` : ''}`);
process.exitCode = bad ? 1 : 0;
