/* Pratinjau PDF di dalam aplikasi. Halaman digambar hanya saat terlihat supaya HP tidak berat. */
(function () {
'use strict';
let siap;
const muat = () => siap || (siap = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/pdf.min.js'; s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(pdfjsLib); }; s.onerror = () => { siap = null; s.remove(); no(new Error('pembaca PDF')); }; document.head.append(s); }));
/* wadah: elemen yang bisa digulir. Mengembalikan {zum(arah), tutup()}. */
async function buka(blob, wadah, kabar) {
  const lib = await muat(), tugas = lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()), isEvalSupported:false, useSystemFonts:false, standardFontDataUrl:new URL('vendor/huruf/', location.href.split('#')[0]).href}), pdf = await tugas.promise;
  const hal = []; let z = 1, mati = false;
  for (let i = 1; i <= pdf.numPages; i++) { const p = await pdf.getPage(i), v = p.getViewport({scale:1}), el = document.createElement('div'); el.className = 'lembar'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Halaman ' + i + ' dari ' + pdf.numPages); wadah.append(el); hal.push({p, v, el, dekat:false}); }
  const ukur = () => { const w = Math.max(200, wadah.clientWidth - 16) * z; hal.forEach(h => { h.el.style.width = w + 'px'; h.el.style.height = w * h.v.height / h.v.width + 'px'; }); };
  async function gambar(h) {
    if (h.kerja) { h.kerja.cancel(); h.kerja = null; }
    const w = h.el.clientWidth; let s = w / h.v.width * Math.min(window.devicePixelRatio || 1, 2.5); const px = h.v.width * h.v.height * s * s; if (px > 6e6) s *= Math.sqrt(6e6 / px);
    const v = h.p.getViewport({scale:s}), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const k = h.kerja = h.p.render({canvasContext:c.getContext('2d'), viewport:v});
    try { await k.promise; if (!mati && h.dekat && h.kerja === k) { h.el.replaceChildren(c); h.kerja = null; } } catch (e) { if (e.name !== 'RenderingCancelledException') console.error(e); }
  }
  const amat = new IntersectionObserver(es => es.forEach(e => { const h = hal.find(x => x.el === e.target); h.dekat = e.isIntersecting; if (h.dekat) gambar(h); else { if (h.kerja) { h.kerja.cancel(); h.kerja = null; } const c = h.el.firstChild; if (c) { c.width = 0; c.remove(); } } }), {root:wadah, rootMargin:'400px'});
  const nomor = () => { const t = wadah.scrollTop + 60; let n = 1; hal.forEach((h, i) => { if (h.el.offsetTop - wadah.offsetTop <= t) n = i + 1; }); if (wadah.scrollTop > 0 && wadah.scrollTop + wadah.clientHeight >= wadah.scrollHeight - 2) n = hal.length; kabar(n, pdf.numPages, z); };
  ukur(); hal.forEach(h => amat.observe(h.el)); wadah.addEventListener('scroll', nomor, {passive:true}); nomor();
  const ulang = () => { const y = wadah.scrollTop / (wadah.scrollHeight || 1), x = (wadah.scrollLeft + wadah.clientWidth / 2) / (wadah.scrollWidth || 1); ukur(); wadah.scrollTop = y * wadah.scrollHeight; wadah.scrollLeft = x * wadah.scrollWidth - wadah.clientWidth / 2; hal.filter(h => h.dekat).forEach(gambar); nomor(); };
  addEventListener('resize', ulang);
  return {zum(a) { const b = Math.min(4, Math.max(1, z * (a > 0 ? 1.5 : 1 / 1.5))); if (b !== z) { z = b; ulang(); } }, tutup() { mati = true; amat.disconnect(); removeEventListener('resize', ulang); tugas.destroy(); }};
}
window.LihatPDF = {buka};
})();
