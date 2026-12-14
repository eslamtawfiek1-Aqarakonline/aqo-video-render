// Small render service for a self-hosted server (e.g. Hostinger next to n8n).
// POST /render  (header x-render-key) body = same JSON as the GitHub client_payload.
// Jobs run one at a time; the result goes back to n8n's aqo-video-done webhook.
import http from 'node:http';
import fs from 'node:fs';
import {spawn} from 'node:child_process';

const KEY = process.env.RENDER_KEY || '';
const PORT = Number(process.env.PORT || 8080);
const queue = [];
let busy = false;

function next() {
  if (busy || !queue.length) return;
  busy = true;
  const job = queue.shift();
  const ev = `/tmp/job-${Date.now()}.json`;
  fs.writeFileSync(ev, JSON.stringify({client_payload: job}));
  const p = spawn('node', ['scripts/run-job.mjs'], {stdio: 'inherit', env: {...process.env, GITHUB_EVENT_PATH: ev}});
  p.on('exit', (code) => { console.log('job', job.job_id, 'exit', code); fs.rmSync(ev, {force: true}); fs.rmSync('out', {recursive: true, force: true}); busy = false; next(); });
}

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') { res.end(JSON.stringify({ok: true, busy, queued: queue.length})); return; }
  if (req.method !== 'POST' || req.url !== '/render') { res.statusCode = 404; res.end(); return; }
  if (!KEY || req.headers['x-render-key'] !== KEY) { res.statusCode = 403; res.end('forbidden'); return; }
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 1e5) req.destroy(); });
  req.on('end', () => {
    try {
      const job = JSON.parse(body);
      queue.push(job);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({accepted: true, position: queue.length + (busy ? 1 : 0)}));
      next();
    } catch { res.statusCode = 400; res.end('bad json'); }
  });
}).listen(PORT, () => console.log('render service on', PORT));
