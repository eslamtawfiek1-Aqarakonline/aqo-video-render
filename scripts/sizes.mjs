// Publishing sizes made from the finished vertical video (no second 3D render):
//   wide = 16:9 1920x1080 (YouTube), feed = 4:5 1080x1350 (Facebook / Instagram feed)
// The whole vertical picture is kept (nothing cropped, all text stays readable) over a blurred copy of itself.
// The 16:9 one also gets side panels (plot facts, logo, phones) from the WidePanel still.
// Try it alone: node scripts/sizes.mjs video.mp4 [outDir]
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export const SIZES = {
  wide: {w: 1920, h: 1080, name: 'youtube_16x9'},
  feed: {w: 1080, h: 1350, name: 'facebook_4x5'},
};
const MAX_MB = 45; // Telegram bots can send files up to 50 MB

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, {encoding: 'utf8', maxBuffer: 64 << 20});
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ').slice(0, 400)}`);
  return r.stdout;
};

// the facts beside the 16:9 video; the person's show_plot / show_area choices are respected
export function factsFrom(meta) {
  if (!meta) return {};
  const showArea = meta.show_area !== false, d = String(meta.district || '');
  return {
    title: meta.show_plot !== false && meta.plot ? `قطعة ${meta.plot}` : '',
    area: meta.area ? `${Number(meta.area).toLocaleString('en-US')} م²` : '',
    dims: meta.front > 0 && meta.depth > 0 ? `${Math.round(meta.front)} × ${Math.round(meta.depth)} م` : '',
    facade: String(meta.facade || ''),
    district: showArea && d ? (/^(حي|منطقة|مجاورة)/.test(d) ? d : `حي ${d}`) : '',
  };
}

export function makeSizes(video, {facts = {}, phones, outDir = 'out', renderFlags = []} = {}) {
  fs.mkdirSync(outDir, {recursive: true});
  const props = path.join(outDir, 'panel-props.json'), panel = path.join(outDir, 'panel.png');
  fs.writeFileSync(props, JSON.stringify({facts, ...(phones ? {phones} : {})}));
  run('npx', ['remotion', 'still', 'src/index.ts', 'WidePanel', panel, '--image-format=png', `--props=${props}`, ...renderFlags]);
  const secs = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]));
  const kbps = Math.min(4000, Math.floor((MAX_MB * 8000) / Math.max(1, secs)) - 160);
  const bg = (w, h) => `scale=${w / 8}:${h / 8 % 2 ? h / 8 + 1 : h / 8}:force_original_aspect_ratio=increase,crop=${Math.floor(w / 16) * 2}:${Math.floor(h / 16) * 2},gblur=sigma=5,colorchannelmixer=rr=0.5:gg=0.5:bb=0.5,scale=${w}:${h},setsar=1`;
  const {wide: W, feed: F} = SIZES;
  const filter = [
    '[0:v]split=4[a][b][c][d]',
    `[a]${bg(W.w, W.h)}[bw]`, `[b]scale=-2:${W.h}:flags=lanczos,setsar=1[vw]`,
    '[bw][vw]overlay=(W-w)/2:0[ow]', '[ow][1:v]overlay=0:0,format=yuv420p[wide]',
    `[c]${bg(F.w, F.h)}[bf]`, `[d]scale=-2:${F.h}:flags=lanczos,setsar=1[vf]`,
    '[bf][vf]overlay=(W-w)/2:0,format=yuv420p[feed]',
  ].join(';');
  const enc = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '25', '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-c:a', 'copy', '-movflags', '+faststart'];
  const base = path.basename(video, '.mp4');
  const files = Object.entries(SIZES).map(([size, s]) => ({size, file: path.join(outDir, `${base}_${s.name}.mp4`)}));
  run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-i', panel, '-filter_complex', filter,
    ...files.flatMap(({size, file}) => ['-map', `[${size}]`, '-map', '0:a?', ...enc, file])]);
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const meta = JSON.parse(fs.readFileSync('src/auto/plot.json', 'utf8')).meta;
  console.log(makeSizes(process.argv[2], {facts: factsFrom(meta), outDir: process.argv[3] || 'out', renderFlags: process.env.CHROME_BIN ? ['--browser-executable=' + process.env.CHROME_BIN, '--gl=' + (process.env.REMOTION_GL || 'swangle')] : ['--chrome-mode=chrome-for-testing']}));
}
