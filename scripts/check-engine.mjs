// The new picture engine on real plots, without drawing anything: the plot's edge and lengths, where the buildings and places stand,
// and every camera position of the whole video.   node scripts/check-engine.mjs <folder of plot.json files made with --visual> [part of a name] [seconds]
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {planDuration} from './duration.mjs';
import {direct} from './director.mjs';
const esbuild = createRequire(createRequire(import.meta.url).resolve('@remotion/bundler'))('esbuild');
const data = {name: 'data', setup(b) {
  b.onResolve({filter: /\/(plot|timing|shots)\.json$/}, (a) => ({path: a.path.split('/').pop(), namespace: 'data'}));
  b.onLoad({filter: /.*/, namespace: 'data'}, (a) => ({contents: `module.exports=globalThis.DATA[${JSON.stringify(a.path.replace('.json', ''))}]`, loader: 'js'}));
}};
const src = `export * as map from './src/auto/mapAuto'; export * as tl from './src/auto/timelineAuto'; export * as house from './src/auto/engine/house'; export * as cinema from './src/auto/engine/cinema';
export * as fit from './src/auto/engine/fit'; export * as outline from './src/auto/engine/outline'; export * as stages from './src/auto/engine/stages'; export * as dir from './src/auto/director'; export {lightAt} from './src/auto/engine/atmos'; export {cityGeometry} from './src/auto/engine/buildings';`;
const built = await esbuild.build({stdin: {contents: src, resolveDir: process.cwd(), loader: 'ts'}, bundle: true, write: false, format: 'iife', globalName: 'E', platform: 'browser', plugins: [data], logLevel: 'error'});
const code = new vm.Script(built.outputFiles[0].text);

const pip = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const project = (p, q) => { // where a point lands on a 9:16 frame, -1..1
  const f = [0, 1, 2].map((i) => p.tgt[i] - p.pos[i]), L = Math.hypot(...f), d = f.map((v) => v / L), h = Math.hypot(d[0], d[2]) || 1e-6, r = [-d[2] / h, 0, d[0] / h], u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];
  const v = q.map((c, i) => c - p.pos[i]), z = v[0] * d[0] + v[1] * d[1] + v[2] * d[2], t = Math.tan((p.fov || 52) * Math.PI / 360); return {x: (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / z / t / (9 / 16), y: (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z / t, z};
};
let wrong = 0, seen = 0, high = 0; const hid = [];
const dir = process.argv[2], only = process.argv[3];
for (const x of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && (!only || f.includes(only)))) {
  const D = JSON.parse(fs.readFileSync(`${dir}/${x}`, 'utf8')), bad = []; if (!D.env) { console.log('FAIL', x, 'no street data'); wrong++; continue; }
  D.meta.visual = 'cinema'; D.meta.look = ['classic', 'model', 'blueprint', 'flat'][(seen >> 2) % 4]; seen++; // every style on plots of every area
  const real = {...D.meta, landmarks: D.landmarks}, r = planDuration({plot: real, want: Number(process.argv[4]) || [30, 45, 60, 90][seen % 4]});
  const plot = {...D, landmarks: r.plot.landmarks}; const {plan, timing} = direct({seed: 'check', plot, TM: r.timing});
  const ctx = vm.createContext({DATA: {plot, timing, shots: plan}, console, Float32Array, Uint8Array, performance}); let E;
  try { code.runInContext(ctx); E = vm.runInContext('E', ctx); } catch (e) { console.log('FAIL', x, 'engine:', e.message); wrong++; continue; }
  const {PLOT_PTS: P, BUILDINGS: B, LANDMARKS} = E.map, {T, camAt} = E.tl, H = E.house.HOUSE, W = E.house.toWorld;
  // the edge drawn on the land is the outline of the map, corner by corner; the measured lines have the written lengths
  E.outline.EDGE.forEach((s, i) => { const a = D.plot[i], b = D.plot[(i + 1) % D.plot.length]; if (Math.hypot(s[0] - a[0], s[2] + a[1], s[3] - b[0], s[5] + b[1]) > 0.02) bad.push(`edge ${i} moved`); });
  const len = (s) => Math.hypot(s[3] - s[0], s[5] - s[2]);
  if (P.length === 4) { const [a, b] = E.outline.DIMS.map((q) => len(q[0])); if (Math.abs(a - D.meta.front) > 0.35) bad.push(`front line ${a.toFixed(1)} m, written ${D.meta.front}`); void b; }
  // every building stands on its own footprint, at its own height
  const g = E.cityGeometry(B.slice(0, 40), E.map.PLOT.cx, E.map.PLOT.cz).attributes, pos = g.position.array, w = g.aW.array;
  B.slice(0, 40).forEach((b, i) => { const q = D.buildings[i]; if (q.p.some((c, k) => Math.hypot(c[0] - b.p[k][0], c[1] + b.p[k][1]) > 0.01) || q.h !== b.h) bad.push('a building moved'); });
  const xs = B.slice(0, 40).flatMap((b) => b.p.map((c) => c[0])), far = 1.3; let out = 0; for (let i = 0; i < pos.length; i += 3) if (w[i / 3 * 4 + 3] < 0.5 && (pos[i] < Math.min(...xs) - far || pos[i] > Math.max(...xs) + far)) out++; if (out) bad.push('walls away from their footprint');
  for (const l of LANDMARKS) if (l.key !== 'zone' && Math.abs(Math.hypot(l.x, l.z) - l.m) > 90) bad.push(`${l.name}: marker ${Math.round(Math.hypot(l.x, l.z))} m away, written ${l.m}`);
  // the illustrative house stays inside the land
  for (const [a, b] of [[H.x0, H.z0], [H.x1, H.z0], [H.x1, H.z1], [H.x0, H.z1]]) { const q = W(a, b); if (!pip(q[0], q[1], P)) { bad.push('the house leaves the plot'); break; } }
  const hp = E.house.houseGeometry().attributes.position.array, grow = (q) => [E.map.PLOT.cx + (q[0] - E.map.PLOT.cx) * 0.97, E.map.PLOT.cz + (q[1] - E.map.PLOT.cz) * 0.97];
  for (let i = 0; i < hp.length; i += 3) if (hp[i + 1] < 0.25 && !pip(...grow(W(hp[i], hp[i + 2])), P)) { bad.push('the fence or the paving leaves the plot'); break; }
  if (H.w < 3 || H.d < 3) bad.push(`house ${H.w.toFixed(1)} x ${H.d.toFixed(1)} m`);
  if (E.cinema.SUN_AZ == null || E.lightAt({D: 0.6, N: 0, az: E.cinema.SUN_AZ}).dir.y < 0.1) bad.push('the sun is not up');
  // (a half-minute video has two seconds to leave the land and under two to reach a place 6 km away, so it may go faster)
  // the camera: above the ground, out of the buildings, no jumps, the subject in the frame when it matters
  let prev = null, inside = 0, jump = 0; const near = B.filter((b) => Math.hypot(b.p[0][0] - P[0][0], b.p[0][1] - P[0][1]) < 700);
  for (let f = 0; f < T.end; f += 1) { const p = camAt(f); if (![...p.pos, ...p.tgt].every(Number.isFinite)) { bad.push(`frame ${f}: no camera`); break; }
    if (p.pos[1] < 1.5) bad.push(`frame ${f}: camera at ${p.pos[1].toFixed(1)} m`);
    if (p.pos[1] < 30 && near.some((b) => p.pos[1] < b.h + 0.5 && pip(p.pos[0], p.pos[2], b.p))) inside++;
    const d = Math.hypot(...p.pos.map((v, i) => v - p.tgt[i])); if (prev) jump = Math.max(jump, Math.hypot(...p.pos.map((v, i) => v - prev[i])) / d); prev = p.pos; }
  if (inside) bad.push(`camera inside a building for ${inside} frames`); if (jump > (T.end <= 900 && LANDMARKS.some((l) => l.m > 2500) ? 0.16 : T.end <= 900 ? 0.11 : 0.085)) bad.push(`camera jumps ${(jump * 100).toFixed(1)} % of its distance in a frame`);
  const hs = [[H.x0, H.z0], [H.x1, H.z0], [H.x1, H.z1], [H.x0, H.z1]].flatMap(([a, b]) => { const q = W(a, b); return [[q[0], 0, q[1]], [q[0], H.h, q[1]]]; });
  const F = Math.round(T.orbit + (T.junction - T.orbit) * 0.62); for (const f of [F, T.junction - 4]) { const q = hs.map((c) => project(camAt(f), c)); if (E.stages.houseGrow(f) < 0.99) bad.push('the house is not finished in time'); if (q.some((c) => c.z < 0 || Math.abs(c.x) > 1 || Math.abs(c.y) > 0.82)) bad.push(`frame ${f}: the house is cut`); }
  { const q = P.map((c) => project(camAt(T.numbers - 20), [c[0], 0, c[1]])); if (q.some((c) => c.z < 0 || Math.abs(c.x) > 1 || Math.abs(c.y) > 0.9)) bad.push('the land is cut while its edge is drawn'); }
  { const f = T.numbers + 60 < T.orbit ? T.numbers + 60 : T.orbit - 5, p = camAt(f), F0 = E.map.FACE; const v = [p.pos[0] - E.map.PLOT.cx, p.pos[2] - E.map.PLOT.cz], a = Math.acos((v[0] * F0[0] + v[1] * F0[1]) / Math.hypot(...v)) * 180 / Math.PI; if (a > 25) bad.push(`area number seen from ${Math.round(a)}° aside`); }
  if (D.meta.look === 'blueprint') { // the drawing is real wherever the house stands, and everywhere in the last picture
    const far = Math.max(...hs.map((c) => Math.hypot(c[0] - E.map.PLOT.cx, c[2] - E.map.PLOT.cz))); for (let f = T.orbit; f < T.routes; f += 3) if (E.stages.houseGrow(f) > 0.001 && E.stages.realR(f) < far + 1) { bad.push(`frame ${f}: the house stands outside the real part`); break; }
    if (E.stages.realR(T.orbit - 8) || E.stages.realR(T.outro) < 3300) bad.push('the sheet does not open at the right time'); }
  else if (E.stages.realR(T.outro)) bad.push('only the sheet turns real');
  const h = E.cinema.REPORT; hid.push(h.hidden); if (h.street.pitch > 0.06) high++;
  if (bad.length) { wrong++; console.log('FAIL', x, [...new Set(bad)].slice(0, 6).join(' | ')); }
}
hid.sort((a, b) => a - b);
console.log(`engine: ${seen} plots, ${wrong} wrong; house hidden behind something: median ${Math.round((hid[hid.length >> 1] || 0) * 100)} %, worst ${Math.round((hid.at(-1) || 0) * 100)} %; street view raised over an obstacle on ${high}`);
process.exit(wrong || !seen ? 1 : 0);
