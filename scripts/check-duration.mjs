// The length words the way people type them, and the plan every length gives for a sample plot.  node scripts/check-duration.mjs [folder of plot.json files]
import {durationIn, planDuration, SHORTEST, LONGEST, AUTO} from './duration.mjs';
import fs from 'node:fs';
import {OUTRO_LINE} from './voice.mjs';

let bad = 0;
const fail = (...a) => { bad++; console.log('✗', ...a); };
const words = [
  ['المدة 45 ثانية', 45, ''], ['المده ٤٥ ثانيه', 45, ''], ['مدة الفيديو 30 ثانية', 30, ''], ['مدة الفيديو دقيقه ونص', 90, ''], ['خليه 30 ثانية', 30, ''],
  ['المدة دقيقة', 60, ''], ['المدة تلقائي', 'auto', ''], ['مدة الفيديو تلقائي (حسب مزايا القطعة)', 'auto', ''], ['المدة 60 ثانية\nالمدة 45 ثانية', 45, ''],
  ['بحري، المدة 45 ثانية', 45, 'بحري'], ['المدة 45 ثانية، بحري', 45],
  // facts about the plot, not the length
  ['المساحة 209 م', null, 'المساحة 209 م'], ['على بعد دقيقة من الجامعة', null, 'على بعد دقيقة من الجامعة'], ['45 متر واجهة', null, '45 متر واجهة'],
];
for (const [t, want, rest] of words) { const g = durationIn(t); if (g.want !== want || (rest !== undefined && g.rest !== rest)) fail(t, '→', g, 'expected', want, rest ?? ''); }

const place = (key, name, m, extra = {}) => ({key, name, m, label: name, ...extra});
const plot = {plot: '627', district: 'الزيتون 1', area: 209, landmarks: [
  place('zone', 'أكبر منطقة خدمات', 420), place('green', 'منطقة خضراء', 180), place('nearest_block', 'منطقة خدمات', 230, {nearest_block: true}),
  place('uni', 'الجامعة', 2100, {mine: true}), place('mall', 'مول', 900), place('school', 'مدرسة', 1200)]};
const order = ['intro', 'plotIn', 'boxUp', 'numbers', 'orbit', 'junction', 'routes', 'overview', 'outro', 'end'];
for (const want of ['auto', null, 30, 45, 60, 90, 10, 300]) {
  const r = planDuration({plot, want}), T = r.timing, n = r.plot.landmarks.length;
  if (T.end !== r.seconds * T.fps) fail(want, 'end is not the planned length', T.end, r.seconds);
  if (typeof want === 'number' ? r.seconds !== Math.min(LONGEST, Math.max(SHORTEST, want)) : r.seconds < AUTO[0] || r.seconds > AUTO[1]) fail(want, 'length', r.seconds);
  if (order.some((k, i) => i && !(T[k] > T[order[i - 1]]))) fail(want, 'parts out of order', JSON.stringify(T));
  if (n < 1 || n + r.plot.more.length !== plot.landmarks.length) fail(want, 'a place was lost', n, r.plot.more.length);
  if (!r.plot.landmarks.some((l) => l.key === 'zone')) fail(want, 'the services zone is not visited');
}
// the real plots kept by scripts/plot/check_everywhere.py: every length, for every plot
const dir = process.argv[2];
const files = dir ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')) : [];
for (const x of files) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${x}`, 'utf8')), real = {...d.meta, landmarks: d.landmarks};
  for (const want of ['auto', 30, 45, 60, 90]) {
    const r = planDuration({plot: real, want}), n = r.plot.landmarks.length;
    if (r.timing.end !== r.seconds * r.timing.fps) fail(x, want, 'end is not the planned length');
    if (want === 'auto' ? r.seconds < AUTO[0] || r.seconds > AUTO[1] : r.seconds !== want) fail(x, want, 'length', r.seconds);
    if (order.some((k, i) => i && !(r.timing[k] > r.timing[order[i - 1]]))) fail(x, want, 'parts out of order');
    if (n + r.plot.more.length !== d.landmarks.length) fail(x, want, 'a place was lost');
  }
}
// his own words are never cut: the video gets longer instead
const own = Array.from({length: 11}, (_, i) => `الجملة رقم ${i + 1} فيها كلام كفاية عن القطعة ومكانها ومميزاتها`).join('\n');
if (planDuration({plot, want: 30, script: own}).seconds <= 30) fail('own script squeezed into 30 s');
if (!OUTRO_LINE) fail('no closing line');
console.log(bad ? `duration: ${bad} wrong` : `duration: ok (${words.length} wordings, 8 plans${files.length ? `, ${files.length} real plots x 5 lengths` : ''})`);
process.exit(bad ? 1 : 0);
