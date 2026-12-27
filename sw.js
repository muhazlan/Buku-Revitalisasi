/* Menyimpan aplikasi agar tetap terbuka tanpa internet. Data sekolah tidak disimpan di sini. */
const SIMPAN = 'buku-revitalisasi-v11';
const FILE = ['./','index.html','gaya.css','buku.js','contoh.js','pdf.js','lihat.js','kunci.js','app.js','manifest.webmanifest','ikon/ikon-192.png','ikon/ikon-512.png','vendor/jspdf.umd.min.js','vendor/jspdf.plugin.autotable.min.js','vendor/pdf.min.js','vendor/pdf.worker.min.js','vendor/huruf/LiberationSans-Regular.ttf','vendor/huruf/LiberationSans-Bold.ttf'];
self.addEventListener('install', e => e.waitUntil(caches.open(SIMPAN).then(c => c.addAll(FILE.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('buku-revitalisasi-') && x !== SIMPAN).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(SIMPAN).then(c => c.match(e.request, {ignoreSearch:true}).then(r => r || fetch(e.request))));
});
