# Panduan Playtest — "Surat dari M"

Panduan ini untuk tim pengembang yang menguji game bersama pemain baru
(teman sekelas, keluarga, atau dosen). Satu sesi butuh sekitar **30–40 menit**
per pemain: 20–25 menit bermain dan 10 menit wawancara singkat.

---

## 1. Tujuan

Kita ingin tahu:

1. Apakah pemain **paham harus ke mana** tanpa dibantu (kompas, hint, Mika berjalan di depan)?
2. Apakah **kecepatan jalan dan lari terasa pas**? Jalan dibuat sama cepat dengan Mika
   (1,35 m/dtk), lari dengan tahan Shift (4 m/dtk).
3. Apakah **pilihan dialog terasa berarti** dan ending terasa adil?
4. Apakah **minigame** terlalu mudah atau terlalu sulit?
5. Apakah ada **bug**: karakter tembus dinding, dialog macet, tombol tidak merespons,
   atau patah-patah (FPS rendah)?
6. Apakah **misi sampingan** ditemukan dan dipahami tanpa dijelaskan: titipan teman lewat
   HP (H), memberi ikan ke Oyen, dan papan **"Siapa M?"** di Buku Harian?
7. Apakah game **lancar di perangkat sungguhan** (laptop kampus, ponsel menengah)?
   Lihat bagian 4b.

## 2. Persiapan

| Hal | Keterangan |
|---|---|
| Perangkat | Minimal 1 laptop. Kalau bisa, tambah 1 ponsel atau tablet untuk menguji kontrol sentuh. |
| Versi game | Hasil `npm run build` lalu `npm run preview`, atau versi online bila sudah di-deploy. |
| Browser | Chrome atau Edge terbaru. Gunakan jendela **Incognito/InPrivate** supaya data simpanan bersih. |
| Suara | Headphone. Suara bel, langkah, dan suasana adalah bagian dari pengalaman. |
| Pengaturan | Biarkan default. Bila laptop terasa berat, aktifkan **Pengaturan → Tampilkan FPS**. Pojok kanan bawah menampilkan `FPS · frame terlambat (ms) · draw call · segitiga · tingkat grafis` (hijau ≥ 50, kuning 30–49, merah < 30). **Pengaturan → Playtest → Log playtest lokal** menyala secara default (lihat bagian 7). |
| Lembar catatan | Cetak atau salin bagian 4 dan 5 di bawah, satu lembar per pemain. |

**Jangan** jelaskan alur cerita, letak barang, atau kode gembok sebelum bermain.
Cukup katakan: *"Ini game cerita pendek. Mainkan seperti biasa, dan tolong
ucapkan apa yang kamu pikirkan sambil bermain."*

## 3. Prosedur sesi

1. **Perkenalan (2 menit).** Jelaskan bahwa yang diuji adalah game-nya, bukan pemainnya.
   Tidak ada jawaban salah.
2. **Bermain (20–25 menit).**
   - Minta pemain berpikir keras (*think-aloud*): "Sekarang aku mau ke…", "Ini maksudnya apa ya?".
   - Pengamat **tidak membantu**. Kalau pemain benar-benar macet lebih dari 2 menit,
     berikan petunjuk sekecil mungkin dan catat di lembar observasi.
   - Catat waktu di awal tiap babak (jam dinding atau stopwatch).
3. **Setelah tamat.** Di layar ending, minta pemain menekan **📋 Salin ringkasan**,
   lalu tempel ke catatan (lihat bagian 6).
4. **Wawancara (10 menit).** Gunakan pertanyaan di bagian 5.
5. **Opsional (5 menit).** Buka **Mode Minigame** dari layar judul dan minta pemain mencoba
   minigame yang tadi terasa paling sulit. Catat rekornya.
6. **Opsional (5 menit).** Setelah tamat sekali, tombol **🌳 Jalan-jalan Sore** muncul di
   layar judul. Minta pemain berjalan bebas keluar lewat pintu ujung lorong dan
   mengelilingi halaman. Catat apakah ada tempat yang terasa kosong, janggal, atau
   bisa ditembus. Bila pemain sudah mendapat Best End atau True End, tersedia juga
   **💗 Jalan-jalan bersama Mika**: Mika ikut berjalan di belakang, dan foto (P) yang
   memuat Mika di enam tempat mengisi **Album Kenaikan Kelas** (Galeri → Foto). Catat
   apakah Mika tertinggal, menghalangi jalan, atau muncul di tempat aneh.
7. **Unduh log.** Di akhir sesi: **Pengaturan → Playtest → Data log → ⬇ CSV** (bagian 7).

## 4. Lembar observasi

**Pemain:** ______  **Perangkat:** laptop / ponsel / tablet  **Browser:** ______
**Pernah main game 3D first-person?** sering / kadang / tidak pernah

| Bagian | Jam mulai | Bingung? (di mana) | Pakai lari (Shift)? | Catatan / bug |
|---|---|---|---|---|
| Babak 1 — kelas, catatan, Engklek | | | | |
| Babak 2 — ikuti Mika ke lorong, SOS | | | | |
| Kelas kosong & kantin (opsional) — kenangan, Rara, congklak, petunjuk gembok, piket, Oyen | | | | |
| Babak 3 — petak umpet (opsional), ke ujung lorong | | | | |
| Babak 4 — gembok | | | | |
| Babak 5 — labirin pagar tanaman 3D | | | | |
| Epilog — taman | | | | |

Tandai juga bila terjadi:

- [ ] Pemain berjalan **mendahului** Mika lalu menunggu lama
- [ ] Pemain **tertinggal jauh** dari Mika
- [ ] Pemain **tersangkut** di antara meja kelas (tulis kelas & lorong mana: tengah, antar-kolom, antar-baris, tepi jendela)
- [ ] Pemain tidak sadar bisa **berlari** (tahan Shift / dorong joystick ke tepi)
- [ ] Pemain membuka **Riwayat Dialog** (L) untuk mencari petunjuk gembok
- [ ] Muncul toast **"Waktu terus berjalan…"** (pemain terlambat)
- [ ] Pemain menemukan **kantin**
- [ ] Pemain bermain **congklak** dengan Rara (menang / kalah / berhenti)
- [ ] Pemain melihat **Oyen** di teras dari jendela XI-B, atau mengelusnya di lorong
- [ ] Pemain membuka **Denah** (M) — untuk apa? (mencari kelas, petunjuk, Mika)
- [ ] Pemain menemukan **surat bersegel** (pintu berpendar pink)
- [ ] Pemain mencoba **kamera orang ketiga** (V / 🎥) — berapa lama dipakai?
- [ ] Pemain berkomentar soal **jendela, jam dinding, atau papan tulis** (tulis yang mana)
- [ ] Pemain **mengintip lewat jendela lorong** ke dalam kelas XI-C / XI-D, atau berkomentar bahwa pemandangan tiap jendela berbeda
- [ ] Ada jendela yang terasa **janggal** (menembus tembok, pemandangan tidak cocok arahnya) — tulis lokasinya
- [ ] Pemain tertawa, tersenyum, atau berkomentar soal Mika (tulis momennya)
- [ ] Pemain berkomentar soal **suara** (langkah, gumaman rapat OSIS, suara lapangan dekat jendela, suara ketik dialog)
- [ ] Pemain berkomentar soal **suara bicara tokoh** (gumaman bersuku kata saat teks muncul) — membantu, lucu, atau mengganggu?
- [ ] Pemain mendengar **pengumuman Pak Darto** dari pengeras suara dan bereaksi (mis. ke gerbang sebelum dikunci)
- [ ] Pemain **menyapa siswa lain** di kelas yang masih ramai (piket XI-A, rapat OSIS XI-C, ekskul musik XI-E)
- [ ] Pemain membuka **HP (H)** setelah bergetar — titipan mana yang diselesaikan?
      Nadia (foto mading OSIS) ☐ · Sinta (matikan lampu XI-A) ☐ · Rara (surat untuk Bagas) ☐ / ditolak ☐
- [ ] Pemain **meminta ikan ke Bu Sri** di kantin lalu memberikannya ke Oyen, dan Oyen mengikuti
- [ ] Pemain membuka **Buku Harian → "Siapa M?"** dan menebak: Mika ☐ · Rara ☐ · belum yakin ☐ — di babak mana?
- [ ] Pemain memperhatikan Mika **saat menunggu** (melihat HP, merapikan rambut, meregang, menoleh) atau **tersipu** saat terus ditatap
- [ ] Pemain berkomentar soal **seragam batik** Mika (hari Kamis) atau **kardigan** saat sore hujan
- [ ] Pemain berkomentar soal **tampilan siswa lain** (avatar VRoid) — terasa pas di sekolah atau terlalu "fantasi"?
- [ ] Pilihan penting tampil dengan **bilah sinematik** (atas-bawah layar) — pemain menyadarinya?
- [ ] Game terasa patah-patah (FPS: ____ , ms: ____ , draw call: ____ )

## 4b. Uji perangkat (performa)

Lakukan sekali per perangkat, terpisah dari sesi pemain (±5 menit). Nyalakan
**Pengaturan → Tampilkan FPS**, biarkan tingkat grafis memilih sendiri, lalu berdiri
±10 detik di tiap tempat dan catat angka di pojok kanan bawah.

**Perangkat:** ______ **Browser:** ______ **Grafis otomatis:** rendah / sedang / tinggi

| Tempat | FPS | ms (terlambat) | draw call | Catatan (panas, kipas, patah-patah) |
|---|---|---|---|---|
| Kelas XI-B (awal Babak 1) | | | | |
| Lorong, menghadap ujung | | | | |
| Kantin | | | | |
| Halaman — lapangan (Jalan-jalan Sore) | | | | |
| Taman epilog | | | | |

Bila FPS < 30 terus-menerus, game menurunkan grafis sendiri (Pengaturan → *Grafis
adaptif*). Catat tingkat akhirnya. Log playtest (bagian 7) juga menyimpan
contoh FPS berkala beserta babak & zonanya.

## 5. Pertanyaan setelah bermain

Skala 1–5 (1 = sangat tidak setuju, 5 = sangat setuju):

| No | Pernyataan | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| 1 | Aku selalu tahu harus ke mana berikutnya. | | | | | |
| 2 | Kecepatan **berjalan** terasa nyaman dan pas dengan langkah Mika. | | | | | |
| 3 | **Berlari** berguna saat aku ingin cepat sampai. | | | | | |
| 4 | Mika terasa hidup (berdiri, berjalan, melambai, berekspresi). | | | | | |
| 4b | Aku merasa benar-benar menjadi Cuking (tangan, tubuh, bayangan, kamera orang ketiga). | | | | | |
| 4c | Sekolahnya terasa nyata (cahaya sore, jendela, dekorasi lorong, taman). | | | | | |
| 4d | Pemandangan dari jendela masuk akal: jendela ke luar memperlihatkan halaman, jendela lorong memperlihatkan isi kelas. | | | | | |
| 5 | Pilihan jawabanku terasa memengaruhi cerita. | | | | | |
| 6 | Tingkat kesulitan minigame pas. | | | | | |
| 7 | Endingnya memuaskan. | | | | | |
| 8 | Aku ingin memainkan ulang untuk ending lain. | | | | | |
| 8b | Mencari petunjuk gembok di sekolah (mading, kalender, jam, Rara) terasa seru. | | | | | |
| 8c | Labirin 3D tidak terlalu membingungkan (panggilan Mika & bantuan kelopak bunga membantu). | | | | | |
| 8d | Denah (M) membantuku tahu posisi kelas & petunjuk. | | | | | |
| 8e | (Bila dicoba) Jalan-jalan Sore di halaman terasa menyenangkan, tidak ada tempat yang janggal. | | | | | |
| 8f | Titipan teman lewat HP jelas tujuannya dan terasa seperti kehidupan sekolah sungguhan. | | | | | |
| 8g | Papan "Siapa M?" membuatku menebak-nebak sebelum jawabannya terungkap. | | | | | |
| 8h | Suara bicara tokoh membuat dialog lebih hidup (bukan mengganggu). | | | | | |
| 8i | Sekolah terasa berpenghuni (siswa lain, pengumuman, Oyen). | | | | | |
| 8j | (Bila dicoba) Jalan-jalan bersama Mika & mengisi album terasa menyenangkan. | | | | | |

Pertanyaan terbuka:

1. Bagian mana yang paling kamu suka? Mengapa?
2. Kapan kamu merasa bingung atau bosan?
3. Minigame mana yang paling sulit atau paling tidak jelas aturannya?
4. Menurutmu siapa Mika, dan apa maksud ending yang kamu dapat?
5. Kalau boleh mengubah satu hal, apa itu?

## 6. Ringkasan permainan otomatis

Di layar ending ada tombol **📋 Salin ringkasan**. Isinya disalin ke clipboard, misalnya:

```
Surat dari M — ringkasan permainan
Ending: Secret End
Poin afeksi: 95
Waktu bermain: 21:40
Pilihan: hangat 4 · netral 0 · dingin 0
Minigame: Engklek ✓ · SOS ✗ · Gembok ✓ · Labirin ✓
Kenangan: 2/4 · Surat rahasia: ✓
Terlambat di: B2
Pencapaian baru: Kaki Lincah, Jam Istirahat, Pembaca Surat
Perangkat: mouse/keyboard · Grafis: tinggi · Bahasa: id
Tanggal: 22/12/2026, 10.15.00
```

Tempel ringkasan ini di bawah lembar observasi pemain yang sama. Dengan begitu
data tiap sesi bisa dibandingkan, misalnya berapa lama rata-rata pemain bermain,
babak mana yang sering membuat terlambat, dan minigame mana yang paling sering kalah.

> Kalau browser menolak akses clipboard, ringkasan tetap disalin lewat cara
> cadangan. Bila tetap gagal, foto layar ending.

## 7. Log playtest lokal

Game mencatat peristiwa penting ke `localStorage` perangkat itu sendiri (tidak
dikirim ke mana pun): mulai sesi (baru / lanjut / pilih babak / jalan-jalan,
perangkat, grafis, bahasa), masuk babak, setiap pilihan jawaban, hasil minigame,
terlambat, ending, sudut halaman yang didatangi saat Jalan-jalan Sore, dan
contoh FPS berkala (rata-rata & minimum, beserta babak & zona).

- **Unduh:** Pengaturan → Playtest → Data log → **⬇ CSV** (untuk spreadsheet)
  atau **⬇ JSON**. Kolom CSV: `waktu, sesi, detik, jenis, data`.
- **Bersihkan sebelum pemain berikutnya:** tombol **🗑 Hapus** di baris yang sama
  (atau pakai jendela Incognito baru).
- **Matikan** bila tidak diperlukan: saklar *Log playtest lokal*.
- Batas 3000 catatan; catatan tertua dibuang lebih dulu.

Simpan berkas CSV dengan nama pemain/kode sesi, lalu lampirkan bersama
ringkasan permainan (bagian 6) dan lembar observasi.

## 8. Setelah semua sesi

1. Rekap skor skala 1–5 (rata-rata per pernyataan).
2. Kelompokkan masalah yang sama dari beberapa pemain. Masalah yang dialami
   **2 pemain atau lebih** didahulukan.
3. Untuk tiap bug, tulis langkah mengulanginya. Bila memungkinkan, tambahkan
   pengecekannya ke tes otomatis di `tests/suites/` lalu jalankan `npm test`.
   Setelah mengubah tampilan, jalankan juga `npm test -- regresi` (regresi visual:
   enam sudut pandang dibandingkan dengan `tests/visual-baseline/`). Bila perubahannya
   memang disengaja, perbarui acuannya: `UPDATE_VISUAL=1 npm test -- regresi`.
4. Ubah angka penyeimbang bila perlu:
   - ambang ending: `RULES` di `src/state.js`
   - kecepatan jalan/lari: `MIKA_WALK_SPEED` di `src/npc.js` dan `RUN_SPEED` di `src/player.js`
   - lamanya jam cerita: `REAL_SECONDS_PER_MINUTE` dan `CHAPTER_CLOCK` di `src/flow.js`
   - waktu minigame: konstanta di awal tiap `src/minigame-*.js`
