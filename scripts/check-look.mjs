// The style words, the way people really type them.  node scripts/check-look.mjs
import {looksIn, stripLook, unknownLooks, LOOKS, LOOK_AR} from './look.mjs';
const C = 'classic', M = 'model', B = 'blueprint', F = 'flat', N = 'next';
const cases = [
  ['شكل واقعى', C, ''], ['شكل واقعي', C, ''], ['الشكل يكون واقعى', C, ''], ['قلت ان يكون الشكل واقعي', C], ['شكل الفيديو واقعي', C, ''],
  ['`شكل واقعى`', C, ''], ['«شكل واقعي»', C, ''], ['شكـل وَاقعي', C, ''], ['\u200fشكل \u200fواقعى\u200f', C, ''], ['شكل: الواقعى السينمائى', C, ''],
  ['شكل واقعيي', C, ''], ['شكل وقعي', C, ''], ['خليه واقعى', C, ''], ['واقعى', C, ''], ['عايز الشكل العادى', C], ['شكل الأصلى', C], ['بشكل سينمائى', C],
  ['شكل الماكيت', M, ''], ['ستايل ماكيت', M], ['شكل هندسى', B, ''], ['شكل المخطط الهندسى', B, ''], ['شكل مخطط', B], ['شكل رسم هندسي', B, ''],
  ['شكل كرتونى', F, ''], ['شكل الكرتوني الملون', F, ''], ['شكل كارتون', F], ['شكل تانى', N, ''], ['شكل تاني', N, ''], ['شكل مختلف', N],
  ['المساحة 209م، شكل واقعى', C, 'المساحة 209م،'], ['شكل كرتوني، لا خليه واقعي', F], ['مش عايز شكل كرتوني، شكل واقعي', C], ['بلاش الشكل الهندسى', null], ['شكل مش هندسي', null],
  // sentences about the plot, not the style
  ['شكل القطعة هندسي منتظم', null], ['قطعة في مخطط جديد', null], ['ناصية غير ملتصقة بجنينة حواليها', null], ['سينمائي وهادي', null],
  ['لو عندك عقار وعايزه يظهر بالشكل ده ويتباع أسرع', null], ['الموقع واقعي جدا', null],
];
let bad = 0;
for (const [t, want, left] of cases) {
  const got = looksIn(t)[0] ?? null, rest = stripLook(t);
  if (got !== want || (left !== undefined && rest !== left) || (want === null && rest !== t)) { bad++; console.log('✗', t, '→', got, `[${rest}]`, 'expected', want, left ?? ''); }
}
// every name the factory itself shows him must work when he types it back, with either ي or ى
for (const k of LOOKS) for (const t of [LOOK_AR[k], LOOK_AR[k].replace(/ي/g, 'ى')]) if (looksIn(`شكل ${t}`)[0] !== k) { bad++; console.log('✗ name', t); }
if (unknownLooks('شكل فضائي')[0] !== 'شكل فضائي' || unknownLooks('شكل واقعى').length) { bad++; console.log('✗ unknown'); }
console.log(bad ? `${bad} failed` : `styles: ok (${cases.length} wordings)`); process.exit(bad ? 1 : 0);
