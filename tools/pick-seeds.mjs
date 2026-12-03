// Picks a seed for a level: the first, from 1 up, whose deal passes the level's checks (needs,
// reader, helped in js/levels.js), playing each candidate the way the tests do.
//   node tools/pick-seeds.mjs 7              level 7: prints the seed and its measures
//   node tools/pick-seeds.mjs 7 --write      ... and writes it into js/levels.js
//   node tools/pick-seeds.mjs --write        every level
//   node tools/pick-seeds.mjs 7 --list       every passing seed up to --upto (default 400), picks none
//   node tools/pick-seeds.mjs 7 --set='{"flip":0.6}'   tries other settings without editing the file
//   node tools/pick-seeds.mjs 7 --jobs=6     measures 6 seeds at once (threads; the box is shared, so 6
//                                            at most); the seed it picks is the same as with one
// When no seed passes it prints the one that misses least, and writes nothing for that level.
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../js/levels.js';
import { measure, misses, pct } from './players.mjs';

const args = process.argv.slice(2);
// Flags are whole words: "--write=false" is not --write, and is turned down below as a word it does not know.
const flag = name => args.find(a => a.startsWith(`--${name}=`));
const write = args.includes('--write'), list = args.includes('--list');
// "--upto N" takes the next word as its number, so that word is not read as a level as well.
const uptoAt = args.indexOf('--upto');
const upto = Number(uptoAt >= 0 ? args.splice(uptoAt, 2)[1] : flag('upto')?.slice(7) ?? 400);
let set = null;
try { set = JSON.parse(flag('set')?.slice(6) ?? '{}'); } catch { /* not JSON: turned down below */ }
const jobs = Number(flag('jobs')?.slice(7) ?? 1);
const nums = args.filter(a => /^\d+$/.test(a)).map(Number);
const which = nums.length ? nums : LEVELS.map((_, i) => i + 1);
// A level it does not have deals nothing, and every try of it failed quietly into "no seed passes";
// a word it does not know was dropped, so "7x --write" rewrote every level. Both stop here instead.
const unknown = args.find(a => !/^\d+$/.test(a) && !/^--(write|list)$|^--(upto|set|jobs)=/.test(a));
const bad = unknown ?? which.find(n => n < 1 || n > LEVELS.length) ?? (Number.isInteger(upto) && upto > 0 ? undefined : '--upto') ??
  (set?.constructor === Object ? undefined : '--set') ?? (Number.isInteger(jobs) && jobs >= 1 && jobs <= 6 ? undefined : '--jobs');
if (bad !== undefined) {
  console.error(`pick-seeds: ${bad}? levels are 1-${LEVELS.length}, --upto takes a whole number of seeds, --set a JSON object and --jobs 1 to 6\n` +
    'usage: node tools/pick-seeds.mjs [level ...] [--write] [--list] [--upto N] [--set=JSON] [--jobs=N]');
  process.exit(2);
}
const FILE = new URL('../js/levels.js', import.meta.url);

// How far a measure is from its bands, for "the one that misses least". A check it left out counts
// as no miss, so for a measure that stopped early this is the least it can miss by. A count of
// helpers not proven needed misses as a wrong count does, as in misses(), or such a seed would weigh
// nothing and no later seed could ever be nearer.
function distance(spec, m) {
  const off = (v, [lo, hi]) => (v === undefined ? 0 : v < lo ? lo - v : v > hi ? v - hi : 0);
  const needsMiss = m.needs !== undefined && (m.needs !== spec.needs || (m.needs > 0 && !m.sure));
  return (needsMiss ? 1 : 0) + off(m.reader, spec.reader) + off(m.helped, spec.helped);
}

// Seeds go out in order, `jobs` at a time, each measured by measure(spec, 300, true): here with one
// job, on threads with more (quick() in tools/tune-pool.mjs, which turns down a seed the planner
// finds no way through without counting the helpers it would take). Once one passes, no later seed
// goes out, and those already out finish: a lower one that passes is the pick, so the pick is the
// first seed from 1 up that passes, as one at a time would find it. --list measures them all.
const P = jobs > 1 ? (await import('./tune-pool.mjs')).pool(jobs)
  : { run: async ({ kind, spec }) => measure(spec, 300, kind === 'quick'), close() {} };
const run = (spec, seed, kind) => P.run({ kind, spec: { ...spec, seed } })
  // A seed whose deal finds no room on the floor is skipped; any other error stops the run.
  .catch(e => { if (/no room on the floor/.test(e.message)) return null; throw e; });
for (const n of which) {
  const spec = { ...LEVELS[n - 1], ...set };
  let best = null, found = null, count = 0;
  const got = new Map();
  let last = upto, sent = 0;
  await new Promise((done, fail) => {
    let out = 0;
    const more = () => {
      while (out < jobs && sent < last) {
        const seed = ++sent;
        out++;
        run(spec, seed, 'quick').then(m => {
          out--;
          got.set(seed, m);
          if (m && !list && !misses({ ...spec, seed }, m).length) last = Math.min(last, seed);
          more();
        }, fail);
      }
      if (!out) done();
    };
    more();
  });
  for (let seed = 1; seed <= last; seed++) {
    const s = { ...spec, seed };
    let m = got.get(seed);
    if (!m) continue;
    let miss = misses(s, m);
    if (!miss.length) {
      count++;
      if (list) { console.log(`level ${n} seed ${seed}: needs ${m.needs} reader ${pct(m.reader)} helped ${pct(m.helped)} random ${pct(m.random)} things ${m.things}`); continue; }
      found = { seed, m };
      break;
    }
    // One that stopped early and might still be the nearest is measured in full, so the nearest is
    // always weighed on every check.
    if (!list && m.helped === undefined && (!best || distance(s, m) < best.d)) { m = await run(spec, seed, 'full'); miss = misses(s, m); }
    const d = distance(s, m);
    if (!best || d < best.d) best = { seed, m, d, miss };
  }
  if (list) { console.log(`level ${n}: ${count} seeds pass`); continue; }
  if (!found) {
    console.log(`level ${n} ${spec.name}: no seed up to ${upto} passes; ` +
      (best ? `nearest ${best.seed}: ${best.miss.join('; ')}` : 'none finds room on the floor for its deal'));
    continue;
  }
  const { seed, m } = found;
  console.log(`level ${n} ${spec.name}: seed ${seed} needs ${m.needs} reader ${pct(m.reader)} helped ${pct(m.helped)} random ${pct(m.random)} things ${m.things}`);
  if (write && !Object.keys(set).length) {
    // The level's line ends with "seed: N }"; the n-th such line in the file is level n, but only
    // when every level's line, and nothing else, ends so.
    const text = readFileSync(FILE, 'utf8');
    let k = 0;
    const out = text.replace(/seed: \d+ }/g, m0 => (++k === n ? `seed: ${seed} }` : m0));
    if (k !== LEVELS.length) {
      console.error(`pick-seeds: js/levels.js has ${k} lines ending "seed: N }" for ${LEVELS.length} levels, so which is level ${n} is not known; wrote nothing`);
      process.exit(1);
    }
    writeFileSync(FILE, out);
    LEVELS[n - 1].seed = seed;
  }
}
P.close();
