// The lamp, off the page's own thread: a module worker that answers hint() (js/logic.js) for the
// boards it is sent, so a long search never holds up the game. The answers are hint()'s own.
//
//   const lamp = new Worker('js/lamp.js', { type: 'module' });
//
// In (postMessage to the worker):
//   { type: 'level', level }             the dealt level (deal()'s result) that the boards to come
//                                        are on; send it once per level, before its first hint.
//   { type: 'hint', ask, board, limit? } a board of that level: the game's board without its level,
//                                        e.g. `const { level, ...board } = game.st`. `ask` is any
//                                        number or string of the page's own, sent back with the
//                                        answer; `limit` is hint()'s (30000 when left out).
// Out (the worker's message event, e.data):
//   { type: 'hint', ask, hint }          hint: what hint(board, limit) returns, { id, tongs?, sure },
//                                        { slot: true, sure } or null (nothing to light).
//   { type: 'error', ask, message }      no level sent yet, or the search failed.
// One board at a time, in the order sent. A board the page has moved on from can be left
// unanswered by sending the next: answers carry their `ask` for that.
import { hint } from './logic.js';

let level = null;

self.onmessage = e => {
  const m = e.data || {};
  if (m.type === 'level') { level = m.level; return; }
  if (m.type !== 'hint') return;
  try {
    if (!level) throw new Error('lamp: no level sent yet');
    const st = { ...m.board, level };
    self.postMessage({ type: 'hint', ask: m.ask, hint: hint(st, m.limit ?? 30000) });
  } catch (err) {
    self.postMessage({ type: 'error', ask: m.ask, message: String((err && err.message) || err) });
  }
};
