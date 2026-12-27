// «المخرج» — the factory's director step. No AI: a fixed dictionary of Egyptian camera words + film-making rules.
// Reads the camera text after «||» in each script line (and lines that hold camera words only), plus the overall
// direction text (form field «وصف الإخراج وحركة الكاميرا»), and writes:
//   src/auto/shots.json   one shot per part of the video: camera move, speed, height, light, effects
//   src/auto/timing.json  part lengths (a line may ask «6 ثواني»; the whole video keeps its length)
// With no camera text at all it still directs: it picks a mood and a varied move for every part (seeded by the job),
// never the same move twice in a row, calm/active alternating, and a hero shot on the plot's strongest feature.
//   node scripts/director.mjs "<script>" "<direction>" [seed]     -> prints the plan (for testing)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildTimingSheet} from './timing-sheet.mjs';
import {minLen} from './voice-fit.mjs';
import {FIXED_LIGHT, LOOK_AR} from './look.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- words ----------
export const norm = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/٫/g, '.').toLowerCase();

export const MOVES = {
  descend: {ar: 'درون نازل', energy: 1, words: ['درون نازل', 'نازله', 'نازل', 'نزول', 'انزل', 'هبوط', 'دايف', 'dive', 'descend']},
  rise: {ar: 'كرين طالع', energy: 1, words: ['كرين طالع', 'طالعه', 'طالع', 'طلوع', 'اطلع', 'كرين', 'ارتفاع', 'صعود', 'crane', 'rise']},
  orbit: {ar: 'لفة حوالين', energy: 1, words: ['لفه', 'لف', 'دوران', 'دوره', 'حوالين', 'اوربت', 'orbit']},
  spiral: {ar: 'لفة حلزونية نازلة', energy: 1, words: ['حلزوني', 'حلزون', 'سبايرال', 'لولبي', 'spiral']},
  crash: {ar: 'زووم سريع (خبطة)', energy: 2, words: ['زووم سريع', 'زوم سريع', 'خبطه', 'سناب', 'كراش', 'اندفاع', 'crash']},
  push: {ar: 'دخول هادي (بوش إن)', energy: 0, words: ['زووم', 'زوم', 'تقريب', 'قرب', 'دخول', 'ادخل', 'بوش', 'push', 'zoom']},
  pull: {ar: 'سحب لورا', energy: 1, words: ['سحب لورا', 'سحب للخلف', 'سحب', 'ابعد', 'رجوع', 'لورا', 'pull']},
  vertigo: {ar: 'دولي زووم (فيرتيجو)', energy: 2, words: ['دولي زووم', 'دولي زوم', 'دولي', 'فيرتيجو', 'هيتشكوك', 'vertigo']},
  reveal: {ar: 'كشف من ورا المباني', energy: 1, words: ['كشف', 'اكشف', 'ريفيل', 'من ورا', 'reveal']},
  fpv: {ar: 'مرور واطي FPV', energy: 2, words: ['مرور واطي', 'طيران واطي', 'مرور', 'اف بي في', 'على الشارع', 'عالشارع', 'fpv']},
  topdown: {ar: 'عين الطائر', energy: 0, words: ['عين الطائر', 'عين الطاير', 'من فوق', 'توب', 'عمودي', 'top']},
  hold: {ar: 'لقطة ثابتة', energy: 0, words: ['ثابته', 'ثابت', 'وقفه', 'ثبات', 'استوب', 'hold']},
  tilt: {ar: 'ميل لفوق (تيلت)', energy: 0, words: ['بص لفوق', 'ميل', 'تيلت', 'تلت', 'tilt']},
  slide: {ar: 'حركة جانبية', energy: 0, words: ['بالجنب', 'جنب', 'موازي', 'سلايد', 'slide']},
  track: {ar: 'تتبع الخط', energy: 1, words: ['تتبع الخط', 'امشي مع الخط', 'مع الخط', 'تتبع', 'تابع', 'فولو', 'follow', 'track']},
  arc: {ar: 'قوس سينمائي', energy: 0, words: ['قوس', 'ارك', 'arc']},
  flyover: {ar: 'عدّي من فوق', energy: 2, words: ['عدي من فوق', 'عدي فوق', 'فوق القطعه', 'فلاي اوفر', 'flyover']},
};
const MODS = [
  [['لفه كامله', 'دوره كامله', 'كامله', '360'], {deg: 'full'}], [['نص دايره', 'نص لفه', 'نص', '180'], {deg: 'half'}],
  [['سلو موشن', 'slow motion', 'سلو', 'بطيء', 'بطيئه', 'بطئ', 'براحه', 'بهدوء', 'هاديه', 'هادي', 'slow'], {speed: 'slow'}],
  [['بسرعه', 'سريعه', 'سريع', 'خاطف', 'fast'], {speed: 'fast'}],
  [['واطيه', 'واطي', 'قريب', 'منخفض', 'low'], {height: 'low'}], [['عاليه', 'عالي', 'بعيد', 'واسعه', 'واسع', 'wide', 'high'], {height: 'high'}],
  [['يمين', 'right'], {dir: 1}], [['شمال', 'left'], {dir: -1}],
  [['ساعه ذهبيه', 'ساعه دهبيه', 'ذهبيه', 'دهبيه', 'ذهبي', 'دهبي', 'جولدن', 'golden'], {light: 'golden'}],
  [['غروب', 'المغرب', 'مغربيه', 'sunset'], {light: 'sunset'}],
  [['بالليل', 'الليل', 'ليلي', 'ليل', 'نور المدينه', 'night'], {light: 'night'}],
  [['الفجر', 'فجر', 'شروق', 'dawn'], {light: 'dawn'}],
  [['النهار', 'نهار', 'الصبح', 'الظهر', 'شمس', 'day'], {light: 'day'}],
  [['فلاش', 'وميض', 'flash'], {fx: 'flash'}], [['اهتزاز', 'هزه', 'زلزال', 'shake'], {fx: 'shake'}],
  [['قطع', 'كت', 'cut'], {fx: 'cut'}], [['شريط سينما', 'سينمائي', 'سينما', 'cinema'], {fx: 'bars'}],
];
const MOODS = {
  luxury: {ar: 'فخم وهادي', words: ['فخم', 'فخامه', 'راقي', 'رايق', 'شيك', 'فاخر', 'luxury'], speed: 'slow',
    prefer: ['orbit', 'arc', 'push', 'reveal', 'spiral', 'slide', 'descend', 'pull', 'track', 'tilt'], light: ['golden', 'sunset'], fx: {}},
  energetic: {ar: 'حماسي سريع', words: ['حماسي', 'حماس', 'اكشن', 'طاقه', 'جامد', 'ريلز', 'تيك توك', 'energetic'], speed: 'fast',
    prefer: ['crash', 'fpv', 'vertigo', 'flyover', 'spiral', 'orbit', 'descend', 'track', 'pull', 'push'], light: ['day', 'golden'], fx: {plot: ['flash'], overview: ['flash']}},
  documentary: {ar: 'وثائقي واضح', words: ['وثائقي', 'معلوماتي', 'بسيط', 'واضح', 'هندسي', 'شرح', 'documentary'], speed: 'normal',
    prefer: ['topdown', 'hold', 'slide', 'push', 'track', 'descend', 'pull', 'arc'], light: ['day', 'day'], fx: {}},
  dramatic: {ar: 'سينمائي درامي', words: ['درامي', 'دراما', 'هوليود', 'هوليوود', 'فيلم', 'ملحمي', 'اسطوري', 'dramatic'], speed: 'normal',
    prefer: ['reveal', 'vertigo', 'tilt', 'spiral', 'orbit', 'descend', 'pull', 'arc', 'track', 'crash'], light: ['sunset', 'golden'], fx: {plot: ['flash']}},
};
const FOCUS = [[['ناصيه', 'الناصيه', 'كورنر'], 'facade'], [['حديقه', 'جنينه', 'الحديقه', 'الجنينه'], 'facade'], [['الواجهه', 'واجهه'], 'facade'],
  [['الشارع', 'شارع'], 'area'], [['المساحه', 'مساحه'], 'numbers'], [['الخدمات', 'خدمات'], 'service'], [['القطعه', 'الموقع'], 'plot']];
const STOP = new Set(['و', 'على', 'علي', 'من', 'لحد', 'الي', 'الى', 'في', 'مع', 'ثم', 'بعدين', 'بعد', 'كده', 'شويه', 'خالص', 'جدا', 'اوي', 'اكتر', 'ابدا', 'ابدء', 'ابدا',
  'خلص', 'وخلص', 'وارجع', 'ارجع', 'يرجع', 'الكاميرا', 'كاميرا', 'لقطه', 'حركه', 'المكان', 'القطعه', 'الموقع', 'المدرسه', 'الحي', 'العماير', 'المباني', 'السحاب',
  'المدينه', 'الخط', 'لـ', 'ل', 'او', 'ثانيه', 'ثواني', 'ث', 'الي', 'عند', 'عليها', 'عليه', 'ده', 'دي', 'ركز', 'ركزي', 'خلي', 'خليها', 'تكون', 'يكون', 'يبقي', 'تبقي',
  'ورا', 'قدام', 'حوالينها', 'ناحيه', 'للمكان', 'بتاع', 'بتاعه', 'كل', 'الفيديو', 'ال', 'with', 'and', 'the', 'then', '+', '-', 'و+']);

function scan(text, table) { // longest phrases first; a matched phrase is blanked so its words are not read twice
  let t = ` ${norm(text).replace(/[،,.؛;:!?؟()«»"'\-–_/]+/g, ' ').replace(/\s+/g, ' ')} `;
  const hits = [];
  const all = table.flatMap(([words, v]) => words.map((w) => [norm(w), v])).sort((a, b) => b[0].length - a[0].length);
  for (const [w, v] of all) {
    const re = new RegExp(`(^|\\s)[وب]?${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'g');
    let m; while ((m = re.exec(t))) { hits.push({at: m.index, v, w}); t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length); re.lastIndex = 0; }
  }
  return {hits: hits.sort((a, b) => a.at - b.at), rest: t};
}
const MOVE_TABLE = Object.entries(MOVES).map(([id, m]) => [m.words, {move: id}]);

// one camera text -> {move, speed, height, dir, deg, light, fx[], secs, unknown[]}
export function parseCamera(text) {
  const out = {fx: [], unknown: []};
  let t = norm(text);
  const sec = t.match(/(\d+(?:\.\d+)?)\s*(?:ثانيه|ثواني|ثوان|ث|sec|s)(?=\s|$)/);
  if (sec) { out.secs = Number(sec[1]); t = t.replace(sec[0], ' '); }
  const {hits, rest} = scan(t, [...MODS, ...MOVE_TABLE]);
  for (const {v} of hits) {
    if (v.move && !out.move) out.move = v.move;
    else if (v.fx) { if (!out.fx.includes(v.fx)) out.fx.push(v.fx); }
    else for (const k of ['speed', 'height', 'dir', 'deg', 'light']) if (v[k] !== undefined && out[k] === undefined) out[k] = v[k];
  }
  if (out.deg && !out.move) out.move = 'orbit';
  out.known = hits.length + (sec ? 1 : 0);
  out.unknown = rest.split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w) && w.length > 1);
  return out;
}

// a script line -> {voice, camera}. «نص : كاميرا» or «نص || كاميرا»; «: كاميرا» / «|| كاميرا» = camera only; a line made only of camera words counts as camera.
export function splitLine(line) {
  const s = String(line || '');
  const i = s.indexOf('||');
  if (i >= 0) return {voice: s.slice(0, i).trim(), camera: s.slice(i + 2).replace(/^\|+/, '').trim()};
  // Islam's preferred mark: «النص : الكاميرا» (last colon). Only counts when the part after it holds camera words,
  // so a normal sentence with a colon («المميزات: ناصية») stays spoken text.
  const c = Math.max(s.lastIndexOf(':'), s.lastIndexOf('：'));
  if (c >= 0) { const cam = s.slice(c + 1).trim(), p = parseCamera(cam); if (cam && (p.move || p.light || p.fx.length)) return {voice: s.slice(0, c).trim(), camera: cam, cameraOnly: !s.slice(0, c).trim()}; }
  const p = parseCamera(s);
  const words = norm(s).split(/\s+/).filter(Boolean).length;
  if ((p.move || p.light) && words <= 10 && p.unknown.length <= Math.max(1, Math.floor(words * 0.3))) return {voice: '', camera: s.trim(), cameraOnly: true};
  return {voice: s.trim(), camera: ''};
}
// script text -> lines in the same order the voice step reads them (newlines, or single «|» on a one-line bot message)
export const scriptRows = (script) => String(script || '').replace(/\r/g, '').split(/\n|(?<!\|)\|(?!\|)/).map((x) => x.trim());

// ---------- seeded choice ----------
const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const CANDIDATES = {
  intro: ['descend', 'spiral'], district: ['descend', 'reveal', 'push', 'arc', 'flyover', 'spiral'],
  plot: ['crash', 'push', 'descend', 'vertigo', 'topdown', 'spiral'], numbers: ['topdown', 'hold', 'arc', 'slide', 'push'],
  facade: ['orbit', 'arc', 'slide', 'spiral', 'tilt', 'vertigo'], area: ['rise', 'pull', 'flyover', 'arc', 'orbit'],
  service: ['track', 'arc', 'topdown', 'push'], overview: ['pull', 'rise', 'spiral', 'orbit'], outro: ['pull'],
};
const SERVICE_OK = {track: 'track', arc: 'arc', orbit: 'arc', spiral: 'arc', slide: 'arc', topdown: 'topdown', hold: 'topdown', push: 'push', crash: 'push', descend: 'push', vertigo: 'push'};
const kindOf = (id) => id.startsWith('service_') ? 'service' : id;
// «night» is a bright blue-hour (N 0.6), never the full dark: Islam (Dec 17) «الفيديو ليلي جدا مش واضح اي معالم»
export const LIGHT = {day: {D: 0, N: 0}, golden: {D: 0.55, N: 0}, sunset: {D: 1, N: 0}, dawn: {D: 0.8, N: 0.3}, night: {D: 1, N: 0.6}};
const LIGHT_AR = {day: 'نهار', golden: 'ساعة ذهبية', sunset: 'غروب', dawn: 'فجر', night: 'ليل'};
const FX_AR = {flash: 'فلاش', shake: 'هزة', cut: 'قطع مباشر', bars: 'شريط سينما'};
const SPEED_AR = {slow: 'بطيء', fast: 'سريع'};

// ---------- the plan ----------
export function direct({script = '', direction = '', seed = 1, plot, TM}) {
  const notes = [], unknown = new Set();
  const base = buildTimingSheet(plot, TM), MIN = minLen(TM), IN = TM.intro || 160;
  const segs = base.segments.filter((g) => g.id !== 'outro');
  const meta = plot.meta || {};

  // camera text per part, in the voice step's order
  const cams = {};
  scriptRows(script).forEach((row, i) => {
    const timed = row.match(/^(\d+(?:\.\d+)?)\s*[:\-–]\s*(.+)$/);
    const {camera, cameraOnly} = splitLine(timed ? timed[2] : row);
    if (!camera) return;
    let g = segs[i];
    if (timed) { const at = Number(timed[1]); g = base.segments.find((s) => at >= s.from && at < s.to); }
    if (!g || g.id === 'outro') { notes.push(`سطر ${i + 1}: الكاميرا اتجاهلت (مفيش جزء ليه)`); return; }
    const p = parseCamera(camera);
    p.unknown.forEach((w) => unknown.add(w));
    if (!p.known) return;
    cams[g.id] = p;
    if (cameraOnly) notes.push(`سطر ${i + 1} اتقري كإخراج بس (من غير صوت)`);
  });

  // overall direction: mood, focus, global light, preferred moves
  const dn = norm(direction);
  const R = rng(hash(`${seed}|${meta.plot}|${meta.district}`));
  let mood = Object.keys(MOODS).find((k) => MOODS[k].words.some((w) => new RegExp(`(^|\\s)[وب]?${norm(w)}`).test(` ${dn}`)));
  const moodPicked = !mood;
  // Islam (Dec 17): no snatching camera unless he asks for it -> a mood the director picks itself is a calm one
  if (!mood) mood = ['luxury', 'documentary'][Math.floor(R() * 2)];
  const M = MOODS[mood];
  const dirScan = direction ? parseCamera(direction) : {fx: [], unknown: []};
  const {hits: dirHits} = scan(direction, [...MODS.filter(([, v]) => v.light), ...MOVE_TABLE, ...FOCUS.map(([w, k]) => [w, {focus: k}])]);
  const dirLights = dirHits.filter((h) => h.v.light).map((h) => h.v.light);
  const dirMoves = dirHits.filter((h) => h.v.move).map((h) => h.v.move);
  const focusWord = dirHits.find((h) => h.v.focus)?.v.focus;
  const mainRoad = (meta.main_roads || []).some((r) => r.on);
  const hero = focusWord || (meta.corner || meta.detached ? 'facade' : mainRoad ? 'area' : ['plot', 'facade', 'numbers'][Math.floor(R() * 3)]);
  const prefer = [...new Set([...dirMoves, ...M.prefer])];
  const calmOnly = moodPicked || !['energetic', 'dramatic'].includes(mood);
  const globalSpeed = direction && dirScan.speed ? dirScan.speed : M.speed;

  // light pattern: what the person wrote wins; else the mood's (first light, second from the «area» part on)
  const pattern = dirLights.length ? [dirLights[0], dirLights.at(-1)] : M.light;
  let parts = [], prev = null, prevE = -1, run = 0;
  for (const g of segs) {
    const kind = kindOf(g.id), c = cams[g.id] || {fx: []};
    let move = c.move, user = !!c.move;
    if (kind === 'service' && move && !SERVICE_OK[move]) { notes.push(`${g.title}: «${MOVES[move].ar}» مش مناسبة للخدمات، اتعمل «تتبع الخط»`); move = 'track'; }
    else if (kind === 'service' && move) move = SERVICE_OK[move];
    if (!move) {
      if (kind === 'facade' && hero === 'facade' && (meta.corner || meta.detached)) move = prev === 'orbit' ? 'spiral' : 'orbit';
      else if (kind === 'area' && hero === 'area' && mainRoad && prev !== 'fpv') move = calmOnly ? 'track' : 'fpv';
      else {
        let pool = CANDIDATES[kind].filter((m) => m !== prev);
        // fast moves (crash zoom, vertigo, FPV, fly-over) only when the person asked for them (a written move or an energetic/dramatic direction)
        if (calmOnly) pool = pool.filter((m) => MOVES[m].energy < 2 || dirMoves.includes(m)).length ? pool.filter((m) => MOVES[m].energy < 2 || dirMoves.includes(m)) : pool;
        if (run >= 2) pool = pool.filter((m) => MOVES[m].energy === 0).length ? pool.filter((m) => MOVES[m].energy === 0) : pool;
        if (kind === 'service' && prev && MOVES[prev] && parts.length && kindOf(parts.at(-1).id) === 'service') pool = pool.length ? pool : CANDIDATES.service;
        const w = pool.map((m) => { const r = prefer.indexOf(m); return r < 0 ? 0.4 : 3 / (1 + r * 0.6); });
        let x = R() * w.reduce((a, b) => a + b, 0); move = pool[0];
        for (let k = 0; k < pool.length; k++) { x -= w[k]; if (x <= 0) { move = pool[k]; break; } }
      }
    }
    const e = MOVES[move].energy;
    run = e > 0 ? run + 1 : 0; prev = move; prevE = e;
    // factory rule (Islam, Dec 17): NO shake/tremor in any video, even when written
    if (c.fx.includes('shake')) notes.push(`${g.title}: الهزة ممنوعة في المصنع واتشالت`);
    const fx = c.fx.filter((f) => f !== 'shake');
    if (!user) for (const f of [...(M.fx[kind] || []), ...(kind === hero ? M.fx.hero || [] : [])]) if (!fx.includes(f)) fx.push(f);
    parts.push({id: g.id, title: g.title, move, user, speed: c.speed || speedFor(e, kind === hero && !user && mood !== 'energetic' ? 'slow' : globalSpeed), height: c.height || null, dir: c.dir || (R() < 0.5 ? 1 : -1),
      deg: c.deg || null, light: c.light || null, fx, secs: c.secs || null, hero: kind === hero || (hero === 'service' && kind === 'service')});
  }
  // lights: a written light holds until the next written one; before the first, the pattern
  // (mood's or the direction text's: first light, second from the «area» part on)
  const areaIdx = parts.findIndex((q) => q.id === 'area');
  let carry = null;
  parts.forEach((p, i) => {
    if (p.light) { carry = p.light; return; }
    p.light = carry || (areaIdx >= 0 && i >= areaIdx ? pattern[1] : pattern[0]);
  });
  // the drawn styles of the earlier engine have one steady light; say so if he asked for a sunset or a night. In the new engine
  // (meta.visual) every style has its own day, sunset and night, so what he asks for is done
  const steady = FIXED_LIGHT.includes(meta.look) && !meta.visual;
  if (steady) {
    if (dirLights.length || Object.values(cams).some((c) => c.light)) notes.push(`شكل ${LOOK_AR[meta.look]} إضاءته ثابتة، فالإضاءة المطلوبة ماتطبقتش (لو عايزها اكتب «شكل واقعي»)`);
    parts.forEach((p) => { p.light = 'day'; });
  }
  if (!steady && !meta.visual && INTRO_NIGHT(meta) && parts[0].light !== 'night') notes.push('المقدمة ليلية (المدينة بتنور) والإضاءة اللي طلبتها بتبدأ بعدها');

  // lengths: asked seconds win (within limits), the rest stretch/shrink; total stays the same, intro is fixed
  const fps = TM.fps || 30;
  const outroAt = TM.outro, total = outroAt;
  const nSvc = segs.filter((g) => kindOf(g.id) === 'service').length;
  const baseLen = {}; segs.forEach((g) => { baseLen[g.id] = Math.round((g.to - g.from) * fps); });
  const len = {...baseLen};
  const asked = new Set();
  for (const p of parts) {
    if (!p.secs) continue;
    if (p.id === 'intro') { notes.push('مدة المقدمة ثابتة'); continue; }
    const k = kindOf(p.id);
    len[p.id] = Math.round(Math.min(baseLen[p.id] * 2.2, Math.max(MIN[k], p.secs * fps))); asked.add(p.id);
    if (Math.abs(len[p.id] - p.secs * fps) > 3) notes.push(`${p.title}: المدة بقت ${(len[p.id] / fps).toFixed(1)} ث (الحدود)`);
  }
  const heroPart = parts.find((p) => p.hero && !asked.has(p.id) && p.id !== 'intro' && kindOf(p.id) !== 'service');
  if (heroPart && !asked.size) len[heroPart.id] += 40; // the hero moment breathes a little longer
  for (let it = 0; it < 6; it++) {
    const free = segs.map((g) => g.id).filter((id) => id !== 'intro' && !asked.has(id) && !(heroPart && id === heroPart.id && !asked.size));
    const sum = Object.values(len).reduce((a, b) => a + b, 0), diff = total - sum;
    if (Math.abs(diff) < 1) break;
    const pool = free.length ? free : [...asked];
    const fb = pool.reduce((a, id) => a + len[id], 0);
    for (const id of pool) { const k = kindOf(id); len[id] = Math.max(MIN[k], Math.min(baseLen[id] * 2.2, len[id] + diff * len[id] / fb)); }
    if (it === 5 && Math.abs(total - Object.values(len).reduce((a, b) => a + b, 0)) > 2) notes.push('المدد المطلوبة اتعدلت شوية عشان مدة الفيديو ثابتة');
  }
  for (const id in len) len[id] = Math.round(len[id]);
  const fix = total - Object.values(len).reduce((a, b) => a + b, 0); len.overview += fix;

  // new timing.json (same keys, piecewise remap; intro fixed at IN frames)
  const svcIds = segs.filter((g) => kindOf(g.id) === 'service').map((g) => g.id);
  const T2 = {...TM};
  T2.boxUp = IN + len.district; T2.numbers = T2.boxUp + len.plot; T2.orbit = T2.numbers + len.numbers; T2.junction = T2.orbit + len.facade;
  T2.routes = T2.junction + len.area; T2.svc = svcIds.map((id) => len[id]);
  T2.overview = T2.routes + T2.svc.reduce((a, b) => a + b, 0); T2.outro = outroAt; T2.end = TM.end;
  T2.plotIn = Math.round(IN + (TM.plotIn - IN) * (T2.boxUp - IN) / (TM.boxUp - IN));
  if (!nSvc) delete T2.svc;
  // frame ranges per part
  const starts = {intro: 0, district: IN, plot: T2.boxUp, numbers: T2.numbers, facade: T2.orbit, area: T2.junction, overview: T2.overview};
  let a = T2.routes; svcIds.forEach((id, i) => { starts[id] = a; a += T2.svc[i]; });
  parts.forEach((p) => { p.from = starts[p.id]; p.to = p.from + len[p.id]; p.label = label(p, steady); });
  parts.push({id: 'outro', title: 'الختام', move: 'pull', user: false, speed: 'slow', dir: 1, light: parts.at(-1).light, fx: [], from: T2.outro, to: T2.end, label: 'سحب لورا بطيء'});

  const u = [...unknown].slice(0, 12);
  if (u.length) notes.push(`كلمات المخرج مفهمهاش واتجاهلت: ${u.join('، ')} (ابعت «كلمات الإخراج» للقاموس)`);
  const plan = {mood, mood_ar: M.ar + (moodPicked ? ' (اختيار المخرج)' : ''), hero, parts: parts.map(({secs, ...p}) => ({...p, L: LIGHT[p.light]})), notes, ...(dirLights.length || Object.values(cams).some((c) => c.light) ? {own_light: true} : {})};
  return {plan, timing: T2};
}
// a mood's speed never fights the move: no slow crash-zoom, no fast still shot
const speedFor = (energy, sp) => (energy === 2 && sp === 'slow') || (energy === 0 && sp === 'fast') ? 'normal' : sp;
const INTRO_NIGHT = (meta) => (meta.intro || '') === 'night';
function label(p, steady) {
  const bits = [MOVES[p.move].ar];
  if (p.deg) bits.push(p.deg === 'full' ? 'كاملة' : 'نص دايرة');
  if (SPEED_AR[p.speed]) bits.push(SPEED_AR[p.speed]);
  if (p.height) bits.push(p.height === 'low' ? 'واطية' : 'عالية');
  if (!steady) bits.push(LIGHT_AR[p.light] || '');
  for (const f of p.fx) bits.push(FX_AR[f]);
  return bits.filter(Boolean).join('، ') + (p.hero ? ' ⭐' : '');
}

// short summary for the Telegram caption
export function directorNote(plan, short = false) {
  const L = [`🎬 المخرج: ${plan.mood_ar}`];
  if (short) { const h = plan.parts.find((p) => p.hero); if (h) L.push(`⭐ اللقطة البطل: ${h.title}`); L.push('(حركة كل جزء مكتوبة في جدول التوقيت 🎥)'); }
  else for (const p of plan.parts.slice(0, -1)) L.push(`• ${p.title}: ${p.label}${p.user ? '' : ' (تلقائي)'}`);
  if (plan.notes.length) L.push(...plan.notes.map((n) => `⚠️ ${n}`));
  return L.join('\n');
}

// the dictionary as a Telegram message (bot command «كلمات الإخراج»)
export function vocabularyText() {
  const L = ['🎬 كلمات الإخراج (اكتبها بعد «:» في سطر الاسكريبت، مثال: قطعة رقم 98 : زووم سريع + فلاش):', ''];
  for (const m of Object.values(MOVES)) L.push(`🎥 ${m.ar}: ${m.words.filter((w) => /[\u0600-\u06FF]/.test(w)).slice(0, 4).join(' / ')}`);
  L.push('', '⚡ السرعة: بطيء / سلو موشن / سريع', '📏 الارتفاع: واطي / عالي • الاتجاه: يمين / شمال • اللفة: نص دايرة / كاملة',
    '🌅 الإضاءة: نهار / ساعة ذهبية / غروب / فجر / ليل', '✨ مؤثرات: فلاش / قطع / سينما (الهزة ممنوعة في المصنع)', '⏱️ المدة: «6 ثواني»',
    '', '🎞️ الإحساس العام (خانة وصف الإخراج): فخم / حماسي / وثائقي / درامي، و«ركز على الناصية/الحديقة/الشارع/المساحة/الخدمات»');
  return L.join('\n');
}

export function writeDirector(job, outDir = path.join(ROOT, 'out')) {
  const plotP = path.join(ROOT, 'src/auto/plot.json'), tmP = path.join(ROOT, 'src/auto/timing.json');
  const plot = JSON.parse(fs.readFileSync(plotP, 'utf8')), TM = JSON.parse(fs.readFileSync(tmP, 'utf8'));
  const dec = (v) => { try { return v ? Buffer.from(String(v), 'base64').toString('utf8') : ''; } catch { return ''; } };
  const script = String(job.script || '') || dec(job.script_b64);
  const direction = String(job.direction || '') || dec(job.direction_b64);
  if (/^(off|no|لا|قديم)$/i.test(String(job.director || '').trim())) return null;
  const {plan, timing} = direct({script, direction, seed: job.job_id || Date.now(), plot, TM});
  fs.writeFileSync(path.join(ROOT, 'src/auto/shots.json'), JSON.stringify(plan));
  fs.writeFileSync(tmP, JSON.stringify(timing));
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'shots.json'), JSON.stringify(plan, null, 1));
  return plan;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv[2] === '--words') { console.log(vocabularyText()); process.exit(0); }
  const plot = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/plot.json'), 'utf8'));
  const TM = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/timing.json'), 'utf8'));
  const {plan, timing} = direct({script: process.argv[2] || '', direction: process.argv[3] || '', seed: process.argv[4] || 1, plot, TM});
  console.log(directorNote(plan)); console.log(JSON.stringify(timing));
}
