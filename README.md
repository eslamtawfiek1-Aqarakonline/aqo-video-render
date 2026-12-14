# aqo-video-render

ماكينة رندر فيديوهات AQO (Remotion على GitHub Actions).

- n8n يبعت `repository_dispatch` نوعه `render` ومعاه: `job_id`, `plot`, `line` (`code` أو `semi`), `clips` (3 file_id من تليجرام لخط semi), `phones`.
- الماكينة تنزّل المقاطع من `N8N_BASE/webhook/aqo-video-file?file_id=…`، وترندر، وتبعت الفيديو على `N8N_BASE/webhook/aqo-video-done` (multipart: job_id, plot, line, status, video).
- الطلبات للـ webhooks معاها الهيدر `x-render-key`. القيمة بتيجي من n8n جوه الطلب نفسه (`render_key`)، أو من سر المستودع `RENDER_KEY` لو اتضاف.
- حاليًا القطعة 98 بس جاهزة. أي قطعة تانية بترجع `status=error`.

## أي قطعة من رقمها (خط `code`)

- القطعة 98 ليها مشهد معمول باليد (`Plot98`). أي قطعة تانية بتمشي أوتوماتيك:
  `scripts/plot/gen_plot.py <رقم> --pin "<lat,lng أو رابط جوجل ماب>" [--district الروضة]`
  يطلع حدود القطعة الحقيقية من خريطة المدينة، المساحة، الأبعاد، اتجاه الواجهة، ناصية ولا لا، وأقرب 4 خدمات،
  ويكتب `src/auto/plot.json` وصور الأرضية في `public/auto/`، وبعدين بيترندر `PlotAuto`.
- أرقام القطع بتتكرر في المدينة (مثلًا 126 موجودة 78 مرة)، فلازم `pin` في الطلب. من غيره الطلب بيرجع خطأ واضح بالعربي.
- الطلب من n8n ممكن يبعت كمان: `pin`، `district`، `force_auto` (لـ 98 بالمشهد الأوتوماتيك).
- بيانات المدينة (`city/*.json.gz`، 7 ميجا) متعملة مرة واحدة من `السادات كلوود.dxf` + Overture بسكربتات `scripts/plot/build_pack/`. المسار بيتغير بـ `CITY_DIR`.
