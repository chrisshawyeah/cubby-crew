// Measures seeds of a level on several threads at once, for tools/pick-seeds.mjs and tools/tune.mjs.
// Each thread is one more core busy: the box is shared, so keep --jobs at 6 or under.
//   quick(spec)   measure(spec, 300, true) with one shortcut: a level that needs no helper is checked
//                 by one planner search with none, and when that finds no win the seed is turned down
//                 at once (needs() would go on through every mix of helpers to count how many it
//                 takes, which a seed that misses has no use for). Everything else is measure() itself.
//   covered(L)    the share of things that start with something resting on them.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { deal, solve, start } from '../js/logic.js';
import { measure, rate } from './players.mjs';

export const covered = L => L.over.filter(o => o.length > 0).length / L.things.length;
const outside = (v, band) => band && (v < band[0] - 1e-9 || v > band[1] + 1e-9);

export function quick(spec, plays = 300) {
  const level = deal(spec);
  const m = { things: level.things.length, cubbies: level.queue.length };
  m.reader = rate(level, 'reader', plays);
  if (outside(m.reader, spec.reader)) return m;
  if (spec.needs === 0 && !solve(start(level)).win) {
    m.random = rate(level, 'random', plays);
    return { ...m, needs: '1 or more', sure: false, line: 0 };
  }
  return measure(spec, plays, true);
}

// What tools/tune.mjs prints for a seed, measured only as far as `stage` (reader, needs, helped) and
// stopping at the first check outside its band.
export function survey(spec, stage) {
  const t0 = Date.now();
  const L = deal(spec);
  const s = { seed: spec.seed, things: L.things.length, cubbies: L.queue.length, covered: covered(L) };
  s.reader = rate(L, 'reader', 300);
  if (stage === 'reader' || outside(s.reader, spec.reader)) return { ...s, ms: Date.now() - t0 };
  const r = solve(start(L));
  s.needs0 = r.win; s.nodes = r.nodes;
  if (stage === 'needs' || !r.win) return { ...s, ms: Date.now() - t0 };
  s.helped = rate(L, 'reader', 200, true);
  return { ...s, ms: Date.now() - t0 };
}

if (!isMainThread) {
  parentPort.on('message', ({ id, kind, spec, stage }) => {
    try {
      const out = kind === 'quick' ? quick(spec) : kind === 'full' ? measure(spec, 300) : survey(spec, stage);
      parentPort.postMessage({ id, out });
    } catch (e) {
      parentPort.postMessage({ id, error: e.message });
    }
  });
}

// A pool of `jobs` threads. run(task) resolves with what the thread returns, or rejects with its error.
export function pool(jobs) {
  const idle = [], waiting = [], pending = new Map();
  let next = 0;
  const workers = Array.from({ length: jobs }, () => {
    const w = new Worker(new URL(import.meta.url));
    w.on('message', ({ id, out, error }) => {
      const p = pending.get(id); pending.delete(id);
      if (error) p.reject(new Error(error)); else p.resolve(out);
      const more = waiting.shift();
      if (more) send(w, more); else idle.push(w);
    });
    idle.push(w);
    return w;
  });
  function send(w, t) { pending.set(t.id, t); w.postMessage({ id: t.id, kind: t.kind, spec: t.spec, stage: t.stage }); }
  return {
    run(task) {
      return new Promise((resolve, reject) => {
        const t = { ...task, id: next++, resolve, reject };
        const w = idle.pop();
        if (w) send(w, t); else waiting.push(t);
      });
    },
    // Drops every task not yet started; those running still finish.
    drop() { for (const t of waiting.splice(0)) t.reject(new Error('dropped')); },
    close() { for (const w of workers) w.terminate(); },
  };
}
