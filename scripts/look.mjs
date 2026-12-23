// «خط الإنتاج» — the visual style of a PlotAuto video. Same facts, map and timing; different world, colours, fonts,
// cards, opening and lens, so two videos next to each other never look the same.
// A plot always keeps its own style (edits must not flip it); neighbours get different ones. The person can name one
// in any text he sends («تعديل 397: شكل الماكيت») or ask for «شكل تاني» (= the next one).
//   node scripts/look.mjs <plot> ["text"]   -> prints the style (for testing)
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const LOOKS = ['classic', 'model', 'blueprint', 'flat'];
export const LOOK_AR = {classic: 'الواقعي السينمائي', model: 'الماكيت', blueprint: 'المخطط الهندسي', flat: 'الكرتوني الملون'};
export const FIXED_LIGHT = ['model', 'blueprint', 'flat']; // studio light / drawings: no sunset or night

const NAMES = {
  classic: 'واقعي|سينمائي|عادي|قديم|[اأ]صلي|كلاسيك|classic',
  model: 'ماكيت|مجسم|model',
  blueprint: 'مخطط(?:\\s+(?:ال)?هندسي)?|هندسي|رسم(?:\\s+(?:ال)?هندسي)?|blueprint',
  flat: 'كرتون[يى]?|كارتون[يى]?|ملون|flat',
};
const LEAD = '(?:^|(?<=[\\s:،,.;؛\\n]))(?:و|ب|بال|وال|ال)?(?:شكل|[اإ]?ستايل|طراز|لوك|look|style)(?:\\s+(?:الفيديو|فيديو|بتاع))?\\s*:?\\s*';
const END = '(?=$|[\\s،,.;؛:!؟\\n])';
const RE_ALL = new RegExp(`${LEAD}(?:ال)?(?:(${Object.values(NAMES).join('|')})|(تاني[ةه]?|ثاني|جديد|مختلف|غيره))(?:\\s+(?:ال)?(?:هندسي|ملون|سينمائي))?${END}`, 'giu');

const which = (w) => LOOKS.find((k) => new RegExp(`^(?:${NAMES[k]})$`, 'iu').test(w));
// every style named in a text, in order: a look id, or 'next' for «شكل تاني»
export function looksIn(text) {
  return [...String(text || '').matchAll(RE_ALL)].map((m) => (m[2] ? 'next' : which(m[1]))).filter(Boolean);
}
// the words that chose the style are an order to the factory: never spoken, never a feature on the screen
const FILLER = /^(?:عايز|عاوز|عايزه|عاوزه|خلي|خليه|اعمل|اعمله|غير|الفيديو|فيديو|يكون|يبقى|لو|سمحت|من|فضلك|على|في|ب)$/;
export const stripLook = (text) => String(text || '').split('\n').flatMap((l) => {
  if (!looksIn(l).length) return [l];
  const at = l.indexOf('\t') + 1, head = l.slice(0, at); // «ملف القطعة» lines: "file_id<tab>caption"
  const r = l.slice(at).replace(RE_ALL, ' ').replace(/\s{2,}/g, ' ').trim();
  // a line that held nothing else goes away completely (an empty script line would shift the parts after it)
  return r.split(/[\s،,.;؛:!؟]+/).every((w) => !w || FILLER.test(w)) ? (head.trim() ? [head] : []) : [head + r];
}).join('\n');

export const ownLook = (plot) => { const n = Number(String(plot).replace(/\D/g, '')) || 0; return LOOKS[(n * 7 + Math.floor(n / 10)) % LOOKS.length]; };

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
