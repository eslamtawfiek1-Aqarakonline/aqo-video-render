// Industrial Scene Director: what the property file holds -> how much may be claimed (level 1-4) -> which scenes, in which order, how long.
// A pure function: make.mjs calls it for a film, form.mjs shows it live beside the form.
// Rules, not a template: a scene is in the film only when its data exists; the order follows the kind of property and what is strongest.
import {TYPES, FIELDS, readFacts, fold} from './fields.mjs';
export const TIERS = {essential: {sec: 25, max: 5, cap: 32}, premium: {sec: 43, max: 9, cap: 50}, cinema: {sec: 54, max: 11, cap: 62}};
const FPS = 30, OUTRO = 150;
// what matters first, for each kind of property. w = weight: the lightest scenes leave when the film is short
const PLAN = {
  land:      [['site', 10], ['boundary', 10], ['street', 8], ['access', 8], ['photo:land', 7], ['around', 6], ['specs', 6], ['hero', 9]],
  factory:   [['site', 9], ['structure', 7], ['facade', 9], ['photo:exterior', 9], ['photo:interior', 10], ['interior', 8], ['dimensions', 9], ['details', 7], ['access', 6], ['specs', 8], ['boundary', 4], ['hero', 9]],
  hangar:    [['site', 8], ['facade', 10], ['dimensions', 10], ['structure', 7], ['interior', 10], ['photo:interior', 8], ['photo:exterior', 7], ['details', 6], ['specs', 7], ['access', 5], ['hero', 9]],
  warehouse: [['site', 8], ['facade', 9], ['photo:exterior', 7], ['dimensions', 10], ['interior', 10], ['photo:interior', 9], ['details', 6], ['access', 7], ['specs', 7], ['boundary', 3], ['hero', 9]],
  unit:      [['site', 7], ['facade', 10], ['photo:exterior', 9], ['interior', 8], ['photo:interior', 9], ['dimensions', 9], ['details', 6], ['specs', 6], ['hero', 9]],
  office:    [['site', 8], ['photo:exterior', 9], ['facade', 9], ['photo:interior', 10], ['dimensions', 7], ['details', 6], ['specs', 7], ['access', 5], ['hero', 9]],
};
PLAN.workshop = PLAN.unit; PLAN.mixed = PLAN.factory;
const LEN = {site: 150, street: 150, around: 125, boundary: 150, structure: 110, facade: 135, dimensions: 150, interior: 190, photo: 105, details: 120, access: 135, specs: 135, hero: 120};
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619)) >>> 0, 2166136261);
const M = (f, k, label) => f && f.v ? {k, label: label || f.ar, v: f.v, unit: f.unit, approx: f.approx || undefined, d: f.d || undefined} : null;

export function direct(P, SITE, photos = []) {
  const type = TYPES[P.type] ? P.type : 'factory', {facts: F, left} = readFacts(type, P.facts); const val = (k) => F[k]?.v || 0, notes = [...left];
  const map = SITE.meta.industrial, kinds = (k) => photos.filter((p) => p.kind === k && p.ok !== false);
  // ---------- the building: shown as architecture only from a drawing; from sizes alone it is a plain volume; otherwise it is absent ----------
  let volumes = [], detail = null;
  if (type !== 'land' && P.building?.volumes?.length && P.building.source) { volumes = P.building.volumes; detail = 'documented'; }
  else if (type !== 'land' && val('width') && val('depth') && val('eave')) { volumes = [{x: 0, z: 0, w: val('width'), d: val('depth'), eave: val('eave'), ridge: val('ridge') || undefined}]; detail = 'mass'; notes.push('مفيش مخطط للمبنى: هيظهر ككتلة توضيحية من غير تفاصيل واجهة'); }
  else if (type === 'land' && /^نعم/.test(fold(P.facts?.concept || '')) ) { const w = Math.min(map.front * .62, 70), d = Math.min(map.depth * .58, 90); volumes = [{x: 0, z: -map.depth * .04, w: +w.toFixed(1), d: +d.toFixed(1), eave: 8, ridge: 10.2}]; detail = 'concept'; }
  const fits = volumes.every((v) => Math.abs(v.x) + v.w / 2 <= map.front / 2 + .6 && Math.abs(v.z) + v.d / 2 <= map.depth / 2 + .6);
  if (!fits) { notes.push('مقاسات المبنى أكبر من حدود الأرض على الخريطة: راجع الأبعاد أو اللوكيشن'); if (detail !== 'documented') { volumes = []; detail = null; } }
  const main = Math.max(0, volumes.findIndex((v) => (v.openings || []).some((o) => o.main))), V = volumes[main], doc = detail === 'documented', steel = doc && (V.structure || (['concrete', 'workshop', 'office'].includes(V.preset) ? 'concrete' : 'steel')) === 'steel' && !/خرسان/.test(fold(F.structure?.v || ''));
  const indoors = doc && !!P.building.interior && (V.openings || []).some((o) => o.main && o.side === 'front');
  const photoOut = kinds('exterior'), photoIn = kinds('interior'), photoDet = kinds('detail'), photoLand = kinds('land'), nPhotos = photoOut.length + photoIn.length;
  // 1 map only, 2 + building from a drawing or sizes, 3 real photos, 4 drawing + photos outside and inside + heights
  const level = doc && photoOut.length && photoIn.length && val('eave') ? 4 : nPhotos ? 3 : detail && detail !== 'concept' ? 2 : 1;
  // ---------- facts ----------
  const area = val('land_area') ? M(F.land_area, 'land_area') : {k: 'land_area', label: 'مساحة الأرض', v: map.area_map, unit: 'م²', approx: false};
  if (val('land_area') && Math.abs(val('land_area') - map.area_map) / map.area_map > .15) notes.push(`المساحة المكتوبة ${val('land_area')} م² والمرسومة على الخريطة ${map.area_map} م²: راجع اللوكيشن`);
  const front = M(F.land_front, 'land_front') || {k: 'land_front', label: 'الواجهة', v: map.front, unit: 'م', d: 1}, depth = M(F.land_depth, 'land_depth') || (map.rect > .93 && map.rect < 1.03 ? {k: 'land_depth', label: 'العمق', v: map.depth, unit: 'م', d: 1} : null);
  const street = M(F.street, 'street') || (map.street && map.street >= 5 && map.street <= 45 ? {k: 'street', label: 'عرض الشارع', v: Math.round(map.street), unit: 'م', approx: true} : null);
  const wide = [M(F.built_area, 'built_area'), M(F.open_area, 'open_area'), M(F.ridge, 'ridge'), M(F.eave, 'eave')].filter(Boolean);
  const SHOWN = new Set(['land_area', 'built_area', 'open_area', 'ridge', 'eave', 'street']);
  const YES = {water: 'مياه', gas: 'غاز طبيعي', sewage: 'صرف', truck: 'دخول تريلات', skylight: 'إضاءة طبيعية'};
  const specs = FIELDS.filter((f) => F[f.k]?.v && F[f.k].show && !SHOWN.has(f.k) && !(f.k === 'columns' && /فيه/.test(F[f.k].v))).sort((a, b) => F[a.k].show - F[b.k].show)
    .map((f) => typeof F[f.k].v === 'number' ? M(F[f.k], f.k) : {k: f.k, label: YES[f.k] || f.ar, v: YES[f.k] ? 'متاح' : F[f.k].v});
  const onMain = !!map.way?.on, way = map.way && !onMain && map.way.m > 60 ? map.way : null, name = P.name || TYPES[type].ar;
  // a side is called open, and the front gets its direction, only when the map has a real street there
  const open = (map.open_sides || []).filter((o) => o === +o || o.street >= 5), facing = open.length ? `واجهة ${map.side}` : '';
  // ---------- which scenes the data allows ----------
  const can = {
    site: true, street: type === 'land' && !!map.street && open.length > 0, around: map.big_near >= 8, boundary: true, structure: steel, facade: detail === 'documented' || detail === 'mass', dimensions: !!V && detail !== 'concept' && !!val('width') && !!val('eave'),
    interior: indoors, 'photo:exterior': photoOut.length > 0, 'photo:interior': photoIn.length > 0, 'photo:land': photoLand.length > 0, details: photoDet.length > 1, access: !!way || onMain || (doc && !!P.building.gates?.length && !!street), specs: specs.length > 1, hero: true};
  const T = TIERS[P.tier] || TIERS.premium, seed = hash(`${name}|${map.area_map}|${P.id || ''}`);
  let list = PLAN[type].filter(([k]) => can[k]).map(([k, w], i) => ({k, w, i}));
  if (level >= 3) for (const s of list) if (s.k.startsWith('photo')) s.w += 2;        // real pictures go before models
  if (level >= 3 && can['photo:interior'] && can.interior) for (const s of list) if (s.k === 'structure') s.w -= 1;
  while (list.length > T.max || list.reduce((s, x) => s + LEN[x.k.split(':')[0]], 0) + OUTRO > T.cap * FPS) { const m = list.filter((s) => s.k !== 'hero' && s.k !== 'site').sort((a, b) => a.w - b.w || b.i - a.i)[0]; if (!m || list.length < 4) break; list = list.filter((s) => s !== m); }
  // ---------- order: never the same film twice, never a jump that makes no sense ----------
  const at = (k) => list.findIndex((s) => s.k === k), move = (k, to) => { const i = at(k); if (i < 0) return; const [s] = list.splice(i, 1); list.splice(Math.max(1, Math.min(list.length - 1, to)), 0, s); };
  if (seed % 3 === 1 && at('dimensions') > 0 && at('facade') > 0) move('dimensions', at('facade') + 1);
  if (seed % 3 === 2 && at('access') > 0) move('access', 1);
  if (at('structure') > 0 && at('facade') > 0) { move('structure', at('facade')); if (at('structure') > at('facade')) move('structure', at('facade')); }  // the frame first, then what covers it
  if (at('interior') > 0 && at('photo:interior') > 0) move('photo:interior', at('interior') + (at('photo:interior') > at('interior') ? 1 : 0)); // the door opens on the model, then the real place
  if (at('photo:exterior') > 0 && at('facade') > 0) move('photo:exterior', at('facade') + (at('photo:exterior') > at('facade') ? 1 : 0));
  if (at('photo:interior') > 0 && at('photo:exterior') > at('photo:interior')) move('photo:exterior', at('photo:interior'));                              // outside before inside
  // ---------- time ----------
  const room = T.sec * FPS - OUTRO, base = list.reduce((s, x) => s + LEN[x.k.split(':')[0]], 0), sc = Math.min(1.18, Math.max(.80, room / base));
  const real = P.demo ? 'مكان صور العميل' : 'صور حقيقية'; // a stand-in is never called a real photo
  const TXT = {
    site: () => ({kicker: P.place, title: name, sub: `${area.approx ? 'حوالي ' : ''}${area.v.toLocaleString('en')} م²`}),
    street: () => ({kicker: 'من الشارع', title: facing || 'الأرض من الشارع', metrics: [street, val('truck') && {k: 'truck', label: 'دخول تريلات', v: 'متاح'}].filter(Boolean)}),
    around: () => ({kicker: 'المحيط', title: 'وسط منطقة صناعية', metrics: [{k: 'near', label: 'مبنى كبير في محيط 500 م', v: map.big_near, unit: ''}], note: 'من بيانات الخريطة'}),
    boundary: () => ({kicker: 'حدود الأرض', title: open.length > 1 ? (open.length > 2 ? 'مفتوحة على 3 شوارع' : 'مفتوحة على شارعين') : facing || 'الحدود على الخريطة', metrics: [area, front, depth].filter(Boolean)}),
    structure: () => ({kicker: 'الهيكل', title: 'جمالون حديد', metrics: [V.w && !(V.w > 34) && val('columns') && /غير/.test(fold(F.columns.v)) ? {k: 'span', label: 'بحر من غير أعمدة', v: V.w, unit: 'م', d: 1} : null].filter(Boolean)}),
    facade: () => ({kicker: 'من الخارج', title: detail === 'mass' ? 'كتلة المبنى' : facing || 'واجهة المبنى', metrics: [M(F.built_area, 'built_area')].filter(Boolean)}),
    dimensions: () => ({kicker: 'الأبعاد', title: 'المقاسات على الطبيعة', metrics: wide.slice(0, 3)}),
    interior: () => ({kicker: 'من الداخل', title: val('ridge') || val('eave') ? 'الارتفاع والعمق' : 'الفراغ الداخلي', metrics: [M(F.ridge, 'ridge') || M(F.eave, 'eave')].filter(Boolean)}),
    'photo:exterior': () => ({kicker: real, title: 'المبنى من بره', photos: photoOut.slice(0, 2)}),
    'photo:interior': () => ({kicker: real, title: 'المبنى من جوه', photos: photoIn.slice(0, 2)}),
    'photo:land': () => ({kicker: real, title: 'الأرض على الطبيعة', photos: photoLand.slice(0, 2)}),
    details: () => ({kicker: 'التفاصيل', title: 'عن قرب', photos: photoDet.slice(0, 3)}),
    access: () => ({kicker: 'الوصول', title: onMain ? 'على طريق رئيسي مباشرة' : way ? 'الطريق للشارع الرئيسي' : 'الدخول والخروج', metrics: [onMain && M(F.gates, 'gates'), onMain && val('truck') && {k: 'truck', label: 'دخول تريلات', v: 'متاح'}, way && {k: 'way', label: 'لأقرب طريق رئيسي', v: Math.round(way.m / 10) * 10, unit: 'م', approx: true}, list.some((s) => s.k === 'street') ? null : street].filter(Boolean)}),
    specs: () => ({kicker: 'المرافق والتجهيز', title: 'جاهزة للتشغيل', metrics: specs}),
    hero: () => ({kicker: P.place, title: name, metrics: [area, M(F.built_area, 'built_area'), M(F.ridge, 'ridge') || M(F.eave, 'eave'), M(F.power, 'power')].filter(Boolean).slice(0, 3)}),
  };
  TXT.specs = ((old) => () => ({...old(), title: type === 'land' ? 'بيانات الأرض' : 'بيانات المنشأة'}))(TXT.specs);
  const dims = Object.fromEntries([['land_front', front], ['land_depth', depth], ...['width', 'depth', 'eave', 'ridge'].map((k) => [k, M(F[k], k)])].filter((x) => x[1]));
  // a fact is said once: what the access scene shows is not repeated in the list
  const said = new Set(list.filter((s) => s.k === 'access' || s.k === 'street').flatMap((s) => (TXT[s.k]().metrics || []).map((m) => m.k))); specs.splice(0, 99, ...specs.filter((m) => !said.has(m.k)).slice(0, 6)); if (specs.length < 2) list = list.filter((s) => s.k !== 'specs');
  const golden = ['hero']; let f = 0; const scenes = list.map((s, i) => {
    const [id, kind] = s.k.split(':'), len = Math.round(LEN[id] * sc * (id === 'photo' && (TXT[s.k]().photos.length > 1) ? 1.35 : 1)); const o = {id, at: f, len, light: id === 'interior' ? 'interior' : golden.includes(id) ? 'golden' : 'daylight', ...TXT[s.k](), side: 1, seed: (seed >> i) & 7}; void kind; f += len; return o; });
  const sg = seed & 1 ? 1 : -1; for (const s of scenes) s.side = sg; // one side of the property for the whole film: the eye never loses its place
  return {film: {end: f + OUTRO, outro: f, demo: !!P.demo, type, typeName: TYPES[type].ar, level, tier: P.tier || 'premium', name, place: P.place || '', detail, volumes, main, fence: doc ? P.building.fence || null : null, gates: doc ? P.building.gates || [] : [], yard: doc && !!P.building.yard,
    scenes, key: [area, M(F.built_area, 'built_area'), M(F.ridge, 'ridge') || M(F.eave, 'eave'), M(F.power, 'power')].filter(Boolean).slice(0, 3), dims, phones: P.phones || ['01095092519', '01042447989'], opening: 'plan'}, notes, level};
}
