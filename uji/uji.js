/* Uji: node uji/uji.js  -  saldo harus sama dengan Contoh Laporan Sekolah Negeri (30 Okt 2026). */
const assert = require('assert'), B = require('../buku.js'), C = require('../contoh.js');
const acuan = {'2026-07':[278032500,254385500,23647000,7385000,6085000,1300000],'2026-08':[268269000,236877000,31392000,1365000,1365000,0],'2026-09':[383451000,347259000,36192000,912500,262500,650000]};
for (const [b, v] of Object.entries(acuan)) { const s = B.susun(C.trx, C.atur, b); assert.deepStrictEqual([s.bku.saldo, s.bb.saldo, s.bpkt.saldo, s.bpp.masuk, s.bpp.keluar, s.bpp.saldo, s.beda], [...v, 0], b); }
const H = (o, st) => B.hitung(o, {status:st || 'negeri'}), P = h => Object.fromEntries(h.pajak.map(p => [p.jenis, p.nilai]));
let h = H({jenis:'barang',penyedia:'non',nilai:10000000}); assert.deepStrictEqual([P(h), h.belanja, h.bayar], [{PPN:1100000,'PPH 22':150000}, 11100000, 9850000]);
h = H({jenis:'barang',penyedia:'pkp',ppnSudah:true,nilai:11100000}); assert.deepStrictEqual([P(h), h.bayar], [{'PPH 22':150000}, 10950000]);
h = H({jenis:'barang',penyedia:'pkp',nilai:2220000}); assert.deepStrictEqual(P(h), {});
h = H({jenis:'barang',penyedia:'pkp',nilai:11100000}, 'swasta'); assert.deepStrictEqual([P(h), h.bayar], [{}, 11100000]);
h = H({jenis:'sewa',penyedia:'non',nilai:1000000}); assert.deepStrictEqual([P(h), h.bayar], [{'PPH 23':20000}, 980000]);
assert.deepStrictEqual(P(H({jenis:'honor',penerima:'pns',golongan:'IV',nilai:1000000})), {'PPH 21':150000});
assert.deepStrictEqual(P(H({jenis:'upah',periode:'bulanan',ptkp:'K/3',upahHari:300000,jumlahHari:26})), {'PPH 21':58500});
assert.strictEqual(B.pajakTerutang(C.trx, C.atur).reduce((a, x) => a + x.sisa, 0), 650000);
assert.strictEqual(B.nomorBerikut(C.trx, 'KW', '2026-07'), 'KW-07-006'); assert.deepStrictEqual(B.urutkanNomor(C.trx, '2026-07'), []);
const awal = {status:'negeri', awal:{bulan:'2026-12', bank:5000000, tunai:1000000, pajak:{PPN:200000}}}, tx = [{id:'a',jenis:'setor',ref:'awal',pajak:'PPN',nilai:200000,tgl:'2026-12-03',kas:'bank',noBukti:'BPN-12-001'}], s = B.susun(tx, awal, '2026-12');
assert.deepStrictEqual([s.bku.saldo, s.bb.saldo, s.bpkt.saldo, s.bpp.saldo, s.beda], [5800000, 4800000, 1000000, 0, 0]);
console.log('Semua uji lulus.');
