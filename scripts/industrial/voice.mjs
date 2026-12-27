// The voice of an industrial film. Three ways: the factory's own commentary read by Google AI Studio (the engine of the land line,
// scripts/voice.mjs, used as it is), the person's own text read the same way, or a recording the person sends.
// The picture follows the voice: the lines are made first, then every scene gets the time its line needs.
// The words themselves, and how the scenes stretch to them: words.mjs.
// Whatever goes wrong here costs the voice, never the film: a note is returned and the music plays alone.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {buildVoice, splitPcm, probeSeconds} from '../voice.mjs';
import {loudness} from '../master.mjs';
import {FPS, MOST, OWN, ENDING, autoScript, ownScript, fitScenes, fitRecording} from './words.mjs';
const DIR = 'public/voice', SR = 24000;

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
