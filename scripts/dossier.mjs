// «ملف القطعة»: every photo / note the person sent about one plot, sorted so the video can use each one.
// Input (job): dossier_b64 (+ _2 … _6, CircleCI caps each value at 512 chars) = base64 of UTF-8 lines
//   "<telegram file_id>\t<caption>"  for a photo   (caption may be empty)
//   "\t<text>"                       for a note    (features / «لازم يتذكر» / anything to say in the video)
// Each photo gets a role from its caption words; photos without a useful caption are sorted by ONE Gemini
// vision request (free AI Studio key, same one as the voice). Output: out/dossier.json for gen_plot --dossier.
import fs from 'node:fs';

const MAX_PHOTOS = 12;
export const norm = (t) => String(t || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').trim();

export function readDossier(job) {
  const b64 = ['', '_2', '_3', '_4', '_5', '_6'].map((k) => String(job['dossier_b64' + k] || '')).join('').replace(/\s/g, '');
  const raw = job.dossier || (b64 ? Buffer.from(b64, 'base64').toString('utf8') : '');
  const photos = [], texts = [];
  for (const row of String(raw).split('\n')) {
    if (!row.trim()) continue;
    const tab = row.indexOf('\t');
    const fid = (tab < 0 ? '' : row.slice(0, tab)).trim(), cap = (tab < 0 ? row : row.slice(tab + 1)).trim();
    if (fid) { if (photos.length < MAX_PHOTOS && !photos.some((p) => p.fid === fid)) photos.push({fid, cap}); }
    else if (cap) texts.push(cap);
  }
  return {photos, texts};
}

// caption words -> role. Returns null when the caption says nothing useful (Gemini decides then).
const KINDS = [
  ['mosque', /مسجد|جامع(?!ه)/], ['school', /مدرس|مدارس|معهد|معاهد/], ['uni', /جامعه|كليه/], ['nursery', /حضان/],
  ['health', /مستشف|مستوصف|صحي|عياد/], ['market', /مول|سوق|تجاري|محلات|سوبر ?ماركت|هايبر/], ['club', /نادي/],
  ['green', /حديقه|جنين|مسطح|اخضر|بارك|حدائق/],
];
export function captionRole(cap0) {
  // the plot number / «قطعة N» at the start is only the address of the photo
  let cap = String(cap0 || '').replace(/^\s*(قطع[ةه]\s*)?\d+\s*[:\-–]?\s*/, '').trim();
  const c = norm(cap);
  if (!c) return null;
  const lm = cap.match(/^\s*معلم\s*[:\-–]?\s*([^|]+?)\s*(?:\|\s*(.+))?$/);
  if (lm) {
    const name = lm[1].trim(), place = (lm[2] || '').trim();
    const kind = (KINDS.find(([, re]) => re.test(norm(name))) || [])[0] || '';
    return {role: 'landmark', name, place, kind, label: name};
  }
  if (/شارع رئيسي|الشارع الرئيسي|محور|طريق|الشارع/.test(c)) return {role: 'street', label: cap};
  if (/خدمات/.test(c)) return {role: 'zone', label: cap};
  const k = KINDS.find(([, re]) => re.test(c));
  if (k) return {role: 'kind', kind: k[0], label: cap};
  return {role: 'feature', label: cap};
}

const G2ROLE = {main_street: {role: 'street'}, services_zone: {role: 'zone'}, mosque: {role: 'kind', kind: 'mosque'}, school: {role: 'kind', kind: 'school'},
  university: {role: 'kind', kind: 'uni'}, nursery: {role: 'kind', kind: 'nursery'}, hospital: {role: 'kind', kind: 'health'}, mall: {role: 'kind', kind: 'market'},
  club: {role: 'kind', kind: 'club'}, green: {role: 'kind', kind: 'green'}, map_screenshot: {role: 'map'}};

function geminiKey() {
  return process.env.GEMINI_API_KEY || (Object.entries(process.env).find(([k, v]) => /^\s*GEMINI_API_KEY/i.test(k) && String(v || '').trim()) || [])[1]?.trim();
}

// ONE request for all unsorted photos -> [{i, kind, label}]
async function geminiSort(items) {
  const key = geminiKey();
  if (!key) throw new Error('no GEMINI_API_KEY');
  const parts = [{text: `You sort photos a real-estate agent in Sadat City, Egypt sent about one land plot, for a promo video.
For each photo (numbered in order, starting at 1) return one JSON object {"i": number, "kind": one of
["main_street","services_zone","mosque","school","university","nursery","hospital","mall","club","green","plot_land","building","map_screenshot","other"],
"label": a short Egyptian Arabic caption (2 to 5 words) a viewer would read on the photo}.
main_street = a wide road / boulevard. services_zone = an area of public buildings (several services). map_screenshot = any map, plan or satellite screenshot.
Answer with the JSON array only.`}];
  for (const [k, it] of items.entries()) {
    parts.push({text: `Photo ${k + 1}:`});
    parts.push({inline_data: {mime_type: 'image/jpeg', data: fs.readFileSync(it.path).toString('base64')}});
  }
  const models = (process.env.GEMINI_VISION_MODEL || 'gemini-2.5-flash,gemini-2.5-flash-lite,gemini-3-flash-preview').split(',').map((x) => x.trim()).filter(Boolean);
  const fails = [];
  for (const model of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': key},
        body: JSON.stringify({contents: [{role: 'user', parts}], generationConfig: {responseMimeType: 'application/json', temperature: 0.2}}),
        signal: AbortSignal.timeout(90_000),
      });
      if (!r.ok) { fails.push(`${model}: ${r.status}`); continue; }
      const j = await r.json();
      const txt = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      const arr = JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim());
      if (!Array.isArray(arr)) { fails.push(`${model}: not a list`); continue; }
      return {model, list: arr};
    } catch (e) { fails.push(`${model}: ${String(e.message).slice(0, 80)}`); }
  }
  throw new Error(fails.join(' | '));
}

// download, sort, write out/dossier.json. Returns {file, notes, landmarks, photos} — a «معلم: اسم | link» photo goes
// through the old landmark params (its place is resolved by gen_plot --landmarks, its photo by --photos).
export async function prepareDossier(job, getClip) {
  const {photos, texts} = readDossier(job);
  const res = {file: '', notes: [], landmarks: [], photos: []};
  if (!photos.length && !texts.length) return res;
  fs.mkdirSync('out', {recursive: true});
  const items = [];
  for (const [i, p] of photos.entries()) {
    const path = `out/dossier${i}.jpg`;
    try { await getClip(p.fid, path, 3_000); }
    catch (e) { res.notes.push(`صورة ${i + 1} ماتحمّلتش (${String(e.message).slice(0, 60)})`); continue; }
    const r = captionRole(p.cap);
    const it = {no: i + 1, path, cap: p.cap, src: r ? 'caption' : 'none', ...(r || {role: 'feature', label: ''})};
    if (it.role === 'landmark' && /^(https?:\/\/|[\d.]+\s*,\s*[\d.]+|\w{4}\+\w{2,})/i.test(it.place || '')) {
      res.landmarks.push(`${it.name}|${it.place}`); res.photos.push(`${it.name}|${path}`);
      res.notes.push(`صورة ${it.no}: معلم «${it.name}» في مكانه من اللينك`);
      continue;
    }
    items.push(it);
  }
  const unsorted = items.filter((it) => it.src === 'none');
  if (unsorted.length) {
    try {
      const g = await geminiSort(unsorted);
      for (const row of g.list) {
        const it = unsorted[Number(row.i) - 1]; if (!it) continue;
        Object.assign(it, G2ROLE[row.kind] || {role: 'feature'}, {label: String(row.label || '').slice(0, 40), src: 'gemini', gkind: row.kind});
      }
      console.log('dossier: Gemini', g.model, 'sorted', g.list.length, 'photos');
    } catch (e) {
      console.log('dossier: Gemini sort not used:', e.message);
      res.notes.push(/no GEMINI/.test(e.message) ? 'الفرز التلقائي محتاج مفتاح Google في CircleCI: الصور اللي من غير كابشن راحت لـ «مميزات القطعة»'
        : 'الفرز التلقائي ماردّش النهارده: الصور اللي من غير كابشن راحت لـ «مميزات القطعة»');
    }
  }
  res.file = 'out/dossier.json';
  fs.writeFileSync(res.file, JSON.stringify({items, texts}, null, 1));
  return res;
}
