/* يحفظ ملفات الواجهة على الجوال عشان تفتح بسرعة. البيانات ما تنحفظ هنا أبداً.
   عند أي تحديث للواجهة: غيّر رقم VERSION تحت عشان يتحدث عند الكل. */
var VERSION = 'mc-2.0.0';
var FILES = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'manifest.webmanifest', 'fonts/Tajawal-Regular.ttf', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/cobrand-light.png', 'icons/cobrand-dark.png', 'icons/mark.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // الخادم والخطوط ما تمر من هنا
  // الشبكة أولاً (عشان التحديثات توصل)، والنسخة المحفوظة إذا ما فيه نت
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
