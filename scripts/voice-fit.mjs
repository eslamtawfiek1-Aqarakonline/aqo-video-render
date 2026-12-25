// Fit the picture to the voice: once the voice clips exist and their real lengths are known, every part of the video gets the
// time its own line needs, so a line never runs into the next part (video 397: late lines pushed all the following ones back
// and the service cards no longer matched what was being said). The length of the whole video is set before (duration.mjs) and stays.
const LEAD = 0.3, TAIL = 0.15;        // seconds before / after a line inside its part
const GO = 1.35, BACK = 0.6;          // services: camera arrives after GO s, leaves BACK s before the end
const CARD = 0.08;                    // the service card starts CARD (fraction of its slot) before the arrival (VideoAuto SvcCard)
export const MAX_RATE = 1.15;         // a voice is never sped up more than this
// shortest length of every part (frames). A video under 40 s runs at a faster pace: VideoAuto brings its cards in earlier (paceOf)
export const minLen = (TM) => (TM.end / (TM.fps || 30) < 40
  ? {intro: 115, district: 50, plot: 55, numbers: 95, facade: 110, area: 60, service: 75, overview: 85}
  : {intro: 160, district: 80, plot: 90, numbers: 110, facade: 120, area: 90, service: 75, overview: 120});
const kind = (id) => (id.startsWith('service_') ? 'service' : id);

// camera/card timing inside a service slot of `len` seconds, as fractions
export function slotOf(len) {
  const go1 = Math.min(0.55, GO / len);
  return {go: [Math.min(0.06, 0.15 / len), go1], hold: Math.max(go1 + 0.12, 1 - BACK / len)};
}
// the voice says the service's name as its card shows up
export const serviceLead = (len) => Math.max(LEAD, (slotOf(len).go[1] - CARD) * len - 0.3);

// segs = timing sheet segments, secs = {part id: spoken seconds}. Returns the new timing + the common voice rate, or null
export function fitTiming(TM, segs, secs, maxRate = MAX_RATE) {
  const MIN = minLen(TM), fps = TM.fps || 30, parts = segs.filter((g) => g.id !== 'intro' && g.id !== 'outro');
  const start = Math.round(segs.find((g) => g.id === 'district').from * fps), total = TM.outro - start;
  const need = (id, rate) => {
    const s = (secs[id] || 0) / rate, k = kind(id);
    if (!s) return MIN[k];
    if (k !== 'service') return Math.max(MIN[k], Math.ceil((LEAD + s + TAIL) * fps));
    let L = MIN.service; while ((serviceLead(L / fps) + s + TAIL) * fps > L) L++;
    return L;
  };
  const sum = (rate) => parts.reduce((a, g) => a + need(g.id, rate), 0);
  let rate = 1; while (rate < maxRate && sum(rate) > total) rate = Math.min(maxRate, Math.round((rate + 0.01) * 100) / 100);
  if (sum(rate) > total) return null;
  // the time left over goes to the parts in proportion to what the director gave them
  const base = Object.fromEntries(parts.map((g) => [g.id, Math.round((g.to - g.from) * fps)]));
  const len = Object.fromEntries(parts.map((g) => [g.id, need(g.id, rate)]));
  const wish = parts.map((g) => Math.max(0, base[g.id] - len[g.id])), W = wish.reduce((a, b) => a + b, 0), left = total - sum(rate);
  parts.forEach((g, i) => { len[g.id] += Math.floor(W ? left * wish[i] / W : left / parts.length); });
  len.overview += total - Object.values(len).reduce((a, b) => a + b, 0);
  const T = {...TM};
  T.boxUp = start + len.district; T.numbers = T.boxUp + len.plot; T.orbit = T.numbers + len.numbers; T.junction = T.orbit + len.facade; T.routes = T.junction + len.area;
  T.plotIn = Math.round(start + (TM.plotIn - start) * (T.boxUp - start) / (TM.boxUp - start));
  const svc = parts.filter((g) => kind(g.id) === 'service').map((g) => len[g.id]);
  if (svc.length) { T.svc = svc; T.slots = svc.map((n) => slotOf(n / fps)); }
  T.overview = T.routes + svc.reduce((a, b) => a + b, 0);
  return {timing: T, rate};
}

// the director's shot list follows the new part lengths
export function refitShots(plan, segs, fps) {
  if (!plan?.parts?.length) return plan;
  const at = Object.fromEntries(segs.map((g) => [g.id, g]));
  return {...plan, parts: plan.parts.map((p) => (at[p.id] ? {...p, from: Math.round(at[p.id].from * fps), to: Math.round(at[p.id].to * fps)} : p))};
}

// ---------- expected length of a spoken line (Egyptian Arabic) ----------
const words = (n) => (n < 11 ? 1 : n < 100 ? (n % 10 && n > 20 ? 2.3 : 1.3) : n < 1000 ? 1.5 + (n % 100 ? words(n % 100) + 0.3 : 0) : 2 + (n % 1000 ? words(n % 1000) : 0));
export function spokenSeconds(text) {
  let s = 0;
  for (const m of String(text).matchAll(/\d+|[\u0621-\u064A]+/g)) s += /\d/.test(m[0]) ? words(Number(m[0])) * 0.42 : 0.12 + m[0].length * 0.062;
  return s + (String(text).match(/[،,.؛…]/g) || []).length * 0.22 + 0.15;
}
