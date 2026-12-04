// Plays whole rooms to the end in the real page, with real taps, and checks the win card shows.
// For each level: opens it fresh on a phone-sized page (390 x 844, touch, one device pixel a CSS
// pixel for speed), gets a winning line from the page's own planner (js/logic.js solve(), run in the
// page on the very room it dealt, with no helpers: the levels are made to need none), and plays it:
// each pick is a touch tap at the pixel where the
// stage shows that thing (its pointOf), after checking a tap there takes that very thing (on the
// room's canvas, not under a bar, and the stage's thingAt finds it). A thing that cannot be tapped
// where it is gets the view moved first: the camera's focus or pan when the page has them
// (tools/playwright.mjs __kit), else a drag across the room, as a finger would. Between taps it
// waits for the room to stop moving.
// When the planner finds no win within its budget, it plays on step by step as the lamp would pick
// (a free thing that fits an open cubby, else one for the next cubby), else one of a kind already
// waiting, asking the planner again every few picks (a smaller room solves sooner) and following its
// line once it finds one. A planner that searches to the end and finds no win proves the room lost
// from there: the level FAILS then.
// A level FAILS when it ever reaches Basket full (stuck: the basket full and nothing free fits; the
// card comes a moment later) or uses a helper, as well as when it is not won.
// --helpers: the old way instead, for a room that is meant to need them: the planner's line may use
// +1 and the tongs (js/logic.js needs()), and stuck, it takes them on the Basket full card or their
// buttons as a player does; a level then passes when the win card shows.
// Prints per level: won yes/no, moves, helpers used, times stuck, view moves, seconds. Exit code 1
// when a level fails or the page throws.
//   node tools/playthrough.mjs [levels: 1-12 (default) | 1,2 | 5] [--limit=200000] [--laptop] [--helpers]
// Run: ~/.rpb-worktrees/cubby17-chrome.sh node tools/playthrough.mjs 1-6
import { session, PHONE, LAPTOP, KIT, roomDrawn } from './playwright.mjs';

const pos = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const spec = pos[0] || '1-12';
const LEVELS = spec.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(spec.split('-').map(Number)) : spec.split(',').map(Number);
const LIMIT = Number(flags.limit || 200000);
const LAPTOP_MODE = !!flags.laptop;
const HELPERS = !!flags.helpers; // off: no +1 or tongs, and Basket full fails the level
if (!LEVELS.length || !LEVELS.every(n => Number.isInteger(n) && n >= 1) || !(LIMIT > 0) || Object.keys(flags).some(k => !['limit', 'laptop', 'helpers'].includes(k))) {
  console.error('usage: node tools/playthrough.mjs [1-12 | 1,2 | 5] [--limit=200000] [--laptop] [--helpers]');
  process.exit(2);
}

let bad = 0;
const rows = [];

// Waits until nothing in the room moves (at most `ms`), then a beat for the pictures in flight.
// Says whether it came to rest.
async function settle(page, ms = 3000, beat = 60) {
  const end = Date.now() + ms;
  let still;
  while (!(still = await page.evaluate(() => window.__kit.still())) && Date.now() < end) await page.waitForTimeout(40);
  if (beat) await page.waitForTimeout(beat);
  return still;
}

// In the page: the planner's line from the board as it stands: { line } or { line: null, lost }
// (none found in `limit`; lost: it searched to the end, so there is none). Without helpers unless
// `helpers`; then at the start the fewest the level needs (needs()), later those left.
const PLAN = ([limit, whole, helpers]) => {
  const c = window.cubby, L = window.__logic, g = c.game;
  if (helpers && whole && g.moves.length === 0) {
    const r = L.needs(g.level, limit);
    return { line: r ? r.line : null, lost: false };
  }
  const r = L.solve(g.st, helpers ? { tongs: g.left('tongs'), slot: g.left('slot'), limit } : { tongs: 0, slot: 0, limit });
  return { line: r.win ? r.line : null, lost: !r.win && !r.gaveUp };
};

// In the page: one pick when the planner has no line, as a careful player picks (helpers only with
// `helpers`).
const STEP = helpers => {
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
  if (!helpers) return null;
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
    const row = { level: n, won: false, picks: 0, helpers: '', used: 0, stuck: 0, viewMoves: 0, plan: '', why: '' };
    try {
      await page.goto(`${url}?level=${n}`);
      await roomDrawn(page, n);
      await page.evaluate(async () => { window.__logic = await import(new URL('js/logic.js', document.baseURI).href); });
      const view = await page.evaluate(() => window.__kit.view());
      const things = await page.evaluate(() => window.cubby.total());
      const tp = Date.now();
      let plan = await page.evaluate(PLAN, [LIMIT, true, HELPERS]);
      const took = `${((Date.now() - tp) / 1000).toFixed(1)} s`;
      row.plan = plan.line ? `planner ${plan.line.length} moves in ${took}` : plan.lost ? `planner proves no win in ${took}` : `planner found none in ${took}; step by step`;
      let line = plan.line ? plan.line.slice() : [];
      let sinceAsk = 0, wasStuck = false;
      if (plan.lost) throw new Error(`the planner proves no win from the start${HELPERS ? '' : ' without helpers'}`);
      const tapAt = async (x, y) => { if (LAPTOP_MODE) await page.mouse.click(x, y); else await page.touchscreen.tap(x, y); };
      const button = async id => { const b = await page.locator(`#${id}`).boundingBox(); if (!b) throw new Error(`no #${id} button`); await tapAt(b.x + b.width / 2, b.y + b.height / 2); };
      // Brings thing `id` to where a tap takes it; returns its pixel, or throws saying why not. The
      // pixel is taken only once the room and the camera are at rest (a camera gliding to a thing
      // takes 0.34 s of frames, which on a loaded box is seconds), so the tap lands where it was aimed.
      const STILL_MS = 10000;
      const reach = async id => {
        await settle(page, STILL_MS, 0);
        let t = await page.evaluate(id => window.__kit.target(id), id);
        let turns = 0;
        for (let k = 0; !t.ok && k < 12; k++) {
          row.viewMoves++;
          if (k > 0 && turns < 3 && /^a tap there takes \d/.test(t.why) && await page.locator('#turn').isVisible()) {
            // Another thing stands in front of this one from this side, and a pan does not move it
            // out of the way (the camera looks straight on): a player turns the room with the turn
            // button, a quarter turn at a time, and looks for the thing again.
            turns++;
            await button('turn');
            if (!(await settle(page, STILL_MS, 30))) throw new Error(`the view was still moving ${STILL_MS / 1000} s after a turn`);
            if (view.focus) await page.evaluate(id => window.__kit.focus(id), id);
          } else if (view.focus && k === 0) await page.evaluate(id => window.__kit.focus(id), id);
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
          if (!(await settle(page, STILL_MS, 30))) throw new Error(`the view was still moving ${STILL_MS / 1000} s after a view move`);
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
        const { mode, stuck } = await page.evaluate(() => ({ mode: window.cubby.mode, stuck: window.__logic.stuck(window.cubby.game.st) }));
        if (mode !== 'play' && mode !== 'stuck') break;
        // Each time the room gets stuck counts; without --helpers the first one fails the level.
        if (stuck && !wasStuck) {
          row.stuck++;
          if (!HELPERS) { row.why = `reached Basket full after ${row.picks} moves${mode === 'stuck' ? ' (the card shown)' : ''}`; break; }
        }
        wasStuck = stuck;
        if (!line.length) {
          // No line: ask the planner again every 5 picks (with a smaller budget), else pick by hand.
          if (sinceAsk >= 5) {
            sinceAsk = 0;
            plan = await page.evaluate(PLAN, [Math.min(LIMIT, 20000), false, HELPERS]);
            if (plan.line) { line = plan.line.slice(); row.plan += `; then a line of ${line.length} found`; }
            else if (plan.lost) { row.why = `the planner proves no win from here${HELPERS ? '' : ' without helpers'} (after ${row.picks} moves)`; break; }
          }
          if (!line.length) {
            const m = await page.evaluate(STEP, HELPERS);
            if (!m) { row.why = HELPERS ? 'no pick left (the basket full, no +1 or tongs to use)' : 'no pick left without a helper'; break; }
            line = [m]; sinceAsk++;
          }
        }
        if (!HELPERS && (line[0].slot || line[0].tongs)) throw new Error(`the next move ${JSON.stringify(line[0])} is a helper, and --helpers is off`);
        const move = line.shift();
        const before = await page.evaluate(() => window.cubby.game.moves.length);
        let t = null;
        const onCard = mode === 'stuck';
        if (move.slot) { if (onCard) await option('+1 slot'); else await button('slot'); }
        else {
          if (move.tongs) { if (onCard) await option('Tongs'); else await button('tongs'); }
          else if (onCard) throw new Error(`the Basket full card is up and the next move is a plain pick of ${move.id}`);
          if (onCard) await settle(page, STILL_MS, 60);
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
      row.used = end.tongs + end.slot;
      row.helpers = `tongs ${end.tongs}, +1 ${end.slot}`;
      row.won = !!card && end.mode === 'won';
      // Passing: won; without --helpers also no helper used and never stuck.
      row.pass = row.won && (HELPERS || (row.used === 0 && row.stuck === 0));
      if (!row.pass) row.why = `${row.why ? row.why + ': ' : ''}${end.tidy}/${end.total} put away, mode ${end.mode}, ${card ? 'win card' : 'no win card'}`;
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
    if (!row.pass) bad++;
    console.log(`L${String(n).padStart(2)} ${row.pass ? 'PASS  ' : 'FAILED'}  won ${row.won ? 'yes' : 'no '}  moves ${String(row.picks).padStart(3)}  helpers ${row.used}${row.helpers ? ` (${row.helpers})` : ''}  stuck ${row.stuck}  ${row.seconds.toFixed(1).padStart(6)} s  view moves ${row.viewMoves}  (${row.plan}${row.camera ? '; ' + row.camera : ''})${row.why ? '  WHY: ' + row.why : ''}`);
  }
});
const wins = rows.filter(r => r.won).length, passed = rows.filter(r => r.pass).length;
console.log(`${passed} of ${rows.length} levels passed (${wins} won, the win card shown for each won one)${HELPERS ? ', helpers allowed (--helpers)' : ', no helpers allowed: a level fails on Basket full or a helper'}`);
process.exitCode = bad ? 1 : 0;
