// Tiny zero-dependency server: serves the birthday site, records visits, shows /stats
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const KEY = process.env.STATS_KEY || 'raja2027';
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
fs.mkdirSync(DATA, { recursive: true });
const FILE = path.join(DATA, 'visits.jsonl');

const STEPS = ['Sirf khola', 'Cake tak', 'Photos tak', 'Dance video tak', 'Balloons tak', 'Award tak', 'Mausi ka message ✅'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

// ---------- visit store ----------
const visits = new Map(); // pid -> visit
function apply(e) {
  let v = visits.get(e.pid);
  if (!v) {
    if (e.ev !== 'open') return;
    v = { pid: e.pid, vid: e.vid, ip: e.ip, device: e.device, app: e.app, first: e.at, last: e.at, step: 0, cake: false, secs: 0 };
    visits.set(e.pid, v);
  }
  v.last = e.at;
  if (e.ev === 'step' && e.step > v.step) v.step = Math.min(e.step, STEPS.length - 1);
  if (e.ev === 'cake') v.cake = true;
  if (e.ev === 'ping' && e.t > v.secs) v.secs = Math.min(e.t, 7200);
}
try {
  for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) if (line) { try { apply(JSON.parse(line)); } catch {} }
} catch {}

function device(ua) {
  ua = ua || '';
  let d = 'Computer';
  if (/iPhone/.test(ua)) d = 'iPhone';
  else if (/iPad/.test(ua)) d = 'iPad';
  else if (/Android/.test(ua)) {
    const m = ua.match(/Android [\d.]+; ([^;)]+)/);
    const model = m && m[1].replace(/ Build.*/, '').trim();
    d = 'Android' + (model && model !== 'K' ? ' (' + model + ')' : '');
  }
  let app = 'Browser';
  if (/Instagram/.test(ua)) app = 'Instagram';
  else if (/FBAN|FBAV/.test(ua)) app = 'Facebook';
  else if (/WhatsApp/.test(ua)) app = 'WhatsApp';
  else if (/SamsungBrowser/.test(ua)) app = 'Samsung Internet';
  else if (/CriOS|Chrome/.test(ua)) app = 'Chrome';
  else if (/Safari/.test(ua)) app = 'Safari';
  return { device: d, app };
}

function clientIp(req) {
  return (req.headers['x-real-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim();
}

function track(req, res) {
  let body = '';
  req.on('data', c => { body += c; if (body.length > 2000) req.destroy(); });
  req.on('end', () => {
    try {
      const b = JSON.parse(body);
      const id = s => String(s || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
      const e = { at: Date.now(), ev: String(b.ev).slice(0, 8), pid: id(b.pid), vid: id(b.vid) };
      if (!e.pid || !['open', 'step', 'cake', 'ping'].includes(e.ev)) throw 0;
      if (e.ev === 'open') {
        Object.assign(e, device(req.headers['user-agent']));
        e.ip = crypto.createHash('sha256').update(clientIp(req) + KEY).digest('hex').slice(0, 10);
      }
      if (e.ev === 'step') e.step = Math.max(0, Math.min(6, parseInt(b.step) || 0));
      if (e.ev === 'ping') e.t = Math.max(0, parseInt(b.t) || 0);
      apply(e);
      fs.appendFile(FILE, JSON.stringify(e) + '\n', () => {});
      if (e.ev !== 'ping') console.log('[visit]', e.ev, e.device || '', e.step ?? '', new Date(e.at).toISOString());
    } catch {}
    res.writeHead(204); res.end();
  });
}

// ---------- stats page ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ist = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const dur = s => s < 60 ? s + ' sec' : Math.floor(s / 60) + ' min ' + (s % 60) + ' sec';

function stats(res) {
  const list = [...visits.values()].sort((a, b) => b.first - a.first);
  const people = new Map();
  for (const v of [...list].reverse()) if (!people.has(v.vid)) people.set(v.vid, people.size + 1);
  const full = list.filter(v => v.step >= 6).length, cake = list.filter(v => v.cake).length;
  const rows = list.map(v => `<tr><td>${esc(ist(v.first))}</td><td><b>Visitor ${people.get(v.vid)}</b><br><small>${esc(v.device)} · ${esc(v.app)}</small></td><td>${esc(STEPS[v.step])}${v.cake ? '<br><small>🎂 Candles bujhayi</small>' : ''}</td><td class="n">${esc(dur(v.secs))}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="20"><title>Visitors · Pihu Birthday</title>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#2c0614;color:#fff6e6;padding:18px}
h1{font-size:24px;margin:0 0 4px;color:#ffd166}p{margin:0 0 16px;opacity:.8;font-size:14px}
.k{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:18px}
.k div{background:#4a0e24;border-radius:14px;padding:14px}.k b{display:block;font-size:34px;line-height:1;color:#ffd166}.k small{opacity:.85}
table{width:100%;border-collapse:collapse;background:#fff6e6;color:#2a0a16;border-radius:12px;overflow:hidden;font-size:14px}
th,td{padding:10px 8px;border-bottom:1px solid #f0dde3;text-align:left;vertical-align:top}th{background:#ff9f1c}td.n{text-align:right;white-space:nowrap}small{opacity:.7}
.e{padding:24px;text-align:center;background:#4a0e24;border-radius:12px}</style></head><body>
<h1>Pihu Birthday: Visitors 👀</h1><p>Har 20 sec me apne aap refresh hota hai · Time IST me</p>
<div class="k"><div><b>${list.length}</b><small>Baar website khuli</small></div><div><b>${people.size}</b><small>Alag-alag log (phone)</small></div>
<div><b>${cake}</b><small>Ne candles bujhayi 🎂</small></div><div><b>${full}</b><small>Ne end tak dekha</small></div></div>
${list.length ? `<table><thead><tr><th>Kab</th><th>Kaun</th><th>Kitna dekha</th><th class="n">Time</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="e">Abhi tak kisi ne link nahi khola 🙂</div>'}
</body></html>`;
  res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
  res.end(html);
}

// ---------- static files ----------
function serveFile(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  const ext = path.extname(pathname).toLowerCase();
  const file = path.normalize(path.join(ROOT, pathname));
  if (!MIME[ext] || !file.startsWith(ROOT + path.sep) || file.startsWith(DATA) || /server\.js$/.test(file)) { res.writeHead(404); return res.end('Not found'); }
  if (ext === '.mp4') return serveVideo(req, res, file);
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    if (ext === '.html') buf = Buffer.from(buf.toString().replace('</body>', '<script src="/track.js"></script>\n</body>'));
    res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': ext === '.html' || ext === '.js' ? 'no-cache' : 'public, max-age=86400' });
    res.end(buf);
  });
}

// Videos need byte-range support (iPhone Safari will not play them otherwise)
function serveVideo(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const size = st.size, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    const head = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
    if (!m) { res.writeHead(200, { ...head, 'Content-Length': size }); return fs.createReadStream(file).pipe(res); }
    let start = m[1] === '' ? size - parseInt(m[2] || '0') : parseInt(m[1]);
    let end = m[1] !== '' && m[2] !== '' ? Math.min(parseInt(m[2]), size - 1) : size - 1;
    if (isNaN(start) || start < 0) start = 0;
    if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/t') return track(req, res);
  if (url.pathname === '/stats') {
    if (url.searchParams.get('k') !== KEY) { res.writeHead(404); return res.end('Not found'); }
    return stats(res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveFile(req, res, decodeURIComponent(url.pathname));
}).listen(PORT, '0.0.0.0', () => console.log('Birthday site on port ' + PORT + ', data in ' + DATA));
