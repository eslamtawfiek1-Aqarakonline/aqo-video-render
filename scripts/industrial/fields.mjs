// The industrial property form: what is asked for each kind of property, in one list. The same list makes the request form (form.mjs),
// reads the filled answers, and tells the film what may be shown. A field that is empty, or marked «not sure», never appears in a video.
// Every answer can also be hidden: it still helps to build the picture (a height, a place on the map) but is neither written nor spoken.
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
export const GROUPS = {place: 'المكان', land: 'الأرض', building: 'المبنى', inside: 'من الداخل', services: 'المرافق', move: 'الدخول والتحميل', legal: 'الأوراق والعرض', media: 'الصور والمخططات', film: 'الفيديو', voice: 'الصوت'};
export const FIELDS = [
  // what is made or kept there: written on the first and the last scene and on the closing screen, and said at the start. `list` = suggestions, any other words are fine too
  t('use', 'نوع النشاط الصناعي', ALL, 'place', {must: true, show: 7, was: 'النشاط المسموح', hint: 'بيظهر في الفيديو. اختار من القايمة أو اكتب غيره. للأرض: النشاط المسموح بيه', list: ['صناعات غذائية', 'غزل ونسيج', 'ملابس جاهزة', 'بلاستيك وتعبئة', 'صناعات معدنية', 'صناعات هندسية', 'كيماويات', 'أدوية ومستلزمات طبية', 'أخشاب وأثاث', 'مواد بناء', 'رخام وجرانيت', 'ورق وطباعة', 'أجهزة كهربائية', 'صناعات زجاجية', 'أعلاف', 'تبريد وتجميد', 'تخزين وتوزيع', 'صيانة سيارات']}),
  t('place', 'اسم المنطقة الصناعية', ALL, 'place', {must: true, hint: 'مثال: المنطقة الصناعية السادسة، مدينة السادات'}),
  t('plot', 'رقم الوحدة / القطعة', ALL, 'place', {hint: 'زي ما هو في العقد. لو مرسوم على خريطة المدينة هنجيب حدوده بيه'}),
  t('block', 'البلوك / المرحلة', ALL, 'place'),
  t('pin', 'لوكيشن العقار', ALL, 'place', {must: true, plan: true, hint: 'لينك خرائط جوجل من جوه حدود العقار نفسه'}),
  t('front_side', 'الواجهة', ALL, 'place', {plan: true, hint: 'بحري، قبلي، شرقي، غربي'}),
  t('main_road', 'اسم الطريق الرئيسي', ALL, 'place', {hint: 'هيتكتب على مسار الطريق'}),
  t('route_from', 'لوكيشن بداية المسار', ALL, 'place', {plan: true, hint: 'اختياري: بوابة المنطقة أو أول الطريق. من غيره بنبدأ من أقرب طريق رئيسي'}),
  t('near', 'قريبة من', ALL, 'place', {show: 16, hint: 'حاجة معروفة ومتأكد منها'}),
  n('land_area', 'مساحة الأرض', 'م²', ['land', 'factory', 'hangar', 'warehouse', 'mixed'], 'land', {show: 1}),
  n('land_front', 'عرض الأرض على الشارع', 'م', ['land', 'factory', 'mixed'], 'land', {d: 1}),
  n('land_depth', 'عمق الأرض', 'م', ['land', 'factory', 'mixed'], 'land', {d: 1}),
  n('street', 'عرض الشارع', 'م', ALL, 'land', {show: 5}),
  c('corner', 'ناصية', ['نعم', 'لا'], ['land', 'factory', 'mixed', 'unit', 'workshop'], 'land', {show: 4}),
  c('fenced', 'سور', ['موجود', 'لا'], ['land', ...HALL], 'land', {show: 15}),
  n('built_area', 'المساحة المبنية', 'م²', BUILT, 'building', {show: 2}),
  n('open_area', 'المساحة المكشوفة', 'م²', HALL, 'building', {show: 6}),
  n('width', 'عرض المبنى (الواجهة)', 'م', BUILT, 'building', {d: 1}), n('depth', 'عمق المبنى', 'م', BUILT, 'building', {d: 1}),
  n('eave', 'ارتفاع الجوانب', 'م', BUILT, 'building', {d: 1, show: 4}), n('ridge', 'أعلى ارتفاع للسقف', 'م', HALL, 'building', {d: 1, show: 3}),
  n('floors', 'عدد الأدوار', '', ['factory', 'office', 'mixed'], 'building', {show: 7}), n('admin_area', 'مساحة المكاتب الإدارية', 'م²', [...HALL, 'unit', 'workshop'], 'building', {show: 9}), n('mezz', 'ميزانين', 'م²', BUILT, 'building', {show: 13}),
  c('state', 'حالة المبنى', ['جديد', 'مستعمل بحالة ممتازة', 'مستعمل', 'تحت الإنشاء'], BUILT, 'building', {show: 6}), n('year', 'سنة البناء', '', BUILT, 'building', {show: 17, plain: true}),
  c('structure', 'الهيكل', ['حديد (جمالون)', 'خرساني'], BUILT, 'building', {show: 12}), c('clad', 'الحوائط', ['صاج معزول', 'صاج', 'بلوك / طوب', 'خرسانة / محارة'], BUILT, 'building', {show: 14}),
  t('model', 'مخطط أو مقاسات الفتحات والأبواب', BUILT, 'building', {plan: true, hint: 'ارفع المخطط، أو اكتب: باب صاج 4.5×5 في نص الواجهة…'}),
  c('floor', 'الأرضية', ['إيبوكسي', 'خرسانة هليكوبتر', 'بلاط', 'خرسانة عادية'], BUILT, 'inside', {show: 9}),
  c('skylight', 'إضاءة طبيعية من السقف', ['نعم', 'لا'], HALL, 'inside', {show: 12}), c('vent', 'التهوية', ['طبيعية', 'شفاطات', 'تكييف'], BUILT, 'inside', {show: 13}), n('crane', 'حمولة الونش', 'طن', ['factory', 'hangar', 'warehouse', 'mixed'], 'inside', {show: 8}),
  c('columns', 'أعمدة في النص', ['من غير أعمدة', 'فيه أعمدة'], HALL, 'inside', {show: 10}), t('machines', 'معدات موجودة ضمن العرض', ['factory', 'workshop', 'mixed'], 'inside', {show: 11, hint: 'باختصار، وبس اللي ليه صور'}),
  n('floor_load', 'تحمّل الأرضية', 'طن/م²', ['warehouse', 'hangar', 'factory'], 'inside', {d: 1, show: 12}),
  n('power', 'القدرة الكهربائية', 'كيلو وات', ALL, 'services', {show: 5}), c('transformer', 'محول كهرباء خاص', ['موجود', 'لا'], ALL, 'services', {show: 9}), c('water', 'مياه', ['متوصلة', 'لا'], ALL, 'services', {show: 13}), c('gas', 'غاز طبيعي', ['متوصل', 'لا'], ALL, 'services', {show: 11}),
  c('sewage', 'صرف', ['متوصل', 'لا'], ALL, 'services', {show: 14}), c('fire', 'منظومة إطفاء', ['موجودة ومعتمدة', 'موجودة', 'لا'], BUILT, 'services', {show: 10}),
  n('tank', 'خزان مياه', 'م³', ALL, 'services', {show: 14}), c('staff', 'حمامات وغرف عمال', ['موجودة', 'لا'], BUILT, 'services', {show: 15}), c('cameras', 'كاميرات وأمن', ['موجودة', 'لا'], BUILT, 'services', {show: 15}),
  n('gates', 'عدد البوابات', '', HALL, 'move', {show: 12}), n('docks', 'أرصفة التحميل', '', ['factory', 'warehouse', 'mixed'], 'move', {show: 8}), c('truck', 'دخول تريلات', ['نعم', 'لا'], ['land', ...HALL], 'move', {show: 9}), c('yard', 'ساحة مناورة وتحميل', ['موجودة', 'لا'], HALL, 'move', {show: 11}), c('ramp', 'رامب تحميل', ['موجود', 'لا'], [...HALL, 'unit', 'workshop'], 'move', {show: 13}), n('parking', 'أماكن انتظار', 'سيارة', BUILT, 'move', {show: 15}),
 
  n('door_w', 'عرض الباب الرئيسي', 'م', BUILT, 'move', {d: 1}), n('door_h', 'ارتفاع الباب الرئيسي', 'م', BUILT, 'move', {d: 1}),
  t('license', 'الرخصة / السجل الصناعي', ALL, 'legal', {show: 6}), t('papers', 'الملكية والأوراق', ALL, 'legal', {show: 8, hint: 'مثال: عقد مسجل، تخصيص من الجهاز'}),
  c('deal', 'نوع العرض', ['للبيع', 'للإيجار', 'للبيع أو الإيجار'], ALL, 'legal', {show: 2}), c('ready', 'التسليم', ['فوري', 'بعد الاتفاق'], ALL, 'legal', {show: 8}),
  t('price', 'السعر', ALL, 'legal', {show: 3, off: true, hint: 'مخفي لحد ما تختار تظهره'}), t('pay', 'نظام الدفع', ALL, 'legal', {show: 4, off: true}),
  {k: 'photos_out', ar: 'صور من بره', types: BUILT, group: 'media', kind: 'photos'}, {k: 'photos_in', ar: 'صور من جوه', types: BUILT, group: 'media', kind: 'photos'}, {k: 'photos_detail', ar: 'صور تفاصيل (أبواب، أرضيات، سقف، معدات)', types: BUILT, group: 'media', kind: 'photos'},
  {k: 'photos_land', ar: 'صور الأرض والشارع', types: ['land'], group: 'media', kind: 'photos'}, {k: 'plan', ar: 'مخطط أو كروكي', types: ALL, group: 'media', kind: 'photos'},
  c('tier', 'مستوى الإخراج', ['Essential (حوالي 25 ثانية)', 'Premium (حوالي 40 ثانية)', 'Cinema (حوالي 55 ثانية)'], ALL, 'film', {plan: true}), c('concept', 'تصور معماري فوق الأرض', ['لا', 'نعم (هيتكتب إنه توضيحي)'], ['land'], 'film', {plan: true}),
  t('name', 'عنوان الفيديو', ALL, 'film', {hint: 'مثال: مصنع قائم بالكامل. لو فاضي هنكتب نوع الوحدة'}), t('note', 'أهم ميزة عايز الفيديو يبدأ بيها', ALL, 'film', {hint: 'جملة قصيرة، هتتقال في الأول وتتكتب في الآخر'}),
  t('phones', 'أرقام التواصل', ALL, 'film', {plan: true, hint: 'لو فاضي: 01095092519 و 01042447989'}),
  c('voice_mode', 'التعليق الصوتي', ['تلقائي من جوجل', 'النص اللي هكتبه', 'تسجيل صوتي عندي', 'موسيقى بس'], ALL, 'voice', {plan: true}), c('voice_gender', 'صوت المعلق', ['ست', 'راجل'], ALL, 'voice', {plan: true}),
  {k: 'script', ar: 'نص التعليق', types: ALL, group: 'voice', kind: 'long', plan: true, hint: 'سطر لكل مشهد بالترتيب اللي في القايمة. سطر فيه «-» يعدّي المشهد. أو اكتب فقرة واحدة وهنوزعها'},
  {k: 'voice_file', ar: 'ملف صوت خارجي', types: ALL, group: 'voice', kind: 'audio', plan: true, hint: 'فويس أو mp3. بنقص السكوت من أوله وآخره، وننضف الصوت، ونظبط تغيير المشاهد على وقفات الكلام'},
  n('voice_from', 'الصوت يبدأ من الثانية', 'ث', ALL, 'voice', {plan: true, d: 1}), {k: 'music_file', ar: 'موسيقى بديلة', types: ALL, group: 'voice', kind: 'audio', plan: true, hint: 'لازم يكون ليك حق استخدامها'},
];
// plan = tells the factory how to work; it is never written in the film. off = hidden until the person asks to show it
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
export function readFacts(type, answers, hide = [], show = []) {
  const facts = {}, left = [];
  for (const f of fieldsOf(type)) {
    const raw = answers?.[f.k]; if (raw === undefined || raw === null || raw === '' || ['photos', 'audio', 'long'].includes(f.kind) || f.plan) continue; const s = fold(raw);
    if (UNSURE.test(s)) { left.push(`${f.ar}: مش مؤكد، فمش هيظهر`); continue; }
    if (f.kind === 'number') {
      const m = s.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/); const v = m && Number(m[0]);
      if (!v || v < 0 || v > 5e6) { if (!NO.test(s)) left.push(`${f.ar}: «${raw}» مش رقم واضح`); continue; }
      facts[f.k] = {v, approx: ABOUT.test(s), unit: f.unit, ar: f.ar, d: f.d || 0, show: f.show || 0, plain: f.plain};
    } else { if (NO.test(s)) { facts[f.k] = {v: null, no: true, ar: f.ar}; continue; } facts[f.k] = {v: String(raw).trim(), ar: f.ar, show: f.show || 0}; }
  }
  for (const [k, f] of Object.entries(facts)) if (hide.includes(k) || (FIELDS.find((x) => x.k === k).off && !show.includes(k))) f.hidden = true;
  // numbers that contradict each other are not shown at all: better missing than wrong
  const F = (k) => facts[k]?.v, off = (a, b, tol) => Math.abs(a - b) / b > tol, drop = (ks, why) => { for (const k of ks) delete facts[k]; left.push(why); };
  if (F('land_front') && F('land_depth') && F('land_area') && off(F('land_front') * F('land_depth'), F('land_area'), .12)) drop(['land_front', 'land_depth'], 'أبعاد الأرض مش راكبة على المساحة، فالأبعاد مش هتظهر');
  if (F('width') && F('depth') && F('built_area') && !F('floors') && F('width') * F('depth') < F('built_area') * .5) left.push('المساحة المبنية أكبر من عرض × عمق المبنى: راجعها');
  if (F('built_area') && F('land_area') && !(F('floors') > 1) && F('built_area') > F('land_area') * 1.02) drop(['built_area'], 'المساحة المبنية أكبر من الأرض، فمش هتظهر');
  if (F('ridge') && F('eave') && F('ridge') < F('eave')) drop(['ridge'], 'أعلى ارتفاع أقل من ارتفاع الجوانب، فمش هيظهر');
  return {facts, left};
}

// ---------- a filled form as text, to be sent in one message ----------
// «الاسم: القيمة» on every line, «(مخفي)» after a value that must not appear. The same text comes back as a property file.
const LINE = (f, v, hidden) => `${f.ar}: ${String(v).trim().replace(/\n+/g, ' / ')}${hidden ? ' (مخفي)' : ''}`;
export function requestText(type, answers, hide = [], show = []) {
  const F = fieldsOf(type).filter((f) => f.kind !== 'photos' && f.kind !== 'audio' && String(answers?.[f.k] ?? '').trim());
  return [`فيديو صناعي: ${TYPES[type].ar}`, ...F.map((f) => LINE(f, answers[f.k], !f.plan && (hide.includes(f.k) || (f.off && !show.includes(f.k)))))].join('\n');
}
const SCRIPT_MODES = [[/تلقاي|تلقائي|جوجل|auto/, 'auto'], [/نص/, 'script'], [/تسجيل|فويس|صوتي عندي/, 'file'], [/موسيق|بدون|من غير/, 'music']];
export function readRequest(text) {
  const rows = String(text || '').replace(/\r/g, '').split('\n').map((x) => x.trim()).filter(Boolean), head = fold(rows[0]?.split(':').slice(1).join(':') || rows[0]);
  const type = Object.entries(TYPES).find(([, t]) => fold(t.ar) === head)?.[0] || askedIndustrial(rows[0] || '')?.type || Object.entries(TYPES).flatMap(([k, t]) => t.words.map((w) => [k, head.indexOf(w), w.length])).filter((x) => x[1] >= 0).sort((a, b) => b[2] - a[2])[0]?.[0] || 'factory';
  let demo; const facts = {}, hide = [], show = [], unknown = [], names = fieldsOf(type).flatMap((f) => { const n = fold(f.ar), h = n.split(' / '); return h.length < 2 ? [[n, f], ...(f.was ? [[fold(f.was), f]] : [])] : [[n, f], [h[0], f], [h[1], f], [`${h[0].split(' ')[0]} ${h[1]}`, f]]; }).sort((a, b) => b[0].length - a[0].length);
  // a later line about the same box replaces the earlier one, so an edit is simply added under the request. «السعر», «رقم الوحدة» are enough as names; a short name that fits two boxes is not guessed
  const bare = (s) => s.replace(/(^|\s)ال/g, '$1'), named = (x) => { const s = fold(x).replace(/^خانه\s+/, ''), b = bare(s); const only = (a) => (new Set(a.map((q) => q[1].k)).size === 1 ? a[0] : null); return (names.find(([n]) => n === s || bare(n) === b) || (b.length > 2 && (only(names.filter(([n]) => bare(n).startsWith(b))) || only(names.filter(([n]) => bare(n).includes(b))))) || [])[1]; };
  for (const row of rows.slice(1)) {
    if (/^المرفقات:/.test(row)) continue; if (/^مثال تجريبي/.test(row)) { demo = true; continue; }
    const drop = (a, k) => { const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); }, put = (f, hidden) => { drop(hide, f.k); drop(show, f.k); if (hidden) hide.push(f.k); else if (f.off) show.push(f.k); };
    const e = fold(row).match(/^(اخفاء|اخفي|خبي|شيل|اظهار|اظهر|ظهر)\s+(.+)$/); if (e) { const f = named(e[2]); if (f) put(f, !/ظه/.test(e[1])); else unknown.push(row); continue; }
    const m = row.match(/^([^:：]+)[:：]\s*(.+)$/), f = m && named(m[1]); if (!f) { unknown.push(row); continue; }
    const hidden = /\(\s*مخفي\s*\)\s*$/.test(m[2]), v = m[2].replace(/\s*\(\s*مخفي\s*\)\s*$/, '').trim(); facts[f.k] = f.k === 'script' ? v.replace(/ \/ /g, '\n') : v; put(f, hidden);
  }
  return {...(demo ? {demo} : {}), ...propertyOf(type, facts, hide, show), unknown};
}
// form answers -> property file (samples/*.json): the one place that knows which answer steers what
export function propertyOf(type, facts, hide = [], show = []) {
  const a = {...facts}, digits = (s) => fold(s).match(/\d+/)?.[0], phones = (fold(a.phones || '').match(/01\d{9}/g) || []).slice(0, 2), vm = fold(a.voice_mode || '');
  return {type, name: a.name || undefined, place: a.place || '', number: a.plot || undefined, tier: /^\s*(essential|premium|cinema)/i.exec(a.tier || '')?.[1]?.toLowerCase(), phones: phones.length ? phones : undefined, hide, show, facts: a,
    location: {...(a.pin ? {pin: a.pin} : digits(a.plot || '') ? {plot: digits(a.plot)} : {}), ...(a.front_side ? {front: a.front_side} : {}), ...(a.route_from ? {route_from: a.route_from} : {})},
    voice: {mode: SCRIPT_MODES.find(([re]) => re.test(vm))?.[1] || 'auto', gender: /راجل|رجل|ذكر/.test(fold(a.voice_gender || '')) ? 'male' : 'female', script: a.script || '', from: Number(fold(a.voice_from || '').match(/\d+(\.\d+)?/)?.[0] || 0)}};
}
