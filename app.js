(function () {
'use strict';
const B = Buku, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hariIni = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const isi = $('#isi');
let trx = [], atur = {}, tutup = {}, jmlFoto = {}, bulan = '', urlFoto = [], kotor = false, akses = null, terdaftar = false, sudahSambut = false, aktif = null, sekolahKu = [];

/* ---------- Penyimpanan di perangkat ---------- */
/* db = data yang sedang dibuka. dbUtama = data kode sekolah, kode akses, dan sambutan.
   Pada kode fasilitator, setiap sekolah punya penyimpanan sendiri sehingga tidak bisa bercampur. */
let db, dbUtama;
const terbuka = {}, dbSekolah = npsn => terbuka[npsn] = terbuka[npsn] || buka('buku-revitalisasi-s-' + npsn);
const fasil = () => !!akses && akses.peran === 'fasilitator', daftarSekolah = () => sekolahKu, saranSekolah = () => (akses && akses.sekolah || []).filter(x => !sekolahKu.some(y => y.npsn === x.npsn));
/* Sekolah pemilik data yang sedang dibuka, menurut kode akses atau pilihan fasilitator. */
const pemilik = () => !akses ? null : akses.peran === 'sekolah' ? akses : aktif;
const buka = nama => new Promise((ok, no) => { const q = indexedDB.open(nama, 1);
  q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('trx', {keyPath:'id'}); d.createObjectStore('meta'); d.createObjectStore('foto', {keyPath:'id'}).createIndex('trx', 'trx'); };
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const minta = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kerja = (nama, mode, fn, d = db) => new Promise((ok, no) => { const t = d.transaction(nama, mode); let h; t.oncomplete = () => ok(h); t.onerror = t.onabort = () => no(t.error || new Error('Penyimpanan gagal')); h = fn(t); });
const simpanMeta = (k, v, d = db) => kerja('meta', 'readwrite', t => { t.objectStore('meta').put(v, k); }, d);
const fotoDari = (id, d = db) => minta(d.transaction('foto').objectStore('foto').index('trx').getAll(id)).then(a => a.sort((x, y) => x.urut - y.urut));
async function hitungFoto(d) { const n = {}; await new Promise((ok, no) => { const q = d.transaction('foto').objectStore('foto').index('trx').openKeyCursor(); q.onerror = () => no(q.error); q.onsuccess = () => { const c = q.result; if (!c) return ok(); n[c.key] = (n[c.key] || 0) + 1; c.continue(); }; }); return n; }
async function bacaData(d) { const m = d.transaction('meta').objectStore('meta'), [a, t] = (await Promise.all([minta(m.get('atur')), minta(m.get('tutup'))])).map(x => x || {}); return {trx:await minta(d.transaction('trx').objectStore('trx').getAll()), atur:a, tutup:t, jmlFoto:await hitungFoto(d)}; }
/* Pilihan bulan: Januari 2026 (atau bulan mulai) sampai bulan berjalan, walaupun belum ada transaksi. */
function pilihanBulan() { const kini = hariIni().slice(0,7), a = trx.map(t => t.tgl.slice(0,7)).concat(kini).sort(), awal = atur.awal && atur.awal.bulan || (a[0] < '2026-01' ? a[0] : '2026-01'), r = []; for (let b = awal; b <= a[a.length-1] && r.length < 120; b = B.bulanBerikut(b)) r.push(b); return r.length ? r : [kini]; }
/* Tanggal awal formulir mengikuti bulan yang sedang dipilih. */
function tanggalAwal() { const di = trx.filter(t => t.tgl.slice(0,7) === bulan); if (di.length) return di.reduce((a, t) => t.urut > a.urut ? t : a).tgl; return bulan === hariIni().slice(0,7) ? hariIni() : bulan + '-01'; }
async function muat() {
  ({trx, atur, tutup, jmlFoto} = await bacaData(db)); terdaftar = !!atur.nama;
  const p = pemilik(); if (p && !atur.contoh) { atur.nama = p.nama; atur.npsn = p.npsn; }
  const d = B.daftarBulan(trx, atur); if (!bulan || !pilihanBulan().includes(bulan)) bulan = d.length ? d[d.length-1] : hariIni().slice(0,7);
}

/* ---------- Alat tampilan ---------- */
let wPesan; function pesan(t) { const p = $('#pesan'); p.textContent = t; p.classList.add('tampil'); clearTimeout(wPesan); wPesan = setTimeout(() => p.classList.remove('tampil'), 3500); }
function dialog(html, pasang) { const d = $('#dialog'); d.innerHTML = html; d.showModal(); return new Promise(ok => { d.onclose = () => ok(d.returnValue); d.returnValue = ''; $$('[data-nilai]', d).forEach(b => b.onclick = () => d.close(b.dataset.nilai)); if (pasang) pasang(d); }); }
const yakin = (j, t, ya, bahaya) => dialog(`<h2>${esc(j)}</h2><p>${esc(t)}</p><button class="lebar ${bahaya ? 'bahaya' : 'utama'}" data-nilai="ya">${esc(ya)}</button><button class="lebar" data-nilai="">Batal</button>`).then(v => v === 'ya');
const ikon = {rumah:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',tambah:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',daftar:'<path d="M5 6h14M5 12h14M5 18h14"/>',buku:'<path d="M5 4h14v16H5zM9 4v16"/>',pdf:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>'};
const MENU = [['','Beranda','rumah'],['transaksi','Transaksi','daftar'],['catat','Catat','tambah'],['buku/bku','Buku','buku'],['laporan','PDF','pdf']];
function kepala(j, kecil, kembali) { if (aktif && j !== aktif.nama) kecil = aktif.nama + (kecil ? ' · ' + kecil : ''); $('#kepala').innerHTML = (kembali != null ? `<a href="#/${kembali}" aria-label="Kembali">&#8249;</a>` : '') + `<h1>${esc(j)}${kecil ? `<small>${esc(kecil)}</small>` : ''}</h1>${aktif ? '<a class="ganti" href="#/sekolah">Ganti sekolah</a>' : ''}`; document.title = j + ' - Buku Revitalisasi'; }
function menu(a) { $('#nav').innerHTML = MENU.map(([h, n, i]) => `<a href="#/${h}" ${h.split('/')[0] === a ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ikon[i]}</svg>${n}</a>`).join(''); }
const pilihBulan = () => { const n = {}; trx.forEach(t => { const b = t.tgl.slice(0,7); n[b] = (n[b] || 0) + 1; }); return `<label for="bln">Bulan</label><select id="bln">${pilihanBulan().map(b => `<option value="${b}" ${b === bulan ? 'selected' : ''}>${B.namaBulan(b)} (${n[b] ? n[b] + ' transaksi' : 'kosong'})</option>`).join('')}</select>`; };
const pasangBulan = () => { const s = $('#bln'); if (s) s.onchange = () => { bulan = s.value; tampil(); }; };
const bacaRp = s => { const m = String(s).trim().startsWith('-'); const n = parseInt(String(s).replace(/\D/g, ''), 10) || 0; return m ? -n : n; };
/* Menyusun titik ribuan tanpa memindahkan kursor: kursor dikembalikan ke belakang angka yang sama. */
function rapikanRp(i, bolehNol) {
  const s = i.value, p = i.selectionStart == null ? s.length : i.selectionStart, semua = s.replace(/\D/g, ''), d = semua.replace(/^0+(?=\d)/, ''), v = d && (+d || bolehNol) ? B.angka(+d) || '0' : '';
  let kiri = Math.max(0, s.slice(0, p).replace(/\D/g, '').length - (semua.length - d.length)), k = 0;
  while (k < v.length && kiri > 0) { if (/\d/.test(v[k])) kiri--; k++; }
  i.value = v; if (document.activeElement === i) i.setSelectionRange(k, k);
}
function pasangRp(r) { $$('[data-rp]', r).forEach(i => i.addEventListener('input', () => rapikanRp(i))); }
const inRp = (id, v, lain) => `<input id="${id}" name="${id}" data-rp inputmode="numeric" autocomplete="off" value="${v ? B.angka(v) : ''}" placeholder="0" ${lain || ''}>`;
const radio = (nama, judul, pil, v) => `<fieldset class="pilih"><legend>${judul}</legend>${pil.map(([k, t]) => `<label><input type="radio" name="${nama}" value="${k}" ${v === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
const spandukContoh = () => atur.contoh ? `<div class="kotak awas"><b>Ini data latihan.</b> Hapus dulu sebelum mencatat data sekolah.<button class="lebar" id="hapusContoh">Hapus data latihan</button></div>` : '';
const pasangContoh = () => { const b = $('#hapusContoh'); if (b) b.onclick = async () => { if (await yakin('Hapus data latihan?', 'Semua transaksi dan foto latihan akan dihapus dari perangkat ini.', 'Hapus', true)) { await kosongkan(); location.hash = '#/'; tampil(); } }; };
const bersihkan = t => { t.objectStore('trx').clear(); t.objectStore('foto').clear(); ['atur','tutup'].forEach(k => t.objectStore('meta').delete(k)); };
async function kosongkan() { await kerja(['trx','foto','meta'], 'readwrite', t => bersihkan(t)); bulan = ''; await muat(); }

/* ---------- Beranda ---------- */
function beranda() {
  if (!sudahSambut) { location.hash = '#/petunjuk'; return; }
  kepala(atur.nama || 'Buku Revitalisasi', atur.nama ? 'Buku keuangan revitalisasi' : ''); menu('');
  if (!trx.length && !terdaftar) {
    isi.innerHTML = `<div class="kartu"><h2>Mulai dari data sekolah</h2><p>Isi nama sekolah dan nama penanda tangan. Setelah itu, catat transaksi satu per satu dan foto notanya. BKU, BB, BPKT, dan BPP tersusun sendiri.</p><a class="tombol utama lebar" href="#/atur">Isi data sekolah</a><button class="lebar" id="coba">Coba dengan data latihan</button><a class="tombol lebar" href="#/cadangan">Pulihkan dari cadangan</a></div><p class="redup">Semua data dan foto tersimpan di perangkat ini saja, tidak dikirim ke internet.</p>`;
    $('#coba').onclick = async () => { await kerja(['trx','meta'], 'readwrite', t => { Contoh.trx.forEach(x => t.objectStore('trx').put(x)); t.objectStore('meta').put(Contoh.atur, 'atur'); }); bulan = '2026-07'; await muat(); tampil(); };
    return;
  }
  const s = B.susun(trx, atur, bulan), u = B.pajakTerutang(trx, atur), h = hariIni(), tot = u.reduce((a, x) => a + x.sisa, 0), telat = u.filter(x => x.batas < h), m = B.periksa(trx, atur, bulan, jmlFoto, h), c = atur.cadangan ? Math.floor((Date.parse(h) - Date.parse(atur.cadangan)) / 864e5) : null;
  isi.innerHTML = spandukContoh() + (!atur.ks && !atur.contoh ? `<div class="kotak awas"><a href="#/atur">Isi data sekolah</a> supaya nama dan tanda tangan muncul di PDF.</div>` : '') + `
  ${pilihBulan()}
  <div class="kartu" style="margin-top:12px"><div class="redup">Saldo BKU akhir ${B.namaBulan(bulan)}</div><div class="besar ${s.bku.saldo < 0 ? 'minus' : ''}">${B.rp(s.bku.saldo)}</div>
    <div style="margin-top:8px"><div class="baris"><span>Bank (BB)</span><b class="${s.bb.saldo < 0 ? 'minus' : ''}">${B.rp(s.bb.saldo)}</b></div><div class="baris"><span>Kas tunai (BPKT)</span><b class="${s.bpkt.saldo < 0 ? 'minus' : ''}">${B.rp(s.bpkt.saldo)}</b></div></div></div>
  ${tot ? `<div class="kotak ${telat.length ? 'salah' : 'awas'}"><b>Pajak belum disetor ${B.rp(tot)}</b><br>${telat.length ? telat.length + ' pajak sudah lewat batas setor.' : 'Paling dekat jatuh tempo ' + B.tglPanjang(u.map(x => x.batas).sort()[0]) + '.'} <a href="#/pajak">Lihat dan setor</a></div>` : trx.length ? '<div class="kotak ok">Semua pajak yang dipungut sudah dicatat setornya.</div>' : ''}
  ${m.length ? `<div class="kotak awas"><b>${m.length} hal perlu dilengkapi</b> di ${B.namaBulan(bulan)}. <a href="#/laporan">Lihat daftarnya</a></div>` : ''}
  ${trx.length && !atur.contoh && (c == null || c >= 1) ? `<div class="kotak info">${c == null ? 'Data belum pernah dicadangkan.' : 'Cadangan terakhir ' + c + ' hari lalu.'} <a href="#/cadangan">Cadangkan sekarang</a></div>` : ''}
  <a class="tombol utama lebar" href="#/catat">Catat transaksi</a><a class="tombol lebar" href="#/pajak">Setor pajak</a><a class="tombol lebar" href="#/cadangan">Cadangan data</a><a class="tombol lebar" href="#/atur">Data sekolah</a><a class="tombol lebar" href="#/petunjuk">Petunjuk dan bantuan</a>`;
  pasangBulan(); pasangContoh();
}

/* ---------- Sambutan dan petunjuk ---------- */
function petunjuk() {
  const baru = !sudahSambut, nm = (pemilik() || {}).nama || '', k = akses.kontak, dari = nm || 'sekolah dampingan';
  kepala(baru ? 'Buku Revitalisasi' : 'Petunjuk dan bantuan', '', baru ? null : ''); if (baru) $('#nav').innerHTML = ''; else menu('');
  const wa = k && 'https://wa.me/' + k.wa + '?text=' + encodeURIComponent('Assalamualaikum Pak ' + k.nama + ', saya dari ' + dari + '. Saya ingin bertanya tentang aplikasi Buku Revitalisasi: '), em = k && 'mailto:' + k.email + '?subject=' + encodeURIComponent('Buku Revitalisasi - ' + dari);
  isi.innerHTML = `<div class="kartu"><h2 class="sambut">Assalamualaikum, selamat datang${nm ? ' ' + esc(nm) : ''}</h2><p>Aplikasi ini membantu Bapak/Ibu menyusun BKU, BB, BPKT, dan BPP dari nota yang difoto.</p><ol class="langkah">${fasil() ? '<li>Tekan Tambah sekolah untuk mengisi daftar. Data setiap sekolah tersimpan terpisah.</li><li>Minta file cadangan dari bendahara, lalu tekan Masukkan cadangan. File masuk ke sekolah yang NPSN-nya sama, atau ditambahkan ke daftar kalau belum ada.</li><li>Periksa saldo, pajak yang belum disetor, dan nota tanpa foto.</li><li>Tekan Cadangkan semua sekolah setelah selesai, karena data hanya ada di HP ini.</li></ol>' : `<li>Isi nama kepala sekolah, ketua P2SP, dan bendahara.</li><li>Catat transaksi mulai dari bulan dana pertama masuk. Bulan sebelumnya dilewati saja.</li><li>Foto notanya, lalu buat PDF.</li><li>Tekan Cadangkan setiap selesai mengisi, karena data hanya ada di HP ini.</li></ol>`}<a class="tombol utama lebar" id="mulai" href="#/">${baru ? 'Mulai' : 'Kembali ke Beranda'}</a></div>
  ${k && akses.peran === 'sekolah' ? `<div class="kartu"><h2>Ada kendala?</h2><p>Hubungi ${esc(k.nama)} (fasilitator).</p><a class="tombol lebar" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">Tanya lewat WhatsApp<small>${esc(k.wa.replace(/^62/, '0').replace(/(\d{4})(?=\d)/g, '$1-'))}</small></a><a class="tombol lebar" href="${esc(em)}">Kirim email<small>${esc(k.email)}</small></a></div>` : ''}`;
  if (baru) { sudahSambut = true; simpanMeta('sambut', 1, dbUtama).catch(() => {}); }
}

/* ---------- Daftar transaksi ---------- */
const peta = () => Object.fromEntries(trx.map(t => [t.id, t]));
function transaksi() {
  kepala('Transaksi', B.namaBulan(bulan)); menu('transaksi');
  const p = peta(), a = B.urut(trx).filter(t => t.tgl.slice(0,7) === bulan);
  isi.innerHTML = spandukContoh() + pilihBulan() + `<div style="height:12px"></div>` + (a.length ? `<ul class="daftar">${a.map(t => `<li><a href="#/ubah/${encodeURIComponent(t.id)}"><span>${esc(BukuPDF.namaTrx(t, p, atur))}<span class="redup">${B.tglPendek(t.tgl)} · ${esc(t.noBukti)} · ${t.kas === 'tunai' ? 'Tunai' : 'Bank'} · ${jmlFoto[t.id] ? jmlFoto[t.id] + ' foto' : 'belum ada foto'}</span></span><span class="nilai ${t.jenis === 'terima' || t.arah === 'masuk' ? 'masuk' : ''}">${B.angka(BukuPDF.nilaiTrx(t, atur))}</span></a></li>`).join('')}</ul><button class="lebar" id="urutkan">Urutkan ulang nomor bukti</button>${aktif ? '<a class="tombol lebar" href="#/pindah">Pindahkan ke sekolah lain</a>' : ''}` : `<div class="kartu">Belum ada transaksi di bulan ini.<a class="tombol utama lebar" href="#/catat">Catat transaksi</a></div>`);
  pasangBulan(); pasangContoh();
  const b = $('#urutkan'); if (b) b.onclick = async () => { const u = B.urutkanNomor(trx, bulan); if (!u.length) return pesan('Nomor bukti sudah urut.');
    if (await yakin('Ubah ' + u.length + ' nomor bukti?', 'Nomor diurutkan menurut tanggal, contoh ' + u[0].lama + ' menjadi ' + u[0].baru + '. Nomor yang sudah ditulis di nota asli harus ikut diubah.', 'Urutkan')) {
      const pt = peta(); await kerja('trx', 'readwrite', t => u.forEach(x => t.objectStore('trx').put(Object.assign({}, pt[x.id], {noBukti:x.baru})))); await muat(); tampil(); pesan('Nomor bukti sudah diurutkan.'); } };
}

/* ---------- Pilih jenis ---------- */
function catat() { kepala('Catat transaksi', 'Pilih jenisnya'); menu('catat');
  const ket = {terima:'Tahap 1 atau tahap 2 masuk ke rekening',tarik:'Uang pindah dari bank ke kas tunai',barang:'Semen, keramik, ATK, fotokopi, SIPLAH',konsumsi:'Nasi kotak atau snack rapat',upah:'Harian, mingguan, atau bulanan',honor:'Ketua, sekretaris, anggota P2SP',jasa:'PPh 4 ayat (2) dihitung otomatis',sewa:'Molen, scaffolding, stamper',setor:'Pilih dari pajak yang belum disetor',setorkas:'Sisa uang tunai dikembalikan ke rekening',lain:'Bunga bank, biaya bank, sisa dana dikembalikan'};
  isi.innerHTML = spandukContoh() + `<ul class="daftar">${Object.entries(B.JENIS).map(([k, v]) => `<li><a href="#/${k === 'setor' ? 'pajak' : 'baru/' + k}"><span>${v.nama}<span class="redup">${ket[k]}</span></span></a></li>`).join('')}</ul>`; pasangContoh(); }

/* ---------- Pajak belum disetor ---------- */
function pajak() { kepala('Setor pajak', 'Pajak yang belum disetor', ''); menu('');
  const u = B.pajakTerutang(trx, atur), h = hariIni();
  isi.innerHTML = u.length ? `<p class="redup">Pilih pajak yang sudah dibayar ke kas negara. Satu bukti setor (NTPN) dicatat satu kali.</p><ul class="daftar">${u.map(x => `<li><a href="#/baru/setor/${encodeURIComponent(x.ref)}/${encodeURIComponent(x.pajak)}"><span>${B.NAMA_PAJAK[x.pajak]}<span class="redup">${esc(x.uraian)}${x.bukti ? ' · ' + esc(x.bukti) : ''}</span><span class="redup ${x.batas < h ? 'minus' : ''}">${x.batas < h ? 'Lewat batas ' : 'Paling lambat '}${B.tglPanjang(x.batas)}</span></span><span class="nilai">${B.angka(x.sisa)}</span></a></li>`).join('')}</ul>` : '<div class="kotak ok">Tidak ada pajak yang belum disetor.</div>'; }

/* ---------- Formulir ---------- */
const LABEL = ['Nota / kuitansi','Bukti pajak','Bukti transfer','Berita acara','Foto barang / pekerjaan','Daftar hadir / upah','Lainnya'];
const daftarLabel = () => LABEL.concat((atur.labelFoto || []).filter(l => !LABEL.includes(l))), fotoPenuh = x => x.penuh == null ? BukuPDF.PENUH.includes(x.label) : x.penuh;
/* Menyamakan tulisan jenis foto dengan yang sudah ada, tanpa membedakan huruf besar dan kecil. */
const rapikanLabel = s => { const v = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40); return !v ? 'Lainnya' : daftarLabel().find(l => l.toLowerCase() === v.toLowerCase()) || v; };
async function formulir(jenis, id, ref, pjk) {
  const lama = id ? trx.find(t => t.id === id) : null; if (id && !lama) { location.hash = '#/transaksi'; return; }
  if (lama) jenis = lama.jenis; if (!B.JENIS[jenis]) { location.hash = '#/catat'; return; }
  const t = lama ? JSON.parse(JSON.stringify(lama)) : {id:uid(), jenis, tgl: tanggalAwal(), kas: jenis === 'upah' || jenis === 'honor' || jenis === 'konsumsi' ? 'tunai' : 'bank', tempat:'non', penyedia:'', ska:'', penerima:'non', golongan:'III', periode:'mingguan', ptkp:'TK/0', arah:'keluar', urut:Date.now()};
  if (jenis === 'terima' && !lama) t.uraian = trx.some(x => x.jenis === 'terima') ? 'Penerimaan dana tahap 2 (30%)' : 'Penerimaan dana tahap 1 (70%)';
  let sisa = 0;
  if (jenis === 'setor') { if (!lama) { const u = B.pajakTerutang(trx, atur).find(x => x.ref === ref && x.pajak === pjk); if (!u) { location.hash = '#/pajak'; return; } Object.assign(t, {ref, pajak:pjk, nilai:u.sisa, kas:u.kas === 'tunai' ? 'tunai' : 'bank', tgl:hariIni()}); sisa = u.sisa; } else { const u = B.pajakTerutang(trx.filter(x => x.id !== id), atur).find(x => x.ref === t.ref && x.pajak === t.pajak); sisa = u ? u.sisa : 0; } }
  const fotos = lama ? await fotoDari(id) : [], hapusFoto = []; let nomorManual = !!lama, sibuk = 0;
  kepala(lama ? 'Ubah transaksi' : B.JENIS[jenis].nama, lama ? B.JENIS[jenis].nama : '', lama ? 'transaksi' : jenis === 'setor' ? 'pajak' : 'catat'); menu('catat');
  const contohU = {barang:'Pembelian semen dari TB Maju Jaya',konsumsi:'Pembelian konsumsi dalam box rapat P2SP dari RM Sederhana',upah:'Upah tukang a.n. Badu Rp150.000/hari',honor:'Honorarium Ketua P2SP a.n. Andi bulan Desember 2026',jasa:'Pembayaran jasa pengawas kepada Ir. Rina',sewa:'Sewa molen 10 hari dari CV Sumber Alat',lain:'Bunga bank bulan Desember 2026'}[jenis];
  const adaPajak = ['barang','sewa','jasa','honor','upah'].includes(jenis), belanja = adaPajak || jenis === 'konsumsi';
  isi.innerHTML = spandukContoh() + `<form id="f" novalidate>
   <div class="kartu"><h2>Foto bukti</h2><div class="dua"><button type="button" id="kamera">Buka kamera</button><button type="button" id="galeri">Pilih foto</button></div>
    <input type="file" id="fk" accept="image/*" capture="environment" hidden><input type="file" id="fg" accept="image/*" multiple hidden><p class="redup" id="stFoto" style="margin:8px 0 0">Foto boleh ditambahkan nanti.</p><div class="foto" id="foto"></div></div>
   <div class="kartu">
    <div class="dua"><div><label for="tgl" style="margin-top:0">Tanggal</label><input type="date" id="tgl" name="tgl" value="${esc(t.tgl)}" required></div><div><label for="noBukti" style="margin-top:0">No. bukti</label><input id="noBukti" name="noBukti" value="${esc(t.noBukti)}" autocapitalize="characters" autocomplete="off"></div></div><p class="galat" id="gTgl" aria-live="polite"></p>
    ${jenis === 'barang' ? radio('tempat', 'Tempat beli', [['non','Toko biasa'],['siplah','SIPLAH']], t.tempat) : ''}
    ${contohU || jenis === 'terima' ? `<label for="uraian">Uraian <span class="redup">apa, dari siapa</span></label><textarea id="uraian" name="uraian" rows="2" placeholder="${esc(contohU ? 'Contoh: ' + contohU : '')}">${esc(t.uraian)}</textarea><p class="galat" id="gUraian" aria-live="polite"></p>` : ''}
    ${jenis === 'setor' ? `<p style="margin:14px 0 0"><b>${esc(B.uraianSetor(t, peta(), atur))}</b></p>` : ''}
    ${jenis === 'lain' ? radio('arah', 'Uang', [['masuk','Masuk'],['keluar','Keluar']], t.arah) : ''}
    ${jenis === 'barang' || jenis === 'sewa' ? `<div id="blokPkp">${radio('penyedia', 'Penyedia', [['pkp','PKP (ada faktur pajak)'],['non','Bukan PKP']], t.penyedia)}<p class="galat" id="gPenyedia" aria-live="polite"></p></div>` : ''}
    ${jenis === 'jasa' ? radio('ska', 'Sertifikat (SKA)', [['ada','Punya, 3,5%'],['tidak','Tidak punya, 6%']], t.ska) + '<p class="galat" id="gSka" aria-live="polite"></p>' : ''}
    ${jenis === 'honor' ? radio('penerima', 'Penerima', [['non','Bukan PNS'],['pns','PNS']], t.penerima) + `<div id="blokGol">${radio('golongan', 'Golongan', ['I','II','III','IV'].map(x => [x, x]), t.golongan)}</div>` : ''}
    ${jenis === 'upah' ? radio('periode', 'Dibayar', [['harian','Harian'],['mingguan','Mingguan'],['bulanan','Bulanan']], t.periode) + `<div class="dua"><div><label for="upahHari">Upah per hari</label>${inRp('upahHari', t.upahHari)}</div><div id="blokHari"><label for="jumlahHari">Hari kerja</label><input type="number" id="jumlahHari" name="jumlahHari" min="1" max="31" inputmode="numeric" value="${esc(t.jumlahHari || '')}"></div></div><div id="blokPtkp"><label for="ptkp">Status PTKP</label><select id="ptkp" name="ptkp">${Object.keys(B.PTKP).sort().reverse().map(k => `<option ${k === t.ptkp ? 'selected' : ''} value="${k}">${k} (${k[0] === 'T' ? 'tidak kawin' : 'kawin'}, ${k.slice(-1)} tanggungan)</option>`).join('')}</select></div><p class="galat" id="gNilai" aria-live="polite"></p><p class="redup">Satu orang satu catatan.</p>`
      : `<label for="nilai">${{barang:'Total di nota',sewa:'Total di nota',konsumsi:'Total di nota',jasa:'Nilai yang dibayar (sebelum dipotong pajak)',honor:'Honor sebelum dipotong pajak',setor:'Nilai yang disetor'}[jenis] || 'Nilai'}</label>${inRp('nilai', t.nilai)}<p class="galat" id="gNilai" aria-live="polite"></p>`}
    ${belanja || jenis === 'setor' || jenis === 'lain' ? radio('kas', 'Cara bayar', [['tunai','Tunai'],['bank','Transfer bank']], t.kas) : ''}
    ${belanja || jenis === 'setor' ? `<div id="blokAdm"><label for="adm">Biaya admin <span class="redup">kosongkan jika tidak ada</span></label>${inRp('adm', t.adm)}</div>` : ''}
    ${jenis === 'setor' ? `<label for="ntpn">${t.pajak === 'Pajak Daerah' ? 'NTPD' : 'NTPN'} <span class="redup">16 huruf dan angka di bukti setor</span></label><input id="ntpn" name="ntpn" value="${esc(t.ntpn)}" autocapitalize="characters" autocomplete="off" maxlength="40"><p class="galat" id="gNtpn" aria-live="polite"></p>` : ''}
    ${jenis === 'barang' || jenis === 'sewa' ? `<label class="centang" id="blokSudah"><input type="checkbox" name="ppnSudah" ${t.ppnSudah ? 'checked' : ''}><span>PPN sudah dipungut penyedia (faktur pajak kode 01)</span></label>` : ''}
   </div>
   ${belanja ? '<div class="kartu"><h2>Pajak</h2><div id="hasil" aria-live="polite"></div><div id="noPajak"></div></div>' : ''}
   <p class="galat" id="gUmum" aria-live="polite"></p>
   <button class="utama lebar" id="simpan">Simpan</button>${lama ? '<button type="button" class="lebar bahaya" id="hapus">Hapus transaksi</button>' : '<button type="button" class="lebar" id="simpanLagi">Simpan dan catat lagi</button>'}</form>`;
  const f = $('#f'), v = n => { const e = f.elements[n]; return e ? e.value : undefined; };
  pasangRp(f); pasangContoh();
  const ambil = () => { ['tgl','uraian','tempat','penyedia','ska','penerima','golongan','periode','ptkp','kas','arah','noBukti','ntpn'].forEach(k => { const x = v(k); if (x !== undefined) t[k] = x.trim(); }); ['nilai','adm','upahHari'].forEach(k => { if (f.elements[k]) t[k] = bacaRp(v(k)); }); if (f.elements.jumlahHari) t.jumlahHari = +v('jumlahHari') || 0; if (f.elements.ppnSudah) t.ppnSudah = f.elements.ppnSudah.checked;
    if (jenis === 'terima') t.kas = 'bank'; if (t.periode === 'harian') t.jumlahHari = 1; };
  let sidik = '';
  function segar() {
    ambil(); const siplah = t.jenis === 'barang' && t.tempat === 'siplah';
    const tamp = (s, y) => { const e = $(s); if (e) e.hidden = !y; if (e && e.classList.contains('centang')) e.style.display = y ? '' : 'none'; };
    tamp('#blokPkp', !siplah); tamp('#blokGol', t.penerima === 'pns'); tamp('#blokHari', t.periode !== 'harian'); tamp('#blokPtkp', t.periode === 'bulanan'); tamp('#blokAdm', t.kas === 'bank' || jenis === 'setor');
    const h = belanja ? B.hitung(t, atur) : null, polos = belanja ? B.hitung(Object.assign({}, t, {ubah:null, ppnSudah:false}), atur) : null;
    tamp('#blokSudah', !!(polos && t.penyedia === 'pkp' && polos.pajak.some(p => p.jenis === 'PPN')));
    if (!nomorManual && t.tgl) { t.noBukti = f.elements.noBukti.value = B.nomorBerikut(trx, B.kodeBawaan(t, atur), t.tgl.slice(0,7), t.id); }
    if (h) { const kosong = !h.belanja || ((jenis === 'barang' && !siplah || jenis === 'sewa') && !t.penyedia) || (jenis === 'jasa' && !t.ska);
      $('#hasil').innerHTML = kosong ? '<p class="redup" style="margin:0">Lengkapi isian di atas, pajaknya dihitung otomatis.</p>' : h.pajak.map(p => `<div class="baris"><span>${B.NAMA_PAJAK[p.jenis]} ${p.manual ? '(diubah)' : B.persen(p.tarif)}</span><b>${B.angka(p.nilai)}</b></div>`).join('') + `<div class="baris"><span>Dicatat sebagai belanja</span><b>${B.angka(h.belanja)}</b></div><div class="baris"><span><b>Dibayar ke penerima</b></span><b>${B.angka(h.bayar)}</b></div>` + (h.info ? `<p class="redup">${esc(h.info)}</p>` : '') + (h.peringatan ? `<div class="kotak awas">${esc(h.peringatan)}</div>` : '');
      const pj = kosong ? [] : h.pajak, sd = pj.map(p => p.jenis).join(); if (sd !== sidik) { sidik = sd;
        $('#noPajak').innerHTML = pj.length ? `<details ${lama ? 'open' : ''}><summary>Nomor bukti pajak dan ubah nilai</summary>${pj.map((p, i) => `<label for="np${i}">${p.jenis === 'PPN' ? 'Nomor faktur pajak' : 'Nomor bukti ' + B.NAMA_PAJAK[p.jenis]}</label><input id="np${i}" data-np="${p.jenis}" value="${esc((t.noPajak || {})[p.jenis])}" autocomplete="off"><label for="up${i}">Nilai ${B.NAMA_PAJAK[p.jenis]} <span class="redup">isi hanya jika berbeda dari hitungan</span></label><input id="up${i}" data-up="${p.jenis}" inputmode="numeric" placeholder="Otomatis" value="${(t.ubah || {})[p.jenis] != null ? B.angka(t.ubah[p.jenis]) || '0' : ''}">`).join('')}</details>` : '';
        $$('[data-np]').forEach(e => e.oninput = () => { (t.noPajak = t.noPajak || {})[e.dataset.np] = e.value.trim(); });
        $$('[data-up]').forEach(e => e.oninput = () => { const n = e.value.replace(/\D/g, ''); t.ubah = t.ubah || {}; if (n === '') { delete t.ubah[e.dataset.up]; e.value = ''; } else { t.ubah[e.dataset.up] = +n; rapikanRp(e, true); } segar(); }); } }
  }
  f.elements.noBukti.addEventListener('input', () => { nomorManual = f.elements.noBukti.value.trim() !== ''; });
  f.addEventListener('input', e => { kotor = true; $$('.galat', f).forEach(g => g.textContent = ''); if (!e.target.dataset.np && !e.target.dataset.up && e.target.id !== 'noBukti') segar(); });
  f.addEventListener('change', e => { if (e.target.type !== 'file' && !e.target.dataset.np && !e.target.dataset.up && !e.target.dataset.lb) segar(); });
  f.addEventListener('focusout', e => { if (e.target.id === 'noBukti' && !e.target.value.trim()) segar(); });
  /* foto */
  const gambarFoto = () => { urlFoto.forEach(URL.revokeObjectURL); urlFoto = fotos.map(x => URL.createObjectURL(x.blob)); $('#foto').innerHTML = fotos.map((x, i) => { const pil = daftarLabel(), ada = x.tulis || pil.includes(x.label) ? pil : pil.concat(x.label); return `<figure><img src="${urlFoto[i]}" alt="Foto bukti ${i+1}"><select data-lb="${i}" aria-label="Jenis foto ${i+1}">${ada.map(l => `<option value="${esc(l)}" ${!x.tulis && l === x.label ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="__" ${x.tulis ? 'selected' : ''}>Tulis sendiri…</option></select>${x.tulis ? `<input data-tl="${i}" maxlength="40" autocomplete="off" placeholder="Tulis jenisnya" aria-label="Tulis jenis foto ${i+1}" value="${esc(x.label)}">` : ''}<label class="centang"><input type="checkbox" data-ph="${i}" ${fotoPenuh(x) ? 'checked' : ''}><span>Satu halaman penuh</span></label><button type="button" data-hf="${i}">Hapus foto</button></figure>`; }).join('');
    $('#stFoto').textContent = fotos.length ? fotos.length + ' foto' : 'Foto boleh ditambahkan nanti.';
    $$('[data-lb]').forEach(s => s.onchange = () => { const i = +s.dataset.lb, x = fotos[i]; kotor = true; delete x.penuh; x.tulis = s.value === '__'; x.label = x.tulis ? '' : s.value; gambarFoto(); const e = $(x.tulis ? `[data-tl="${i}"]` : `[data-lb="${i}"]`); if (e) e.focus(); });
    $$('[data-tl]').forEach(e => e.oninput = () => { fotos[+e.dataset.tl].label = e.value; }); $$('[data-ph]').forEach(e => e.onchange = () => { fotos[+e.dataset.ph].penuh = e.checked; kotor = true; }); $$('[data-hf]').forEach(b => b.onclick = async () => { if (await yakin('Hapus foto ini?', 'Foto dihapus setelah transaksi disimpan.', 'Hapus foto', true)) { const [x] = fotos.splice(+b.dataset.hf, 1); hapusFoto.push(x.id); kotor = true; gambarFoto(); } }); };
  const terimaFoto = async e => { const fs = [...e.target.files]; e.target.value = ''; for (const x of fs) { sibuk++; $('#stFoto').textContent = 'Mengecilkan foto…'; try { const k = await kecilkan(x); fotos.push(Object.assign({id:uid(), trx:t.id, urut:Date.now() + fotos.length, label:jenis === 'setor' ? 'Bukti pajak' : fotos.length ? 'Lainnya' : LABEL[0]}, k)); kotor = true; } catch (er) { pesan('Foto tidak bisa dibaca. Gunakan JPG atau PNG.'); } sibuk--; } if ($('#foto')) gambarFoto(); };
  $('#kamera').onclick = () => $('#fk').click(); $('#galeri').onclick = () => $('#fg').click(); $('#fk').onchange = $('#fg').onchange = terimaFoto;
  if (fotos.length) gambarFoto(); segar();
  /* simpan */
  let menyimpan = false;
  async function simpan(lagi) {
    if (menyimpan) return; if (sibuk) return pesan('Tunggu, foto masih diproses.'); segar(); $$('.galat', f).forEach(g => g.textContent = '');
    const g = (id, s, fok) => { $(id).textContent = s; if (!salah) { salah = true; const e = f.elements[fok]; if (e) (e.length && !e.tagName ? e[0] : e).focus(); } }; let salah = false;
    if (!/^\d{4}-\d\d-\d\d$/.test(t.tgl)) g('#gTgl', 'Isi tanggal transaksi.', 'tgl'); else if (t.tgl > hariIni() && !atur.contoh) g('#gTgl', 'Tanggal belum terjadi. Periksa lagi.', 'tgl'); else if (atur.awal && atur.awal.bulan && t.tgl < atur.awal.bulan + '-01') g('#gTgl', 'Tanggal sebelum bulan mulai (' + B.namaBulan(atur.awal.bulan) + ').', 'tgl');
    const kembar = t.noBukti && trx.find(x => x.id !== t.id && x.noBukti === t.noBukti); if (!salah && kembar) g('#gTgl', 'Nomor bukti ' + t.noBukti + ' sudah dipakai.', 'noBukti');
    if ($('#gUraian') && !t.uraian) g('#gUraian', 'Isi uraian transaksi.', 'uraian');
    const siplah = jenis === 'barang' && t.tempat === 'siplah'; if ($('#gPenyedia') && !siplah && !t.penyedia) g('#gPenyedia', 'Pilih PKP atau bukan PKP.', 'penyedia');
    if (jenis === 'jasa' && !t.ska) g('#gSka', 'Pilih punya SKA atau tidak.', 'ska');
    const nilai = belanja ? B.hitung(t, atur).belanja : t.nilai; if (!(nilai > 0)) g('#gNilai', jenis === 'upah' ? 'Isi upah per hari dan jumlah hari kerja.' : 'Isi nilainya.', jenis === 'upah' ? 'upahHari' : 'nilai');
    if (jenis === 'upah' && t.jumlahHari > 31) g('#gNilai', 'Hari kerja paling banyak 31.', 'jumlahHari');
    if (belanja && B.hitung(t, atur).bayar < 0) g('#gUmum', 'Pajak lebih besar dari nilai belanja. Periksa nilai pajak.', 'nilai');
    if (jenis === 'setor') { const r = trx.find(x => x.id === t.ref); if (t.nilai > sisa) g('#gNilai', 'Lebih besar dari pajak yang belum disetor (' + B.rp(sisa) + ').', 'nilai'); if (r && t.tgl < r.tgl) g('#gTgl', 'Tanggal setor sebelum tanggal transaksinya (' + B.tglPendek(r.tgl) + ').', 'tgl'); if (t.ntpn && !/^[A-Za-z0-9]{16}$/.test(t.ntpn)) g('#gNtpn', 'Harus 16 huruf dan angka. Salin persis dari bukti setor, atau kosongkan dulu.', 'ntpn'); }
    if (lama && jenis !== 'setor') { const st = trx.filter(x => x.jenis === 'setor' && x.ref === t.id), pj = Object.fromEntries((belanja ? B.hitung(t, atur).pajak : []).map(p => [p.jenis, p.nilai])), jml = {}; st.forEach(x => jml[x.pajak] = (jml[x.pajak] || 0) + x.nilai); const k = Object.keys(jml).find(p => jml[p] > (pj[p] || 0)); if (k) g('#gUmum', B.NAMA_PAJAK[k] + ' transaksi ini sudah dicatat disetor ' + B.rp(jml[k]) + '. Ubah atau hapus catatan setornya dulu.', 'nilai'); if (st.some(x => x.tgl < t.tgl)) g('#gTgl', 'Pajaknya sudah disetor sebelum tanggal ini.', 'tgl'); }
    if (salah) return;
    if (t.kas !== 'bank' && jenis !== 'setor') t.adm = 0; if (t.ntpn) t.ntpn = t.ntpn.toUpperCase(); if (t.ubah) { const ada = B.hitung(t, atur).pajak.map(p => p.jenis); Object.keys(t.ubah).forEach(k => { if (!ada.includes(k)) delete t.ubah[k]; }); }
    menyimpan = true; fotos.forEach(x => { if (x.tulis) x.label = rapikanLabel(x.label); delete x.tulis; }); const labelBaru = [...new Set(fotos.map(x => x.label))].filter(l => !daftarLabel().includes(l));
    try { await kerja(['trx','foto'], 'readwrite', x => { x.objectStore('trx').put(t); fotos.forEach(y => x.objectStore('foto').put(y)); hapusFoto.forEach(y => x.objectStore('foto').delete(y)); }); } catch (e) { menyimpan = false; return pesan(e && e.name === 'QuotaExceededError' ? 'Memori perangkat penuh. Kosongkan ruang lalu simpan lagi.' : 'Gagal menyimpan. Coba lagi.'); }
    if (labelBaru.length) { atur.labelFoto = (atur.labelFoto || []).concat(labelBaru).slice(-30); await simpanMeta('atur', atur).catch(() => {}); }
    kotor = false; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); bulan = t.tgl.slice(0,7); await muat(); bulan = t.tgl.slice(0,7); pesan('Tersimpan: ' + (t.noBukti || ''));
    if (lagi) { if (jenis === 'setor') location.hash = '#/pajak'; else { tampil(); scrollTo(0, 0); } } else location.hash = '#/transaksi';
  }
  f.onsubmit = e => { e.preventDefault(); simpan(false); }; const sl = $('#simpanLagi'); if (sl) sl.onclick = () => simpan(true);
  const hp = $('#hapus'); if (hp) hp.onclick = async () => { if (trx.some(x => x.jenis === 'setor' && x.ref === t.id)) return $('#gUmum').textContent = 'Pajak transaksi ini sudah dicatat disetor. Hapus catatan setornya dulu.';
    if (await yakin('Hapus transaksi ' + (t.noBukti || '') + '?', 'Catatan dan fotonya dihapus dan tidak bisa dikembalikan.', 'Hapus', true)) { const fs = await fotoDari(t.id); await kerja(['trx','foto'], 'readwrite', x => { x.objectStore('trx').delete(t.id); fs.forEach(y => x.objectStore('foto').delete(y.id)); }); kotor = false; await muat(); location.hash = '#/transaksi'; pesan('Transaksi dihapus.'); } };
}
async function kecilkan(file) {
  const u = URL.createObjectURL(file);
  try { const im = new Image(); im.src = u; await im.decode(); const maks = 1600, r = Math.min(1, maks / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * r)), h = Math.max(1, Math.round(im.naturalHeight * r)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
    const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('gagal')), 'image/jpeg', .75)); return {blob, w, h}; } finally { URL.revokeObjectURL(u); }
}

/* ---------- Buku ---------- */
function buku(k) {
  const N = {bku:'Buku Kas Umum', bb:'Buku Bank', bpkt:'Buku Pembantu Kas Tunai', bpp:'Buku Pembantu Pajak'}; if (!N[k]) k = 'bku';
  kepala(N[k], B.namaBulan(bulan)); menu('buku'); const s = B.susun(trx, atur, bulan), q = s[k], a = n => n ? B.angka(n) : '-', x = t => `<tr><td>${B.tglPendek(t.tgl)}</td><td>${esc(t.uraian)}</td><td>${esc(t.bukti)}</td>`;
  isi.innerHTML = `<nav class="tab" style="position:static;border:0;background:none" aria-label="Pilih buku">${Object.keys(N).map(i => `<a style="font-size:15px;min-height:0;max-width:none" href="#/buku/${i}" ${i === k ? 'aria-current="page"' : ''}>${i.toUpperCase()}</a>`).join('')}</nav>${pilihBulan()}
  <div class="gulir" style="margin-top:12px" tabindex="0" aria-label="Tabel ${N[k]}, geser ke samping"><table><thead><tr><th>Tanggal</th><th>Uraian</th><th>No. bukti</th>${k === 'bpp' ? '<th>Nomor pajak</th>' : ''}<th class="k">Penerimaan</th><th class="k">Pengeluaran</th><th class="k">Saldo</th></tr></thead><tbody>${q.rows.map(t => x(t) + (k === 'bpp' ? `<td>${esc(t.jenisBukti)}<br>${esc(t.noPajak) || '<span class="minus">belum diisi</span>'}</td>` : '') + `<td class="k">${a(t.masuk)}</td><td class="k">${a(t.keluar)}</td><td class="k ${t.saldo < 0 ? 'minus' : ''}">${a(t.saldo)}</td></tr>`).join('') || '<tr><td colspan="7">Belum ada catatan di bulan ini.</td></tr>'}</tbody><tfoot><tr><td colspan="${k === 'bpp' ? 4 : 3}">Total</td><td class="k">${a(q.masuk)}</td><td class="k">${a(q.keluar)}</td><td class="k">${a(q.saldo)}</td></tr></tfoot></table></div>
  ${k === 'bku' ? `<div class="kartu" style="margin-top:12px"><div class="baris"><span>Saldo bank</span><b>${B.rp(s.bb.saldo)}</b></div><div class="baris"><span>Saldo kas tunai</span><b>${B.rp(s.bpkt.saldo)}</b></div><div class="baris"><span>Perbedaan</span><b>${B.rp(s.beda)}</b></div><div class="baris"><span>Pajak belum disetor</span><b>${B.rp(s.bpp.saldo)}</b></div></div>` : ''}`; pasangBulan();
}

/* ---------- Laporan ---------- */
const berkas = s => (atur.nama || 'Sekolah').replace(/[^A-Za-z0-9 -]/g, '').trim().replace(/\s+/g, '-') + '_' + s;
function hasilBerkas(blob, nama, judul) {
  const u = URL.createObjectURL(blob), fl = new File([blob], nama, {type:blob.type}), bagi = navigator.canShare && navigator.canShare({files:[fl]}), mb = (blob.size / 1048576).toFixed(1).replace('.', ',');
  return dialog(`<h2>${esc(judul)} siap</h2><p class="redup" style="overflow-wrap:anywhere">${esc(nama)} (${mb} MB)</p><a class="tombol utama lebar" href="${u}" download="${esc(nama)}">Unduh</a>${bagi ? '<button class="lebar" id="bagi">Bagikan (WhatsApp, Drive)</button>' : ''}<button class="lebar" data-nilai="">Tutup</button>`, d => { const b = $('#bagi', d); if (b) b.onclick = () => navigator.share({files:[fl]}).catch(() => {}); }).then(() => setTimeout(() => URL.revokeObjectURL(u), 60000));
}
/* Pratinjau PDF: dilihat dulu, baru diunduh atau dibagikan. */
function lihatPdf(blob, nama, judul) {
  const u = URL.createObjectURL(blob), fl = new File([blob], nama, {type:'application/pdf'}), bagi = navigator.canShare && navigator.canShare({files:[fl]}), d = $('#dialog'); let lihat = null, usai = false;
  d.classList.add('penuh');
  return dialog(`<div class="atas"><div>${esc(judul)}<small id="hal" aria-live="off">Membuka…</small></div><button id="kecil" aria-label="Perkecil">&minus;</button><button id="besar" aria-label="Perbesar">+</button><button data-nilai="">Tutup</button></div><div class="gulung" id="gulung" tabindex="0" aria-label="Isi PDF"></div><div class="bawah"><a class="tombol utama" href="${u}" download="${esc(nama)}">Unduh</a>${bagi ? '<button id="bagi">Bagikan</button>' : ''}</div>`, () => {
    const b = $('#bagi', d); if (b) b.onclick = () => navigator.share({files:[fl]}).catch(() => {});
    LihatPDF.buka(blob, $('#gulung', d), (n, t) => { const h = $('#hal', d); if (h) h.textContent = 'Halaman ' + n + ' dari ' + t; }).then(x => { if (usai) return x.tutup(); lihat = x; $('#kecil', d).onclick = () => x.zum(-1); $('#besar', d).onclick = () => x.zum(1); })
      .catch(e => { console.error(e); if (usai) return; $('#hal', d).textContent = ''; $('#gulung', d).innerHTML = '<div class="kotak awas">Pratinjau tidak bisa dibuka di HP ini, tetapi PDF-nya sudah jadi. Tekan Unduh untuk melihatnya.</div>'; });
  }).then(() => { usai = true; if (lihat) lihat.tutup(); d.classList.remove('penuh'); d.innerHTML = ''; setTimeout(() => URL.revokeObjectURL(u), 60000); });
}
function laporan() {
  kepala('Tutup buku dan PDF', B.namaBulan(bulan)); menu('laporan'); const s = B.susun(trx, atur, bulan), c = tutup[bulan] || {}, m = B.periksa(trx, atur, bulan, jmlFoto, hariIni()), n = trx.filter(t => t.tgl.slice(0,7) === bulan).length;
  const cek = (v, a) => v == null ? '<span class="redup">Belum dicek</span>' : v === a ? '<span class="masuk">Cocok</span>' : `<span class="minus">Selisih ${B.rp(Math.abs(v - a))}</span>`;
  isi.innerHTML = spandukContoh() + pilihBulan() + `<div class="kartu" style="margin-top:12px"><h2>Cocokkan saldo</h2>
   <label for="rk">Saldo akhir di rekening koran</label>${inRp('rk', c.rk)}<p style="margin:6px 0 0">Buku Bank ${B.rp(s.bb.saldo)}. <b id="hrk" aria-live="polite">${cek(c.rk, s.bb.saldo)}</b></p>
   <label for="kf">Uang tunai yang ada (dihitung)</label>${inRp('kf', c.kf)}<p style="margin:6px 0 0">BPKT ${B.rp(s.bpkt.saldo)}. <b id="hkf" aria-live="polite">${cek(c.kf, s.bpkt.saldo)}</b></p></div>
   ${m.length ? `<div class="kartu"><h2>Perlu dilengkapi (${m.length})</h2><ul class="daftar">${m.map(x => { const i = `<span class="${x.berat ? 'minus' : ''}">${esc(x.teks)}</span>`; return `<li><a href="#/${x.pajak ? 'pajak' : x.id ? 'ubah/' + encodeURIComponent(x.id) : 'laporan'}">${i}</a></li>`; }).join('')}</ul></div>` : n ? '<div class="kotak ok">Nomor bukti, foto, dan bukti pajak bulan ini sudah lengkap.</div>' : ''}
   <div class="kartu"><h2>Buat PDF ${B.namaBulan(bulan)}</h2><button class="lebar utama" data-p="keuangan">PDF Keuangan (BKU, BB, BPKT)</button><button class="lebar utama" data-p="bpp">PDF BPP</button><button class="lebar utama" data-p="bukti">PDF Bukti (foto nota)</button><p class="redup">Cetak PDF Keuangan dan BPP, minta tanda tangan dan stempel, lalu pindai sebelum diunggah ke RevitSD.</p></div>`;
  pasangBulan(); pasangRp(isi); pasangContoh();
  [['rk', s.bb.saldo],['kf', s.bpkt.saldo]].forEach(([k, a]) => $('#' + k).addEventListener('input', e => { const x = e.target.value.trim(); tutup[bulan] = Object.assign({}, tutup[bulan], {[k]: x === '' ? null : bacaRp(x)}); $('#h' + k).innerHTML = cek(tutup[bulan][k], a); simpanMeta('tutup', tutup).catch(() => pesan('Gagal menyimpan.')); }));
  $$('[data-p]').forEach(b => b.onclick = async () => { const p = b.dataset.p, asli = b.textContent; b.disabled = true; b.textContent = 'Membuat PDF…';
    const d0 = db, nm = berkas({keuangan:'Keuangan', bpp:'BPP', bukti:'Bukti'}[p] + '_' + bulan) + '.pdf';
    try { await new Promise(r => setTimeout(r, 30)); if (db !== d0) return;
      const bl = p === 'bukti' ? await BukuPDF.bukti(trx, atur, bulan, async (id, cuma) => { const a = []; for (const x of await fotoDari(id, d0)) a.push(cuma ? {penuh:fotoPenuh(x)} : {data:new Uint8Array(await x.blob.arrayBuffer()), w:x.w, h:x.h, label:x.label, penuh:fotoPenuh(x)}); return a; }, (i, t) => { b.textContent = 'Menyusun bukti ' + i + ' dari ' + t + '…'; }) : BukuPDF[p](trx, atur, bulan);
      if (db !== d0) return;
      await lihatPdf(bl, nm, {keuangan:'PDF Keuangan', bpp:'PDF BPP', bukti:'PDF Bukti'}[p]);
    } catch (e) { console.error(e); pesan('PDF gagal dibuat. Tutup aplikasi lain lalu coba lagi.'); } b.disabled = false; b.textContent = asli; });
}

/* ---------- Data sekolah ---------- */
function aturan() {
  kepala('Data sekolah', '', ''); menu(''); const a = atur, w = a.awal || {}, kunciNama = pemilik() && !aktif ? 'readonly' : '', kunciNpsn = pemilik() ? 'readonly' : '', i = (k, l, x) => `<label for="${k}">${l}</label><input id="${k}" name="${k}" value="${esc(a[k])}" autocomplete="off" ${x || ''}>`;
  isi.innerHTML = spandukContoh() + `<form id="f" novalidate><div class="kartu">${i('nama','Nama sekolah','placeholder="UPT SD Negeri ..." ' + kunciNama)}<p class="galat" id="gNama" aria-live="polite"></p>${i('npsn','NPSN','inputmode="numeric" ' + kunciNpsn)}${kunciNpsn ? '<p class="redup">' + (aktif ? 'NPSN tidak bisa diubah. Kalau salah, tambahkan sekolah baru lalu pindahkan transaksinya.' : 'Nama dan NPSN mengikuti kode akses.') + '</p>' : ''}${i('kota','Tempat tanda tangan','placeholder="Pinrang"')}${radio('status','Status sekolah',[['negeri','Negeri'],['swasta','Swasta']],a.status || 'negeri')}</div>
  <div class="kartu"><h2>Penanda tangan</h2>${i('ks','Kepala sekolah')}${i('nipKs','NIP kepala sekolah','inputmode="numeric"')}${i('ketua','Ketua P2SP')}${i('bendahara','Bendahara')}${i('nipBendahara','NIP bendahara','inputmode="numeric"')}</div>
  <div class="kartu"><details ${w.bulan ? 'open' : ''}><summary>Mulai di tengah jalan (opsional)</summary><p class="redup">Isi hanya jika buku bulan sebelumnya sudah selesai dan tidak dicatat ulang di sini.</p><label for="wb">Mulai mencatat dari bulan</label><input type="month" id="wb" value="${esc(w.bulan)}" placeholder="2026-12"><p class="galat" id="gAwal" aria-live="polite"></p><label for="wk">Saldo bank bulan sebelumnya</label>${inRp('wk', w.bank)}<label for="wt">Saldo kas tunai bulan sebelumnya</label>${inRp('wt', w.tunai)}<p class="label">Pajak yang belum disetor</p>${B.PAJAK.map((p, n) => `<label for="w${n}">${B.NAMA_PAJAK[p]}</label>${inRp('w' + n, (w.pajak || {})[p])}`).join('')}</details></div>
  <button class="utama lebar">Simpan</button></form>${aktif ? '<button class="lebar bahaya" id="hapusSekolah">Hapus sekolah ini</button>' : '<button class="lebar" id="gantiKode">Ganti kode akses</button>'}`; pasangRp(isi); pasangContoh(); if (aktif) $('#hapusSekolah').onclick = hapusSekolah; else $('#gantiKode').onclick = gantiKode; const f = $('#f'); f.oninput = () => { kotor = true; };
  f.onsubmit = async e => { e.preventDefault(); const n = Object.assign({}, atur); ['nama','npsn','kota','ks','nipKs','ketua','bendahara','nipBendahara'].forEach(k => n[k] = f.elements[k].value.trim()); n.status = f.elements.status.value; if (!n.nama) { $('#gNama').textContent = 'Isi nama sekolah.'; return f.elements.nama.focus(); }
    const wb = $('#wb').value.trim(), nl = {bulan:wb, bank:bacaRp($('#wk').value), tunai:bacaRp($('#wt').value), pajak:{}}; B.PAJAK.forEach((p, x) => { const v = bacaRp($('#w' + x).value); if (v) nl.pajak[p] = v; }); const ada = nl.bank || nl.tunai || Object.keys(nl.pajak).length; const tolak = s => { $('#gAwal').textContent = s; $('#wb').focus(); };
    if (ada && !wb) return tolak('Isi bulan mulai.'); if (wb && !/^\d{4}-(0[1-9]|1[0-2])$/.test(wb)) return tolak('Tulis seperti 2026-12.'); if (wb && trx.some(t => t.tgl.slice(0,7) < wb)) return tolak('Sudah ada transaksi sebelum bulan ini.');
    if (wb) n.awal = nl; else delete n.awal; if (aktif) { aktif.nama = n.nama; await simpanDaftar(); } await simpanMeta('atur', n); kotor = false; await muat(); pesan('Data sekolah tersimpan.'); location.hash = '#/'; };
}

/* ---------- Cadangan ---------- */
const keB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/* Satu sekolah = satu baris JSON. Cadangan semua sekolah berisi beberapa baris. */
async function blobCadangan(x, foto, d) { const bag = [JSON.stringify({aplikasi:'buku-revitalisasi', versi:1, dibuat:new Date().toISOString(), denganFoto:foto, atur:x.atur, tutup:x.tutup, trx:x.trx}).slice(0, -1) + ',"foto":[']; let n = 0;
  if (foto) for (const t of x.trx) for (const f of await fotoDari(t.id, d)) bag.push(new Blob([(n++ ? ',' : '') + JSON.stringify({id:f.id, trx:f.trx, urut:f.urut, label:f.label, penuh:f.penuh, w:f.w, h:f.h, data:await keB64(f.blob)})]));
  bag.push(']}'); return new Blob(bag, {type:'text/plain'}); }
async function denganTombol(b, teks, fn) { const asli = b.textContent; b.disabled = true; b.textContent = teks; try { await fn(); } catch (e) { console.error(e); pesan('Gagal. Coba lagi.'); } b.disabled = false; b.textContent = asli; }
const buat = (b, foto) => denganTombol(b, 'Menyusun cadangan…', async () => { const d0 = db, x = {trx, atur, tutup}, adaFoto = Object.keys(jmlFoto).length, nm = berkas('Cadangan_' + hariIni() + (foto ? '' : '_tanpa-foto')) + '.txt', bl = await blobCadangan(x, foto, d0); if (db !== d0) return;
  await hasilBerkas(bl, nm, 'Cadangan'); if (foto || !adaFoto) { x.atur.cadangan = hariIni(); await simpanMeta('atur', x.atur, d0); } });
function tulisCadangan(d, x) { const ids = new Set(x.trx.map(t => t.id)); return kerja(['trx','foto','meta'], 'readwrite', t => {
  if (x.denganFoto) bersihkan(t); else { t.objectStore('trx').clear(); ['atur','tutup'].forEach(k => t.objectStore('meta').delete(k)); t.objectStore('foto').index('trx').openKeyCursor().onsuccess = e => { const c = e.target.result; if (!c) return; if (!ids.has(c.key)) t.objectStore('foto').delete(c.primaryKey); c.continue(); }; }
  x.trx.forEach(y => t.objectStore('trx').put(y)); x.foto.forEach(y => t.objectStore('foto').put(y)); t.objectStore('meta').put(x.atur, 'atur'); t.objectStore('meta').put(x.tutup, 'tutup'); }, d); }
function cadangan() {
  kepala('Cadangan data', '', ''); menu('');
  isi.innerHTML = `<div class="kartu"><h2>Buat cadangan</h2><p>Simpan satu file berisi semua catatan dan foto. Kirim ke email, Drive, atau fasilitator, supaya data aman jika HP hilang atau rusak.</p><button class="utama lebar" id="buat">Cadangkan dengan foto</button><button class="lebar" id="buatT">Cadangkan tanpa foto</button><p class="redup">File berisi data keuangan sekolah. Kirim hanya ke orang yang berhak.</p></div><div class="kartu"><h2>Pulihkan</h2><p>Buka file cadangan di perangkat ini. ${fasil() ? 'File otomatis masuk ke sekolah yang NPSN-nya sama.' : 'Data yang ada sekarang akan diganti.'}</p><button class="lebar" id="pulih">Pilih file cadangan</button><input type="file" id="fp" hidden></div>${trx.length || terdaftar ? '<div class="kartu"><h2>Hapus semua data</h2><p>Buat cadangan dulu sebelum menghapus.</p><button class="lebar bahaya" id="habis">Hapus semua data</button></div>' : ''}`;
  $('#buat').onclick = e => buat(e.target, true); $('#buatT').onclick = e => buat(e.target, false);
  $('#pulih').onclick = () => $('#fp').click(); $('#fp').onchange = async e => { const fl = e.target.files[0]; e.target.value = ''; if (!fl) return; if (fasil()) return masukkanCadangan([fl]); let d;
    try { d = JSON.parse(await fl.text()); d = periksaCadangan(d); } catch (x) { return pesan('File ini bukan cadangan Buku Revitalisasi atau rusak.'); }
    const lain = akses.peran === 'sekolah' && !d.atur.contoh && d.atur.npsn && d.atur.npsn !== akses.npsn;
    if (!await yakin(lain ? 'Cadangan ini milik sekolah lain?' : 'Pulihkan cadangan?', (lain ? 'NPSN di cadangan berbeda. Jika dilanjutkan, datanya memakai nama ' + akses.nama + '. ' : '') + (d.atur.nama || 'Tanpa nama') + ': ' + d.trx.length + ' transaksi dan ' + d.foto.length + ' foto. ' + (trx.length ? 'Data sekarang (' + trx.length + ' transaksi) akan diganti.' : '') + (d.denganFoto ? '' : ' Cadangan ini tanpa foto, foto yang sudah ada dipertahankan.'), 'Pulihkan', !!trx.length || lain)) return;
    try { await tulisCadangan(db, d); bulan = ''; await muat(); await tetapkanNama(); location.hash = '#/'; pesan('Cadangan dipulihkan.'); } catch (x) { console.error(x); pesan('Gagal memulihkan. Data lama tidak berubah.'); } };
  const h = $('#habis'); if (h) h.onclick = async () => { if (await yakin('Hapus semua data?', (aktif ? aktif.nama + ': ' : '') + trx.length + ' transaksi dan semua foto dihapus dari perangkat ini dan tidak bisa dikembalikan.', 'Hapus semua', true)) { await kosongkan(); location.hash = '#/'; pesan('Semua data dihapus.'); } };
}
function periksaCadangan(d) {
  if (!d || d.aplikasi !== 'buku-revitalisasi' || !Array.isArray(d.trx)) throw new Error('format');
  const ids = new Set(); d.trx.forEach(t => { if (!t || typeof t.id !== 'string' || !B.JENIS[t.jenis] || !/^\d{4}-\d\d-\d\d$/.test(t.tgl)) throw new Error('transaksi'); ['nilai','adm','upahHari','jumlahHari','urut'].forEach(k => { if (t[k] != null) { t[k] = Number(t[k]); if (!isFinite(t[k])) throw new Error('angka'); } }); ids.add(t.id); });
  const foto = (d.foto || []).filter(x => x && ids.has(x.trx)).map(x => { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(x.data); if (!m) throw new Error('foto'); const s = atob(m[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return {id:String(x.id), trx:x.trx, urut:Number(x.urut) || 0, label:String(x.label || 'Lainnya').slice(0, 40), ...(typeof x.penuh === 'boolean' ? {penuh:x.penuh} : {}), w:Number(x.w) || 1, h:Number(x.h) || 1, blob:new Blob([u], {type:'image/jpeg'})}; });
  if (d.atur && d.atur.labelFoto) d.atur.labelFoto = Array.isArray(d.atur.labelFoto) ? d.atur.labelFoto.map(l => String(l).slice(0, 40)).slice(-30) : [];
  const w = new Date(d.dibuat || ''); return {denganFoto:d.denganFoto !== false, dibuat:isNaN(w) ? null : w.toISOString(), trx:d.trx, foto, atur:d.atur && typeof d.atur === 'object' ? d.atur : {}, tutup:d.tutup && typeof d.tutup === 'object' ? d.tutup : {}};
}

/* ---------- Mode fasilitator ---------- */
/* Daftar sekolah milik fasilitator, hanya ada di perangkat ini. */
const NPSN = /^[A-Za-z0-9]{8}$/, simpanDaftar = () => simpanMeta('sekolah', sekolahKu, dbUtama);
async function muatDaftar() { sekolahKu = []; if (!fasil()) return; const a = await minta(dbUtama.transaction('meta').objectStore('meta').get('sekolah')); if (a) { sekolahKu = a; return; }
  /* Pertama kali: hanya sekolah yang sudah berisi data yang masuk daftar. */
  for (const x of akses.sekolah || []) { const y = await bacaData(await dbSekolah(x.npsn)); if (y.trx.length || y.atur.ks) sekolahKu.push({nama:x.nama, npsn:x.npsn}); } await simpanDaftar(); }
async function pastikanAda(x) { if (!sekolahKu.some(y => y.npsn === x.npsn)) { sekolahKu.push({nama:x.nama, npsn:x.npsn}); await simpanDaftar(); } }
function tambah() {
  aktif = null; db = dbUtama; kepala('Tambah sekolah', sekolahKu.length + ' sekolah di daftar', 'sekolah'); $('#nav').innerHTML = ''; const s = saranSekolah();
  isi.innerHTML = `<form class="kartu" id="ft" novalidate><label for="tNama" style="margin-top:0">Nama sekolah</label><input id="tNama" maxlength="80" autocomplete="off" placeholder="UPT SD Negeri ..."><p class="galat" id="gTN" aria-live="polite"></p><label for="tNpsn">NPSN</label><input id="tNpsn" maxlength="8" inputmode="numeric" autocomplete="off" placeholder="8 angka"><p class="galat" id="gTP" aria-live="polite"></p><button class="lebar utama">Tambah</button></form>${s.length ? `<div class="kartu"><h2>Atau pilih sekolah dampingan</h2>${s.map(x => `<button class="lebar" data-sr="${esc(x.npsn)}">${esc(x.nama)}</button>`).join('')}</div>` : ''}`;
  $$('[data-sr]').forEach(b => b.onclick = async () => { const x = s.find(y => y.npsn === b.dataset.sr); await pastikanAda(x); tambah(); pesan(x.nama + ' ditambahkan.'); });
  const f = $('#ft'); f.oninput = () => { kotor = !!($('#tNama').value.trim() || $('#tNpsn').value.trim()); $('#gTN').textContent = $('#gTP').textContent = ''; };
  f.onsubmit = async e => { e.preventDefault(); const nama = $('#tNama').value.replace(/\s+/g, ' ').trim(), npsn = $('#tNpsn').value.trim().toUpperCase(), ada = sekolahKu.find(x => x.npsn === npsn);
    if (!nama) { $('#gTN').textContent = 'Isi nama sekolah.'; return $('#tNama').focus(); } if (!NPSN.test(npsn)) { $('#gTP').textContent = 'NPSN harus 8 angka.'; return $('#tNpsn').focus(); } if (ada) { $('#gTP').textContent = 'NPSN ini sudah dipakai ' + ada.nama + '.'; return $('#tNpsn').focus(); }
    await pastikanAda({nama, npsn}); kotor = false; location.hash = '#/sekolah'; pesan(nama + ' ditambahkan.'); };
}
async function hapusSekolah() { const x = aktif, n = trx.length;
  if (!await yakin('Hapus ' + x.nama + '?', n ? n + ' transaksi dan semua fotonya di HP ini ikut terhapus dan tidak bisa dikembalikan. Buat cadangan dulu bila masih diperlukan.' : 'Sekolah ini dihapus dari daftar. Belum ada transaksi di dalamnya.', n ? 'Hapus beserta datanya' : 'Hapus', true)) return;
  await kosongkan(); sekolahKu = sekolahKu.filter(y => y.npsn !== x.npsn); await simpanDaftar(); kotor = false; location.hash = '#/sekolah'; pesan(x.nama + ' dihapus dari daftar.'); }
async function gantiKode() { if (!await yakin('Ganti kode akses?', 'Data di HP ini tidak dihapus. Siapkan kode barunya dulu.', 'Ganti kode')) return; await kerja('meta', 'readwrite', t => t.objectStore('meta').delete('akses'), dbUtama); akses = aktif = null; sekolahKu = []; db = dbUtama; bulan = ''; kotor = false; await muat(); tampil(); }
const waktuLokal = s => { const w = new Date(s || ''); return isNaN(w) ? '' : w.toLocaleString('id-ID', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}); };
const pilihSekolah = (j, t, kecuali) => dialog(`<h2>${esc(j)}</h2><p>${esc(t)}</p>${daftarSekolah().concat(saranSekolah()).filter(x => x.npsn !== kecuali).map(x => `<button class="lebar" data-nilai="${esc(x.npsn)}">${esc(x.nama)}</button>`).join('')}<button class="lebar bahaya" data-nilai="">Batal</button>`).then(v => daftarSekolah().concat(saranSekolah()).find(x => x.npsn === v));
async function pilih(npsn) { const x = daftarSekolah().find(y => y.npsn === npsn); if (!x) { location.hash = '#/sekolah'; return; } const d = await dbSekolah(npsn); aktif = x; db = d; bulan = ''; await muat(); history.replaceState(null, '', '#/'); hashLama = '#/'; return beranda(); }
async function sekolah() {
  if (!fasil()) return beranda(); aktif = null; db = dbUtama; bulan = ''; await muat();
  const h = hariIni(), r = await Promise.all(daftarSekolah().map(async x => { const y = await bacaData(await dbSekolah(x.npsn)), n = y.trx.length; if (!n) return {x, n, siap:!!y.atur.ks}; const d = B.daftarBulan(y.trx, y.atur), u = B.pajakTerutang(y.trx, y.atur);
    return {x, n, contoh:y.atur.contoh, saldo:B.susun(y.trx, y.atur, d[d.length-1]).bku.saldo, pajak:u.reduce((a, z) => a + z.sisa, 0), telat:u.some(z => z.batas < h), foto:y.trx.filter(t => !y.jmlFoto[t.id]).length, terima:waktuLokal(y.atur.diterima)}; }));
  if (aktif || !fasil()) return; kepala('Daftar sekolah', r.length ? r.length + ' sekolah, ' + r.filter(x => x.n).length + ' sudah ada datanya' : ''); $('#nav').innerHTML = '';
  isi.innerHTML = (trx.length ? atur.contoh ? spandukContoh() : `<div class="kartu"><h2>Data lama belum punya tempat</h2><p>Ada ${trx.length} transaksi${atur.nama ? ' atas nama <b>' + esc(atur.nama) + '</b>' : ''} dari sebelum data dipisah per sekolah. Tentukan milik sekolah mana. Kalau tercampur, sebagian bisa dipindahkan lagi dari menu Transaksi.</p><button class="lebar utama" id="tentukan">Tentukan sekolahnya</button></div>` : '') + (r.length ? `<ul class="daftar">${r.map(y => `<li><a href="#/pilih/${esc(y.x.npsn)}"><span><b>${esc(y.x.nama)}</b>${y.contoh ? '<span class="redup">Data latihan</span>' : !y.n ? `<span class="redup">Belum ada transaksi</span>` : `<span class="redup">${y.n} transaksi · ${y.foto ? y.foto + ' tanpa foto' : 'foto lengkap'}</span><span class="redup ${y.telat ? 'minus' : ''}">${y.pajak ? 'Pajak belum disetor ' + B.rp(y.pajak) + (y.telat ? ', lewat batas' : '') : 'Pajak sudah disetor semua'}</span>${y.terima ? `<span class="redup">Cadangan sekolah dibuat ${esc(y.terima)}</span>` : ''}`}</span>${y.n ? `<span class="nilai ${y.saldo < 0 ? 'minus' : ''}">${B.angka(y.saldo)}</span>` : ''}</a></li>`).join('')}</ul>` : '<div class="kartu"><h2>Belum ada sekolah</h2><p style="margin-bottom:0">Tambahkan sekolah satu per satu, atau masukkan file cadangan dari bendahara. Sekolahnya otomatis masuk ke daftar.</p></div>') + `
  <a class="tombol lebar utama" href="#/tambah">Tambah sekolah</a><button class="lebar" id="masukCad">Masukkan cadangan dari sekolah</button><input type="file" id="fm" multiple hidden>${r.some(y => y.n) ? '<button class="lebar" id="cadSemua">Cadangkan semua sekolah</button>' : ''}<a class="tombol lebar" href="#/petunjuk">Petunjuk</a><button class="lebar" id="gantiKode">Ganti kode akses</button>`;
  pasangContoh(); $('#gantiKode').onclick = gantiKode; $('#masukCad').onclick = () => $('#fm').click(); $('#fm').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) masukkanCadangan(f); };
  const c = $('#cadSemua'); if (c) c.onclick = () => denganTombol(c, 'Menyusun cadangan…', async () => { const bag = [], sdh = []; for (const x of daftarSekolah()) { const d = await dbSekolah(x.npsn), y = await bacaData(d); if (!y.trx.length || y.atur.contoh) continue; Object.assign(y.atur, x); bag.push(await blobCadangan(y, true, d), '\n'); sdh.push([d, y.atur]); }
    if (!sdh.length) return pesan('Belum ada data asli untuk dicadangkan.'); await hasilBerkas(new Blob(bag, {type:'text/plain'}), 'Cadangan-' + sdh.length + '-sekolah_' + h + '.txt', 'Cadangan ' + sdh.length + ' sekolah'); for (const [d, a] of sdh) { a.cadangan = hariIni(); await simpanMeta('atur', a, d); } });
  const t = $('#tentukan'); if (t) t.onclick = async () => { const ke = await pilihSekolah('Data ini milik sekolah mana?', trx.length + ' transaksi beserta fotonya akan dimasukkan ke sekolah yang dipilih.'); if (!ke) return; const d = await dbSekolah(ke.npsn), y = await bacaData(d);
    if (y.atur.contoh) return pesan('Hapus dulu data latihan di ' + ke.nama + '.');
    if (y.trx.length && !await yakin('Tambahkan ke ' + ke.nama + '?', 'Sekolah itu sudah berisi ' + y.trx.length + ' transaksi. ' + trx.length + ' transaksi lama akan ditambahkan, tidak menggantikan.' + (atur.awal ? ' Saldo awal dari data lama tidak ikut, isi ulang di Data sekolah bila perlu.' : ''), 'Tambahkan')) return;
    const n = trx.length; await denganTombol(t, 'Memindahkan…', async () => { await pastikanAda(ke); if (!y.trx.length) { await simpanMeta('atur', Object.assign({}, atur, y.atur.ks ? y.atur : {}, ke), d); await simpanMeta('tutup', tutup, d); } await pindahkan(trx, dbUtama, d); await kerja(['trx','foto','meta'], 'readwrite', bersihkan, dbUtama); pesan(n + ' transaksi masuk ke ' + ke.nama + '.'); await tampil(); }); };
}
/* Disalin dulu sampai selesai, baru dihapus dari tempat lama. Kalau terputus, data ganda, bukan hilang. */
async function pindahkan(daftar, dari, ke) {
  for (const t of daftar) { const f = await fotoDari(t.id, dari); await kerja(['trx','foto'], 'readwrite', x => { x.objectStore('trx').put(t); f.forEach(y => x.objectStore('foto').put(y)); }, ke); }
  const ids = new Set(daftar.map(t => t.id)); await kerja(['trx','foto'], 'readwrite', x => { ids.forEach(i => x.objectStore('trx').delete(i)); x.objectStore('foto').index('trx').openKeyCursor().onsuccess = e => { const c = e.target.result; if (!c) return; if (ids.has(c.key)) x.objectStore('foto').delete(c.primaryKey); c.continue(); }; }, dari);
}
/* Belanja dan setoran pajaknya selalu pindah bersama. */
function denganPasangan(ids) { const s = new Set(ids); trx.forEach(t => { if (t.jenis === 'setor' && s.has(t.id) && trx.some(y => y.id === t.ref)) s.add(t.ref); }); trx.forEach(t => { if (t.jenis === 'setor' && s.has(t.ref)) s.add(t.id); }); return s; }
function pindah() {
  if (!aktif) return beranda(); const p = peta(), a = B.urut(trx); kepala('Pindahkan transaksi', '', 'transaksi'); menu('transaksi');
  if (!a.length || atur.contoh) { isi.innerHTML = '<div class="kartu">Tidak ada transaksi yang bisa dipindahkan.</div>'; return; }
  isi.innerHTML = `<p>Centang transaksi yang salah tempat. Foto dan setoran pajaknya ikut pindah.</p><label class="centang"><input type="checkbox" id="semuaP"><span>Pilih semua</span></label><ul class="daftar" style="margin-top:12px">${a.map(t => `<li><label class="centang" style="margin:0;padding:12px 14px"><input type="checkbox" data-pd="${esc(t.id)}"><span>${esc(BukuPDF.namaTrx(t, p, atur))}<span class="redup">${B.tglPendek(t.tgl)} · ${esc(t.noBukti)} · ${B.rp(BukuPDF.nilaiTrx(t, atur))}</span></span></label></li>`).join('')}</ul><p class="galat" id="gPindah" aria-live="polite"></p><button class="lebar utama" id="pindahkan">Pilih sekolah tujuan</button>`;
  const k = () => $$('[data-pd]').filter(x => x.checked).map(x => x.dataset.pd); $('#semuaP').onchange = e => $$('[data-pd]').forEach(x => { x.checked = e.target.checked; });
  $('#pindahkan').onclick = async e => { const b = e.target, pil = k(); if (!pil.length) { $('#gPindah').textContent = 'Centang dulu transaksinya.'; return; } $('#gPindah').textContent = ''; const s = denganPasangan(pil), l = a.filter(t => s.has(t.id)), asal = db;
    const ke = await pilihSekolah('Pindahkan ' + l.length + ' transaksi', (s.size > pil.length ? 'Termasuk ' + (s.size - pil.length) + ' transaksi pasangan pajaknya. ' : '') + 'Pilih sekolah tujuannya.', aktif.npsn); if (!ke) return; const d = await dbSekolah(ke.npsn), y = await bacaData(d); if (y.atur.contoh) return pesan('Hapus dulu data latihan di ' + ke.nama + '.');
    const no = new Set(y.trx.map(t => t.noBukti)), sama = l.filter(t => no.has(t.noBukti)).length;
    if (!await yakin('Pindahkan ke ' + ke.nama + '?', l.length + ' transaksi keluar dari ' + aktif.nama + '.' + (sama ? ' ' + sama + ' nomor bukti sudah dipakai di sekolah tujuan dan perlu diubah setelah dipindahkan.' : ''), 'Pindahkan')) return;
    await denganTombol(b, 'Memindahkan…', async () => { await pastikanAda(ke); await pindahkan(l, asal, d); await muat(); pesan(l.length + ' transaksi pindah ke ' + ke.nama + '.'); location.hash = '#/transaksi'; }); };
}
/* Membaca file baris demi baris supaya cadangan banyak sekolah tidak memenuhi memori. */
async function* barisFile(f) { const r = f.stream().pipeThrough(new TextDecoderStream()).getReader(); let sisa = []; for (;;) { const {done, value} = await r.read(); if (done) break; const p = value.split('\n'); sisa.push(p[0]); for (let i = 1; i < p.length; i++) { yield sisa.join(''); sisa = [p[i]]; } } yield sisa.join(''); }
async function masukkanCadangan(files) {
  let masuk = 0, rusak = 0, nama = ''; pesan('Membaca cadangan…');
  for (const f of files) for await (const b of barisFile(f)) { if (!b.trim()) continue; let d; try { d = periksaCadangan(JSON.parse(b)); } catch (e) { rusak++; continue; }
    if (d.atur.contoh) { pesan('Cadangan berisi data latihan, dilewati.'); continue; }
    const asal = d.atur.nama || 'tanpa nama', kode = String(d.atur.npsn || '').toUpperCase(), ke = daftarSekolah().concat(saranSekolah()).find(x => x.npsn === kode) || (NPSN.test(kode) && d.atur.nama ? {nama:String(d.atur.nama).slice(0, 80), npsn:kode} : null) || await pilihSekolah('Cadangan ini milik sekolah mana?', 'Nama di file: ' + asal + ', ' + d.trx.length + ' transaksi. NPSN-nya kosong. Kalau sekolahnya tidak ada di sini, tekan Batal dan tambahkan dulu lewat Tambah sekolah.'); if (!ke) continue;
    const s = await dbSekolah(ke.npsn), y = await bacaData(s), w = waktuLokal(d.dibuat);
    if (y.trx.length && !await yakin('Ganti data ' + ke.nama + '?', 'Sekarang: ' + y.trx.length + ' transaksi' + (y.atur.diterima ? ' (cadangan ' + waktuLokal(y.atur.diterima) + ')' : '') + '. File ini: ' + d.trx.length + ' transaksi' + (w ? ' (dibuat ' + w + ')' : '') + '. Perubahan yang Anda buat sendiri di HP ini untuk sekolah itu akan hilang.' + (d.denganFoto ? '' : ' File ini tanpa foto, foto yang sudah ada dipertahankan.'), 'Ganti', true)) continue;
    Object.assign(d.atur, {nama:ke.nama, npsn:ke.npsn, diterima:d.atur.diterima || d.dibuat}); try { await pastikanAda(ke); await tulisCadangan(s, d); masuk++; nama = ke.nama; } catch (e) { console.error(e); return pesan('Gagal menyimpan ' + ke.nama + '. Data lamanya tidak berubah. Periksa sisa memori HP.'); } }
  if (aktif) { bulan = ''; await muat(); } await tampil();
  pesan(masuk ? (masuk === 1 ? 'Data ' + nama : masuk + ' sekolah') + ' sudah masuk.' + (rusak ? ' ' + rusak + ' bagian tidak terbaca.' : '') : rusak ? 'File ini bukan cadangan Buku Revitalisasi atau rusak.' : 'Tidak ada data yang dimasukkan.');
}

/* ---------- Kode akses ---------- */
const dariHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
async function bitKode(kode) { const p = await crypto.subtle.importKey('raw', new TextEncoder().encode(kode), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:dariHex(KUNCI.garam), iterations:KUNCI.putaran}, p, 256)); }
async function bukaKunci(bit) { const k = await crypto.subtle.importKey('raw', bit, 'AES-GCM', false, ['decrypt']); for (const h of KUNCI.isi) { const b = dariHex(h); try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b.slice(0, 12)}, k, b.slice(12)))); } catch (e) { /* bukan kunci ini */ } } return null; }
let kodeLama = false;
const tetapkanNama = () => pemilik() && terdaftar && !atur.contoh ? simpanMeta('atur', atur) : null;
async function cekAkses() { const a = await minta(db.transaction('meta').objectStore('meta').get('akses')); if (!a) return; akses = await bukaKunci(a.bit); kodeLama = !akses; await muatDaftar(); sudahSambut = !!await minta(db.transaction('meta').objectStore('meta').get('sambut')); }
function layarKode() {
  kepala('Buku Revitalisasi', 'Kode akses'); $('#nav').innerHTML = ''; const ada = trx.length && !atur.contoh;
  isi.innerHTML = `<form class="kartu" id="fk0" novalidate><h2>Masukkan kode akses</h2><p>${kodeLama ? 'Kode yang dipakai di HP ini sudah diganti. Minta kode baru ke fasilitator.' : 'Aplikasi ini khusus sekolah dampingan. Kodenya diberikan oleh fasilitator, cukup dimasukkan sekali di HP ini.'}</p><label for="kode">Kode akses</label><input id="kode" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="20" placeholder="XXXX-XXXX"><p class="galat" id="gKode" aria-live="polite"></p><button class="utama lebar" id="masuk">Masuk</button></form>${ada ? `<div class="kartu"><h2>Data di HP ini aman</h2><p>${trx.length} transaksi yang sudah dicatat tidak dihapus. Anda bisa mengambil salinannya sekarang.</p><button class="lebar" id="cadK">Cadangkan data</button></div>` : ''}`;
  const c = $('#cadK'); if (c) c.onclick = () => buat(c, true); $('#kode').oninput = () => { $('#gKode').textContent = ''; };
  $('#fk0').onsubmit = async e => { e.preventDefault(); const b = $('#masuk'), k = $('#kode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), g = s => { $('#gKode').textContent = s; b.disabled = false; b.textContent = 'Masuk'; $('#kode').focus(); };
    if (!k) return g('Isi kode akses.'); b.disabled = true; b.textContent = 'Memeriksa…';
    try { const bit = await bitKode(k), a = await bukaKunci(bit); if (!a) return g('Kode salah. Periksa lagi huruf dan angkanya.');
      if (a.peran === 'sekolah' && ada && terdaftar && atur.npsn !== a.npsn && !await yakin('Kode untuk ' + a.nama, 'HP ini berisi data atas nama ' + atur.nama + '. Jika dilanjutkan, data itu memakai nama ' + a.nama + '.', 'Lanjutkan')) return g('');
      await simpanMeta('akses', {bit}); akses = a; kodeLama = false; await muatDaftar(); await muat(); await tetapkanNama(); sudahSambut = false; if (location.hash === '#/petunjuk') tampil(); else location.hash = '#/petunjuk'; } catch (x) { console.error(x); g('Kode tidak bisa diperiksa di browser ini. Coba pakai Chrome.'); } };
}

/* ---------- Navigasi ---------- */
let hashLama = location.hash;
async function tampil() {
  urlFoto.forEach(URL.revokeObjectURL); urlFoto = []; if (!akses) return layarKode(); const r = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (fasil() && !aktif && !['petunjuk','pilih','tambah'].includes(r[0])) r[0] = sudahSambut ? 'sekolah' : 'petunjuk';
  try { await ({'':beranda, sekolah, tambah:() => fasil() ? tambah() : beranda(), pindah, pilih:() => pilih(r[1]), petunjuk, transaksi, catat, pajak, laporan, atur:aturan, cadangan, buku:() => buku(r[1]), baru:() => formulir(r[1], null, r[2], r[3]), ubah:() => formulir(null, r[1])}[r[0]] || beranda)(); } catch (e) { console.error(e); isi.innerHTML = '<div class="kotak salah">Halaman gagal dibuka. Tutup aplikasi lalu buka lagi. Data Anda tidak hilang.</div>'; }
}
addEventListener('hashchange', async () => { if ($('#dialog').open) $('#dialog').close();
  if (kotor) { const tuju = location.hash; const y = await yakin('Isian belum disimpan', 'Kalau keluar sekarang, isian dan foto baru di halaman ini hilang.', 'Keluar tanpa menyimpan', true); if (!y) { history.replaceState(null, '', hashLama || '#/'); return; } kotor = false; }
  hashLama = location.hash; await tampil(); scrollTo(0, 0); isi.focus({preventScroll:true}); });
addEventListener('beforeunload', e => { if (kotor) e.preventDefault(); });
(async () => { try { db = dbUtama = await buka('buku-revitalisasi'); await cekAkses(); await muat(); await tampil(); } catch (e) { console.error(e); kepala('Buku Revitalisasi'); isi.innerHTML = '<div class="kotak salah">Penyimpanan perangkat tidak bisa dibuka. Pakai Chrome biasa, bukan mode samaran.</div>'; }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') { const lama = !!navigator.serviceWorker.controller;
    /* Versi baru dipakai langsung, kecuali sedang mengisi atau membuka jendela. */
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!lama) return; if (!kotor && !$('#dialog').open) location.reload(); else pesan('Versi baru siap. Tutup lalu buka lagi aplikasinya setelah selesai.'); });
    navigator.serviceWorker.register('sw.js').catch(() => {}); } })();
})();
