// How long the video is and what fits in it. The length comes from the person (form «مدة الفيديو» or «تعديل N: المدة 45 ثانية»);
// «تلقائي» or nothing = the length this plot's own facts need. Nothing is squeezed: a shorter video visits fewer places (the most
// important ones) with shorter sentences, and the places left out are still written in the final list.
//   node scripts/duration.mjs ["المدة 45 ثانية"]   -> prints the plan for src/auto/plot.json
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildTimingSheet} from './timing-sheet.mjs';
import {fitTiming, minLen, spokenSeconds} from './voice-fit.mjs';
import {autoLines, scriptLines, LEVELS, OUTRO_LINE} from './voice.mjs';
import {scriptRows} from './director.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SHORTEST = 30, LONGEST = 90, AUTO = [40, 65]; // seconds
const FPS = 30, SLOW = 1.15; // SLOW: a real voice may be slower than the estimate

const introLen = (end) => (end < 40 * FPS ? 115 : 160);
const outroLen = (end) => (end < 40 * FPS ? 195 : 210); // the closing line takes about 6 s

// ---------- reading the length he wrote ----------
const fold = (t) => String(t || '').replace(/[\u064B-\u0652\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const SEC = '(\\d{2,3})\\s*(?:ثانيه|ثواني|ثوان|ثا|ث|sec|s)?';
const LONG = '(دقيقتين|دقيقه\\s*و\\s*نصف?|دقيقه|نصف?\\s*دقيقه)';
const AUTO_W = '(تلقائي\\S*|اوتوماتيك\\S*|حسب\\s+(?:ال)?(?:مزايا|مميزات)(?:\\s+(?:ال)?قطعه)?|علي\\s+حسب\\s+(?:ال)?(?:مزايا|مميزات)(?:\\s+(?:ال)?قطعه)?)';
const HEAD = '(?:(?:خلي|خليه|اعمل|اعمله|عايز|عاوز|غير)\\s+)*(?:ال)?(?:مده|طول|زمن)(?:\\s+(?:ال)?فيديو)?(?:\\s+(?:تكون|تبقي|يكون|يبقي|الي|ل))?\\s*[:=\\-]?\\s*';
const RE = [new RegExp(`^${HEAD}(?:${SEC}|${LONG}|${AUTO_W})`), new RegExp(`^(?:خلي|خليه|اعمله|عايزه|عاوزه)?\\s*(?:ال)?(?:فيديو)?\\s*(?:يكون|يبقي)?\\s*(?:(\\d{2,3})\\s*(?:ثانيه|ثواني)|${LONG})$`)];
function read(clause) {
  const t = fold(clause).replace(/\s+/g, ' ').trim();
  for (const [i, re] of RE.entries()) {
    const m = t.match(re); if (!m) continue;
    if (m[1]) return Number(m[1]);
    if (m[2]) return /دقيقتين/.test(m[2]) ? 120 : /^نص/.test(m[2]) ? 30 : /و\s*نص/.test(m[2]) ? 90 : 60;
    if (i === 0 && m[3]) return 'auto';
  }
  return null;
}
// the last length named in his edits, and the text without it (it is an order, not a fact about the plot)
export function durationIn(text) {
  let want = null;
  const rest = String(text || '').split('\n').map((l) => {
    const parts = l.split(/([،,;؛]|\.(?!\d))/), keep = [];
    for (let i = 0; i < parts.length; i += 2) { const w = read(parts[i]); if (w !== null) want = w; else keep.push(parts[i] + (parts[i + 1] || '')); }
    return keep.length * 2 >= parts.length ? keep.join('') : keep.join('').replace(/[،,;؛.\s]+$/, '');
  }).filter((l, i, a) => l.trim() || a.length === 1).join('\n');
  return {want, rest};
}

// ---------- the plan ----------
// what the camera must visit first: the services zone, the places he asked for or sent a photo of, the nearest green, then the nearest
const rank = (l) => (l.key === 'zone' ? (l.m <= 1000 ? 0 : 2.5) : l.mine || l.photo ? 1 : l.key === 'green' && l.m <= 1500 ? 2 : l.nearest_block ? 4 : 3) * 1e6 + (l.m || 0);
// default proportions of the parts (frames of the 65 s video), scaled to the new length
export function baseTiming(seconds, nStops) {
  const end = Math.round(seconds * FPS), outro = end - outroLen(end), INTRO = introLen(end), TM = {fps: FPS, intro: INTRO, rawda: Math.round(INTRO * 0.75), end, outro, slot: {go: [0.1, 0.5], hold: 0.72}};
  const w = {district: 110, plot: 110, numbers: 140, facade: 180, area: 110, service: 110 * nStops, overview: 150}, MIN = minLen(TM);
  const room = outro - INTRO, sum = Object.values(w).reduce((a, b) => a + b, 0), len = {};
  for (const k in w) len[k] = Math.max(k === 'service' ? MIN.service * nStops : MIN[k], Math.round(w[k] * room / sum));
  for (let extra = Object.values(len).reduce((a, b) => a + b, 0) - room, i = 0; extra !== 0 && i < 40; i++) {
    const k = Object.keys(len).filter((x) => extra < 0 || len[x] > (x === 'service' ? MIN.service * nStops : MIN[x])).sort((a, b) => len[b] - len[a])[0];
    if (!k) break;
    const d = extra < 0 ? extra : Math.min(extra, len[k] - (k === 'service' ? MIN.service * nStops : MIN[k])); len[k] -= d; extra -= d;
  }
  TM.boxUp = INTRO + len.district; TM.plotIn = Math.round(INTRO + len.district * 0.73); TM.numbers = TM.boxUp + len.plot; TM.orbit = TM.numbers + len.numbers;
  TM.junction = TM.orbit + len.facade; TM.routes = TM.junction + len.area; TM.overview = TM.outro - len.overview;
  return TM;
}
const estimate = (lines) => { const s = {}; lines.forEach((l) => { s[l.id] = (s[l.id] || 0) + spokenSeconds(l.text) * SLOW; }); return s; };
const withStops = (plot, n) => {
  const all = [...(plot.landmarks || []), ...(plot.more || [])], keep = new Set([...all].sort((a, b) => rank(a) - rank(b)).slice(0, n));
  return {...plot, landmarks: all.filter((l) => keep.has(l)), more: all.filter((l) => !keep.has(l))};
};
// frames the parts need for these sentences, or Infinity when they cannot fit in `seconds`
function fits(plot, seconds, lines0, maxRate = 1.08) {
  const TM = baseTiming(seconds, plot.landmarks.length), sheet = buildTimingSheet(plot, TM);
  if (TM.overview <= TM.routes) return null;
  const lines = lines0(sheet), fit = fitTiming(TM, sheet.segments, estimate(lines), maxRate);
  return fit && {TM, sheet, lines};
}

// want: seconds | 'auto' | null. floor: seconds his own recording needs. Returns {plot, timing, seconds, note}
export function planDuration({plot, want = null, script = '', floor = 0}) {
  const all = [...(plot.landmarks || []), ...(plot.more || [])], N = all.length, notes = [];
  let ask = typeof want === 'number' ? want : 'auto';
  if (ask !== 'auto' && (ask < SHORTEST || ask > LONGEST)) { const c = Math.min(LONGEST, Math.max(SHORTEST, ask)); notes.push(`المدة من ${SHORTEST} لـ ${LONGEST} ثانية، فاتعملت ${c}`); ask = c; }
  const rows = scriptRows(script).filter((r, i, a) => r || a.slice(i).some(Boolean)), own = rows.length > 0;
  const done = (p, seconds, TM) => {
    const v = p.landmarks.length, left = p.more.length;
    const how = ask === 'auto' ? 'اتحددت حسب مزايا القطعة' : seconds === ask ? 'زي ما طلبت' : `طلبت ${ask}، والكلام احتاج أكتر`;
    return {plot: p, timing: TM, seconds, note: [`⏱️ المدة: ${seconds} ثانية (${how})${left ? `، الكاميرا بتروح ${v === 1 ? "لأهم مكان" : v === 2 ? "لأهم مكانين" : `لأهم ${v} أماكن`} والباقي مكتوب في القايمة الأخيرة` : ''}`, ...notes].join('\n')};
  };
  const range = (a, b) => Array.from({length: Math.max(0, b - a + 1)}, (_, i) => a + i);

  if (own) {
    // his own text, one line per part: as many places as he wrote lines for, and never less time than his words need
    const n = Math.max(Math.min(1, N), Math.min(N, rows.length - 8)), p = withStops(plot, rows.length < 9 ? Math.min(N, 4) : n);
    const lines = (sheet) => { const l = scriptLines(sheet, script).lines.filter((x) => x.text); return l.some((x) => x.id === 'outro') ? l : [...l, {id: 'outro', text: OUTRO_LINE}]; };
    for (const s of range(Math.max(ask === 'auto' ? AUTO[0] : ask, Math.ceil(floor)), LONGEST)) { const f = fits(p, s, lines); if (f) return done(p, s, f.TM); }
    return done(p, LONGEST, baseTiming(LONGEST, p.landmarks.length));
  }
  if (ask === 'auto') {
    // the full sentences, every place worth a visit (far ordinary ones are only listed): the shortest length where nothing is rushed
    const near = all.filter((l) => l.m <= 1500 || rank(l) < 3e6).length, p = withStops(plot, Math.min(6, Math.max(Math.min(N, 1), near)));
    for (const lv of range(2, LEVELS.length - 1)) for (const s of range(Math.max(AUTO[0], Math.ceil(floor)), Math.max(AUTO[1], Math.ceil(floor)))) {
      const f = fits(p, s, (sh) => autoLines(sh, p, lv), 1); if (f) return done(p, s, f.TM);
    }
    return done(p, AUTO[1], baseTiming(AUTO[1], p.landmarks.length));
  }
  // a fixed length: the best mix of places and wording that fits (one more place is worth more than a longer sentence)
  const secs = Math.max(ask, Math.ceil(floor)); let best = null;
  for (const n of range(Math.min(1, N), N)) for (const lv of range(0, LEVELS.length - 1)) {
    const p = withStops(plot, n), f = fits(p, secs, (sh) => autoLines(sh, p, lv)); if (!f) continue;
    const score = Math.min(n, 5) + 0.5 * Math.max(0, n - 5) - lv * 0.22;
    if (!best || score > best.score) best = {score, p, TM: f.TM};
    break; // longer wording is tried first
  }
  if (best) return done(best.p, secs, best.TM);
  const p = withStops(plot, Math.min(N, 1)); return done(p, secs, baseTiming(secs, p.landmarks.length));
}

export function writeDuration(o) {
  const pf = path.join(ROOT, 'src/auto/plot.json'), r = planDuration({...o, plot: JSON.parse(fs.readFileSync(pf, 'utf8'))});
  fs.writeFileSync(pf, JSON.stringify(r.plot)); fs.writeFileSync(path.join(ROOT, 'src/auto/timing.json'), JSON.stringify(r.timing));
  return r;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const plot = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/plot.json'), 'utf8')), {want, rest} = durationIn(process.argv[2] || '');
  const r = planDuration({plot, want}); console.log({want, rest}); console.log(r.note); console.log(JSON.stringify(r.timing)); console.log(r.plot.landmarks.map((l) => l.name).join('، '));
}
