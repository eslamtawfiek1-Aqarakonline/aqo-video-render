// The voice of an industrial film. Three ways: the factory's own commentary read by Google AI Studio (the engine of the land line,
// scripts/voice.mjs, used as it is), the person's own text read the same way, or a recording the person sends.
// The picture follows the voice: the lines are made first, then every scene gets the time its line needs.
// Only what the film itself shows is said (the lines are written from film.scenes), so a hidden or unsure answer can never be spoken.
// Whatever goes wrong here costs the voice, never the film: a note is returned and the music plays alone.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {buildVoice, splitPcm, probeSeconds} from '../voice.mjs';
import {spokenSeconds} from '../voice-fit.mjs';
import {loudness} from '../master.mjs';
import {fold} from './fields.mjs';
const FPS = 30, LEAD = .35, TAIL = .35, OUT_LEAD = .55, OUT_TAIL = 1.3, DIR = 'public/voice', SR = 24000;
const MOST = {essential: 38, premium: 58, cinema: 70}, OWN = 100; // seconds a film may grow to: for our words, for the person's own
export const ENDING = 'لو عجبك الفيديو، لايك وشير وتابعنا… وللمعاينة كلمنا';

// ---------- the words ----------
const UNIT = {'م²': 'متر', 'م': 'متر', 'م³': 'متر مكعب', 'طن/م²': 'طن على المتر'};
export function sayNumber(m) {
  if (typeof m.v !== 'number') return String(m.v); const about = m.approx ? 'حوالي ' : '', u = UNIT[m.unit] || m.unit || '', whole = Math.floor(m.v + 1e-6), cm = Math.round((m.v - whole) * 100);
  if (!cm) return `${about}${whole} ${u}`.trim();
  return `${about}${whole} ${u}${cm === 50 ? ' ونص' : m.unit === 'م' ? ` و${cm} سنتي` : ''}`.trim() || `${m.v} ${u}`;
}
const SAY = {water: () => 'المياه متوصلة', gas: () => 'غاز طبيعي', sewage: () => 'صرف متوصل', truck: () => 'دخول التريلات متاح', skylight: () => 'إضاءة طبيعية من السقف', corner: () => 'ناصية', fenced: () => 'متسورة', power: (m) => `كهربا ${sayNumber(m)}`, floor: (m) => `أرضية ${m.v}`,
  fire: (m) => `منظومة إطفاء ${m.v}`, docks: (m) => (m.v === 1 ? 'رصيف تحميل' : m.v === 2 ? 'رصيفين تحميل' : `${m.v} أرصفة تحميل`), gates: (m) => (m.v === 1 ? 'بوابة واحدة' : m.v === 2 ? 'بوابتين' : `${m.v} بوابات`), ready: (m) => `تسليم ${m.v}`, crane: (m) => `ونش ${sayNumber(m)}`, floors: (m) => (m.v === 1 ? 'دور واحد' : m.v === 2 ? 'دورين' : `${m.v} أدوار`), columns: (m) => String(m.v),
  yard: () => 'ساحة مناورة وتحميل', ramp: () => 'رامب تحميل', transformer: () => 'محول كهرباء خاص', staff: () => 'حمامات وغرف عمال', cameras: () => 'كاميرات وأمن', near: (m) => `قريبة من ${m.v}`, use: (m) => `النشاط ${m.v}`, floor_load: (m) => `الأرضية بتتحمل ${sayNumber(m)}`, structure: (m) => `الهيكل ${m.v}`, land_area: (m) => `الأرض ${sayNumber(m)}`, built_area: (m) => `المساحة المبنية ${sayNumber(m)}`, open_area: (m) => `المساحة المكشوفة ${sayNumber(m)}`,
  eave: (m) => `ارتفاع الجوانب ${sayNumber(m)}`, ridge: (m) => `أعلى السقف ${sayNumber(m)}`, street: (m) => `الشارع ${sayNumber(m)}`, door: (m) => `الباب ${String(m.v).replace('×', 'في').replace(/ م$/, ' متر')}`, year: (m) => `بناء سنة ${m.v}`};
const phrase = (m) => (SAY[m.k] ? SAY[m.k](m) : `${m.label} ${sayNumber(m)}`).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
const join = (a) => a.map((x, i) => (i ? '، و' + x : x)).join('');
// for every scene: the full line first, then shorter ones. A fact is said once in the film
export function words(film) {
  const said = new Set(), fresh = (s) => (s.metrics || []).filter((m) => !said.has(m.k));
  return film.scenes.map((s, i) => {
    const M = fresh(s), P = M.map(phrase), get = (k) => (s.metrics || []).find((m) => m.k === k), use = (n) => join(P.slice(0, n)); let L = [];
    if (s.id === 'site') { const where = film.zone ? ` في ${film.zone}` : ''; const id = film.unitName ? `${film.unitName}… ` : ''; L = [film.note ? `${film.name}${where}… ${film.note}` : '', film.note ? `${film.name}… ${film.note}` : '', `${id}${film.name}${where}`, `${film.name}${where}`, film.name]; }
    else if (s.id === 'street') L = [`${s.title}، ${use(2)}`, s.title];
    else if (s.id === 'around') L = [`وحواليها ${s.metrics[0].v} مبنى كبير في محيط 500 متر`, 'وسط منطقة صناعية'];
    else if (s.id === 'boundary') { const f = get('land_front'), d = get('land_depth'), a = M.find((m) => m.k === 'land_area'), size = f && d ? `، ${sayNumber(f).replace(/ متر.*$/, '')} في ${sayNumber(d).replace(/ متر.*$/, '')}` : ''; L = [a ? `الأرض ${sayNumber(a)}${size}${/مفتوحة/.test(s.title) ? '، و' + s.title : ''}` : s.title, a ? `الأرض ${sayNumber(a)}` : '', s.title]; }
    else if (s.id === 'structure') L = [get('span') ? 'الهيكل جمالون حديد، من غير أعمدة في النص' : 'الهيكل جمالون حديد', 'جمالون حديد'];
    else if (s.id === 'facade') L = [P.length ? `وده المبنى من بره، مساحته ${sayNumber(M[0])}` : 'وده المبنى من بره', P.length ? `مساحة المباني ${sayNumber(M[0])}` : 'المبنى من بره'];
    else if (s.id === 'dimensions') L = [use(3), use(2), use(1)];
    else if (s.id === 'interior') L = [P.length ? `ندخل من الباب الرئيسي… ${use(1)}` : 'ندخل من الباب الرئيسي، ونشوف المساحة من جوه', 'ندخل من الباب الرئيسي'];
    else if (s.id === 'photo') { const inn = s.photos?.[0]?.kind === 'interior', land = s.photos?.[0]?.kind === 'land', w = land ? 'الأرض على الطبيعة' : inn ? 'المكان من جوه' : 'المكان من بره'; L = film.demo ? [`وهنا بتتحط الصور الحقيقية ${land ? 'للأرض' : inn ? 'من جوه' : 'من بره'}`] : [`ودي صور حقيقية… ${w}`, w]; }
    else if (s.id === 'details') { const t = (s.photos || []).map((p) => p.label).filter(Boolean); L = [t.length ? `ومن قريب… ${join(t)}` : 'ونبص على التفاصيل من قريب', t.length ? `ومن قريب… ${join(t.slice(0, 2))}` : '', 'ومن قريب']; }
    else if (s.id === 'route') { const w = get('way'); L = [`ومن ${s.from} لحد الموقع ${sayNumber(w)}${get('truck') ? '، ودخول التريلات متاح' : ''}`, `من ${s.from} لحد الموقع، ${sayNumber(w)}`, `الطريق ${sayNumber(w)}`]; if (s.from === 'بداية المسار') L = [`ومن بداية المسار لحد الموقع، ${sayNumber(w)}`, `الطريق ${sayNumber(w)}`]; }
    else if (s.id === 'access') { const w = get('way'); L = [w ? `وأقرب طريق رئيسي على بعد ${sayNumber(w)}` : `${s.title}${P.length ? '، و' + use(1) : ''}`, w ? `الطريق الرئيسي على ${sayNumber(w)}` : s.title]; }
    else if (s.id === 'specs') L = [4, 3, 2, 1].map((n) => (s.page === 2 ? 'وكمان ' : '') + use(n));
    else if (s.id === 'hero') { const p = get('price'); L = [`${film.name}${film.deal ? `، ${film.deal}` : ''}${p ? `… والسعر ${p.v}` : ''}`, film.deal ? `${film.name}، ${film.deal}` : film.name]; }
    L = L.map((x) => x.replace(/\s+/g, ' ').replace(/[،…\s]+$/, '').trim()).filter((x, k, a) => x && a.indexOf(x) === k);
    for (const m of s.metrics || []) said.add(m.k); if (s.id === 'structure') said.add('structure').add('columns'); return {i, L};
  });
}
const estimate = (t) => spokenSeconds(t) * 1.12;
// the fullest line that fits its scene (a scene may grow by up to 45 % for it); the film may not grow over its tier
export function autoScript(film) {
  const W = words(film), most = (MOST[film.tier] || MOST.premium), pick = W.map(({i, L}) => { const room = film.scenes[i].len / FPS * 1.45 - LEAD - TAIL; const k = L.findIndex((t) => estimate(t) <= room); return k < 0 ? L.length - 1 : k; });
  const len = () => W.reduce((a, {i, L}, n) => a + Math.max(film.scenes[i].len / FPS * .85, estimate(L[pick[n]] || '') + LEAD + TAIL), 0) + estimate(ENDING) + OUT_LEAD + OUT_TAIL;
  while (len() > most) { const n = W.map((w, k) => k).filter((k) => pick[k] < W[k].L.length - 1).sort((a, b) => estimate(W[b].L[pick[b]]) - estimate(W[a].L[pick[a]]))[0]; if (n === undefined) break; pick[n]++; }
  return W.map(({L}, n) => L[pick[n]] || '');
}
// the person's own text -> one line per scene + the ending. A line per scene in order, «-» = nothing here, «12: …» = at second 12;
// one paragraph is shared out over the scenes, sentence by sentence
export function ownScript(film, text) {
  const n = film.scenes.length, out = Array(n + 1).fill(''), notes = [], add = (i, t) => { out[i] = out[i] ? `${out[i]}، ${t}` : t; };
  const rows = String(text || '').replace(/\r/g, '').split('\n').map((x) => x.split('||')[0].replace(/\|/g, ' ').trim()); while (rows.length && !rows.at(-1)) rows.pop(); while (rows.length && !rows[0]) rows.shift();
  const full = rows.filter(Boolean);
  if (full.length === 1 && !/^[\d٠-٩]+(\.\d+)?\s*[:\-–]/.test(full[0])) {
    const S = full[0].split(/(?<=[.!؟?…])\s+/).map((x) => x.trim()).filter(Boolean), total = S.reduce((a, x) => a + estimate(x), 0); let t = 0;
    if (S.length > n) { S.forEach((x) => { const at = (t + estimate(x) / 2) / total * film.end; const i = film.scenes.findLastIndex((s) => at >= s.at); add(at >= film.outro ? n : Math.max(0, i), x); t += estimate(x); }); }
    else S.forEach((x, k) => { let i = Math.min(n - 1, Math.floor((k + .02) * n / S.length)); while (out[i] && i < n - 1) i++; add(i, x); });
  } else rows.forEach((r, k) => { const m = r.match(/^([\d٠-٩]+(?:\.\d+)?)\s*[:\-–]\s*(.+)$/);
    if (m) { const f = Number(fold(m[1])) * FPS, i = f >= film.outro ? n : Math.max(0, film.scenes.findLastIndex((s) => f >= s.at)); add(i, m[2]); }
    else if (!r || /^[-–—]+$/.test(r)) return; else if (k <= n) add(k, r); else { add(n, r); if (k === n + 1) notes.push(`السطور أكتر من المشاهد (${n} + الختام)، فالزيادة اتقالت في الآخر`); } });
  // a closing sentence («كلمنا…», «لايك…») belongs to the last screen, where the numbers are
  if (!out[n]) { const i = out.findLastIndex(Boolean); if (i > 0 && /كلمنا|كلمونا|اتصل|لايك|تابعن|للتواصل|للمعاين/.test(fold(out[i]))) { out[n] = out[i]; out[i] = ''; } else out[n] = ENDING; } return {lines: out, notes};
}

// ---------- the picture takes the time of the voice ----------
// secs[i] = seconds spoken in scene i, the last one in the ending. Changes the film and returns where every line starts (frames) and its speed
export function fitScenes(film, secs, most, faster = 1.12) {
  const S = film.scenes, was = S.map((s) => s.len), need = (r) => S.map((s, i) => (secs[i] ? Math.ceil((LEAD + secs[i] / r + TAIL) * FPS) : 0)), out = (r) => Math.max(film.end - film.outro, Math.ceil((OUT_LEAD + secs[S.length] / r + OUT_TAIL) * FPS));
  let rate = 1, len, close; const total = () => len.reduce((a, b) => a + b, 0) + close;
  for (const [r, slack] of [[1, 1], [1, .85], [1.06, .85], [faster, .85]]) { rate = r; const N = need(r); len = was.map((w, i) => Math.max(N[i], Math.round(w * slack))); close = out(r); if (total() <= most * FPS) break; }
  let f = 0; S.forEach((s, i) => { s.at = f; s.len = len[i]; f += len[i]; }); film.outro = f; film.end = f + close;
  return {rate, at: [...S.map((s) => s.at + Math.round(LEAD * FPS)), f + Math.round(OUT_LEAD * FPS)], over: total() > most * FPS};
}
const speech = (clips) => clips.map((c) => [c.from, c.from + c.frames]).sort((a, b) => a[0] - b[0]).reduce((a, [x, y]) => { const l = a.at(-1); if (l && x - l[1] < 24) l[1] = Math.max(l[1], y); else a.push([x, y]); return a; }, []);

// ---------- a recording from outside ----------
const ff = (args, o = {}) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], {maxBuffer: 256 << 20, ...o}); if (r.status !== 0) throw new Error(String(r.stderr || r.error?.message || 'ffmpeg').trim().split('\n').pop().slice(0, 160)); return r.stdout; };
const pcmOf = (file) => ff(['-i', file, '-vn', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-']);
// low rumble out, steady noise down, quiet and loud words brought together, then the level of a studio voice
export function cleanVoice(input, output) {
  const base = 'highpass=f=75,afftdn=nr=12:nf=-35:tn=1,acompressor=threshold=-22dB:ratio=2.6:attack=8:release=160:knee=6,equalizer=f=3200:t=q:w=1:g=1.5'; const l = loudness(input, base).i, gain = Number.isFinite(l) && l > -60 ? Math.max(-12, Math.min(26, -16 - l)) : 0;
  ff(['-i', input, '-vn', '-af', `${base},volume=${gain.toFixed(1)}dB,alimiter=limit=0.84:attack=4:release=80:level=false`, '-ac', '1', '-ar', '48000', output]); return output;
}
// where words are and where the pauses are, in seconds
export function pauses(pcm, min = .28) {
  const w = Math.round(SR * .02), rms = []; for (let i = 0; (i + w) * 2 <= pcm.length; i += w) { let s = 0; for (let k = i; k < i + w; k++) { const v = pcm.readInt16LE(k * 2); s += v * v; } rms.push(Math.sqrt(s / w)); }
  const sorted = [...rms].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * .08)] || 0, loud = sorted[Math.floor(sorted.length * .95)] || 1, quiet = Math.max(loud * .05, Math.min(loud * .22, floor * 2.2));
  const on = rms.map((r) => r >= quiet), real = (i) => on[i] && (on[i + 1] || on[i - 1]) && (on[i + 2] || on[i - 2] || (on[i + 1] && on[i - 1])); // a click is not a word
  const a = rms.findIndex((_, i) => real(i)), b = rms.length - 1 - [...rms].reverse().findIndex((_, i) => real(rms.length - 1 - i)); if (a < 0) return null;
  const gaps = []; let st = -1; for (let i = a; i <= b; i++) { if (!real(i)) { if (st < 0) st = i; } else if (st >= 0) { if ((i - st) * .02 >= min) gaps.push([st * .02, i * .02]); st = -1; } }
  return {from: a * .02, to: (b + 1) * .02, gaps};
}
// pieces of the recording (long silences inside it shortened) -> scenes whose changes fall on the pauses of the speech
export function fitRecording(film, P, startAt = 0, most = OWN) {
  const LONG = .9, KEEP = .55, start = Math.max(startAt, startAt ? 0 : LEAD), pieces = [], cuts = []; let from = Math.max(0, P.from - .06), t = start; // t = seconds in the film
  for (const [x, y] of P.gaps) { if (y - x > LONG) { pieces.push({from, to: x + .12, at: t}); t += x + .12 - from; const rest = KEEP - .12 - .08; cuts.push(t + rest / 2); t += rest; from = y - .08; } else cuts.push(t + (x + y) / 2 - from); }
  pieces.push({from, to: P.to + .18, at: t}); const end = t + P.to + .18 - from, notes = [];
  const S = film.scenes, was = S.map((s) => s.len / FPS), sum = was.reduce((a, b) => a + b, 0), close = (film.end - film.outro) / FPS, body = Math.max(sum * .85, Math.min(end + OUT_TAIL - close, most - close)); // a short recording makes a slightly shorter film; its last words are said over the last screen
  if (end + OUT_TAIL > most) notes.push(`التسجيل ${Math.round(end)} ثانية، أطول من أقصى مدة للفيديو (${most} ثانية)، فآخره هيتقص. ابعت تسجيل أقصر`);
  const k = body / sum, ideal = []; let a = 0; for (const w of was) { a += w * k; ideal.push(a); }
  // every change of scene moves to the nearest pause, if there is one close enough and both scenes keep enough time
  let prev = 0; const at = ideal.map((x, i) => { const room = was[i] * k * .38, low = prev + was[i] * .72, best = cuts.filter((c) => Math.abs(c - x) <= room && c >= low).sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0]; const v = Math.max(low, best ?? x); prev = v; return v; });
  let f = 0; S.forEach((s, i) => { const e = Math.round(at[i] * FPS); s.at = f; s.len = e - f; f = e; }); film.outro = f; film.end = Math.round(Math.max(f / FPS + close, Math.min(most, end + OUT_TAIL)) * FPS);
  return {pieces: pieces.filter((p) => p.at * FPS < film.end - 6), cuts, end, notes, onPause: at.filter((v) => cuts.some((c) => Math.abs(c - v) < .04)).length};
}

// ---------- main entry: writes film.voice, film.speech, film.music and the length of the scenes ----------
// getFile(name, target) brings a file of the request; tts can be replaced in a test
export async function addVoice(film, V = {}, {getFile, tts = buildVoice, dir = DIR} = {}) {
  const res = {mode: V.mode || 'auto', engine: '', notes: [], text: []}, before = JSON.stringify(film), rel = (f) => path.relative('public', f).split(path.sep).join('/');
  const music = async () => { if (!V.music) return; try { const raw = path.join(dir, 'music.raw'), out = path.join(dir, 'music.wav'), T = film.end / FPS; fs.mkdirSync(dir, {recursive: true}); await getFile(V.music, raw); const g = -15 - loudness(raw).i; ff(['-stream_loop', '-1', '-i', raw, '-vn', '-t', T.toFixed(2), '-af', `volume=${(Number.isFinite(g) ? Math.max(-20, Math.min(14, g)) : 0).toFixed(1)}dB,alimiter=limit=0.8:level=false,afade=t=in:d=0.4,afade=t=out:st=${(T - 2).toFixed(2)}:d=2`, '-ar', '44100', '-ac', '2', out]); fs.rmSync(raw); film.music = rel(out); } catch (e) { res.notes.push(`ملف الموسيقى مااشتغلش (${e.message})، فاتحطت موسيقى المصنع`); } };
  if (res.mode === 'file' && !V.file) { res.notes.push('اخترت تسجيل صوتي بس مفيش ملف، فاتعمل تعليق تلقائي'); res.mode = 'auto'; }
  if (res.mode === 'script' && !String(V.script || '').trim()) { res.notes.push('اخترت نص منك بس الخانة فاضية، فاتعمل تعليق تلقائي'); res.mode = 'auto'; }
  if (res.mode === 'music') { fs.rmSync(dir, {recursive: true, force: true}); await music(); return res; }
  try {
    if (res.mode === 'file') {
      fs.rmSync(dir, {recursive: true, force: true}); fs.mkdirSync(dir, {recursive: true}); const raw = path.join(dir, 'raw.in'), clean = path.join(dir, 'recording.wav'); await getFile(V.file, raw); cleanVoice(raw, clean); fs.rmSync(raw); res.engine = 'تسجيل خارجي';
      const pcm = pcmOf(clean), own = String(V.script || '').trim() ? ownScript(film, V.script) : null, idx = own ? own.lines.map((t, i) => (t && t !== ENDING ? i : -1)).filter((i) => i >= 0) : [], parts = idx.length > 1 && !V.from ? splitPcm(pcm, idx.map((i) => own.lines[i])) : null;
      const cut = (a, b, k) => { const f = path.join(dir, `v${k}.wav`); ff(['-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', clean, '-af', `afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, b - a - .04).toFixed(3)}:d=0.04`, f]); return {src: rel(f), sec: b - a}; };
      if (parts) { // the text is known: every sentence goes to its own scene
        const secs = Array(film.scenes.length + 1).fill(0), clip = {}; parts.forEach((p, k) => { const a = (p.byteOffset - pcm.byteOffset) / 2 / SR, c = cut(a, a + p.length / 2 / SR, k); secs[idx[k]] = c.sec; clip[idx[k]] = c; });
        const F = fitScenes(film, secs, OWN, 1); film.voice = Object.entries(clip).map(([i, c]) => ({src: c.src, from: F.at[i], frames: Math.ceil(c.sec * FPS) + 1, rate: 1})); res.text = own.lines; res.notes.push(...own.notes);
      } else { const P = pauses(pcm); if (!P) throw new Error('الملف ساكت'); if (own) res.notes.push('النص مش راكب على التسجيل بالظبط، فالمشاهد اتظبطت على وقفات الكلام'); const R = fitRecording(film, P, V.from || 0); film.voice = R.pieces.map((p, k) => { const c = cut(p.from, Math.min(p.to, pcm.length / 2 / SR), k), from = Math.round(p.at * FPS); return {src: c.src, from, frames: Math.min(film.end - from, Math.ceil(c.sec * FPS) + 1), rate: 1}; }); res.notes.push(...R.notes); res.onPause = R.onPause; }
      fs.rmSync(clean, {force: true});
    } else {
      const own = res.mode === 'script' ? ownScript(film, V.script) : {lines: [...autoScript(film), ENDING], notes: []}, L = own.lines; res.text = L; res.notes.push(...own.notes);
      // the engine of the land line, with a sheet whose parts are long enough for any line: what comes back is the bare clips
      const sheet = {fps: FPS, duration: L.length * 90, segments: L.map((_, i) => ({id: i === L.length - 1 ? 'outro' : 's' + i, from: i * 90, to: (i + 1) * 90}))};
      const r = await tts({voice_mode: 'auto', voice_gender: V.gender === 'male' ? 'male' : 'female', script: L.map((t) => t.replace(/^(\d+(?:\.\d+)?)\s*[:\-–]\s*/, '$1، ') || '-').join('\n')}, sheet, {}, null, null, null); res.engine = r.engine; res.notes.push(...r.notes);
      if (!r.clips?.length) throw new Error('الصوت ماطلعش'); const secs = Array(L.length).fill(0), clip = {}; for (const c of r.clips) { const i = Math.min(L.length - 1, Math.floor(c.from / FPS / 90)); secs[i] = probeSeconds(path.join('public', c.src)) || c.frames / FPS; clip[i] = c.src; }
      const F = fitScenes(film, secs, res.mode === 'script' ? OWN : MOST[film.tier] || MOST.premium); film.voice = Object.entries(clip).map(([i, src]) => ({src, from: F.at[i], frames: Math.ceil(secs[i] / F.rate * FPS) + 2, rate: F.rate}));
      if (F.over && res.mode === 'script') res.notes.push(`النص طويل: الفيديو بقى ${Math.round(film.end / FPS)} ثانية`);
    }
    film.speech = speech(film.voice);
  } catch (e) { const old = JSON.parse(before); for (const k of Object.keys(film)) delete film[k]; Object.assign(film, old); res.engine = ''; res.failed = true; res.notes.push(`الصوت مااتعملش (${String(e.message).slice(0, 140)})، فالفيديو طالع بالموسيقى بس`); }
  await music(); return res;
}
