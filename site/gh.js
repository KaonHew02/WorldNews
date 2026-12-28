/* 世界报报看 · GitHub 版的后台（只有 GitHub 版会载入这个档）。
   新闻、汇率 = 公开的档案，跟程式放在一起。
   行程、花费、打勾 = 不在 GitHub，只在你自己的 Google Drive「世界报报看 GitHub」资料夹，登录才拿得到，拿过的会存在这台机器里。
   登录的户口编号 (client id) 跟 SchedulePlan 用同一个，它不是密码，只能在 kaonhew02.github.io 用；权限只有「这个 app 自己建的档案」。 */
(function () {
  'use strict';
  if (window.top !== window) { document.documentElement.textContent = ''; return; }              // 不给别的网站把它放进框里
  var CID = '334815807347-jdlm9qsvq86r744noadki1561837ssdk.apps.googleusercontent.com', SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var ROOT = '世界报报看 GitHub', DRV = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', PC = 'http://localhost:8790';
  var X = { st: 'idle', msg: '', err: '', at: 0, left: 0, has: false, part: 0, done: null, old: false, on: [] };                    // 给画面看的状态
  function tell(o) { Object.keys(o || {}).forEach(function (k) { X[k] = o[k]; }); X.on.forEach(function (f) { f(X); }); }
  function canon(x) { if (!x || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(canon); var o = {}; Object.keys(x).sort().forEach(function (k) { o[k] = canon(x[k]); }); return o; }
  function same(a, b) { return a === b || JSON.stringify(canon(a)) === JSON.stringify(canon(b)); }
  function okId(s) { return typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s); }
  function okPath(p) { return /^(places|links|meta)\.json$|^(db|ls)\/[a-z0-9-]{1,40}\.json$|^pages\/[a-z0-9-]{1,40}\/(index\.html|g?img\/[\w.-]+\.(jpg|jpeg|png|webp|svg|JPG|JPEG|PNG))$/.test(p) && !/\.\./.test(p); }

  /* ---------- 这台机器里的储存 ---------- */
  var dbp = null;
  function idb() { return dbp || (dbp = new Promise(function (ok, no) { var r = indexedDB.open('worldnews', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { dbp = null; no(new Error('这个浏览器不给存资料（可能开了无痕模式）')); }; })); }
  function get(k, d) { return idb().then(function (b) { return new Promise(function (ok, no) { var r = b.transaction('kv').objectStore('kv').get(k); r.onsuccess = function () { ok(r.result === undefined ? d : r.result); }; r.onerror = function () { no(r.error); }; }); }); }
  function put(k, v) { return idb().then(function (b) { return new Promise(function (ok, no) { var t = b.transaction('kv', 'readwrite'); if (v === undefined) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.oncomplete = function () { ok(v); }; t.onerror = t.onabort = function () { no(new Error('这台机器存不下了')); }; }); }); }
  var line = Promise.resolve(); function turn(f) { var p = line.then(f, f); line = p.catch(function () {}); return p; }       // 改资料一个一个来，不会互相盖掉

  /* ---------- 登录 Google ---------- */
  var tok = '', till = 0, gis = null, ask = null, client = null;
  function live() { return !!tok && Date.now() < till; }
  function preload() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve(); if (gis) return gis;
    return gis = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = function () { ok(); }; s.onerror = function () { gis = null; no(new Error('连不上 Google，请看看网络')); }; document.head.appendChild(s); });
  }
  function login() {                                               // 一定要在按键那一下叫，不然手机会挡住登录窗口
    if (live()) return Promise.resolve(tok);
    return preload().then(function () {
      if (!client) client = google.accounts.oauth2.initTokenClient({ client_id: CID, scope: SCOPE,
        callback: function (r) { var a = ask; ask = null; if (!a) return; if (r.error || !r.access_token) return a.no(new Error('没有登录到，再按一次试试')); if (google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return a.no(new Error('登录时要勾选 Google Drive 那一格')); tok = r.access_token; till = Date.now() + ((r.expires_in || 3600) - 60) * 1000; a.ok(tok); },
        error_callback: function (e) { var a = ask; ask = null; if (a) a.no(new Error(e && e.type === 'popup_failed_to_open' ? '登录窗口被挡住了，请再按一次；还是不行就允许这个网站开新窗口' : '登录窗口关掉了，还没登录到')); } });
      return new Promise(function (ok, no) { if (ask) ask.no(new Error('重新登录')); ask = { ok: ok, no: no }; client.requestAccessToken(); });
    });
  }
  var SPD = 1; function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms * SPD); }); }
  function call(u, o, t) {
    o = o || {}; if (!live()) return Promise.reject(new Error('要先登录 Google')); var h = Object.assign({}, o.headers, { Authorization: 'Bearer ' + tok });
    var ac = window.AbortController ? new AbortController() : null, tm = ac && setTimeout(function () { ac.abort(); }, 150e3);                 // 太久没回答就当作失败，重新试
    return fetch(u, { method: o.method || 'GET', headers: h, body: o.body, signal: ac ? ac.signal : undefined }).catch(function () { return null; }).then(function (r) { clearTimeout(tm); return r && r.status === 403 ? r.text().then(function (x) { return { status: 403, full: /storageQuotaExceeded/.test(x) }; }, function () { return { status: 403 }; }) : r; }).then(function (r) {
      if (r && r.ok) return r; var s = r ? r.status : 0; if (s === 401) { tok = ''; throw new Error('登录过期了，再登录一次'); }
      if (r && r.full) { var f = new Error('Google Drive 满了，要先清一些位置'); f.full = true; throw f; }
      if ((t || 0) < (pc.on ? 7 : 4) && (s === 0 || s === 403 || s === 429 || s >= 500)) return wait(Math.min(30e3, 700 * Math.pow(2, t || 0)) + Math.random() * 400).then(function () { return call(u, o, (t || 0) + 1); });
      if (s === 404) { var e = new Error('Drive 里找不到这个档案'); e.gone = true; throw e; } throw new Error(s ? 'Google Drive 出错 (' + s + ')' : '连不上 Google Drive，请看看网络');
    });
  }

  /* ---------- Drive 里的档案：一个资料夹，档名就是路径 ---------- */
  var files = {}, rootId = '';
  function q(s) { return encodeURIComponent(s); }
  function findRoot(make) {
    return call(DRV + '?pageSize=10&orderBy=createdTime&fields=files(id)&q=' + q("name = '" + ROOT + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false")).then(function (r) { return r.json(); }).then(function (j) {
      if (j.files && j.files[0]) return rootId = j.files[0].id; if (!make) return rootId = '';
      return call(DRV + '?fields=id', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: ROOT, mimeType: 'application/vnd.google-apps.folder' }) }).then(function (r) { return r.json(); }).then(function (f) { return rootId = f.id; });
    });
  }
  function listAll() {
    var out = {}; function page(t) { return call(DRV + '?pageSize=1000&orderBy=createdTime&fields=nextPageToken,files(id,name,md5Checksum)&q=' + q("'" + rootId + "' in parents and trashed = false") + (t ? '&pageToken=' + q(t) : '')).then(function (r) { return r.json(); }).then(function (j) { (j.files || []).forEach(function (f) { if (okPath(f.name) && !out[f.name]) out[f.name] = { id: f.id, md5: f.md5Checksum }; }); return j.nextPageToken ? page(j.nextPageToken) : out; }); }
    return page('').then(function (o) { files = o; return put('files', o); });
  }
  function save(path, blob) {
    var old = files[path], done = function (r) { return r.json().then(function (f) { files[path] = { id: f.id, md5: f.md5Checksum }; return files[path]; }); };
    if (old) return call(UP + '/' + old.id + '?uploadType=media&fields=id,md5Checksum', { method: 'PATCH', headers: { 'content-type': blob.type }, body: blob }).then(done);
    var b = 'wb' + Math.random().toString(36).slice(2) + Date.now().toString(36), body = new Blob(['--' + b + '\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: path, parents: [rootId] }) + '\r\n--' + b + '\r\ncontent-type: ' + blob.type + '\r\n\r\n', blob, '\r\n--' + b + '--']);
    return call(UP + '?uploadType=multipart&fields=id,md5Checksum', { method: 'POST', headers: { 'content-type': 'multipart/related; boundary=' + b }, body: body }).then(done);
  }
  function saveJ(path, o) { return save(path, new Blob([JSON.stringify(o)], { type: 'application/json' })); }
  function load(path) { return files[path] ? call(DRV + '/' + files[path].id + '?alt=media') : Promise.reject(new Error('Drive 里没有 ' + path)); }
  function loadJ(path, d) { return files[path] ? load(path).then(function (r) { return r.json(); }) : Promise.resolve(d); }
  function pool(L, n, f) {                                          // 一次做 n 个，有一个不行就停手
    var i = 0, bad = null, run = []; function step() { if (bad || i >= L.length) return; return f(L[i++]).then(step, function (e) { bad = bad || e; }); }
    for (var k = 0; k < n && k < L.length; k++) run.push(step()); return Promise.all(run).then(function () { if (bad) throw bad; });
  }

  /* ---------- 改动：先存在这台机器，有登录就马上送去 Drive ---------- */
  function applyOps(db, ops) {
    ops.forEach(function (o) {
      if (typeof o.c !== 'string' || typeof o.id !== 'string' || !o.c || !o.id || /__proto__|constructor|prototype/.test(o.c + o.id)) return; var c = db[o.c] = db[o.c] || {};
      if (o.op === 'delete') delete c[o.id]; else if (o.op === 'set') c[o.id] = o.data; else if (o.op === 'update') c[o.id] = Object.assign({}, c[o.id], o.data);
    }); return db;
  }
  function count() { return Promise.all([get('ops', {}), get('lsq', {})]).then(function (r) { var n = 0; Object.keys(r[0]).forEach(function (k) { n += r[0][k].length; }); n += Object.keys(r[1]).filter(function (k) { return !r[0][k]; }).length; if (n !== X.left) tell({ left: n }); return n; }); }
  var ft = 0; function soon() { count(); clearTimeout(ft); if (live()) ft = setTimeout(function () { flush().catch(function (e) { tell({ err: e.message }); }); }, 900); }
  var fl = null; function flush() {
    if (fl) return fl; if (!live() || !rootId) return Promise.resolve();
    return fl = Promise.all([get('ops', {}), get('lsq', {})]).then(function (r) {
      var ops = r[0], lq = r[1], ids = Object.keys(ops), ls = Object.keys(lq);
      return pool(ids, 3, function (id) { var n = ops[id].length, p = 'db/' + id + '.json'; return loadJ(p, {}).then(function (d) { return saveJ(p, applyOps(d, ops[id])).then(function () { return turn(function () { return get('ops', {}).then(function (now) { now[id] = (now[id] || []).slice(n); var rest = now[id]; if (!rest.length) delete now[id]; return Promise.all([put('ops', now), put('db:' + id, applyOps(d, rest)), put('m:' + p, files[p].md5)]); }); }); }); }); })
        .then(function () { return pool(ls, 3, function (id) { var p = 'ls/' + id + '.json'; return get('ls:' + id, {}).then(function (d) { return saveJ(p, d); }).then(function () { return turn(function () { return get('lsq', {}).then(function (now) { if (now[id] === lq[id]) delete now[id]; return Promise.all([put('lsq', now), put('m:' + p, files[p].md5)]); }); }); }); }); });
    }).then(function () { return put('files', files); }).then(count).then(function () { tell({ err: '', at: Date.now() }); return put('at', Date.now()); }).finally(function () { fl = null; });
  }

  /* ---------- 从 Drive 拿新的 ---------- */
  var busy = null;
  function sync() {
    if (busy) return busy; tell({ st: 'busy', msg: '正在看有没有新的', err: '' });
    return busy = findRoot(false).then(function (id) { if (!id) { var e = new Error('Drive 里还没有行程。先在电脑版按「送去 GitHub 版」'); e.empty = true; throw e; } return listAll(); }).then(flush).then(pull).then(function () { return put('at', Date.now()); }).then(function () { return reload(); }).then(function () { tell({ st: 'ok', msg: '', at: Date.now() }); })
      .catch(function (e) { tell({ st: X.has ? 'ok' : 'idle', msg: '', err: e.message }); throw e; }).finally(function () { busy = null; });
  }
  function pull() {
    var want = Object.keys(files).filter(function (p) { return !/\/g?img\//.test(p); }), need = [], n = 0;
    return Promise.all(want.map(function (p) { return get('m:' + p, '').then(function (m) { if (m !== files[p].md5) need.push(p); }); })).then(function () {
      need.sort(function (a, b) { return (/^pages/.test(a) ? 1 : 0) - (/^pages/.test(b) ? 1 : 0); });
      return pool(need, 6, function (p) {
        var md5 = files[p].md5; return load(p).then(function (r) { return /html$/.test(p) ? r.text() : r.json(); }).then(function (v) {
          var m = p.match(/^(db|ls)\/(.+)\.json$/); return turn(function () {
            if (!m) return put('f:' + p, v); if (m[1] === 'db') return get('ops', {}).then(function (o) { return put('db:' + m[2], applyOps(v, o[m[2]] || [])); }); return get('lsq', {}).then(function (o) { return o[m[2]] ? null : put('ls:' + m[2], v); });
          });
        }).then(function () { return put('m:' + p, md5); }).then(function () { n++; tell({ msg: '正在拿行程 ' + n + '/' + need.length }); });
      });
    });
  }
  function reload() { return get('f:places.json', null).then(function (p) { X.has = !!p; if (window.WB_BOOT) return window.WB_BOOT(); }); }

  /* ---------- 画面要的东西 ---------- */
  function file(p) { return fetch(p, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('拿不到资料 (' + r.status + ')'); return r.json(); }, function () { throw new Error('现在没有网络'); }); }
  var S = { lastNews: 0 }, sAt = 0;
  function state() { if (Date.now() - sAt < 6e5) return Promise.resolve(S); return file('data/state.json').then(function (s) { sAt = Date.now(); return S = s; }).catch(function () { return S; }); }
  function spendOps(id, meta, rates) {                                                            // 花费网页的每日汇率
    var s = (meta.spend || []).filter(function (x) { return x.page === id; }); if (!s.length || !rates.latest) return []; var today = Core.dayOf(Date.now()), w = Core.spendWrites(rates.days[rates.latest], rates.latest, today, Date.now(), s)[0];
    return w ? [{ c: 'rates', id: today, op: 'set', data: w.rate }, { c: 'settings', id: 'main', op: 'set', data: w.main }] : [];
  }
  var A = {
    boot: function () {
      sAt = 0; return Promise.all([state(), file('data/news_index.json').catch(function () { return []; }), file('data/rates.json').catch(function () { return { days: {}, latest: '' }; }), get('f:places.json', null), get('f:links.json', {}), get('read', {}), get('at', 0), get('m:places.json', ''), file('ver.json').catch(function () { return null; })]).then(function (r) {
        var p = r[3]; X.old = !!p && !!r[8] && Array.isArray(r[8].p) && r[8].p.indexOf(r[7]) > 0;          // 手上的行程是旧的，新的还在电脑版没送来
        X.has = !!p; X.at = r[6]; if (X.st !== 'busy') X.st = p ? 'ok' : 'idle'; count(); A.rates = r[2];
        return { places: p ? p.places : [], tools: p ? p.tools : [], links: r[4], rates: r[2], index: r[1], countries: Core.COUNTRIES.map(function (c) { return [c.cc, c.zh, c.region]; }), today: Core.dayOf(Date.now()), read: r[5], lastNews: r[0].lastNews || 0, lastError: r[0].lastError || '', status: { running: false }, mode: 'gh', cloud: null };
      });
    },
    status: function () { return state().then(function (s) { return { running: false, lastNews: s.lastNews || 0 }; }); },
    refresh: function () { sAt = 0; return Promise.resolve(true); },
    news: function (a) { if (!/^\d{4}-\d\d-\d\d$/.test(a.date)) throw new Error('日期不对'); return file('data/news/' + a.date + '.json'); },
    search: function (a) {
      var w = Core.t2s(String(a.q || '').trim().toLowerCase()).split(/\s+/).filter(Boolean), out = []; if (!w.length) return Promise.resolve(out);
      return file('data/news_index.json').then(function (ix) { var i = 0; function step() { if (i >= ix.length || out.length >= 200) return out; var L = ix.slice(i, i + 6); i += 6; return Promise.all(L.map(function (x) { return file('data/news/' + x.date + '.json').catch(function () { return { items: [] }; }); })).then(function (D) { D.forEach(function (d, k) { d.items.forEach(function (it) { var h = (it.t + ' ' + it.s + ' ' + it.src + ' ' + it.cc.map(function (c) { return Core.BYCC[c] ? Core.BYCC[c].zh : ''; }).join(' ')).toLowerCase(); if (out.length < 200 && w.every(function (s) { return h.indexOf(s) >= 0; })) out.push(Object.assign({}, it, { date: L[k].date })); }); }); return step(); }); } return step(); });
    },
    page: function (a) {
      if (!okId(a.id)) throw new Error('没有这一页'); return Promise.all([get('f:pages/' + a.id + '/index.html', null), get('db:' + a.id, {}), get('ls:' + a.id, {}), get('f:meta.json', {})]).then(function (r) {
        if (r[0] === null) throw new Error('这一页还没拿到，请先登录 Google'); var ops = spendOps(a.id, r[3], A.rates || { days: {} }), m = r[1].settings && r[1].settings.main;
        if (ops.length && !(m && m.date === ops[1].data.date)) return A.write({ id: a.id, ops: ops }).then(function (db) { return { html: r[0], db: db, ls: r[2] }; }); return { html: r[0], db: r[1], ls: r[2] };
      });
    },
    db: function (a) { return get('db:' + a.id, {}); },
    write: function (a) {
      if (!okId(a.id) || !Array.isArray(a.ops)) throw new Error('不行');
      return turn(function () { return Promise.all([get('db:' + a.id, {}), get('ops', {})]).then(function (r) { var d = applyOps(r[0], a.ops), o = r[1]; (o[a.id] = o[a.id] || []).push.apply(o[a.id], a.ops); return Promise.all([put('ops', o), put('db:' + a.id, d)]).then(function () { return d; }); }); }).then(function (d) { soon(); return d; });
    },
    ls: function (a) { if (!okId(a.id) || !a.data) throw new Error('不行'); return turn(function () { return Promise.all([get('ls:' + a.id, {}), get('lsq', {})]).then(function (r) { if (same(r[0], a.data)) return; r[1][a.id] = Date.now(); return Promise.all([put('ls:' + a.id, a.data), put('lsq', r[1])]); }); }).then(function () { soon(); return true; }); },
    read: function (a) { return turn(function () { return get('read', {}).then(function (r) { r[a.date] = Date.now(); return put('read', r); }); }); }
  };
  function img(id, p) {
    var k = 'pages/' + id + '/' + p; if (!okId(id) || !okPath(k)) return Promise.reject(new Error('没有这张照片'));
    return Promise.all([get('i:' + k, null), get('files', {})]).then(function (r) {
      if (!Object.keys(files).length) files = r[1]; var f = files[k]; if (r[0] && (!f || r[0].md5 === f.md5)) return { blob: r[0].blob };
      if (!f) throw new Error('没有这张照片'); if (!live()) { if (r[0]) return { blob: r[0].blob }; tell({ needPic: true }); throw new Error('照片要登录 Google 才拿得到'); }
      return load(k).then(function (x) { return x.blob(); }).then(function (b) { put('i:' + k, { md5: f.md5, blob: b }).catch(function () {}); return { blob: b }; });
    });
  }
  function start() { return login().then(function () { tell({ needPic: false }); return sync(); }); }       // 按「登录 Google」
  function forget() { return idb().then(function (b) { b.close(); dbp = null; return new Promise(function (ok, no) { var r = indexedDB.deleteDatabase('worldnews'); r.onsuccess = ok; r.onerror = r.onblocked = function () { no(new Error('还有别的窗口开着，先关掉')); }; }); }).then(function () { if (tok && window.google) try { google.accounts.oauth2.revoke(tok); } catch (e) {} tok = ''; files = {}; rootId = ''; location.reload(); }); }
  setInterval(function () { if (live() && !busy && X.part && hasPc()) pcSync().catch(function () {}); }, 60e3);            // 没送完：自己再试
  setInterval(function () { if (!X.part && live() && !busy && !document.hidden && X.st === 'ok' && !pc.on) sync().catch(function () {}); }, 180e3);
  document.addEventListener('visibilitychange', function () { if (document.hidden && live()) flush().catch(function () {}); });
  addEventListener('online', function () { if (live()) flush().catch(function () {}); });

  /* ---------- 三方比对：上次一样的地方 b，电脑 p，Drive d。两边都改过的合起来，不会丢掉谁的 ---------- */
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function merge(b, p, d, deep) {
    if (same(p, d)) return p; if (same(p, b)) return d; if (same(d, b)) return p; if (p === undefined) return d; if (d === undefined) return p;
    if (deep > 0 && obj(p) && obj(d)) { var o = {}, B = obj(b) ? b : {}; Object.keys(Object.assign({}, d, p)).forEach(function (k) { if (/^(__proto__|constructor|prototype)$/.test(k)) return; var v = merge(B[k], p[k], d[k], deep - 1); if (v !== undefined) o[k] = v; }); return o; }
    return p;
  }
  function diff(a, m) { var ops = []; Object.keys(Object.assign({}, a, m)).forEach(function (c) { var x = a[c] || {}, y = m[c] || {}; Object.keys(Object.assign({}, x, y)).forEach(function (id) { if (!same(x[id], y[id])) ops.push(y[id] === undefined ? { op: 'delete', c: c, id: id } : { op: 'set', c: c, id: id, data: y[id] }); }); }); return ops; }

  /* ---------- 电脑版把东西送上来：电脑版开这个窗口，两个窗口直接讲话，只认 localhost:8790 ---------- */
  var pc = { on: false, w: null, cb: {}, n: 0 };
  function rpc(op, a) { return new Promise(function (ok, no) { var i = ++pc.n, t = setTimeout(function () { delete pc.cb[i]; no(new Error('电脑版没有回答，别关掉它的窗口')); }, 120e3); pc.cb[i] = function (d) { clearTimeout(t); d.err ? no(new Error(d.err)) : ok(d.ok); }; pc.w.postMessage({ wbs: 1, i: i, op: op, a: a }, PC); }); }
  addEventListener('message', function (e) { if (e.origin !== PC || !pc.w || e.source !== pc.w || !e.data || e.data.wbs !== 1) return; var f = pc.cb[e.data.i]; if (f) { delete pc.cb[e.data.i]; f(e.data); } });
  function hasPc() { return !!(window.opener && !window.opener.closed); }
  function gone() { return !hasPc(); }
  /* 送的时候跟浏览器讲「我在忙」，不然窗口被盖住太久会被冻起来 */
  function hold(f) { var w = null; if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (x) { w = x; }).catch(function () {}); function off() { if (w) w.release().catch(function () {}); } return (navigator.locks ? navigator.locks.request('wbsend' + Math.random(), f) : f()).then(function (v) { off(); return v; }, function (e) { off(); throw e; }); }
  addEventListener('beforeunload', function (e) { if (pc.on) { e.preventDefault(); e.returnValue = ''; } });
  function pcSync() {
    if (busy) return busy.catch(function () {}).then(pcSync); pc.w = window.opener; pc.on = true; tell({ st: 'busy', msg: '正在跟电脑版比对', err: '', part: 0, done: null }); var L, n = 0, all = 0, start = 0;
    function left() { return Object.keys(L.files).filter(function (p) { return okPath(p) && (!files[p] || files[p].md5 !== L.files[p]); }); }
    function note() { var s = {}; Object.keys(L.files).forEach(function (p) { if (files[p]) s[p] = files[p].md5; }); return put('files', files).then(function () { return rpc('sent', { files: s }); }); }            // 讲给电脑版听：哪些已经在 Drive
    function show() { var m = '正在上传 ' + (start + n) + '/' + all; document.title = (start + n) + '/' + all + ' · 世界报报看'; tell({ msg: m }); if (n % 5 === 0) rpc('prog', { t: m }).catch(function () {}); }
    function send(list) {                                          // 有一个不行就先跳过，等一下再补；连续很多个不行才停
      var miss = [], stop = null, row = 0, last = null;
      return pool(list, 5, function (p) {
        if (stop) { miss.push(p); return Promise.resolve(); }
        return rpc('get', { path: p }).then(function (b) { return save(p, b); }).then(function () { n++; row = 0; show(); if (n % 50 === 0) return note(); }, function (e) { miss.push(p); last = e; if (++row >= 10 || !live() || e.full || gone()) stop = e; });
      }).then(function () { return { miss: miss, last: last, end: !!stop && (!live() || stop.full || gone()) }; });
    }
    function rounds(list, k) { return send(list).then(function (r) { if (!r.miss.length) return; if (r.end || k >= 4) throw r.last; tell({ msg: '有 ' + r.miss.length + ' 个没送到，等一下再补' }); return wait(20e3).then(function () { return rounds(r.miss, k + 1); }); }); }
    function mix() {                                               // 花费和打勾：两边合起来
      tell({ msg: '正在合并花费和打勾' }); return pool(['db', 'ls'].reduce(function (a, k) { var ids = {}; Object.keys(L[k]).forEach(function (id) { ids[id] = 1; }); Object.keys(files).forEach(function (p) { var m = p.match(/^(db|ls)\/(.+)\.json$/); if (m && m[1] === k) ids[m[2]] = 1; }); return a.concat(Object.keys(ids).filter(okId).map(function (id) { return [k, id]; })); }, []), 3, function (t) {
        var k = t[0], id = t[1], p = k + '/' + id + '.json', base = (L.base[k] || {})[id], mine = L[k][id] || {}; return loadJ(p, undefined).then(function (d) {
          var m = d === undefined ? mine : merge(base === undefined ? {} : base, mine, d, k === 'db' ? 3 : 1), go = Promise.resolve(); if (!same(m, d)) go = saveJ(p, m);
          return go.then(function () { return same(m, mine) ? 0 : rpc('apply', k === 'db' ? { k: k, id: id, ops: diff(mine, m) } : { k: k, id: id, data: m }); }).then(function () { return rpc('base', { k: k, id: id, data: m }); });
        });
      });
    }
    function img(p) { return /\/g?img\//.test(p); }
    return busy = hold(function () {
      return Promise.all([rpc('list'), findRoot(true).then(listAll)]).then(function (r) { L = r[0]; return flush(); }).then(function () { all = Object.keys(L.files).filter(okPath).length; start = all - left().length; return note(); })
        .then(function () { return rounds(left().filter(function (p) { return !img(p); }), 0); }).then(mix).then(function () { return rounds(left().filter(img), 0); })            // 先网页，再花费和打勾，照片最后
        .then(note).then(function () { if (left().length) throw new Error('有档案跟电脑的不一样，再对一次'); }).then(pull).then(reload).then(function () { return put('at', Date.now()); }).then(function () { document.title = '送好了 · 世界报报看'; tell({ st: 'ok', msg: '', at: Date.now(), done: n, part: 0 }); rpc('prog', { t: '' }).catch(function () {}); });
    }).catch(function (e) {
      var k = L ? left().length : -1; document.title = '还没送完 · 世界报报看'; tell({ st: X.has ? 'ok' : 'idle', msg: '', err: live() ? e.message : '登录过期了（一次大约一小时），再登录就会接着送。', part: k || -1 });
      if (!gone()) { if (L) note().catch(function () {}); rpc('prog', { t: '' }).catch(function () {}); } throw e;
    }).finally(function () { busy = null; pc.on = false; });
  }

  window.WB_ASSET = { 'logo.svg': 'logo.svg', 'wordmark.svg': 'wordmark.svg' };
  window.WB_GH = { x: X, live: live, preload: function () { preload().catch(function () {}); }, start: start, forget: forget, img: img, hasPc: hasPc, pcSync: function () { return login().then(pcSync); }, _: { merge: merge, diff: diff, applyOps: applyOps, okPath: okPath },
    api: function (n, a) { return new Promise(function (ok) { if (!Object.prototype.hasOwnProperty.call(A, n) || typeof A[n] !== 'function') throw new Error('没有这个功能'); ok(A[n](a || {})); }); } };
  if ('serviceWorker' in navigator) {                               // 第一次来：把最新几天的新闻也存起来，没网也能看
    navigator.serviceWorker.addEventListener('controllerchange', function () { fetch('data/state.json'); fetch('data/rates.json'); fetch('data/news_index.json').then(function (r) { return r.json(); }).then(function (x) { x.slice(0, 3).forEach(function (d) { fetch('data/news/' + d.date + '.json'); }); }).catch(function () {}); });
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
