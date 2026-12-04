// The game on the page: the shelf, the room, the basket and the helpers, the cards for a win and
// for running out of room, the page of all rooms, and what the browser keeps. Every rule comes from
// js/logic.js; this file only shows it and passes taps on.
import { LEVELS } from './levels.js';
import { deal, Game, levelPrint, canPick, stuck, won, upNext, total, freeThings, fits, free } from './logic.js';
import { KINDS } from './models.js';
import { Fx } from './fx.js';
import { Sound, Buzz } from './audio.js';

const KEY = 'cubby-crew.';
const FLY = 0.42;          // seconds a thing's picture takes to reach its cubby or the basket
const LEAVE = 320;         // ms a full cubby takes to be carried off
const LESSON_MS = 2600;    // how long a lesson line stays

// What the browser keeps, with a copy in memory so a visit with storage blocked still plays. The
// copy is read first: once storage is full, what it still holds is older than what was set since.
const memory = {};
const store = {
  get(k) { if (Object.hasOwn(memory, k)) return memory[k]; try { const v = localStorage.getItem(KEY + k); if (v !== null) return JSON.parse(v); } catch { /* blocked or broken */ } return null; },
  set(k, v) { memory[k] = v; try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* full or blocked: memory keeps it */ } },
  del(k) { delete memory[k]; try { localStorage.removeItem(KEY + k); } catch { /* blocked */ } },
};

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const STAR = '<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';
const BUILD = document.querySelector('meta[name="build"]')?.content || 'dev';

const sound = new Sound();
const buzz = new Buzz($('buzz')?.parentElement);
const fx = new Fx($('fx'));
let stage = null;            // the 3D room, once three.js has arrived (js/render.js)
const pics = {};             // kind -> picture (data URL), drawn by the stage
const imgs = {};             // kind -> Image, for the flying pictures

let progress = sane(store.get('progress'));
let n = 1, spec = null, level = null, game = null, print = '';
let mode = 'play';           // 'play', 'won' or 'stuck'
let tongsOn = false;
let redrawAt = 0, redrawTimer = 0;
let drawn = 0;               // goes up each time the page jumps to the board as it stands (undo, +1, a new room)
let taught = store.get('taught');
// Lessons are kept as an object; anything else found in storage is not ours and starts afresh.
if (!taught || typeof taught !== 'object' || Array.isArray(taught)) taught = {};
// The furthest room reached is a room's number, or one past the last once that is tidy; anything
// else found in storage is not ours and starts afresh (it would lock rooms, or open them all).
const reachedSaved = store.get('reached');
if (!(Number.isInteger(reachedSaved) && reachedSaved >= 1 && reachedSaved <= LEVELS.length + 1)) store.del('reached');

function sane(p) {
  // Each room once: a room listed twice would count twice towards every room being tidy.
  const ok = a => Array.isArray(a) ? [...new Set(a.filter(x => Number.isInteger(x) && x >= 1 && x <= LEVELS.length))] : [];
  return { cleared: ok(p?.cleared), clean: ok(p?.clean) };
}
const clamp = v => Math.min(LEVELS.length, Math.max(1, Math.round(Number(v) || 1)));
// A room is open when it is the first, when the one before it is tidy, or when it was played before.
const isOpen = k => k === 1 || progress.cleared.includes(k - 1) || progress.cleared.includes(k) || k <= (store.get('reached') || 1);

// ---- a level ---------------------------------------------------------------------------------

function startLevel(num, { fresh = false } = {}) {
  n = clamp(num);
  spec = LEVELS[n - 1];
  level = deal(spec);
  print = levelPrint(level);
  let note = '';
  const saved = fresh ? null : store.get(`game.${n}`);
  game = saved ? Game.restore(level, saved, print) : null;
  if (saved && !game) { note = 'Room changed. Started again.'; store.del(`game.${n}`); }
  if (game && won(game.st)) game = null;
  game ||= new Game(level);
  store.set('at', n);
  store.set('reached', Math.max(n, store.get('reached') || 1));
  mode = 'play';
  tongsOn = false;
  lampDrop();
  document.body.classList.remove('tongs-on');
  closeCard();
  if (stage) { stage.setLevel(level, spec, game.st); paint(); }
  drawAll(true);
  if (note) say(note, LESSON_MS);
  else teachStart();
  const was = drawn;
  if (stuck(game.st)) setTimeout(() => { if (was === drawn) showStuck(); }, 300);
}

function save() {
  // An untouched room keeps no save (one would read as a changed room after an update).
  if (mode === 'won' || !(game.moves.length || game.undos || game.lamps)) return;
  store.set(`game.${n}`, game.save(print));
}

// ---- drawing the page ------------------------------------------------------------------------

function drawAll(instant = false) {
  clearTimeout(redrawTimer);
  redrawAt = 0;
  // Drawn at once, the board as it stands: the steps still queued to show earlier picks (a full
  // cubby carried off, things pulled from the basket, the lamp's rings and light, the win, the
  // pictures in flight, the praise and name tags still up) no longer apply.
  if (instant) { drawn++; fx.cancel(); lit(); stage?.clearGlow(); document.querySelectorAll('.praise, .nametag').forEach(e => e.remove()); }
  drawTop();
  drawShelf(instant);
  drawBasket();
  drawTools();
}

// Redraw when the pictures in flight have landed (the latest wins).
function redrawSoon(ms) {
  const at = performance.now() + ms;
  if (at <= redrawAt) return;
  redrawAt = at;
  clearTimeout(redrawTimer);
  redrawTimer = setTimeout(() => drawAll(), ms);
}

function drawTop() {
  const st = game.st;
  $('level-name').textContent = `Level ${n}`;
  // What is left to put away: the things in the room and in the basket.
  const left = total(st) - st.tidy;
  $('level-sub').textContent = `${spec.name} · ${left} ${left === 1 ? 'thing' : 'things'} left`;
  $('progress').style.width = `${(100 * st.tidy) / total(st)}%`;
  $('hard').hidden = !spec.hard;
  $('again').setAttribute('aria-label', `Level ${n}, ${spec.name}${spec.hard ? ', a hard room' : ''}, ${left} of ${total(st)} things left. Start this room again`);
}

function picture(kind, cls = '') {
  return pics[kind] ? `<img class="${cls}" src="${pics[kind]}" alt="">` : `<img class="${cls}" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==">`;
}

function drawShelf(instant, st = game.st) {
  const shelf = $('shelf');
  // Four open cubbies (and the next) take narrower crates (css/game.css).
  shelf.dataset.open = st.spots.length;
  const old = [...shelf.querySelectorAll('.crate:not(.next)')];
  const frag = [];
  st.spots.forEach((c, s) => {
    const prev = old[s];
    const q = c ? c.q : -1;
    let e = prev && Number(prev.dataset.q) === q ? prev : null;
    if (!e) {
      e = el('div', 'crate' + (instant ? '' : ' enter'));
      e.dataset.q = q;
    } else e.classList.remove('enter'); // it slid in already: put back on the shelf below, it would slide in again
    e.classList.remove('leave');
    if (!c) {
      e.className = 'crate empty';
      e.innerHTML = '';
      e.setAttribute('aria-label', 'Empty: no more cubbies');
    } else {
      const { kind, size } = level.queue[c.q];
      e.style.background = KINDS[kind].crate;
      e.dataset.kind = kind;
      e.innerHTML = `<span class="label">${KINDS[kind].name}</span>${picture(kind)}<span class="dots">${Array.from({ length: size }, (_, k) => `<i class="${k < c.n ? 'on' : ''}"></i>`).join('')}</span><span class="n">${c.n}/${size}</span>`;
      e.setAttribute('aria-label', `${KINDS[kind].name} cubby, ${c.n} of ${size}`);
    }
    e.dataset.spot = s;
    frag.push(e);
  });
  const nx = upNext(st);
  const next = el('div', 'crate next');
  if (nx) {
    next.style.background = KINDS[nx.kind].crate;
    next.innerHTML = `<span class="label">Next</span>${picture(nx.kind)}<span class="n">${KINDS[nx.kind].name}</span>`;
    next.setAttribute('aria-label', `Next cubby: ${KINDS[nx.kind].name}`);
  } else {
    next.classList.add('empty');
    next.innerHTML = '<span class="label">Next</span><span class="n">none</span>';
    next.setAttribute('aria-label', 'No more cubbies in line');
  }
  // Cubbies kept are left where they stand: taken out and put back, one bouncing would bounce again.
  for (const e of [...shelf.children]) if (!frag.includes(e)) e.remove();
  frag.forEach((e, i) => { if (shelf.children[i] !== e) shelf.insertBefore(e, shelf.children[i] ?? null); });
  shelf.append(next);
}

function drawBasket(st = game.st) {
  const b = $('basket');
  const slots = [];
  for (let i = 0; i < st.slots; i++) {
    const id = st.basket[i];
    const s = el('div', 'slot' + (i >= level.basket ? ' extra' : ''));
    s.dataset.i = i;
    if (id !== undefined) { s.dataset.id = id; s.innerHTML = picture(level.things[id].kind); s.setAttribute('aria-label', KINDS[level.things[id].kind].name.replace(/s$/, '')); }
    slots.push(s);
  }
  b.replaceChildren(...slots);
  b.classList.toggle('full', st.basket.length >= st.slots && mode === 'stuck');
  b.setAttribute('aria-label', `Basket, ${st.basket.length} of ${st.slots}`);
  // The basket's margins, padding and border (css/game.css .basket), then the gaps between its slots:
  // eight slots (seven and +1) close up a little to fit a phone of 360 pixels.
  const gap = st.slots >= 8 ? 4 : 5;
  b.style.gap = `${gap}px`;
  const w = Math.min(46, Math.floor((Math.min(window.innerWidth, 520) - 20 - 14 - 6 - (st.slots - 1) * gap) / st.slots));
  document.documentElement.style.setProperty('--slot', `${Math.max(34, w)}px`);
  // A name tag still up goes with its thing: along as the basket closes up, out of sight while a cubby
  // filling ahead of it is still being shown (the basket is drawn as that step left it), and away once
  // a cubby has taken its thing.
  document.querySelectorAll('.nametag').forEach(e => {
    const id = Number(e.dataset.id), i = st.basket.indexOf(id);
    if (!game.st.basket.includes(id)) return e.remove();
    e.hidden = i < 0;
    if (i >= 0) tagAt(e, slotRect(i));
  });
}

function drawTools() {
  // No helpers before the 3D room arrives, or when it cannot: a lamp would be spent with nothing to light.
  const st = game.st, playing = mode !== 'won' && !!stage;
  // Stuck with the Basket full card on its way: the lamp and the tongs wait for it (it offers what helps).
  const due = mode === 'play' && !tongsOn && stuck(st);
  const set = (name, left, can) => {
    $(`${name}-n`).textContent = left;
    $(name).disabled = !(playing && can && left > 0);
  };
  set('lamp', game.left('lamp'), !won(st) && !due);
  set('undo', game.left('undo'), game.moves.length > 0);
  set('tongs', game.left('tongs'), !won(st) && !due);
  set('slot', game.left('slot'), !won(st));
  $('tongs').setAttribute('aria-pressed', String(tongsOn));
}

// ---- lessons ---------------------------------------------------------------------------------

let sayTimer = 0;
function say(text, ms = 0, warn = false) {
  const c = $('coach');
  clearTimeout(sayTimer);
  if (!text) { c.hidden = true; return; }
  c.textContent = text;
  c.classList.toggle('warn', warn);
  c.hidden = false;
  if (ms) sayTimer = setTimeout(() => { c.hidden = true; teachStart(); }, ms);
}
function learnt(k) { taught[k] = 1; store.set('taught', taught); }

// The standing line for the board as it is, when nothing more pressing is said.
function teachStart() {
  if (mode !== 'play') return say('');
  const st = game.st;
  if (tongsOn) return say('Tongs: tap any thing, even one under others.');
  if (n === 1 && st.picks === 0) return say('Tap a thing on top of a pile. It hops into its cubby.');
  if (st.basket.length >= st.slots - 1 && st.basket.length > 0 && game.left('lamp') > 0 && !taught.lamp) return say('Basket nearly full. The lamp shows a safe pick.', 0, true);
  // A room that starts zoomed in has more than the screen shows.
  if (!taught.view && st.picks >= 1 && stage?.zStart > 1) return say(matchMedia('(pointer: coarse)').matches ? 'Drag to look round the room. Pinch to zoom.' : 'Drag to look round the room. Scroll to zoom.');
  say('');
}
// The player has moved the view: the line that teaches it is done with.
function looked() { if (!taught.view) { learnt('view'); if (!$('coach').classList.contains('warn')) teachStart(); } }

// ---- playing ---------------------------------------------------------------------------------

// A word of praise that pops over a cubby as it fills, each in its own colour, gone after about a
// second (css/game.css .praise). Our own words, taken in turn.
const PRAISE = [['Neat!', '#5fd36a'], ['Spotless!', '#ff9324'], ['So tidy!', '#ff73b2'], ['Sparkly!', '#3f86ff'], ['Lovely!', '#9d5cf6']];
let praised = 0;
function praise(p) {
  const [word, color] = PRAISE[praised++ % PRAISE.length];
  const e = el('div', 'praise', word);
  e.setAttribute('aria-hidden', 'true');
  e.style.left = `${Math.min(Math.max(p.x, 80), window.innerWidth - 80)}px`;
  e.style.top = `${p.y}px`;
  e.style.background = color;
  document.body.append(e);
  setTimeout(() => e.remove(), 1300);
}

// A little tag over a basket slot naming the cubby its thing (`id`) waits for, for about a second.
// It goes with its thing each time the basket is drawn (drawBasket()).
function nameTag(p, id) {
  const e = el('div', 'nametag', KINDS[level.things[id].kind].name);
  e.setAttribute('aria-hidden', 'true');
  e.dataset.id = id;
  tagAt(e, p);
  document.body.append(e);
  setTimeout(() => e.remove(), 1200);
}
// Kept on screen over an end slot (the widest name, Doughnuts, is about 90px wide as it pops).
function tagAt(e, p) {
  e.style.left = `${Math.min(Math.max(p.x, 48), window.innerWidth - 48)}px`;
  e.style.top = `${p.y}px`;
}

function crateRect(spot) {
  const c = $('shelf').querySelectorAll('.crate:not(.next)')[spot];
  const img = c?.querySelector('img') || c;
  const r = img ? img.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
function slotRect(i) {
  const s = $('basket').querySelectorAll('.slot')[i];
  const r = s ? s.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function tap(x, y) {
  if (mode !== 'play' || !stage) return;
  sound.unlock();
  const id = stage.thingAt(x, y, tongsOn);
  if (id < 0) return;
  const st = game.st;
  const check = canPick(st, id, { tongs: tongsOn });
  if (!check.ok) {
    sound.nope();
    stage.shake(id);
    if (check.why === 'covered') say('Something rests on it. Take what is on top first.', 1800);
    // A flash of red; the red of a Basket full card shown meanwhile stays.
    if (check.why === 'full') { say('Basket full. Pick something a cubby wants.', 2000, true); $('basket').classList.add('full'); setTimeout(() => { if (mode !== 'stuck') $('basket').classList.remove('full'); }, 450); }
    return;
  }
  const from = stage.screenOf(id);
  const before = game.st;
  const events = game.play({ id, tongs: tongsOn });
  if (!events) return;
  if (tongsOn) { tongsOn = false; document.body.classList.remove('tongs-on'); }
  // The lamp's glow and lit helper were for the board before this pick.
  stage.clearGlow();
  lit();
  buzz.tick();
  stage.sync(game.st);
  const shown = show(events, before, from);
  save();
  drawTop();
  drawTools();
  after(shown);
}

// Show what a pick did: the thing flies to its cubby or the basket; a full cubby is carried off and
// the next slides in, and what waited for it flies over from the basket. The page is redrawn from
// the board once the pictures land (the board itself has already moved on). Returns the ms it takes.
function show(events, before, from) {
  const was = drawn;
  let t = FLY * 1000;
  let basketIndex = before.basket.length;
  // One pick can fill cubby after cubby at one spot, each next in line taking enough from the basket
  // to fill too. Each fill is shown on its own cubby: `q` is the next cubby in line to open and
  // `inBasket` what the basket shows, step by step.
  let q = before.next, inBasket = before.basket;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.t === 'cubby') {
      const kind = level.things[ev.id].kind, spot = ev.spot;
      fx.fly(imgs[kind], from.x, from.y, () => crateRect(spot), {
        onEnd: () => {
          sound.tone(660 + 40 * Math.random(), 0.08, { type: 'triangle', vol: 0.14, slide: 1.4 });
          const c = $('shelf').querySelectorAll('.crate:not(.next)')[spot];
          c?.classList.remove('bump'); void c?.offsetWidth; c?.classList.add('bump');
          // Bounced once: a cubby put back on the shelf by a later redraw would bounce again.
          c?.addEventListener('animationend', () => c.classList.remove('bump'), { once: true });
        },
      });
      fx.ring(from.x, from.y, '#ffffff', 6, 26, 0.3, 3);
      redrawSoon(t);
    } else if (ev.t === 'basket') {
      const kind = level.things[ev.id].kind, k = basketIndex++;
      // Its slot as the basket is drawn: drawn already, or the first free one past things a cubby
      // filling meanwhile has yet to pull (its redraw is held till then).
      const at = () => { const s = [...$('basket').querySelectorAll('.slot')], i = s.findIndex(e => e.dataset.id === String(ev.id)); return i >= 0 ? i : Math.max(k, s.findIndex(e => !e.dataset.id)); };
      // No tag once a cubby opened by a later pick has taken the thing out of the basket again; a
      // redraw held meanwhile, it shows where it lands until then.
      fx.fly(imgs[kind], from.x, from.y, () => slotRect(at()), { onEnd: () => {
        sound.tone(300, 0.09, { vol: 0.16, slide: 1.3 });
        if (!game.st.basket.includes(ev.id)) return;
        const i = at(), s = $('basket').querySelectorAll('.slot')[i];
        if (s && !s.dataset.id) { s.dataset.id = ev.id; s.innerHTML = picture(kind); }
        nameTag(slotRect(i), ev.id);
      } });
      fx.ring(from.x, from.y, '#ffffff', 6, 22, 0.3, 3);
      redrawSoon(t);
    } else if (ev.t === 'filled') {
      // The cubby carried off: the one the thing went into, or the one the basket filled the step
      // before. Only that cubby is marked (a later pick may have drawn another at its spot).
      const spot = ev.spot, gone = q === before.next ? before.spots[spot].q : q - 1;
      // What the cubby that opens next takes out of the basket.
      const pulls = [];
      let j = i + 1;
      for (; j < events.length && events[j].t !== 'filled'; j++) if (events[j].t === 'pulled') pulls.push(events[j].id);
      setTimeout(() => {
        if (was !== drawn) return;
        const c = $('shelf').querySelectorAll('.crate:not(.next)')[spot];
        if (c && Number(c.dataset.q) === gone) { c.innerHTML = c.innerHTML.replace(/>\d+\/\d+</, '>Full<'); c.classList.add('leave'); }
        sound.done();
        const p = crateRect(spot);
        fx.poof(p.x, p.y, '#36c46f');
        praise(p);
      }, t);
      t += LEAVE;
      if (!pulls.length) { redrawSoon(t); continue; }
      // No redraw until the pulled things have left their slots: read where they sit, then redraw
      // (the new cubby slides in, the basket closes up) and fly them over. A redraw due later (for
      // an earlier pick still showing) is kept.
      const hold = performance.now() + t + 50;
      if (hold > redrawAt) { clearTimeout(redrawTimer); redrawAt = hold; }
      // The cubby that opened here is drawn as this pick left it, even once a later pick has moved
      // on past it (that pick carries it off in turn); the rest of the shelf as it stands. Another
      // fill after this one: the cubby that opened here fills too and is carried off in turn, so the
      // basket is drawn as it stands after this step, not as it ends.
      const sat = inBasket, left = inBasket.filter(id => !pulls.includes(id)), opened = { q, n: pulls.length }, last = j === events.length;
      q++; inBasket = left;
      setTimeout(() => {
        if (was !== drawn) return;
        const at = pulls.map(id => slotRect(sat.indexOf(id)));
        // What later picks put in the basket meanwhile stays at its end.
        const st = last ? game.st : { ...game.st, next: opened.q + 1, basket: [...left, ...game.st.basket.filter(id => !sat.includes(id))] };
        drawShelf(false, { ...st, spots: st.spots.map((c, s) => (s === spot ? opened : c)) });
        drawBasket(st);
        pulls.forEach((id, k) => fx.fly(imgs[level.things[id].kind], at[k].x, at[k].y, () => crateRect(spot), { dur: 0.36, onEnd: () => sound.pop() }));
        if (last) redrawSoon(420);
      }, t);
      t += 420;
    }
  }
  return t;
}

// `shown`: the ms the pick takes to show (from show()).
function after(shown) {
  const st = game.st;
  if (won(st)) return win(shown + 250);
  const was = drawn;
  if (stuck(st)) return setTimeout(() => { if (was === drawn && stuck(game.st) && mode === 'play') showStuck(); }, shown + 200);
  if (st.basket.length > 0 && !taught.basket) { learnt('basket'); return say('No open cubby wants it yet, so it waits in the basket.', LESSON_MS); }
  teachStart();
}

// The room is tidy: keep it at once, so a reload, a room switch or an undo before the cheer cannot
// lose it (a reload goes on to the next room), then cheer and offer the next room `wait` ms on,
// once the pictures in flight have landed.
function win(wait) {
  if (mode === 'won' || !won(game.st)) return;
  mode = 'won';
  const clean = game.clean;
  if (!progress.cleared.includes(n)) progress.cleared.push(n);
  if (clean && !progress.clean.includes(n)) progress.clean.push(n);
  store.set('progress', progress);
  store.del(`game.${n}`);
  store.set('reached', Math.max(n + 1, store.get('reached') || 1));
  store.set('at', Math.min(LEVELS.length, n + 1));
  say('');
  drawTools();
  const last = n === LEVELS.length;
  const all = progress.cleared.length === LEVELS.length;
  winCard = () => card(last && all ? 'Every room is tidy!' : 'Room tidy!',
    `${spec.name}, all ${total(game.st)} things put away.` + (clean ? ' No helpers used.' : ''),
    [
      ...(last ? [] : [{ text: 'Next room', go: true, run: () => startLevel(n + 1) }]),
      { text: 'All rooms', run: openRooms, go: last },
    ], clean ? `<div class="stars" role="img" aria-label="A star: tidied with no helpers">${STAR}</div>` : '');
  const was = drawn;
  // Gone to the room list meanwhile: no cheer behind it; the card shows once it closes (and is not
  // shown again here if it is up already).
  setTimeout(() => { if (was !== drawn || !$('rooms-page').hidden || !$('card-veil').hidden) return; fx.party(); sound.win(); winCard(); }, wait);
}
// The win card, kept to show once more back from the room list, without counting or cheering again.
let winCard = () => {};

function showStuck() {
  // Not with the tongs taken up (they are the way on), nor behind the room list (it comes on closing),
  // nor before the 3D room arrives (it shows then) or when it cannot (no helper can work on the room).
  if (mode !== 'play' || !stuck(game.st) || tongsOn || !$('rooms-page').hidden || !stage) return;
  mode = 'stuck';
  sound.jam();
  drawBasket();
  drawTools();
  say('');
  const st = game.st;
  const opts = [];
  if (game.canUndo()) opts.push({ text: `Undo (${game.left('undo')})`, run: () => { closeCard(); mode = 'play'; undo(); } });
  if (game.left('slot') > 0) opts.push({ text: '+1 slot', run: () => { closeCard(); mode = 'play'; widenBasket(); } });
  const grab = level.things.some(t => st.where[t.id] === 0 && !free(st, t.id) && fits(st, t.id));
  if (game.left('tongs') > 0 && grab) opts.push({ text: 'Tongs', run: () => { closeCard(); mode = 'play'; setTongs(true); } });
  opts.push({ text: 'Try again', go: true, run: () => restart() });
  card('Basket full', 'Nothing on top fits a cubby.', opts);
}

function card(title, text, opts, extra = '') {
  $('card-title').textContent = title;
  $('card-text').textContent = text;
  const box = $('card-opts');
  box.replaceChildren(...opts.map(o => {
    const b = el('button', 'opt' + (o.go ? ' go' : ''));
    b.textContent = o.text;
    b.addEventListener('click', () => { sound.unlock(); o.run(); });
    return b;
  }));
  const old = $('card').querySelector('.stars');
  old?.remove();
  if (extra) $('card-title').insertAdjacentHTML('afterend', extra);
  $('card-veil').hidden = false;
  // The room behind a card or the room list takes no focus and no keys.
  $('app').inert = true;
  box.querySelector('.go')?.focus({ preventScroll: true });
}
function closeCard() { $('card-veil').hidden = true; $('app').inert = !$('rooms-page').hidden; }

function restart() {
  store.del(`game.${n}`);
  startLevel(n, { fresh: true });
}

// ---- helpers ---------------------------------------------------------------------------------

function undo() {
  if (mode === 'won' || !stage || !game.canUndo()) return;
  game.undo();
  sound.undo();
  if (mode === 'stuck') { closeCard(); mode = 'play'; }
  stage?.sync(game.st, false);
  drawAll(true);
  save();
  if (stuck(game.st)) showStuck(); else teachStart();
}

function widenBasket() {
  if (mode === 'won' || game.left('slot') <= 0) return;
  game.play({ slot: true });
  sound.reveal();
  if (mode === 'stuck') { closeCard(); mode = 'play'; }
  drawAll(true);
  save();
  if (stuck(game.st)) showStuck(); else teachStart();
}

function setTongs(on) {
  if (on && game.left('tongs') <= 0) return;
  tongsOn = on;
  document.body.classList.toggle('tongs-on', on);
  // Taken up, the tongs the lamp lit are in hand: the light goes out, as +1's does once it is used.
  if (on) lit();
  drawTools();
  // Put down unused (say, chosen on the Basket full card), the board may still be stuck: then the
  // card comes back, as it does after +1.
  if (!on && stuck(game.st)) showStuck(); else teachStart();
}

// The lamp thinks before it lights (in a big room the pick takes a moment): its button shows so and
// a second press waits. The pick is for the board it was asked on: a move made meanwhile drops it
// unspent (press again). It is worked out off the page's thread by js/lamp.js where the game has
// that (Game.spendLamp), so the room keeps moving; else here, once the page has drawn the thinking.
let thinking = false;
function lamp() {
  if (mode !== 'play' || game.left('lamp') <= 0 || thinking) return;
  thinking = true;
  const b = $('lamp'), st = game.st;
  b.classList.add('thinking'); b.setAttribute('aria-busy', 'true');
  // `h` is the worker's answer; left out, the pick is worked out here.
  const done = (...h) => {
    thinking = false;
    b.classList.remove('thinking'); b.removeAttribute('aria-busy');
    if (mode === 'play' && game.st === st) lampNow(...h);
  };
  if (!askLamp(st, done)) requestAnimationFrame(() => setTimeout(done, 0));
}

// The worker (made on the first press): false once it has failed, and then the lamp works here.
let lampWorker = null, lampLevel = null, lampAsk = 0, lampWait = null;

// Another room or a fresh start: a pick still being worked out is for the board left behind, so it
// is dropped (its answer, when it comes, is let go) and the lamp can be pressed again at once.
function lampDrop() {
  if (!thinking) return;
  thinking = false; lampWait = null;
  const b = $('lamp'); b.classList.remove('thinking'); b.removeAttribute('aria-busy');
}
function askLamp(st, done) {
  if (lampWorker === false || typeof Worker !== 'function' || typeof game.spendLamp !== 'function') return false;
  try {
    if (!lampWorker) {
      lampWorker = new Worker(new URL('./lamp.js', import.meta.url), { type: 'module' });
      lampWorker.onmessage = e => {
        const m = e.data || {};
        if (!lampWait || m.ask !== lampWait.ask) return;
        const w = lampWait.done; lampWait = null;
        if (m.type === 'hint') w(m.hint); else w();
      };
      lampWorker.onerror = () => {
        lampWorker?.terminate?.(); lampWorker = false; lampLevel = null;
        const w = lampWait?.done; lampWait = null;
        w?.();
      };
    }
    if (lampLevel !== st.level) { lampWorker.postMessage({ type: 'level', level: st.level }); lampLevel = st.level; }
    const { level: _, ...board } = st;
    lampWait = { ask: ++lampAsk, done };
    lampWorker.postMessage({ type: 'hint', ask: lampAsk, board });
    return true;
  } catch {
    lampWorker?.terminate?.(); lampWorker = false; lampLevel = null; lampWait = null;
    return false;
  }
}

function lampNow(...answer) {
  // Worked out here (no worker, or it failed), a search that breaks lights nothing and spends nothing.
  let h = null;
  try { h = answer.length ? game.spendLamp(answer[0]) : game.useLamp(); } catch (err) { console.error(err); }
  if (!h) { sound.nope(); return say('Nothing to light here.', 1500); }
  learnt('lamp');
  sound.reveal();
  save();
  drawTools();
  if (h.slot) { lit('slot'); return say('The lamp says: take one more basket slot (+1).', LESSON_MS); }
  stage?.glow(h.id, 4);
  // Off the screen (zoomed in, panned away): the view glides to it.
  if (stage && !stage.shows(h.id, 40)) { const t = stage.level.things[h.id]; stage.panTo(stage.cellX(t), stage.cellZ(t)); }
  // Rings over it too, so it shows however small it is or wherever it hides, while the board is
  // the one it was lit on (a pick or an undo moves it on).
  const was = drawn, st = game.st;
  for (let k = 0; k < 6; k++) setTimeout(() => { if (was === drawn && stage && game.st === st) { const p = stage.pointOf(h.id); fx.ring(p.x, p.y, '#ffd23f', 10, 34, 0.55, 4); } }, k * 520);
  // Tongs already in hand: nothing to take up (lit, they would read as a tap that puts them down).
  if (h.tongs) { if (!tongsOn) lit('tongs'); return say('The lamp says: use the tongs on the glowing thing.', LESSON_MS); }
  // Not sure of a win: the pick may fit no open cubby yet, and then it waits in the basket.
  say(h.sure ? 'The lamp lights a safe pick.' : fits(game.st, h.id) ? 'The lamp lights one that fits a cubby.' : 'The lamp lights one for the next cubby. It waits in the basket.', 2200);
}

// The lamp lights the helper to use for 3 s, or none (`name` left out). One timer, so a lamp used
// again keeps its light the full time and a jump to another board puts the light out.
let litTimer = 0;
function lit(name) {
  clearTimeout(litTimer);
  for (const b of ['slot', 'tongs']) $(b).classList.toggle('lit', b === name);
  if (name) litTimer = setTimeout(lit, 3000);
}

// ---- all rooms -------------------------------------------------------------------------------

// Chris's other games, a card each under the rooms ("More games"), the way Blockers lists them: one
// line a game. They live on the same site, so a plain link opens one in place (the room being played
// is saved as the page goes, pagehide). The iPhone app opens them in Safari (ios-app/App.js): its
// window has no back button to come home by.
const MORE_GAMES = [
  { name: 'Blockers', line: 'pop the cube sculptures', href: 'https://chrisshawyeah.github.io/voxel-pop/' },
  { name: 'Swallower', line: 'steer a hungry hole and grow', href: 'https://chrisshawyeah.github.io/swallower/' },
];
// Each card's spoken name is the words it shows.
function renderMoreGames() {
  $('more-games').innerHTML = MORE_GAMES.map(g => `<li><a class="game" href="${g.href}"><span><b>${g.name}</b> — ${g.line}</span>` +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a></li>').join('');
}

function openRooms() {
  closeCard();
  const grid = $('rooms-grid');
  grid.replaceChildren(...LEVELS.map((L, i) => {
    const k = i + 1;
    const li = el('li');
    const b = el('button');
    const done = progress.cleared.includes(k), star = progress.clean.includes(k), open = isOpen(k);
    b.className = (k === n ? 'now ' : '') + (done ? 'done' : '');
    b.disabled = !open;
    const kinds = L.kinds.slice(0, 3).map(kind => (pics[kind] ? `<img src="${pics[kind]}" alt="">` : '')).join('');
    b.innerHTML = `<span class="num">${k}</span><span class="pics">${kinds}</span><span class="nm">${L.name}</span><span class="mark">${done ? 'Tidy' : open ? '' : 'Locked'}${star ? ` <span class="star">${STAR}</span>` : ''}</span>`;
    b.setAttribute('aria-label', `Level ${k}, ${L.name}${done ? ', tidy' : ''}${star ? ', with a star' : ''}${open ? '' : ', locked'}`);
    // No room to switch to before the 3D room arrives or when it cannot (its notice stays).
    b.addEventListener('click', () => { if (!stage) return; $('rooms-page').hidden = true; startLevel(k); });
    li.append(b);
    return li;
  }));
  $('rooms-sub').textContent = `${progress.cleared.length} of ${LEVELS.length} tidy · ${progress.clean.length} ${progress.clean.length === 1 ? 'star' : 'stars'}`;
  $('build').textContent = BUILD === 'dev' ? '' : `Build ${BUILD}.`;
  renderMoreGames();
  $('rooms-page').hidden = false;
  $('app').inert = true;
  $('rooms-close').focus({ preventScroll: true });
}

// ---- input -----------------------------------------------------------------------------------

function wire() {
  const canvas = $('room');
  // One finger (or the mouse) taps, or once it moves more than DRAG pixels drags the room along (with
  // Shift held, a mouse drag turns it). Two fingers pinch to zoom, move together to pan, and twist
  // (past TWIST radians) to turn. The wheel, and a trackpad's pinch, zooms about the pointer.
  const DRAG = 8, TWIST = 0.25;
  const pts = new Map(); // the pointers down: id -> { x, y }
  let press = null;      // the one pointer down that may still be a tap: { x, y, id, moved }
  let pinch = null;      // two fingers: their distance, angle and middle, and the twist so far
  const pair = () => {
    const it = pts.values(), p = it.next().value, q = it.next().value;
    return { d: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  canvas.addEventListener('pointerdown', e => {
    // A right click picks nothing; a second finger makes the first no tap.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    canvas.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) press = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    else { press = null; pinch = { ...pair(), twist: 0, twisting: false }; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (!stage || !(dx || dy)) return;
    if (pts.size === 1) {
      if (press && !press.moved) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= DRAG) return;
        // Past DRAG: the room catches up with the whole move since the press.
        press.moved = true;
        looked();
        if (e.shiftKey && e.pointerType === 'mouse') stage.turn(-(e.clientX - press.x) * 0.012);
        else stage.pan(e.clientX - press.x, e.clientY - press.y);
        return;
      }
      if (e.shiftKey && e.pointerType === 'mouse') stage.turn(-dx * 0.012);
      else stage.pan(dx, dy);
    } else if (pinch) {
      looked();
      const now = pair();
      stage.zoomAt(now.d / pinch.d, now.x, now.y);
      stage.pan(now.x - pinch.x, now.y - pinch.y);
      let da = now.a - pinch.a;
      da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
      if (!pinch.twisting && Math.abs(pinch.twist += da) > TWIST) { pinch.twisting = true; da = pinch.twist; }
      if (pinch.twisting) stage.turn(da);
      Object.assign(pinch, { d: now.d, a: now.a, x: now.x, y: now.y });
    }
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (press?.id === e.pointerId) {
      const d = press; press = null;
      if (e.type === 'pointerup' && !d.moved) tap(e.clientX, e.clientY);
    }
    // A finger left after a pinch drags the room on; it is no tap.
    pinch = pts.size >= 2 ? { ...pair(), twist: 0, twisting: false } : null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => {
    if (!stage) return;
    e.preventDefault();
    looked();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    // A trackpad's pinch comes as the wheel with Ctrl held, in small steps.
    stage.zoomAt(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
  }, { passive: false });

  // The view's buttons: turn a quarter, zoom in and out, and the whole room.
  $('turn').addEventListener('click', () => stage?.spin(Math.PI / 2));
  $('zoom-in').addEventListener('click', () => { looked(); stage?.zoomBy(1.25); });
  $('zoom-out').addEventListener('click', () => { looked(); stage?.zoomBy(0.8); });
  $('fit').addEventListener('click', () => stage?.whole());

  $('lamp').addEventListener('click', () => { sound.unlock(); lamp(); });
  $('undo').addEventListener('click', () => { sound.unlock(); undo(); });
  $('tongs').addEventListener('click', () => { sound.unlock(); setTongs(!tongsOn); });
  $('slot').addEventListener('click', () => { sound.unlock(); widenBasket(); });
  $('again').addEventListener('click', () => { sound.unlock(); if (stage && (game.moves.length || game.undos || game.lamps)) restart(); });
  $('rooms').addEventListener('click', () => { sound.unlock(); openRooms(); });
  // Back from the room list, the card it covered (a win or a full basket) comes back, and a full
  // basket found while the list was open shows its card now.
  $('rooms-close').addEventListener('click', () => {
    $('rooms-page').hidden = true;
    if (mode === 'won') winCard();
    else if (mode === 'stuck') { $('card-veil').hidden = false; $('card-opts').querySelector('.go')?.focus({ preventScroll: true }); }
    else showStuck();
    $('app').inert = !$('card-veil').hidden;
  });
  const snd = $('sound');
  const setSound = on => { sound.on = on; buzz.on = on; snd.setAttribute('aria-pressed', String(on)); store.set('sound', on); };
  setSound(store.get('sound') !== false);
  snd.addEventListener('click', () => { sound.unlock(); setSound(!sound.on); });
  window.addEventListener('resize', () => { fx.resize(); stage?.resize(); fitSafe(); drawBasket(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('rooms-page').hidden) $('rooms-close').click(); else if (tongsOn) setTongs(false); }
    // No undo behind the room list: the room it would change is out of sight.
    if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); if ($('rooms-page').hidden) undo(); }
    viewKey(e);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); else checkForUpdate(); });
  window.addEventListener('pagehide', save);
}

// The view's keys, with no card or room list over the room: Q and E turn, + and - zoom, 0 shows the
// whole room, the arrows pan.
const PAN_KEYS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
function viewKey(e) {
  if (!stage || e.metaKey || e.ctrlKey || e.altKey || !$('card-veil').hidden || !$('rooms-page').hidden) return;
  const k = e.key.toLowerCase();
  if (k === 'q') stage.spin(-Math.PI / 2);
  else if (k === 'e') stage.spin(Math.PI / 2);
  else if (k === '+' || k === '=') stage.zoomBy(1.25);
  else if (k === '-' || k === '_') stage.zoomBy(0.8);
  else if (k === '0') stage.whole();
  else if (PAN_KEYS[e.key]) stage.pan(PAN_KEYS[e.key][0] * 60, PAN_KEYS[e.key][1] * 60);
  else return;
  e.preventDefault();
}

// The zoom buttons' column stands over the room's canvas: the room is framed beside it (js/render.js
// setSafe), so no playable thing sits under a button when the room shows whole, and a pan can bring
// any thing out from under one. The column's width and a gap off the side it stands on. On a laptop
// the canvas fades out over its last FADE pixels each side (css/game.css, #room's mask), so the whole
// room is framed inside the fade too and its corners never fade.
const FADE = 32;
function fitSafe() {
  const v = document.querySelector('.view-ctl')?.getBoundingClientRect();
  if (!stage || !v) return;
  const c = stage.canvas.getBoundingClientRect();
  let l = 0, r = 0;
  if (v.width && v.height && v.bottom > c.top && v.top < c.bottom && v.right > c.left && v.left < c.right) {
    if (v.left + v.width / 2 > c.left + c.width / 2) r = c.right - v.left + 6; else l = v.right - c.left + 6;
  }
  const css = getComputedStyle(stage.canvas), mask = css.maskImage || css.webkitMaskImage || 'none';
  if (mask !== 'none') { l = Math.max(l, FADE); r = Math.max(r, FADE); }
  stage.setSafe(Math.round(l), Math.round(r), 0, 0);
}

// The zoom as the page shows it (1x at the start view), and which zoom buttons can do anything. Set
// only when it changes, as the view moves (js/render.js look()).
let shownZoom = NaN, shownEnds = '';
function drawView() {
  const z = Math.round(stage.zoomShown * 10) / 10, ends = `${stage.zoom >= stage.zMax - 1e-6}${stage.zoom <= 1 + 1e-6}`;
  if (z !== shownZoom) { shownZoom = z; $('zoom-level').textContent = `${z}x`; }
  if (ends !== shownEnds) {
    shownEnds = ends;
    $('zoom-in').disabled = stage.zoom >= stage.zMax - 1e-6;
    $('zoom-out').disabled = $('fit').disabled = stage.zoom <= 1 + 1e-6;
  }
}

// A new version loads only between rooms (not started yet, as #again counts it, or the room just
// won), so a room in play is never cut short. It loads at an address of its own, so a cached copy
// of the old page cannot come back in its place, and so do its scripts and styles (the deploy,
// .github/workflows/pages.yml, names them by build).
async function checkForUpdate() {
  if (BUILD === 'dev') return;
  try {
    const r = await fetch(`./?v=${Date.now()}`, { cache: 'no-store' });
    const m = (await r.text()).match(/<meta name="build" content="([^"]+)">/);
    if (m && m[1] !== BUILD && m[1] !== 'dev' && (mode === 'won' || !(game.moves.length || game.undos || game.lamps))) location.replace(`./?v=${encodeURIComponent(m[1])}`);
  } catch { /* offline: try again next time */ }
}

// ---- the 3D room, once three.js arrives ------------------------------------------------------

// Pictures of every kind, drawn once when the 3D room arrives (the shelf, basket, flying things and
// the room list all use them).
function paint() {
  const want = Object.keys(KINDS).filter(k => !pics[k]);
  if (!want.length || !stage) return;
  Object.assign(pics, stage.pictures(want));
  // No picture (the stage could not draw them): no image either, rather than one asking for 'undefined'.
  for (const k of want) { if (!pics[k]) continue; const im = new Image(); im.src = pics[k]; imgs[k] = im; }
  drawShelf(true);
  drawBasket();
}

async function loadStage() {
  try {
    const { Stage } = await import('./render.js');
    stage = new Stage($('room'));
    stage.onView = drawView;
    fitSafe();
    stage.setLevel(level, spec, game.st);
    paint();
    drawTools();
    // A room that came back stuck before the 3D room arrived: its Basket full card shows now.
    showStuck();
    let last = performance.now();
    const frame = now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      // A glide of the view keeps to its time on a slow device: steered by the time that passed, not
      // the capped step the things move by (a frame a second would stretch a third of a second to 7).
      stage.steer(Math.min(1, (now - last) / 1000));
      last = now;
      stage.render(dt);
      fx.update(dt);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (err) {
    say('This browser cannot draw the room in 3D.', 0, true);
    console.error(err);
  }
}

// ---- start -----------------------------------------------------------------------------------

wire();
const asked = new URLSearchParams(location.search).get('level');
if (asked !== null) {
  const k = clamp(asked);
  store.set('reached', Math.max(k, store.get('reached') || 1));
  history.replaceState(null, '', location.pathname);
  startLevel(k);
} else {
  // The room last played, if it is open (a stray number in storage opens no rooms).
  const at = clamp(store.get('at'));
  startLevel(isOpen(at) ? at : 1);
}
loadStage();

// For tests and the journeys: the game as it stands.
window.cubby = {
  get level() { return n; }, get game() { return game; }, get mode() { return mode; }, get stage() { return stage; },
  start: startLevel, tap, openRooms, checkForUpdate, total: () => total(game.st), freeThings: () => freeThings(game.st),
  // The camera: zoom (1 is the start view, as the page shows it), pan by a drag of (x, y) pixels,
  // zoom about a point, turn, and fit (the whole room) or home (the start view).
  view: {
    get zoom() { return stage?.zoomShown; }, get whole() { return stage ? stage.zoom <= 1 + 1e-6 : true; },
    pan: (x, y) => stage?.pan(x, y), zoomAt: (f, x, y) => stage?.zoomAt(f, x, y), zoomBy: f => stage?.zoomBy(f),
    turn: dYaw => stage?.spin(dYaw), fit: () => stage?.whole(), home: () => stage?.home(), panTo: (gx, gz) => stage?.panTo(gx, gz),
    shows: id => stage?.shows(id),
  },
};
