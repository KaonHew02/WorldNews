/* 做出要放上 GitHub 的整包 → github/ 。跑：node tools/build_gh.js
   只抄程式和公开的新闻、汇率。行程、花费、网址、旅行日期都不会进去，最后会自己检查一次。 */
const fs = require('fs'), path = require('path'), R = (...a) => path.join(__dirname, '..', ...a), O = (...a) => path.join(process.env.WB_GH_OUT || R('github'), ...a);
const DATA = process.env.WB_DATA || R('data'), rd = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), wr = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
require('./build.js');
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('找不到（或不只一个）：' + String(a).slice(0, 60)); return s.replace(a, () => b); };
/* 程式 */
const core = rd(R('core.js')).replace(/var SPEND = \[[\s\S]*?\n  \];/, 'var SPEND = [];'); if (/gz-[s]pend/.test(core)) throw new Error('旅行日期还在 core.js 里');
const CSP = "default-src 'none'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob: https://flagcdn.com; font-src 'self' data:; connect-src 'self' https://www.googleapis.com https://accounts.google.com/gsi/; frame-src 'self' https://accounts.google.com/gsi/; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";
let h = rd(R('web', 'index.html')).replace(/(src|href)="\/(?!\/)/g, '$1="');
h = one(h, '<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">'); h = one(h, '<script src="shim_text.js"></script>', '<script src="core_data.js"></script>\n<script src="core.js"></script>\n<script src="gh.js"></script>\n<script src="shim_text.js"></script>');
wr(O('site', 'index.html'), h); wr(O('site', 'app.css'), rd(R('web', 'app.css')).replace(/url\(\//g, 'url('));
for (const f of ['app.js', 'gh.js', 'shim_text.js']) wr(O('site', f), rd(R('web', f)));
for (const f of ['frame.html', 'sw.js']) wr(O('site', f), rd(R('tools', 'github', f)));
for (const d of [O('site'), O()]) { wr(path.join(d, 'core.js'), core); wr(path.join(d, 'core_data.js'), rd(R('core_data.js'))); }
wr(O('update.js'), rd(R('update.js'))); for (const f of ['README.md', '.gitignore', '.gitattributes', '.github/workflows/pages.yml']) wr(O(f), rd(R('tools', 'github', f)));
wr(O('site', 'app.webmanifest'), rd(R('web', 'app.webmanifest')).replace('"start_url":"/"', '"start_url":"./","scope":"./"').replace(/"src":"\//g, '"src":"'));
for (const f of ['app.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'kl.woff', 'kl.woff2', 'kn.woff2', 'logo.svg', 'wordmark.svg']) fs.copyFileSync(R('web', f), O('site', f));
/* 做 app 的原本档案也放一份在 src/（行程、花费不在里面），电脑坏了可以拿回来 */
const SRC = ['server.js', 'cloud.js', 'ops.js', 'start.vbs', 'countries.txt', '使用说明.md', 'tools', 'web', 'google/Code.gs', 'google/appsscript.json'];
fs.rmSync(O('src'), { recursive: true, force: true }); for (const f of SRC) fs.cpSync(R(f), O('src', f), { recursive: true });
/* 行程清单的指纹（最新的放第一个），GitHub 版用来知道自己拿到的是不是旧的；看不出内容 */
const md5 = b => require('crypto').createHash('md5').update(b).digest('hex'), vf = O('site', 'ver.json'), snt = path.join(DATA, 'gh_sent.json'), was = fs.existsSync(vf) ? JSON.parse(rd(vf)).p : fs.existsSync(snt) ? [JSON.parse(rd(snt))['places.json']] : [], now = md5(fs.readFileSync(path.join(DATA, 'places.json')));
wr(vf, JSON.stringify({ p: [now].concat(was.filter(x => x && x !== now)).slice(0, 12) }));
/* 新闻和汇率：第一次才抄过去，之后由 GitHub 自己更新 */
const D = (...a) => O('site', 'data', ...a);
if (!fs.existsSync(D('news'))) {
  fs.mkdirSync(D('news'), { recursive: true }); for (const f of fs.readdirSync(path.join(DATA, 'news')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f))) fs.copyFileSync(path.join(DATA, 'news', f), D('news', f));
  const S = JSON.parse(rd(path.join(DATA, 'state.json'))); wr(D('state.json'), JSON.stringify({ lastNews: S.lastNews || 0, lastUpdate: S.lastUpdate || 0, lastError: '' })); fs.copyFileSync(path.join(DATA, 'rates.json'), D('rates.json')); fs.copyFileSync(path.join(DATA, 'news_index.json'), D('news_index.json'));
}
/* 检查：整包里不可以有私人的东西 */
const all = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (f === '.git') continue; if (fs.statSync(p).isDirectory()) walk(p); else all.push(p); } })(O());
const pl = JSON.parse(rd(path.join(DATA, 'places.json'))), ids = pl.places.flatMap(p => p.pages.map(g => g.id)), subs = pl.places.flatMap(p => [p.sub, p.date]).filter(s => s && s.length > 7), links = Object.keys(JSON.parse(rd(path.join(DATA, 'links.json')))), bad = [];
for (const p of all) {
  const n = path.relative(O(), p).replace(/\\/g, '/'); if (!/\.(js|html|css|json|md|yml|webmanifest|svg)$|^\.git/.test(n)) continue; const s = fs.readFileSync(p, 'utf8'), hit = x => bad.push(n + '：' + x), code = !/^site\/data\//.test(n);
  if (/[\w.]+@gmail\.com/i.test(s)) hit('电邮'); if (/AKfycb[\w-]{20}/.test(s)) hit('Google 版网址'); if (/C:[\\/]+Users/i.test(s)) hit('电脑路径');
  for (const x of links) if (s.includes(x)) hit('Claude 网页 ' + x); for (const x of subs) if (s.includes(x)) hit('行程「' + x + '」'); if (code) for (const x of ids) if (new RegExp('["\'/]' + x + '["\'/.]').test(s) && x !== 'cal') hit('网页 ' + x);
}
for (const p of all) if (/(^|[\\/])(places|links|meta|cloud|github|gh_base)[\w]*\.json$|[\\/](pages|db|ls)[\\/]/.test(path.relative(O(), p))) bad.push('不该有的档案 ' + path.relative(O(), p));
if (bad.length) { console.error('有私人资料，不可以放上去：\n' + bad.join('\n')); process.exit(1); }
console.log('做好了：' + all.length + ' 个档案，' + Math.round(all.reduce((a, p) => a + fs.statSync(p).size, 0) / 1024) + ' KB，没有私人资料');
