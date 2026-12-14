# aqo-video-render

ماكينة رندر فيديوهات AQO (Remotion على GitHub Actions).

- n8n يبعت `repository_dispatch` نوعه `render` ومعاه: `job_id`, `plot`, `line` (`code` أو `semi`), `clips` (3 file_id من تليجرام لخط semi), `phones`.
- الماكينة تنزّل المقاطع من `N8N_BASE/webhook/aqo-video-file?file_id=…`، وترندر، وتبعت الفيديو على `N8N_BASE/webhook/aqo-video-done` (multipart: job_id, plot, line, status, video).
- الطلبات للـ webhooks معاها الهيدر `x-render-key`. القيمة بتيجي من n8n جوه الطلب نفسه (`render_key`)، أو من سر المستودع `RENDER_KEY` لو اتضاف.
- حاليًا القطعة 98 بس جاهزة. أي قطعة تانية بترجع `status=error`.
