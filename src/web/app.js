/* 世界报报看 · 画面。电脑版 (server.js)、Google 版 (Code.gs)、GitHub 版 (gh.js) 用同一份。 */
(function () {
'use strict';
var G = !!(window.google && google.script && google.script.run), H = window.WB_GH || null;
var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
var main = $('#main'), B = null, NEWS = {}, memo = {};
try { memo = JSON.parse(localStorage.getItem('wb') || '{}'); } catch (e) {}
function keep() { try { localStorage.setItem('wb', JSON.stringify(memo)); } catch (e) {} }

/* ---------- 跟后台说话 ---------- */
function api(name, a) {
  if (H) return H.api(name, a);
  if (G) return new Promise(function (ok, no) { google.script.run.withSuccessHandler(function (s) { ok(JSON.parse(s)); }).withFailureHandler(function (e) { no(new Error(e && e.message || '连不上 Google')); }).api(name, JSON.stringify(a || {})); });
  return fetch('/api/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || '出错了'); return j; }); }, function () { throw new Error('连不上，请关掉再重新打开 app'); });
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function url(u) { return /^https?:\/\//i.test(u) ? esc(u) : '#'; }
var tT; function toast(s) { var t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { t.classList.remove('on'); }, 3200); }

/* ---------- 换页的网址：Google 的框里 # 连结不会动，要用 Google 给的方法（手机的「上一页」也靠它） ---------- */
var HS = '', GH = G && google.script.history;
function hash() { return G ? HS : location.hash; }
function goTo(h) { if (!G) { location.hash = h; return; } if (h === HS) return; HS = h; try { GH.push({ h: h }, {}, h.slice(1)); } catch (e) {} route(false); }
function asHash(l) { var h = l && l.hash ? '#' + String(l.hash).replace(/^#/, '') : ''; return /^#\//.test(h) ? h : ''; }
if (G) {
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (a) { e.preventDefault(); goTo(a.getAttribute('href')); } });
  try { GH.setChangeHandler(function (e) { HS = (e.state && e.state.h) || asHash(e.location); if (B) route('pop'); }); } catch (e) {}
}

/* ---------- 图示 ---------- */
var P = {
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7.500 9h6M7.500 12.500h6M7.500 16h3.500"/>',
  paper: '<path d="M5 4h14v5H5zM5 9v11M19 9v11M5 15h14M8 9v6M12 9v6M16 9v6M8 15v5M12 15v5M16 15v5"/>',
  world: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5.500 5 5.500 12 0 17M12 3.500c-5.500 5-5.500 12 0 17"/>',
  rates: '<circle cx="9" cy="9.500" r="5.500"/><path d="M14.800 7.700a5.500 5.500 0 1 1-7 7.400M9 7v5M7.300 8.500h3.400"/>',
  go: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>', cam: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  spend: '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', list: '<path d="M4 6.500l1.500 1.500L8 5M4 12.500l1.500 1.500L8 11M4 18.500l1.500 1.500L8 17M11.500 6.500H20M11.500 12.500H20M11.500 18.500H20"/>',
  bag: '<path d="M5 8h14v12H5zM9 8V5h6v3M9 12v4M15 12v4"/>', gift: '<path d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-5 0-5-5-2-5 1.500 0 2 2.500 2 5zM12 9c5 0 5-5 2-5-1.500 0-2 2.500-2 5z"/>', tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.500" cy="8.500" r="1.300"/>', cal: '<path d="M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7"/>',
  mine: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
  chev: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', re: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>', out: '<path d="M13 5h6v6M19 5l-9 9M10 6H5v13h13v-5"/>', find: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5 5"/>'
};
function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>'; }
function pic(l) { return /花费|预算/.test(l) ? 'spend' : /打卡/.test(l) ? 'cam' : /整理/.test(l) ? 'bag' : /订位|清单/.test(l) && !/礼物/.test(l) ? 'list' : /礼物/.test(l) ? 'gift' : /查价|价/.test(l) ? 'tag' : /月历/.test(l) ? 'cal' : 'go'; }
function flag(cc) { return '<img class="flag" src="https://flagcdn.com/w40/' + cc.toLowerCase() + '.png" alt="" loading="lazy">'; }
document.addEventListener('error', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('flag')) t.style.visibility = 'hidden'; }, true);

/* ---------- 日期 ---------- */
var WK = '日一二三四五六';
function D(d) { var p = d.split('-').map(Number), w = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); return { y: p[0], m: p[1], d: p[2], md: p[1] + ' 月 ' + p[2] + ' 日', w: '星期' + WK[w] }; }
function addD(d, n) { return new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10); }
function hm(ms) { return new Date(ms + 288e5).toISOString().slice(11, 16); }
function ago(ms) { var h = (Date.now() - ms) / 36e5; return h < 0.1 ? '刚刚' : h < 1 ? Math.round(h * 60) + ' 分钟前' : h < 24 ? Math.round(h) + ' 小时前' : (function () { var x = new Date(ms + 288e5); return (x.getUTCMonth() + 1) + '/' + x.getUTCDate(); })(); }

/* ---------- 资料 ---------- */
var CN = {}, RG = {}, PL = {}, PG = {}, TREE = [], TRIP = [];
function setBoot(b) {
  B = b; CN = {}; RG = {}; PL = {}; PG = {}; TREE = []; TRIP = ['MY'];
  b.countries.forEach(function (c) { CN[c[0]] = c[1]; RG[c[0]] = c[2]; });
  var X = { HK: ['HK', 'MO'], NO: ['NO', 'FI', 'DK'] };
  b.places.forEach(function (p) {
    PL[p.id] = p; p.pages.forEach(function (g) { PG[g.id] = { p: p, g: g }; });
    (X[p.cc] || [p.cc]).forEach(function (c) { if (TRIP.indexOf(c) < 0) TRIP.push(c); });
    var n = TREE.filter(function (x) { return x.n === p.path[0]; })[0]; if (!n) TREE.push(n = { n: p.path[0], cc: p.cc, kids: [], num: 0 }); n.num++;
    var v = n.kids.filter(function (x) { return x.n === p.path[1]; })[0]; if (!v) n.kids.push(v = { n: p.path[1], pl: [] }); v.pl.push(p);
  });
  b.tools.forEach(function (g) { PG[g.id] = { p: null, g: g }; }); setAtlas();
}
/* 全世界的国家和行程（world 那一页带来的 atlas）：cn = 中国每个省，l = 每个洲的国家，t = 每一趟 [名字, 一句话, 几天, 最少, 最多, 最好的月份, 有详细攻略的地方, 先看局势, 短名字]，h = 每一趟放在哪里（只放一次），x = 详细攻略里面抽出来的分页 */
var AT = null;
function setAtlas() {
  AT = null; var w = PG.world && PG.world.g, a = w && w.atlas; if (!a || !a.l || !a.t || !a.cn) return; var t = a.t, used = {}, by = {}, rows = [];
  function items(ids) { var s = {}; return ids.filter(function (k) { return t[k]; }).map(function (k) { var p = PL[t[k][6]], x = { k: k, p: p }; if (p) { x.dup = !!s[p.id]; s[p.id] = used[p.id] = 1; } return x; }); }
  function row(n, cc, ids, why, up, w) { var x = by[n] = { n: n, cc: cc, it: items(ids), why: why || '', up: up, w: (w || []).filter(function (k) { return t[k]; }) }; rows.push(x); return x; }
  var cn = { n: '中国', cc: 'CN', it: [], up: '亚洲', why: '', w: [] }, G = a.l.map(function (g) { return { n: g[0], rows: g[1].map(function (z) { return row(z[0], z[1], z[2], z[3], g[0], z[4]); }) }; });
  cn.kids = a.cn.map(function (z) { return row(z[0], '', z[2], '', '中国', z[3]); });
  B.places.forEach(function (p) {                                    // 不在清单里的（去过的、另外一版）也放回自己的国家
    if (used[p.id]) return; var x = (p.cc === 'CN' ? cn.kids : rows).filter(function (r) { return p.cc === 'CN' ? p.path[1].indexOf(r.n) >= 0 : r.cc === p.cc; })[0]; if (x) x.it.push({ p: p });
  });
  rows.forEach(function (r) { r.it = r.it.filter(function (x) { return x.p; }).concat(r.it.filter(function (x) { return !x.p; })); });          // 有详细攻略的排前面
  var s = {}; cn.kids.forEach(function (r) { r.it.forEach(function (x) { var k = x.k || x.p.id; if (!s[k]) { s[k] = 1; cn.it.push(x); } }); }); by['中国'] = cn; rows.unshift(cn);
  var o = memo.open = memo.open || {}; if (o['a:亚洲'] === undefined && innerWidth > 860) o['a:亚洲'] = true;      // 第一次打开就看到国家；手机先看每个洲
  (a.d || []).forEach(function (k) { if (t[k]) PG[k + '-trip'] = { p: null, k: k, g: { id: k + '-trip', label: '最新攻略' } }; });      // 每一趟自己的详细行程：最新攻略 + 最终行程
  AT = { t: t, s: a.s || {}, ok: !!a.h, h: a.h || {}, x: a.x || {}, cn: cn, G: G, by: by, rows: rows, n: Object.keys(t).length, c: 1 + G.reduce(function (n, g) { return n + g.rows.filter(live).length; }, 0) };
}
function live(r) { return r.it.length || r.w.length; }               // 自己有行程，或者跟隔壁国家一起去
/* 一个地方里面有哪几页：跟广州一样，最新攻略、打卡攻略、花费、订位清单、整理清单 */
var DR = [['最新攻略', ''], ['大约花费', '/cost'], ['订位清单', '/book'], ['整理清单', '/pack']];
function dk() { return cur.sub || (cur.mod === 'page' && PG[cur.arg] && PG[cur.arg].k) || ''; }      // 现在在看哪一趟
function t0(k) { return PG[k + '-trip'] ? '#/page/' + k + '-trip' : '#/page/world/' + k; }
function pgs(x) {
  if (!x.p) { var y = (AT.ok ? DR : DR.slice(0, 1)).map(function (d) { return { l: d[0], h: '#/page/world/' + x.k + d[1] }; }); if (PG[x.k + '-trip']) y.splice(0, 1, { l: '最新攻略', h: t0(x.k) }, { l: '最终行程', h: t0(x.k) + '/final' }); return y; }
  var a = x.p.pages.map(function (g) { return { l: g.label, h: '#/page/' + g.id }; }), e = ((AT && AT.x[x.p.id]) || []).map(function (y) { return { l: y[0], h: '#/page/' + y[1] }; }), i = 0;
  while (i < a.length && /攻略|行程|花费/.test(a[i].l)) i++; return a.slice(0, i).concat(e, a.slice(i));
}
function atCut() { var r = null; if (AT && cur.part) Object.keys(AT.x).forEach(function (k) { AT.x[k].forEach(function (y) { if (y[2] && y[1] === cur.arg + '/' + cur.part) r = y; }); }); return r; }      // 只看那一页里面的哪几段
function atItem(k) { var r = null; AT.rows.some(function (z) { return z !== AT.cn && z.it.some(function (x) { if (x.k === k) { r = { x: x, r: z }; return true; } }); }); return r; }
function atOpen(f) {                                               // 左边目录自己打开到那一格
  var o = memo.open = memo.open || {}, L = AT.rows.filter(function (r) { return r !== AT.cn && f(r); }); if (!L.length || L.some(function (r) { return o['n:' + r.n] && (r.up === '中国' ? o['n:中国'] : o['a:' + r.up]); })) return;
  o['n:' + L[0].n] = o[L[0].up === '中国' ? 'n:中国' : 'a:' + L[0].up] = true;
}
function parseTrip(p) {                                        // 只认真的有写日期的行程
  var m = (p.date || '').match(/(\d{4})-(\d\d)-(\d\d)\s*→\s*(?:(\d{4})-)?(\d\d)-(\d\d)/); if (!m) return null;
  var a = m[1] + '-' + m[2] + '-' + m[3], b = (m[4] || m[1]) + '-' + m[5] + '-' + m[6]; return { a: a, b: b };
}
var ST = { bought: '机票买了', set: '日期定了', tentative: '暂定日期', open: '还没定日期', choose: '还在选', done: '去过了' };
function stat(p) { var t = parseTrip(p), s = p.status; if (t && t.b < B.today) s = 'done'; return s; }

/* ---------- 左边 / 下面的目录 ---------- */
var MODS = [['news', '每日新闻'], ['paper', '新闻报报刊'], ['world', '环游世界'], ['rates', '汇率'], ['mine', '其他网页']], cur = { mod: 'news', arg: '' };
function unread() { return B.index.filter(function (x) { return !B.read[x.date]; }).length; }
function treeHtml() {
  var o = memo.open || (memo.open = {});
  function tool(g) { return '<a class="tr pg' + (cur.mod === 'page' && cur.arg === g.id && !(AT && cur.sub) ? ' on' : '') + '" href="#/page/' + g.id + '">' + ic(pic(g.label)) + esc(g.label) + '</a>'; }
  if (AT) return '<div class="tree">' + B.tools.filter(function (g) { return g.id === 'world'; }).map(tool).join('') + atRow(AT.cn, 'lv0') + AT.G.filter(function (g) { return g.rows.some(live); }).map(function (g) {
    var k = 'a:' + g.n, op = !!o[k], L = g.rows.filter(live), no = g.rows.length - L.length;
    return '<div class="' + (op ? 'open' : '') + '"><button class="tr lv0" data-t="' + esc(k) + '" aria-expanded="' + op + '"><span class="chev">' + ic('chev') + '</span><span class="cw">' + esc(g.n) + (op ? '' : '<small>' + esc(L.slice(0, 12).map(function (r) { return r.n; }).join('、')) + '</small>') + '</span><span class="n">' + L.length + ' 个</span></button>' + (op ? '<div class="kids">' + L.map(function (r) { return atRow(r, 'ct'); }).join('') + (no ? '<a class="tr pg" href="#/page/world/land">' + ic('list') + '<span>还有 ' + no + ' 个没有行程，看原因</span></a>' : '') + '</div>' : '') + '</div>';
  }).join('') + B.tools.filter(function (g) { return g.id !== 'world' && !g.g; }).map(tool).join('') + '</div>';
  return '<div class="tree">' + B.tools.filter(function (g) { return g.id === 'world'; }).map(tool).join('') + TREE.map(function (c) {
    var ck = 'c:' + c.n, co = !!o[ck];
    return '<div class="' + (co ? 'open' : '') + '"><button class="tr lv0" data-t="' + esc(ck) + '" aria-expanded="' + co + '"><span class="chev">' + ic('chev') + '</span>' + flag(c.cc) + '<span>' + esc(c.n) + '</span><span class="n">' + c.num + '</span></button>' + (!co ? '' : '<div class="kids">' + c.kids.map(function (v) {
      var body = v.pl.map(plHtml).join('');
      if (v.pl.length === 1 && v.pl[0].name === v.n) return body;
      var vk = ck + '/' + v.n, vo = !!o[vk];
      return '<div class="' + (vo ? 'open' : '') + '"><button class="tr" data-t="' + esc(vk) + '" aria-expanded="' + vo + '"><span class="chev">' + ic('chev') + '</span><span>' + esc(v.n) + '</span></button>' + (vo ? '<div class="kids">' + body + '</div>' : '') + '</div>';
    }).join('') + '</div>') + '</div>';
  }).join('') + B.tools.filter(function (g) { return g.id !== 'world' && !g.g; }).map(tool).join('') + '</div>';
}
function atRow(r, c) {
  if (!r.it.length && !r.kids) return '<a class="tr ' + c + ' wi' + (cur.mod === 'land' && cur.arg === r.n ? ' on' : '') + '" href="#/land/' + esc(r.n) + '"><span class="chev"></span>' + (r.cc ? flag(r.cc) : '') + '<span>' + esc(r.n) + '<small>跟' + esc(AT.h[r.w[0]]) + '一起去</small></span></a>';
  var k = 'n:' + r.n, op = !!(memo.open || {})[k];
  return '<div class="' + (op ? 'open' : '') + '"><button class="tr ' + c + (cur.mod === 'land' && cur.arg === r.n ? ' on' : '') + '" data-t="' + esc(k) + '" data-go="#/land/' + esc(r.n) + '" aria-expanded="' + op + '"><span class="chev">' + ic('chev') + '</span>' + (r.cc ? flag(r.cc) : '') + '<span>' + esc(r.n) + '</span><span class="n">' + r.it.length + '</span></button>' + (!op ? '' : '<div class="kids">' + (r.kids ? r.kids.map(function (v) { return atRow(v, 'ct'); }) : r.it.map(function (x) { return x.dup ? '' : plHtml(x); })).join('') + '</div>') + '</div>';
}
function plHtml(x) {                                                 // 一个地方，按开就是里面的几页
  if (x.id) x = { p: x }; var p = x.p, t = AT && x.k && AT.t[x.k], id = p ? p.id : x.k, k = 'p:' + id, op = !!memo.open[k], me = here();
  return '<div class="' + (op ? 'open' : '') + '"><button class="tr pl' + (p && cur.mod === 'world' && cur.arg === id ? ' on' : '') + '" data-t="' + k + '" data-go="' + (p ? '#/world/' + id : t0(id)) + '" aria-expanded="' + op + '"><span class="chev">' + ic('chev') + '</span><span>' + esc(p ? p.name : t[8] || t[0]) + (t ? '<small>' + t[2] + ' 天' + (t[3] ? '，2 人 RM' + yuan(t[3]) + '起' : '') + '</small>' : '') + '</span></button>' + (op ? '<div class="kids">' + pgs(x).map(function (g) { return '<a class="tr pg' + (g.h === me ? ' on' : '') + '" href="' + g.h + '">' + ic(pic(g.l)) + esc(g.l) + '</a>'; }).join('') + '</div>' : '') + '</div>';
}
function here() { return cur.mod !== 'page' ? '' : '#/page/' + cur.arg + (cur.sub ? '/' + cur.sub : '') + (cur.part ? '/' + cur.part : ''); }
function nav() {
  if (!B) return; var u = unread(), on = cur.mod === 'page' && PG[cur.arg] && PG[cur.arg].g && PG[cur.arg].g.g ? 'mine' : cur.mod === 'page' || cur.mod === 'land' ? 'world' : cur.mod, wo = memo.tree !== false;
  $('#nav').innerHTML = MODS.filter(function (m) { return m[0] !== 'world'; }).concat(MODS.filter(function (m) { return m[0] === 'world'; })).map(function (m) {      // 国家表很长，放最后
    var n = '<a class="nv' + (on === m[0] ? ' on' : '') + '" href="#/' + m[0] + '">' + ic(m[0]) + m[1] + (m[0] === 'paper' && u ? '<b title="还没看的日子">' + u + '</b>' : '') + '</a>';
    return m[0] !== 'world' ? n : '<div class="nvw">' + n + '<button class="tg' + (wo ? ' open' : '') + '" data-tree aria-label="打开或收起目录" aria-expanded="' + wo + '"><span class="chev">' + ic('chev') + '</span></button></div>' + (wo ? treeHtml() : '');
  }).join('');
  $('#tabs').innerHTML = MODS.map(function (m) { return '<a class="' + (on === m[0] ? 'on' : '') + '" href="#/' + m[0] + '">' + ic(m[0]) + m[1] + (m[0] === 'paper' && u ? '<b>' + u + '</b>' : '') + '</a>'; }).join('');
  foot();
}
function foot() {
  var s = B.status || {}, c = B.cloud;
  $('#foot').innerHTML = (s.running ? '正在更新：' + esc(s.step || '准备中') + (s.total ? ' ' + s.done + '/' + s.total : '') : '新闻更新：' + (B.lastNews ? D(new Date(B.lastNews + 288e5).toISOString().slice(0, 10)).md + ' ' + hm(B.lastNews) : '还没有') + '<br>汇率更新：' + (B.rates.latest ? D(B.rates.latest).md : '还没有')) + (H ? '<br>' + ghLine() : !c ? '' : GD.st === 'off' ? '<br>Google Drive：还没连上 <button class="lk" data-gd>登录 Google</button>' : '<br>' + esc(GD.st === 'ok' ? c.text : 'Google Drive：连接中')) + (B.gh ? '<br>GitHub 版：<button class="lk" data-gs>送去 GitHub 版</button>' + (GS.msg ? '（' + esc(GS.msg) + '）' : B.ghNew ? '（还有 ' + B.ghNew + ' 个没送）' : B.ghNew === 0 ? '（网页都是最新的）' : '') : ''); $$('.pcs').forEach(function (n) { var h = pcBox(); if (n.wbh !== h) { n.wbh = h; n.innerHTML = h; } });
}
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-t]'); if (t) {
    var k = t.dataset.t, go = t.dataset.go, o = memo.open; if (go && o[k] && decodeURIComponent(hash()) !== go) { goTo(go); return; }
    o[k] = !o[k]; if (go && o[k]) goTo(go); keep(); var f = t.closest('#nav') ? '#nav' : '#mtree'; nav(); if ($('#mtree')) $('#mtree').innerHTML = treeHtml(); var n = $$('[data-t]', $(f)).filter(function (x) { return x.dataset.t === k; })[0]; if (n) n.focus({ preventScroll: true }); return;
  }
  if (e.target.closest('[data-tree]')) { memo.tree = memo.tree === false; keep(); nav(); return; }
  if (e.target.closest('[data-re]')) refresh();
  if (e.target.closest('[data-again]')) { if (B) route(true); else start(); }
  if (e.target.closest('[data-gd]')) window.open(B.cloud.url, '_blank');
  if (e.target.closest('[data-gs]')) gsGo();
  if (H && e.target.closest('[data-gl]')) H.start().catch(function (x) { toast(x.message); });
  if (H && e.target.closest('[data-gp]')) H.pcSync().catch(function (x) { toast(x.message); });
  if (H && e.target.closest('[data-gx]') && confirm('把这台机器里存的行程和花费拿掉？Google Drive 里的不会动。' + (H.x.left ? '\n还有 ' + H.x.left + ' 个改动没送去 Drive，会不见！' : ''))) H.forget().catch(function (x) { toast(x.message); });
});

/* ---------- GitHub 版：行程要登录 Google 才看得到 ---------- */
function ghLine() {
  var x = H.x; if (x.st === 'busy') return esc(x.msg || '同步中'); if (!x.has) return '行程：<button class="lk" data-gl>登录 Google</button>';
  return (x.left ? x.left + ' 个改动还没送去 Drive ' : 'Google Drive：' + (x.at ? '已同步 ' + D(new Date(x.at + 288e5).toISOString().slice(0, 10)).md + ' ' + hm(x.at) : '')) + (H.live() ? '' : ' <button class="lk" data-gl>' + (x.left ? '现在送' : '再同步') + '</button>') + (x.old ? '<br><a class="lk" href="#/world">行程还是旧的，看怎样更新</a>' : '');
}
function ghBox() {
  if (!H) return ''; var x = H.x, er = x.err ? '<p class="alert" style="margin:12px 0 0">' + esc(x.err) + '</p>' : '';
  if (x.st === 'busy') return '<div class="box ghb" role="status"><p>' + esc(x.msg || '同步中') + '…</p></div>';
  if (x.part && !x.done) return '<div class="box ghb"><h3>还没送完' + (x.part > 0 ? '，还差 ' + x.part + ' 个' : '') + '</h3>' + er + '<p>' + (H.hasPc() ? '已经送到的不会重送。' : '电脑版的窗口关掉了。重新打开它，再按「送去 GitHub 版」。') + '</p>' + (H.hasPc() ? '<button class="btn" data-gp>' + (H.live() ? '继续送' : '登录 Google，继续送') + '</button>' : '') + '</div>';
  if (H.hasPc()) return '<div class="box ghb"><h3>从电脑版送上来</h3><p>' + (x.done != null ? '全部送好了，这次传了 ' + x.done + ' 个档案。这个窗口可以关掉。' : '网页、照片、花费会放进你自己的 Google Drive。电脑版的窗口先别关。') + '</p><button class="btn" data-gp>' + (x.done != null ? '再送一次' : H.live() ? '开始送' : '登录 Google 然后开始') + '</button>' + er + '</div>';
  if (!x.has) return '<div class="box ghb"><h3>行程只有你自己看得到</h3><p>行程、花费、打勾都放在你自己的 Google Drive。登录一次，就会存进这台机器，以后没有网也能看。</p><button class="btn" data-gl>登录 Google</button>' + er + '</div>';
  if (x.old) return '<div class="box ghb"><h3>这里的行程还是旧的</h3><p>新的行程还在电脑版里，没有送来。在这里按「登录 Google」也拿不到，要这样送：</p><ol class="stp"><li>打开电脑桌面的「世界报报看」。</li><li>按左下角的「送去 GitHub 版」，会开一个新窗口。</li><li>在新窗口按「登录 Google 然后开始」。</li><li>等到写「全部送好了」，才关掉窗口。</li></ol>' + er + '</div>';
  return '<div class="box ghb sm"><p>' + ghLine() + ' <button class="lk" data-gx>从这台机器删掉</button></p>' + '<p>新的行程要在电脑版按「送去 GitHub 版」，才会来到这里。</p>' + (x.needPic && !H.live() ? '<p>还没看过的照片，要登录 Google 才拿得到。</p>' : '') + er + '</div>';
}
function pcBox() { return H || G || !B.gh || !B.ghNew ? '' : '<div class="box ghb"><h3>GitHub 版还没有最新的行程</h3><p>' + (GS.msg ? esc(GS.msg) : '还有 ' + B.ghNew + ' 个档案没送。按了会开一个新窗口，在那里登录 Google 就开始送，两个窗口都先不要关。') + '</p><button class="btn" data-gs>送去 GitHub 版</button></div>'; }
function ghDraw() { if (!B) return; foot(); $$('.ghs').forEach(function (n) { n.innerHTML = ghBox(); }); }
if (H) { H.x.on.push(ghDraw); window.WB_BOOT = function () { return api('boot').then(function (b) { setBoot(b); nav(); if ((cur.mod !== 'page' && cur.mod !== 'full') || !$('.fr iframe')) route(true); }); }; }

/* ---------- 电脑版 → GitHub 版：开一个窗口，两边直接讲话；只回答自己开的那个窗口 ---------- */
var GS = { w: null, msg: '', t: 0, off: null };
function gsHold() {                                                // 送的时候别让浏览器把这个窗口冻起来；3 分钟没人问就放开
  clearTimeout(GS.t); GS.t = setTimeout(function () { if (GS.off) GS.off(); GS.off = null; if (GS.msg) { GS.msg = ''; foot(); } }, 180e3);
  if (!GS.off && navigator.locks) { GS.off = function () {}; navigator.locks.request('wbsend' + Math.random(), function () { return new Promise(function (ok) { GS.off = ok; }); }); }
}
function gsGo() { if (GS.w && !GS.w.closed && GS.off && GS.msg) { GS.w.focus(); return; } GS.w = window.open(B.gh + '?n=' + Date.now() + '#/world', 'wbgh'); if (!GS.w) toast('窗口被挡住了，请允许这个网站开新窗口'); }
window.addEventListener('message', function (e) {
  var d = e.data; if (H || G || !B || !B.gh || !GS.w || e.source !== GS.w || e.origin !== new URL(B.gh).origin || !d || d.wbs !== 1 || typeof d.i !== 'number') return;
  gsHold(); function back(o) { o.wbs = 1; o.i = d.i; if (!GS.w.closed) GS.w.postMessage(o, e.origin); } var a = d.a || {}, p;
  if (d.op === 'get' && /^pages\/[a-z0-9-]+\/g?img\/[\w.-]+$/.test(a.path || '')) p = fetch('/' + a.path, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('照片读不到'); return r.blob(); });
  else if (d.op === 'get') p = api('gh', { op: 'get', path: a.path }).then(function (r) { return new Blob([r.text], { type: r.type }); });
  else if (d.op === 'list' || d.op === 'apply' || d.op === 'base' || d.op === 'sent') p = api('gh', Object.assign({}, a, { op: d.op })).then(function (r) { if (d.op === 'sent') { if (r === 0 && B.ghNew) toast('全部送好了，GitHub 版已经是最新的'); B.ghNew = r; foot(); } return r; }); else if (d.op === 'prog') { GS.msg = String(a.t || '').slice(0, 40); foot(); p = Promise.resolve(true); } else p = Promise.reject(new Error('没有这个功能'));
  p.then(function (r) { back({ ok: r }); }, function (x) { back({ err: x.message || '出错了' }); });
});

/* ---------- 电脑版 ↔ Google Drive：隐藏的框开着「只有你」的网址，用你登录的户口送资料，没有钥匙 ---------- */
var GD = { st: 'wait', win: null, org: '', cb: {}, n: 0, t: 0, at: 0, f: null, no: '', run: [], job: {} };
function gdGo() {
  if (G || !B || !B.cloud || window.top !== window || Date.now() - GD.at < 20e3) return; GD.at = Date.now(); clearTimeout(GD.t); if (GD.f) GD.f.remove(); GD.win = null; if (GD.st === 'ok') GD.st = 'wait';
  GD.no = [].map.call(crypto.getRandomValues(new Uint8Array(20)), function (x) { return (x + 256).toString(16).slice(1); }).join('');
  var f = GD.f = document.createElement('iframe'); f.title = 'Google Drive 同步'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;width:1px;height:1px;left:-9px;top:0;border:0;opacity:0'; f.src = B.cloud.url + '?sync=' + GD.no; document.body.appendChild(f);
  GD.t = setTimeout(function () { GD.st = 'off'; foot(); }, 40e3); foot();
}
window.addEventListener('message', function (e) {
  var d = e.data, c = B && B.cloud; if (!c || !d || !GD.no || d.wb !== GD.no || !(c.test ? e.origin === new URL(c.url).origin : /^https:\/\/[\w-]+\.googleusercontent\.com$/.test(e.origin))) return;
  if (d.hello) { GD.win = e.source; GD.org = e.origin; GD.st = 'ok'; clearTimeout(GD.t); foot(); for (var k = 0; k < 3; k++) if (!GD.run[k]) gdRun(k); return; }
  var f = e.source === GD.win && GD.cb[d.i]; if (f) { delete GD.cb[d.i]; f(d); }
});
var gdT = 0; function gdFoot() { if (gdT) return; gdT = setTimeout(function () { gdT = 0; api('status').then(function (s) { if (s.cloud && B.cloud) { B.cloud = s.cloud; foot(); } }).catch(function () {}); }, 2500); }
function gdRun(k) {
  if (GD.st !== 'ok') { GD.run[k] = 0; return; } GD.run[k] = 1;
  api('courier').then(function (j) {
    if (!j) return; GD.job[j.id] = 1; if (!GD.win) { delete GD.job[j.id]; return api('carry', { id: j.id, err: '正在重新连接' }); } return new Promise(function (ok) { var i = ++GD.n, t = setTimeout(function () { delete GD.cb[i]; ok({ err: 'Google 太久没回答' }); }, 325e3); GD.cb[i] = function (d) { clearTimeout(t); ok(d); }; GD.win.postMessage({ wb: GD.no, i: i, body: j.body }, GD.org); })
      .then(function (d) { var bad = typeof d.ok !== 'string'; if (bad && Date.now() - GD.at > 120e3) gdGo(); return api('carry', bad ? { id: j.id, err: d.err } : { id: j.id, ok: d.ok }); }).then(function () { delete GD.job[j.id]; gdFoot(); });
  }).then(function () { gdRun(k); }, function () { setTimeout(function () { gdRun(k); }, 5000); });
}
window.addEventListener('focus', function () { if (GD.st === 'off') gdGo(); });
window.addEventListener('pagehide', function () { var ids = Object.keys(GD.job).map(Number); if (!G && ids.length) fetch('/api/bye', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: ids }), keepalive: true }).catch(function () {}); });
setInterval(function () { if (GD.st === 'off') gdGo(); }, 120e3);

/* ---------- 更新 ---------- */
var poll = 0;
function refresh() { if (B.status && B.status.running) return; B.status = { running: true, step: '准备中' }; marks(); api('refresh', { what: 'all' }).catch(function (e) { toast(e.message); }); clearTimeout(poll); poll = setTimeout(tick, 1200); }
function marks() { foot(); var s = B.status; $$('[data-re]').forEach(function (b) { b.classList.toggle('spin', !!s.running); b.disabled = !!s.running; $('span', b).textContent = s.running ? (s.step || '更新中') + (s.total ? ' ' + s.done + '/' + s.total : '') : '现在更新'; }); }
function tick() {
  api('status').then(function (s) {
    B.status = s; if (s.running) { marks(); poll = setTimeout(tick, 1500); return; }
    NEWS = {}; return api('boot').then(function (b) { setBoot(b); nav(); if (cur.mod !== 'page') route(true); toast(s.error ? '有一部分没更新到：' + s.error : '更新好了'); });
  }).catch(function () { poll = setTimeout(tick, 4000); });
}
function reBtn() { var r = B.status && B.status.running; return '<button class="btn' + (r ? ' spin' : '') + '" data-re' + (r ? ' disabled' : '') + '>' + ic('re') + '<span>' + (r ? '更新中' : '现在更新') + '</span></button>'; }
var mb = '<div class="mb"><img src="' + asset('logo.svg') + '" alt=""><img src="' + asset('wordmark.svg') + '" alt="世界报报看"></div>';
function asset(n) { return (window.WB_ASSET && WB_ASSET[n]) || '/' + n; }

/* ---------- 新闻 ---------- */
function getDay(d) { return NEWS[d] ? Promise.resolve(NEWS[d]) : api('news', { date: d }).then(function (x) { return NEWS[d] = x; }); }
function hi(s, q) { s = esc(s); if (!q) return s; q.split(/\s+/).filter(Boolean).forEach(function (w) { w = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); s = s.replace(new RegExp('(' + w + ')(?![^<]*>)', 'gi'), '<mark>$1</mark>'); }); return s; }
function story(x, cls, opt) {
  opt = opt || {}; var fl = opt.noc ? '' : x.cc.slice(0, 3).map(function (c) { return flag(c); }).join('') + (!x.cc.length ? '' : '<span class="cn">' + x.cc.slice(0, 3).map(function (c) { return esc(CN[c] || c); }).join('、') + '</span>');
  var s = x.s || (x.rel && x.rel.length ? x.rel.filter(function (r) { return r.length > 7 && (r.match(/[\u4e00-\u9fff]/g) || []).length > r.length * 0.45; }).slice(0, 2).join('；') : '');
  return '<article class="st ' + (cls || '') + '"><h3><a href="' + url(x.u) + '" target="_blank" rel="noopener">' + hi(x.t, opt.q) + '</a></h3>' + (s ? '<p>' + hi(s, opt.q) + '</p>' : '') + '<div class="m">' + fl + '<span>' + esc(x.src) + '</span>' + (x.raw ? '<span class="rw">原文，晚一点会翻成中文</span>' : '') + '<span>' + (opt.date ? D(opt.date).md : ago(x.time)) + '</span></div></article>';
}
function byW(a, b) { return (a.raw ? 1 : 0) - (b.raw ? 1 : 0) || b.w - a.w; }
function dayBody(all) {
  var items = all.filter(function (x) { return !x.f; }), top = items.filter(function (x) { return x.g; }).sort(byW), by = {}; if (!top.length) top = items.slice().sort(byW).slice(0, 9);
  items.forEach(function (x) { x.cc.forEach(function (c) { (by[c] = by[c] || []).push(x); }); });
  Object.keys(by).forEach(function (c) { by[c].sort(byW); });
  var any = {}, kd = {}; all.forEach(function (x) { x.cc.forEach(function (c) { (any[c] = any[c] || []).push(x); }); if (x.k) (kd[x.k] = kd[x.k] || []).push(x); });
  Object.keys(any).forEach(function (c) { any[c].sort(byW); }); function kw(x) { return x.w + (x.f ? 3 : 0) + (x.cc[0] === 'MY' ? 6 : 0); }                    // 分类里：大马的排前面，专门的来源排前面
  Object.keys(kd).forEach(function (c) { kd[c].sort(function (a, b) { return (a.raw ? 1 : 0) - (b.raw ? 1 : 0) || kw(b) - kw(a); }); });
  return { top: top, by: by, any: any, kd: kd };
}
function frontHtml(top, h, sm) {
  var n = 7;
  return '<h2 class="h2">' + (h || '全球大事') + ' <small>' + (sm || '今天世界上最多人在讲的 ' + top.length + ' 件事') + '</small></h2><section class="front" id="front"><div>' + [0, 5, 6].map(function (i) { return top[i] ? story(top[i], i ? '' : 'lead') : ''; }).join('') + '</div><div class="f2">' + top.slice(1, 5).map(function (x) { return story(x); }).join('') + '</div>' + (top.length > n ? '<div class="wide"><button class="mo" id="moreTop">再看 ' + (top.length - n) + ' 件</button></div>' : '') + '</section>';
}
function coHtml(c, L, q) {
  return '<section class="co" data-cc="' + c + '"><header>' + flag(c) + '<h3>' + hi(CN[c] || c, q) + '</h3><small>' + L.length + ' 条</small></header>' + L.slice(0, 3).map(function (x) { return story(x, '', { noc: 1, q: q }); }).join('') + (L.length > 3 ? '<button class="mo" data-mo="' + c + '">再看 ' + (L.length - 3) + ' 条小事</button>' : '') + '</section>';
}
var RGS = ['东南亚', '东亚', '南亚中亚', '中东', '欧洲', '北美', '中南美', '大洋洲', '非洲'], nf = { r: '全部', q: '', t: 'top' };
var KT = [['top', '重点'], ['co', '国家'], ['e', '娱乐', '电影、明星、演唱会'], ['b', '股票', '大马股市、美股、港股、公司'], ['s', '体育', '足球、羽毛球、篮球'], ['t', '科技', 'AI、手机、太空']];
function mountNews(root, items, note) {
  var d = dayBody(items), box = $('#nbox', root), front = $('#nfront', root), rc = $('#nchips', root); nf.r = '全部'; nf.q = '';
  var tabs = KT.filter(function (t) { return t[0] === 'top' || t[0] === 'co' || d.kd[t[0]]; }); if (!tabs.some(function (t) { return t[0] === nf.t; })) nf.t = 'top';
  $('#ntabs', root).innerHTML = tabs.map(function (t) { return '<button class="chip" role="tab" data-k="' + t[0] + '">' + t[1] + '</button>'; }).join('');
  rc.innerHTML = ['全部', '我要去的'].concat(RGS).map(function (r) { return '<button class="chip" data-r="' + r + '">' + r + '</button>'; }).join('');
  function on() { $$('#ntabs .chip', root).forEach(function (b) { var y = !nf.q.trim() && b.dataset.k === nf.t; b.classList.toggle('on', y); b.setAttribute('aria-selected', y); }); $$('.chip', rc).forEach(function (b) { b.classList.toggle('on', b.dataset.r === nf.r); }); rc.hidden = !!nf.q.trim() || nf.t !== 'co'; }
  function groups() {
    var q = nf.q.trim().toLowerCase(), D0 = q ? d.any : d.by, all = Object.keys(D0), trip = TRIP.filter(function (c) { return D0[c]; });
    var hit = q ? all.filter(function (c) { return (CN[c] || '').toLowerCase().indexOf(q) >= 0; }) : [];
    if (hit.length) return [['「' + nf.q.trim() + '」的新闻', hit], ['其他地方提到「' + nf.q.trim() + '」', all.filter(function (c) { return hit.indexOf(c) < 0; })]];
    if (q) return [['提到「' + nf.q.trim() + '」的新闻', all]];
    if (nf.r === '我要去的') return [['马来西亚 + 我要去的国家', trip]];
    if (nf.r !== '全部') return [[nf.r, all.filter(function (c) { return RG[c] === nf.r; })]];
    return [['马来西亚 + 我要去的国家', trip]].concat(RGS.map(function (r) { return [r, all.filter(function (c) { return RG[c] === r && trip.indexOf(c) < 0; })]; }));
  }
  function pick(c) { var q = nf.q.trim().toLowerCase(), it = (q ? d.any : d.by)[c]; return q && (CN[c] || '').toLowerCase().indexOf(q) < 0 ? it.filter(function (x) { return (x.t + x.s).toLowerCase().indexOf(q) >= 0; }) : it; }
  function drawCo() {
    var q = nf.q.trim().toLowerCase(), h = '', tot = 0; front.innerHTML = '';
    groups().forEach(function (g) {
      var L = g[1].slice(), S0 = q ? d.any : d.by; if (g[1] && g[0].indexOf('我要去的') < 0) L.sort(function (a, b) { return S0[b][0].w - S0[a][0].w || S0[b].length - S0[a].length; });
      var cards = L.map(function (c) { var it = pick(c); if (!it.length) return ''; tot++; return coHtml(c, it, q); }).filter(Boolean);
      if (cards.length) h += '<h2 class="h2">' + esc(g[0]) + ' <small>' + cards.length + ' 个</small></h2><div class="cg">' + cards.join('') + '</div>';
    });
    if (q && !tot) { var no = items.filter(function (x) { return !x.cc.length && (x.t + x.s).toLowerCase().indexOf(q) >= 0; }); if (no.length) { tot = 1; h = '<div class="cg"><section class="co">' + no.slice(0, 30).map(function (x) { return story(x, '', { q: q }); }).join('') + '</section></div>'; } }
    box.innerHTML = tot ? h : '<div class="empty" style="margin-top:16px">找不到「' + esc(nf.q) + '」。换一个国家名或关键词试试。</div>';
  }
  function kCard(t, L) { return L && L.length ? '<section class="co"><header><h3>' + t[1] + '</h3><small>' + L.length + ' 条</small></header>' + L.slice(0, 4).map(function (x) { return story(x); }).join('') + '<button class="mo" data-k="' + t[0] + '">看全部' + t[1] + '新闻</button></section>' : ''; }
  function drawTop() { front.innerHTML = frontHtml(d.top, '', note); box.innerHTML = '<h2 class="h2">今天的分类头条</h2><div class="cg">' + kCard(['co', '国家'], d.by.MY).replace('<h3>国家</h3>', flag('MY') + '<h3>马来西亚</h3>') + tabs.slice(2).map(function (t) { return kCard(t, d.kd[t[0]]); }).join('') + '</div>'; }
  function drawK(t) {                                              // 一类：头条 + 按国家分
    var L = d.kd[t[0]], by = {}, rest = []; front.innerHTML = frontHtml(L.slice(0, 7), t[1], t[2] + ' · ' + L.length + ' 条');
    L.slice(7).forEach(function (x) { var c = x.cc[0] || ''; (by[c] = by[c] || []).push(x); });
    var cs = Object.keys(by).filter(function (c) { if (c && (by[c].length > 1 || c === 'MY')) return true; rest = rest.concat(by[c]); return false; }).sort(function (a, b) { return (b === 'MY') - (a === 'MY') || by[b].length - by[a].length; }); d.now = by; by._ = rest.sort(byW);
    box.innerHTML = L.length > 7 ? '<h2 class="h2">更多' + t[1] + '新闻</h2><div class="cg">' + cs.map(function (c) { return coHtml(c, by[c]); }).join('') + (rest.length ? '<section class="co"><header><h3>其他</h3><small>' + rest.length + ' 条</small></header>' + rest.slice(0, 3).map(function (x) { return story(x); }).join('') + (rest.length > 3 ? '<button class="mo" data-mo="_">再看 ' + (rest.length - 3) + ' 条</button>' : '') + '</section>' : '') + '</div>' : '';
  }
  function draw() { on(); if (nf.q.trim() || nf.t === 'co') return drawCo(); if (nf.t === 'top') return drawTop(); drawK(tabs.filter(function (t) { return t[0] === nf.t; })[0]); }
  draw();
  function up() { var bar = $('.bar', root); if (main.scrollTop > bar.offsetTop) main.scrollTop = bar.offsetTop; }
  rc.onclick = function (e) { var b = e.target.closest('.chip'); if (!b) return; nf.r = b.dataset.r; draw(); up(); };
  var t; $('#nq', root).oninput = function () { var v = this.value; clearTimeout(t); t = setTimeout(function () { nf.q = v; draw(); }, 180); };
  root.onclick = function (e) {
    var k = e.target.closest('[data-k]'); if (k) { nf.t = k.dataset.k; nf.q = ''; $('#nq', root).value = ''; draw(); up(); return; }
    var m = e.target.closest('[data-mo]'); if (m) { var c = m.dataset.mo, q = nf.q.trim().toLowerCase(), ks = !q && nf.t !== 'co', it = ks ? d.now[c] : pick(c); m.insertAdjacentHTML('beforebegin', it.slice(3).map(function (x) { return story(x, '', { noc: c !== '_', q: q }); }).join('')); m.remove(); return; }
    if (e.target.closest('#moreTop')) { var w = $('#front .wide', root); w.innerHTML = '<div class="f3">' + d.top.slice(7).map(function (x) { return story(x); }).join('') + '</div>'; }
  };
}
function newsShell(head) { return '<div class="page">' + head + '<div class="bar"><div class="chips nt" id="ntabs" role="tablist" aria-label="新闻分类"></div><label class="find">' + ic('find') + '<input id="nq" type="search" placeholder="找国家或关键词" aria-label="找国家或关键词"></label></div><div class="chips" id="nchips"></div><div id="nfront"></div><div id="nbox"></div></div>'; }
function rateStrip() {
  var C = tripCur(); return '<div class="tick" aria-label="今天的汇率">' + C.map(function (c) { var r = rinfo(c); return r ? '<a class="tk" href="#/rates/' + c + '"><span>' + esc(CU[c][0]) + ' ' + r.u + '</span><b>RM' + r.v + '</b>' + arrow(r.dv) + '</a>' : ''; }).join('') + '</div>';
}
function markRead(d) { if (B.read[d]) return; api('read', { date: d }).then(function (r) { B.read = r; nav(); }).catch(function () {}); }
function vNews() {
  var ds = B.index.slice(0, 3).map(function (x) { return x.date; });
  if (!ds.length) { main.innerHTML = '<div class="page">' + mb + '<div class="hd"><h1>每日新闻</h1><span class="sp"></span>' + reBtn() + '</div><div class="empty">还没有新闻。按「现在更新」，大约半分钟就好。</div></div>'; return; }
  return Promise.all(ds.map(getDay)).then(function (L) {
    if (cur.mod !== 'news') return;                                // 新闻还没载完就点去别页：不要盖掉别页
    var to = Math.max.apply(0, L.map(function (x) { return x.updated || 0; })) || Date.now(), items = [].concat.apply([], L.map(function (x) { return x.items; })).filter(function (x) { return x.time > to - 864e5; });
    if (items.length < 60) items = [].concat.apply([], L.map(function (x) { return x.items; }));
    var t = D(B.today), cs = {}; items.forEach(function (x) { x.cc.forEach(function (c) { cs[c] = 1; }); });
    main.innerHTML = newsShell(mb + '<header class="hd"><div><h1>' + t.md + ' <span style="font-size:.6em;color:var(--ink2)">' + t.w + '</span></h1><p>过去 24 小时 · ' + items.length + ' 条新闻 · ' + Object.keys(cs).length + ' 个国家和地区 · ' + hm(to) + ' 更新</p></div><span class="sp"></span>' + reBtn() + '</header>' + (B.lastError ? '<div class="alert">上一次更新有一部分没抓到，按「现在更新」再试一次。</div>' : '') + rateStrip());
    mountNews(main.firstChild, items); if (ds[0] === B.today) markRead(B.today);
  });
}

/* ---------- 新闻报报刊 ---------- */
function vPaper(d) {
  if (d) {
    var ix = B.index.map(function (x) { return x.date; }), i = ix.indexOf(d);
    return getDay(d).then(function (x) {
      if (cur.mod !== 'paper' || cur.arg !== d) return;
      var t = D(d), cs = {}; x.items.forEach(function (y) { y.cc.forEach(function (c) { cs[c] = 1; }); });
      main.innerHTML = newsShell('<div class="crumb"><a href="#/paper">新闻报报刊</a></div><header class="hd"><div><h1>' + t.md + ' <span style="font-size:.6em;color:var(--ink2)">' + t.w + '</span></h1><p>' + t.y + ' 年 · ' + x.items.length + ' 条新闻 · ' + Object.keys(cs).length + ' 个国家和地区</p></div><span class="sp"></span>' + (i >= 0 && ix[i + 1] ? '<a class="btn lt" href="#/paper/' + ix[i + 1] + '">前一天</a>' : '') + (i > 0 ? '<a class="btn lt" href="#/paper/' + ix[i - 1] + '">后一天</a>' : '') + '</header>');
      if (!x.items.length) { $('#nfront').innerHTML = '<div class="empty">这一天没有存到新闻。</div>'; return; }
      mountNews(main.firstChild, x.items, '那天世界上最多人在讲的事'); markRead(d);
    });
  }
  var u = unread(), g = {}; B.index.forEach(function (x) { var k = x.date.slice(0, 7); (g[k] = g[k] || []).push(x); });
  main.innerHTML = '<div class="page">' + mb + '<header class="hd"><div><h1>新闻报报刊</h1><p>每天的新闻都收在这里，漏看了就翻回去。' + (u ? '还有 ' + u + ' 天没看。' : '全部都看过了。') + '</p></div></header><form class="bar" id="sf"><label class="find" style="max-width:none">' + ic('find') + '<input id="sq" type="search" placeholder="在所有日子里找：国家、人名、关键词" aria-label="找旧新闻"></label><button class="btn" type="submit">找旧新闻</button></form><div id="sr"></div><div id="racks">' + (B.index.length ? '' : '<div class="empty">还没有报纸。到「每日新闻」按「现在更新」。</div>') + Object.keys(g).sort().reverse().map(function (k) {
    return '<h2 class="h2">' + k.slice(0, 4) + ' 年 ' + Number(k.slice(5)) + ' 月 <small>' + g[k].length + ' 份</small></h2><div class="rack">' + g[k].map(function (x) { var t = D(x.date), r = B.read[x.date]; return '<a class="np" href="#/paper/' + x.date + '"><div class="d">' + t.d + ' 日<small>' + t.w + '</small></div><span class="rd' + (r ? ' y' : '') + '">' + (r ? '看过' : '没看') + '</span><div class="ln"></div><ol>' + x.top.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol><div class="f">' + x.count + ' 条 · ' + x.countries + ' 个国家</div></a>'; }).join('') + '</div>';
  }).join('') + '</div></div>';
  $('#sf').onsubmit = function (e) {
    e.preventDefault(); var q = $('#sq').value.trim(), o = $('#sr'); $('#racks').hidden = !!q; if (!q) { o.innerHTML = ''; return; }
    o.innerHTML = '<p class="sub" style="padding:18px 0">正在找…</p>';
    api('search', { q: q }).then(function (L) { o.innerHTML = '<h2 class="h2">「' + esc(q) + '」 <small>' + (L.length >= 200 ? '先列最新 200 条' : L.length + ' 条') + '</small></h2>' + (L.length ? '<div class="cg">' + L.map(function (x) { return '<div class="co" style="contain-intrinsic-size:auto 150px;padding-top:4px">' + story(x, '" style="border:0', { q: q.toLowerCase(), date: x.date }) + '</div>'; }).join('') + '</div>' : '<div class="empty">没有找到。换短一点的关键词试试。</div>'); }).catch(function (e) { o.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  };
  $('#sq').oninput = function () { if (!this.value) { $('#sr').innerHTML = ''; $('#racks').hidden = false; } };
}

/* ---------- 环游世界 ---------- */
var MW = ['', '避开', '还可以', '最合适'], CW = ['', '便宜', '普通', '贵'];
function vWorld(id) {
  if (id && PL[id]) return vPlace(PL[id]);
  var up = B.places.map(function (p) { return { p: p, t: parseTrip(p) }; }).filter(function (x) { return x.t && x.t.b >= B.today && (x.p.status === 'bought' || x.p.status === 'set'); }).sort(function (a, b) { return a.t.a < b.t.a ? -1 : 1; });
  var ww = PG.world ? '<div class="tp ww"><h3><a href="#/page/world">' + esc(PG.world.g.label) + '</a></h3><p>每一趟都写好每天去哪里、大约多少钱。</p>' + (AT ? '<div class="wl"><a class="btn" href="#/page/world/first">先去哪里（便宜又好玩）</a><a class="btn lt" href="#/page/world/near">哪些可以一次过去</a><a class="btn lt" href="#/page/world/avoid">先不要去</a></div>' : '') + '</div>' : '', la = !AT ? '' : '<section class="lands"><h2 class="h2">全部国家 <small>按一个国家，看有哪几趟</small></h2><label class="find">' + ic('find') + '<input id="lq" type="search" placeholder="找国家或地方，例：四川、冰岛" aria-label="找国家或地方" autocomplete="off"></label><div id="lr" aria-live="polite"></div><div id="lm" class="only-m"><div class="box" style="padding:8px 6px" id="mtree"></div></div><div id="lg">' + landChips() + '</div></section>';
  main.innerHTML = '<div class="page">' + mb + '<header class="hd"><div><h1>环游世界</h1><p>' + (AT ? AT.n + ' 趟行程，' + Math.floor(AT.c / 10) * 10 + ' 多个国家和地区。每一趟都有最新攻略和最终行程。' : B.places.length + ' 个行程、' + Object.keys(PG).length + ' 个网页，全部收在这里。') + '</p></div></header><div class="ghs">' + ghBox() + '</div><div class="pcs">' + pcBox() + '</div>' + ww + (!B.places.length ? '' : (AT ? '' : '<div class="only-m" style="margin-bottom:26px"><div class="box" style="padding:8px 6px" id="mtree"></div></div>') + (up.length ? '<h2 class="h2" style="margin-top:0">快要去的</h2><div class="trips">' + up.map(function (x) { var n = Math.round((Date.parse(x.t.a) - Date.parse(B.today)) / 864e5); return '<a class="tp" href="#/world/' + x.p.id + '"><span class="cd">' + (n > 0 ? '还有 ' + n + ' 天' : '行程期间') + '</span><h3>' + esc(x.p.name) + '</h3><small>' + esc(x.p.date) + '</small></a>'; }).join('') + '</div>' : '') + la +
    '<h2 class="h2">几时去最合适、最便宜 <small>按一个月份，看那个月去哪里好</small></h2><div class="box"><div class="leg"><span><i class="c r3"></i>天气最合适</span><span><i class="c r2"></i>还可以</span><span><i class="c r1"></i>避开</span><span><i class="c r2">省</i>机票酒店便宜的月份</span></div><div id="mx"></div></div><div class="mlist" id="ml"></div><p class="sub" style="margin-top:16px">便宜的月份是大概的淡季和我们查过的价钱，真的要买时再看当天的价。</p>') + '</div>';
  if (H) H.preload(); if (!B.places.length) { $('.hd p').textContent = '行程、花费、几时去最便宜，都收在这里。'; return; }
  if ($('#mtree')) $('#mtree').innerHTML = treeHtml();
  if ($('#lq')) { $('#lq').oninput = function () { memo.lq = this.value; landFind(); }; if (memo.lq) { $('#lq').value = memo.lq; landFind(); } }
  var m = memo.month || Number(B.today.slice(5, 7));
  function draw() {
    $('#mx').innerHTML = '<table class="mx"><thead><tr><th></th>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<th><button data-m="' + n + '" class="' + (n === m ? 'on' : '') + '" aria-label="' + n + ' 月">' + n + '</button></th>'; }).join('') + '</tr></thead><tbody>' + B.places.filter(function (p) { return p.rate.some(function (x) { return x !== p.rate[0]; }); }).map(function (p) {
      return '<tr><td><a href="#/world/' + p.id + '">' + flag(p.cc) + '<span>' + esc(p.name) + '</span></a></td>' + p.rate.map(function (r, i) { return '<td class="c r' + r + (i + 1 === m ? ' now' : '') + '" title="' + esc(p.name) + ' ' + (i + 1) + ' 月：天气' + MW[r] + '，价钱' + CW[p.price[i]] + '">' + (p.price[i] === 1 ? '省' : '') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
    var A = B.places.filter(function (p) { return stat(p) !== 'done'; }), both = A.filter(function (p) { return p.rate[m - 1] === 3 && p.price[m - 1] === 1; }), best = A.filter(function (p) { return p.rate[m - 1] === 3 && p.price[m - 1] !== 1; }), cheap = A.filter(function (p) { return p.rate[m - 1] === 2 && p.price[m - 1] === 1; });
    function li(L) { return L.length ? L.map(function (p) { return '<a class="ml" href="#/world/' + p.id + '"><b>' + esc(p.name) + '</b><p>' + esc(p.notes[m - 1]) + '</p></a>'; }).join('') : '<p class="sub">' + m + ' 月没有。</p>'; }
    $('#ml').innerHTML = '<div class="box" style="background:#CFE6DF"><h3>' + m + ' 月去：天气好又便宜</h3>' + li(both) + '</div><div class="box"><h3>' + m + ' 月去：天气最好，价钱普通或贵</h3>' + li(best) + '</div><div class="box" style="background:var(--sun-l)"><h3>' + m + ' 月去：便宜，天气还可以</h3>' + li(cheap) + '</div><div class="box"><h3>整年一起比</h3><a class="ml" href="#/page/cal"><b>全球旅行月历</b><p>全世界每个月去哪里，也看得到各地的天气。</p></a></div>';
  }
  draw(); $('#mx').onclick = function (e) { var b = e.target.closest('[data-m]'); if (!b) return; m = Number(b.dataset.m); memo.month = m; keep(); draw(); $('[data-m="' + m + '"]').focus(); };
}
/* 一个国家（或中国一个省）有哪几趟 */
function yuan(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
function tripCard(x) {
  var t = AT.t[x.k], p = x.p, s = p && stat(p); if (!t) return '<a class="tp" href="#/world/' + p.id + '"><span class="cd">' + (s === 'done' ? ST[s] : '以前排好') + '</span><h3>' + esc(p.name) + '</h3><small>' + esc(p.sub || '') + '</small></a>';
  return '<a class="tp' + (p ? '' : ' dr') + '" href="' + (p ? '#/world/' + p.id : t0(x.k)) + '">' + (p ? '<span class="cd">' + (s === 'done' || s === 'bought' ? ST[s] : '以前排好') + '</span>' : t[7] ? '<span class="cd">先看局势</span>' : '') + '<h3>' + esc(t[8] || t[0]) + '</h3><p>' + esc(t[1]) + '</p><small>' + t[2] + ' 天' + (t[4] ? '，2 个人约 <span class="nw">RM' + yuan(t[3]) + '–' + yuan(t[4]) + '</span>' : '') + (t[5] ? '<br>最好：' + t[5].replace(/,/g, '、') + ' 月' : '') + '</small></a>';
}
function landChip(r) { return '<a class="ln' + (live(r) ? '' : ' no') + '" href="#/land/' + esc(r.n) + '">' + (r.cc ? flag(r.cc) : '') + '<span>' + esc(r.n) + '</span>' + (r.it.length ? '<b>' + r.it.length + '</b>' : '') + '</a>'; }
function landChips() {
  return '<h3><a href="#/land/中国">中国</a> <small>' + AT.cn.kids.length + ' 个省市和地区，' + AT.cn.it.length + ' 趟</small></h3><div class="lns">' + AT.cn.kids.map(landChip).join('') + '</div>' + AT.G.map(function (g) { var L = g.rows.filter(live), N = g.rows.filter(function (r) { return !live(r); }); return '<h3>' + esc(g.n) + (L.length ? ' <small>' + L.length + ' 个</small>' : '') + '</h3><div class="lns">' + L.map(landChip).join('') + '</div>' + (N.length ? '<details><summary>' + (L.length ? '另外 ' : '') + N.length + ' 个先不去，多数是不安全，按进去看原因</summary><div class="lns">' + N.map(landChip).join('') + '</div></details>' : ''); }).join('');
}
function landFind() {
  var q = (memo.lq || '').trim().toLowerCase(), R = $('#lr'), g = $('#lg'); if (!R) return; g.hidden = $('#lm').hidden = !!q; R.innerHTML = ''; if (!q) return; var s = {}, C = AT.rows.filter(function (r) { return r.n.toLowerCase().indexOf(q) >= 0; }), T = [];
  C.concat(AT.rows).forEach(function (r) { r.it.forEach(function (x) { var k = x.k || x.p.id, t = AT.t[x.k]; if (!s[k] && (C.indexOf(r) >= 0 || (x.p ? x.p.name : '').toLowerCase().indexOf(q) >= 0 || (t && (t[0] + t[1] + (t[8] || '') + (AT.s[x.k] || '')).toLowerCase().indexOf(q) >= 0))) { s[k] = 1; T.push(x); } }); });
  R.innerHTML = (C.length ? '<div class="lns" style="margin:12px 0">' + C.map(landChip).join('') + '</div>' : '') + (T.length ? '<div class="trips" style="margin-top:12px">' + T.slice(0, 40).map(tripCard).join('') + '</div>' : C.length ? '' : '<p class="sub" style="margin-top:12px">没有找到「' + esc(q) + '」，换一个字试试。</p>');
}
function vLand(n) {
  var r = AT && AT.by[n]; if (!r) { main.innerHTML = '<div class="page"><div class="empty">找不到这个国家。<br><br><a class="btn" href="#/world">回去环游世界</a></div></div>'; if (H) H.preload(); return; }
  var c = ic('chev').replace('<svg', '<svg width="12"');
  main.innerHTML = '<div class="page">' + mb + '<div class="crumb"><a href="#/world">环游世界</a>' + (r.up ? c + (AT.by[r.up] ? '<a href="#/land/' + esc(r.up) + '">' + esc(r.up) + '</a>' : '<span>' + esc(r.up) + '</span>') : '') + '</div><header class="hd"><div><h1 class="lh">' + (r.cc ? flag(r.cc) : '') + esc(r.n) + '</h1><p>' + (r.it.length ? r.it.length + ' 趟行程' + (r.it.length > 1 ? '，每次选一趟就好' : '') : r.w.length ? '跟' + esc(r.w.map(function (k) { return AT.h[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('、')) + '一起去，不用自己飞一趟' : '先不去这里') + '</p></div></header>' +
    (r.kids ? r.kids.map(function (v) { return '<h2 class="h2">' + esc(v.n) + ' <small>' + (v.it.length ? v.it.length + ' 趟' : '跟' + esc(AT.h[v.w[0]]) + '一起去') + '</small></h2>' + (v.it.length ? '<div class="trips">' + v.it.map(tripCard).join('') + '</div>' : ''); }).join('') : r.it.length ? '<div class="trips">' + r.it.map(tripCard).join('') + '</div>' : '<div class="trips">' + r.w.map(function (k) { var y = atItem(k); return y ? tripCard(y.x) : ''; }).join('') + '</div>') + (r.why ? '<div class="box"' + (r.it.length ? ' style="margin-top:16px"' : '') + '><p>' + esc(r.why) + '</p></div>' : '') + (r.it.length ? '<p class="sub" style="margin-top:18px">钱是 2 个人住一间房的估计。真的要去时，票价和开放时间再查一次。</p>' : '') + '</div>';
}
function up(p) {                                                     // 上面那一条路：中国 › 广东
  var c = ic('chev').replace('<svg', '<svg width="12"'), r = AT && AT.rows.filter(function (z) { return z !== AT.cn && z.it.some(function (x) { return x.p === p; }); })[0];
  if (!r) return c + '<span>' + esc(p.path[0]) + '</span>' + (p.path[1] !== p.name ? c + '<span>' + esc(p.path[1]) + '</span>' : '');
  return (AT.by[r.up] ? c + '<a href="#/land/' + esc(r.up) + '">' + esc(r.up) + '</a>' : '') + c + '<a href="#/land/' + esc(r.n) + '">' + esc(r.n) + '</a>';
}
function vPlace(p) {
  var s = stat(p), now = Number(B.today.slice(5, 7)), sel = now, dated = parseTrip(p); if (dated && s !== 'done') sel = Number(dated.a.slice(5, 7));
  main.innerHTML = '<div class="page"><div class="crumb"><a href="#/world">环游世界</a>' + up(p) + '</div><header class="hd"><div><h1>' + esc(p.name) + '</h1><p>' + esc(p.sub || '') + '</p></div><span class="pill ' + s + '">' + ST[s] + (p.date ? '：' + esc(p.date.replace(/^暂定\s*/, '')) : '') + '</span></header><div class="pgs">' + pgs({ p: p }).map(function (g) { return '<a class="pb" href="' + g.h + '">' + ic(pic(g.l)) + '<span>' + esc(g.l) + '</span></a>'; }).join('') + '</div>' +
    '<h2 class="h2">几时去最好</h2><div class="when"><div class="wb a"><h3>最合适</h3><p>' + esc(p.best) + '</p></div><div class="wb b"><h3>最便宜</h3><p>' + esc(p.cheap) + '</p></div><div class="wb c1"><h3>又合适又便宜</h3><p>' + esc(p.both) + '</p></div><div class="wb d"><h3>避开</h3><p>' + esc(p.avoid) + '</p></div></div><h2 class="h2">十二个月 <small>按月份看天气</small></h2><div class="box"><div class="yr" id="yr"></div><p class="note" id="yn" aria-live="polite"></p></div><p class="sub" style="margin-top:14px">' + (p.checked ? '价钱建议有参考做行程时查过的机票和酒店价。' : '价钱建议是一般淡旺季，还没有逐月查价。') + '真的要买时再看当天的价。</p></div>';
  function draw() { $('#yr').innerHTML = p.rate.map(function (r, i) { return '<button class="c r' + r + (i + 1 === sel ? ' on' : '') + '" data-i="' + (i + 1) + '" aria-pressed="' + (i + 1 === sel) + '">' + (i + 1) + ' 月<small>' + CW[p.price[i]] + '</small></button>'; }).join(''); $('#yn').innerHTML = '<b>' + sel + ' 月 · 天气' + MW[p.rate[sel - 1]] + ' · 价钱' + CW[p.price[sel - 1]] + '</b>　' + esc(p.notes[sel - 1]); }
  draw(); $('#yr').onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) { sel = Number(b.dataset.i); draw(); $('[data-i="' + sel + '"]').focus(); } };
}

/* ---------- 其他网页：旅行以外的，也是抄好的一份 ---------- */
function vMine() {
  var L = B.tools.filter(function (g) { return g.g; }), Gs = []; L.forEach(function (g) { if (Gs.indexOf(g.g) < 0) Gs.push(g.g); });
  main.innerHTML = '<div class="page"><header class="hd"><div><h1>其他网页</h1><p>' + (L.length ? L.length + ' 个旅行以外的网页，都在这里留了一份。' : '旅行以外的网页会放在这里。') + '</p></div></header>' + (L.length ? '' : '<div class="ghs">' + ghBox() + '</div>') + Gs.map(function (n, i) {
    return '<h2 class="h2"' + (i ? '' : ' style="margin-top:0"') + '>' + esc(n) + '</h2><div class="trips">' + L.filter(function (g) { return g.g === n; }).map(function (g) { return '<a class="tp" href="#/page/' + g.id + '"><h3>' + esc(g.label) + '</h3><p>' + esc(g.d || '') + '</p></a>'; }).join('') + '</div>';
  }).join('') + '</div>'; if (H) H.preload();
}

/* ---------- 看网页 ---------- */
var FR = {};                                                     // 口令 → 那一页
function vPage(id, solo) {
  var x = PG[id]; if (!x) { main.innerHTML = '<div class="page">' + (H && !H.x.has ? '<div class="ghs">' + ghBox() + '</div>' : '<div class="empty">找不到这一页。</div>') + '</div>'; if (H) H.preload(); return; }
  document.body.classList.toggle('solo', !!solo); var tk0 = dk(), it = !solo && AT && tk0 ? atItem(tk0) : null, pl = x.p || (it && it.x.p) || null, L = solo ? x.p ? x.p.pages.map(function (g) { return { l: g.label, h: '#/full/' + g.id }; }) : [] : pl ? pgs({ p: pl }) : it ? pgs(it.x) : x.g.g ? B.tools.filter(function (g) { return g.g === x.g.g; }).map(function (g) { return { l: g.label, h: '#/page/' + g.id }; }) : [], me = solo ? '#/full/' + id : here(), ti = pl ? pl.name : it ? AT.t[tk0][8] || AT.t[tk0][0] : x.k ? AT.t[x.k][8] : x.g.label, now = L.filter(function (g) { return g.h === me; })[0];
  main.innerHTML = '<div class="view"><div class="vb">' + (solo ? '' : '<a class="ib" href="#/' + (x.g && x.g.g ? 'mine' : it && !pl ? 'land/' + esc(it.r.n) : 'world' + (pl ? '/' + pl.id : '')) + '" aria-label="回去">' + ic('back') + '</a>') + '<span class="ttl">' + esc(x.g && x.g.g && !solo ? x.g.g : ti) + '</span><div class="chips">' + L.map(function (g) { return '<a class="chip' + (g === now ? ' on' : '') + '" href="' + g.h + '">' + esc(g.l) + '</a>'; }).join('') + '</div><button class="ib" id="vre" aria-label="重新打开这一页">' + ic('re') + '</button>' + (G || solo ? '' : '<button class="ib" id="vout" aria-label="开大窗口">' + ic('out') + '</button>') + '</div><div class="fr"><div class="wait"><img src="' + asset('logo.svg') + '" alt=""><p>正在打开' + esc(now ? now.l : x.g.label) + '…</p></div></div></div>';
  var on = $('.vb .chip.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#vre').onclick = function () { vPage(id, solo); }; if ($('#vout')) $('#vout').onclick = function () { window.open(location.pathname + '#/full/' + id, '_blank'); };
  return api('page', { id: id }).then(function (r) { if ((cur.mod === 'page' || cur.mod === 'full') && cur.arg === id) mountPage(id, r); });
}
/* 照片由 app 拿好再递进框里（框是隔离的，自己读不到），看到才拿 */
function getImg(id, p) { return H ? H.img(id, p) : G ? api('asset', { id: id, path: p }).then(function (u) { return { url: u }; }) : fetch('/pages/' + id + '/' + p).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return { blob: b }; }); }
function mountPage(id, r, plain) {
  var box = $('.fr'), tk = Math.random().toString(36).slice(2) + Date.now().toString(36), f = document.createElement('iframe'), h = r.html, cut = cur.arg === id ? atCut() : null;
  h = h.replace(/src=(\\?["'])((?:g?img)\/[\w.\/-]+)\1/g, 'src=$1data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==$1 data-wsrc=$1$2$1');
  h = h.replace(/(?:\b(?:window|document|self)\.)?\blocation\.hash\b/g, '__WBL.hash');
  var cfg = JSON.stringify({ tk: tk, db: r.db, ls: r.ls, links: B.links, solo: cur.mod === 'full', go: id === 'world' && cur.sub ? cur.sub + (cur.part ? '/' + cur.part : '') : PG[id].k ? cur.part : '', cut: cut ? cut[2] : null, ct: cut ? cut[0] : '' }).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
  var head = '<script>window.__WB=' + cfg + '<\/script><script>' + window.WB_SHIM + '<\/script>', k = h.search(/<head[^>]*>/i);
  h = k >= 0 ? h.replace(/<head[^>]*>/i, function (m) { return m + head; }) : head + h;
  f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-forms allow-downloads'); f.title = PG[id].g.label;
  var F = FR[tk] = { id: id, f: f, busy: 0, last: JSON.stringify(r.db), ready: false }, u = null;
  if (H) { f.removeAttribute('sandbox'); f.src = 'frame.html'; f.onload = function () { f.onload = null; f.contentWindow.postMessage({ wbh: h, plain: !!plain }, location.origin); }; } else if (plain) f.srcdoc = h; else { u = URL.createObjectURL(new Blob([h], { type: 'text/html;charset=utf-8' })); f.src = u; }
  $$('iframe', box).forEach(function (x) { x.remove(); }); box.appendChild(f);
  setTimeout(function () { if (!F.hi && f.isConnected && !plain) mountPage(id, r, true); }, 7000);
  F.done = function () { F.ready = true; var w = $('.wait', box); if (w) w.remove(); if (u) setTimeout(function () { URL.revokeObjectURL(u); }, 30000); };
}
var lsT = {};
addEventListener('message', function (e) {
  var m = e.data, F = m && typeof m === 'object' && FR[m.tk]; if (!F) return;
  function back(o) { o.tk = m.tk; if (F.f.contentWindow) F.f.contentWindow.postMessage(o, '*'); }
  if (m.k === 'hi') { F.hi = true; setTimeout(function () { if (!F.ready) F.done(); }, 5000); }
  else if (m.k === 'ready') F.done();
  else if (m.k === 'write') { F.busy++; api('write', { id: F.id, ops: m.ops }).then(function (db) { F.last = JSON.stringify(db); back({ k: 'done', rid: m.rid }); }, function (x) { toast('没存到：' + x.message); back({ k: 'done', rid: m.rid, err: x.message }); }).then(function () { F.busy--; F.wrote = Date.now(); }); }
  else if (m.k === 'ls') { clearTimeout(lsT[F.id]); lsT[F.id] = setTimeout(function () { delete lsT[F.id]; api('ls', { id: F.id, data: m.data }).catch(function (x) { toast('没存到：' + x.message); }); }, G ? 1200 : 250); }
  else if (m.k === 'img') { var go = function (n) { getImg(F.id, m.path).then(function (o) { o.k = 'img'; o.path = m.path; back(o); }).catch(function () { if (n < 2 && F.f.isConnected) setTimeout(function () { go(n + 1); }, 1500); else (window.WB_ERR = window.WB_ERR || []).push(F.id + ': 照片拿不到 ' + m.path); }); }; go(0); }
  else if (m.k === 'open' && PG[m.id]) goTo((cur.mod === 'full' ? '#/full/' : '#/page/') + m.id);
  else if (m.k === 'copy') copy(m.text).then(function () { back({ k: 'done', rid: m.rid }); }, function () { back({ k: 'done', rid: m.rid, err: 'copy' }); });
  else if (m.k === 'err') { (window.WB_ERR = window.WB_ERR || []).push(F.id + ': ' + m.text); }
});
function copy(t) { var f = function () { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); if (!ok) throw 0; }; return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).catch(f) : Promise.resolve().then(f); }
function pull() {                                                // 别的窗口 / 手机改过，这里也跟着变
  if (document.hidden) return; Object.keys(FR).forEach(function (tk) {
    var F = FR[tk]; if (!F.f.isConnected) { if (!F.busy) delete FR[tk]; return; } if (F.busy || !F.ready) return; var t0 = Date.now();
    api('db', { id: F.id }).then(function (db) { var s = JSON.stringify(db); if (F.busy || (F.wrote || 0) > t0 || s === F.last) return; F.last = s; F.f.contentWindow.postMessage({ k: 'db', tk: tk, db: db }, '*'); }).catch(function () {});
  });
}
setInterval(pull, G ? 60000 : 15000); document.addEventListener('visibilitychange', pull);

/* ---------- 汇率 ---------- */
var CU = { CNY: ['人民币', '¥', 'CN'], HKD: ['港币', 'HK$', 'HK'], MOP: ['澳门币', 'MOP$', 'MO'], TWD: ['新台币', 'NT$', 'TW'], VND: ['越南盾', '₫', 'VN'], THB: ['泰铢', '฿', 'TH'], JPY: ['日元', '¥', 'JP'], KRW: ['韩元', '₩', 'KR'], AUD: ['澳元', 'A$', 'AU'], NZD: ['新西兰元', 'NZ$', 'NZ'], EUR: ['欧元', '€', 'EU'], SGD: ['新币', 'S$', 'SG'], USD: ['美元', 'US$', 'US'], GBP: ['英镑', '£', 'GB'], CHF: ['瑞士法郎', 'CHF', 'CH'], IDR: ['印尼盾', 'Rp', 'ID'], PHP: ['菲律宾比索', '₱', 'PH'], INR: ['印度卢比', '₹', 'IN'], KHR: ['柬埔寨瑞尔', '៛', 'KH'], LAK: ['老挝基普', '₭', 'LA'], MMK: ['缅元', 'K', 'MM'], BND: ['文莱元', 'B$', 'BN'], CAD: ['加元', 'C$', 'CA'], TRY: ['土耳其里拉', '₺', 'TR'], AED: ['阿联酋迪拉姆', 'AED', 'AE'], SAR: ['沙特里亚尔', 'SAR', 'SA'], QAR: ['卡塔尔里亚尔', 'QAR', 'QA'], EGP: ['埃及镑', 'E£', 'EG'], ZAR: ['南非兰特', 'R', 'ZA'], NOK: ['挪威克朗', 'kr', 'NO'], SEK: ['瑞典克朗', 'kr', 'SE'], DKK: ['丹麦克朗', 'kr', 'DK'], ISK: ['冰岛克朗', 'kr', 'IS'], CZK: ['捷克克朗', 'Kč', 'CZ'], HUF: ['匈牙利福林', 'Ft', 'HU'], PLN: ['波兰兹罗提', 'zł', 'PL'], RUB: ['俄罗斯卢布', '₽', 'RU'], MXN: ['墨西哥比索', 'MX$', 'MX'], BRL: ['巴西雷亚尔', 'R$', 'BR'], LKR: ['斯里兰卡卢比', 'Rs', 'LK'], NPR: ['尼泊尔卢比', 'Rs', 'NP'], MVR: ['马尔代夫拉菲亚', 'Rf', 'MV'] };
function tripCur() { var o = []; ['CNY', 'VND', 'THB', 'HKD', 'MOP', 'TWD'].concat(B.places.map(function (p) { return p.cur; })).forEach(function (c) { if (CU[c] && o.indexOf(c) < 0) o.push(c); }); return o; }
function days() { return Object.keys(B.rates.days).sort(); }
function rate(c, d) { var x = B.rates.days[d]; return x && x[c]; }
function unit(r) { return r > 1000 ? 10000 : r > 90 ? 1000 : r > 12 ? 100 : 1; }
function fx(v) { return v >= 100 ? v.toFixed(1) : v >= 10 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toFixed(4); }
function nf0(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function rinfo(c) {
  var ds = days(), n = ds.length, r = rate(c, ds[n - 1]); if (!r) return null; var p = rate(c, ds[n - 2]) || r, u = unit(r), a = ds.slice(-90).map(function (d) { return rate(c, d); }).filter(Boolean), avg = a.reduce(function (x, y) { return x + y; }, 0) / a.length;
  return { r: r, un: u, u: nf0(u, 0) + ' =', v: fx(u / r), dv: (p / r - 1) * 100, more: (r / avg - 1) * 100, n: a.length };
}
function arrow(x, w) { return Math.abs(x) < 0.05 ? '<span class="sub" style="font-size:13px">' + (w ? '跟昨天一样' : '没变') + '</span>' : '<span class="' + (x > 0 ? 'dn' : 'up') + '" style="font-size:13px" title="跟昨天比">' + (w ? '比昨天' : '') + (x > 0 ? '贵 ' : '便宜 ') + Math.abs(x).toFixed(1) + '%</span>'; }
function good(m) { return m > 0.8 ? ['up', '现在换划算，比 90 天平均多换 ' + m.toFixed(1) + '%'] : m < -0.8 ? ['dn', '现在换比较贵，比 90 天平均少换 ' + (-m).toFixed(1) + '%'] : ['', '跟 90 天平均差不多']; }
function vRates(c0) {
  var ds = days(); if (!ds.length) { main.innerHTML = '<div class="page">' + mb + '<div class="hd"><h1>汇率</h1><span class="sp"></span>' + reBtn() + '</div><div class="empty">还没有汇率，按「现在更新」。</div></div>'; return; }
  var last = ds[ds.length - 1], T = tripCur(), rest = Object.keys(CU).filter(function (c) { return T.indexOf(c) < 0 && rate(c, last); }), c = CU[c0] && rate(c0, last) ? c0 : memo.cur && CU[memo.cur] ? memo.cur : 'CNY', span = memo.span || 90, amt = 100, dir = 'f';
  function card(x) { var i = rinfo(x); if (!i) return ''; var g = good(i.more); return '<button class="rc' + (x === c ? ' on' : '') + '" data-c="' + x + '"><span class="nm">' + flag(CU[x][2]) + CU[x][0] + '</span>' + arrow(i.dv, 1) + '<span class="v">' + CU[x][1] + nf0(i.un, 0) + ' = RM' + i.v + '</span><span class="e">RM1 = ' + CU[x][1] + (i.r >= 100 ? nf0(i.r, 0) : fx(i.r)) + '</span><span class="tip ' + g[0] + '">' + g[1] + '</span></button>'; }
  main.innerHTML = '<div class="page">' + mb + '<header class="hd"><div><h1>汇率</h1><p>' + D(last).md + '的汇率，每天自动更新。银行和换钱店会再收一点差价。</p></div><span class="sp"></span>' + reBtn() + '</header><div class="cv"><div><label for="af">外币 <select id="cs" aria-label="选外币">' + T.concat(rest).map(function (x) { return '<option value="' + x + '">' + CU[x][0] + ' ' + x + '</option>'; }).join('') + '</select></label><input id="af" inputmode="decimal" autocomplete="off"></div><div class="eq">=</div><div><label for="am" style="line-height:38px;margin-bottom:0;height:39px">马币 MYR</label><input id="am" inputmode="decimal" autocomplete="off"></div><div class="chips q" id="qs"></div></div><h2 class="h2">我要去的国家 <small>按一个看走势</small></h2><div class="rl" id="r1"></div><div class="box" style="margin-top:18px" id="chart"></div><h2 class="h2">其他国家</h2><div class="rl" id="r2"></div></div>';
  function num(s) { var v = parseFloat(String(s).replace(/,/g, '')); return isFinite(v) && v >= 0 ? v : 0; }
  function conv() { var r = rate(c, last), a = $('#af'), m = $('#am'), dp = r > 90 ? 0 : 2; if (dir === 'f') m.value = nf0(num(a.value) / r, 2); else a.value = nf0(num(m.value) * r, dp); }
  function pickC(x, scroll) { c = x; memo.cur = c; keep(); $('#cs').value = c; amt = unit(rate(c, last)) === 1 ? 100 : unit(rate(c, last)) * 10; dir = 'f'; $('#af').value = nf0(amt, 0); conv(); var u = unit(rate(c, last)), q = u === 1 ? [10, 50, 100, 500, 1000] : u === 100 ? [100, 500, 1000, 5000, 10000] : u === 1000 ? [1000, 5000, 10000, 50000, 100000] : [10000, 50000, 100000, 500000, 1000000]; $('#qs').innerHTML = q.map(function (v) { return '<button class="chip" data-q="' + v + '">' + CU[c][1] + nf0(v, 0) + '</button>'; }).join('') + '<button class="chip" data-qm="100">RM100</button><button class="chip" data-qm="1000">RM1,000</button>'; $('#r1').innerHTML = T.map(card).join(''); $('#r2').innerHTML = rest.map(card).join(''); chart(); if (scroll) $('#chart').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  $('#cs').onchange = function () { pickC(this.value); }; $('#af').oninput = function () { dir = 'f'; conv(); }; $('#am').oninput = function () { dir = 'm'; conv(); };
  $$('.cv input').forEach(function (i) { i.onfocus = function () { this.select(); }; });
  $('#qs').onclick = function (e) { var b = e.target.closest('.chip'); if (!b) return; if (b.dataset.q) { dir = 'f'; $('#af').value = nf0(Number(b.dataset.q), 0); } else { dir = 'm'; $('#am').value = nf0(Number(b.dataset.qm), 2); } conv(); };
  $('#r1').onclick = $('#r2').onclick = function (e) { var b = e.target.closest('[data-c]'); if (b) pickC(b.dataset.c, true); };
  function chart() {
    var u = unit(rate(c, last)), pts = ds.slice(-span).map(function (d) { return { d: d, v: rate(c, d) ? u / rate(c, d) : null }; }).filter(function (p) { return p.v; }), W = Math.max(320, Math.min(1060, $('#chart').clientWidth - 36)), H = W < 500 ? 210 : 260, l = 58, r = 14, t = 16, b = 30;
    var vs = pts.map(function (p) { return p.v; }), lo = Math.min.apply(0, vs), hi = Math.max.apply(0, vs), pad = (hi - lo) * 0.12 || hi * 0.01, y0 = lo - pad, y1 = hi + pad, X = function (i) { return l + (W - l - r) * (pts.length < 2 ? 0 : i / (pts.length - 1)); }, Y = function (v) { return t + (H - t - b) * (1 - (v - y0) / (y1 - y0)); }, loI = vs.indexOf(lo);
    var ty = [lo, (lo + hi) / 2, hi], tx = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
    $('#chart').innerHTML = '<div class="chh"><h3>' + CU[c][0] + '走势：' + CU[c][1] + nf0(u, 0) + ' 要多少 RM</h3><div class="chips" id="sp">' + [30, 90, 180].map(function (n) { return '<button class="chip' + (n === span ? ' on' : '') + '" data-s="' + n + '">' + n + ' 天</button>'; }).join('') + '</div></div><p class="sub">线越低，外币越便宜。最便宜是 ' + D(pts[loI].d).md + '，RM' + fx(lo) + '；今天 RM' + fx(vs[vs.length - 1]) + '。</p><div class="ch"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + CU[c][0] + '最近 ' + span + ' 天走势">' + ty.map(function (v) { return '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#BFD0CA"/><text x="' + (l - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="12.500" fill="#4F6A67">' + fx(v) + '</text>'; }).join('') + tx.map(function (i, k) { return '<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="' + (k === 0 ? 'start' : k === 1 ? 'middle' : 'end') + '" font-size="12.500" fill="#4F6A67">' + D(pts[i].d).m + '/' + D(pts[i].d).d + '</text>'; }).join('') + '<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join('') + '" fill="none" stroke="#2F7F7B" stroke-width="2" stroke-linejoin="round"/><circle cx="' + X(pts.length - 1) + '" cy="' + Y(vs[vs.length - 1]) + '" r="5" fill="#2F7F7B" stroke="#F1F4EE" stroke-width="2"/><g id="cx" visibility="hidden"><line y1="' + t + '" y2="' + (H - b) + '" stroke="#4F6A67"/><circle r="5" fill="#C5553A" stroke="#F1F4EE" stroke-width="2"/></g></svg><div class="tt" hidden></div></div><details><summary>看每天的数字</summary><div class="dt"><table><tr><th>日期</th><th>' + CU[c][1] + nf0(u, 0) + '</th><th>RM1</th></tr>' + pts.slice().reverse().map(function (p) { return '<tr><td>' + p.d + '</td><td>RM' + fx(p.v) + '</td><td>' + CU[c][1] + fx(rate(c, p.d)) + '</td></tr>'; }).join('') + '</table></div></details>';
    var s = $('#chart svg'), g = $('#cx'), tt = $('#chart .tt');
    s.onpointermove = s.onpointerdown = function (e) { var q = s.getBoundingClientRect(), k = q.width / W, i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - q.left) / k - l) / (W - l - r) * (pts.length - 1)))), x = X(i), y = Y(pts[i].v); g.setAttribute('visibility', 'visible'); g.firstChild.setAttribute('x1', x); g.firstChild.setAttribute('x2', x); g.lastChild.setAttribute('cx', x); g.lastChild.setAttribute('cy', y); tt.hidden = false; tt.innerHTML = '<b>RM' + fx(pts[i].v) + '</b><br>' + D(pts[i].d).md; tt.style.left = Math.max(56, Math.min(q.width - 56, x * k)) + 'px'; tt.style.top = Math.max(60, y * k) + 'px'; };
    s.onpointerleave = function () { g.setAttribute('visibility', 'hidden'); tt.hidden = true; };
    $('#sp').onclick = function (e) { var b = e.target.closest('[data-s]'); if (b) { span = Number(b.dataset.s); memo.span = span; keep(); chart(); } };
  }
  pickC(c, false); if (c0 && CU[c0]) $('#chart').scrollIntoView({ block: 'center' });
}

/* ---------- 换页 ---------- */
var V = { news: vNews, paper: vPaper, world: vWorld, rates: vRates, mine: vMine, page: vPage, land: vLand, full: function (a) { return vPage(a, true); } }, pos = {}, seen = '';
function route(same) {
  var h = hash().replace(/^#\/?/, '').split('/'), mod = V[h[0]] ? h[0] : 'news', key = hash(); pos[seen] = main.scrollTop; cur = { mod: mod, arg: decodeURIComponent(h[1] || ''), sub: '', part: '' }; if (mod === 'page' && AT) { if (h[1] === 'world') { cur.sub = decodeURIComponent(h[2] || ''); cur.part = h[3] || ''; } else cur.part = h[2] || ''; }
  document.body.classList.toggle('viewing', mod === 'page' || mod === 'full'); document.body.classList.toggle('solo', mod === 'full');
  var x = PG[cur.arg], ck = AT ? dk() : '', ai = ck ? atItem(ck) : null, pl = mod === 'world' ? PL[cur.arg] : (mod === 'page' && x && x.p) || (ai && ai.x.p) || null; if (pl) { var o = memo.open = memo.open || {}; if (same !== true) { if (AT) { atOpen(function (r) { return r.it.some(function (y) { return y.p === pl; }); }); o['p:' + pl.id] = true; } else o['c:' + pl.path[0]] = o['c:' + pl.path[0] + '/' + pl.path[1]] = o['p:' + pl.id] = true; keep(); } }
  if (AT && same !== true && (mod === 'land' || ck)) { atOpen(function (r) { return mod === 'land' ? r.n === cur.arg : r.it.some(function (y) { return y.k === ck; }); }); if (ai) memo.open['p:' + (ai.x.p ? ai.x.p.id : ck)] = true; if (mod === 'land' && AT.by[cur.arg]) memo.open['n:' + cur.arg] = true; keep(); }
  nav(); var n = (mod === 'page' && x ? (x.p ? x.p.name + ' ' : '') + (atCut() || [x.g.label])[0] + ' · ' : ''); if (mod === 'land') n = cur.arg + ' · '; else if (ck && AT.t[ck]) n = (AT.t[ck][8] || AT.t[ck][0]) + ' · '; document.title = n + '世界报报看';
  var back = same === true ? main.scrollTop : same === 'pop' ? pos[key] || 0 : 0; seen = key;
  Promise.resolve().then(function () { return V[mod](cur.arg); }).then(function () { if (mod === 'rates' && cur.arg) return; if (seen === key) main.scrollTop = back; }).catch(function (e) { console.error(e); if (seen !== key) return; main.innerHTML = '<div class="page"><div class="empty">这一页打不开：' + esc(e.message) + '<br><br><button class="btn" data-again>再试一次</button></div></div>'; });
  var a = $('#nav .tr.on'); if (a) a.scrollIntoView({ block: 'nearest' });
}
var acted = 0; ['click', 'keydown', 'submit'].forEach(function (n) { document.addEventListener(n, function () { acted = Date.now(); }, true); }); addEventListener('message', function () { acted = Date.now(); });
addEventListener('hashchange', function () { route(Date.now() - acted < 500 ? false : 'pop'); });          // 按「上一页」回来时，停在原来的位置
function start() {
  var loc = !G ? 0 : new Promise(function (ok) { setTimeout(ok, 2500); try { google.script.url.getLocation(function (l) { HS = asHash(l); ok(); }); } catch (e) { ok(); } });
  Promise.all([api('boot'), loc]).then(function (r) { var b = r[0]; setBoot(b); route(); setTimeout(gdGo, 800); if (b.status && b.status.running) poll = setTimeout(tick, 1000); }).catch(function (e) { main.innerHTML = '<div class="page"><div class="empty">' + esc(e.message) + '<br><br><button class="btn" data-again>再试一次</button></div></div>'; });
}
start();
/* 开着过夜：新的一天自己换版 */
setInterval(function () { if (!B || document.hidden || (B.status && B.status.running)) return; api('status').then(function (s) { if (s.cloud && B.cloud) { B.cloud = s.cloud; foot(); } if (s.running) { B.status = s; marks(); poll = setTimeout(tick, 1500); } else if (s.lastNews && s.lastNews !== B.lastNews) { NEWS = {}; api('boot').then(function (b) { setBoot(b); nav(); if (cur.mod === 'news') route(true); }); } }).catch(function () {}); }, 60000);
})();
