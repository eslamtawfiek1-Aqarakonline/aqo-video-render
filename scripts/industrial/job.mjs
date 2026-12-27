// One industrial request on the render machine: fetch it from n8n by its number -> photos, voice and plan -> make.mjs -> the film back to the bot.
//   INDUSTRIAL_ID=3 RENDER_KEY=… node scripts/industrial/job.mjs
// The number is all that comes through CircleCI; the words of the request never touch a shell. A problem always reaches the person as a message.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {readRequest} from './fields.mjs';
const BASE = (process.env.N8N_BASE || 'https://n8n.srv1958282.hstgr.cloud').replace(/\/$/, ''), KEY = process.env.RENDER_KEY || '', id = Number(process.env.INDUSTRIAL_ID), dir = path.resolve('out/request'), headers = {'x-render-key': KEY};
export const PHOTOS = {photos_out: 'exterior', photos_in: 'interior', photos_detail: 'detail', photos_land: 'land'};
// request {id, text, files: [{k, file, name}]} -> property file for make.mjs
export function propertyFrom({id, text, files = []}) {
  const P = readRequest(text), of = (k) => files.filter((f) => f.k === k && f.file), voice = of('voice_file').at(-1), music = of('music_file').at(-1), notes = [];
  if (P.unknown.length) notes.push('سطور مافهمتهاش: ' + P.unknown.slice(0, 3).map((x) => `«${x.slice(0, 40)}»`).join('، '));
  if (of('plan').length) notes.push('المخطط وصل، بس المصنع لسه مش بيقراه لوحده: المبنى طالع بالمقاسات المكتوبة');
  return {property: {...P, id: `industrial-${id}`, photos: Object.entries(PHOTOS).flatMap(([k, kind]) => of(k).map((f) => ({file: f.file, kind}))), voice: {...P.voice, ...(voice ? {file: voice.file, mode: P.voice.mode === 'music' ? 'music' : 'file'} : {})}, ...(music ? {music: {file: music.file}} : {})}, notes};
}
export function caption(property, report, notes) {
  const v = report.voice || {}, said = v.engine ? `🎙️ الصوت: ${v.engine}` : '🎙️ موسيقى بس';
  return [`🏭 صناعي ${property.id.split('-').pop()} – ${property.name || property.place || ''}`.replace(/ – $/, ''), `⏱️ ${Math.round(report.seconds)} ثانية`, said, ...[...notes, ...(report.notes || []), ...(report.check || [])].map((n) => '⚠️ ' + String(n).replace(/^⚠️\s*/, ''))].join('\n').slice(0, 1000);
}
async function done(fields, file) {
  const fd = new FormData(); for (const [k, v] of Object.entries({id, ...fields})) fd.append(k, String(v)); if (file) fd.append('video', new Blob([fs.readFileSync(file)], {type: 'video/mp4'}), `AQO_industrial_${id}.mp4`);
  for (let n = 1; ; n++) { try { const r = await fetch(`${BASE}/webhook/aqo-industrial-done`, {method: 'POST', headers, body: fd}); console.log('n8n:', r.status); if (r.ok) return; throw new Error('n8n ' + r.status); } catch (e) { if (n >= 3) throw e; await new Promise((ok) => setTimeout(ok, n * 5000)); } }
}
if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('industrial', 'job.mjs'))) try {
  if (!(id > 0) || !KEY) throw new Error('رقم الطلب أو مفتاح الربط ناقص'); fs.rmSync(dir, {recursive: true, force: true}); fs.mkdirSync(dir, {recursive: true});
  const r = await fetch(`${BASE}/webhook/aqo-industrial-request?id=${id}`, {headers}); if (!r.ok) throw new Error(`الطلب مااتقراش من البوت (${r.status})`); const q = await r.json(); if (!q?.text) throw new Error(`مفيش طلب صناعي رقم ${id}`);
  const lost = []; for (const [i, f] of (q.files || []).entries()) try {
    const g = await fetch(`${BASE}/webhook/aqo-video-file?file_id=${encodeURIComponent(f.file_id)}`, {headers}); if (!g.ok) throw new Error(g.status); const b = Buffer.from(await g.arrayBuffer()); if (b.length < 1000) throw new Error('فاضي');
    f.file = `f${i}${(path.extname(f.name || '').match(/^\.\w{2,4}$/) || [''])[0]}`; fs.writeFileSync(path.join(dir, f.file), b); } catch (e) { console.log('file', i, e.message); lost.push(f.name || f.k); }
  const {property, notes} = propertyFrom({...q, id}); if (lost.length) notes.push(`ملفات مانزلتش من تليجرام: ${lost.slice(0, 3).join('، ')}. ابعتها تاني`); const pf = path.join(dir, 'property.json'); fs.writeFileSync(pf, JSON.stringify(property, null, 1));
  let log = ''; const code = await new Promise((ok) => { const c = spawn('node', ['scripts/industrial/make.mjs', pf, '--out', 'out/industrial']); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { log = (log + d).slice(-20000); process.stdout.write(d); }); const beat = setInterval(() => console.log('…', Math.round(process.uptime() / 60), 'min'), 240000); c.on('close', (k) => { clearInterval(beat); ok(k); }); }); // CircleCI stops a step that stays silent for 45 minutes
  const out = path.resolve('out/industrial', property.id);
  if (code !== 0) throw new Error(/[\u0621-\u064A]{3}.*/.exec(log.split('\n').findLast((l) => /error|خطأ|مش|لازم/i.test(l) && /[\u0621-\u064A]{3}/.test(l)) || '')?.[0] || log.trim().split('\n').filter((l) => !/^\s+at /.test(l)).slice(-3).join(' | '));
  const report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')), said = path.join(out, 'commentary.txt');
  await done({status: 'ok', caption: caption(property, report, notes), commentary: fs.existsSync(said) ? fs.readFileSync(said, 'utf8').slice(0, 3500) : ''}, path.join(out, property.id + '.mp4'));
} catch (e) { console.error(e); await done({status: 'error', error: String(e.message || e).slice(0, 600)}).catch(() => {}); process.exit(1); }
