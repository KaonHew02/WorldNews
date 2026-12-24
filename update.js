/* 世界报报看 · 电脑版更新：抓新闻、翻成中文、抓汇率。
   自己跑：node update.js         （每天早上 Windows 会自动跑一次） */
const fs = require('fs'), path = require('path'), Core = require('./core.js');
const DATA = process.env.WB_DATA || path.join(__dirname, 'data');
const P = (...a) => path.join(DATA, ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function readJ(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }
function writeJ(f, o) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, f); }
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) FeedReader/1.0', 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' };
async function get(url, opt = {}, ms = 14000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opt, headers: { ...UA, ...(opt.headers || {}) }, signal: c.signal }); return { status: r.status, text: await r.text() }; }
  catch (e) { return { status: 0, text: '' }; } finally { clearTimeout(t); }
}
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } })); }

const status = { running: false, step: '', done: 0, total: 0, at: 0, error: '' };
function say(step, done = 0, total = 0) { Object.assign(status, { step, done, total }); }

/* 翻译。对方说「太多次了」(429) 就停手，休息 25 分钟再来，不硬闯 */
let restUntil = 0;
async function translate(text, lang) {
  if (Date.now() < restUntil) return null;
  const r = await get('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + (lang || 'auto') + '&tl=zh-CN&dt=t',
    { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: 'q=' + encodeURIComponent(text) }, 20000);
  if (r.status === 429) { restUntil = Date.now() + 25 * 60e3; return null; }
  if (r.status !== 200) return null;
  try { return JSON.parse(r.text)[0].map(x => x[0]).join(''); } catch (e) { return null; }
}
async function runBatches(B) {
  let k = 0, fail = 0; say('翻成中文', 0, B.length);
  await pool(B, 3, async b => {
    let ok = false;
    for (let t = 0; t < 2 && !ok && Date.now() >= restUntil; t++) { const x = await translate(b.text, b.lang); if (x) ok = Core.applyBatch(b, x); if (!ok && Date.now() >= restUntil) await sleep(700); }
    if (!ok) { for (const p of b.parts) { const x = await translate(p.s, b.lang); if (x) Core.applyBatch({ parts: [p] }, x.replace(/\n/g, ' ')); else fail++; } }
    say('翻成中文', ++k, B.length); if (Date.now() >= restUntil) await sleep(200);
  });
  return fail;
}
const newsFiles = () => fs.existsSync(P('news')) ? fs.readdirSync(P('news')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort() : [];
/* 之前没翻到的，补翻最近几天的 */
async function fixRaw(log = () => {}) {
  let left = 0, done = 0;
  for (const f of newsFiles().slice(-4)) {
    const day = readJ(P('news', f), null); if (!day) continue; const its = Core.rawOf(day); if (!its.length) continue;
    if (Date.now() < restUntil) { left += its.length; continue; }
    await runBatches(Core.batches(its)); const n = Core.rawDone(its); done += n; left += its.length - n; if (n) writeJ(P('news', f), day);
  }
  if (done) { reindex(); log('补翻译 ' + done + ' 条，还剩 ' + left); } return { done, left };
}

async function updateNews(log = () => {}) {
  const now = Date.now(), jobs = Core.jobs(), raw = {}, bad = [];
  const g = jobs.filter(j => /news\.google/.test(j.url)), o = jobs.filter(j => !/news\.google/.test(j.url));
  let n = 0; say('抓新闻', 0, jobs.length);
  const one = async j => {
    let r = await get(j.url);
    if (r.status === 429 || r.status === 0 || r.status >= 500) { await sleep(1800 + Math.random() * 1500); r = await get(j.url); }
    if (r.status === 200) raw[j.id] = r.text; else bad.push(j.id + ':' + r.status);
    say('抓新闻', ++n, jobs.length);
  };
  await Promise.all([pool(o, 12, one), pool(g, 6, async j => { await one(j); await sleep(120); })]);
  if (Object.keys(raw).length < 5) throw new Error('抓不到新闻，请检查网络');
  const files = fs.existsSync(P('news')) ? fs.readdirSync(P('news')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(-4) : [];
  const days = {}; files.forEach(f => { const d = readJ(P('news', f), null); if (d) days[d.date] = d; });
  const known = Core.knownIds(Object.values(days)), items = Core.collect(raw, now, known);
  const more = Core.fillJobs(items, Object.keys(days).sort().map(d => days[d])), raw2 = {};
  if (more.length) {
    n = 0; say('补小国家', 0, more.length);
    await pool(more, 6, async j => { const r = await get(j.url); if (r.status === 200) raw2[j.id] = r.text; say('补小国家', ++n, more.length); await sleep(120); });
    items.push(...Core.collect(raw2, now, known, more));
  }
  const B = Core.batches(items), fail = await runBatches(B);
  const fresh = Core.finish(items), have = {}; if (fs.existsSync(P('news'))) fs.readdirSync(P('news')).forEach(f => { have[f.slice(0, 10)] = 1; });
  const by = Core.split(fresh, have, now);
  for (const d of Object.keys(days)) if (Core.tagDay(days[d], items) && !by[d]) writeJ(P('news', d + '.json'), days[d]);       // 旧的也补上分类
  for (const d of Object.keys(by)) {
    const day = Core.mergeInto(days[d] || readJ(P('news', d + '.json'), { date: d, items: [] }), by[d]); day.updated = now;
    writeJ(P('news', d + '.json'), day);
  }
  reindex();
  log('新闻：来源 ' + Object.keys(raw).length + '/' + jobs.length + '，新增 ' + fresh.length + ' 条，翻译 ' + B.length + ' 批，没翻到 ' + fail + (bad.length ? '，抓不到 ' + bad.join(' ') : ''));
  return { added: fresh.length, bad };
}
function reindex() {
  if (!fs.existsSync(P('news'))) return [];
  const old = {}; readJ(P('news_index.json'), []).forEach(x => old[x.date] = x);
  const ix = fs.readdirSync(P('news')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().map(f => {
    const d = f.slice(0, 10), m = Math.round(fs.statSync(P('news', f)).mtimeMs);
    if (old[d] && old[d].m === m) return old[d];
    return { ...Core.headline(readJ(P('news', f), { date: d, items: [] })), m };
  });
  writeJ(P('news_index.json'), ix); return ix;
}

async function updateRates(log = () => {}, back = 180) {
  const H = readJ(P('rates.json'), { days: {}, latest: '' }), today = Core.dayOf(Date.now()), need = [];
  for (let i = 0; i <= back; i++) { const d = new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10); if (!H.days[d]) need.push(d); }
  let n = 0; say('抓汇率', 0, need.length);
  await pool(need, 10, async d => {
    const r = await get(Core.rateUrl(d)); let v = null; if (r.status === 200) { try { v = Core.pickRates(JSON.parse(r.text)); } catch (e) {} }
    if (v) H.days[d] = v; say('抓汇率', ++n, need.length);
  });
  let ks = Object.keys(H.days).sort();
  if (!ks.length || Date.parse(today) - Date.parse(ks[ks.length - 1]) > 2 * 864e5) {       // 主来源断了，用后备
    const r = await get(Core.RATE_BACKUP); try { const v = Core.pickRates(JSON.parse(r.text)); if (v) { H.days[today] = v; H.src = 'er-api'; } } catch (e) {}
    ks = Object.keys(H.days).sort();
  }
  if (!ks.length) throw new Error('抓不到汇率');
  H.latest = ks[ks.length - 1]; H.at = Date.now(); writeJ(P('rates.json'), H);
  for (const w of Core.spendWrites(H.days[H.latest], H.latest, today, Date.now())) {
    const f = P('db', w.page + '.json'), db = readJ(f, {}); db.rates = db.rates || {}; db.settings = db.settings || {};
    const mine = db.settings.main && db.settings.main.src === '自己填的' && db.settings.main.date === today;
    if (!mine) { db.rates[w.today] = w.rate; db.settings.main = w.main; writeJ(f, db); }
  }
  log('汇率：最新 ' + H.latest + '，共 ' + ks.length + ' 天'); return H;
}

function rawLeft() { return readJ(P('news_index.json'), []).slice(0, 4).reduce((n, x) => n + (x.raw || 0), 0); }
/* 一把锁：早上的自动更新和开着的 app 不会同时抓、互相盖掉 */
const LOCK = P('update.lock');
function lock() {
  try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 6 * 60e3) fs.unlinkSync(LOCK); } catch (e) {}
  try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) { return false; }
}
let running = null;
function update(what = 'all', log = () => {}) {
  if (running) return running;
  Object.assign(status, { running: true, error: '' });
  running = (async () => {
    if (!lock()) { say('正在自动更新'); while (fs.existsSync(LOCK)) await sleep(1000); return; }
    const err = [];
    try {
      if (what !== 'news' && what !== 'raw') await updateRates(log).catch(e => err.push(e.message));
      if (what === 'raw') { await fixRaw(log).catch(e => err.push(e.message)); return; }
      if (what !== 'rates') await updateNews(log).then(() => fixRaw(log)).catch(e => err.push(e.message));
      const S = readJ(P('state.json'), {}); S.lastUpdate = Date.now(); if (what !== 'rates' && !err.length) S.lastNews = Date.now(); S.lastError = err.join('；'); writeJ(P('state.json'), S);
      status.error = err.join('；'); if (err.length) log('出错：' + status.error);
    } finally { try { fs.unlinkSync(LOCK); } catch (e) {} }
  })().finally(() => { status.running = false; status.step = ''; status.at = Date.now(); running = null; });
  return running;
}
module.exports = { update, rawLeft, status, reindex, readJ, writeJ, P, get, pool };
if (require.main === module) {
  const t0 = Date.now(), L = m => { const s = new Date().toLocaleString('zh-CN', { hour12: false }) + '  ' + m; console.log(s); fs.appendFileSync(P('update.log'), s + '\n'); };
  update(process.argv[2] || 'all', L).then(() => L('完成，用了 ' + Math.round((Date.now() - t0) / 1000) + ' 秒'));
}
