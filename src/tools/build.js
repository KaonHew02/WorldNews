/* 改了 web/ 或 core 之后跑一次：node tools/build.js
   做出 web/shim_text.js，还有 Google 版要贴上去的整包（google/dist/） */
const fs = require('fs'), path = require('path'), R = (...a) => path.join(__dirname, '..', ...a), rd = (...a) => fs.readFileSync(R(...a), 'utf8').replace(/\r\n/g, '\n');
const shim = rd('web', 'shim.js').replace(/<\/script/gi, '<\\/script'), st = 'window.WB_SHIM=' + JSON.stringify(shim).replace(/</g, '\\u003c') + ';\n'; fs.writeFileSync(R('web', 'shim_text.js'), st);
const b64 = (f, t) => 'data:' + t + ';base64,' + fs.readFileSync(R('web', f)).toString('base64'); fs.mkdirSync(R('google', 'dist'), { recursive: true });
const css = rd('web', 'app.css').replace(/url\(\/kl\.woff2\) format\("woff2"\),url\(\/kl\.woff\) format\("woff"\)/, () => 'url(' + b64('kl.woff2', 'font/woff2') + ') format("woff2")').replace(/url\(\/kn\.woff2\)/, () => 'url(' + b64('kn.woff2', 'font/woff2') + ')');
const A = { 'logo.svg': b64('logo.svg', 'image/svg+xml'), 'wordmark.svg': b64('wordmark.svg', 'image/svg+xml') };
let h = rd('web', 'index.html').replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '').replace(/<link rel="stylesheet" href="\/app\.css">/, () => '<style>' + css + '</style>').replace(/src="\/(logo|wordmark)\.svg"/g, (m, n) => 'src="' + A[n + '.svg'] + '"')
  .replace(/<script src="\/shim_text\.js"><\/script>\s*<script src="\/app\.js"><\/script>/, () => '<script>window.WB_ASSET=' + JSON.stringify(A) + ';\n' + st + '</script>\n<script>' + rd('web', 'app.js') + '</script>');
if (/(src|href)="\/(?!\/)/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error('还有没包进去的档案');
fs.writeFileSync(R('google', 'dist', 'Index.html'), h); fs.writeFileSync(R('google', 'dist', 'Core.gs'), rd('core_data.js') + '\n' + rd('core.js')); fs.writeFileSync(R('google', 'dist', 'Code.gs'), rd('google', 'Code.gs')); fs.copyFileSync(R('google', 'appsscript.json'), R('google', 'dist', 'appsscript.json'));
console.log(fs.readdirSync(R('google', 'dist')).map(f => f + ' ' + Math.round(fs.statSync(R('google', 'dist', f)).size / 1024) + 'KB').join(', '));
