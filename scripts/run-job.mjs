// Render one AQO video job (from a GitHub repository_dispatch payload) and send the MP4 back to n8n.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const ev = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const job = ev.client_payload || ev.inputs || {};
const BASE = (process.env.N8N_BASE || job.n8n_base || 'https://n8n.srv1958282.hstgr.cloud').replace(/\/$/, '');
const KEY = process.env.RENDER_KEY || job.render_key || '';
if (KEY && process.env.GITHUB_ACTIONS === 'true') console.log(`::add-mask::${KEY}`);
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
  if (plot !== '98') throw new Error(`plot ${plot} has no map scene yet (only 98 is ready)`);
  if (!['code', 'semi'].includes(line)) throw new Error(`line ${line} is not available yet`);
  let comp = 'Plot98';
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
  fs.writeFileSync('out/props.json', props);
  const r = spawnSync('npx', ['remotion', 'render', 'src/index.ts', comp, out, '--scale=0.75', '--crf=28', '--x264-preset=slow',
    '--concurrency=1', '--gl=' + (process.env.REMOTION_GL || 'swangle'), ...(process.env.CHROME_BIN ? ['--browser-executable=' + process.env.CHROME_BIN] : ['--chrome-mode=chrome-for-testing']), '--props=out/props.json', '--log=info'], {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024});
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  if (r.status !== 0) {
    const lines = ((r.stderr || '') + '\n' + (r.stdout || '')).split('\n').map((l) => l.trim()).filter(Boolean);
    const errs = [...new Set(lines.filter((l) => /error|webgl|fail|cannot|not found|enomem|killed/i.test(l) && !/^at /.test(l)).map((l) => l.slice(0, 160)))].slice(0, 4);
    const tail = (errs.length ? errs : lines.slice(-4)).join(' | ');
    throw new Error(`render failed (code ${r.status}${r.signal ? ', signal ' + r.signal : ''}): ${tail}`);
  }
  const mb = fs.statSync(out).size / 1e6;
  console.log('rendered', out, mb.toFixed(1), 'MB');
  await done({status: 'ok', size_mb: mb.toFixed(1)}, out);
} catch (e) {
  console.error(e);
  await done({status: 'error', error: String(e.message || e).slice(0, 700)}).catch(() => {});
  process.exit(1);
}
