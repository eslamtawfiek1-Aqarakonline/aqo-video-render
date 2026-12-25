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
import {fitTiming, serviceLead, spokenSeconds, MAX_RATE} from './voice-fit.mjs';

const DIR = 'public/voice';
const SR = 24000; // Gemini returns 16-bit mono PCM at 24 kHz
const LEAD = 0.3, GAP = 0.15; // seconds after the part starts / between two lines
const DOUBT = 0.1; // splitPcm cost above which the lines may be cut in the wrong place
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
// tight = how short the text is: 0 full … LEVELS.length-1 shortest. What is left out of the voice is always written on the screen
export const LEVELS = [{feats: 4}, {}, {svc: 1}, {svc: 1, feats: 1}, {svc: 1, feats: 1, brief: 1}, {svc: 1, feats: 0, brief: 1}, {svc: 1, feats: 0, brief: 2}, {svc: 1, feats: -1, brief: 2},
  {svc: 1, feats: -1, brief: 2, skip: ['district']}, {svc: 1, feats: -1, brief: 2, skip: ['district', 'area']}, {svc: 1, feats: -1, brief: 2, skip: ['district', 'area', 'plot']},
  {svc: 1, feats: -1, brief: 3, skip: ['district', 'area', 'plot']}];
export function autoLines(t, plot, level = 0) {
  const {svc: tight = 0, feats: nFeats = 2, brief = 0, skip = []} = LEVELS[level];
  const meta = plot.meta || {}, lms = plot.landmarks || [];
  const showPlot = meta.show_plot !== false, showArea = meta.show_area !== false;
  const dist = showArea && meta.district ? (/^(حي|الحي|منطقة|المنطقة|مجاورة|بيت الوطن)/.test(meta.district) ? meta.district : `حي ${meta.district}`) : '';
  const roads = meta.main_roads || [];
  const L = {};
  L.intro = 'مدينة السادات… فرصة جديدة مستنياك';
  L.district = dist ? `وفي قلب ${dist}` : 'وفي قلب مدينة السادات';
  L.plot = showPlot ? `قطعة رقم ${digitsAr(meta.plot)}` : 'القطعة دي مكانها مميز';
  L.numbers = !brief && meta.front > 0 && meta.depth > 0
    ? `مساحتها ${meta.area} متر، ${Math.round(meta.front)} في ${Math.round(meta.depth)}`
    : `مساحتها ${meta.area} متر`;
  L.facade = meta.corner ? `واجهتها ${meta.facade || ''}، ${brief ? 'وناصية' : 'وكمان ناصية'}` : `واجهتها ${meta.facade || ''}`;
  if (meta.detached) L.facade += brief ? (meta.detached_nostrip ? '، وغير ملتصقة' : '، ومعاها جنينة') : meta.detached_nostrip ? '، وغير ملتصقة، يعني مفيش مباني ملاصقة ليها' : '، ومعاها مساحة زيادة تعملها جنينة';
  if (brief > 2) L.facade = `واجهتها ${meta.facade || ''}`; // «ناصية» and the garden are the big title of that part
  const fr = roads.find((r) => r.on && r.note);
  L.area = fr ? `على شارع رئيسي ${fr.note}` : roads.some((r) => r.on) ? (brief ? 'على شارع رئيسي' : 'على شارع رئيسي، وكل حاجة حواليك قريبة') : 'وسط منطقة كاملة الخدمات';
  lms.forEach((l, i) => {
    const first = i === 0 || l.key === 'zone';
    let tx = (tight && !first) || brief > 1 ? `${l.name}، ${spokenDistance(l.m ?? 0)}` : `${l.name}… على بعد ${spokenDistance(l.m ?? 0)}`;
    // the district's services zone: say what is in it (Islam: mosque, schools, institutes, malls, nursery, hospital)
    if (l.key === 'zone' && brief < 2 && l.items && l.items.length) tx += `، فيها ${l.items.slice(0, 3 - brief).join(' و')}`;
    L[`service_${i + 1}`] = tx;
  });
  // his feature notes («ملف القطعة»): the first two are said over the features screen (the part is ~5 s)
  const feats = (plot.features || []).filter((x) => x.length <= 40).slice(0, Math.max(0, nFeats));
  L.overview = feats.length ? `ومن مميزاتها: ${feats.join('، و')}` : 'كل اللي محتاجه… جنبك';
  if (nFeats < 0) L.overview = '';
  L.outro = OUTRO_LINE;
  return t.segments.map((g) => ({id: g.id, from: g.from, to: g.to, text: skip.includes(g.id) ? '' : L[g.id] || ''})).filter((x) => x.text);
}

// the fullest automatic text that fits the video length (estimated before the voice is made)
export function autoLinesFor(t, plot, TM) {
  for (let tight = 0; tight < LEVELS.length; tight++) {
    const lines = autoLines(t, plot, tight), secs = {};
    lines.forEach((l) => { secs[l.id] = spokenSeconds(l.text) * 1.15; });
    const fit = fitTiming(TM, t.segments, secs);
    if (fit && fit.rate <= 1.08) return lines;
  }
  return autoLines(t, plot, LEVELS.length - 1);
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

// split one long PCM (all lines read one after the other) into the lines.
// The model often makes the pause after a comma as long as the one between two lines, so neither the longest pauses nor the
// length of a line alone are enough (video 397, Dec 24: lines cut in the wrong place played over the wrong part). Every line is
// therefore matched phrase by phrase: «مسجد… على بعد 330 متر» must sound like a short piece, a pause, a longer piece.
const phrasesOf = (t) => String(t).split(/[،,.؛…:؟!]+/).map((x) => x.trim()).filter((x) => /[\u0621-\u064A\d]/.test(x));
// what is sent to the voice: a short line is said in one breath, so the only pauses are the ones between lines
export const sayText = (t) => String(t).trim().split(/\s+/).length <= 9 ? String(t).replace(/\s*…\s*/g, ' ').trim() : String(t).replace(/\s*…\s*/g, '، ');
export function splitPcm(pcm, texts) {
  const W = 0.02, win = Math.round(SR * W), samples = Math.floor(pcm.length / 2), rms = [];
  for (let i = 0; i + win <= samples; i += win) {
    let s = 0; for (let k = i; k < i + win; k++) { const v = pcm.readInt16LE(k * 2); s += v * v; }
    rms.push(Math.sqrt(s / win));
  }
  const peak = Math.max(1, ...rms), quiet = peak * 0.03;
  const first = rms.findIndex((r) => r >= quiet), last = rms.length - 1 - [...rms].reverse().findIndex((r) => r >= quiet);
  if (first < 0) return null;
  const gaps = []; let st = -1;
  rms.forEach((r, i) => { if (r < quiet) { if (st < 0) st = i; } else if (st >= 0) { if (st > first && (i - st) * W >= 0.14) gaps.push([st, i]); st = -1; } });
  // phrases in order; `end` = the last phrase of its line: there must be a pause after it
  const ph = texts.flatMap((t, line) => { const p = phrasesOf(t); return (p.length ? p : [t]).map((x, i, a) => ({line, end: i === a.length - 1, sec: spokenSeconds(x)})); });
  const pts = [[first, first], ...gaps, [last + 1, last + 1]], K = pts.length, N = ph.length, n = texts.length;
  if (K - 1 < n) return null;
  const lenOf = (j) => (pts[j][1] - pts[j][0]) * W;
  const quietTo = [0]; for (let j = 1; j < K; j++) quietTo[j] = quietTo[j - 1] + lenOf(j);
  const speech = (i, j) => (pts[j][0] - pts[i][1]) * W - (quietTo[j - 1] - quietTo[i]); // spoken seconds between two pauses
  const scale = speech(0, K - 1) / ph.reduce((a, p) => a + p.sec, 0);
  const mid = gaps.map(([x, y]) => (y - x) * W).sort((x, y) => x - y)[Math.floor(gaps.length / 2)] || 0.3;
  // best[p][j] = cheapest way to have said the first p phrases when pause j starts
  const best = Array.from({length: N + 1}, () => Array(K).fill(Infinity)), from = Array.from({length: N + 1}, () => Array(K).fill(null));
  best[0][0] = 0;
  for (let p = 1; p <= N; p++) for (let j = 1; j < K; j++) {
    if ((p === N) !== (j === K - 1)) continue;
    let sec = 0;
    for (let q = p - 1; q >= 0; q--) { // phrases q+1..p were said without a pause at their comma
      if (q < p - 1 && ph[q].end) break;
      sec += ph[q].sec;
      for (let i = j - 1; i >= 0; i--) {
        if (best[q][i] === Infinity) continue;
        const d = speech(i, j), r = Math.log(d / (sec * scale));
        if (r > 1.3) break;
        // a hesitation inside a phrase is possible but rare, more so when it is long
        let c = best[q][i] + (r * r) * 7 + (p - 1 - q) * 0.35;
        for (let k = i + 1; k < j; k++) c += 0.7 + lenOf(k) * 1.5;
        if (j < K - 1) c += (ph[p - 1].end ? -1 : 1) * 1.5 * Math.max(-1.5, Math.min(1.5, Math.log(lenOf(j) / mid)));
        if (c < best[p][j]) { best[p][j] = c; from[p][j] = [q, i]; }
      }
    }
  }
  if (!Number.isFinite(best[N][K - 1])) return null;
  const cut = []; for (let p = N, j = K - 1; p > 0;) { if (ph[p - 1].end) cut.unshift(pts[j]); [p, j] = from[p][j]; }
  const parts = []; let a = first;
  for (const [x, y] of cut) { parts.push(pcm.subarray(Math.max(0, a - 3) * win * 2, Math.min(rms.length, x + 4) * win * 2)); a = y; }
  // a piece far from its expected length = a line skipped or merged by the model: use another model instead
  const secs = parts.map((x) => x.length / 2 / SR), sumW = texts.reduce((s, t) => s + spokenSeconds(t), 0), sc = secs.reduce((x, y) => x + y, 0) / sumW;
  if (parts.length !== n || secs.some((x, i) => x / (spokenSeconds(texts[i]) * sc) > 2 || x / (spokenSeconds(texts[i]) * sc) < 0.45)) return null;
  parts.cost = best[N][K - 1] / N; // lower = surer
  return parts;
}

export function probeSeconds(file) {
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
  const say = lines.map((l) => sayText(l.text));
  // direction for a human, unhurried performance (not an "announcer" read)
  const prompt = 'أنت معلّق بشري حقيقي بتحكي لصاحبك عن فرصة عقارية عجبتك فعلاً، بلهجة مصرية عادية وطبيعية جداً. ' +
    'اتكلم بنبرة دافية وهادية وواثقة، من غير مبالغة ولا صوت إعلانات ولا قراءة حروف. ' +
    'خلّي الإيقاع طبيعي ونشيط من غير مط، وخد نفس بسيط عند الفاصلة، وانزل بصوتك آخر كل جملة زي ما الناس بتتكلم. ' +
    'اسكت ثانيتين كاملين بين كل جملة والتانية، ومتقولش أرقام الجمل:\n\n' + say.join('\n\n');
  const fails = [];
  let done = null; // the surest cut so far; a doubtful one makes the next model try too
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
    const parts = splitPcm(Buffer.from(b64, 'base64'), say);
    console.log(`voice split ${model}:`, parts ? `ok, doubt ${parts.cost.toFixed(2)}, lines ${parts.map((x) => (x.length / 2 / SR).toFixed(1)).join(' ')}` : 'failed');
    if (!parts) { fails.push(`${model}: could not split into lines`); continue; }
    if (!done || parts.cost < done.cost) done = {parts, model, cost: parts.cost};
    if (done.cost < DOUBT) break;
  }
  if (fails.length) console.log('voice models skipped:', fails.join(' | '));
  if (done) {
    const {parts, model} = done;
    const clips = parts.map((p, i) => { const f = path.join(DIR, `v${i}.wav`); wav(p, f); return {file: f, sec: p.length / 2 / SR}; });
    clips.model = model; clips.doubt = done.cost >= DOUBT;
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
export function place(lines, clips, fps, end, fitRate = 0) {
  const out = [], notes = [];
  let prevEnd = 0;
  lines.forEach((l, i) => {
    const c = clips[i]; if (!c || !c.sec) return;
    // a service is named when its card shows up, not while the camera is still on its way
    const lead = fitRate && l.id.startsWith('service_') ? serviceLead(l.to - l.from) : LEAD;
    const start = Math.max(l.from + lead, prevEnd + (fitRate ? 0.05 : GAP));
    const room = Math.max(0.5, l.to - start - 0.1);
    // the closing line has no next part to run into, but it must finish before the video does
    const rate = Math.min(l.id === 'outro' ? 1.35 : Math.max(MAX_RATE, fitRate), Math.max(fitRate || 1, c.sec / room));
    const len = c.sec / rate;
    if (start + len > l.to + 0.05) notes.push(`«${l.text.slice(0, 30)}» أطول من مكانها بـ ${(start + len - l.to).toFixed(1)} ث`);
    if (start + len > end) { notes.push(`«${l.text.slice(0, 30)}» بتعدّي آخر الفيديو فاتشالت`); return; }
    out.push({src: c.file.replace(/^public\//, ''), from: Math.round(start * fps), frames: Math.ceil(len * fps) + 2, rate: Math.round(rate * 1000) / 1000});
    prevEnd = start + len;
  });
  return {clips: out, notes};
}

// main entry: returns {mode, engine, clips, notes} for the video props
// retime(new timing) saves it and returns the new timing sheet: the parts are stretched to fit the spoken lines
export async function buildVoice(job, timing, plot, getFile, TM = null, retime = null) {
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
  else lines = TM ? autoLinesFor(timing, plot, TM) : autoLines(timing, plot);
  if (!lines.length) { res.notes.push('مفيش نص للصوت'); return res; }

  let clips;
  try { clips = await geminiTTS(lines, gender); if (clips.doubt) res.notes.push('⚠️ الجمل كانت لازقة في بعض، راجع إن كل جملة ماشية مع صورتها. لو لأ، ابعت أي تعديل ويتعمل صوت جديد'); res.engine = `Google ${clips.model} (${VOICES.gemini[gender]})`; }
  catch (e) {
    console.log('Gemini TTS not used:', e.message);
    if (/no GEMINI_API_KEY/.test(e.message)) res.notes.push('⚠️ مفتاح Google مش متحط في CircleCI فاتعمل بصوت Microsoft (آلي). الصوت الطبيعي محتاج GEMINI_API_KEY.');
    else if (/429|quota|RESOURCE_EXHAUSTED/i.test(e.message)) res.notes.push('⚠️ حد Google المجاني خلص النهارده فاتعمل بصوت Microsoft (آلي). جرّب بكره أو فعّل الدفع.');
    else res.notes.push('⚠️ Google مردّش (' + e.message.slice(0, 150) + ') فاتعمل بصوت Microsoft (آلي).');
    clips = edgeTTS(lines, gender); res.engine = `Microsoft (${VOICES.edge[gender]})`;
  }
  const usable = clips.every((c) => c?.sec);
  let fitRate = 0;
  if (TM && retime && usable) {
    const total = () => { const t = {}; lines.forEach((l, i) => { t[l.id] = (t[l.id] || 0) + clips[i].sec + (t[l.id] ? 0.06 : 0); }); return t; };
    let fit = fitTiming(TM, timing.segments, total());
    if (!fit && mode === 'auto') { // the voice came out slower than expected: leave out lines whose words are on screen anyway, one by one
      const generic = (plot.landmarks || []).map((l, i) => (l.key === 'services' ? `service_${i + 1}` : '')).filter(Boolean);
      const far = (plot.landmarks || []).map((l, i) => ({id: `service_${i + 1}`, l})).filter((x) => x.l.key !== 'zone' && x.l.src !== 'request').reverse().map((x) => x.id);
      for (const id of [...new Set(['overview', ...generic, 'district', 'area', ...far])]) {
        const k = lines.findIndex((l) => l.id === id); if (k < 0) continue;
        lines = lines.filter((_, i) => i !== k); clips = clips.filter((_, i) => i !== k);
        fit = fitTiming(TM, timing.segments, total()); if (fit) break;
      }
    }
    if (!fit && mode === 'script') fit = fitTiming(TM, timing.segments, total(), 1.3); // his own words are never cut: a bit faster instead
    if (fit) {
      const sheet = retime(fit.timing), at = Object.fromEntries(sheet.segments.map((g) => [g.id, g]));
      lines = lines.map((l) => ({...l, from: at[l.id].from, to: at[l.id].to})); fitRate = fit.rate;
    } else res.notes.push('الكلام أطول من مدة الفيديو، فممكن الصوت يتأخر عن الصورة. قصّر الاسكريبت شوية');
  }
  const p = place(lines, clips, fps, end, fitRate);
  res.clips = p.clips; res.notes.push(...p.notes);
  return res;
}
