// The same plot, facts, length and director seed in the three picture engines, side by side. Local tool: nothing here is used by run-job.
//   node scripts/visual-trial.mjs <plot> [--district "…"] [--seconds 45] [--only A,B,C,model,blueprint,flat] [--stills 60,300,…] [--procs 3] [--out out/trial]
// A = the present engine, B = v2 (new world, same camera), C = cinema (v2 + computed camera, light plan, plan-to-city opening).
// model, blueprint, flat = the other looks, in the engine that look.mjs gives them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawn} from 'node:child_process';
import {writeDuration} from './duration.mjs';
import {writeDirector} from './director.mjs';
import {LOOKS, engineOf} from './look.mjs';
import {writeTimingSheet} from './timing-sheet.mjs';
import {master, inspect} from './master.mjs';

const arg = (k, d = '') => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const plot = process.argv[2], out = arg('out', 'out/trial'), procs = Number(arg('procs', 3)), stills = arg('stills').split(',').filter(Boolean).map(Number);
const VIS = {A: '', B: 'v2', C: 'cinema'}, only = arg('only', 'A,B,C').split(',');
const style = (v) => (v in VIS ? {look: 'classic', visual: VIS[v]} : engineOf(v));
for (const v of only) if (!(v in VIS) && !LOOKS.includes(v)) throw new Error('unknown version: ' + v);
const chrome = ['--gl=' + (process.env.REMOTION_GL || 'swangle'), ...(process.env.CHROME_BIN ? ['--browser-executable=' + process.env.CHROME_BIN] : [])];
const files = ['src/auto/plot.json', 'src/auto/timing.json', 'src/auto/shots.json'], keep = files.map((f) => fs.readFileSync(f));
const py = process.env.PYTHON || 'python3';
fs.mkdirSync(out, {recursive: true});

function prepare(v) { // everything run-job does before the picture, then one finished bundle per version
  fs.writeFileSync(files[1], keep[1]); fs.writeFileSync(files[2], keep[2]);
  const t = Date.now();
  execFileSync(py, ['scripts/plot/gen_plot.py', plot, ...(arg('district') ? ['--district', arg('district')] : []), '--intro', arg('intro', 'clouds'), '--look', style(v).look, ...(style(v).visual ? ['--visual', style(v).visual] : [])], {encoding: 'utf8', maxBuffer: 64 << 20});
  const map = (Date.now() - t) / 1000;
  writeDuration({want: Number(arg('seconds', 45))}); writeDirector({job_id: 'trial', direction: arg('direction')}, out); writeTimingSheet(out);
  execFileSync('npx', ['remotion', 'bundle', 'src/index.ts', '--out-dir', path.resolve(out, 'bundle_' + v)], {stdio: 'pipe'});
  return {map, end: JSON.parse(fs.readFileSync(files[1], 'utf8')).end};
}
const run = (args) => new Promise((ok, no) => { const c = spawn('npx', args); let o = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; }); c.on('close', (k) => (k ? no(new Error(o.slice(-1500))) : ok())); });
const tree = (pid) => { // memory and processor time of everything this script started
  const ps = execFileSync('ps', ['-eo', 'pid,ppid,rss,cputimes'], {encoding: 'utf8'}).trim().split('\n').slice(1).map((l) => l.trim().split(/\s+/).map(Number));
  const kids = new Set([pid]); for (let g = 0; g < 8; g++) for (const [p, q] of ps) if (kids.has(q)) kids.add(p);
  return ps.filter(([p]) => kids.has(p) && p !== pid).reduce((a, [, , r]) => a + r / 1024, 0);
};
const report = [];
try {
  for (const v of only) {
    const {map, end} = prepare(v), B = path.resolve(out, 'bundle_' + v);
    if (stills.length) {
      const at = stills.filter((f) => f < end);
      for (let i = 0; i < at.length; i += procs) await Promise.all(at.slice(i, i + procs).map((f) => run(['remotion', 'still', B, 'PlotAuto', `${out}/${v}_${String(f).padStart(4, '0')}.jpeg`, `--frame=${f}`, '--image-format=jpeg', '--jpeg-quality=90', `--scale=${arg('scale', '0.5')}`, ...chrome])));
      continue;
    }
    const t = Date.now(), c0 = process.resourceUsage(); let peak = 0; const w = setInterval(() => { try { peak = Math.max(peak, tree(process.pid)); } catch {} }, 4000);
    const per = Math.ceil(end / procs);
    await Promise.all(Array.from({length: procs}, (_, i) => run(['remotion', 'render', B, 'PlotAuto', `${out}/${v}_part${i}.mp4`, '--scale=0.75', '--crf=21', '--x264-preset=medium', '--max-rate=5000k', '--buffer-size=10000k', '--concurrency=1', '--muted', `--frames=${i * per}-${Math.min(end - 1, (i + 1) * per - 1)}`, ...chrome])));
    clearInterval(w); const picture = (Date.now() - t) / 1000;
    await run(['remotion', 'render', B, 'PlotSound', `${out}/${v}.wav`, '--codec=wav', `--concurrency=${os.cpus().length}`, ...chrome]);
    fs.writeFileSync(`${out}/${v}.txt`, Array.from({length: procs}, (_, i) => `file ${v}_part${i}.mp4`).join('\n'));
    const raw = `${out}/${v}_raw.mp4`, fin = `${out}/${plot}_${v}.mp4`;
    execFileSync('npx', ['remotion', 'ffmpeg', '-y', '-f', 'concat', '-i', `${out}/${v}.txt`, '-i', `${out}/${v}.wav`, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', raw], {stdio: 'pipe'});
    const m = Date.now(); master(raw, fin, {});
    const r = {version: v, engine: style(v).visual || 'present', frames: end, map_s: +map.toFixed(1), picture_s: +picture.toFixed(1), per_frame_s: +(picture * procs / end).toFixed(2), master_s: +((Date.now() - m) / 1000).toFixed(1), peak_memory_mb: Math.round(peak), size_mb: +(fs.statSync(fin).size / 1e6).toFixed(1), check: inspect(fin, {seconds: end / 30})};
    void c0; report.push(r); console.log(JSON.stringify(r)); fs.writeFileSync(`${out}/report_${v}.json`, JSON.stringify(r, null, 1));
  }
} finally { files.forEach((f, i) => fs.writeFileSync(f, keep[i])); }
