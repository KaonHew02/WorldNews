/* 行程网页更新后，换掉 app 里的那一页（花费、打勾不会动到）：
     node tools/import.js <页面id> <html 档> [照片资料夹]
   新地方 / 新页面：先在 data/places.json 加一行（id 用小写英文加 -），再跑这个。 */
const fs = require('fs'), path = require('path'), P = (...a) => path.join(__dirname, '..', 'data', ...a), [, , id, src, img] = process.argv;
if (!/^[a-z0-9-]{1,40}$/.test(id || '') || !src || !fs.existsSync(src)) { console.log('用法：node tools/import.js <页面id> <html 档> [照片资料夹]'); process.exit(1); }
const pl = JSON.parse(fs.readFileSync(P('places.json'), 'utf8')); if (![].concat(...pl.places.map(p => p.pages), pl.tools).some(g => g.id === id)) { console.log('places.json 里没有 ' + id + '，先加进去'); process.exit(1); }
let h = fs.readFileSync(src, 'utf8'); if (h.length < 500) { console.log('这个 html 太短，不像网页，没有换'); process.exit(1); }
if (!/<html[\s>]/i.test(h)) h = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]{display:none!important}</style></head><body>' + h + '</body></html>';
const dir = P('pages', id), used = [...new Set([...h.matchAll(/src=\\?["']((?:g?img)\/[\w.\/-]+)/g)].map(m => m[1]))]; fs.mkdirSync(dir, { recursive: true });
const oldF = path.join(dir, 'index.html'), old = fs.existsSync(oldF) ? fs.readFileSync(oldF, 'utf8') : '', ti = x => ((x.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim(), oldN = (old.match(/src=\\?["']g?img\//g) || []).length;
if (old && !process.argv.includes('--force') && (ti(old).slice(0, 2) !== ti(h).slice(0, 2) || (oldN > 5 && used.length < oldN / 2))) { console.log('看起来不是同一页，没有换。旧：「' + ti(old) + '」照片 ' + oldN + '；新：「' + ti(h) + '」照片 ' + used.length + '。真的要换就加 --force'); process.exit(1); }
const from = img || path.dirname(src); let n = 0, miss = [];
for (const u of used) { const f = [path.join(from, u), path.join(from, path.basename(u))].find(x => fs.existsSync(x)), to = path.join(dir, u); if (f) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); n++; } else if (!fs.existsSync(to)) miss.push(u); }
if (miss.length) { console.log('缺照片，没有换：' + miss.slice(0, 8).join(', ')); process.exit(1); }
if (fs.existsSync(path.join(dir, 'index.html'))) fs.copyFileSync(path.join(dir, 'index.html'), path.join(dir, 'index.old.html'));
fs.writeFileSync(path.join(dir, 'index.html'), h); console.log('换好了 ' + id + '：' + Math.round(h.length / 1024) + 'KB，照片 ' + used.length + ' 张（新抄 ' + n + '）');
