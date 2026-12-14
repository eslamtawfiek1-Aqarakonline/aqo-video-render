// Render one AQO video job (from a GitHub repository_dispatch payload) and send the MP4 back to n8n.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const ev = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const job = ev.client_payload || ev.inputs || {};
const BASE = (process.env.N8N_BASE || job.n8n_base || 'https://n8n.srv1958282.hstgr.cloud').replace(/\/$/, '');
const KEY = process.env.RENDER_KEY || job.render_key || '';
if (KEY) console.log(`::add-mask::${KEY}`);
const jobId = String(job.job_id || Date.now());
const plot = String(job.plot || '').trim();
const line = String(job.line || 'code');
const phones = Array.isArray(job.phones) ? job.phones : undefined;

async function done(fields, file) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({job_id: jobId, plot, line, ...fields})) fd.append(k, String(v));
  if (file) fd.append('video', new Blob([fs.readFileSync(file)], {type: 'video/mp4'}), `AQO_plot${plot}_${line}.mp4`);
  const r = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
  console.log('n8n done webhook:', r.status);
}

async function getClip(fileId, out) {
  const r = await fetch(`${BASE}/webhook/aqo-video-file?file_id=${encodeURIComponent(fileId)}`, {headers: {'x-render-key': KEY}});
  if (!r.ok) throw new Error(`clip download failed (${r.status})`);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  const size = fs.statSync(out).size;
  if (size < 50_000) throw new Error('clip file too small');
}

try {
  if (!BASE || !KEY) throw new Error('missing N8N_BASE or RENDER_KEY');
  if (!['code', 'semi'].includes(line)) throw new Error(`line ${line} is not available yet`);
  let comp = 'Plot98';
  // Any plot other than the hand-made 98 (or 98 with force_auto): build its map scene from the city pack.
  if (line === 'code' && (plot !== '98' || job.force_auto)) {
    const args = ['scripts/plot/gen_plot.py', plot];
    if (job.pin) args.push('--pin', String(job.pin));
    if (job.district) args.push('--district', String(job.district));
    if (job.mujawara) args.push('--mujawara', String(job.mujawara));
    if (job.choice) args.push('--choice', String(job.choice));
    try {
      console.log(execFileSync('python3', args, {encoding: 'utf8'}));
    } catch (err) {
      const out = String(err.stdout || '');
      if (err.status === 3) { // several same-number plots near the rough pin: send a numbered map, the person replies with the right one
        const info = JSON.parse(out.trim().split('\n').pop());
        const fd = new FormData();
        for (const [k, v] of Object.entries({job_id: jobId, plot, line, status: 'choose', error: info.error, choose: JSON.stringify(info.choose)})) fd.append(k, String(v));
        fd.append('image', new Blob([fs.readFileSync(info.image)], {type: 'image/jpeg'}), `pick_${plot}.jpg`);
        const r = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
        console.log('n8n choose webhook:', r.status);
        process.exit(0);
      }
      let msg = out; try { msg = JSON.parse(out.trim().split('\n').pop()).error || out; } catch {}
      throw new Error(msg || 'map step failed');
    }
    comp = 'PlotAuto';
  } else if (plot !== '98') throw new Error(`plot ${plot}: semi line has only the plot 98 template so far`);
  if (line === 'semi') {
    const clips = job.clips || [];
    if (clips.length < 3) throw new Error('semi line needs 3 clips (day, villa, night)');
    const names = ['ai_day.mp4', 'ai_villa.mp4', 'ai_night.mp4'];
    for (let i = 0; i < 3; i++) await getClip(clips[i], `public/${names[i]}`);
    comp = 'Hybrid98';
  }
  const out = `out/AQO_plot${plot}_${line}.mp4`;
  fs.mkdirSync('out', {recursive: true});
  const props = JSON.stringify(phones ? {phones} : {});
  execFileSync('npx', ['remotion', 'render', 'src/index.ts', comp, out, '--scale=0.75', '--crf=28', '--x264-preset=slow',
    '--concurrency=1', '--gl=swiftshader', `--props=${props}`, '--log=info'], {stdio: 'inherit'});
  const mb = fs.statSync(out).size / 1e6;
  console.log('rendered', out, mb.toFixed(1), 'MB');
  await done({status: 'ok', size_mb: mb.toFixed(1)}, out);
} catch (e) {
  console.error(e);
  await done({status: 'error', error: String(e.message || e).slice(0, 300)}).catch(() => {});
  process.exit(1);
}
