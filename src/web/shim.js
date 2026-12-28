/* 塞进每一页网页最前面的「资料桥」：代替 Claude 的数据库和手机的储存，让花费记录、打勾照样能存。
   window.__WB = {tk, db, ls, links, lazy} 由 app 先放好。 */
(function () {
  var W = window.__WB, D = W.db || {}, L = W.ls || {}, subs = [], wait = {}, rid = 0;
  function up(m) { m.tk = W.tk; try { parent.postMessage(m, '*'); } catch (e) {} }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  up({ k: 'hi' });

  /* ---- 小屏幕（iPhone X 宽 375）：太长的一行自己换行，整页不会左右滑 ---- */
  var css = document.createElement('style'); css.textContent = '@media(max-width:480px){.tag,.links a,.bi a{white-space:normal!important}.links a{display:inline-block}.row>*{min-width:0}}'; document.documentElement.appendChild(css);

  /* ---- 网页里面的 # 跳页（换一天、换分页）：先用浏览器自己的，不动的话由这里换 ---- */
  var VH = null, RH = location.hash;
  function un(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  window.__WBL = {
    get hash() { if (location.hash !== RH) { RH = location.hash; VH = null; } return VH === null ? location.hash : VH; },
    set hash(v) {
      v = String(v); if (v && v[0] !== '#') v = '#' + v; if (v === '#') v = ''; if (un(v) === un(this.hash)) return;
      if (VH === null) { try { location.hash = v; } catch (e) {} if (un(location.hash) === un(v)) { RH = location.hash; return; } }
      VH = v; setTimeout(function () { var t = document.getElementById(un(v.slice(1))); if (t) t.scrollIntoView(); dispatchEvent(new Event('hashchange')); }, 0);
    } };
  if (W.go) window.__WBL.hash = W.go;                                // 一打开就到那一趟
  /* ---- 只看一部分：花费、订位清单、整理清单，从整份攻略里面抽出来 ---- */
  if (W.cut) document.documentElement.style.visibility = 'hidden';      // 剪好才给人看，不会先闪一下整份攻略
  if (W.cut) addEventListener('DOMContentLoaded', function () {
    document.documentElement.style.visibility = ''; var keep = [], hid = [], shown = [];
    function off(n) { if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName)) { n.style.setProperty('display', 'none', 'important'); hid.push(n); } }
    function txt(n) { return n.textContent.replace(/\s+/g, ' ').trim(); }
    W.cut.forEach(function (c) {
      var v = document.getElementById('v-' + c[0]) || document.getElementById(c[0]); if (!v) return; keep.push(v); if (v.hidden) { v.hidden = false; shown.push(v); }
      if (!c[1].length && !c[2].length) return; var g = [], cur = { h: null, n: [] };
      [].slice.call(v.children).forEach(function (n) { if (n.tagName === 'H2') { g.push(cur); cur = { h: n, n: [] }; } cur.n.push(n); }); g.push(cur);
      g.forEach(function (x) {
        if (x.h && c[1].indexOf(txt(x.h)) >= 0) return; var ok = false;
        if (c[2].length) x.n.forEach(function (n) {
          var tr = [].slice.call(n.querySelectorAll('tr')), hit = tr.filter(function (r) { return r.children[0] && c[2].indexOf(txt(r.children[0])) >= 0; }); if (!hit.length || ok) { off(n); return; }
          ok = true; tr.forEach(function (r) { if (hit.indexOf(r) < 0) off(r); });
        }); else x.n.forEach(off);
      });
    });
    if (!keep.length) return;
    (function walk(n) { [].slice.call(n.children).forEach(function (x) { if (keep.indexOf(x) >= 0) return; if (keep.some(function (k) { return x.contains(k); })) walk(x); else off(x); }); })(document.body);
    keep.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    if (!keep[0].querySelector('h1') || keep[0].querySelector('h1').style.display === 'none') { var h = document.createElement('h1'); h.textContent = W.ct; keep[0].insertBefore(h, keep[0].firstChild); }
    scrollTo(0, 0); up({ k: 'cut', n: keep.length });
    addEventListener('hashchange', function () { if (!hid) return; hid.forEach(function (n) { n.style.removeProperty('display'); }); hid = null; });      // 按了里面的「看第几天」，就变回整份攻略
  });
  var META = { fromCache: false, hasPendingWrites: false };

  /* ---- 数据库 ---- */
  function parts(p) { var a = String(p).replace(/^\/+|\/+$/g, '').split('/'); return { c: a.slice(0, -1).join('/'), id: a[a.length - 1] }; }
  function docSnap(c, id) { var v = D[c] && D[c][id], has = v !== undefined; return { id: id, exists: has, data: function () { return has ? clone(v) : undefined; }, get: function (k) { return has ? clone(v[k]) : undefined; }, metadata: META, ref: docRef(c, id) }; }
  function send(ops) {
    var ch = {}; ops.forEach(function (o) {
      var col = D[o.c] = D[o.c] || {}; ch[o.c] = 1;
      if (o.op === 'delete') delete col[o.id]; else if (o.op === 'update') col[o.id] = Object.assign({}, col[o.id], o.data); else col[o.id] = o.data;
    });
    notify(ch); var r = ++rid; up({ k: 'write', rid: r, ops: ops });
    return new Promise(function (ok, no) { wait[r] = { ok: ok, no: no }; });
  }
  function docRef(c, id) {
    return { id: id, path: c + '/' + id,
      get: function () { return Promise.resolve(docSnap(c, id)); },
      set: function (d, o) { return send([{ op: o && o.merge ? 'update' : 'set', c: c, id: id, data: clone(d) }]); },
      update: function (d) { return send([{ op: 'update', c: c, id: id, data: clone(d) }]); },
      delete: function () { return send([{ op: 'delete', c: c, id: id }]); },
      onSnapshot: function (cb) { return sub(c, function () { cb(docSnap(c, id)); }); },
      collection: function (n) { return query(c + '/' + id + '/' + n, []); } };
  }
  function query(c, F) {
    function run() {
      var ids = Object.keys(D[c] || {}), a = ids.map(function (i) { return docSnap(c, i); });
      F.forEach(function (f) {
        if (f.w) a = a.filter(function (d) { var v = (D[c][d.id] || {})[f.w[0]], x = f.w[2]; switch (f.w[1]) { case '==': return v === x; case '!=': return v !== x; case '<': return v < x; case '<=': return v <= x; case '>': return v > x; case '>=': return v >= x; case 'in': return x.indexOf(v) >= 0; case 'array-contains': return Array.isArray(v) && v.indexOf(x) >= 0; } return true; });
        if (f.o) a.sort(function (p, q) { var x = D[c][p.id][f.o[0]], y = D[c][q.id][f.o[0]]; return (x < y ? -1 : x > y ? 1 : 0) * (f.o[1] === 'desc' ? -1 : 1); });
        if (f.l) a = a.slice(0, f.l);
      });
      return { docs: a, empty: !a.length, size: a.length, metadata: META, forEach: function (g) { a.forEach(g); }, docChanges: function () { return a.map(function (d) { return { type: 'added', doc: d }; }); } };
    }
    return { path: c, get: function () { return Promise.resolve(run()); }, onSnapshot: function (cb) { return sub(c, function () { cb(run()); }); },
      where: function (a, b, v) { return query(c, F.concat({ w: [a, b, v] })); }, orderBy: function (a, b) { return query(c, F.concat({ o: [a, b] })); }, limit: function (n) { return query(c, F.concat({ l: n })); },
      doc: function (id) { return docRef(c, id || nid()); }, add: function (d) { var r = docRef(c, nid()); return r.set(d).then(function () { return r; }); } };
  }
  function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function sub(c, f) { var s = { c: c, f: f }; subs.push(s); setTimeout(function () { if (subs.indexOf(s) >= 0) f(); }, 0); return function () { subs = subs.filter(function (x) { return x !== s; }); }; }
  function notify(ch) { setTimeout(function () { subs.slice().forEach(function (s) { if (ch[s.c]) try { s.f(); } catch (e) { console.error(e); } }); }, 0); }
  var db = { collection: function (p) { return query(p, []); }, doc: function (p) { var a = parts(p); return docRef(a.c, a.id); } };
  var user = { id: function () { return Promise.resolve('me'); }, can: function () { return Promise.resolve(true); } };
  window.claude = { use: function (n) { return Promise.resolve(n === 'db' ? db : n === 'user' ? user : null); } };

  /* ---- 储存：每一页自己一份，不会互相盖掉 ---- */
  function store(M, save) {
    return { getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(M, k) ? M[k] : null; }, setItem: function (k, v) { M[String(k)] = String(v); save(); }, removeItem: function (k) { delete M[String(k)]; save(); }, clear: function () { Object.keys(M).forEach(function (k) { delete M[k]; }); save(); }, key: function (i) { var a = Object.keys(M); return i < a.length ? a[i] : null; }, get length() { return Object.keys(M).length; } };
  }
  var LS = store(L, function () { up({ k: 'ls', data: L }); }), SS = store({}, function () {});
  try { Object.defineProperty(window, 'localStorage', { configurable: true, value: LS }); } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { configurable: true, value: SS }); } catch (e) {}

  /* ---- 复制：框里面拿不到剪贴簿时，交给外面做 ---- */
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { var r = ++rid; up({ k: 'copy', rid: r, text: String(t) }); return new Promise(function (ok, no) { wait[r] = { ok: ok, no: no }; }); } } }); } catch (e) {}

  /* ---- 外面传进来的 ---- */
  addEventListener('message', function (e) {
    var m = e.data; if (e.source !== parent || !m || m.tk !== W.tk) return;
    if (m.k === 'done') { var w = wait[m.rid]; delete wait[m.rid]; if (w) m.err ? w.no(new Error(m.err)) : w.ok(); }
    if (m.k === 'db') { var ch = {}; Object.keys(D).concat(Object.keys(m.db)).forEach(function (c) { if (JSON.stringify(D[c]) !== JSON.stringify(m.db[c])) { ch[c] = 1; D[c] = m.db[c] || {}; } }); notify(ch); }
    if (m.k === 'img') { if (m.blob) m.url = URL.createObjectURL(m.blob); (imgs[m.path] || []).forEach(function (x) { x.src = m.url; }); got[m.path] = m.url; delete imgs[m.path]; }
  });

  /* ---- 连结：旧的 claude.ai 网页连结 → 直接开 app 里面那一页 ---- */
  addEventListener('click', function (e) {
    if (e.defaultPrevented) return; var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
    var h = a.getAttribute('href') || '', m = h.match(/^https:\/\/claude\.ai\/(?:code\/|public\/)?artifacts?\/([\w-]+)/);
    if (h[0] === '#') { e.preventDefault(); var id = un(h.slice(1)), was = window.__WBL.hash; window.__WBL.hash = h.slice(1); if (was === window.__WBL.hash) { var t = id && document.getElementById(id); if (t) t.scrollIntoView(); else if (!id) scrollTo(0, 0); } return; }
    if (m && W.links[m[1]]) { e.preventDefault(); up({ k: 'open', id: W.links[m[1]] }); return; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) && !/^javascript:/i.test(h)) { a.target = '_blank'; a.rel = 'noopener'; }
  });

  /* ---- 照片：跟 app 要，看到才拿 ---- */
  var imgs = {}, got = {}, io = null;
  function want(x) { var p = x.getAttribute('data-wsrc'); x.removeAttribute('data-wsrc'); if (got[p]) { x.src = got[p]; return; } if (imgs[p]) { imgs[p].push(x); return; } imgs[p] = [x]; up({ k: 'img', path: p }); }
  function scan(n) { if (!n.querySelectorAll) return; var a = [].slice.call(n.querySelectorAll('img[data-wsrc]')); if (n.matches && n.matches('img[data-wsrc]')) a.push(n); a.forEach(function (x) { if (io) io.observe(x); else want(x); }); }
  {
    if (window.IntersectionObserver) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); want(e.target); } }); }, { rootMargin: '700px' });
    new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, scan); }); }).observe(document, { childList: true, subtree: true });
  }
  addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.getAttribute('src')) up({ k: 'err', text: '照片打不开 ' + t.src.slice(0, 120) }); }, true);
  addEventListener('error', function (e) { if (e.message) up({ k: 'err', text: String(e.message) + ' @' + e.lineno }); });
  addEventListener('unhandledrejection', function (e) { up({ k: 'err', text: 'promise: ' + String(e.reason && e.reason.message || e.reason) }); });
  addEventListener('DOMContentLoaded', function () { up({ k: 'ready', title: document.title }); });
})();
