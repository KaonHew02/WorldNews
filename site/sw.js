/* 没网也能开：有网就拿最新的，4 秒拿不到就用上次存的。只管自己这个资料夹。 */
var C = 'worldnews-1';
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return c.addAll(['./', 'app.css', 'app.js', 'gh.js', 'core.js', 'core_data.js', 'shim_text.js', 'frame.html', 'logo.svg', 'wordmark.svg', 'kl.woff2', 'kn.woff2']); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return /^worldnews-/.test(x) && x !== C; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.href.indexOf(self.registration.scope) !== 0) return; var key = u.origin + u.pathname;
  e.respondWith(new Promise(function (ok, no) {
    var done = false, old = caches.open(C).then(function (c) { return c.match(key); }), t = setTimeout(function () { old.then(function (r) { if (r && !done) { done = true; ok(r); } }); }, 4000);
    fetch(e.request).then(function (r) { clearTimeout(t); if (r.ok && r.type === 'basic') { var k = r.clone(); caches.open(C).then(function (c) { return c.put(key, k); }).catch(function () {}); } if (!done) { done = true; ok(r); } }, function (x) { clearTimeout(t); old.then(function (r) { if (done) return; done = true; if (r) ok(r); else no(x); }); });
  }));
});
