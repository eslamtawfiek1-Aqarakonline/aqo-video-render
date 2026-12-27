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
const LEN = {site: 150, street: 150, around: 125, boundary: 150, structure: 110, facade: 135, dimensions: 150, interior: 190, photo: 105, details: 120, access: 135, route: 180, specs: 135, hero: 120};
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619)) >>> 0, 2166136261);
const M = (f, k, label) => f && f.v && !f.hidden ? {k, label: label || f.ar, v: f.plain ? String(f.v) : f.v, unit: f.unit, approx: f.approx || undefined, d: f.d || undefined} : null;
const LONG = 19, TOO_LONG = 44; // letters: longer than the first takes a whole row of the panel, longer than the second is not written

// the building the factory puts up when nobody gave one that fits: 70 % of the width and of the depth, smaller until its four corners stand inside the land
function standIn(type, F, map, SITE) {
  const low = ['unit', 'workshop', 'office'].includes(type), of = (k) => F[k]?.v || 0, eave = of('eave') || (type === 'office' ? 7.2 : low ? 4.5 : 8), P = SITE.plot, n = SITE.face, txt = (k) => fold(F[k]?.v || '');
  const inside = (x, z) => { if (!P?.length || !n) return true; const fx = (P[0][0] + P[1][0]) / 2 - n[0] * (map.depth / 2 - z), fy = (P[0][1] + P[1][1]) / 2 - n[1] * (map.depth / 2 - z), X = fx - n[1] * x, Y = fy + n[0] * x; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > Y) !== (P[j][1] > Y) && X < (P[j][0] - P[i][0]) * (Y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  let w = Math.min(map.front * .7, 60), d = Math.min(map.depth * .7, 90); const ok = () => [-1, 1].every((a) => [-1, 1].every((b) => inside(a * (w / 2 + .8), b * (d / 2 + .8)))); while (!ok() && w > 6 && d > 6) { w *= .93; d *= .93; }
  if (w < 6 || d < 6) return null; w = +w.toFixed(1); d = +d.toFixed(1);
  const concrete = /خرسان/.test(txt('structure')) || (!F.structure && low), ridge = concrete ? undefined : Math.max(of('ridge'), eave + Math.min(w, d) * .06), door = Math.min(5, w * .3), high = Math.min(eave - 1, 5);
  const row = (side, L, u = 0) => ({side, kind: 'window', u: +u.toFixed(1), w: 2.6, h: 1.1, repeat: Math.max(1, Math.floor(L / 6.5)), gap: 3, y: Math.max(2.2, eave - 2.2)});
  const volume = type === 'office' ? {preset: 'office', openings: [{side: 'front', kind: 'glass', u: 0, w: Math.min(4, w * .4), h: 2.8, canopy: true, main: true}, ...[-1, 1].map((a) => row('front', w * .3, a * w * .35)), row('left', d), row('right', d)]} : {preset: concrete ? (low ? 'workshop' : 'concrete') : type === 'hangar' ? 'hangar' : type === 'warehouse' ? 'warehouse' : 'factory', openings: [{side: 'front', kind: 'roller', u: 0, w: +door.toFixed(1), h: +high.toFixed(1), main: true, canopy: true}, ...(eave > 5.5 ? [row('left', d), row('right', d), row('back', w)] : []), ...(w > 18 ? [-1, 1].map((a) => row('front', (w - door) / 2 - 2, a * (w + door) / 4)) : [])]};
  return {x: 0, z: 0, w, d, eave, ridge: ridge && +ridge.toFixed(1), ...(w > d ? {ridgeAlong: 'front'} : {}), ...(/بلوك|طوب/.test(txt('clad')) ? {clad: 'masonry'} : {}), ...volume};
}

export function direct(P, SITE, photos = []) {
  const type = TYPES[P.type] ? P.type : 'factory', hide = P.hide || [], {facts: F, left} = readFacts(type, P.facts, hide, P.show); const val = (k) => F[k]?.v || 0, seen = (k) => (F[k]?.hidden ? 0 : val(k)), notes = [...left];
  const map = SITE.meta.industrial, kinds = (k) => photos.filter((p) => p.kind === k && p.ok !== false);
  // the real map is the default for every property (Islam, Dec 28 2026): written sizes of the land that are not the map's give way to it, and so does a building the land cannot hold
  const own = ['plot', 'pin'].includes(map.found_by) && !map.shared, off = (v, ...real) => v && real.every((r) => Math.abs(v - r) / r > .05), gone = (...K) => K.forEach((k) => delete F[k]);
  if (own) { const bad = off(val('land_area'), map.area_map) ? ['land_area', 'land_front', 'land_depth'] : ['land_front', 'land_depth'].filter((k) => off(val(k), map.front, map.depth)), said = bad.filter((k) => val(k)); if (said.length) notes.push(`${said.map((k) => F[k].ar).join(' و')} من الخريطة مش من المكتوب: القطعة على الخريطة ${map.area_map} م² (${map.front} × ${map.depth} م)`); gone(...bad); }
  if (own && (val('built_area') > map.area_map * 1.02 && !val('floors') || val('width') * val('depth') > map.area_map * 1.02)) { gone('built_area', 'open_area', 'width', 'depth'); notes.push('المبنى المكتوب أكبر من الأرض نفسها، فمقاساته مش في الفيديو'); }
  if (F.mezz && typeof F.mezz.v === 'number' && F.mezz.v < 10) F.mezz.unit = ''; // «ميزانين: 2» is how many, not 2 square metres
  // ---------- the building: shown as architecture only from a drawing; from sizes alone it is a plain volume; otherwise it is absent ----------
  let volumes = [], detail = null;
  if (type !== 'land' && P.building?.volumes?.length && P.building.source) { volumes = P.building.volumes; detail = 'documented'; }
  else if (type !== 'land' && val('width') && val('depth') && val('eave')) { volumes = [{x: 0, z: 0, w: val('width'), d: val('depth'), eave: val('eave'), ridge: val('ridge') || undefined}]; detail = 'mass'; notes.push('مفيش مخطط للمبنى: هيظهر ككتلة توضيحية من غير تفاصيل واجهة'); }
  else if (type === 'land' && /^نعم/.test(fold(P.facts?.concept || '')) ) { const w = Math.min(map.front * .62, 70), d = Math.min(map.depth * .58, 90); volumes = [{x: 0, z: -map.depth * .04, w: +w.toFixed(1), d: +d.toFixed(1), eave: 8, ridge: 10.2}]; detail = 'concept'; }
  // no usable size of the building: a stand-in one on part of the land, under «تصور معماري توضيحي» (Islam, Dec 28 2026). Its sizes are never written or spoken
  if (type !== 'land' && !detail && !kinds('exterior').length) { const v = standIn(type, F, map, SITE); if (v) { volumes = [v]; detail = 'concept'; notes.push('شكل المبنى ومقاساته افتراضية (تصور توضيحي)، ومقاسات المبنى مش مكتوبة في الفيديو'); } }
  const fits = volumes.every((v) => Math.abs(v.x) + v.w / 2 <= map.front / 2 + .6 && Math.abs(v.z) + v.d / 2 <= map.depth / 2 + .6);
  if (!fits) { notes.push('مقاسات المبنى أكبر من حدود الأرض على الخريطة: راجع الأبعاد أو اللوكيشن'); if (detail !== 'documented') { volumes = []; detail = null; } }
  const main = Math.max(0, volumes.findIndex((v) => (v.openings || []).some((o) => o.main))), V = volumes[main], doc = detail === 'documented', steel = doc && (V.structure || (['concrete', 'workshop', 'office'].includes(V.preset) ? 'concrete' : 'steel')) === 'steel' && !/خرسان/.test(fold(F.structure?.v || ''));
  const indoors = doc && !!P.building.interior && (V.openings || []).some((o) => o.main && o.side === 'front');
  const photoOut = kinds('exterior'), photoIn = kinds('interior'), photoDet = kinds('detail'), photoLand = kinds('land'), nPhotos = photoOut.length + photoIn.length;
  // 1 map only, 2 + building from a drawing or sizes, 3 real photos, 4 drawing + photos outside and inside + heights
  const level = doc && photoOut.length && photoIn.length && val('eave') ? 4 : nPhotos ? 3 : detail && detail !== 'concept' ? 2 : 1;
  // ---------- facts ----------
  const area = hide.includes('land_area') ? null : val('land_area') ? M(F.land_area, 'land_area') : {k: 'land_area', label: 'مساحة الأرض', v: map.area_map, unit: 'م²', approx: false};
  if (val('land_area') && Math.abs(val('land_area') - map.area_map) / map.area_map > .15) notes.push(`المساحة المكتوبة ${val('land_area')} م² والمرسومة على الخريطة ${map.area_map} م²: راجع رقم القطعة والمنطقة أو المساحة`);
  const front = hide.includes('land_front') ? null : M(F.land_front, 'land_front') || {k: 'land_front', label: 'الواجهة', v: map.front, unit: 'م', d: 1}, depth = hide.includes('land_depth') ? null : M(F.land_depth, 'land_depth') || (map.rect > .93 && map.rect < 1.03 ? {k: 'land_depth', label: 'العمق', v: map.depth, unit: 'م', d: 1} : null);
  const street = hide.includes('street') ? null : M(F.street, 'street') || (map.street && map.street >= 5 && map.street <= 45 ? {k: 'street', label: 'عرض الشارع', v: Math.round(map.street), unit: 'م', approx: true} : null);
  const wide = [M(F.built_area, 'built_area'), M(F.open_area, 'open_area'), M(F.ridge, 'ridge'), M(F.eave, 'eave')].filter(Boolean);
  const SHOWN = new Set(['land_area', 'built_area', 'open_area', 'ridge', 'eave', 'street', 'deal', 'price', 'use']);
  const YES = {water: 'مياه', gas: 'غاز طبيعي', sewage: 'صرف', truck: 'دخول تريلات', skylight: 'إضاءة طبيعية', corner: 'ناصية'};
  for (const [k, f] of Object.entries(F)) if (typeof f.v === 'string' && f.show && !f.hidden && f.v.length > TOO_LONG) { notes.push(`${f.ar}: الكلام طويل فمش هيتكتب، خليه أقل من ${TOO_LONG} حرف`); f.hidden = true; }
  const specs = FIELDS.filter((f) => F[f.k]?.v && !F[f.k].hidden && F[f.k].show && !SHOWN.has(f.k) && !(f.k === 'columns' && /فيه/.test(F[f.k].v))).sort((a, b) => F[a.k].show - F[b.k].show)
    .map((f) => typeof F[f.k].v === 'number' ? M(F[f.k], f.k) : {k: f.k, label: YES[f.k] || f.ar, v: f.k === 'corner' ? 'أيوه' : YES[f.k] ? 'متاح' : F[f.k].v, wide: !YES[f.k] && F[f.k].v.length > LONG || undefined});
  const door = M(F.door_w, 'door_w') && M(F.door_h, 'door_h') ? {k: 'door', label: 'الباب الرئيسي', v: `${val('door_w')} × ${val('door_h')} م`} : null; if (door) specs.splice(Math.min(4, specs.length), 0, door);
  const onMain = !!map.way?.on, way = map.way && !onMain && map.way.m > 60 ? map.way : null;
  // the number and the zone are written only when the person leaves them on
  const place = hide.includes('place') ? '' : (map.zone && !/صناع|مخازن/.test(fold(P.place || '')) ? map.zone : P.place || ''), number = hide.includes('plot') ? '' : String(P.number || val('plot') || '').trim(), block = seen('block') ? (/^\d+$/.test(fold(F.block.v)) ? `بلوك ${F.block.v}` : F.block.v) : '';
  const base0 = P.name || TYPES[type].ar, tag = number ? (/[\u0621-\u064A]{3}/.test(number) ? number : `رقم ${number}`) : '', name = base0, id2 = [tag && `${type === 'land' ? 'قطعة' : 'وحدة'} ${tag}`.replace(/(قطعة|وحدة) (?=.*(قطعة|وحدة))/, ''), block].filter(Boolean).join('، ');
  const road = seen('main_road') ? String(F.main_road.v) : '', deal = seen('deal') ? F.deal.v : '', price = seen('price') ? {k: 'price', label: 'السعر', v: String(F.price.v), wide: String(F.price.v).length > LONG || undefined} : null, activity = seen('use') ? String(F.use.v).replace(/^\s*(ال)?نشاط\s*[:：]?\s*/, '').trim() : '', note = seen('note') ? String(F.note.v) : '';
  notes.push(...(map.place_notes || [])); if (map.route_note) notes.push(map.route_note); if (!map.way && !map.route_note) notes.push('الخريطة مفيهاش طريق رئيسي قريب متوصل بالعقار: ابعت لوكيشن بداية المسار لو عايز الطريق يظهر');
  if (!F.use?.v) notes.push('نوع النشاط الصناعي مش مكتوب، فمش ظاهر في الفيديو: ابعته وهيظهر في أوله وآخره');
  // a side is called open, and the front gets its direction, only when the map has a real street there
  const open = (map.open_sides || []).filter((o) => o === +o || o.street >= 5), facing = open.length ? `واجهة ${map.side}` : '';
  // ---------- which scenes the data allows ----------
  const can = {
    site: true, street: type === 'land' && !!map.street && open.length > 0, around: map.big_near >= 8, boundary: true, structure: steel, facade: detail === 'documented' || detail === 'mass' || (detail === 'concept' && type !== 'land'), dimensions: !!V && detail !== 'concept' && !!val('width') && !!val('eave'),
    interior: indoors, 'photo:exterior': photoOut.length > 0, 'photo:interior': photoIn.length > 0, 'photo:land': photoLand.length > 0, details: photoDet.length > 1, route: !!way && way.m >= 150 && (SITE.route || []).length > 2, access: !!way || onMain || (doc && !!P.building.gates?.length && !!street), specs: specs.length > 1, hero: true};
  const T = TIERS[P.tier] || TIERS.premium, seed = hash(`${name}|${map.area_map}|${P.id || ''}`);
  // a real way along the streets is worth a scene of its own: the camera follows it from the main road to the property
  const len = {...LEN, route: Math.round(Math.min(225, Math.max(165, 145 + (way?.m || 0) * .06)))};
  let list = PLAN[type].map(([k, w]) => (k === 'access' && can.route ? ['route', w + 2.5] : [k, w])).filter(([k]) => can[k]).map(([k, w], i) => ({k, w, i}));
  if (level >= 3) for (const s of list) if (s.k.startsWith('photo')) s.w += 2;        // real pictures go before models
  if (level >= 3 && can['photo:interior'] && can.interior) for (const s of list) if (s.k === 'structure') s.w -= 1;
  while (list.length > T.max || list.reduce((s, x) => s + len[x.k.split(':')[0]], 0) + OUTRO > T.cap * FPS) { const m = list.filter((s) => s.k !== 'hero' && s.k !== 'site').sort((a, b) => a.w - b.w || b.i - a.i)[0]; if (!m || list.length < 4) break; list = list.filter((s) => s !== m); }
  // ---------- order: never the same film twice, never a jump that makes no sense ----------
  const at = (k) => list.findIndex((s) => s.k === k), move = (k, to) => { const i = at(k); if (i < 0) return; const [s] = list.splice(i, 1); list.splice(Math.max(1, Math.min(list.length - 1, to)), 0, s); };
  if (seed % 3 === 1 && at('dimensions') > 0 && at('facade') > 0) move('dimensions', at('facade') + 1);
  if (seed % 3 !== 0 && at('route') > 0) move('route', 1); else if (seed % 3 === 2 && at('access') > 0) move('access', 1);
  if (at('structure') > 0 && at('facade') > 0) { move('structure', at('facade')); if (at('structure') > at('facade')) move('structure', at('facade')); }  // the frame first, then what covers it
  if (at('interior') > 0 && at('photo:interior') > 0) move('photo:interior', at('interior') + (at('photo:interior') > at('interior') ? 1 : 0)); // the door opens on the model, then the real place
  if (at('photo:exterior') > 0 && at('facade') > 0) move('photo:exterior', at('facade') + (at('photo:exterior') > at('facade') ? 1 : 0));
  if (at('photo:interior') > 0 && at('photo:exterior') > at('photo:interior')) move('photo:exterior', at('photo:interior'));                              // outside before inside
  // ---------- time ----------
  const room = T.sec * FPS - OUTRO, base = list.reduce((s, x) => s + len[x.k.split(':')[0]], 0), sc = Math.min(1.18, Math.max(.80, room / base));
  const real = P.demo ? 'مكان صور العميل' : 'صور حقيقية'; // a stand-in is never called a real photo
  const TXT = {
    site: () => ({kicker: [id2, place].filter(Boolean).join(' • '), title: name, sub: area ? `${area.approx ? 'حوالي ' : ''}${area.v.toLocaleString('en')} م²` : '', activity}),
    street: () => ({kicker: 'من الشارع', title: facing || 'الأرض من الشارع', metrics: [street, seen('truck') && {k: 'truck', label: 'دخول تريلات', v: 'متاح'}].filter(Boolean)}),
    around: () => ({kicker: 'المحيط', title: 'وسط منطقة صناعية', metrics: [{k: 'near', label: 'مبنى كبير في محيط 500 م', v: map.big_near, unit: ''}], note: 'من بيانات الخريطة'}),
    boundary: () => ({kicker: 'حدود الأرض', title: open.length > 1 ? (open.length > 2 ? 'مفتوحة على 3 شوارع' : 'مفتوحة على شارعين') : facing || 'الحدود على الخريطة', metrics: [area, front, depth].filter(Boolean)}),
    structure: () => ({kicker: 'الهيكل', title: 'جمالون حديد', metrics: [V.w && !(V.w > 34) && val('columns') && /غير/.test(fold(F.columns.v)) ? {k: 'span', label: 'بحر من غير أعمدة', v: V.w, unit: 'م', d: 1} : null].filter(Boolean)}),
    facade: () => ({kicker: 'من الخارج', title: detail === 'mass' ? 'كتلة المبنى' : detail === 'concept' ? 'شكل مقترح للمبنى' : facing || 'واجهة المبنى', metrics: [M(F.built_area, 'built_area')].filter(Boolean)}),
    dimensions: () => ({kicker: 'الأبعاد', title: 'المقاسات على الطبيعة', metrics: wide.slice(0, 3)}),
    interior: () => ({kicker: 'من الداخل', title: val('ridge') || val('eave') ? 'الارتفاع والعمق' : 'الفراغ الداخلي', metrics: [M(F.ridge, 'ridge') || M(F.eave, 'eave')].filter(Boolean)}),
    'photo:exterior': () => ({kicker: real, title: 'المبنى من بره', photos: photoOut.slice(0, 2)}),
    'photo:interior': () => ({kicker: real, title: 'المبنى من جوه', photos: photoIn.slice(0, 2)}),
    'photo:land': () => ({kicker: real, title: 'الأرض على الطبيعة', photos: photoLand.slice(0, 2)}),
    details: () => ({kicker: 'التفاصيل', title: 'عن قرب', photos: photoDet.slice(0, 3)}),
    route: () => ({kicker: 'الوصول', title: road ? `من ${road} لحد الموقع` : way.named ? 'الطريق لحد الموقع' : 'من الطريق الرئيسي لحد الموقع', from: road || (way.named ? 'بداية المسار' : 'الطريق الرئيسي'), note: 'المسار على شوارع الخريطة الفعلية',
      metrics: [{k: 'way', label: 'طول الطريق', v: Math.round(way.m / 10) * 10, unit: 'م', approx: true}, list.some((s) => s.k === 'street') ? null : street, seen('truck') && !list.some((s) => s.k === 'street') && {k: 'truck', label: 'دخول تريلات', v: 'متاح'}].filter(Boolean)}),
    access: () => ({kicker: 'الوصول', from: road || 'الطريق الرئيسي', title: onMain ? (road ? `على ${road} مباشرة` : 'على طريق رئيسي مباشرة') : way ? 'الطريق للشارع الرئيسي' : 'الدخول والخروج', metrics: [onMain && M(F.gates, 'gates'), onMain && seen('truck') && {k: 'truck', label: 'دخول تريلات', v: 'متاح'}, way && {k: 'way', label: 'لأقرب طريق رئيسي', v: Math.round(way.m / 10) * 10, unit: 'م', approx: true}, list.some((s) => s.k === 'street') ? null : street].filter(Boolean)}),
    specs: () => ({kicker: 'المرافق والتجهيز', title: 'جاهزة للتشغيل', metrics: specs}),
    hero: () => ({kicker: [deal, place].filter(Boolean).join(' • '), title: name, sub: note.length <= 46 ? note : '', activity, metrics: [price, area, M(F.built_area, 'built_area'), M(F.ridge, 'ridge') || M(F.eave, 'eave'), M(F.power, 'power')].filter(Boolean).slice(0, 3)}),
  };
  TXT.specs = ((old) => () => ({...old(), title: type === 'land' ? 'بيانات الأرض' : 'بيانات المنشأة'}))(TXT.specs);
  const same = (m, real) => (m && Math.abs(m.v - real) <= .15 * real ? m : null); // a written length is never drawn on an edge of another length
  const dims = Object.fromEntries([['land_front', same(front, map.front)], ['land_depth', same(depth, map.depth)], ...['width', 'depth', 'eave', 'ridge'].map((k) => [k, M(F[k], k)])].filter((x) => x[1]));
  // a fact is said once: what the access scene shows is not repeated in the list
  const said = new Set(list.filter((s) => ['access', 'street', 'route'].includes(s.k)).flatMap((s) => (TXT[s.k]().metrics || []).map((m) => m.k))); const all = specs.filter((m) => !said.has(m.k)), PAGE = 6; let more = [];
  { const take = (L) => { const out = []; let cells = 0; while (L.length && cells + (L[0].wide ? 2 : 1) <= PAGE + (cells % 2 && L[0].wide ? -1 : 0)) { const m = L.shift(); cells += m.wide ? 2 : 1; out.push(m); } return out.sort((a, b) => (a.wide ? 1 : 0) - (b.wide ? 1 : 0)); }; specs.splice(0, 99, ...take(all)); if (all.length >= 2) more = take(all); if (all.length) notes.push(`بيانات كتير على مدة الفيديو، ومش هتتكتب: ${all.map((m) => m.label).join('، ')}`); }
  if (specs.length < 2) list = list.filter((s) => s.k !== 'specs'); if (more.length < 2) more = [];
  const golden = ['hero']; let f = 0; const scenes = list.map((s, i) => {
    const [id, kind] = s.k.split(':'), n = Math.round(len[id] * sc * (id === 'photo' && (TXT[s.k]().photos.length > 1) ? 1.35 : 1)); const o = {id, at: f, len: n, light: id === 'interior' ? 'interior' : golden.includes(id) ? 'golden' : 'daylight', ...TXT[s.k](), side: 1, seed: (seed >> i) & 7}; void kind; f += n; return o; });
  // more facts than one panel holds: a second panel, on the same camera move going on
  const si = scenes.findIndex((s) => s.id === 'specs'); if (si > 0 && more.length) { const a = scenes[si], add = Math.round(len.specs * sc * .9); if (f + add + OUTRO <= T.cap * FPS) { scenes.splice(si + 1, 0, {...a, at: a.at + a.len, len: add, title: 'وكمان', metrics: more, page: 2}); for (const s of scenes.slice(si + 2)) s.at += add; f += add; } else notes.push(`بيانات كتير على مدة الفيديو، ومش هتتكتب: ${more.map((m) => m.label).join('، ')}`); }
  const sg = seed & 1 ? 1 : -1; for (const s of scenes) s.side = sg; // one side of the property for the whole film: the eye never loses its place
  return {film: {end: f + OUTRO, outro: f, demo: !!P.demo, type, typeName: TYPES[type].ar, level, tier: P.tier || 'premium', name, place: [id2, place].filter(Boolean).join(' • '), zone: place, unitName: id2, deal, activity, note: note.length <= 90 ? note : '', detail, volumes, main, fence: doc ? P.building.fence || null : null, gates: doc ? P.building.gates || [] : [], yard: doc && !!P.building.yard,
    scenes, key: [price && !price.wide ? price : null, area, M(F.built_area, 'built_area'), M(F.ridge, 'ridge') || M(F.eave, 'eave'), M(F.power, 'power')].filter(Boolean).slice(0, 3), dims, phones: P.phones || ['01095092519', '01042447989'], opening: 'plan'}, notes, level};
}
