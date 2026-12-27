// One industrial film from one property file, or from a filled form as text (.txt):  node scripts/industrial/make.mjs property.json [--out out/industrial] [--procs 4] [--stills 60,300] [--keep]
// map -> photos -> director -> voice (the scenes take its time) -> one bundle -> picture in parts -> sound once -> master -> storyboard + report. Uses the factory's own
// master.mjs and voice.mjs. The only thing it asks from the network is the voice (Google AI Studio, as in the land line); --no-voice leaves it out. src/auto/plot.json and film.json are put back as they were once the bundle is made.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawn} from 'node:child_process';
import {direct} from './director.mjs';
import {addVoice} from './voice.mjs';
import {readRequest} from './fields.mjs';
import {master, inspect} from '../master.mjs';
const arg = (k, d = '') => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
let file = process.argv[2]; const given = fs.readFileSync(file, 'utf8'), P = /^\s*\{/.test(given) ? JSON.parse(given) : readRequest(given), id = P.id || path.basename(file).replace(/\.\w+$/, ''), root = path.dirname(file), out = path.resolve(arg('out', 'out/industrial'), id), procs = Number(arg('procs', 4)), py = process.env.PYTHON || 'python3';
const chrome = ['--gl=' + (process.env.REMOTION_GL || 'swangle'), ...(process.env.CHROME_BIN ? ['--browser-executable=' + process.env.CHROME_BIN] : process.env.CI ? ['--chrome-mode=chrome-for-testing'] : [])];
fs.mkdirSync(out, {recursive: true}); if (!/^\s*\{/.test(given)) { file = path.join(out, 'property.json'); fs.writeFileSync(file, JSON.stringify(P, null, 1)); }
const T0 = Date.now(), T = {}, lap = (k, t) => { T[k] = +((Date.now() - t) / 1000).toFixed(1); };
const run = (args) => new Promise((ok, no) => { const c = spawn('npx', args); let o = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; }); c.on('close', (k) => (k ? no(new Error(o.slice(-1800))) : ok(o))); });
const memory = () => { const ps = execFileSync('ps', ['-eo', 'pid,ppid,rss'], {encoding: 'utf8'}).trim().split('\n').slice(1).map((l) => l.trim().split(/\s+/).map(Number)); const kids = new Set([process.pid]); for (let g = 0; g < 8; g++) for (const [p, q] of ps) if (kids.has(q)) kids.add(p); return ps.filter(([p]) => kids.has(p) && p !== process.pid).reduce((a, [, , r]) => a + r / 1024, 0); };
const plot = 'src/auto/plot.json', saved = [plot, 'src/industrial/film.json'].map((f) => [f, fs.readFileSync(f)]), bundle = path.join(out, 'bundle'); let r, voice;
try {
  let t = Date.now(); try { execFileSync(py, ['scripts/industrial/site.py', file], {encoding: 'utf8', maxBuffer: 64 << 20}); } catch (e) { let why = ''; try { why = JSON.parse(String(e.stdout).trim().split('\n').pop()).error; } catch {} throw new Error(why || String(e.stderr || e.message).trim().split('\n').slice(-3).join(' | ')); } lap('map_s', t);
  t = Date.now(); const photos = JSON.parse(execFileSync(py, ['scripts/industrial/photos.py', file, '--root', root], {encoding: 'utf8'})); lap('photos_s', t);
  r = direct(P, JSON.parse(fs.readFileSync(plot, 'utf8')), photos); for (const p of photos) if (!p.ok) r.notes.push(`صورة «${p.label || p.src}» مش مستخدمة: ${p.why}`);
  t = Date.now(); const V = {...(P.voice || {}), ...(process.argv.includes('--no-voice') || arg('stills') ? {mode: 'music'} : {}), ...(P.music?.file ? {music: P.music.file} : {})};
  voice = await addVoice(r.film, V, {getFile: async (name, to) => fs.copyFileSync(path.resolve(root, name), to)}); r.notes.push(...voice.notes); lap('voice_s', t);
  if (voice.text.some(Boolean)) fs.writeFileSync(path.join(out, 'commentary.txt'), voice.text.map((x, i) => x && `${((r.film.scenes[i]?.at ?? r.film.outro) / 30).toFixed(1)} ث: ${x}`).filter(Boolean).join('\n'));
  fs.writeFileSync('src/industrial/film.json', JSON.stringify(r.film)); fs.writeFileSync(path.join(out, 'film.json'), JSON.stringify(r.film, null, 1));
  t = Date.now(); await run(['remotion', 'bundle', 'src/industrial/index.ts', '--out-dir', bundle]); lap('bundle_s', t);
} finally { for (const [f, b] of saved) fs.writeFileSync(f, b); }
const F = r.film, end = F.end; console.log(`${id}: level ${F.level}, ${(end / 30).toFixed(1)} s:`, F.scenes.map((s) => s.id).join(' → ')); for (const n of r.notes) console.log('ملحوظة:', n);
const still = (f, scale) => run(['remotion', 'still', bundle, 'IndustrialFilm', path.join(out, `still_${String(f).padStart(4, '0')}.jpeg`), `--frame=${f}`, '--image-format=jpeg', '--jpeg-quality=90', `--scale=${scale}`, ...chrome]);
if (arg('stills')) { const at = arg('stills').split(',').map(Number).filter((f) => f < end); let k = 0; await Promise.all(Array.from({length: procs}, async () => { while (k < at.length) await still(at[k++], arg('scale', '0.5')); })); process.exit(0); }
// the parts are cut by weight, not by length: a frame of a photo costs almost nothing, a 3D frame a second
const cost = Float64Array.from({length: end}, (_, f) => { const s = F.scenes.find((q) => f >= q.at && f < q.at + q.len); return !s || f > F.outro + 22 ? .25 : s.id === 'photo' || s.id === 'details' ? .35 : 1; }), sum = cost.reduce((a, b) => a + b), cuts = [0]; { let a = 0; for (let f = 0; f < end; f++) { a += cost[f]; if (a >= sum * cuts.length / procs && cuts.length < procs) cuts.push(f + 1); } } cuts.push(end);
let peak = 0; const w = setInterval(() => { try { peak = Math.max(peak, memory()); } catch {} }, 4000); let t = Date.now();
await Promise.all(Array.from({length: procs}, (_, i) => run(['remotion', 'render', bundle, 'IndustrialFilm', path.join(out, `part${i}.mp4`), '--scale=0.75', '--crf=20', '--x264-preset=medium', '--max-rate=5000k', '--buffer-size=10000k', '--concurrency=1', '--muted', `--frames=${cuts[i]}-${cuts[i + 1] - 1}`, ...chrome]))); clearInterval(w); lap('picture_s', t);
t = Date.now(); await run(['remotion', 'render', bundle, 'IndustrialSound', path.join(out, 'sound.wav'), '--codec=wav', `--concurrency=${os.cpus().length}`, ...chrome]); lap('sound_s', t);
fs.writeFileSync(path.join(out, 'parts.txt'), Array.from({length: procs}, (_, i) => `file part${i}.mp4`).join('\n')); const rawV = path.join(out, 'raw.mp4'), fin = path.join(out, `${id}.mp4`), ff = (...a) => execFileSync('npx', ['remotion', 'ffmpeg', '-y', ...a], {stdio: 'pipe'});
t = Date.now(); ff('-f', 'concat', '-i', path.join(out, 'parts.txt'), '-i', path.join(out, 'sound.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', rawV); master(rawV, fin, {}); lap('master_s', t);
// storyboard: the middle of every scene, taken from the finished film itself
const shots = [...F.scenes.map((s) => ({name: s.id, f: Math.round(s.at + s.len * .62)})), {name: 'outro', f: F.outro + 100}]; for (const [i, s] of shots.entries()) ff('-ss', (s.f / 30).toFixed(2), '-i', fin, '-frames:v', '1', '-q:v', '3', path.join(out, `board_${String(i).padStart(2, '0')}_${s.name}.jpg`));
const report = {id, type: F.type, level: F.level, tier: F.tier, seconds: +(end / 30).toFixed(1), scenes: F.scenes.map((s) => s.id), voice: {mode: voice.mode, engine: voice.engine}, ...T, total_s: +((Date.now() - T0) / 1000).toFixed(1), peak_memory_mb: Math.round(peak), size_mb: +(fs.statSync(fin).size / 1e6).toFixed(1), check: inspect(fin, {seconds: end / 30}), notes: r.notes};
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); console.log(JSON.stringify(report)); if (!process.argv.includes('--keep')) { fs.rmSync(bundle, {recursive: true, force: true}); for (let i = 0; i < procs; i++) fs.rmSync(path.join(out, `part${i}.mp4`)); fs.rmSync(rawV); }
