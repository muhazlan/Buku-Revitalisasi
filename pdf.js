/* Membuat PDF buku dan PDF bukti di perangkat ini, tanpa internet. */
(function () {
'use strict';
const B = Buku, L = 14;
const biru = [232,238,248], garis = [90,100,120];
function baru(orientasi) { return new jspdf.jsPDF({unit:'mm', format:'a4', orientation:orientasi, compress:true}); }
/* Huruf bawaan PDF hanya mengenal Latin dasar. */
const bersih = s => String(s == null ? '' : s).replace(/[\u2010-\u2015]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/\u2026/g,'...').replace(/\u00a0/g,' ').replace(/[^\x09\x0a\x20-\x7e\u00a1-\u00ff]/g,'?');
const uang = n => n ? B.angka(n) : '-';
const saldo = n => n < 0 ? '(' + B.angka(-n) + ')' : n ? B.angka(n) : '-';
function judul(d, atur, teks, bulan) {
  const w = d.internal.pageSize.getWidth(); d.setTextColor(0);
  d.setFont('helvetica','bold').setFontSize(13).text(teks, w/2, 16, {align:'center'});
  d.setFontSize(10.5).text(bersih((atur.nama || '').toUpperCase()), w/2, 22, {align:'center', maxWidth:w - 2*L});
  d.setFont('helvetica','normal').setFontSize(10).text('Program Revitalisasi Sekolah Dasar Tahun ' + bulan.slice(0,4) + (atur.npsn ? '  |  NPSN ' + bersih(atur.npsn) : ''), w/2, 27, {align:'center'});
  d.text('Bulan ' + B.namaBulan(bulan), w/2, 32, {align:'center'});
}
function ruang(d, y, perlu) { if (y + perlu > d.internal.pageSize.getHeight() - 14) { d.addPage(); return 18; } return y; }
function ttd(d, atur, bulan, y, nama) {
  const w = d.internal.pageSize.getWidth(), k = (w - 2*L) / 3, y1 = ruang(d, y, 40);
  /* Tanda tangan yang pindah halaman tetap menyebut buku dan bulannya. */
  if (y1 !== y) { d.setTextColor(0).setFont('helvetica','bold').setFontSize(10).text(bersih('Lanjutan ' + nama + ' - ' + (atur.nama || '') + ' - Bulan ' + B.namaBulan(bulan)), L, 18); y = 28; }
  d.setFont('helvetica','normal').setFontSize(10);
  const x = [L + k/2, L + k*1.5, L + k*2.5];
  d.text(bersih((atur.kota || '...............') + ', ' + B.tglPanjang(B.akhirBulan(bulan))), x[2], y, {align:'center', maxWidth:k});
  d.text('Mengetahui,', x[0], y, {align:'center'}); y += 5;
  [['Kepala Sekolah',atur.ks,atur.nipKs],['Ketua P2SP',atur.ketua,''],['Bendahara',atur.bendahara,atur.nipBendahara]].forEach(([jab, nama, nip], i) => {
    d.setFont('helvetica','normal').text(jab, x[i], y, {align:'center'});
    const nm = d.setFont('helvetica','bold').splitTextToSize(bersih(nama || '(..............................)'), k - 4);
    d.text(nm, x[i], y + 27, {align:'center'});
    if (nip) d.setFont('helvetica','normal').setFontSize(9).text('NIP ' + bersih(nip), x[i], y + 27 + nm.length * 4.4, {align:'center'}).setFontSize(10);
  });
}
function kaki(d, atur, teks) {
  const n = d.getNumberOfPages(), w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { d.setPage(i); d.setFont('helvetica','normal').setFontSize(8).setTextColor(90);
    d.text(bersih(teks + ' - ' + (atur.nama || '')), L, h - 7); d.text('Halaman ' + i + ' dari ' + n, w - L, h - 7, {align:'right'});
    if (atur.contoh) d.setTextColor(179,38,30).text('DATA LATIHAN, BUKAN DOKUMEN ASLI', w/2, 8, {align:'center'}); }
}
const gaya = {theme:'grid', margin:{left:L, right:L, top:16, bottom:14}, styles:{font:'helvetica', fontSize:8, cellPadding:1.5, lineColor:garis, lineWidth:.15, textColor:0, overflow:'linebreak', valign:'top'}, headStyles:{fillColor:biru, textColor:0, fontStyle:'bold', halign:'center', valign:'middle'}, footStyles:{fillColor:biru, textColor:0, fontStyle:'bold', halign:'right'}, showFoot:'lastPage', rowPageBreak:'avoid'};
const kanan = {halign:'right'};
function tabelKas(d, s) {
  d.autoTable(Object.assign({}, gaya, {startY:36, head:[['No','Tanggal','Uraian','No. Bukti','Penerimaan (Rp)','Pengeluaran (Rp)','Saldo (Rp)']],
    body:s.rows.length ? s.rows.map((r, i) => [i+1, B.tglPendek(r.tgl), bersih(r.uraian), bersih(r.bukti), uang(r.masuk), uang(r.keluar), saldo(r.saldo)]) : [['','','Tidak ada transaksi','','-','-','-']],
    foot:[[{content:'Total', colSpan:4}, uang(s.masuk), uang(s.keluar), saldo(s.saldo)]],
    columnStyles:{0:{cellWidth:9, halign:'center'},1:{cellWidth:17, halign:'center'},3:{cellWidth:22},4:Object.assign({cellWidth:25},kanan),5:Object.assign({cellWidth:25},kanan),6:Object.assign({cellWidth:26},kanan)}}));
  return d.lastAutoTable.finalY + 8;
}
function keuangan(trx, atur, bulan) {
  const d = baru('portrait'), s = B.susun(trx, atur, bulan), w = d.internal.pageSize.getWidth(), ak = B.akhirBulan(bulan);
  judul(d, atur, 'BUKU KAS UMUM (BKU)', bulan); let y = tabelKas(d, s.bku);
  y = ruang(d, y, 62); d.setFont('helvetica','normal').setFontSize(9.5);
  const kal = d.splitTextToSize('Pada hari ini ' + B.hari(ak) + ', tanggal ' + B.tglPanjang(ak) + ', Buku Kas Umum ditutup dengan keadaan/posisi buku sebagai berikut:', w - 2*L); d.text(kal, L, y); y += kal.length * 4.5 + 1;
  d.autoTable({startY:y, theme:'plain', margin:{left:L, right:L}, styles:{font:'helvetica', fontSize:9.5, cellPadding:.9, textColor:0}, columnStyles:{0:{cellWidth:120},1:{halign:'right'}},
    body:[[{content:'Saldo Buku Kas Umum', styles:{fontStyle:'bold'}},{content:'Rp ' + saldo(s.bku.saldo), styles:{fontStyle:'bold'}}],['Terdiri dari',''],['   1. Saldo Bank','Rp ' + saldo(s.bb.saldo)],['   2. Saldo Pembantu Kas Tunai','Rp ' + saldo(s.bpkt.saldo)],['Perbedaan','Rp ' + saldo(s.beda)],
      [{content:'Rekapitulasi pajak (Buku Pembantu Pajak):', styles:{fontStyle:'bold'}},''],['   Pajak dipungut/dipotong (termasuk saldo awal)','Rp ' + saldo(s.bpp.masuk)],['   Pajak disetor','Rp ' + saldo(s.bpp.keluar)],['   Pajak belum disetor (termasuk dalam saldo BKU)','Rp ' + saldo(s.bpp.saldo)]]});
  ttd(d, atur, bulan, d.lastAutoTable.finalY + 9, 'Buku Kas Umum (BKU)');
  d.addPage(); judul(d, atur, 'BUKU BANK (BB)', bulan); ttd(d, atur, bulan, tabelKas(d, s.bb) + 2, 'Buku Bank (BB)');
  d.addPage(); judul(d, atur, 'BUKU PEMBANTU KAS TUNAI (BPKT)', bulan); ttd(d, atur, bulan, tabelKas(d, s.bpkt) + 2, 'Buku Pembantu Kas Tunai (BPKT)');
  kaki(d, atur, 'Laporan keuangan ' + B.namaBulan(bulan)); return d.output('blob');
}
function bpp(trx, atur, bulan) {
  const d = baru('landscape'), s = B.susun(trx, atur, bulan).bpp;
  judul(d, atur, 'BUKU PEMBANTU PAJAK (BPP)', bulan);
  d.autoTable(Object.assign({}, gaya, {startY:36, head:[['No','Tanggal','Uraian Transaksi','No. Bukti Transaksi','Jenis Bukti Pajak','Nomor Bukti Pajak','Jenis Pajak','Penerimaan (Rp)','Pengeluaran (Rp)','Saldo (Rp)']],
    body:s.rows.length ? s.rows.map((r, i) => [i+1, B.tglPendek(r.tgl), bersih(r.uraian), bersih(r.bukti), r.jenisBukti, bersih(r.noPajak), r.pajak, r.keluar ? '' : B.angka(r.masuk), r.keluar ? B.angka(r.keluar) : '', saldo(r.saldo)]) : [['','','Tidak ada transaksi pajak','','','','','-','-','-']],
    foot:[[{content:'Total', colSpan:7}, uang(s.masuk), uang(s.keluar), saldo(s.saldo)],[{content:'Saldo pajak belum disetor (Penerimaan - Pengeluaran)', colSpan:9}, saldo(s.saldo)]],
    columnStyles:{0:{cellWidth:9, halign:'center'},1:{cellWidth:17, halign:'center'},3:{cellWidth:23},4:{cellWidth:22},5:{cellWidth:34},6:{cellWidth:18},7:Object.assign({cellWidth:24},kanan),8:Object.assign({cellWidth:24},kanan),9:Object.assign({cellWidth:24},kanan)}}));
  ttd(d, atur, bulan, d.lastAutoTable.finalY + 10, 'Buku Pembantu Pajak (BPP)'); kaki(d, atur, 'Buku Pembantu Pajak ' + B.namaBulan(bulan)); return d.output('blob');
}
const nilaiTrx = (t, atur) => ['terima','tarik','setor','setorkas','lain'].includes(t.jenis) ? t.nilai : B.hitung(t, atur).belanja;
const namaTrx = (t, peta, atur) => t.jenis === 'setor' ? B.uraianSetor(t, peta, atur) : t.jenis === 'tarik' ? 'Penarikan tunai dari rekening bank' : t.jenis === 'setorkas' ? 'Penyetoran kas tunai ke rekening bank' : B.uraianUtama(t, B.hitung(t, atur));
/* Dokumen kertas besar dengan tulisan kecil tetap satu halaman penuh. */
const PENUH = ['Berita acara', 'Daftar hadir / upah'];
/* ambilFoto(id) mengembalikan [{data:Uint8Array, w, h, label, penuh}]; dengan cuma=true cukup [{penuh}] */
async function bukti(trx, atur, bulan, ambilFoto, lapor) {
  const d = baru('portrait'), isi = B.urut(trx).filter(t => t.tgl.slice(0,7) === bulan), peta = Object.fromEntries(trx.map(t => [t.id, t])), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight();
  const SELA = 6, ATAS = 14, LEBAR = (W - 2*L - SELA) / 2;
  /* Satu kotak: keterangan di atas, foto di bawahnya. */
  const kotak = (t, f, ke, dari, x, y, w, h, besar) => {
    const u1 = besar ? 9.5 : 7.5, sp = u1 * .42; d.setFont('helvetica','normal').setFontSize(u1);
    let u = d.splitTextToSize(bersih(namaTrx(t, peta, atur)), w - 5); const maks = besar ? 6 : 2;
    if (u.length > maks) { u = u.slice(0, maks); let z = u[maks-1]; while (z && d.getTextWidth(z + '...') > w - 5) z = z.slice(0, -1); u[maks-1] = z.trimEnd() + '...'; }
    const g = besar ? 1.6 : 0, tk = g + 5.5 + sp + 1 + (besar ? u.length : 2) * sp + (t.ntpn ? sp : 0) + 2;
    d.setDrawColor(...garis).setLineWidth(.15).setFillColor(...biru).rect(x, y, w, tk, 'FD'); d.setTextColor(0).setFont('helvetica','bold').setFontSize(besar ? 13 : 9.5);
    d.text(bersih(t.noBukti || 'Tanpa nomor'), x + 2.5, y + 4.8 + g).text('Rp' + B.angka(nilaiTrx(t, atur)), x + w - 2.5, y + 4.8 + g, {align:'right'});
    let b = y + g + 5.3 + sp; d.setFont('helvetica','normal').setFontSize(u1).text(B.tglPendek(t.tgl) + ' | ' + (t.kas === 'tunai' ? 'Tunai' : 'Bank') + ' | ' + bersih(f.label) + (dari > 1 ? ' (' + ke + '/' + dari + ')' : ''), x + 2.5, b);
    b += sp + .6; u.forEach(z => { d.text(z, x + 2.5, b); b += sp; }); if (t.ntpn) d.text('NTPN: ' + bersih(t.ntpn), x + 2.5, b);
    const fh = h - tk; d.rect(x, y + tk, w, fh); const r = Math.min((w - 2) / f.w, (fh - 2) / f.h), a = f.w * r, c = f.h * r;
    d.addImage(f.data, 'JPEG', x + (w - a)/2, y + tk + (fh - c)/2, a, c, undefined, 'FAST');
  };
  /* Tahap 1: hitung letak halaman setiap foto, dihitung dari halaman foto pertama. */
  const hal = {}, jml = {}; let n = 0, sel = 4;
  for (const t of isi) { const fs = await ambilFoto(t.id, true); jml[t.id] = fs.length;
    fs.forEach(f => { if (f.penuh) { n++; sel = 4; } else { if (sel > 3) { n++; sel = 0; } sel++; } if (!hal[t.id]) hal[t.id] = n; }); }
  /* Tahap 2: daftar di halaman pertama. Digambar sekali di dokumen percobaan untuk mengetahui jumlah halamannya. */
  const daftar = (x, awal) => { judul(x, atur, 'DAFTAR BUKTI TRANSAKSI', bulan);
    x.autoTable(Object.assign({}, gaya, {startY:36, showFoot:'never', head:[['No','Tanggal','No. Bukti','Uraian','Nilai (Rp)','Foto','Hal.']],
      body:isi.length ? isi.map((t, i) => [i+1, B.tglPendek(t.tgl), bersih(t.noBukti), bersih(namaTrx(t, peta, atur)), B.angka(nilaiTrx(t, atur)), jml[t.id] || 'Belum ada', hal[t.id] ? hal[t.id] + awal : '-']) : [['','','','Tidak ada transaksi','','','']],
      columnStyles:{0:{cellWidth:9, halign:'center'},1:{cellWidth:17, halign:'center'},2:{cellWidth:23},4:Object.assign({cellWidth:26},kanan),5:{cellWidth:18, halign:'center'},6:{cellWidth:12, halign:'center'}}}));
    return x.getNumberOfPages(); };
  daftar(d, daftar(baru('portrait'), 0));
  /* Tahap 3: foto, 4 per halaman atau satu halaman penuh. */
  let k = 0; sel = 4;
  for (const t of isi) {
    if (lapor) lapor(++k, isi.length);
    const fs = await ambilFoto(t.id);
    fs.forEach((f, i) => {
      if (f.penuh) { d.addPage(); kotak(t, f, i + 1, fs.length, L, ATAS, W - 2*L, H - ATAS - 14, true); sel = 4; }
      else { if (sel > 3) { d.addPage(); sel = 0; } const th = (H - ATAS - 14 - SELA) / 2; kotak(t, f, i + 1, fs.length, L + (sel % 2) * (LEBAR + SELA), ATAS + (sel > 1 ? th + SELA : 0), LEBAR, th, false); sel++; }
    });
  }
  kaki(d, atur, 'Bukti transaksi ' + B.namaBulan(bulan)); return d.output('blob');
}
window.BukuPDF = {PENUH, keuangan, bpp, bukti, namaTrx, nilaiTrx};
})();
