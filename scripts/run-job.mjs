// Render one AQO video job (from a GitHub repository_dispatch payload) and send the MP4 back to n8n.
import fs from 'node:fs';
import os from 'node:os';
import {spawn, spawnSync, execFileSync} from 'node:child_process';
import {writeTimingSheet} from './timing-sheet.mjs';
import {buildVoice, autoLinesFor, scriptLines, probeSeconds} from './voice.mjs';
import {refitShots} from './voice-fit.mjs';
import {buildTimingSheet} from './timing-sheet.mjs';
import {durationIn, writeDuration} from './duration.mjs';
import {writeDirector, directorNote} from './director.mjs';
import {prepareDossier} from './dossier.mjs';
import {pickLook, lookNote, stripLook, unknownLooks, engineOf, LOOKS, LOOK_AR} from './look.mjs';
import {makeSizes} from './sizes.mjs';
import {master, inspect} from './master.mjs';
import {kitShots, kitCaption} from './ai-kit.mjs';

const ev = process.env.GITHUB_EVENT_PATH ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
// GitHub Actions: event file. CircleCI / other: JOB_PLOT, JOB_LINE, JOB_ID env vars.
const E = process.env, list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const job = ev.client_payload || ev.inputs || {plot: E.JOB_PLOT, line: E.JOB_LINE, job_id: E.JOB_ID, pin: E.JOB_PIN, district: E.JOB_DISTRICT,
  mujawara: E.JOB_MUJAWARA, choice: E.JOB_CHOICE, landmarks: E.JOB_LANDMARKS, landmark_photos: E.JOB_LANDMARK_PHOTOS, intro: E.JOB_INTRO, look: E.JOB_LOOK, show_plot: E.JOB_SHOW_PLOT, show_area: E.JOB_SHOW_AREA, detached: E.JOB_DETACHED, size: E.JOB_SIZE, edits_b64: E.JOB_EDITS_B64, dossier_b64: E.JOB_DOSSIER_B64, preview: E.JOB_PREVIEW, marks: E.JOB_MARKS,
  voice_mode: E.JOB_VOICE_MODE, voice_gender: E.JOB_VOICE_GENDER, script_b64: E.JOB_SCRIPT_B64, direction_b64: E.JOB_DIRECTION_B64, director: E.JOB_DIRECTOR, voice: E.JOB_VOICE, voice_from: E.JOB_VOICE_FROM, clips: list(E.JOB_CLIPS), ...(E.JOB_PHONES ? {phones: list(E.JOB_PHONES)} : {})};
const BASE = (process.env.N8N_BASE || job.n8n_base || 'https://n8n.srv1958282.hstgr.cloud').replace(/\/$/, '');
const KEY = process.env.RENDER_KEY || job.render_key || '';
if (KEY && process.env.GITHUB_ACTIONS === 'true') console.log(`::add-mask::${KEY}`);
const jobId = String(job.job_id || Date.now());
// preview = map + plan only (no video): lettered map, timing sheet, proposed script -> Telegram, wait for «نفّذ»
const PREVIEW = /^(1|yes|true|preview|معاينة)$/i.test(String(job.preview || '').trim());
const plot = String(job.plot || '').trim();
const line = String(job.line || 'code');
// «نص أوتوماتيك»: with his 3 AI clips -> the video; without them -> the start images + prompts to make them
const clipIds = (job.clips || []).filter(Boolean).slice(0, 3);
const KIT = line === 'semi' && clipIds.length < 3;
const phones = Array.isArray(job.phones) ? job.phones : undefined;
let timing = null; // set for PlotAuto videos
let shots = null; // the director's plan for PlotAuto videos
let voice = null; // voice-over clips for PlotAuto videos
let look = null; // visual style {look, said} for PlotAuto videos
let checkNote = ''; // what the automatic check found (map facts before the render, the finished file after it)
let wantLength = null; // seconds | 'auto' | null
let length = null; // how long the video is and why {seconds, note}
let engineNote = ''; // the new picture engine could not be used for this plot
let oddLook = ''; // «شكل …» with a word the factory does not know
let editsNote = ''; // which of the person's edits were applied
let dossier = {file: '', notes: [], landmarks: [], photos: []}; // «ملف القطعة»: his photos + notes for this plot

const styleNote = () => [length ? length.note : '', look ? lookNote(look, plot) : '', shots ? directorNote(shots, true) : ''].filter(Boolean).join('\n').slice(0, 1200);
async function done(fields, file) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({job_id: jobId, plot, line, ...fields})) fd.append(k, String(v));
  if (file) fd.append('video', new Blob([fs.readFileSync(file)], {type: 'video/mp4'}), `AQO_plot${plot}_${line}.mp4`);
  // timing sheet (start/end of every part) for writing the voice-over: text field + JSON file "timing"
  if (file && timing) {
    fd.append('timing_text', timing.text);
    fd.append('timing', new Blob([JSON.stringify(timing.json, null, 1)], {type: 'application/json'}), `AQO_plot${plot}_timing.json`);
  }
  // the director's shot list + anything it could not follow
  if (file && (shots || look)) fd.append('director_note', styleNote());
  // the person's edits this video applied (from gen_plot meta.edits_done), so the bot can say «اتطبق: …»
  if (file && (editsNote || checkNote)) fd.append('edits_note', [editsNote.slice(0, checkNote ? 600 : 900), checkNote.slice(0, 290)].filter(Boolean).join('\n'));
  // voice-over: which engine read it + anything the person should know (line too long, quota out...)
  if (file && voice) {
    fd.append('voice_engine', voice.mode === 'music' ? 'موسيقى بس' : voice.engine || 'بدون صوت');
    if (voice.notes.length) fd.append('voice_note', voice.notes.join('\n').slice(0, 900));
  }
  const r = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
  console.log('n8n done webhook:', r.status);
}

// the same video in the 4:5 post size, sent to the bot on its own. Runs after the main video was
// delivered, so a problem here never costs the person the video itself.
async function sendSizes(file) {
  for (const {size, file: f} of makeSizes(file)) {
    const fd = new FormData();
    for (const [k, v] of Object.entries({job_id: jobId, plot, line, status: 'size', size, size_mb: (fs.statSync(f).size / 1e6).toFixed(1)})) fd.append(k, String(v));
    fd.append('video', new Blob([fs.readFileSync(f)], {type: 'video/mp4'}), f.split('/').pop());
    const r = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
    console.log(`n8n size webhook (${size}):`, r.status);
    fs.rmSync(f, {force: true}); // Telegram keeps the only copy
  }
}

// ---------- preview (before any render) ----------
const dist = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m / 10) * 10 || m} م` : `${(m / 1000).toFixed(1)} كم`);
function previewText(pv, meta, notes = []) {
  const c = pv.choice || {}, L = [];
  const who = `قطعة ${pv.plot}${pv.district ? ' — ' + pv.district : ''}`;
  L.push(`👀 معاينة ${who} (قبل التصنيع، لسه مفيش فيديو)`, '', '📍 اللي المصنع فاهمه:');
  if (c.zone) L.push(`🏛️ أكبر منطقة خدمات: ${c.zone === 'رسمك' ? 'اللي ظللتها' : 'حرف ' + c.zone} — على بعد ${dist(c.zone_m)}${c.zone_front ? ' (قدام القطعة، الشارع بس اللي بينهم)' : ''}`);
  else L.push('🏛️ أكبر منطقة خدمات: مش محددة (هيعرض أقرب الخدمات من الخريطة)');
  const mains = (c.main || []).map((n, i) => {
    const m = c.main_m[i];  // a street without a number is off the map only when it is really far: the preview shows 175 m each way
    return n ? `${n === 'رسمك' ? 'اللي رسمته' : 'شارع ' + n} (${dist(m)})` : `شارع من غير رقم على بعد ${dist(m)}${m > 240 ? ' (برا الخريطة دي)' : ''}`;
  });
  L.push(`🛣️ الشارع الرئيسي: ${mains.length ? mains.join(' و') : 'مش لاقي'}`);
  if (c.green) L.push(`🌳 أقرب مسطح أخضر: حرف ${c.green} — ${dist(c.green_m)}`);
  else if (c.green_m) L.push(`🌳 أقرب مسطح أخضر: على بعد ${dist(c.green_m)}`);
  L.push(c.route ? `🚗 مسار منوّر وعربية من القطعة للشارع الرئيسي${c.route_drawn ? ' (على المسار اللي رسمته)' : ''}` : '🚗 مسار للشارع الرئيسي: مش لاقي طريق واضح');
  if ((meta.edits_done || []).length) L.push('', '✅ اتطبق من تعديلاتك: ' + meta.edits_done.join('، '));
  const dz = [...dossier.notes, ...(pv.dossier_done || [])];
  if (dz.length) L.push('', '📎 فهمت من ملف القطعة:', ...dz.map((x) => '• ' + x));
  for (const n of [...(pv.mark_notes || []), ...notes]) L.push('⚠️ ' + n);
  const lets = (pv.letters || []).map((x) => `${x.l} ${x.kind === 'green' ? 'أخضر' : 'فاضية'} ${dist(x.m)}`);
  if (lets.length) L.push('', '🔤 الحروف: ' + lets.join(' • '));
  L.push('', '✏️ للتصحيح: رد على الصورة بـ «ب خدمات، 2 شارع رئيسي»، أو ارسم على الصورة نفسها: ظلل منطقة الخدمات وارسم خط الشارع الرئيسي، واكتب في التعليق اللون (مثلاً: الأصفر خدمات، الأحمر شارع رئيسي، الأزرق المسار).');
  return L.join('\n').slice(0, 3900);
}
async function sendPreview() {
  const pv = JSON.parse(fs.readFileSync('out/preview.json', 'utf8'));
  const plotData = JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8')), meta = plotData.meta || {};
  // the words the video would say: his script (if he sent one) or the factory's own commentary, «ثانية: نص» per line
  let script = String(job.script || '');
  if (!script && job.script_b64) { try { script = Buffer.from(String(job.script_b64), 'base64').toString('utf8'); } catch {} }
  let lines = [], own = false;
  if (timing) {
    if (script.trim()) { lines = scriptLines(timing.json, script).lines; own = true; }
    if (!lines.length) lines = autoLinesFor(timing.json, plotData, JSON.parse(fs.readFileSync('src/auto/timing.json', 'utf8')));
  }
  const fmt = (x) => (Math.round(x * 10) / 10).toString();
  const scriptText = (own ? '🎙️ اسكريبتك على التوقيت:\n' : '🎙️ الاسكريبت المقترح (انسخه وعدّل فيه وابعته «اسكريبت ' + plot + ': …»):\n') +
    lines.map((l) => `${fmt(l.from)}: ${l.text}`).join('\n');
  const fd = new FormData();
  for (const [k, v] of Object.entries({job_id: jobId, plot, line, status: 'preview', preview_text: previewText(pv, meta),
    preview_json: JSON.stringify({letters: pv.letters.map((x) => ({l: x.l, at: x.at})), streets: pv.streets.map((x) => ({n: x.n, at: x.at})), choice: pv.choice}),
    script_text: scriptText.slice(0, 3900)})) fd.append(k, String(v));
  if (timing) fd.append('timing_text', timing.text);
  if (shots || look) fd.append('director_note', styleNote());
  if (editsNote) fd.append('edits_note', editsNote.slice(0, 900));
  fd.append('image', new Blob([fs.readFileSync('out/preview.jpg')], {type: 'image/jpeg'}), `preview_${plot}.jpg`);
  const r = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
  console.log('n8n preview webhook:', r.status);
}

// ---------- «نص أوتوماتيك»: start images + prompts for the AI clips ----------
const chromeFlags = ['--concurrency=1', '--gl=' + (process.env.REMOTION_GL || 'swangle'),
  ...(process.env.CHROME_BIN ? ['--browser-executable=' + process.env.CHROME_BIN] : ['--chrome-mode=chrome-for-testing'])];
// a long spawnSync blocks node, so it misses that n8n closed an idle connection and the next upload fails (EPIPE): let it notice first
const settle = () => new Promise((ok) => setTimeout(ok, 200));
async function sendKit() {
  const dir = 'out/kit';
  fs.rmSync(dir, {recursive: true, force: true});
  const r = spawnSync('npx', ['remotion', 'render', 'src/index.ts', 'PlotStill', dir, '--sequence', '--image-format=jpeg', '--jpeg-quality=92', '--scale=0.6667', ...chromeFlags], {encoding: 'utf8', maxBuffer: 64 << 20});
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => /\.jpe?g$/.test(x)).sort() : [];
  if (r.status !== 0 || files.length < 3) throw new Error('start images failed: ' + String(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ').slice(0, 400));
  await settle();
  const shots3 = kitShots(JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8')));
  for (const [i, s] of shots3.entries()) {
    const fd = new FormData();
    for (const [k, v] of Object.entries({job_id: jobId, plot, line, status: 'kit', clip: s.n, caption: kitCaption(plot, s)})) fd.append(k, String(v));
    fd.append('image', new Blob([fs.readFileSync(`${dir}/${files[i]}`)], {type: 'image/jpeg'}), `aqo_${plot}_clip${s.n}.jpg`);
    const res = await fetch(`${BASE}/webhook/aqo-video-done`, {method: 'POST', headers: {'x-render-key': KEY}, body: fd});
    console.log(`n8n kit webhook ${s.n}:`, res.status);
    if (!res.ok) throw new Error(`kit image ${s.n} not delivered (${res.status})`);
    await new Promise((ok) => setTimeout(ok, 2500)); // n8n answers before it sends: keep 1, 2, 3 in order in the chat
  }
}
// his clips -> public/ai_clipN.mp4, with their real length
async function getAiClips() {
  const list = [];
  for (const [i, id] of clipIds.entries()) {
    const src = `ai_clip${i + 1}.mp4`;
    try { await getClip(id, `public/${src}`); }
    catch (e) { throw new Error(`مقطع ${i + 1} مانزلش من تليجرام. ابعته تاني كفيديو أقل من 20 ميجا (${e.message})`); }
    const p = spawnSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', `public/${src}`], {encoding: 'utf8'});
    let dur = 0; try { const j = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'))); dur = j.streams?.length ? Number(j.format.duration) : 0; } catch {}
    if (!(dur > 1)) throw new Error(`مقطع ${i + 1} مش فيديو سليم. نزّله تاني من Flow وابعته للبوت`);
    list.push({src, dur: Math.round(dur * 100) / 100});
  }
  return list;
}

async function getClip(fileId, out, minSize = 50_000) {
  const r = await fetch(`${BASE}/webhook/aqo-video-file?file_id=${encodeURIComponent(fileId)}`, {headers: {'x-render-key': KEY}});
  if (!r.ok) throw new Error(`clip download failed (${r.status})`);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  const size = fs.statSync(out).size;
  if (size < minSize) throw new Error('file too small');
}

try {
  if (!BASE || !KEY) throw new Error('missing N8N_BASE or RENDER_KEY');
  if (!['code', 'semi'].includes(line)) throw new Error(`line ${line} is not available yet`);
  // Every plot, 98 included, is built from the city map: styles, edits, voice and quality gates work the same for all.
  // (98 used to get its old hand-made composition here whatever he asked for, and in any district.)
  const comp = 'PlotAuto';
  if (plot === '98' && !job.district && !job.pin) job.district = 'الروضة';
  {
    const args = ['scripts/plot/gen_plot.py', plot];
    // the video's style: the plot's own one, or the last one he named in anything he wrote (photo notes < script < direction < edits < «look»).
    // Those words are an order to the factory, so they are taken out of the texts before anything reads or speaks them.
    const text = (k) => { try { return String(job[k] || '') || Buffer.from(String(job[k + '_b64'] || '').replace(/\s/g, ''), 'base64').toString('utf8'); } catch { return ''; } };
    const said = {dossier: text('dossier'), script: text('script'), direction: text('direction'), edits: text('edits')};
    // real AI clips and their start pictures only fit the realistic style
    look = line === 'semi' || KIT ? {look: 'classic', said: true} : pickLook({plot, param: job.look, texts: Object.values(said)});
    oddLook = unknownLooks(said.edits).pop() || '';
    for (const [k, v] of Object.entries(said)) if (stripLook(v) !== v) { job[k] = stripLook(v); delete job[k + '_b64']; }
    // «المدة 45 ثانية» (form or edit) is an order too: read it and take it out of the edits
    const ed = durationIn(text('edits')); wantLength = durationIn(`المدة ${String(job.duration || '').trim()}`).want ?? ed.want;
    if (ed.want !== null) { job.edits = ed.rest; delete job.edits_b64; }
    // which engine draws it (README, «Picture engine v2»); real AI clips keep the earlier one they were matched to
    const engine = line === 'semi' || KIT ? {look: look.look, visual: ''} : engineOf(look.look);
    args.push('--look', engine.look);
    console.log(lookNote(look, plot));
    // «ملف القطعة»: download his photos, sort them by caption (or one Gemini request), keep his feature notes
    try { dossier = await prepareDossier(job, getClip); } catch (e) { console.log('dossier skipped:', e.message); dossier.notes.push('ملف القطعة ماتقراش: ' + String(e.message).slice(0, 80)); }
    if (dossier.file) args.push('--dossier', dossier.file);
    if (dossier.landmarks.length) job.landmarks = [job.landmarks, ...dossier.landmarks].filter(Boolean).join(';');
    if (job.pin) args.push('--pin', String(job.pin));
    if (job.district) args.push('--district', String(job.district));
    if (job.mujawara) args.push('--mujawara', String(job.mujawara));
    if (job.choice) args.push('--choice', String(job.choice));
    if (job.landmarks) args.push('--landmarks', String(job.landmarks));
    if (job.show_plot) args.push('--show-plot', String(job.show_plot));
    if (job.show_area) args.push('--show-area', String(job.show_area));
    if (job.size) args.push('--size', String(job.size)); // plot area typed in the form
    if (job.detached) args.push('--detached', String(job.detached)); // corner «غير ملتصق» -> garden
    // the person's saved edits for this plot (bot «تعديل N: …»): plain text, read by rules in gen_plot (services zone, main street...)
    const edits = job.edits || (job.edits_b64 ? Buffer.from(String(job.edits_b64).replace(/\s/g, ''), 'base64').toString('utf8') : '');
    if (edits.trim()) args.push('--edits', edits.trim());
    // his drawings: photos of the preview map with a shaded services area / a coloured main street or route
    // ("telegram_file_id;file_id…", downloaded through n8n like the clips)
    const marks = [];
    for (const [i, fid] of String(job.marks || '').split(/[;,\s]+/).filter(Boolean).entries()) {
      try { fs.mkdirSync('out', {recursive: true}); await getClip(fid.trim(), `out/mark${i}.jpg`, 3_000); marks.push(`out/mark${i}.jpg`); }
      catch (e) { console.log('drawing skipped:', e.message); }
    }
    if (marks.length) args.push('--marks', marks.join(';'));
    if (PREVIEW) { fs.mkdirSync('out', {recursive: true}); args.push('--preview', 'out/preview.jpg', '--tex', '64'); }
    // photos of requested places: "name|telegram_file_id;..." -> downloaded through n8n, passed as "name|path"
    const photos = [];
    for (const [i, part] of String(job.landmark_photos || '').split(';').filter((x) => x.includes('|')).entries()) {
      const [nm, fid] = part.split('|');
      try { fs.mkdirSync('out', {recursive: true}); await getClip(fid.trim(), `out/lmphoto${i}.jpg`, 5_000); photos.push(`${nm.trim()}|out/lmphoto${i}.jpg`); }
      catch (e) { console.log('landmark photo skipped:', nm, e.message); }
    }
    photos.push(...dossier.photos);
    if (photos.length) args.push('--photos', photos.join(';'));
    // a different opening each video (clouds / globe / night) unless the request names one
    args.push('--intro', line === 'semi' ? 'clouds' : String(job.intro || ['clouds', 'globe', 'night'][Number(String(jobId).replace(/\D/g, '').slice(-6) || Date.now()) % 3]));
    const runMap = (extra = []) => execFileSync(process.env.PYTHON || 'python3', [...args, ...extra], {encoding: 'utf8', maxBuffer: 64 << 20});
    try {
      const crashed = (e) => { if (e.status === 2 || e.status === 3) throw e; return String(e.stderr || e.message).trim().split('\n').slice(-4).join(' | '); };
      try {
        try { console.log(runMap(engine.visual && !PREVIEW ? ['--visual', engine.visual] : [])); }
        catch (e) { if (!engine.visual || PREVIEW) throw e; console.log('new picture engine skipped, using the earlier one:', crashed(e)); console.log(runMap()); engineNote = 'الشكل الجديد ماركبش على القطعة دي، فالفيديو طلع بالشكل القديم'; }
      } catch (err0) {
        // a crash (not a clean «plot not found» / «pick one» answer) must never lose the video: log the real error and retry
        // once without the optional extras (open-land zone, street route search)
        if (err0.status === 2 || err0.status === 3) throw err0;
        console.log('map step crashed, retrying in safe mode:', String(err0.stderr || err0.message).trim().split('\n').slice(-4).join(' | '));
        console.log(runMap(['--safe']));
      }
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
      let msg = ''; try { msg = JSON.parse(out.trim().split('\n').pop()).error || ''; } catch {}
      // no clean error message: show the real reason (last lines of stderr), not a warning line from stdout
      if (!msg) msg = 'map step failed: ' + String(err.stderr || err.message || '').trim().split('\n').slice(-3).join(' | ').slice(0, 500);
      throw new Error(msg);
    }
    if (KIT) { await sendKit(); process.exit(0); }
    if (line === 'semi') {
      const pj = JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8'));
      pj.meta.ai_clips = await getAiClips();
      fs.writeFileSync('src/auto/plot.json', JSON.stringify(pj));
    }
    try {
      const m = JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8')).meta || {};
      if (look.said && line !== 'semi') m.edits_done = [`الشكل (${LOOK_AR[look.look]})`, ...(m.edits_done || [])];
      if (m.edits || (look.said && line !== 'semi')) editsNote = (m.edits_done || []).length ? 'اتطبق من تعديلاتك: ' + m.edits_done.join('، ') : 'تعديلاتك وصلت، بس مافيهاش حاجة المصنع يعرف يطبقها لوحده لسه';
      if (oddLook) editsNote = [`⚠️ «${oddLook.slice(0, 40)}» مش من الأشكال المعروفة. الأشكال: ${LOOKS.map((k) => LOOK_AR[k]).join('، ')}`, editsNote].filter(Boolean).join('\n');
      // «فهمت كده»: where each of his photos / notes went in the video
      const dz = [...dossier.notes, ...(m.dossier_done || [])];
      if (dz.length) editsNote = [editsNote, '📎 ملف القطعة:\n' + dz.map((x) => '• ' + x).join('\n')].filter(Boolean).join('\n');
      const off = (m.mark_notes || []).filter((x) => x.startsWith('المساحة المكتوبة')); if (off.length) editsNote = [editsNote, ...off.map((x) => '⚠️ ' + x)].filter(Boolean).join('\n'); // the map's area was used, not the typed one
    } catch (e) {}
    // how long the video is and which places the camera visits: his wish, or what this plot's facts need
    try {
      let floor = 0;
      if (job.voice) { // his own recording is never cut
        fs.mkdirSync('out', {recursive: true}); await getClip(String(job.voice).trim(), 'out/note.ogg', 2_000);
        floor = probeSeconds('out/note.ogg') + Math.max(0, Number(String(job.voice_from || '0').replace(/[^\d.]/g, '')) || 0) + 0.5;
      }
      const script = (() => { try { return String(job.script || '') || Buffer.from(String(job.script_b64 || ''), 'base64').toString('utf8'); } catch { return ''; } })();
      length = writeDuration({want: wantLength, script, floor}); console.log(length.note);
    } catch (e) { console.log('length plan skipped (65 s):', e.message); }
    // the director: camera moves / light / effects per part from the script's «||» text and the direction field
    try { shots = writeDirector(job); if (shots) console.log(directorNote(shots)); } catch (e) { console.log('director skipped (classic camera):', e.message); fs.writeFileSync('src/auto/shots.json', '{"parts":[]}'); }
    try { timing = writeTimingSheet(); } catch (e) { console.log('timing sheet skipped:', e.message); }
    if (PREVIEW) { await sendPreview(); process.exit(0); }
    if (timing) {
      try {
        const plotData = JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8'));
        // the parts are re-timed to the real length of each spoken line, so picture and voice stay together
        const tmFile = 'src/auto/timing.json', TM = JSON.parse(fs.readFileSync(tmFile, 'utf8'));
        voice = await buildVoice(job, timing.json, plotData, getClip, TM, (T2) => {
          fs.writeFileSync(tmFile, JSON.stringify(T2));
          const segs = buildTimingSheet(plotData, T2).segments;
          if (shots?.parts?.length) { shots = refitShots(shots, segs, T2.fps || 30); fs.writeFileSync('src/auto/shots.json', JSON.stringify(shots)); }
          timing = writeTimingSheet();
          return timing.json;
        });
        console.log('voice:', voice.mode, voice.engine, voice.clips.length, 'clips', voice.notes.join(' | '));
      } catch (e) {
        console.log('voice-over skipped:', e.message);
        voice = {mode: 'error', engine: '', clips: [], notes: [`الصوت ماتركبش (${String(e.message).slice(0, 120)}) — الفيديو طالع بالموسيقى بس`]};
      }
    }
  }
  const out = `out/AQO_plot${plot}_${line}.mp4`;
  fs.mkdirSync('out', {recursive: true});
  const props = JSON.stringify({...(phones ? {phones} : {}), ...(voice?.clips.length ? {voice: voice.clips} : {})});
  fs.writeFileSync('out/props.json', props);
  const total = JSON.parse(fs.readFileSync('src/auto/timing.json', 'utf8')).end; // frames of PlotAuto
  const procs = Math.max(1, Number(process.env.RENDER_PROCS || 1));
  const base = ['remotion', 'render', 'src/index.ts', comp];
  // light compression here: master.mjs makes the final file. The rate cap keeps the raw file sendable when that step is skipped
  const flags = ['--scale=0.75', '--crf=21', '--x264-preset=medium', '--max-rate=5000k', '--buffer-size=10000k', ...chromeFlags, '--props=out/props.json', '--log=info'];
  // the sound of the whole video in one piece (about half a minute, no 3D), put on the joined picture below. If that fails
  // the parts carry their own sound as before.
  const sound = 'out/sound.wav'; let whole = false;
  if (procs > 1) {
    fs.rmSync(sound, {force: true});
    const w = spawnSync('npx', ['remotion', 'render', 'src/index.ts', 'PlotSound', sound, '--codec=wav', '--props=out/props.json', '--log=error', ...chromeFlags.filter((x) => !x.startsWith('--concurrency')), `--concurrency=${Math.min(4, os.cpus().length)}`], {encoding: 'utf8', maxBuffer: 64 << 20, timeout: 240_000});
    whole = w.status === 0 && fs.existsSync(sound) && Math.abs(fs.statSync(sound).size / (48000 * 4) - total / 30) < 0.5;
    console.log('sound in one piece:', whole ? 'ok' : 'failed, using the sound of the parts ' + String(w.stderr || w.error || '').slice(-300));
  }
  let r;
  if (procs === 1) r = spawnSync('npx', [...base, out, ...flags], {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024});
  else {
    // parallel: N processes, each a frame range (concurrency=1 each avoids stale-frame jitter), then concat
    const per = Math.ceil(total / procs);
    const jobs = [];
    for (let i = 0; i < procs; i++) {
      const a = i * per, b = Math.min(total - 1, a + per - 1);
      if (a > b) break;
      jobs.push(new Promise((res) => {
        const c = spawn('npx', [...base, `out/part${i}.mp4`, ...flags, ...(whole ? ['--muted'] : []), `--frames=${a}-${b}`]);
        let o = '', last = -1;
        const eat = (d) => {
          o += d; if (o.length > 4e6) o = o.slice(-2e6);
          // show progress every ~10% so the CI log is not silent
          const m = [...String(d).matchAll(/Rendered (\d+)\/(\d+)/g)].pop();
          if (m) { const pct = Math.floor((100 * m[1]) / m[2] / 10) * 10; if (pct > last) { last = pct; console.log(`part ${i}: ${pct}%`); } }
        };
        c.stdout.on('data', eat); c.stderr.on('data', eat);
        c.on('close', (code, signal) => res({code, signal, o}));
      }));
    }
    const rs = await Promise.all(jobs);
    const bad = rs.find((x) => x.code !== 0);
    if (bad) r = {status: bad.code, signal: bad.signal, stdout: '', stderr: bad.o};
    else {
      fs.writeFileSync('out/list.txt', rs.map((_, i) => `file part${i}.mp4`).join('\n'));
      // re-encode audio only (continuous), copy video
      r = spawnSync('npx', ['remotion', 'ffmpeg', '-y', '-f', 'concat', '-i', 'out/list.txt', ...(whole ? ['-i', sound, '-map', '0:v:0', '-map', '1:a:0'] : []), '-c:v', 'copy', '-c:a', 'aac', '-b:a', whole ? '192k' : '128k', out], {encoding: 'utf8'});
    }
  }
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  if (r.status !== 0) {
    const lines = ((r.stderr || '') + '\n' + (r.stdout || '')).split('\n').map((l) => l.trim()).filter(Boolean);
    const errs = [...new Set(lines.filter((l) => /error|webgl|fail|cannot|not found|enomem|killed/i.test(l) && !/^at /.test(l)).map((l) => l.slice(0, 160)))].slice(0, 4);
    const tail = (errs.length ? errs : lines.slice(-4)).join(' | ');
    throw new Error(`render failed (code ${r.status}${r.signal ? ', signal ' + r.signal : ''}): ${tail}`);
  }
  await settle();
  // sound level, colours, 1080x1920. A failure or a job near its time limit never costs the person the video
  const minutes = process.uptime() / 60, LIMIT = Number(process.env.JOB_MINUTES || 60);
  try {
    if (minutes < LIMIT - 4) { const m = out.replace(/\.mp4$/, '_master.mp4'); master(out, m, {fast: minutes > LIMIT - 9}); fs.renameSync(m, out); }
    else console.log('mastering skipped: job is', minutes.toFixed(0), 'minutes old');
  } catch (e) { console.log('mastering skipped, sending the rendered file:', e.message); }
  // the automatic check: reports, never stops
  const found = engineNote ? [engineNote] : [];
  try { found.push(...(JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8')).meta?.qa || [])); } catch {}
  try { if (minutes < LIMIT - 4) found.push(...inspect(out, {seconds: total / 30})); } catch (e) { console.log('check skipped:', e.message); }
  if (found.length) checkNote = '🔎 الفحص التلقائي لاحظ:\n' + [...new Set(found)].slice(0, 4).map((x) => '• ' + x).join('\n');
  console.log('automatic check:', found.length ? found.join(' | ') : 'ok');
  await settle();
  const mb = fs.statSync(out).size / 1e6;
  console.log('rendered', out, mb.toFixed(1), 'MB');
  await done({status: 'ok', size_mb: mb.toFixed(1)}, out);
  try { await sendSizes(out); } catch (e) { console.log('publishing sizes skipped:', e.message); }
} catch (e) {
  console.error(e);
  await done({status: 'error', error: String(e.message || e).slice(0, 700)}).catch(() => {});
  process.exit(1);
}
