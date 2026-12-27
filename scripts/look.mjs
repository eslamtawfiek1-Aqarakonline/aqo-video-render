// «خط الإنتاج» — the visual style of a PlotAuto video. Same facts, map and timing; different world, colours, fonts,
// cards, opening and lens, so two videos next to each other never look the same.
// A plot always keeps its own style (edits must not flip it); neighbours get different ones. The person can name one
// in any text he sends («تعديل 397: شكل الماكيت») or ask for «شكل تاني» (= the next one).
//   node scripts/look.mjs <plot> ["text"]   -> prints the style (for testing)
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// classic = the realistic video of the new picture engine. golden = the earlier realistic one (sunset glow), kept so that two
// realistic videos need not look the same (Islam, Dec 26). To gen_plot.py both are the look «classic». engineOf: only golden is drawn by the earlier engine.
export const MAIN = ['classic', 'model', 'blueprint', 'flat'];
export const LOOKS = [...MAIN, 'golden'];
export const LOOK_AR = {classic: 'الواقعي السينمائي', model: 'الماكيت', blueprint: 'المخطط الهندسي', flat: 'الكرتوني الملون', golden: 'الذهبي الكلاسيكي'};
export const engineOf = (look) => (look === 'golden' ? {look: 'classic', visual: ''} : {look, visual: 'cinema'});
export const FIXED_LIGHT = ['model', 'blueprint', 'flat']; // studio light / drawings: no sunset or night

// Words are compared the way people type them, not letter by letter: ى=ي, ة=ه, أإآ=ا, no harakat, no tatweel, no hidden marks.
// (Dec 24: «شكل واقعى» was ignored twice because only «واقعي» was known.)
const HIDDEN = /[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu;
const fold = (w) => w.normalize('NFKC').replace(HIDDEN, '').toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/[ىی]/g, 'ي').replace(/ة/g, 'ه').replace(/ک/g, 'ك');
const NAMES = {
  classic: ['واقعي', 'واقعيه', 'حقيقي', 'سينمائي', 'سينمائيه', 'سينما', 'عادي', 'اصلي', 'classic', 'realistic'],
  golden: ['ذهبي', 'ذهبيه', 'دهبي', 'دهبيه', 'قديم', 'كلاسيك', 'كلاسيكي', 'golden'],
  model: ['ماكيت', 'مجسم', 'model'],
  blueprint: ['مخطط', 'هندسي', 'هندسيه', 'رسم', 'blueprint'],
  flat: ['كرتون', 'كرتوني', 'كارتون', 'كارتوني', 'ملون', 'flat', 'cartoon'],
};
const NEXT = new Set(['تاني', 'تانيه', 'ثاني', 'ثانيه', 'جديد', 'مختلف', 'غيره']);
const TAIL = new Set(['هندسي', 'ملون', 'سينمائي', 'كلاسيكي']); // second word of a two-word name
// clear enough to be an order without the word «شكل», when nothing else is in the sentence («خليه واقعي»)
const ALONE = new Set(['واقعي', 'واقعيه', 'ماكيت', 'هندسي', 'كرتون', 'كرتوني', 'كارتون', 'كارتوني']);
const LEAD = /^(?:و|ب|وب|بال|وال|وبال|ال)?(?:شكل|شكله|ا?ستايل|طراز|لوك|look|style)$/;
const FILLER = /^و?(?:عايز|عاوز|عايزه|عاوزه|عايزين|انا|خلي|خليه|خليها|خلوه|اعمل|اعمله|اعملي|غير|غيره|حول|حوله|ال?فيديو|بتاع|بتاعه|كله|كلها|يكون|يبقي|تكون|تبقي|ان|انه|هو|ده|دا|لو|سمحت|من|فضلك|علي|في|الي|ل|ب|بس|برضه|يعني|المره|دي)$/;
const NOT = /^و?(?:مش|بلاش|مو|ليس|لا|بدل|بدون)$/;

const bare = (w) => (/^ال./.test(w) ? w.slice(2) : w);
const near = (a, b) => { // one letter wrong, missing or extra
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
const which = (w) => LOOKS.find((k) => NAMES[k].includes(bare(w)));
// a typing slip is forgiven only right after «شكل», and only for words long enough to be unmistakable
const slip = (w) => (bare(w).length < 4 ? undefined : LOOKS.find((k) => NAMES[k].some((n) => n.length >= 5 && near(bare(w), n))));

// every order in a text: {from, to, look} (look = a style or 'next'); from/to = the characters that say it
function orders(text) {
  const out = [], unknown = [];
  for (const c of String(text || '').matchAll(/[^\n،,.;؛!؟?]+/g)) {
    const t = [...c[0].matchAll(/[\p{L}\p{N}\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/gu)]
      .map((m) => ({w: fold(m[0]), from: c.index + m.index, to: c.index + m.index + m[0].length})).filter((x) => x.w);
    const push = (a, b, look) => { if (b + 1 < t.length && look !== 'next' && TAIL.has(bare(t[b + 1].w))) b++; out.push({from: t[a].from, to: t[b].to, look}); return b; };
    let led = false;
    for (let i = 0; i < t.length; i++) {
      if (!LEAD.test(t[i].w)) continue;
      led = true;
      let j = i + 1; while (j < t.length && j - i <= 4 && FILLER.test(t[j].w) && !NEXT.has(t[j].w)) j++;
      if (j >= t.length || NOT.test(t[j].w)) continue;
      const look = which(t[j].w) || (NEXT.has(bare(t[j].w)) ? 'next' : slip(t[j].w));
      const no = i > 0 && (NOT.test(t[i - 1].w) || (i > 1 && FILLER.test(t[i - 1].w) && NOT.test(t[i - 2].w)));
      if (look && !no) i = push(i, j, look);
      else if (!look && j === i + 1 && j === t.length - 1 && t.slice(0, i).every((x) => FILLER.test(x.w))) unknown.push(c[0].trim());
    }
    if (led) continue;
    const s = t.findIndex((x) => ALONE.has(bare(x.w)));
    if (s >= 0 && t.every((x, k) => k === s || (k === s + 1 && TAIL.has(bare(x.w))) || FILLER.test(x.w))) push(s, s, which(t[s].w));
  }
  return {out, unknown};
}
// every style named in a text, in order: a look id, or 'next' for «شكل تاني»
export const looksIn = (text) => orders(text).out.map((o) => o.look);
// «شكل …» with a word that is none of the styles: told to him, never swallowed
export const unknownLooks = (text) => orders(text).unknown;
// the words that chose the style are an order to the factory: never spoken, never a feature on the screen
export const stripLook = (text) => String(text || '').split('\n').flatMap((l) => {
  const at = l.indexOf('\t') + 1, head = l.slice(0, at), body = l.slice(at); // «ملف القطعة» lines: "file_id<tab>caption"
  const {out} = orders(body);
  if (!out.length) return [l];
  const r = out.reduceRight((s, o) => `${s.slice(0, o.from)} ${s.slice(o.to)}`, body).replace(/\s{2,}/g, ' ').trim();
  // a line that held nothing else goes away completely (an empty script line would shift the parts after it)
  return r.split(/[^\p{L}\p{N}\p{M}\u0640]+/u).every((w) => !w || FILLER.test(fold(w))) ? (head.trim() ? [head] : []) : [head + r];
}).join('\n');

// one realistic plot in four gets the golden one by itself
export const ownLook = (plot) => { const n = Number(String(plot).replace(/\D/g, '')) || 0, look = MAIN[(n * 7 + Math.floor(n / 10)) % MAIN.length]; return look === 'classic' && Math.floor(n / 3) % 4 === 3 ? 'golden' : look; };

// param = the job's explicit style; texts = everything he wrote, oldest first. The last word wins.
export function pickLook({plot, param = '', texts = []}) {
  let look = ownLook(plot), said = false;
  const p = String(param || '').trim();
  for (const w of [...texts.flatMap(looksIn), ...(LOOKS.includes(p) ? [p] : p ? looksIn(`شكل ${p}`) : [])]) {
    look = w === 'next' ? LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length] : w; said = true;
  }
  return {look, said};
}
export const lookNote = ({look, said}, plot) => `🎨 الشكل: ${LOOK_AR[look]}${said ? '' : ` (للتغيير: «تعديل ${plot}: شكل ${LOOK_AR[LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]]}»)`}`;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = pickLook({plot: process.argv[2], texts: [process.argv[3] || '']}); console.log(lookNote(r, process.argv[2]), '|', stripLook(process.argv[3] || ''));
}
