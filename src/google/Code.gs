/* 世界报报看 · Google 版。资料全部放在你自己的 Google Drive「世界报报看」资料夹。
   只有你本人（开这个 script 的 Google 户口）看得到，电脑版也是用同一个户口同步，没有公开的网址。
   Core.gs = 新闻整理和汇率的算法（跟电脑版同一份），Index.html = 画面。 */
var ROOT = '世界报报看', DIR = { pages: '网页', db: '花费和清单', ls: '页面记忆', news: '新闻' };
var PS = PropertiesService.getScriptProperties();

/* ---------- 第一次用：跑一次 setup ---------- */
function setup() {
  folder_(''); Object.keys(DIR).forEach(function (k) { folder_(k); });
  PS.deleteProperty('KEY');                                        // 旧方法的钥匙，不用了
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('daily').timeBased().everyDays(1).atHour(7).inTimezone('Asia/Kuala_Lumpur').create();
  return '好了';
}
function daily() { update_('all'); }
function later() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'later') ScriptApp.deleteTrigger(t); }); fixRaw_(Date.now() + 270e3); }

/* ---------- 进门：不是本人就不给看 ---------- */
function mine_() { var a = Session.getActiveUser().getEmail(); return !!a && a === Session.getEffectiveUser().getEmail(); }
function doGet(e) {
  if (!mine_()) return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width"><p style="font:18px sans-serif;padding:40px 20px">这是私人 app。请用开这个 app 的 Google 户口登录，再打开一次。</p>');
  var n = e && e.parameter && e.parameter.sync; if (n) return HtmlService.createHtmlOutput(/^[a-z0-9]{16,64}$/.test(n) ? bridge_(n) : '').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('世界报报看').addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover').addMetaTag('apple-mobile-web-app-capable', 'yes');
}

/* ---------- Drive 读写 ---------- */
var F_ = {};
function sub_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function folder_(k) {
  if (F_[k]) return F_[k]; var id = PS.getProperty('F:' + k), f = null;
  if (id) try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; }
  if (!f) {
    if (k === '') { var it = DriveApp.getRootFolder().getFoldersByName(ROOT); f = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT); }
    else { var p = k.split('/'), last = p.pop(), up = p.length ? p.join('/') : ''; f = sub_(folder_(up), up === '' ? (DIR[last] || last) : last); }
    PS.setProperty('F:' + k, f.getId());
  }
  return F_[k] = f;
}
function split_(path) { var i = path.lastIndexOf('/'); return i < 0 ? ['', path] : [path.slice(0, i), path.slice(i + 1)]; }
function file_(path) { var p = split_(path), it = folder_(p[0]).getFilesByName(p[1]); return it.hasNext() ? it.next() : null; }
function readT_(path) { var f = file_(path); return f ? f.getBlob().getDataAsString('UTF-8') : null; }
function readJ_(path, d) { var t = readT_(path); if (t === null) return d; try { return JSON.parse(t); } catch (e) { return d; } }
function writeT_(path, text, type) { var f = file_(path); if (f) { f.setContent(text); return f; } var p = split_(path); return folder_(p[0]).createFile(p[1], text, type || 'application/json'); }
function writeJ_(path, o) { return writeT_(path, JSON.stringify(o)); }
function locked_(fn) { var l = LockService.getScriptLock(); l.waitLock(25000); try { return fn(); } finally { l.releaseLock(); } }
function okId_(s) { return typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s); }
function okDay_(s) { return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s); }
function okImg_(s) { return typeof s === 'string' && /^(g?img)\/[\w.-]+\.(jpg|jpeg|png|webp|svg)$/i.test(s); }

/* ---------- 画面要的东西 ---------- */
function status_() { try { return JSON.parse(PS.getProperty('STATUS') || '{}'); } catch (e) { return {}; } }
function say_(o) { o.at = Date.now(); PS.setProperty('STATUS', JSON.stringify(o)); }
function applyOps_(db, ops) {
  ops.forEach(function (o) {
    if (typeof o.c !== 'string' || typeof o.id !== 'string' || !o.c || !o.id || /__proto__|constructor|prototype/.test(o.c + o.id)) return; var c = db[o.c] = db[o.c] || {};
    if (o.op === 'delete') delete c[o.id]; else if (o.op === 'set') c[o.id] = o.data; else if (o.op === 'update') { var n = c[o.id] || {}; Object.keys(o.data).forEach(function (k) { n[k] = o.data[k]; }); c[o.id] = n; }
  }); return db;
}
var API_ = {
  boot: function () {
    var pl = readJ_('places.json', { places: [], tools: [] }), S = readJ_('state.json', {}), st = status_(); if (st.running && Date.now() - st.at > 7 * 60e3) st = {};
    return { places: pl.places, tools: pl.tools, links: readJ_('links.json', {}), rates: readJ_('rates.json', { days: {}, latest: '' }), index: readJ_('news_index.json', []), countries: Core.COUNTRIES.map(function (c) { return [c.cc, c.zh, c.region]; }), today: Core.dayOf(Date.now()), read: S.read || {}, lastNews: S.lastNews || 0, lastError: S.lastError || '', status: st, mode: 'google', cloud: null };
  },
  status: function () { var s = status_(); if (s.running && Date.now() - s.at > 7 * 60e3) s.running = false; s.lastNews = Number(PS.getProperty('LASTNEWS') || 0); return s; },
  news: function (a) { if (!okDay_(a.date)) throw new Error('日期不对'); return readJ_('news/' + a.date + '.json', { date: a.date, items: [] }); },
  search: function (a) {
    var q = Core.t2s(String(a.q || '').trim().toLowerCase()).split(/\s+/).filter(Boolean), out = []; if (!q.length) return out;
    var ix = readJ_('news_index.json', []), t0 = Date.now();
    for (var i = 0; i < ix.length && out.length < 200 && Date.now() - t0 < 60e3; i++) readJ_('news/' + ix[i].date + '.json', { items: [] }).items.forEach(function (it) {
      var h = (it.t + ' ' + it.s + ' ' + it.src + ' ' + it.cc.map(function (c) { return Core.BYCC[c] ? Core.BYCC[c].zh : ''; }).join(' ')).toLowerCase(); if (out.length < 200 && q.every(function (w) { return h.indexOf(w) >= 0; })) { it.date = ix[i].date; out.push(it); }
    }); return out;
  },
  page: function (a) { if (!okId_(a.id)) throw new Error('没有这一页'); var h = readT_('pages/' + a.id + '/index.html'); if (h === null) throw new Error('这一页还没从电脑传上来'); return { html: h, db: readJ_('db/' + a.id + '.json', {}), ls: readJ_('ls/' + a.id + '.json', {}), base: '' }; },
  asset: function (a) { if (!okId_(a.id) || !okImg_(a.path)) throw new Error('没有这张照片'); var f = file_('pages/' + a.id + '/' + a.path); if (!f) throw new Error('没有这张照片'); var b = f.getBlob(); return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); },
  db: function (a) { if (!okId_(a.id)) throw new Error('不行'); return readJ_('db/' + a.id + '.json', {}); },
  write: function (a) { if (!okId_(a.id) || !Array.isArray(a.ops)) throw new Error('不行'); return locked_(function () { var p = 'db/' + a.id + '.json', d = applyOps_(readJ_(p, {}), a.ops); writeJ_(p, d); return d; }); },
  ls: function (a) { if (!okId_(a.id) || !a.data) throw new Error('不行'); locked_(function () { writeJ_('ls/' + a.id + '.json', a.data); var S = readJ_('state.json', {}); S.lsAt = S.lsAt || {}; S.lsAt[a.id] = Date.now(); writeJ_('state.json', S); }); return true; },
  read: function (a) { if (!okDay_(a.date)) throw new Error('不行'); return locked_(function () { var S = readJ_('state.json', {}); S.read = S.read || {}; S.read[a.date] = Date.now(); writeJ_('state.json', S); return S.read; }); },
  refresh: function (a) { var s = API_.status(); if (!s.running) update_(a.what || 'all'); return true; }
};
function api(name, json) { if (!mine_()) throw new Error('请用你自己的 Google 户口'); if (!Object.prototype.hasOwnProperty.call(API_, name)) throw new Error('没有这个功能'); return JSON.stringify(API_[name](JSON.parse(json || '{}'))); }

/* ---------- 电脑版同步：电脑上的 app 窗口用你登录的 Google 户口进来，没有钥匙，也没有公开的网址 ---------- */
API_.pc = function (a) {
  if (a.op === 'ping') return { ok: 1 };
  if (a.op === 'have') return { ok: 1, m: readJ_('manifest.json', {}) };
  if (a.op === 'put') return { ok: 1, n: put_(a.files) };
  if (a.op === 'sync') return sync_(a);
  if (a.op === 'news') { var out = [], n = 0; readJ_('news_index.json', []).forEach(function (x) { if (n < 2 && (a.have[x.date] || 0) < x.updated) { out.push(readJ_('news/' + x.date + '.json', null)); n++; } }); return { ok: 1, days: out.filter(Boolean) }; }
  throw new Error('op');
};
var PC_ = 'http://localhost:8790';
function bridge_(n) {                                              // 只跟这台电脑的 app (localhost:8790) 讲话，别的网站放进框里也没有用
  return '<script>(function(){var N=' + JSON.stringify(n) + ',O=' + JSON.stringify(PC_) + ',T=window.top;function say(m){m.wb=N;T.postMessage(m,O)}'
    + 'window.addEventListener("message",function(e){var d=e.data;if(e.origin!==O||e.source!==T||!d||d.wb!==N||typeof d.body!=="string")return;'
    + 'google.script.run.withSuccessHandler(function(s){say({i:d.i,ok:s})}).withFailureHandler(function(x){say({i:d.i,err:String(x&&x.message||x)})}).api("pc",d.body)});say({hello:1})})()</script>';
}
function put_(files) {
  locked_(function () { files.forEach(function (f) { if (/^[a-z]+\/[\w\/.-]+$/.test(f.path) && !/\.\./.test(f.path)) folder_(split_(f.path)[0]); }); });   // 三路一起上传，资料夹先排队建好
  var M = {}; files.forEach(function (f) {
    if (!/^(places\.json|links\.json|news\/\d{4}-\d\d-\d\d\.json|db\/[a-z0-9-]+\.json|ls\/[a-z0-9-]+\.json|pages\/[a-z0-9-]+\/(index\.html|g?img\/[\w.-]+))$/.test(f.path)) return;
    if (/^(news|db|ls)\//.test(f.path) && file_(f.path)) { M[f.path] = f.md5; return; }                                   // 云端已经有的记录，不盖掉
    var bytes = Utilities.base64Decode(f.b64), old = file_(f.path), p = split_(f.path), ty = /\.html$/.test(p[1]) ? 'text/html' : /\.json$/.test(p[1]) ? 'application/json' : /\.png$/i.test(p[1]) ? 'image/png' : /\.webp$/i.test(p[1]) ? 'image/webp' : /\.svg$/i.test(p[1]) ? 'image/svg+xml' : 'image/jpeg', b = Utilities.newBlob(bytes, ty, p[1]);
    if (old && !/^image/.test(ty)) old.setContent(b.getDataAsString('UTF-8')); else { if (old) old.setTrashed(true); folder_(p[0]).createFile(b); }
    M[f.path] = f.md5;
  });
  locked_(function () { var m = readJ_('manifest.json', {}); Object.keys(M).forEach(function (k) { m[k] = M[k]; }); writeJ_('manifest.json', m); });
  if (Object.keys(M).some(function (k) { return /^news\//.test(k); })) reindex_(); return Object.keys(M).length;
}
function sync_(a) {
  return locked_(function () {
    var out = { ok: 1, db: {}, ls: {} }, S = readJ_('state.json', {}); S.read = S.read || {}; S.lsAt = S.lsAt || {};
    Object.keys(a.ops || {}).forEach(function (id) { if (okId_(id)) { var p = 'db/' + id + '.json'; writeJ_(p, applyOps_(readJ_(p, {}), a.ops[id])); } });
    var it = folder_('db').getFiles(); while (it.hasNext()) { var f = it.next(), id = f.getName().replace(/\.json$/, ''), at = f.getLastUpdated().getTime(); if (okId_(id) && at > (a.since || 0) - 60e3) out.db[id] = JSON.parse(f.getBlob().getDataAsString('UTF-8')); }
    Object.keys(a.ls || {}).forEach(function (id) { if (okId_(id) && a.ls[id].at > (S.lsAt[id] || 0)) { writeJ_('ls/' + id + '.json', a.ls[id].data); S.lsAt[id] = a.ls[id].at; } });
    Object.keys(S.lsAt).forEach(function (id) { if (S.lsAt[id] > ((a.lsAt || {})[id] || 0)) out.ls[id] = { at: S.lsAt[id], data: readJ_('ls/' + id + '.json', {}) }; });
    Object.keys(a.read || {}).forEach(function (d) { if (okDay_(d) && !S.read[d]) S.read[d] = a.read[d]; }); out.read = S.read; writeJ_('state.json', S); out.now = Date.now(); return out;
  });
}

/* ---------- 每天更新：新闻 + 汇率 ---------- */
function fetch_(list, step) {                                    // 一次 25 个网址，429 的等一下再试一次
  var out = {}, again = []; function run(L, last) {
    for (var i = 0; i < L.length; i += 25) {
      var c = L.slice(i, i + 25), R; if (step) say_({ running: true, step: step, done: i, total: L.length });
      try { R = UrlFetchApp.fetchAll(c.map(function (j) { return { url: j.url, muteHttpExceptions: true, followRedirects: true, headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } }; })); }
      catch (e) { R = c.map(function (j) { try { return UrlFetchApp.fetch(j.url, { muteHttpExceptions: true }); } catch (x) { return null; } }); }
      c.forEach(function (j, k) { var r = R[k], s = r ? r.getResponseCode() : 0; if (s === 200) out[j.id] = r.getContentText('UTF-8'); else if (!last && (s === 429 || s >= 500)) again.push(j); }); Utilities.sleep(250);
    }
  }
  run(list, false); if (again.length) { Utilities.sleep(3000); run(again, true); } return out;
}
function translate_(B, stop) {
  for (var i = 0; i < B.length && Date.now() < stop; i++) {
    say_({ running: true, step: '翻成中文', done: i, total: B.length }); var b = B[i], x = null, src = b.lang === 'iw' ? 'he' : b.lang;
    try { x = LanguageApp.translate(b.text, src, 'zh-CN'); } catch (e) { try { x = LanguageApp.translate(b.text, '', 'zh-CN'); } catch (y) { if (/too many|limit|quota/i.test(String(y))) return; } }
    if (x && !Core.applyBatch(b, x)) for (var k = 0; k < b.parts.length && Date.now() < stop; k++) { try { Core.applyBatch({ parts: [b.parts[k]] }, LanguageApp.translate(b.parts[k].s, src, 'zh-CN').replace(/\n/g, ' ')); } catch (e) {} }
    Utilities.sleep(120);
  }
}
function reindex_(only) {
  var ix = readJ_('news_index.json', []), by = {}; ix.forEach(function (x) { by[x.date] = x; });
  var days = only; if (!days) { days = []; var it = folder_('news').getFiles(); while (it.hasNext()) { var d = it.next().getName().slice(0, 10); if (okDay_(d)) days.push(d); } }
  days.forEach(function (d) { by[d] = Core.headline(readJ_('news/' + d + '.json', { date: d, items: [] })); });
  ix = Object.keys(by).sort().reverse().map(function (d) { return by[d]; }); writeJ_('news_index.json', ix); return ix;
}
function updateNews_(stop) {
  var now = Date.now(), raw = fetch_(Core.jobs(), '抓新闻'); if (Object.keys(raw).length < 5) throw new Error('抓不到新闻');
  var ix = readJ_('news_index.json', []), have = {}, days = {}; ix.forEach(function (x) { have[x.date] = 1; }); ix.slice(0, 4).forEach(function (x) { var d = readJ_('news/' + x.date + '.json', null); if (d) days[x.date] = d; });
  var list = Object.keys(days).sort().map(function (d) { return days[d]; }), known = Core.knownIds(list), items = Core.collect(raw, now, known), more = Core.fillJobs(items, list);
  if (more.length && Date.now() < stop - 90e3) items = items.concat(Core.collect(fetch_(more, '补小国家'), now, known, more));
  translate_(Core.batches(items), stop); var by = Core.split(Core.finish(items), have, now);
  Object.keys(days).forEach(function (d) { if (Core.tagDay(days[d], items) && !by[d]) writeJ_('news/' + d + '.json', days[d]); });
  Object.keys(by).forEach(function (d) { var day = Core.mergeInto(days[d] || { date: d, items: [] }, by[d]); day.updated = now; writeJ_('news/' + d + '.json', day); }); reindex_(Object.keys(by));
}
function fixRaw_(stop) {
  var ix = readJ_('news_index.json', []), left = 0; ix.slice(0, 4).forEach(function (x) {
    if (!x.raw) return; var day = readJ_('news/' + x.date + '.json', null); if (!day) return; var its = Core.rawOf(day); translate_(Core.batches(its), stop); if (Core.rawDone(its)) { writeJ_('news/' + x.date + '.json', day); reindex_([x.date]); } left += day.items.filter(function (y) { return y.raw; }).length;
  }); say_({ running: false }); return left;
}
function updateRates_() {
  var H = readJ_('rates.json', { days: {}, latest: '' }), today = Core.dayOf(Date.now()), need = [];
  for (var i = 0; i <= 180; i++) { var d = new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10); if (!H.days[d]) need.push({ id: d, url: Core.rateUrl(d) }); }
  var R = fetch_(need, '抓汇率'); Object.keys(R).forEach(function (d) { try { var v = Core.pickRates(JSON.parse(R[d])); if (v) H.days[d] = v; } catch (e) {} });
  var ks = Object.keys(H.days).sort(); if (!ks.length || Date.parse(today) - Date.parse(ks[ks.length - 1]) > 2 * 864e5) { try { var v = Core.pickRates(JSON.parse(UrlFetchApp.fetch(Core.RATE_BACKUP, { muteHttpExceptions: true }).getContentText())); if (v) H.days[today] = v; } catch (e) {} ks = Object.keys(H.days).sort(); }
  if (!ks.length) throw new Error('抓不到汇率'); H.latest = ks[ks.length - 1]; H.at = Date.now(); writeJ_('rates.json', H);
  Core.spendWrites(H.days[H.latest], H.latest, today, Date.now()).forEach(function (w) { locked_(function () {
    var p = 'db/' + w.page + '.json'; if (!file_(p)) return; var db = readJ_(p, {}); db.rates = db.rates || {}; db.settings = db.settings || {}; var m = db.settings.main; if (m && m.src === '自己填的' && m.date === today) return; db.rates[w.today] = w.rate; db.settings.main = w.main; writeJ_(p, db);
  }); });
}
function update_(what) {
  var t0 = Date.now(), err = [], stop = t0 + 285e3; say_({ running: true, step: '准备中' });
  if (what !== 'news') try { updateRates_(); } catch (e) { err.push(e.message); }
  if (what !== 'rates') try { updateNews_(stop); PS.setProperty('LASTNEWS', String(Date.now())); } catch (e) { err.push(e.message); }
  locked_(function () { var S = readJ_('state.json', {}); S.lastUpdate = Date.now(); if (what !== 'rates' && !err.length) S.lastNews = Date.now(); S.lastError = err.join('；'); writeJ_('state.json', S); });
  say_({ running: false, error: err.join('；') });
  if (readJ_('news_index.json', []).slice(0, 4).some(function (x) { return x.raw; }) && !ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'later'; })) ScriptApp.newTrigger('later').timeBased().after(12 * 60e3).create();
}
