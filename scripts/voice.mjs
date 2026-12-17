// Voice-over for PlotAuto videos. Builds the voice clips + their start frames, which VideoAuto plays over the
// picture while it lowers the music ("ducking").
//   mode auto   (default): the factory writes the commentary itself from the timing sheet (plot data)
//   mode script          : the person's own text, one line per part of the timing sheet, in order
//   mode voice           : the person's own recording (Telegram voice note), placed from second `voice_from`
//   mode music           : no voice, music only (old behaviour)
// Text -> speech: Google Gemini TTS (free AI Studio key in GEMINI_API_KEY, ~10 requests/day -> ONE request per
// video), and Microsoft Edge Egyptian voices (edge-tts, free, no key) when Gemini is missing / out of quota.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync, execFileSync} from 'node:child_process';
import {scriptRows, splitLine} from './director.mjs';

const DIR = 'public/voice';
const SR = 24000; // Gemini returns 16-bit mono PCM at 24 kHz
const MAX_RATE = 1.15; // a line longer than its part is sped up at most 15%
const LEAD = 0.3, GAP = 0.15; // seconds after the part starts / between two lines
const VOICES = {
  gemini: {female: 'Kore', male: 'Charon'},
  edge: {female: 'ar-EG-SalmaNeural', male: 'ar-EG-ShakirNeural'},
};

// ---------- text ----------
const digitsAr = (s) => String(s);
export function spokenDistance(m) {
  m = Math.round(Number(m) || 0);
  // same rounding as the card on screen (10 m steps under 1 km), so the voice never says a different number
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} متر`;
  const km = Math.floor(m / 1000), rest = Math.round((m % 1000) / 100) * 100;
  const k = km === 1 ? 'كيلو' : km === 2 ? '2 كيلو' : `${km} كيلو`;
  return rest ? `${k} و${rest} متر` : k;
}

// last line of EVERY video (also added after the person's script when it has no line for the ending)
export const OUTRO_LINE = 'لو عجبك الفيديو، لايك وشير وتابعنا… ولو عندك عقار وعايزه يتباع أسرع، كلمنا';

// commentary the factory writes on its own (Egyptian Arabic, short enough for each part)
export function autoLines(t, plot) {
  const meta = plot.meta || {}, lms = plot.landmarks || [];
  const showPlot = meta.show_plot !== false, showArea = meta.show_area !== false;
  const dist = showArea && meta.district ? (/^(حي|منطقة|مجاورة)/.test(meta.district) ? meta.district : `حي ${meta.district}`) : '';
  const roads = meta.main_roads || [];
  const L = {};
  L.intro = 'مدينة السادات… فرصة جديدة مستنياك';
  L.district = dist ? `وفي قلب ${dist}` : 'وفي قلب مدينة السادات';
  L.plot = showPlot ? `قطعة رقم ${digitsAr(meta.plot)}` : 'القطعة دي مكانها مميز';
  L.numbers = meta.front > 0 && meta.depth > 0
    ? `مساحتها ${meta.area} متر، ${Math.round(meta.front)} في ${Math.round(meta.depth)}`
    : `مساحتها ${meta.area} متر`;
  L.facade = meta.corner ? `واجهتها ${meta.facade || ''}، وكمان ناصية` : `واجهتها ${meta.facade || ''}`;
  if (meta.detached) L.facade += meta.detached_nostrip ? '، وغير ملتصقة، يعني مفيش مباني ملاصقة ليها' : '، ومعاها مساحة زيادة تعملها جنينة';
  const fr = roads.find((r) => r.on && r.note);
  L.area = fr ? `على شارع رئيسي ${fr.note}` : roads.some((r) => r.on) ? 'على شارع رئيسي، وكل حاجة حواليك قريبة' : 'وسط منطقة كاملة الخدمات';
  lms.forEach((l, i) => {
    let tx = `${l.name}… على بعد ${spokenDistance(l.m ?? 0)}`;
    // the district's services zone: say what is in it (Islam: mosque, schools, institutes, malls, nursery, hospital)
    if (l.key === 'zone' && l.items && l.items.length) tx += `، فيها ${l.items.slice(0, 4).join(' و')}`;
    L[`service_${i + 1}`] = tx;
  });
  // his feature notes («ملف القطعة»): the first two are said over the features screen (the part is ~5 s)
  const feats = (plot.features || []).filter((x) => x.length <= 40).slice(0, 2);
  L.overview = feats.length ? `ومن مميزاتها: ${feats.join('، و')}` : 'كل اللي محتاجه… جنبك';
  L.outro = OUTRO_LINE;
  return t.segments.map((g) => ({id: g.id, from: g.from, to: g.to, text: L[g.id] || ''})).filter((x) => x.text);
}

// the person's script: one line per part, in the order of the timing sheet; "-" or an empty line skips a part.
// A line may also start with the second it should begin at: "12: نص" or "12.5 - نص".
export function scriptLines(t, script) {
  // «نص || كاميرا»: only the text before «||» is spoken; the camera part goes to the director (scripts/director.mjs)
  const raw = scriptRows(script).map((row) => { const m = row.match(/^(\d+(?:\.\d+)?\s*[:\-–]\s*)(.+)$/); return m ? (splitLine(m[2]).voice ? m[1] + splitLine(m[2]).voice : '') : splitLine(row).voice; });
  while (raw.length && !raw[raw.length - 1]) raw.pop();
  const out = [], notes = [];
  raw.forEach((line, i) => {
    const m = line.match(/^(\d+(?:\.\d+)?)\s*[:\-–]\s*(.+)$/);
    const g = t.segments[i];
    if (m) { const at = Number(m[1]); const seg = t.segments.find((s) => at >= s.from && at < s.to) || t.segments.at(-1); out.push({id: seg.id, from: at, to: seg.to, text: m[2]}); return; }
    if (!line || line === '-') return;
    if (!g) { notes.push(`سطر ${i + 1} زيادة عن أجزاء الفيديو (${t.segments.length}) فاتشال`); return; }
    out.push({id: g.id, from: g.from, to: g.to, text: line});
  });
  return {lines: out.sort((a, b) => a.from - b.from), notes};
}

// ---------- audio helpers ----------
function wav(pcm, file) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}

// split one long PCM (all lines read with pauses between them) at the n-1 longest silences
export function splitPcm(pcm, n) {
  const win = Math.round(SR * 0.02), samples = Math.floor(pcm.length / 2), rms = [];
  for (let i = 0; i + win <= samples; i += win) {
    let s = 0; for (let k = i; k < i + win; k++) { const v = pcm.readInt16LE(k * 2); s += v * v; }
    rms.push(Math.sqrt(s / win));
  }
  const peak = Math.max(1, ...rms), quiet = peak * 0.03;
  const gaps = []; let st = -1;
  rms.forEach((r, i) => { if (r < quiet) { if (st < 0) st = i; } else if (st >= 0) { gaps.push([st, i]); st = -1; } });
  const first = rms.findIndex((r) => r >= quiet), last = rms.length - 1 - [...rms].reverse().findIndex((r) => r >= quiet);
  const inner = gaps.filter(([a, b]) => a > first && b <= last && (b - a) * 0.02 >= 0.35);
  if (inner.length < n - 1) return null;
  const cut = inner.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, n - 1).sort((x, y) => x[0] - y[0]);
  const bounds = [first, ...cut.flatMap(([a, b]) => [a, b]), last + 1];
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, bounds[2 * i] - 3) * win, b = Math.min(rms.length, bounds[2 * i + 1] + 4) * win;
    parts.push(pcm.subarray(a * 2, b * 2));
  }
  return parts;
}

function probeSeconds(file) {
  const r = spawnSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {encoding: 'utf8'});
  const d = parseFloat(String(r.stdout).trim());
  return Number.isFinite(d) ? d : 0;
}

// ---------- engines ----------
async function geminiTTS(lines, gender) {
  // the key may be saved in CircleCI under another name (Islam's is «GEMINI_API_KEY_joker», maybe with a space):
  // take GEMINI_API_KEY, else any variable whose name starts with it
  const key = process.env.GEMINI_API_KEY || (Object.entries(process.env).find(([k, v]) => /^\s*GEMINI_API_KEY/i.test(k) && String(v || '').trim()) || [])[1]?.trim();
  if (!key) throw new Error('no GEMINI_API_KEY');
  const voice = VOICES.gemini[gender] || VOICES.gemini.female;
  // the newest / most natural model first; a model that is missing (404) or out of free quota (429) hands over to the next one
  const models = (process.env.GEMINI_TTS_MODEL || 'gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts').split(',').map((x) => x.trim()).filter(Boolean);
  // direction for a human, unhurried performance (not an "announcer" read)
  const prompt = 'أنت معلّق بشري حقيقي بتحكي لصاحبك عن فرصة عقارية عجبتك فعلاً، بلهجة مصرية عادية وطبيعية جداً. ' +
    'اتكلم بنبرة دافية وهادية وواثقة، من غير مبالغة ولا صوت إعلانات ولا قراءة حروف. ' +
    'خلّي الإيقاع طبيعي: ابطأ شوية عند الأرقام والمسافات، وخد نفس بسيط عند الفاصلة، وانزل بصوتك آخر كل جملة زي ما الناس بتتكلم. ' +
    'اسكت ثانيتين كاملين بين كل جملة والتانية، ومتقولش أرقام الجمل:\n\n' + lines.map((l) => l.text).join('\n\n');
  const fails = [];
  for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': key},
      body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {responseModalities: ['AUDIO'],
        speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: voice}}}}}),
    });
    if (!r.ok) { fails.push(`${model}: ${r.status} ${(await r.text()).slice(0, 120).replace(/\s+/g, ' ')}`); continue; }
    const j = await r.json();
    const b64 = j?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
    if (!b64) { fails.push(`${model}: no audio`); continue; }
    const parts = splitPcm(Buffer.from(b64, 'base64'), lines.length);
    if (!parts) { fails.push(`${model}: could not split into lines`); continue; }
    const clips = parts.map((p, i) => { const f = path.join(DIR, `v${i}.wav`); wav(p, f); return {file: f, sec: p.length / 2 / SR}; });
    clips.model = model;
    return clips;
  }
  throw new Error('Gemini TTS failed — ' + fails.join(' | '));
}

function edgeTTS(lines, gender) {
  const voice = VOICES.edge[gender] || VOICES.edge.female;
  const bin = process.env.EDGE_TTS || 'edge-tts';
  return lines.map((l, i) => {
    const f = path.join(DIR, `v${i}.mp3`);
    execFileSync(bin, ['--voice', voice, '--rate=+5%', '--text', l.text, '--write-media', f], {stdio: 'pipe'});
    return {file: f, sec: probeSeconds(f)};
  });
}

// ---------- placement ----------
export function place(lines, clips, fps, end) {
  const out = [], notes = [];
  let prevEnd = 0;
  lines.forEach((l, i) => {
    const c = clips[i]; if (!c || !c.sec) return;
    const start = Math.max(l.from + LEAD, prevEnd + GAP);
    const room = Math.max(0.5, l.to - start - 0.1);
    const rate = Math.min(MAX_RATE, Math.max(1, c.sec / room));
    const len = c.sec / rate;
    if (start + len > l.to + 0.05) notes.push(`«${l.text.slice(0, 30)}» أطول من مكانها بـ ${(start + len - l.to).toFixed(1)} ث`);
    if (start + len > end) { notes.push(`«${l.text.slice(0, 30)}» بتعدّي آخر الفيديو فاتشالت`); return; }
    out.push({src: c.file.replace(/^public\//, ''), from: Math.round(start * fps), frames: Math.ceil(len * fps) + 2, rate: Math.round(rate * 1000) / 1000});
    prevEnd = start + len;
  });
  return {clips: out, notes};
}

// main entry: returns {mode, engine, clips, notes} for the video props
export async function buildVoice(job, timing, plot, getFile) {
  const fps = timing.fps || 30, end = timing.duration;
  const gender = /male|راجل|رجل|ذكر/i.test(String(job.voice_gender || '')) && !/female|ست|انث/i.test(String(job.voice_gender || '')) ? 'male' : 'female';
  let script = String(job.script || '');
  if (!script && job.script_b64) { try { script = Buffer.from(String(job.script_b64), 'base64').toString('utf8'); } catch {} }
  const want = String(job.voice_mode || '').trim().toLowerCase();
  const spoken = scriptRows(script).some((r) => splitLine(r.replace(/^\d+(?:\.\d+)?\s*[:\-–]\s*/, '')).voice.replace(/^-$/, ''));
  const mode = job.voice ? 'voice' : spoken ? 'script' : ['music', 'none', 'off', 'موسيقى'].includes(want) ? 'music' : 'auto';
  const res = {mode, engine: '', clips: [], notes: []};
  if (mode === 'music') return res;
  fs.rmSync(DIR, {recursive: true, force: true}); fs.mkdirSync(DIR, {recursive: true});

  if (mode === 'voice') {
    const raw = path.join(DIR, 'note.ogg'), f = path.join(DIR, 'note.wav');
    await getFile(String(job.voice), raw, 2_000);
    const c = spawnSync('npx', ['remotion', 'ffmpeg', '-y', '-i', raw, '-ac', '1', '-ar', '44100', f], {encoding: 'utf8'});
    const file = c.status === 0 && fs.existsSync(f) ? f : raw;
    const sec = probeSeconds(file);
    const from = Math.max(0, Number(String(job.voice_from || '0').replace(/[^\d.]/g, '')) || 0);
    if (from + sec > end) res.notes.push(`الفويس (${sec.toFixed(1)} ث) أطول من الباقي في الفيديو بعد ثانية ${from} — اتقص آخره`);
    res.engine = 'voice note';
    res.clips = [{src: file.replace(/^public\//, ''), from: Math.round(from * fps), frames: Math.ceil(Math.min(sec, end - from) * fps), rate: 1}];
    return res;
  }

  let lines;
  if (mode === 'script') {
    const s = scriptLines(timing, script); lines = s.lines; res.notes.push(...s.notes);
    const end = timing.segments.find((g) => g.id === 'outro');
    if (end && !lines.some((l) => l.id === 'outro' || l.from >= end.from)) lines.push({id: 'outro', from: end.from, to: end.to, text: OUTRO_LINE});
  }
  else lines = autoLines(timing, plot);
  if (!lines.length) { res.notes.push('مفيش نص للصوت'); return res; }

  let clips;
  try { clips = await geminiTTS(lines, gender); res.engine = `Google ${clips.model} (${VOICES.gemini[gender]})`; }
  catch (e) {
    console.log('Gemini TTS not used:', e.message);
    if (/no GEMINI_API_KEY/.test(e.message)) res.notes.push('⚠️ مفتاح Google مش متحط في CircleCI فاتعمل بصوت Microsoft (آلي). الصوت الطبيعي محتاج GEMINI_API_KEY.');
    else if (/429|quota|RESOURCE_EXHAUSTED/i.test(e.message)) res.notes.push('⚠️ حد Google المجاني خلص النهارده فاتعمل بصوت Microsoft (آلي). جرّب بكره أو فعّل الدفع.');
    else res.notes.push('⚠️ Google مردّش (' + e.message.slice(0, 150) + ') فاتعمل بصوت Microsoft (آلي).');
    clips = edgeTTS(lines, gender); res.engine = `Microsoft (${VOICES.edge[gender]})`;
  }
  const p = place(lines, clips, fps, end);
  res.clips = p.clips; res.notes.push(...p.notes);
  return res;
}
