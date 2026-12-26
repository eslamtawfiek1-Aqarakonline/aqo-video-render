# aqo-video-render

ماكينة رندر فيديوهات AQO (Remotion على GitHub Actions).

- n8n يبعت `repository_dispatch` نوعه `render` ومعاه: `job_id`, `plot`, `line` (`code` أو `semi`), `clips` (3 file_id من تليجرام لخط semi؛ من غيرهم خط semi بيبعت 3 صور بداية وأوامرها `status=kit` عشان المقاطع تتعمل في Flow), `phones`.
- الماكينة تنزّل المقاطع من `N8N_BASE/webhook/aqo-video-file?file_id=…`، وترندر، وتبعت الفيديو على `N8N_BASE/webhook/aqo-video-done` (multipart: job_id, plot, line, status, video).
- الطلبات للـ webhooks معاها الهيدر `x-render-key`. القيمة بتيجي من n8n جوه الطلب نفسه (`render_key`)، أو من سر المستودع `RENDER_KEY` لو اتضاف.
- أي قطعة على خريطة المدينة جاهزة برقمها ومنطقتها، و98 زيها زي غيرها.

## أي قطعة من رقمها (خط `code`)

- كل القطع (و98 كمان) بتمشي أوتوماتيك. المشهد القديم المعمول باليد `Plot98` موجود في الاستوديو بس:
  `scripts/plot/gen_plot.py <رقم> --district "الروضة" [--mujawara 3] [--pin "<lat,lng أو رابط جوجل ماب>"]`
  يطلع حدود القطعة الحقيقية من خريطة المدينة، المساحة، الأبعاد، اتجاه الواجهة، ناصية ولا لا، وأقرب 4 خدمات،
  ويكتب `src/auto/plot.json` وصور الأرضية في `public/auto/`، وبعدين بيترندر `PlotAuto`.
- أرقام القطع بتتكرر في المدينة. القطعة بتتحدد من الرقم + اسم الحي (أي كتابة: الروضه / حى الروضة / «الفردوس 1» / «الروضة — المجاورة 3»). الـ`pin` اختياري وتقريبي، ولو بعيد عن الحي المكتوب بيتجاهل.
- أسماء الأحياء = مضلعات طبقة حدود_الحيز_المقترح (`DIST_NAMES` في gen_plot). الخريطة مفيهاش حدود المجاورات: لو الرقم متكرر في كذا مجاورة في نفس الحي بيطلع خروج 3 + صورة مرقمة للاختيار، إلا لو المجاورة ليها نقطة في `city/mujawara.json` (بتتضاف من خرائط المجاورات الرسمية).
- الحي المتميز وبيت الوطن والبنفسج والأشجار: `build_pack/new_areas.py` (بعد `relabel.py`). البنفسج والأشجار مرقّمين على الخريطة من غير رقم المجاورة، فكل مجاورة متخزنة بحرف؛ لما الأرقام الرسمية تتعرف اكتبها في `GROUP_NAMES` وشغّل السكربت تاني. الحي المتميز بيتباع بحرف + رقم (مجاورة 1 و3): التحويل لرقم الخريطة في `city/plot_alias.json`.
- بعدها `build_pack/land_use.py` (خدمات وحدايق الحي المتميز 1 و3 و4 من خرايط البيع) ثم `build_pack/zone17.py` (بيت الوطن المنطقة 17: 17A من 1 لـ146، و17B من 1 لـ142). في الطلب: «بيت الوطن 17A».
- لو فيه كذا قطعة بنفس الرقم قريبة من اللوكيشن: الماكينة بتبعت لـ n8n `status=choose` ومعاها صورة خريطة مترقمة (`image`) و`choose`، والشخص يرد برقم الاختيار، والطلب يتبعت تاني ومعاه `choice`.
- حقول الطلب الاختيارية: `pin`، `district`، `mujawara`، `choice`، `landmarks` (أماكن يطلب الشخص إظهارها: `اسم|لينك جوجل ماب أو lat,lng; اسم|…`، اللينك المختصر بيتفك على ماكينة الرندر، وكود Plus زي CG5P+856 مقبول).
- الشوارع والمباني من OpenStreetMap/Overture بتبقى مزاحة 10–30 متر عن الخريطة الهندسية، فـ `gen_plot.py` بيحسب الإزاحة لكل قطعة ويطابقها على خطوط الخريطة (محتاج numpy + scipy، ولو مش موجودين بيكمل من غير تصحيح).
- الخدمات: من نصوص الـ DXF + Overture + `city/services_extra.json` (خدمات متسجلة باليد من خرايط المجاورات، لأن مجاورات كتير ملهاش أسماء خدمات في الـ DXF، زي الفردوس 1). بيتاخد أقرب واحد من كل نوع (مسجد، مدرسة، حضانة، صحة، تجاري…) لحد 5، وبعدهم أماكن `landmarks`.
- الكاميرا بتبص في اتجاه ثابت وقت الخدمات، الخط يطلع من القطعة للخدمة والكاميرا تمشي معاه وترجع، وفي الآخر لقطة واسعة بكل الخدمات ومسافاتها.
- بيانات المدينة (`city/*.json.gz`، 7 ميجا) متعملة مرة واحدة من `السادات كلوود.dxf` + Overture بسكربتات `scripts/plot/build_pack/`. المسار بيتغير بـ `CITY_DIR`.
- ربط الأرقام بالقطع: بعد أي إعادة بناء لـ `plots.json.gz` شغّل `inner_rings.py` وبعده `relabel.py` (بيقيس من وسط الرقم المكتوب مش من بداية الكتابة، وبيرجّع الأرقام اللي سقطت). قطعة ليها قيمة تامنة = 1 حدودها تقريبية.
- قبل أي تعديل في `gen_plot.py` أو `city/`: `python3 scripts/plot/check_plots.py` (محتاج shapely). بيتأكد إن تسلسل الأرقام كامل في كل المجاورات، وإن القطع المرجعية بنفس مساحتها.

- الشكل (خط الإنتاج): `look` = `classic` (واقعي سينمائي) | `model` (ماكيت) | `blueprint` (مخطط هندسي) | `flat` (كرتوني ملون) | `golden` (ذهبي كلاسيكي = الواقعي القديم، بيطلع لوحده في ربع القطع الواقعية عشان الفيديوهات ماتبقاش شبه بعضها). فاضي = كل قطعة ليها شكلها الثابت (`scripts/look.mjs`)، أو آخر شكل اتكتب في أي نص: «شكل الماكيت»، «شكل تاني». الألوان والعدسة في `src/auto/look.ts`، المباني في `lookScene.tsx`، الكروت والمقدمة في `kits.tsx`، ألوان الأرض في `PAL` جوه `gen_plot.py`.
- المدة: من خانة «مدة الفيديو» في الفورم أو «تعديل N: المدة 45 ثانية» (30 لـ 90 ثانية). «تلقائي» أو فاضي = 40 لـ 65 ثانية حسب مزايا القطعة. الفيديو القصير بيزور أهم الأماكن بس وبجمل أقصر، والباقي بيتكتب في القايمة الأخيرة. الاسكريبت أو الفويس بتاع الشخص مبيتقصش: الفيديو هو اللي بيطول (`scripts/duration.mjs`).
- اختيارات لكل طلب: `show_plot` / `show_area` = `no` بيخفوا رقم القطعة / اسم المنطقة من الفيديو (الدبوس بينزل مكانه برضه)، `intro` = `clouds` | `globe` | `night` (فاضي = بتتبدل).
- الرندر لازم يبقى `--concurrency=1` لكل عملية (لو عايز سرعة شغّل كذا عملية على أجزاء فريمات زي `RENDER_PROCS`). أكتر من 1 في نفس العملية بيطلع فريمات بترجع لورا (رعشة). `scripts/jitter_check.py video.mp4` بيكشفها.

## أحجام النشر
الفيديو الطولي (9:16) هو مقاس ريلز وتيك توك. بعد ما يتبعت، `scripts/sizes.mjs` بيعمل منه بـ ffmpeg نسخة بوست فيسبوك/إنستجرام 4:5 (1080×1350) من غير رندر
تاني ومن غير قص. بتتبعت على `aqo-video-done` بـ `status=size` و`size=feed` وبتتمسح من الماكينة. لو حصلت مشكلة هنا الفيديو الأصلي بيكون وصل خلاص.
محتاج `ffmpeg` كامل على الجهاز (بتاع Remotion ناقصه الفلاتر). تجربة: `node scripts/sizes.mjs video.mp4 out`.

## المخرج (حركة الكاميرا من الاسكريبت)
`scripts/director.mjs` بيقرا الكلام اللي بعد «||» في كل سطر من الاسكريبت (وخانة «وصف الإخراج» → `direction_b64`) ويكتب
`src/auto/shots.json` (حركة + سرعة + إضاءة + مؤثرات لكل جزء) و`src/auto/timing.json` (مدد الأجزاء). من غير أي ذكاء اصطناعي.
لو مفيش إخراج مكتوب، المخرج بيختار إحساس ووصفة مختلفة كل فيديو. `director=off` يرجّع الكاميرا القديمة.
القاموس: `node scripts/director.mjs --words`. تجربة خطة من غير رندر: `node scripts/director.mjs "<اسكريبت>" "<وصف الإخراج>" [seed]`.

## Picture engine v2 (`src/auto/engine/`)
The same facts, timing, voice and cards with a new world and a computed camera. `gen_plot.py --visual v2` = new world with the present camera, `--visual cinema` = new world, computed camera, light plan and merged transitions. `run-job.mjs` passes `cinema` for every look (`engineOf` in `scripts/look.mjs`) except `golden`, which is the earlier realistic picture: no `--visual`. If the new street data cannot be made for a plot, the job goes on with the earlier picture and says so with the video.

- `scripts/plot/env_maps.py`: works out from the city map where the asphalt, curbs, pavements, medians, land and green are, and writes them as two distance pictures (`public/auto/env_near.png`, `env_far.png`) with the curb line, the measured street in front of the facade and trees that stand off the road. Only what the map holds: no lamps, cars, gates or floor counts are made up.
- Speed (4 cores, no GPU): what costs is work per pixel on the ground. Four shadow samples, `WHEN()` for parts of a shader that are rarely needed (software rendering runs both sides of an «if»), nothing drawn twice, front to back, city and trees in squares of the map.
- `atmos.ts`: one sun, sky, haze and colour grade for every surface (`dress()`), so nothing in the picture has its own light. The sun stands where it really rises or sets in Sadat City, on the side that rakes the facade.
- `skin.ts`: what makes one style different from another, in the same world with the same facts and camera. `skinModel.ts` (basswood, board, moss, small lamps inside at the end; the macro-lens blur is in `kits.tsx`), `skinBlue.ts` (ink on blue paper; `realR()` in `stages.ts` says how far around the plot the drawing has turned into the real place, and the last picture is real everywhere), `skinToon.ts` (two tones of light, ink edges, clouds, lit windows at dusk). No skin = the realistic materials.
- `birds.tsx` and the cloud shade in `atmos.ts`: life that belongs to the air, not to the map. Nothing that could be taken for a fact about the land is added.
- `ground.tsx`: land, streets, curbs, paving and grass drawn in the shader from the distance pictures; sharp at any height. `buildings.ts`: the city in one mesh, on its own footprints and heights, windows with depth and glass; `trees.ts`: instanced, two levels of detail.
- `house.ts`, `stages.ts`: the illustrative house, sized from the plot and its front, inside its lines, built in steps (frame, walls, finish). It always carries «تصور معماري توضيحي».
- `cinema.ts` (what each part shows, from where, in which light), `fit.ts` (distance from the size of the subject and the 9:16 frame, a clear line of sight, `travel()` between far places), `outline.ts` and `marks.tsx` (edge and dimension lines), `number.ts` (area number, car).
- `node scripts/visual-trial.mjs <plot> --district "…"`: the present picture (A), `v2` (B) and `cinema` (C) of one plot side by side, with time and memory. `--only C,model,blueprint,flat` for the styles. `--stills 60,300` for single frames.
- `node scripts/check-engine.mjs <folder>`: run after `check_everywhere.py 1/1 <folder>`. Edge and front line equal the map, buildings and places not moved, house inside the land, camera above ground, outside buildings, without jumps, every style on plots of every area, house and number whole in the frame.

## Quality gates (part of every video)
- `scripts/plot/guards.py`: map rules used by `gen_plot.py`. A street or route line never crosses plots or doubles back, a road strip is never a services area, one distance text everywhere, at most 7 stops. What is left goes to `meta.qa` and to the person with the video; it never stops a render.
- `src/auto/safe.ts`: the part of the screen the social apps do not cover. Titles, cards, lists and the outro are placed from it and shrink to fit, in every style.
- `src/auto/Zone.tsx`: the services land is outlined and simple models of its services rise on it.
- `scripts/master.mjs`: last step of the job. -14 LUFS, bt709, 1080x1920, under 30 MB, then a check for black screen, length, sound and size. Falls back to the rendered file, and copies the picture or skips when the job is close to `JOB_MINUTES` (60).
- `scripts/check-look.mjs`: run before any change to the style words (`look.mjs`). People type ى for ي and ه for ة: fold the letters before comparing any Arabic word, never match raw text.
- `scripts/check-duration.mjs`: run before any change to the length words or the plan (`duration.mjs`). The planned length is the length of the file: `Root.tsx` and the sound both read `timing.json`.
- `scripts/plot/check_plots.py [filter]`: run before any change to the map pack or `gen_plot.py`.
- `scripts/plot/check_everywhere.py [part/parts] [folder]`: every fix tried on about 145 plots from every mujawara and district (drawn size, distances, markers, services and green, way to the main road, the words of old requests). Run with `check_plots.py`; then `node scripts/check-engine.mjs folder` and `node scripts/check-duration.mjs folder` tries every length on the same plots. A new fix adds its line here (see CLAUDE.md).
- `scripts/plot/build_pack/split_shared.py`: an outline that holds several numbers is divided, so a plot is drawn at its own size. Run after `relabel.py`.
- `src/auto/Sound.tsx`: all sound is rendered once for the whole video (`PlotSound`) and put on the joined picture parts.
- `splitPcm` in `scripts/voice.mjs`: cuts the voice into lines phrase by phrase; a doubtful cut tries the next voice model and is reported.
