/* 世界报报看 · 电脑版 ↔ Google Drive 同步。data/cloud.json = {url}（只有你的 Google 户口开得到的网址）；没有这个档就只在电脑里存。 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const Core = require('./core.js'), U = require('./update.js'), { P, readJ, writeJ } = U;
const conf = () => { const c = readJ(P('cloud.json'), null); return c && (c.test || /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(c.url)) ? c : null; }, Q = P('cloud_queue.json');
let st = { ok: null, at: 0, step: '', err: '' }, timer = null, busy = null, log = () => {};
/* 电脑自己不连 Google。开着的 app 窗口（用你登录的 Google 户口）来这里拿工作、送过去、再把回答带回来 */
let jobs = [], jid = 0, seen = 0, first = null; const wait = [];
const live = () => Date.now() - seen < 45e3 || jobs.some(j => j.out);
function call(o, ms = 330000) {
  if (!conf()) return Promise.reject(new Error('没有接上')); if (!live()) return Promise.reject(new Error('app 窗口没有连上 Google'));
  return new Promise((ok, no) => { const j = { id: ++jid, body: JSON.stringify(o), out: 0 }, end = f => v => { clearTimeout(j.t); jobs = jobs.filter(x => x !== j); f(v); }; j.ok = end(ok); j.no = end(no); j.t = setTimeout(() => j.no(new Error('Google 太久没回答')), ms); jobs.push(j); give(); });
}
function give() { let j; while (wait.length && (j = jobs.find(x => !x.out))) { j.out = 1; wait.shift()({ id: j.id, body: j.body }); } }
function take(res) { const was = live(); seen = Date.now(); if (!was && first) first(); return new Promise(r => { const f = v => { clearTimeout(t); r(v); }, t = setTimeout(() => { const i = wait.indexOf(f); if (i >= 0) wait.splice(i, 1); r(null); }, 20e3); wait.push(f); if (res) res.on('close', () => { const i = wait.indexOf(f); if (i >= 0) { wait.splice(i, 1); f(null); } }); give(); }); }
function carry(a) { seen = Date.now(); const j = jobs.find(x => x.id === a.id); if (!j) return false; if (typeof a.ok !== 'string') { j.no(new Error(String(a.err || '出错了').slice(0, 200))); return true; } try { j.ok(JSON.parse(a.ok)); } catch (e) { j.no(new Error('Google 回答不对')); } return true; }
/* 窗口关掉或重新整理：它手上还没做完的工作，三秒后交给下一个窗口 */
function bye(a) { const ids = [].concat(a.ids || []); for (const j of jobs) if (j.out && ids.includes(j.id)) setTimeout(() => { j.out = 0; give(); }, 3000); return true; }
const md5 = b => crypto.createHash('md5').update(b).digest('hex');
function localFiles() {
  const out = [], add = p => { if (fs.existsSync(P(p))) out.push(p); }; add('places.json'); add('links.json');
  for (const d of ['news', 'db', 'ls']) if (fs.existsSync(P(d))) fs.readdirSync(P(d)).filter(f => /\.json$/.test(f)).forEach(f => out.push(d + '/' + f));
  for (const id of fs.readdirSync(P('pages'))) { add('pages/' + id + '/index.html'); for (const g of ['img', 'gimg']) if (fs.existsSync(P('pages', id, g))) fs.readdirSync(P('pages', id, g)).forEach(f => out.push('pages/' + id + '/' + g + '/' + f)); }
  return out;
}
let hash = {};                                                   // 没改过的档不用每次重算
function sig(p) { const s = fs.statSync(P(p)), k = s.size + ':' + s.mtimeMs; if (!hash[p] || hash[p][0] !== k) hash[p] = [k, md5(fs.readFileSync(P(p)))]; return hash[p][1]; }
const md5s = (ok, more) => { const o = {}; localFiles().filter(ok).concat(more || []).forEach(p => { o[p] = sig(p); }); return o; };
let pushing = null; const push = s => pushing || (pushing = push_(s).finally(() => { pushing = null; }));
async function push_(onStep) {                                    // 网页、照片：只传有改过的
  const have = (await call({ op: 'have' })).m, need = localFiles().filter(p => have[p] !== sig(p) && !(/^(news|db|ls)\//.test(p) && have[p])); let n = 0, i = 0;
  const groups = []; let g = [], size = 0; for (const p of need) { const z = fs.statSync(P(p)).size; if (g.length && (size + z > 2.5e6 || g.length >= 25)) { groups.push(g); g = []; size = 0; } g.push(p); size += z; } if (g.length) groups.push(g);
  const run = await Promise.allSettled([0, 1, 2].map(async () => { while (i < groups.length) { const L = groups[i++]; for (let t = 0; ; t++) { try { await call({ op: 'put', files: L.map(p => ({ path: p, md5: sig(p), b64: fs.readFileSync(P(p)).toString('base64') })) }); break; } catch (e) { if (t > 2) throw e; await new Promise(r => setTimeout(r, 4000 * (t + 1))); } } n += L.length; st.step = '上传 ' + n + '/' + need.length; if (onStep) onStep(st.step); } }));
  const no = run.find(r => r.status === 'rejected'); st.step = ''; if (no) { if (n) log('Google Drive：上传 ' + n + '/' + need.length + ' 个档案，剩下的等下再传'); throw no.reason; } if (n) log('Google Drive：上传 ' + n + ' 个档案'); return n;
}
function queue(id, ops) { if (!conf()) return; const q = readJ(Q, {}); (q[id] = q[id] || []).push(...ops); writeJ(Q, q); clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), 1500); }
async function sync() {
  if (busy) return busy; busy = (async () => {
    const S = readJ(P('state.json'), {}), q = readJ(Q, {}), n = {}; Object.keys(q).forEach(k => n[k] = q[k].length); S.lsAt = S.lsAt || {}; S.lsSent = S.lsSent || {};
    const ls = {}; if (fs.existsSync(P('ls'))) for (const f of fs.readdirSync(P('ls'))) { const id = f.slice(0, -5), at = Math.round(fs.statSync(P('ls', f)).mtimeMs); if (/\.json$/.test(f) && at > (S.lsSent[id] || 0)) ls[id] = { at, data: readJ(P('ls', f), {}) }; }
    const r = await call({ op: 'sync', ops: q, ls, lsAt: S.lsAt, read: S.read || {}, since: S.cloudSince || 0 }, 120000);
    const left = readJ(Q, {}); Object.keys(n).forEach(k => { left[k] = (left[k] || []).slice(n[k]); if (!left[k].length) delete left[k]; }); writeJ(Q, left);
    for (const id of Object.keys(r.db)) { const { applyOps } = require('./ops.js'), d = r.db[id]; if (left[id]) applyOps(d, left[id]); if (JSON.stringify(d) !== JSON.stringify(readJ(P('db', id + '.json'), {}))) writeJ(P('db', id + '.json'), d); }
    const T = readJ(P('state.json'), {}); T.lsAt = T.lsAt || {}; T.lsSent = T.lsSent || {};
    for (const id of Object.keys(ls)) { T.lsAt[id] = Math.max(T.lsAt[id] || 0, ls[id].at); T.lsSent[id] = ls[id].at; }
    for (const id of Object.keys(r.ls)) if (!ls[id] || r.ls[id].at > ls[id].at) { writeJ(P('ls', id + '.json'), r.ls[id].data); T.lsAt[id] = r.ls[id].at; T.lsSent[id] = Math.round(fs.statSync(P('ls', id + '.json')).mtimeMs); }
    T.read = { ...(r.read || {}), ...(T.read || {}) }; T.cloudSince = r.now; writeJ(P('state.json'), T); st = { ...st, ok: true, at: Date.now(), err: '' };
  })().catch(e => { st = { ...st, ok: false, err: e.message }; throw e; }).finally(() => { busy = null; }); return busy;
}
async function news() {                                          // 电脑关着那几天的报纸，从云端补回来
  const S = readJ(P('state.json'), {}); S.cloudNews = S.cloudNews || {}; let got = 0;
  for (let k = 0; k < 30; k++) { const r = await call({ op: 'news', have: S.cloudNews }, 120000); if (!r.days.length) break; for (const d of r.days) { const cur = readJ(P('news', d.date + '.json'), { date: d.date, items: [] }), m = Core.mergeInto(cur, d.items); m.updated = Math.max(cur.updated || 0, d.updated || 0); writeJ(P('news', d.date + '.json'), m); S.cloudNews[d.date] = d.updated; got++; } }
  if (got) { const T = readJ(P('state.json'), {}); T.cloudNews = S.cloudNews; writeJ(P('state.json'), T); U.reindex(); log('Google Drive：补回 ' + got + ' 天的报纸'); } return got;
}
function start(l) {
  log = l || log; let bigAt = 0, big = false; const tick = async () => { if (!conf() || !live()) return; const go = !big && Date.now() - bigAt > 60 * 60e3; if (go) big = true;   // 每分钟同步花费；网页和报纸每小时一次，没成功就下一分钟再来
    try { await sync(); if (go) { await push(); await news(); bigAt = Date.now(); } } catch (e) { if (e.message !== st.last) { log('Google Drive：' + e.message); st.last = e.message; } } finally { if (go) big = false; } };
  first = () => setTimeout(tick, 300); setInterval(tick, 60e3); if (live()) tick();
}
function info() { const c = conf(); if (!c) return null; return { url: c.url, test: !!c.test, text: st.step ? 'Google Drive：' + st.step : st.ok ? 'Google Drive：已同步 ' + new Date(st.at + 288e5).toISOString().slice(11, 16) : st.ok === false ? 'Google Drive：暂时连不上，会自动再试' : 'Google Drive：连接中' }; }
module.exports = { md5s, start, queue, info, sync, push, news, call, take, carry, bye };
