/* Logika pembukuan. Aturan pajak mengikuti Kalkulator Pajak Revitalisasi SD 2026 (versi 30 Okt 2026).
   File ini tidak menyentuh layar, sehingga bisa diuji dengan: node uji/uji.js */
(function (root) {
'use strict';
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const PAJAK = ['PPN','PPH 4','PPH 21','PPH 22','PPH 23','Pajak Daerah'];
const NAMA_PAJAK = {'PPN':'PPN','PPH 4':'PPh 4 ayat (2)','PPH 21':'PPh 21','PPH 22':'PPh 22','PPH 23':'PPh 23','Pajak Daerah':'Pajak Daerah'};
const BATAS = 2000000;
const TER = {
  A: [[5400000,0],[5650000,.25],[5950000,.5],[6300000,.75],[6750000,1],[7500000,1.25],[8550000,1.5],[9650000,1.75],[10050000,2]],
  B: [[6200000,0],[6500000,.25],[6850000,.5],[7300000,.75],[9200000,1],[10750000,1.5]],
  C: [[6600000,0],[6950000,.25],[7350000,.5],[7800000,.75],[8850000,1],[9800000,1.25],[10950000,1.5]]
};
const PTKP = {'TK/0':'A','TK/1':'A','K/0':'A','TK/2':'B','TK/3':'B','K/1':'B','K/2':'B','K/3':'C'};
const JENIS = {
  terima:   {nama:'Dana bantuan masuk', kode:'TF'},
  tarik:    {nama:'Tarik tunai dari bank', kode:'CEK'},
  barang:   {nama:'Beli barang / operasional', kode:'KW'},
  konsumsi: {nama:'Konsumsi rapat', kode:'NT'},
  upah:     {nama:'Upah tukang / mandor', kode:'KW'},
  honor:    {nama:'Honor P2SP', kode:'KW'},
  jasa:     {nama:'Jasa perencana / pengawas', kode:'KW'},
  sewa:     {nama:'Sewa alat kerja', kode:'KW'},
  setor:    {nama:'Setor pajak', kode:'BPN'},
  setorkas: {nama:'Setor tunai ke bank', kode:'TF'},
  lain:     {nama:'Lainnya (bunga, biaya bank)', kode:'TF'}
};
const angka = n => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const rp = n => (n < 0 ? '-Rp' : 'Rp') + angka(Math.abs(n || 0));
const persen = x => String(x).replace('.', ',') + '%';
const kecil = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : '';
const tglPendek = t => t ? t.slice(8) + '/' + t.slice(5,7) + '/' + t.slice(2,4) : '';
const tglPanjang = t => t ? +t.slice(8) + ' ' + BULAN[+t.slice(5,7) - 1] + ' ' + t.slice(0,4) : '';
const namaBulan = b => BULAN[+b.slice(5,7) - 1] + ' ' + b.slice(0,4);
const akhirBulan = b => b + '-' + String(new Date(Date.UTC(+b.slice(0,4), +b.slice(5,7), 0)).getUTCDate()).padStart(2,'0');
const hari = t => HARI[new Date(t + 'T00:00:00Z').getUTCDay()];
const tambahHari = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0,10);
const bulanBerikut = b => { let y = +b.slice(0,4), m = +b.slice(5,7) + 1; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2,'0'); };

/* Menghitung nilai belanja dan pajak satu transaksi. */
function hitung(t, atur) {
  const negeri = (atur.status || 'negeri') === 'negeri', n = Math.round(+t.nilai || 0), h = {dpp:n, belanja:n, pajak:[], info:'', peringatan:''};
  const tambah = (jenis, nilai, tarif, extra) => h.pajak.push(Object.assign({jenis, nilai:Math.round(nilai), tarif}, extra));
  if (t.jenis === 'barang' || t.jenis === 'sewa') {
    const sewa = t.jenis === 'sewa';
    if (!sewa && t.tempat === 'siplah') {
      h.dpp = Math.round(n / 1.11);
      h.siplahPPh = negeri && h.dpp > BATAS;
      h.info = 'Pajak dipungut SIPLAH. Sekolah tidak memungut dan tidak mencatatnya di BPP.';
      return h;
    }
    const pkp = t.penyedia === 'pkp';
    h.dpp = pkp ? Math.round(n / 1.11) : n;
    const besar = negeri && h.dpp > BATAS, sudah = besar && pkp && !!t.ppnSudah;
    h.ppn = pkp ? n - h.dpp : besar ? Math.round(h.dpp * .11) : 0;
    h.ppnSudah = sudah;
    if (besar && !sudah) tambah('PPN', h.ppn, 11);
    if (sewa) tambah('PPH 23', h.dpp * .02, 2);
    else if (besar) tambah('PPH 22', h.dpp * .015, 1.5);
    h.info = !h.pajak.length ? (pkp && h.ppn ? 'PPN dipungut penyedia (PKP). Sekolah tidak memungut pajak.' : 'Tidak ada pajak yang dipungut sekolah.')
      : sudah ? 'PPN sudah dipungut penyedia. Sekolah hanya memungut ' + (sewa ? 'PPh 23.' : 'PPh 22.')
      : besar && !pkp ? 'Penyedia bukan PKP: PPN 11% ditambahkan di atas nilai nota, sesuai Kalkulator Pajak.' : '';
  } else if (t.jenis === 'jasa') {
    const tarif = t.ska === 'ada' ? 3.5 : 6;
    tambah('PPH 4', n * tarif / 100, tarif, {ket: t.ska === 'ada' ? ' (memiliki SKA)' : ' (tidak memiliki SKA)'});
  } else if (t.jenis === 'honor') {
    const non = t.penerima !== 'pns', tarif = non ? 5 : {I:0, II:0, III:5, IV:15}[t.golongan || 'III'];
    h.dpp = non ? Math.round(n / 2) : n;
    tambah('PPH 21', h.dpp * tarif / 100, tarif, {ket: non ? ' x 50% bruto' : ''});
    if (!tarif) h.info = 'Tarif 0%. Bukti potong tetap dibuat.';
  } else if (t.jenis === 'upah') {
    const hr = Math.round(+t.upahHari || 0), jml = t.periode === 'harian' ? 1 : Math.round(+t.jumlahHari || 0);
    h.dpp = h.belanja = hr * jml; h.hari = jml;
    if (t.periode === 'bulanan') {
      const kat = PTKP[t.ptkp || 'TK/0'], b = TER[kat].find(x => h.dpp <= x[0]);
      if (!b) h.peringatan = 'Upah di luar tabel TER yang tersedia. Lihat PMK 168/2023, lalu isi PPh 21 sendiri.';
      tambah('PPH 21', b ? h.dpp * b[1] / 100 : 0, b ? b[1] : 0, {ter: kat});
    } else {
      if (hr > 450000) h.peringatan = 'Upah lebih dari Rp450.000 per hari tidak memenuhi syarat pekerja harian. Gunakan Bulanan.';
      if (t.periode === 'mingguan' && jml > 7) h.peringatan = 'Mingguan paling banyak 7 hari kerja.';
      tambah('PPH 21', 0, 0, {harian: true});
      h.info = 'Pajak Rp0, asalkan pekerja tidak bekerja lebih dari 20 hari sebulan. Bukti potong tetap dibuat sebanyak hari kerja.';
    }
  } else if (t.jenis === 'konsumsi') {
    h.dpp = Math.round(n / 1.1);
    h.info = 'PBJT 10% dipungut dan disetor penyedia. Sekolah tidak mencatatnya di BPP.';
    if (negeri && h.dpp > BATAS) h.peringatan = 'Konsumsi di atas Rp2 juta tidak diatur di Kalkulator Pajak. Tanyakan pajaknya ke fasilitator.';
  }
  if (t.ubah) h.pajak.forEach(p => { if (t.ubah[p.jenis] != null) { p.nilai = Math.round(t.ubah[p.jenis]); p.manual = true; if (p.jenis === 'PPN') h.ppn = p.nilai; } });
  if ((t.jenis === 'barang' || t.jenis === 'sewa') && t.penyedia !== 'pkp') h.belanja = h.dpp + (h.ppn || 0);
  h.bayar = h.belanja - h.pajak.reduce((a, p) => a + p.nilai, 0);
  return h;
}
const akhiranHari = (t, h) => t.jenis === 'upah' && t.periode !== 'harian' ? ' (' + h.hari + ' hari kerja)' : '';

/* Uraian pajak: gaya BKU dan gaya BPP sedikit berbeda, mengikuti contoh laporan. */
function uraianPajak(t, h, p, bpp) {
  const u = kecil(t.uraian) + akhiranHari(t, h), nm = NAMA_PAJAK[p.jenis], tr = persen(p.tarif);
  if (p.harian && !p.nilai) return 'PPh 21 atas ' + u + ' (pekerja harian, tarif 0%; bukti potong sebanyak ' + h.hari + ' hari kerja)';
  const kata = p.jenis === 'PPN' || p.jenis === 'PPH 22' ? 'Pungutan ' : 'Potongan ';
  if (p.manual) return kata + nm + ' atas ' + u;
  if (bpp) return kata + nm + ' ' + (p.ter ? 'TER ' + p.ter + ' ' : '') + tr + ' x ' + rp(h.dpp) + (p.ter ? ' (upah bulanan, PTKP ' + (t.ptkp || 'TK/0') + ')' : '') + ' atas ' + u;
  if (p.ter) return kata + nm + ' (TER ' + p.ter + ' ' + tr + ') atas ' + u;
  if (p.jenis === 'PPH 22' || p.jenis === 'PPH 23') return kata + nm + ' (' + tr + ') atas ' + u;
  return kata + nm + ' ' + tr + (p.ket || '') + ' atas ' + u;
}
function uraianUtama(t, h) {
  const u = t.uraian;
  if (t.jenis === 'barang' && t.tempat === 'siplah') return u + ' melalui SIPLAH (' + (h.siplahPPh ? 'PPN & PPh 22' : 'PPN') + ' dipungut SIPLAH, tidak dipungut sekolah)';
  if (t.jenis === 'barang' || t.jenis === 'sewa') return u + ' (DPP ' + rp(h.dpp) + (h.ppn ? ' + PPN 11%' + (h.ppnSudah ? ', PPN telah dipungut PKP' : '') + ')' : t.jenis === 'sewa' ? ', tanpa PPN)' : h.pajak.some(p => p.nilai) ? ', tanpa PPN)' : ', tanpa PPN & PPh 22)');
  if (t.jenis === 'jasa') return u + ' (DPP ' + rp(h.dpp) + ')';
  if (t.jenis === 'konsumsi') return u + ' (sudah termasuk PBJT 10%)';
  return u + akhiranHari(t, h);
}
const urut = a => a.slice().sort((x, y) => x.tgl < y.tgl ? -1 : x.tgl > y.tgl ? 1 : (x.urut || 0) - (y.urut || 0));
const uraianSetor = (s, peta, atur) => {
  const r = peta[s.ref];
  return 'Setor ' + NAMA_PAJAK[s.pajak] + (r ? ' atas ' + kecil(r.uraian) + akhiranHari(r, hitung(r, atur)) : ' yang belum disetor dari bulan sebelumnya');
};

/* Mengubah transaksi menjadi baris buku. */
function baris(trx, atur) {
  const peta = Object.fromEntries(trx.map(t => [t.id, t])), out = [], pjk = [];
  for (const t of urut(trx)) {
    const add = (uraian, masuk, keluar, kas) => out.push({tgl:t.tgl, uraian, bukti:t.noBukti || '', masuk, keluar, kas, id:t.id});
    const kas = t.kas === 'tunai' ? 'tunai' : 'bank';
    if (t.jenis === 'terima') add(t.uraian, t.nilai, 0, 'bank');
    else if (t.jenis === 'tarik') { add('Penarikan tunai dari rekening bank', 0, t.nilai, 'bank'); add('Penerimaan kas tunai dari penarikan rekening bank', t.nilai, 0, 'tunai'); }
    else if (t.jenis === 'setorkas') { add('Penyetoran kas tunai ke rekening bank', 0, t.nilai, 'tunai'); add('Penerimaan bank dari penyetoran kas tunai', t.nilai, 0, 'bank'); }
    else if (t.jenis === 'lain') add(t.uraian, t.arah === 'masuk' ? t.nilai : 0, t.arah === 'masuk' ? 0 : t.nilai, kas);
    else if (t.jenis === 'setor') {
      const u = uraianSetor(t, peta, atur);
      add(u, 0, t.nilai, kas);
      pjk.push({tgl:t.tgl, uraian:u, bukti:t.noBukti || '', jenisBukti: t.pajak === 'Pajak Daerah' ? 'NTPD' : 'NTPN', noPajak:t.ntpn || '', pajak:t.pajak, masuk:0, keluar:t.nilai, id:t.id});
      if (t.adm) add('Biaya administrasi ' + kecil(u), 0, t.adm, kas);
    } else {
      const h = hitung(t, atur);
      add(uraianUtama(t, h), 0, h.belanja, kas);
      h.pajak.forEach(p => {
        if (p.nilai) add(uraianPajak(t, h, p, false), p.nilai, 0, kas);
        if (p.manual && !p.nilai) return;
        pjk.push({tgl:t.tgl, uraian:uraianPajak(t, h, p, true), bukti:t.noBukti || '', jenisBukti: p.jenis === 'PPN' ? 'Faktur Pajak' : p.jenis === 'PPH 22' ? 'Bukti Pungut' : 'Bukti Potong', noPajak:(t.noPajak || {})[p.jenis] || '', pajak:p.jenis, masuk:p.nilai, keluar:0, id:t.id});
      });
      if (t.adm && kas === 'bank') add('Biaya administrasi transfer bank atas ' + kecil(t.uraian) + akhiranHari(t, h), 0, t.adm, 'bank');
    }
  }
  return {kas:out, pajak:pjk};
}
function daftarBulan(trx, atur, sampai) {
  const a = trx.map(t => t.tgl.slice(0,7)); if (atur.awal && atur.awal.bulan) a.push(atur.awal.bulan);
  if (sampai) a.push(sampai);
  if (!a.length) return [];
  a.sort(); const r = []; for (let b = a[0]; b <= a[a.length-1] && r.length < 120; b = bulanBerikut(b)) r.push(b);
  return r;
}
const berjalan = rows => { let s = 0; return rows.map(r => { s += (r.masuk || 0) - (r.keluar || 0); return Object.assign({}, r, {saldo:s}); }); };
const jumlah = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);

/* Menyusun BKU, BB, BPKT, dan BPP satu bulan, lengkap dengan saldo awal. */
function susun(trx, atur, bulan) {
  const b = baris(trx, atur), aw = atur.awal || {}, awal1 = daftarBulan(trx, atur)[0] || bulan;
  const adaAwal = !!(aw.bank || aw.tunai || PAJAK.some(p => (aw.pajak || {})[p]));
  const lalu = r => r.tgl.slice(0,7) < bulan, kini = r => r.tgl.slice(0,7) === bulan, tgl1 = bulan + '-01';
  const pertama = bulan <= awal1 && !adaAwal;
  const buku = (saring, mula) => {
    const s0 = (mula || 0) + b.kas.filter(r => saring(r) && lalu(r)).reduce((a, r) => a + r.masuk - r.keluar, 0);
    const rows = b.kas.filter(r => saring(r) && kini(r));
    if (!pertama) rows.unshift({tgl:tgl1, uraian:'Saldo awal (saldo akhir bulan sebelumnya)', bukti:'-', masuk:s0, keluar:0, awal:true});
    const j = berjalan(rows); return {rows:j, masuk:jumlah(j,'masuk'), keluar:jumlah(j,'keluar'), saldo:jumlah(j,'masuk') - jumlah(j,'keluar')};
  };
  const bkt = b.pajak.filter(kini);
  if (!pertama) bkt.unshift(...PAJAK.map(p => ({tgl:tgl1, uraian:'Saldo awal ' + p + ' belum disetor dari bulan sebelumnya', bukti:'-', jenisBukti:'-', noPajak:'-', pajak:p, awal:true, keluar:0,
    masuk:((aw.pajak || {})[p] || 0) + b.pajak.filter(r => r.pajak === p && lalu(r)).reduce((a, r) => a + r.masuk - r.keluar, 0)})));
  const pj = berjalan(bkt);
  const bank = buku(r => r.kas === 'bank', aw.bank), tunai = buku(r => r.kas === 'tunai', aw.tunai), bku = buku(() => true, (aw.bank || 0) + (aw.tunai || 0));
  return {bulan, bku, bb:bank, bpkt:tunai, bpp:{rows:pj, masuk:jumlah(pj,'masuk'), keluar:jumlah(pj,'keluar'), saldo:jumlah(pj,'masuk') - jumlah(pj,'keluar')}, beda:bku.saldo - bank.saldo - tunai.saldo};
}

/* Pajak yang sudah dipungut tetapi belum disetor. */
function pajakTerutang(trx, atur) {
  const out = [], negeri = (atur.status || 'negeri') === 'negeri';
  const sudah = (ref, p) => trx.filter(t => t.jenis === 'setor' && t.ref === ref && t.pajak === p).reduce((a, t) => a + t.nilai, 0);
  PAJAK.forEach(p => { const n = ((atur.awal || {}).pajak || {})[p] || 0, s = n - sudah('awal', p); if (s > 0) out.push({ref:'awal', pajak:p, sisa:s, tgl:(atur.awal.bulan || '2026-07') + '-01', uraian:'Saldo awal aplikasi', batas:(atur.awal.bulan || '2026-07') + '-07', kas:'bank'}); });
  urut(trx).forEach(t => { if (!JENIS[t.jenis] || ['terima','tarik','setor','setorkas','lain'].includes(t.jenis)) return;
    hitung(t, atur).pajak.forEach(p => { const s = p.nilai - sudah(t.id, p.jenis);
      if (s > 0) out.push({ref:t.id, pajak:p.jenis, sisa:s, tgl:t.tgl, uraian:t.uraian, bukti:t.noBukti, kas:t.kas, batas: negeri ? tambahHari(t.tgl, 7) : bulanBerikut(t.tgl.slice(0,7)) + '-15'}); }); });
  return out;
}
function kodeBawaan(t, atur) {
  if (t.jenis === 'barang') return t.tempat === 'siplah' ? 'SPL' : hitung(t, atur).pajak.length ? 'KW' : 'NT';
  if (t.jenis === 'setor' && t.pajak === 'Pajak Daerah') return 'BPD';
  return (JENIS[t.jenis] || {}).kode || 'KW';
}
function nomorBerikut(trx, kode, bulan, kecuali) {
  const aw = kode + '-' + bulan.slice(5,7) + '-';
  const max = trx.reduce((m, t) => t.id !== kecuali && t.tgl.slice(0,7) === bulan && (t.noBukti || '').startsWith(aw) ? Math.max(m, parseInt(t.noBukti.slice(aw.length), 10) || 0) : m, 0);
  return aw + String(max + 1).padStart(3,'0');
}
/* Mengurutkan ulang nomor bukti satu bulan menurut tanggal. Mengembalikan daftar perubahan. */
function urutkanNomor(trx, bulan) {
  const c = {}, ubah = [];
  urut(trx).filter(t => t.tgl.slice(0,7) === bulan).forEach(t => { const m = /^([A-Z]+)-\d\d-\d+$/.exec(t.noBukti || ''); if (!m) return;
    c[m[1]] = (c[m[1]] || 0) + 1; const no = m[1] + '-' + bulan.slice(5,7) + '-' + String(c[m[1]]).padStart(3,'0'); if (no !== t.noBukti) ubah.push({id:t.id, lama:t.noBukti, baru:no}); });
  return ubah;
}
/* Pemeriksaan sebelum tutup buku. */
function periksa(trx, atur, bulan, jumlahFoto, hariIni) {
  const isi = urut(trx).filter(t => t.tgl.slice(0,7) === bulan), m = [], no = {};
  const s = susun(trx, atur, bulan);
  isi.forEach(t => {
    const nm = (t.noBukti || 'Tanpa nomor') + ' · ';
    if (!t.noBukti) m.push({id:t.id, teks:nm + 'nomor bukti kosong'});
    else if (no[t.noBukti]) m.push({id:t.id, teks:nm + 'nomor bukti dipakai dua kali'});
    no[t.noBukti] = 1;
    if (!(jumlahFoto[t.id] > 0)) m.push({id:t.id, teks:nm + 'belum ada foto bukti'});
    if (t.jenis === 'setor') { if (!t.ntpn) m.push({id:t.id, teks:nm + 'NTPN belum diisi'}); }
    else if (['barang','sewa','jasa','honor','upah'].includes(t.jenis)) hitung(t, atur).pajak.forEach(p => { if (!(p.manual && !p.nilai) && !(t.noPajak || {})[p.jenis]) m.push({id:t.id, teks:nm + 'nomor ' + (p.jenis === 'PPN' ? 'faktur pajak' : 'bukti ' + NAMA_PAJAK[p.jenis]) + ' belum diisi'}); });
  });
  [['bb','bank'],['bpkt','kas tunai']].forEach(([k, n]) => { const r = s[k].rows.find((x, i, a) => x.saldo < 0 && (!a[i+1] || a[i+1].id !== x.id)); if (r) m.push({id:r.id, berat:true, teks:'Saldo ' + n + ' minus sejak ' + tglPendek(r.tgl) + '. Ada pemasukan yang belum dicatat atau tanggal yang salah.'}); });
  pajakTerutang(trx, atur).forEach(p => { if (hariIni && p.batas < hariIni && p.tgl.slice(0,7) <= bulan) m.push({id:p.ref === 'awal' ? null : p.ref, pajak:true, berat:true, teks:NAMA_PAJAK[p.pajak] + ' ' + rp(p.sisa) + ' (' + (p.bukti || 'saldo awal') + ') lewat batas setor ' + tglPendek(p.batas)}); });
  return m;
}
const API = {BULAN, PAJAK, NAMA_PAJAK, JENIS, PTKP, angka, rp, persen, kecil, tglPendek, tglPanjang, namaBulan, akhirBulan, hari, hitung, baris, susun, urut, daftarBulan, pajakTerutang, kodeBawaan, nomorBerikut, urutkanNomor, periksa, uraianUtama, uraianSetor, bulanBerikut};
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Buku = API;
})(this);
