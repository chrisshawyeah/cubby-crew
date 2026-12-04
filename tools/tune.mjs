// Tries settings for a level over many seeds at once, to see where its measures fall before
// tools/pick-seeds.mjs picks one. Each --set is one try, laid over the level's line.
//   node tools/tune.mjs 7 --set='{"flip":0.6}' --set='{"flip":0.7}' --seeds=1-30 --jobs=6 --stage=needs
// stage: reader (only the reader), needs (and, when the reader is in its band, the planner with no
// helper), helped (and then the helped reader). Prints one line a seed and a count for each try.
import { LEVELS } from '../js/levels.js';
import { pool } from './tune-pool.mjs';

const args = process.argv.slice(2);
const flag = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
const n = Number(args.find(a => /^\d+$/.test(a)));
if (!(n >= 1 && n <= LEVELS.length)) { console.error(`tune: a level 1-${LEVELS.length}, please`); process.exit(2); }
const sets = args.filter(a => a.startsWith('--set=')).map(a => JSON.parse(a.slice(6)));
if (!sets.length) sets.push({});
const [lo, hi] = flag('seeds', '1-20').split('-').map(Number);
const jobs = Math.min(6, Number(flag('jobs', 6)));
const stage = flag('stage', 'reader');
const quiet = args.includes('--quiet');
const p = pool(jobs);
const pc = v => (v === undefined ? '  -' : String(Math.round(v * 100)).padStart(3));
const inside = (v, b) => v !== undefined && v >= b[0] - 1e-9 && v <= b[1] + 1e-9;

const all = sets.map(set => {
  const spec = { ...LEVELS[n - 1], ...set };
  const seeds = [];
  for (let s = lo; s <= hi; s++) seeds.push(p.run({ kind: 'survey', spec: { ...spec, seed: s }, stage }).catch(e => ({ seed: s, error: e.message })));
  return Promise.all(seeds).then(rows => ({ set, spec, rows }));
});
for (const { set, spec, rows } of await Promise.all(all)) {
  console.log(`level ${n} ${JSON.stringify(set)}  reader ${spec.reader.join('-')} helped ${spec.helped.join('-')}`);
  let rIn = 0, nIn = 0, hIn = 0;
  const readers = [];
  for (const s of rows) {
    if (s.error) { if (!quiet) console.log(`  seed ${s.seed}: ${s.error}`); continue; }
    readers.push(s.reader);
    const ri = inside(s.reader, spec.reader), hi2 = s.helped !== undefined && inside(s.helped, spec.helped);
    if (ri) rIn++;
    if (ri && s.needs0) nIn++;
    if (ri && s.needs0 && hi2) hIn++;
    if (!quiet || (ri && s.needs0)) {
      console.log(`  seed ${String(s.seed).padStart(4)}: things ${s.things} cubbies ${s.cubbies} covered ${pc(s.covered)}% reader ${pc(s.reader)}%` +
        (s.needs0 === undefined ? '' : ` needs0 ${s.needs0 ? 'yes' : 'no '} nodes ${s.nodes}`) + (s.helped === undefined ? '' : ` helped ${pc(s.helped)}%`) +
        `${ri && s.needs0 && hi2 ? '  PASS' : ''}  ${(s.ms / 1000).toFixed(1)}s`);
    }
  }
  readers.sort((a, b) => a - b);
  const med = readers.length ? readers[Math.floor(readers.length / 2)] : undefined;
  console.log(`  => reader median ${pc(med)}%, in band ${rIn}/${rows.length}` + (stage !== 'reader' ? `, and needs 0 ${nIn}` : '') + (stage === 'helped' ? `, and helped in band ${hIn}` : ''));
}
p.close();
