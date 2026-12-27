/* Membuat kunci.js dari daftar rahasia. Pemakaian: node alat/buat-kunci.js /jalur/luar-repo/rahasia.json
   Isi rahasia.json: {"kontak":{"nama":"...","wa":"62...","email":"..."},"daftar":[{"kode":"ABCD-2345","peran":"sekolah","nama":"...","npsn":"..."}]}
   JANGAN menyimpan rahasia.json di repo ini, karena repo ini publik. */
const fs = require('fs'), path = require('path'), {webcrypto:c} = require('crypto'), hex = b => Buffer.from(b).toString('hex'), PUTARAN = 300000;
(async () => {
  const sumber = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), d = sumber.daftar, kontak = sumber.kontak || null, isi = [], tujuan = path.join(__dirname, '../kunci.js');
  /* Garam lama dipakai lagi supaya sekolah yang kodenya tetap tidak perlu memasukkan kode ulang. */
  const lama = fs.existsSync(tujuan) && /"garam": "([0-9a-f]{32})"/.exec(fs.readFileSync(tujuan, 'utf8')), garam = lama ? new Uint8Array(Buffer.from(lama[1], 'hex')) : c.getRandomValues(new Uint8Array(16));
  for (const x of d) { const kode = x.kode.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (kode.length < 8) throw new Error('Kode terlalu pendek');
    const p = await c.subtle.importKey('raw', Buffer.from(kode), 'PBKDF2', false, ['deriveBits']), bit = await c.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:garam, iterations:PUTARAN}, p, 256), k = await c.subtle.importKey('raw', bit, 'AES-GCM', false, ['encrypt']), iv = c.getRandomValues(new Uint8Array(12));
    /* Diratakan panjangnya supaya nama sekolah tidak bisa ditebak dari ukuran. */
    const teks = JSON.stringify({peran:x.peran, nama:x.nama || '', npsn:x.npsn || '', kontak, ...(x.peran === 'fasilitator' ? {sekolah:d.filter(y => y.peran === 'sekolah').map(y => ({nama:y.nama, npsn:y.npsn}))} : {})}).padEnd(1200);
    isi.push(hex(iv) + hex(await c.subtle.encrypt({name:'AES-GCM', iv}, k, Buffer.from(teks)))); }
  fs.writeFileSync(tujuan, '/* Dibuat oleh alat/buat-kunci.js. Kode akses tidak tertulis di sini. */\nwindow.KUNCI = ' + JSON.stringify({putaran:PUTARAN, garam:hex(garam), isi:isi.sort()}, null, 1) + ';\n');
  console.log(isi.length + ' kunci ditulis.');
})();
