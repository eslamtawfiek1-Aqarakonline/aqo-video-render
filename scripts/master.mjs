// Last step of every video, for every production line: fixes sound level, colours and size, then checks the file like a viewer would.
//   sound   -14 LUFS / peaks under -1.5 dB (the level the social apps play at, so the video is not quieter than its neighbours)
//   picture 1080x1920, standard bt709 colours (phones show the same colours we saw), moov at the front (starts at once)
// Nothing here may cost the person the video: any failure returns the rendered file untouched with a note.
// Try it alone: node scripts/master.mjs video.mp4 out.mp4 [seconds]
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const LUFS = -14, PEAK = -1.5, MAX_MB = 27; // the project chat takes files up to about 30 MB
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, {encoding: 'utf8', maxBuffer: 64 << 20});
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd}: ${String(r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 300)}`);
  return r.stdout + r.stderr;
};
export function probe(file) {
  const j = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {encoding: 'utf8'}).stdout || '{}');
  const v = (j.streams || []).find((s) => s.codec_type === 'video'), a = (j.streams || []).find((s) => s.codec_type === 'audio');
  return {v, a, dur: Number(j.format?.duration || 0), mb: fs.statSync(file).size / 1e6};
}
// integrated loudness and true peak, optionally after a filter chain
export function loudness(file, filter = '') {
  const o = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', [filter, 'ebur128=peak=true:framelog=quiet'].filter(Boolean).join(','), '-f', 'null', '-']);
  const s = o.slice(o.lastIndexOf('Summary:'));
  const n = (re) => { const m = s.match(re); return m ? Number(m[1]) : NaN; };
  return {i: n(/I:\s+(-?[\d.]+) LUFS/), peak: n(/Peak:\s+(-?[\d.]+) dBFS/)};
}
const chain = (gain) => `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${Math.pow(10, (PEAK - 0.3) / 20).toFixed(4)}:attack=5:release=80:level=false,aresample=48000`;
function audioFilter(file) {
  const m = loudness(file);
  if (!(m.i > -50)) return ''; // silent file: nothing to level (the check below reports it)
  // the limiter takes a little loudness back: measure once more and top it up
  let gain = Math.min(15, LUFS - m.i);
  const again = loudness(file, chain(gain));
  if (Number.isFinite(again.i)) gain = Math.min(16, gain + Math.max(-2, Math.min(2, LUFS - again.i)));
  return chain(gain);
}

// fast = the job is close to its time limit: only the sound is fixed, the picture is copied
export function master(input, output, {fast = false} = {}) {
  const p = probe(input);
  if (!p.v) throw new Error('no video stream');
  let af = '';
  if (p.a) try { af = audioFilter(input); } catch (e) { console.log('sound level skipped:', e.message); }
  const audio = p.a ? [...(af ? ['-af', af] : []), '-c:a', 'aac', '-b:a', '160k', '-ar', '48000'] : [];
  const picture = fast ? ['-c:v', 'copy'] : (() => {
    const full = p.v.color_range === 'pc' || /^yuvj/.test(p.v.pix_fmt || ''), m709 = p.v.color_space === 'bt709';
    const kbps = Math.min(5000, Math.floor((MAX_MB * 8000) / Math.max(1, p.dur)) - 170);
    return ['-vf', `scale=1080:1920:flags=lanczos:in_range=${full ? 'full' : 'tv'}:in_color_matrix=${m709 ? 'bt709' : 'bt601'}:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1`,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-g', '60',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  })();
  run('ffmpeg', ['-v', 'error', '-y', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', ...picture, ...audio, '-movflags', '+faststart', output]);
  const q = probe(output);
  if (!q.v || Math.abs(q.dur - p.dur) > 0.5) throw new Error(`mastered file is not complete (${q.dur} s of ${p.dur} s)`);
  return output;
}

// what a viewer would complain about, in plain words. [] = nothing. Never stops a delivery.
export function inspect(file, {seconds = 0} = {}) {
  const out = [], p = probe(file);
  if (!p.v) return ['ملف الفيديو مافيهوش صورة'];
  if (seconds && Math.abs(p.dur - seconds) > 0.7) out.push(`مدة الفيديو ${p.dur.toFixed(1)} ثانية والمفروض ${seconds}`);
  if (p.mb > 49) out.push(`حجم الفيديو ${p.mb.toFixed(0)} ميجا، أكبر من حد تليجرام`);
  const b = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-an', '-vf', 'scale=180:-2,blackdetect=d=0.4:pix_th=0.08:pic_th=0.985', '-f', 'null', '-']);
  for (const m of b.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)) out.push(`شاشة سودا من الثانية ${Number(m[1]).toFixed(1)} لـ ${Number(m[2]).toFixed(1)}`);
  if (!p.a) out.push('الفيديو من غير صوت');
  else {
    const l = loudness(file);
    if (!(l.i > -40)) out.push('الصوت صامت تقريباً');
    else if (Math.abs(l.i - LUFS) > 2) out.push(`مستوى الصوت ${l.i} والمفروض حوالي ${LUFS}`);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , a, b, s] = process.argv;
  console.log(loudness(a), inspect(a, {seconds: Number(s || 0)}));
  master(a, b); const p = probe(b);
  console.log(loudness(b), inspect(b, {seconds: Number(s || 0)}), p.mb.toFixed(1) + ' MB', p.v.width, p.v.height, p.v.pix_fmt, p.v.color_space, p.v.color_range);
}
