# AQO Industrial — Precision in Motion

A separate line for industrial property: land, factories, hangars, warehouses, small units, workshops, offices in industrial areas, mixed
use. It uses the factory's own engine (Remotion + Three.js + the city map) and nothing from outside: no video service, no paid API, no
Blender at render time. Status: **trial branch, not connected to run-job, the bot or the form.** The land line does not import a file from here.

```
node scripts/industrial/make.mjs scripts/industrial/samples/factory.json --out out/industrial   # one film: map → photos → director → picture → sound → master → storyboard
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
