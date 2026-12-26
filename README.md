# Buku Revitalisasi

Aplikasi pembantu buku keuangan Program Revitalisasi SD 2026. Bendahara mencatat transaksi sekali dan memfoto notanya, lalu BKU, BB, BPKT, dan BPP tersusun sendiri dan bisa dijadikan PDF.

Alamat: https://muhazlan.github.io/Buku-Revitalisasi/

## Data sekolah
Semua catatan dan foto tersimpan di perangkat pemakai (IndexedDB), tidak dikirim ke mana pun. **Jangan mengunggah nota, rekening koran, atau file cadangan ke repo ini, karena repo ini publik.**

## Aturan pajak
Mengikuti Kalkulator Pajak Revitalisasi SD 2026 (30 Okt 2026). BPP memakai format Alternatif 1. Nilai pajak tetap harus diperiksa bendahara.

## Kode akses
Aplikasi meminta kode saat pertama dibuka. `kunci.js` hanya berisi data tersandi, tanpa kode dan tanpa daftar sekolah. Untuk mengganti kode, jalankan `node alat/buat-kunci.js /luar-repo/rahasia.json`, lalu naikkan versi di `sw.js`. Hanya sekolah yang kodenya berubah yang diminta kode lagi, asalkan kode sekolah lain di daftar itu tetap sama.

Kode ini mencegah pemakaian sembarangan, bukan pengamanan penuh, karena kode programnya publik.

## Mengubah aplikasi
1. Ubah filenya. Perhitungan ada di `buku.js`, tampilan di `app.js` dan `gaya.css`, PDF di `pdf.js`, pratinjau PDF di `lihat.js`.
2. Jalankan `node uji/uji.js`. Saldonya dibandingkan dengan contoh laporan sekolah negeri.
3. Naikkan angka versi di baris `SIMPAN` pada `sw.js` (misalnya v2 menjadi v3). Tanpa ini, HP sekolah tetap memakai versi lama.

PDF dibuat dengan jsPDF dan jsPDF-AutoTable (lisensi MIT). Pratinjau memakai PDF.js (Apache 2.0) dan huruf Liberation Sans.
