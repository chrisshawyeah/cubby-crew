// Prints every level's size and measures (or one: node tools/difficulty.mjs 7), and what it misses.
import { LEVELS } from '../js/levels.js';
import { measure, misses, pct } from './players.mjs';

const only = process.argv[2] ? [Number(process.argv[2])] : LEVELS.map((_, i) => i + 1);
const plays = Number(process.env.PLAYS || 300);
// A level it does not have dealt nothing and threw; no plays (or not a number) gave NaN rates.
if (!only.every(n => Number.isInteger(n) && n >= 1 && n <= LEVELS.length) || !(Number.isInteger(plays) && plays > 0)) {
  console.error(`difficulty: levels are 1-${LEVELS.length}, and PLAYS is a whole number of games\n` +
    'usage: PLAYS=300 node tools/difficulty.mjs [level]');
  process.exit(2);
}
for (const n of only) {
  const spec = LEVELS[n - 1];
  const t0 = Date.now();
  const m = measure(spec, plays);
  const miss = misses(spec, m);
  console.log(`${String(n).padStart(2)} ${spec.name.padEnd(11)} things ${String(m.things).padStart(3)} cubbies ${String(m.cubbies).padStart(2)}` +
    ` needs ${m.needs ?? '-'} reader ${pct(m.reader).padStart(4)} helped ${pct(m.helped).padStart(4)} random ${pct(m.random).padStart(4)}` +
    ` ${Date.now() - t0}ms ${miss.length ? 'MISSES: ' + miss.join('; ') : 'ok'}`);
}
