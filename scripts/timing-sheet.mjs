// Timing sheet for the PlotAuto video: start/end second of every part (intro, plot, numbers, facade,
// each service, final list, outro) + music/sound cues + camera, so a voice-over (TTS) script can be written
// and synced to the picture. Reads the SAME frame numbers as the video (src/auto/timing.json) and the plot
// data gen_plot.py wrote (src/auto/plot.json).
//   node scripts/timing-sheet.mjs            -> prints the Telegram text, writes out/timing.json + out/timing.txt
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WPS = 2.2; // Egyptian Arabic voice-over speed (words per second) used for the word budget

export function buildTimingSheet(plot, TM, shots = null) {
  const fps = TM.fps || 30, s = (f) => Math.round((f / fps) * 10) / 10;
  const meta = plot.meta || {}, lms = plot.landmarks || [], roads = meta.main_roads || [];
  const drawn = meta.look && meta.look !== 'classic'; // drawn styles have their own opening
  const intro = drawn ? meta.look : meta.intro || 'clouds';
  const showPlot = meta.show_plot !== false, showArea = meta.show_area !== false;
  const dist = showArea && meta.district ? (/^(حي|الحي|منطقة|المنطقة|مجاورة|بيت الوطن)/.test(meta.district) ? meta.district : `حي ${meta.district}`) : '';
  const each = Math.floor((TM.overview - TM.routes) / Math.max(1, lms.length));
  const svcLen = Array.isArray(TM.svc) && TM.svc.length === lms.length ? TM.svc : lms.map(() => each);
  const svcAt = (i) => TM.routes + svcLen.slice(0, i).reduce((a, b) => a + b, 0);
  const seg = [];
  const add = (id, a, b, title, screen, voice, camera) => {
    const from = s(a), to = s(b);
    seg.push({id, from, to, title, on_screen: screen.filter(Boolean), voice_hint: voice, max_words: Math.max(2, Math.floor((to - from) * WPS)), camera});
  };
  const introName = {globe: 'كرة أرضية تقرب على مصر', clouds: 'نزول من فوق السحاب', night: 'المدينة بتنور بالليل', model: 'لوحين بيتفتحوا على الماكيت', blueprint: 'المخطط بيترسم', flat: 'كلام كبير على ألوان'}[intro] || intro;
  const IN = TM.intro || 160;
  add('intro', 0, IN, `المقدمة (${introName})`, intro === 'globe' ? [] : intro === 'flat' ? ['بتدوّر على أرض؟', 'في مدينة السادات؟', 'تعالى نشوف!'] : ['مدينة السادات'],
    'مدينة السادات… فرصة جديدة', 'من فوق المدينة ونازلة ناحية الموقع');
  add('district', IN, TM.boxUp, 'المنطقة', [dist || 'مدينة السادات', 'تصور توضيحي لمستقبل المنطقة'],
    dist ? `في ${dist}` : 'في قلب مدينة السادات', 'نزول بطيء على القطعة');
  add('plot', TM.boxUp, TM.numbers, 'ظهور القطعة', [showPlot ? `قطعة رقم ${meta.plot}` : 'موقع القطعة'],
    showPlot ? `قطعة رقم ${meta.plot}` : 'القطعة دي', 'القطعة بتطلع من الأرض');
  add('numbers', TM.numbers, TM.orbit, 'المساحة والأبعاد',
    [`المساحة ${meta.area} م²`, meta.front > 0 && meta.depth > 0 ? `الأبعاد ${Math.round(meta.front)} × ${Math.round(meta.depth)} م` : ''],
    `مساحتها ${meta.area} متر`, 'قريب من الواجهة');
  add('facade', TM.orbit, TM.junction, 'الواجهة' + (meta.corner ? ' والناصية' : '') + (meta.garden ? ' والحديقة' : ''),
    [`الواجهة ${meta.facade || ''}`, meta.corner ? 'القطعة ناصية' : '', meta.garden ? 'غير ملتصقة: مساحة إضافية كحديقة' : '', 'رسم اتجاه الشمس'],
    `واجهة ${meta.facade || ''}${meta.corner ? '، وناصية' : ''}${meta.garden ? '، ومعاها مساحة زيادة تتعمل حديقة' : ''}`,
    meta.corner ? 'لفة سينمائية بتقف على الناصية (نص دايرة دهبي)' + (meta.garden ? ' والحديقة بتطلع جنبها' : '') : 'لفة هادية حوالين القطعة');
  add('area', TM.junction, TM.routes, 'المنطقة والشوارع الرئيسية',
    ['المنطقة حوالين القطعة', ...roads.slice(0, 2).map((r) => `${r.on ? "على شارع رئيسي" : "شارع رئيسي"} ${r.note || r.words?.[0] || (r.width ? `عرض ${r.width} م` : "")}`.trim())],
    roads.some((r) => r.on) ? 'على شارع رئيسي' : 'وسط خدمات المنطقة', 'طلوع لفوق والجو بيليّل');
  lms.forEach((l, i) => {
    const a = svcAt(i), len = svcLen[i];
    add(`service_${i + 1}`, a, a + len, `${l.icon || ''} ${l.name}`.trim(),
      [`${l.name} — ${l.km} من القطعة`, ...(l.items || [])],
      `${l.name} على بعد ${l.km}`, `خط من القطعة للمكان (يوصل ثانية ${s(a + len * TM.slot.go[1])}) ويرجع`);
  });
  add('overview', TM.overview, TM.outro, 'كل الخدمات', ['كل اللي محتاجه… جنبك', ...lms.map((l) => `${l.name} ${l.km}`)],
    'كل اللي محتاجه… جنبك', 'طلوع واسع فوق القطعة والخدمات');
  add('outro', TM.outro, TM.end, 'الختام', ['لو عجبك الفيديو: لايك • شير • متابعة (فوق خالص)', 'لو عندك عقار وعايزه يظهر بالشكل ده ويتباع أسرع', 'تواصل معنا', 'اللوجو + أرقام التليفون'],
    'لو عجبك الفيديو لايك وشير وتابعنا… ولو عندك عقار وعايزه يتباع أسرع كلمنا', 'شاشة الختام');

  // the director's shot for each part (src/auto/shots.json) replaces the default camera description
  if (shots?.parts?.length) for (const g of seg) { const p = shots.parts.find((x) => x.id === g.id); if (p?.label) g.camera = p.label; }
  // «نص أوتوماتيك»: these parts show his AI clips (timelineAuto.ts AI_AT)
  if (meta.ai_clips?.length) for (const [id, t] of [['intro', 'لقطة ذكاء اصطناعي 1: الأرض بالنهار'], ['facade', 'سهم الواجهة، وبعده لقطة ذكاء اصطناعي 2: الفيلا'], ['overview', 'لقطة ذكاء اصطناعي 3: المنطقة بالليل']]) { const g = seg.find((x) => x.id === id); if (g) g.camera = t; }
  const O = TM.outro;
  const cues = [
    {at: 0, what: 'الموسيقى تبدأ (ممدودة على طول الفيديو)'},
    {at: s(TM.boxUp), what: 'القطعة تطلع — مكان مناسب لصوت صعود'},
    {at: s(TM.numbers), what: `إسقاط مساحة القطعة: رقم ${meta.area} م² بيقع من فوق على القطعة والكاميرا قدامه`},
    {at: s(TM.numbers + 18), what: 'لحظة النزول: ومضة بيضا + خبطة صوت هادية + غبار خفيف'},
    {at: s(TM.numbers + 30), what: 'كارت «المساحة» يظهر تحت'},
    ...((plot.route || []).length > 1 ? [{at: s(TM.junction + 6), what: 'طريق منوّر وعربية ماشية من القطعة لحد الشارع الرئيسي'}] : []),
    ...(shots?.parts?.length ? [] : [{at: s(TM.junction - 10), what: 'بداية تحويل النهار لليل'}]),
    ...lms.map((l, i) => ({at: s(svcAt(i) + svcLen[i] * TM.slot.go[1]), what: `وصول لـ ${l.name} — صوت تنبيه خفيف`})),
    {at: s(O), what: 'الختام يبدأ — الموسيقى تعلى'},
    {at: s(O + 34), what: '«ويتباع أسرع» — ضربة'},
    {at: s(O + 108), what: 'اللوجو يظهر'},
    {at: s(O + 125), what: 'أرقام التليفون تظهر'},
  ];
  return {plot: meta.plot, district: meta.district || '', fps, duration: s(TM.end), intro, words_per_second: WPS,
    area_drop: {at: s(TM.numbers), land: s(TM.numbers + 18), card: s(TM.numbers + 30), area: meta.area},
    route: (plot.route || []).length > 1 ? {from: s(TM.junction + 6), to: s(TM.routes + 30)} : null, segments: seg, cues};
}

const mmss = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(1).padStart(4, '0')}`;
export function timingText(t, camera = true) {
  const L = [`⏱️ جدول توقيت فيديو قطعة ${t.plot} (${t.duration} ثانية)`, 'لكل جزء: الوقت • اللي على الشاشة • جملة صوت مقترحة • أقصى عدد كلمات'];
  if (t.area_drop) L.push(`📐 إسقاط مساحة القطعة: ثانية ${mmss(t.area_drop.at)} (كارت المساحة ${mmss(t.area_drop.card)})`);
  L.push('✍️ اسكريبت: سطر لكل جزء بالترتيب، «النص : حركة الكاميرا»، أو ابدأ السطر بالثانية «12: نص»، و«-» يفوّت الجزء', '');
  for (const g of t.segments) {
    L.push(`▪️ ${mmss(g.from)} → ${mmss(g.to)}  ${g.title}`);
    if (g.on_screen.length) L.push(`   📺 ${g.on_screen.join(' • ')}`);
    L.push(`   🎙️ «${g.voice_hint}» (≤ ${g.max_words} كلمة)`);
    if (camera) L.push(`   🎥 ${g.camera}`);
  }
  L.push('', '🎵 إشارات الصوت والموسيقى:');
  for (const c of t.cues) L.push(`   ${mmss(c.at)}  ${c.what}`);
  let txt = L.join('\n');
  if (txt.length > 4000 && camera) return timingText(t, false); // Telegram limit: drop camera lines first (they stay in the JSON)
  if (txt.length > 4000) txt = txt.slice(0, 3990) + '\n…';
  return txt;
}

export function writeTimingSheet(outDir = path.join(ROOT, 'out')) {
  const plot = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/plot.json'), 'utf8'));
  const TM = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/timing.json'), 'utf8'));
  let shots = null; try { shots = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/auto/shots.json'), 'utf8')); } catch {}
  const t = buildTimingSheet(plot, TM, shots), txt = timingText(t);
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'timing.json'), JSON.stringify(t, null, 1));
  fs.writeFileSync(path.join(outDir, 'timing.txt'), txt);
  return {json: t, text: txt};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) console.log(writeTimingSheet().text);
