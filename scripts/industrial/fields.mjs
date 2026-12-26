// The industrial property form: what is asked for each kind of property, in one list. The same list makes the request form (form.mjs),
// reads the filled answers, and tells the film what may be shown. A field that is empty, or marked «not sure», never appears in a video.
// To add a kind of property: a line in TYPES. To add a question: a line in FIELDS.
export const TYPES = {
  land:      {ar: 'أرض صناعية',            words: ['ارض صناعيه', 'قطعه صناعيه', 'اراضي صناعيه', 'ارض مصنع']},
  factory:   {ar: 'مصنع',                  words: ['مصنع', 'مصانع', 'عنبر انتاج']},
  hangar:    {ar: 'هنجر',                  words: ['هنجر', 'هناجر', 'جمالون']},
  warehouse: {ar: 'مخزن',                  words: ['مخزن', 'مخازن', 'مستودع', 'مستودعات']},
  unit:      {ar: 'وحدة صناعية',           words: ['وحده صناعيه', 'وحدات صناعيه']},
  workshop:  {ar: 'ورشة',                  words: ['ورشه', 'ورش']},
  office:    {ar: 'وحدة إدارية / تجارية',  words: ['وحده اداريه', 'مكتب اداري', 'وحده تجاريه', 'مبني اداري', 'محل']},
  mixed:     {ar: 'منشأة متعددة الاستخدام', words: ['متعدد الاستخدام', 'متعدده الاستخدام', 'مجمع صناعي']},
};
const BUILT = ['factory', 'hangar', 'warehouse', 'unit', 'workshop', 'office', 'mixed'], ALL = ['land', ...BUILT], HALL = ['factory', 'hangar', 'warehouse', 'mixed'];
const n = (k, ar, unit, types, group, o = {}) => ({k, ar, unit, types, group, kind: 'number', ...o}), t = (k, ar, types, group, o = {}) => ({k, ar, types, group, kind: 'text', ...o});
const c = (k, ar, options, types, group, o = {}) => ({k, ar, options, types, group, kind: 'choice', ...o});
export const GROUPS = {place: 'المكان', land: 'الأرض', building: 'المبنى', inside: 'من الداخل', services: 'المرافق', move: 'الدخول والتحميل', legal: 'النشاط والأوراق', media: 'الصور والمخططات', film: 'الفيديو'};
export const FIELDS = [
  t('place', 'المنطقة الصناعية', ALL, 'place', {must: true, hint: 'مثال: المنطقة الصناعية السادسة، مدينة السادات'}),
  t('plot', 'رقم القطعة', ALL, 'place', {hint: 'لو موجود على خريطة المدينة'}),
  t('pin', 'لوكيشن على خرائط جوجل', ALL, 'place', {must: true, hint: 'لازم يكون جوه حدود العقار'}),
  t('front_side', 'الواجهة', ALL, 'place', {hint: 'بحري، قبلي، شرقي، غربي'}),
  n('land_area', 'مساحة الأرض', 'م²', ['land', 'factory', 'hangar', 'warehouse', 'mixed'], 'land', {show: 1}),
  n('land_front', 'عرض الأرض على الشارع', 'م', ['land', 'factory', 'mixed'], 'land', {d: 1}),
  n('land_depth', 'عمق الأرض', 'م', ['land', 'factory', 'mixed'], 'land', {d: 1}),
  n('street', 'عرض الشارع', 'م', ALL, 'land', {show: 5}),
  c('corner', 'ناصية', ['نعم', 'لا'], ['land', 'factory', 'mixed', 'unit', 'workshop'], 'land'),
  n('built_area', 'المساحة المبنية', 'م²', BUILT, 'building', {show: 2}),
  n('open_area', 'المساحة المكشوفة', 'م²', HALL, 'building', {show: 6}),
  n('width', 'عرض المبنى (الواجهة)', 'م', BUILT, 'building', {d: 1}), n('depth', 'عمق المبنى', 'م', BUILT, 'building', {d: 1}),
  n('eave', 'ارتفاع الجوانب', 'م', BUILT, 'building', {d: 1, show: 4}), n('ridge', 'أعلى ارتفاع للسقف', 'م', HALL, 'building', {d: 1, show: 3}),
  n('floors', 'عدد الأدوار', '', ['factory', 'office', 'mixed'], 'building', {show: 7}),
  c('structure', 'الهيكل', ['حديد (جمالون)', 'خرساني'], BUILT, 'building'), c('clad', 'الحوائط', ['صاج معزول', 'صاج', 'بلوك / طوب', 'خرسانة / محارة'], BUILT, 'building'),
  t('model', 'مخطط أو مقاسات الفتحات والأبواب', BUILT, 'building', {hint: 'ارفع المخطط، أو اكتب: باب صاج 4.5×5 في نص الواجهة…'}),
  c('floor', 'الأرضية', ['إيبوكسي', 'خرسانة هليكوبتر', 'بلاط', 'خرسانة عادية'], BUILT, 'inside', {show: 9}),
  c('skylight', 'إضاءة طبيعية من السقف', ['نعم', 'لا'], HALL, 'inside'), n('crane', 'حمولة الونش', 'طن', ['factory', 'hangar', 'warehouse', 'mixed'], 'inside', {show: 8}),
  c('columns', 'أعمدة في النص', ['من غير أعمدة', 'فيه أعمدة'], HALL, 'inside', {show: 10}), t('machines', 'معدات موجودة ضمن العرض', ['factory', 'workshop', 'mixed'], 'inside', {hint: 'بس اللي ليه صور'}),
  n('floor_load', 'تحمّل الأرضية', 'طن/م²', ['warehouse', 'hangar', 'factory'], 'inside', {d: 1, show: 12}),
  n('power', 'القدرة الكهربائية', 'كيلو وات', ALL, 'services', {show: 5}), c('water', 'مياه', ['متوصلة', 'لا'], ALL, 'services', {show: 13}), c('gas', 'غاز طبيعي', ['متوصل', 'لا'], ALL, 'services', {show: 11}),
  c('sewage', 'صرف', ['متوصل', 'لا'], ALL, 'services', {show: 14}), c('fire', 'منظومة إطفاء', ['موجودة ومعتمدة', 'موجودة', 'لا'], BUILT, 'services', {show: 10}),
  n('gates', 'عدد البوابات', '', HALL, 'move', {show: 12}), n('docks', 'أرصفة التحميل', '', ['factory', 'warehouse', 'mixed'], 'move', {show: 8}), c('truck', 'دخول تريلات', ['نعم', 'لا'], ['land', ...HALL], 'move', {show: 9}),
  n('door_w', 'عرض الباب الرئيسي', 'م', BUILT, 'move', {d: 1}), n('door_h', 'ارتفاع الباب الرئيسي', 'م', BUILT, 'move', {d: 1}),
  t('use', 'النشاط المسموح', ALL, 'legal', {show: 7}), t('license', 'الرخصة / السجل الصناعي', ALL, 'legal', {show: 6}),
  {k: 'photos_out', ar: 'صور من بره', types: BUILT, group: 'media', kind: 'photos'}, {k: 'photos_in', ar: 'صور من جوه', types: BUILT, group: 'media', kind: 'photos'}, {k: 'photos_detail', ar: 'صور تفاصيل (أبواب، أرضيات، سقف، معدات)', types: BUILT, group: 'media', kind: 'photos'},
  {k: 'photos_land', ar: 'صور الأرض والشارع', types: ['land'], group: 'media', kind: 'photos'}, {k: 'plan', ar: 'مخطط أو كروكي', types: ALL, group: 'media', kind: 'photos'},
  c('tier', 'مستوى الإخراج', ['Essential (حوالي 25 ثانية)', 'Premium (حوالي 40 ثانية)', 'Cinema (حوالي 55 ثانية)'], ALL, 'film'), c('concept', 'تصور معماري فوق الأرض', ['لا', 'نعم (هيتكتب إنه توضيحي)'], ['land'], 'film'),
  t('note', 'أهم ميزة عايز الفيديو يبدأ بيها', ALL, 'film'),
];
export const fieldsOf = (type) => FIELDS.filter((f) => f.types.includes(type));

export const fold = (s) => String(s ?? '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/\s+/g, ' ').trim().toLowerCase();
// «فيديو صناعي» in a message to the bot: is it asked for, and which kind of property
export function askedIndustrial(text) {
  const s = fold(text); if (!/(فيديو|ريلز?|نمط|شكل|خط)\s+(ال)?(صناعي|مصنع|مخزن|هنجر|ورشه)|industrial/.test(s) || /(مش|بلاش|من غير)\s+(فيديو\s+)?صناعي/.test(s)) return null;
  const hit = Object.entries(TYPES).flatMap(([k, v]) => v.words.map((w) => [k, s.indexOf(w), w.length])).filter((x) => x[1] >= 0).sort((a, b) => b[2] - a[2])[0];
  return {industrial: true, type: hit ? hit[0] : null}; // null = the bot asks which kind
}
const NO = /^(لا|no|مش موجود|لا يوجد|0|-)$/, UNSURE = /(مش متاكد|غير متاكد|مش عارف|تقدير|\?|؟)/, ABOUT = /(حوالي|تقريبا|تقريبي|~)/;
// the filled answers -> facts that may be shown. {v, approx, unit, ar}; unsure or impossible values are left out and listed in `left`
export function readFacts(type, answers) {
  const facts = {}, left = [];
  for (const f of fieldsOf(type)) {
    const raw = answers?.[f.k]; if (raw === undefined || raw === null || raw === '' || f.kind === 'photos') continue; const s = fold(raw);
    if (UNSURE.test(s)) { left.push(`${f.ar}: مش مؤكد، فمش هيظهر`); continue; }
    if (f.kind === 'number') {
      const m = s.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/); const v = m && Number(m[0]);
      if (!v || v < 0 || v > 5e6) { if (!NO.test(s)) left.push(`${f.ar}: «${raw}» مش رقم واضح`); continue; }
      facts[f.k] = {v, approx: ABOUT.test(s), unit: f.unit, ar: f.ar, d: f.d || 0, show: f.show || 0};
    } else { if (NO.test(s)) { facts[f.k] = {v: null, no: true, ar: f.ar}; continue; } facts[f.k] = {v: String(raw).trim(), ar: f.ar, show: f.show || 0}; }
  }
  // numbers that contradict each other are not shown at all: better missing than wrong
  const F = (k) => facts[k]?.v, off = (a, b, tol) => Math.abs(a - b) / b > tol, drop = (ks, why) => { for (const k of ks) delete facts[k]; left.push(why); };
  if (F('land_front') && F('land_depth') && F('land_area') && off(F('land_front') * F('land_depth'), F('land_area'), .12)) drop(['land_front', 'land_depth'], 'أبعاد الأرض مش راكبة على المساحة، فالأبعاد مش هتظهر');
  if (F('width') && F('depth') && F('built_area') && !F('floors') && F('width') * F('depth') < F('built_area') * .5) left.push('المساحة المبنية أكبر من عرض × عمق المبنى: راجعها');
  if (F('built_area') && F('land_area') && !(F('floors') > 1) && F('built_area') > F('land_area') * 1.02) drop(['built_area'], 'المساحة المبنية أكبر من الأرض، فمش هتظهر');
  if (F('ridge') && F('eave') && F('ridge') < F('eave')) drop(['ridge'], 'أعلى ارتفاع أقل من ارتفاع الجوانب، فمش هيظهر');
  return {facts, left};
}
