/* 世界报报看 · 电脑版。只开给这台电脑自己用 (127.0.0.1)，不靠 Claude。 */
const http = require('http'), fs = require('fs'), path = require('path');
const Core = require('./core.js'), U = require('./update.js'), { P, readJ, writeJ } = U;
const PORT = Number(process.env.WB_PORT || 8790), WEB = path.join(__dirname, 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
const okId = s => typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s);
const okDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const Cloud = require('./cloud.js'), { applyOps } = require('./ops.js');

function boot() {
  const pl = readJ(P('places.json'), { places: [], tools: [] }), S = readJ(P('state.json'), {});
  return { places: pl.places, tools: pl.tools, links: readJ(P('links.json'), {}), rates: readJ(P('rates.json'), { days: {}, latest: '' }), index: readJ(P('news_index.json'), []),
    countries: Core.COUNTRIES.map(c => [c.cc, c.zh, c.region]), today: Core.dayOf(Date.now()), read: S.read || {}, lastNews: S.lastNews || 0, lastError: S.lastError || '', status: U.status, mode: 'pc', cloud: Cloud.info(), gh: ghUrl(), ghNew: ghNew() };
}
const GHB = P('gh_base.json'), GHS = P('gh_sent.json'), ghFiles = () => Cloud.md5s(p => /^(places|links)\.json$|^pages\//.test(p)), ghNew = () => { if (!ghUrl()) return 0; const s = readJ(GHS, null), f = ghFiles(); return s ? Object.keys(f).filter(p => s[p] !== f[p]).length : Object.keys(f).length; }, ghUrl = () => { const c = readJ(P('github.json'), null); return c && /^https:\/\/[\w-]+\.github\.io\/[\w-]+\/$|^http:\/\/localhost:\d+\/$/.test(c.url || '') ? c.url : ''; };
const readAll = d => { const o = {}; if (fs.existsSync(P(d))) fs.readdirSync(P(d)).filter(f => /^[a-z0-9-]+\.json$/.test(f)).forEach(f => { o[f.slice(0, -5)] = readJ(P(d, f), {}); }); return o; };
const gh = {                                                      // 送去 GitHub 版（其实是送去你的 Drive）
  list: () => { const m = { spend: Core.SPEND }; if (JSON.stringify(readJ(P('meta.json'), null)) !== JSON.stringify(m)) writeJ(P('meta.json'), m); return { files: { ...ghFiles(), ...Cloud.md5s(() => false, ['meta.json']) }, db: readAll('db'), ls: readAll('ls'), base: readJ(GHB, { db: {}, ls: {} }) }; },
  get: a => { if (/^(places|links|meta)\.json$/.test(a.path)) return { type: 'application/json', text: fs.readFileSync(P(a.path), 'utf8') }; const m = /^pages\/([a-z0-9-]{1,40})\/index\.html$/.exec(a.path); if (!m) throw new Error('没有这个档案'); return { type: 'text/html', text: fs.readFileSync(P('pages', m[1], 'index.html'), 'utf8') }; },
  sent: a => { if (!a.files || typeof a.files !== 'object') throw new Error('不行'); writeJ(GHS, a.files); return ghNew(); },
  apply: a => { if (a.k === 'ls') return api.ls({ id: a.id, data: a.data }); api.write({ id: a.id, ops: a.ops }); return true; },
  base: a => { if (!okId(a.id) || !/^(db|ls)$/.test(a.k)) throw new Error('不行'); const b = readJ(GHB, { db: {}, ls: {} }); b[a.k][a.id] = a.data; writeJ(GHB, b); return true; }
};
const api = {
  gh: a => { if (!Object.prototype.hasOwnProperty.call(gh, a.op)) throw new Error('没有这个功能'); return gh[a.op](a); },
  boot, status: () => ({ ...U.status, lastNews: readJ(P('state.json'), {}).lastNews || 0, cloud: Cloud.info() }),
  courier: (a, res) => Cloud.take(res), carry: a => Cloud.carry(a), bye: a => Cloud.bye(a),
  news: a => { if (!okDay(a.date)) throw 0; return readJ(P('news', a.date + '.json'), { date: a.date, items: [] }); },
  search: a => {
    const q = Core.t2s(String(a.q || '').trim().toLowerCase()).split(/\s+/).filter(Boolean); if (!q.length) return [];
    const zh = {}; Core.COUNTRIES.forEach(c => zh[c.cc] = c.zh); const out = [];
    for (const x of readJ(P('news_index.json'), [])) {
      for (const it of readJ(P('news', x.date + '.json'), { items: [] }).items) {
        const h = (it.t + ' ' + it.s + ' ' + it.src + ' ' + it.cc.map(c => zh[c]).join(' ')).toLowerCase();
        if (q.every(w => h.includes(w))) out.push({ ...it, date: x.date }); if (out.length >= 200) return out;
      }
    } return out;
  },
  page: a => { if (!okId(a.id)) throw 0; return { html: fs.readFileSync(P('pages', a.id, 'index.html'), 'utf8'), db: readJ(P('db', a.id + '.json'), {}), ls: readJ(P('ls', a.id + '.json'), {}), base: '/pages/' + a.id + '/' }; },
  asset: a => { const f = assetPath(a.id, a.path); if (!f) throw 0; return 'data:' + (TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream') + ';base64,' + fs.readFileSync(f).toString('base64'); },
  db: a => { if (!okId(a.id)) throw 0; return readJ(P('db', a.id + '.json'), {}); },
  write: a => {
    if (!okId(a.id) || !fs.existsSync(P('pages', a.id)) || !Array.isArray(a.ops)) throw 0;
    const f = P('db', a.id + '.json'), db = readJ(f, {}); applyOps(db, a.ops); writeJ(f, db); Cloud.queue(a.id, a.ops); return db;
  },
  ls: a => { if (!okId(a.id) || !a.data || typeof a.data !== 'object') throw 0; const s = JSON.stringify(a.data); if (s.length > 2e6) throw 0; writeJ(P('ls', a.id + '.json'), a.data); return true; },
  read: a => { if (!okDay(a.date)) throw 0; const S = readJ(P('state.json'), {}); S.read = S.read || {}; S.read[a.date] = Date.now(); writeJ(P('state.json'), S); return S.read; },
  refresh: a => { U.update(a.what === 'rates' || a.what === 'news' ? a.what : 'all', logLine); return { running: true }; }
};
function assetPath(id, p) {
  if (!okId(id) || typeof p !== 'string' || !/^[\w.\/-]+\.(jpg|jpeg|png|webp|svg)$/i.test(p)) return null;
  const root = P('pages', id), f = path.resolve(root, p); return f.startsWith(root + path.sep) && fs.existsSync(f) ? f : null;
}
function logLine(m) { fs.appendFileSync(P('update.log'), new Date().toLocaleString('zh-CN', { hour12: false }) + '  ' + m + '\n'); }

const server = http.createServer((req, res) => {
  const host = (req.headers.host || '').split(':')[0];
  const send = (code, body, type, extra) => { res.writeHead(code, { 'content-type': type || 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache', ...(extra || {}) }); res.end(body); };
  if (host !== 'localhost' && host !== '127.0.0.1') return send(403, '');
  const u = new URL(req.url, 'http://localhost'); let p; try { p = decodeURIComponent(u.pathname); } catch (e) { return send(400, ''); }
  if (p.startsWith('/api/')) {
    const o = req.headers.origin; if (req.method !== 'POST' || (o && o !== 'http://localhost:' + PORT && o !== 'http://127.0.0.1:' + PORT) || !/json/.test(req.headers['content-type'] || '')) return send(403, '');
    const name = p.slice(5), b = []; let n = 0; if (!Object.prototype.hasOwnProperty.call(api, name)) return send(404, '');
    req.on('data', c => { n += c.length; if (n < (name === 'carry' ? 60e6 : 5e6)) b.push(c); });
    req.on('end', async () => { try { const a = b.length ? JSON.parse(Buffer.concat(b).toString('utf8')) : {}; send(200, JSON.stringify(await api[name](a, res))); } catch (e) { send(400, JSON.stringify({ error: String(e && e.message || '不行') })); } });
    return;
  }
  if (req.method !== 'GET') return send(405, '');
  const m = p.match(/^\/pages\/([a-z0-9-]+)\/(.+)$/);
  const f = m ? assetPath(m[1], m[2]) : path.resolve(WEB, '.' + (p === '/' ? '/index.html' : p));
  if (!f || (!m && !f.startsWith(WEB + path.sep)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return send(404, 'not found', 'text/plain');
  send(200, fs.readFileSync(f), TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', m ? { 'cache-control': 'max-age=3600', 'cross-origin-resource-policy': 'cross-origin' } : {});
});
server.on('error', e => { if (e.code === 'EADDRINUSE') process.exit(0); throw e; });        // 已经开着了
server.listen(PORT, '127.0.0.1', () => {
  console.log('世界报报看 http://localhost:' + PORT);
  U.reindex();
  const auto = () => { const S = readJ(P('state.json'), {}); if (Date.now() - (S.lastNews || 0) > 5 * 3600e3) U.update('all', logLine); else if (U.rawLeft()) U.update('raw', logLine); };
  if (!process.env.WB_NOAUTO) { auto(); setInterval(auto, 20 * 60e3); }
  Cloud.start(logLine);
});
module.exports = { api };
