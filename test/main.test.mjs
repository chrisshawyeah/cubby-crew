// The page's side that runs without a page. js/main.js wires the page up as it loads (there is no
// DOM here), so its own behaviour is checked in a browser; the sound it unlocks is checked here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sound } from '../js/audio.js';

// The iPhone app shows its own colour behind the page while the page loads or reloads; the page's
// sky colour, or the old blue flashes before the game.
test('the iPhone app waits on the page\'s own sky colour', () => {
  const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const sky = read('index.html').match(/<meta name="theme-color" content="(#[0-9a-f]+)">/i)[1];
  assert.equal(read('ios-app/App.js').match(/const SKY = '(#[0-9a-f]+)'/i)[1], sky);
  assert.equal(JSON.parse(read('ios-app/app.json')).expo.backgroundColor, sky);
});

const source = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// The declarations of the rule for `sel` in css/game.css that starts a line (outside any @media block).
function rule(css, sel) {
  const at = css.indexOf(`\n${sel} {`);
  assert.ok(at >= 0, `no rule for ${sel}`);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return Object.fromEntries(body.split(';').map(d => d.split(/:(.*)/s).map(x => x.trim())).filter(([k, v]) => k && v));
}
// WCAG's contrast ratio of two #rgb or #rrggbb colours.
function contrast(a, b) {
  const long = h => (h.length === 4 ? `#${[...h.slice(1)].map(c => c + c).join('')}` : h);
  const lum = h => { h = long(h); const [r, g, bl] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The type on the cards' main button (Next room, Try again) and on the helpers' counts is small and
// bold, so it needs 4.5 to 1 against its colour (WCAG AA); white on a light green or a coral is
// too faint. Type with no colour of its own is the page's brown.
test('the cards\' main button and the helpers\' counts are readable', () => {
  const css = source('css/game.css');
  const ink = rule(css, ':root')['--ink'];
  for (const sel of ['.card .opt.go', '.tool .count']) {
    const d = rule(css, sel);
    const text = (d.color ?? 'var(--ink)').replace('var(--ink)', ink);
    const ratio = contrast(text, d.background);
    assert.ok(ratio >= 4.5, `${sel}: ${text} on ${d.background} is ${ratio.toFixed(2)} to 1`);
  }
});

// Asked for less motion, the praise and the name tag over a basketed thing stand still where they
// pop instead of not showing at all (the tag names the cubby its thing waits for), so each has a
// place of its own without its animation.
test('with less motion the praise and the name tags still show, standing still', () => {
  const css = source('css/game.css');
  const head = css.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(head >= 0, 'no rules for less motion');
  const hidden = /opacity:\s*0(?![.\d])|display:\s*none|visibility:\s*hidden/;
  const still = new Set();
  let depth = 0, end = css.indexOf('{', head);
  do { if (css[end] === '{') depth++; else if (css[end] === '}') depth--; end++; } while (depth > 0);
  for (const [, sel, body] of css.slice(css.indexOf('{', head) + 1, end - 1).matchAll(/([^{}]*)\{([^}]*)\}/g)) {
    if (/\.(praise|nametag)\b/.test(sel)) assert.doesNotMatch(body, hidden, `hidden with less motion: ${sel.trim()}`);
    if (/animation:\s*none/.test(body)) sel.split(',').forEach(s => still.add(s.trim()));
  }
  for (const sel of ['.praise', '.nametag']) {
    assert.ok(still.has(sel), `${sel} still moves with less motion`);
    const d = rule(css, sel);
    assert.match(d.transform ?? '', /translate\(-50%/, `${sel} has no place of its own without its animation`);
    for (const k of ['opacity', 'display', 'visibility']) if (d[k]) assert.doesNotMatch(`${k}: ${d[k]}`, hidden, `${sel} is hidden without its animation`);
  }
});

// iOS leaves the sound 'interrupted' (not 'suspended') after a call, a lock or another app; a tap
// has to bring it back from either, or the game stays silent for the rest of the visit.
test('a tap resumes sound that is interrupted, and leaves running sound alone', () => {
  let resumed = 0;
  class FakeContext {
    constructor() { this.state = 'interrupted'; this.destination = {}; }
    createGain() { return { gain: { value: 0 }, connect() {} }; }
    resume() { resumed++; return Promise.resolve(); }
  }
  globalThis.window = { AudioContext: FakeContext };
  try {
    const sound = new Sound();
    sound.unlock();
    assert.equal(resumed, 1);
    sound.ctx.state = 'running';
    sound.unlock();
    assert.equal(resumed, 1);
  } finally {
    delete globalThis.window;
  }
});
