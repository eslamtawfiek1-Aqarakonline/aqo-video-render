// Publishing size made from the finished vertical video (no second 3D render):
//   feed = 4:5 1080x1350 (Facebook / Instagram post). The 9:16 video itself is the Reels / TikTok size.
// The whole vertical picture is kept (nothing cropped, all text stays readable) over a blurred copy of itself.
// Try it alone: node scripts/sizes.mjs video.mp4 [outDir]
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const W = 1080, H = 1350;
const MAX_MB = 45; // Telegram bots can send files up to 50 MB

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, {encoding: 'utf8', maxBuffer: 64 << 20});
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ').slice(0, 400)}`);
  return r.stdout;
};

export function makeSizes(video, outDir = 'out') {
  fs.mkdirSync(outDir, {recursive: true});
  const secs = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]));
  const kbps = Math.min(4000, Math.floor((MAX_MB * 8000) / Math.max(1, secs)) - 160);
  const filter = [
    '[0:v]split[a][b]',
    `[a]scale=136:170:force_original_aspect_ratio=increase,crop=134:168,gblur=sigma=5,colorchannelmixer=rr=0.5:gg=0.5:bb=0.5,scale=${W}:${H},setsar=1[bg]`,
    `[b]scale=-2:${H}:flags=lanczos,setsar=1[v]`,
    '[bg][v]overlay=(W-w)/2:0,format=yuv420p[feed]',
  ].join(';');
  const file = path.join(outDir, `${path.basename(video, '.mp4')}_facebook_4x5.mp4`);
  run('ffmpeg', ['-v', 'error', '-y', '-i', video, '-filter_complex', filter, '-map', '[feed]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'fast', '-crf', '25',
    '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-c:a', 'copy', '-movflags', '+faststart', file]);
  return [{size: 'feed', file}];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(makeSizes(process.argv[2], process.argv[3]));
