# AQO Industrial — Precision in Motion

A separate line for industrial property: land, factories, hangars, warehouses, small units, workshops, offices in industrial areas, mixed
use. It uses the factory's own engine (Remotion + Three.js + the city map) and nothing from outside: no video service, no paid API, no
Blender at render time. The only request to the network is the voice, the same free Google AI Studio voice as the land line. Status: **trial branch, not connected to run-job, the bot or the form.** The land line does not import a file from here.

```
node scripts/industrial/make.mjs scripts/industrial/samples/factory.json --out out/industrial   # one film: map → photos → director → picture → sound → master → storyboard
node scripts/industrial/make.mjs request.txt …                                                 # the same from the text the form page copies
node scripts/industrial/make.mjs … --stills 60,300,900                                          # only pictures
python3 scripts/industrial/check_sites.py out/sites 15 && node scripts/industrial/check.mjs out/sites   # quality gate, about a minute
node scripts/industrial/form.mjs out/form.html                                                  # the request form, made from fields.mjs
```

| Part | File |
|---|---|
| Identity: colours, type | `src/industrial/identity.ts` |
| Kinds of property, questions, «فيديو صناعي» words | `scripts/industrial/fields.mjs` |
| Industrial Scene Director: levels 1–4, tiers, choice and order of scenes | `scripts/industrial/director.mjs` |
| Site from the city map (plot number, pin or outline) | `scripts/industrial/site.py` |
| The real way from the main road: `ROUTE` from the map's own streets, or from `location.route_from` | `scripts/industrial/site.py` |
| The words said in every scene, and scenes that stretch to them (pure) | `scripts/industrial/words.mjs` |
| Voice: Google AI Studio through `scripts/voice.mjs`, or a cleaned recording laid on the scenes | `scripts/industrial/voice.mjs` |
| Request form page | `scripts/industrial/form.html`, `form.mjs` |
| Client photos: upright, sRGB, gentle levels, refuses small or blurred ones | `scripts/industrial/photos.py` |
| Buildings: one builder, presets, district, yard | `src/industrial/assets/` |
| Materials at true scale, one shader | `src/industrial/materials/surface.ts` |
| Light: daylight, golden, overcast, interior, night | `src/industrial/light.ts` |
| Camera: computed from land, building and frame | `src/industrial/stage/camera.ts` |
| Transitions and state of every frame | `src/industrial/stage/rig.ts` |
| Boundary, measured lines, way to the main road | `src/industrial/stage/Marks.tsx` |
| Titles, cards, labels, photos, last screen | `src/industrial/ui/` |
| Sounds made here | `scripts/industrial/sfx.py` |

What may be shown:
- A fact that is empty, «مش متأكد», impossible or contradicts another is left out and named in the notes.
- `building.volumes` needs `building.source` (a drawing). With sizes only, the building is a plain volume with «كتلة توضيحية». Empty land has no building unless `concept` is yes, then «تصور معماري توضيحي».
- Level 1 map, 2 + building, 3 + real photos, 4 drawing + photos outside and inside + heights. Inside is modelled only with `building.interior`.
- `"demo": true` writes DEMO on every frame and never calls a stand-in a real photo. The pictures in `samples/photos` were made in Blender for the trial.

To add: a property type = a line in `TYPES` and an order in `PLAN`; a building = a preset in `assets/presets.ts`; a scene = a camera case in `camera.ts` and its words in `director.mjs`.

Show and hide: `hide: ["plot", "place", "power"]` takes an answer out of the picture and out of the voice; it still helps to build the scene.
`price` and `pay` are hidden until they are in `show`. In a text request a hidden answer ends with «(مخفي)».

Voice (`voice` in the property file):
- `{"mode": "auto", "gender": "female"}`: the factory writes a line per scene from what the scene shows. `{"mode": "script", "script": "…"}`: the
  person's text, a line per scene, «-» for none, `12: …` for a second, or one paragraph that is shared out.
- `{"mode": "file", "file": "note.ogg", "from": 0, "script": "…"}`: a recording. Silence at both ends goes, noise and level are treated, long
  pauses are shortened, scenes change on the pauses; with the text, each sentence goes to its scene. `{"mode": "music"}`: no voice.
- `music: {"file": "…"}` in the property file replaces the score. The music goes down under the words and comes back.
- It needs `GEMINI_API_KEY` (or edge-tts as the spare). Without them the film comes out with music and a note.

## From Telegram (trial wiring, on this branch only)

`form.built.html` (made by `node scripts/industrial/form.mjs scripts/industrial/form.built.html <n8n address>`; rebuild it after any change of `form.html` or `fields.mjs`) is served by the n8n workflow «AQO · فيديو · 4 · الخط الصناعي». The request text is kept in the bot's table with its number; the files stay on Telegram. The bot starts CircleCI on this branch with `industrial: <number>` only, and `job.mjs` fetches the request, makes the film and sends it back. An edit («تعديل صناعي 3: السعر: …», «إخفاء السعر») is a line added under the request: the last line about a box wins. `industrial` is 0 for the land line, which runs exactly as before.

## Plot numbers and zones

A plot number belongs to one plot inside one industrial zone and repeats between zones, so `site.py` looks it up in the zone the request names (`zones.py`), never in another.
The numbers and outlines of zones 1 to 8 and the warehouses strip are in `city/industrial.json.gz`, read from the master drawing by `scripts/plot/build_pack/industrial_zones.py <master.dxf>`.
`python3 scripts/industrial/check_zones.py` tries every zone and every number (about 25 s). A number the drawing writes on several shapes is settled by the written land area, or asked about.

**Activity and links.** `use` («نوع النشاط الصناعي») is asked first and must be filled in the form; it stands on the first scene, the last one and the closing screen, and is said once at the start (hidden with «إخفاء نوع النشاط»). A request without it still renders, with a note. `zones.py: coords()` reads every form of a Google Maps place; a start of the way in that is off the street moves to the nearest street within 120 m, else the person is told why there is no way.
