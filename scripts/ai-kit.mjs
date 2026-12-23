// «نص أوتوماتيك» line: the three AI clips of a plot. The factory renders 3 clean start images of the real plot (comp PlotStill)
// and writes one English prompt for each; Islam turns them into clips in Google Flow / Gemini and sends them back to the bot.
const STYLES = [
  'a modern two-storey white villa with large glass windows and warm wood accents',
  'an elegant two-storey villa in light natural stone with arched windows and a roof terrace',
  'a contemporary two-storey villa with cream walls, dark metal frames and long horizontal balconies',
  'a luxury two-storey villa mixing beige stone and white plaster, with tall glass and hanging greenery',
];
const DAY_MOVES = ['slow push-in toward the plot', 'slow descending crane toward the plot', 'gentle sideways glide past the plot'];
const VILLA_MOVES = ['the camera slowly orbits the villa', 'the camera slowly pushes in toward the entrance', 'the camera slowly rises to reveal the garden and roof'];
const NIGHT_MOVES = ['the camera slowly rises and pulls back', 'the camera glides forward above the main street', 'the camera slowly arcs around the glowing plot'];
const KEEP = 'Keep the same streets, plot position and camera angle as the start image. Smooth and steady, no shake, no text, no letters, no numbers, no logos, no people.';

// same plot -> same look every time; different plots -> different villa and camera moves
export function kitShots(plotData) {
  const m = plotData.meta || {}, n = Number(String(m.plot).replace(/\D/g, '')) || 0, pick = (a, k) => a[(n + k) % a.length];
  const where = m.corner ? 'an empty corner land plot where two paved streets meet' : 'an empty rectangular land plot beside a paved street';
  const garden = m.garden || (plotData.garden || []).length > 3 ? ', with a private side garden' : '';
  return [
    {n: 1, title: '☀️ الأرض بالنهار', prompt: `Photorealistic cinematic drone shot of ${where} in a new desert city in Egypt, clean sand, small green trees along the streets, bright morning sun, ${pick(DAY_MOVES, 0)}. ${KEEP}`},
    {n: 2, title: '🏡 الفيلا على القطعة', prompt: `Photorealistic architectural film: ${pick(STYLES, 0)} on ${m.corner ? 'a corner plot' : 'its plot'}${garden}, landscaped front yard, golden hour, warm interior lights turn on, ${pick(VILLA_MOVES, 1)}. ${KEEP}`},
    {n: 3, title: '🌙 المنطقة بالليل', prompt: `Photorealistic aerial night shot over a modern planned city in Egypt, warm street lights, a few cars moving with soft light trails, one land plot marked by a glowing golden box, blue and gold colours, ${pick(NIGHT_MOVES, 2)}. ${KEEP}`},
  ];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Telegram caption (HTML, max 1024 characters). The bot reads «قطعة N — مقطع K» from it when he replies with the clip.
export const kitCaption = (plot, s) => `🎞️ قطعة ${esc(plot)} — مقطع ${s.n}: ${s.title}\n\nاضغط على الأمر عشان تنسخه:\n<code>${esc(s.prompt)}</code>\n\n↩️ ابعت الفيديو رد على الصورة دي.`;
