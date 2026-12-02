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
