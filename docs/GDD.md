# Game Design Document — Fall in Love: "Surat dari M"

Dokumen ini menggambarkan **keadaan akhir** game: apa yang dimainkan, aturan
yang berlaku, dan bagaimana sistemnya disusun. Detail teknis per file ada di
[README](../README.md); panduan uji coba bersama pemain ada di
[playtest.md](playtest.md) dan [kuesioner.md](kuesioner.md).

---

## 1. Ringkasan

| Hal | Isi |
|---|---|
| Judul | Fall in Love — "Surat dari M" |
| Genre | Petualangan romantis 3D orang pertama (dating-sim + puzzle ringan) |
| Platform | Browser desktop (mouse/keyboard, gamepad) dan layar sentuh (ponsel/tablet; layar penuh & mendatar sejak sentuhan pertama, bisa dipasang di layar utama) |
| Durasi | ±20–25 menit sekali tamat; 5 ending mendorong main ulang (New Game+) |
| Bahasa | Indonesia dan English |
| Target pemain | Remaja–dewasa muda yang suka cerita pendek, visual novel, dan game santai |
| Teknologi | JavaScript murni, Three.js r0.169, @pixiv/three-vrm 3.5, Vite 5 |
| Aset | 3 model VRoid contoh resmi (Mika, Cuking, Rara) + 14 avatar sampel VRoid untuk siswa lain, dan 10 rekaman langkah kaki CC0 (Kenney). Selain itu, tekstur, animasi, musik, dan efek suara dibuat lewat kode (canvas, animator per tulang, Web Audio) — tidak ada motion capture |

**Premis.** Hari terakhir sebelum kenaikan kelas. Di meja Cuking ada catatan
bertanda satu huruf: **M**. Sampai bel terakhir pukul 15.00, Cuking mengikuti
jejak itu bersama Mika, teman sekelasnya, dari kelas, lorong, ujung lorong,
labirin pagar tanaman, sampai taman belakang.

## 2. Pilar desain

1. **Sore yang terasa nyata.** Cahaya, langit, jam dinding, papan tulis, suara,
   dan kegiatan kelas lain mengikuti jam cerita 13.30 → 15.00.
2. **Mika yang hidup.** Ia berjalan sendiri, menunggu, berceletuk, bereaksi pada
   pilihanmu, dan berjalan selangkah dengan pemain (kecepatan jalan pemain sama
   dengan Mika).
3. **Pilihan yang berarti tetapi lembut.** Empat pilihan penting dan poin afeksi
   menentukan ending; tidak ada "game over".
4. **Sekolah yang masuk akal.** Denah gedung menentukan letak jendela; setiap
   jendela adalah lubang nyata yang memperlihatkan dunia 3D di baliknya.
5. **Ramah untuk semua.** Tingkat kesulitan, bantuan Mika saat kalah, tombol
   Lewati, ukuran teks, kontras tinggi, kontrol sentuh, dan gamepad.

## 3. Tokoh

| Tokoh | Peran |
|---|---|
| **Cuking** | Tokoh pemain (orang pertama; tekan V untuk kamera orang ketiga di belakang bahunya). Tubuh, tangan, dan bayangannya terlihat |
| **Mika** | Teman sekelas yang menemani sepanjang cerita. Lawan main Engklek & SOS, menunggu di ujung lorong dan di bangku taman |
| **M** | Pengirim catatan dan surat. Identitasnya terungkap bertahap lewat ending dan empat fragmen surat |
| **Rara** | Teman sekelas di kantin (Babak 2–3). Memberi arah petunjuk gembok, "tersangka" M yang keliru, lawan main congklak |
| **Oyen** | Kucing oranye sekolah. Berjemur di bangku teras (Babak 1, terlihat dari jendela XI-B), tidur di lorong (Babak 2–3; sesudah mengikuti pemain ia berjalan pulang ke sana), kembali ke teras saat Jalan-jalan Sore. Bisa dielus: kamera membungkuk dan tangan Cuking mengusap punggungnya |

## 4. Struktur cerita

| Bagian | Jam | Lokasi | Isi |
|---|---|---|---|
| Babak 1 | 13.30–13.50 | Kelas XI-B | Baca catatan "M" → bicara dengan Mika (**pilihan 1**) → Engklek |
| Babak 2 | 13.55–14.15 | Lorong | Dialog Engklek (**pilihan 2**) → Mika bangkit, membuka pintu belakang, berjalan ke meja SOS → SOS |
| Babak 3 | 14.20–14.35 | Lorong | Dialog SOS (**pilihan 3**) → (opsional) petak umpet → ikuti Mika ke ujung lorong. Cabang **Bad End** bila terlalu sering dingin |
| Babak 4 | 14.40–14.44 | Ujung lorong | Gembok 4 digit; petunjuknya tersebar di dialog dan di sekolah |
| Babak 5 | 14.45–14.55 | Labirin | Mika keluar lewat pintu → labirin pagar tanaman 3D menuju gerbang taman |
| Epilog | 14.56–14.59 | Taman belakang | Duduk di samping Mika → kuis kecil → **pilihan 4** → bel terakhir → ending |

**Kegiatan opsional** (memakan waktu cerita): masuk kelas kosong (±2 menit),
kantin (±5 menit), congklak dengan Rara (±5 menit), piket (hapus papan tulis,
rapikan kursi, pilah sampah), petak umpet, memeriksa benda, surat bersegel di
kelas yang pintunya berpendar merah muda, dan 4 kenangan (3 di kelas kosong,
1 di kantin).

**Jam & terlambat.** Jam berjalan saat pemain bebas bergerak (1 menit cerita ≈
10 detik). Bila jam mentok di batas babak penjelajahan, pemain **terlambat**:
Mika menegur ringan, keterlambatan tercatat di ringkasan, dan pencapaian "Tepat
Waktu" hilang. Tidak ada pengurangan poin.

## 5. Mekanik inti

| Mekanik | Aturan |
|---|---|
| Bergerak | Jalan 1,35 m/dtk (sama dengan Mika); tahan Shift lari 4 m/dtk. Layar sentuh: tombol 🏃 (ketuk = terus berlari, tahan = sementara) |
| Interaksi (E) | Pintu, benda, tokoh, benda yang bisa diperiksa. Prompt di bawah tengah layar, tidak menutupi tokoh |
| Duduk (E) | Semua kursi & bangku yang kosong: kelas, kantin, lorong, teras, taman. Pandangan tetap bebas; E atau tombol jalan untuk berdiri. Tidak memakan waktu cerita, kecuali bangku lorong (±2 menit, dengan renungan) |
| Dialog | Gaya visual novel: papan nama, efek ketik dengan "suara" per tokoh, Kembali (Q), Riwayat (L), Auto (A), Skip (S, hanya teks yang sudah pernah dibaca) |
| Pilihan & poin afeksi | Hangat +10, netral +5, dingin 0 (pilihan terakhir: hangat +10, netral 0). Minigame menang +10 / kalah +5; reaksi setelah minigame 0/3/5. Kenangan yang dibawa ke taman +5, piket +2 per tugas, petak umpet +3, bunga bonus labirin +3, kuis +1 per jawaban benar |
| Petunjuk gembok | Empat petunjuk (bulan, minggu, hari, jam) di mading, kalender, catatan tempel jam lorong, dan flipchart rapat OSIS di XI-C (terbaca dari jendela lorong). Tercatat di Buku Harian (J); Rara memberi arah, dan membocorkan satu petunjuk bila kalah congklak |
| Panduan | Kanan atas: teks tujuan berdampingan dengan kompas & jaraknya; penanda 3D di lokasi (kompas & penanda bisa dimatikan — pencapaian "Tanpa Kompas"). Denah (M) |

## 6. Minigame

| Minigame | Aturan singkat | Catatan desain |
|---|---|---|
| **Engklek** | Tiga ronde bergantian dengan Mika. Tiap giliran: lempar gacuk (power meter), lompat satu kaki mengikuti ketukan sambil melewati kotak bergacuk, lalu ambil gacuk sambil menjaga keseimbangan. Menang bila poinmu ≥ poin Mika | Melatih ritme & ketepatan; kesulitan mengatur kecepatan meter, jendela ketukan, dan goyangan |
| **SOS** | Papan 5×5 melawan Mika; membentuk "S-O-S" (mendatar, menurun, diagonal) = 1 poin dan giliran lagi. Papan penuh → skor terbanyak menang. Taruhan es teh | AI Mika bertingkat sesuai kesulitan (mengambil poin, menghindari memberi peluang) |
| **Gembok** | Kode 4 digit dari petunjuk cerita. Riwayat Dialog boleh dibuka (tanpa itu = pencapaian "Ingatan Tajam") | Puzzle ingatan, bukan tebak acak |
| **Labirin 3D** | Pagar tanaman 9×10 sel, batas waktu (Cerita 300 / Normal 180 / Tantangan 110 detik). Mika memanggil dari arah gerbang; kelopak bunga sebagai bantuan; bunga bonus di jalan buntu terjauh | Labirin dibangun dari seed, solusi dijamin ada |
| **Congklak** (opsional) | Melawan Rara: 7 lubang + 1 lumbung per pemain, sebar searah jarum jam. Berakhir di lumbung sendiri = main lagi; di lubang berisi = lanjut menyebar; di lubang kosong sendiri = "tembak" lubang seberang; di lubang kosong lawan = giliran selesai. Tombol F mempercepat animasi | Tanpa poin afeksi; hadiahnya petunjuk gembok yang belum ditemukan |

**Tingkat kesulitan** (Pengaturan): Cerita / Normal / Tantangan. Bila kalah:
**Coba lagi**, **Minta bantuan Mika** (lebih mudah), atau **Lewati**. Semua
minigame bisa dimainkan ulang di **Mode Minigame** (layar judul) dengan rekor
tersimpan; Gembok memakai kode acak dan Labirin 2D peta acak. Pemain bisa keluar
kapan saja (ESC / ✕ Keluar / B); permainan yang ditinggalkan tidak dicatat.

## 7. Ending

| Ending | Syarat |
|---|---|
| 📜 **True End** | Keempat fragmen surat sudah terkumpul (dari Best, Bittersweet, Bad, Secret) dan True End belum pernah dicapai. Pilihan terakhir: **Tetap di sini** atau **Lepaskan** — mengubah layar judul. Setelahnya pemain bisa **menulis balasan untuk M** |
| 😔 **Bad End** | ≥ 2 jawaban dingin di 3 pilihan pertama — Mika pergi setelah SOS |
| ✨ **Secret End** | Surat bersegel ditemukan, poin ≥ 55 sehingga jawaban rahasia muncul di pilihan terakhir, dan jawaban itu dipilih |
| 💖 **Best End** | Jawaban terakhir hangat dan poin ≥ 60 |
| 🌅 **Bittersweet End** | Selain di atas |

Ambang ada di `RULES` (`src/state.js`). Setiap ending menyimpan satu fragmen
surat; ending punya adegan kamera sendiri (Best: kamera mendekat ke tangan yang
bergandengan lalu menoleh ke matahari senja; Secret: layar "rusak" seperti TV tabung).

**New Game+.** Setelah tamat, sebagian dialog berubah ("Mika samar-samar ingat"),
tulisan papan tulis makin jelas setiap kali tamat, semua jam dinding berhenti
di 15.00, dan peluang sore hujan naik dari 15% ke 40%.

## 8. Dunia & level

### 8.1 Denah gedung

Digambar seperti saat pemain menghadap ujung lorong (sama dengan Denah di game):

```
                  halaman belakang · menara tandon air
                ┌──────────┬────────┬───────────────┐
                │  Kantin  │        │ Toilet·Gudang │
   taman rumput ├──────────┤        ├───────────────┤  kebun
                │   XI-E   │ Lorong ├───────────────┤
                ├──────────┤        │     XI-D      │
     lapangan   │   XI-C   │        ├───────────────┤  parkiran
                ├───┬──────┴─┬──────┤     XI-A      │
                │ T │  XI-B  │      ├───────────────┤
                │ e │kelasmu │ Ruang Guru           │
                │ r │        │                      │
                └───┴────────┴──────────────────────┘
                     halaman depan · gerbang sekolah
```

- Gedung satu persegi panjang rapat; tidak ada kelas yang terpisah dari yang lain.
- Kelas cabang **menyamping**: pintu & jendela dalam di dinding panjang sisi
  lorong, jendela luar di dinding panjang seberangnya (di kiri murid), papan
  tulis di dinding pendek. Pintunya di ujung **depan** (samping dinding papan
  tulis, di ruang kosong seberang meja guru), seperti kelas pada umumnya.
- Jendela hanya ada di dinding yang benar-benar menghadap ke luar; jendela
  lorong yang membelakangi kelas menjadi **jendela dalam** yang tembus ke isi
  kelas itu. Setiap jendela memperlihatkan halaman 3D yang memang ada di
  baliknya: XI-B (lewat teras) & XI-C ke lapangan, XI-E & kantin ke taman
  rumput, XI-A ke parkiran, XI-D ke kebun.
- Ruang guru, toilet, dan gudang tidak bisa dimasuki (pintunya terkunci); dari
  luar terlihat dinding berjendela nako/berdaun.

### 8.2 Halaman

Lapangan upacara & basket dengan tiang bendera, gedung kelas X di seberangnya,
taman rumput, kebun dengan bedeng sayur dan komposter, parkiran sepeda beratap
seng dan dua mobil guru, halaman belakang dengan menara tandon air, halaman
depan berkamboja dengan gerbang "SELAMAT DATANG" dan papan nama sekolah di
dinding depan XI-B, lampu taman, dan pagar keliling. Langit berupa kubah yang
mengikuti kamera dengan matahari, awan, dan gunung di arah dunia yang tetap.

### 8.3 Kegiatan sekolah yang mengikuti jam

| Ruang | Kegiatan |
|---|---|
| XI-A | Piket — lampu & kipas padam ±14.15 (tetap menyala saat hujan deras) |
| XI-C | Rapat OSIS sampai sore — terdengar gumaman, flipchart berisi petunjuk |
| XI-D | Kosong (kelas surat bersegel) |
| XI-E | Ekskul mulai ±14.20 (lebih awal saat mendung) |

Mika menanggapi hujan deras dan lampu kelas yang padam/menyala (sekali per
permainan).

Kelas yang berkegiatan diisi **14 siswa lain** (`students.js`) — avatar sampel
VRoid (VRM 1.0) dengan pose kegiatan buatan kode: piket XI-A (menyapu, menghapus
papan, mengobrol, bersedekap), rapat OSIS XI-C (ketua di depan, anggota duduk, satu
mencatat), ekskul musik XI-E (gitaris, penyanyi, penonton). Mereka berkedip,
bergerak mulutnya saat bicara/bernyanyi, menoleh ke pemain, dan bisa disapa.
Modelnya dimuat bertahap (hanya kelas yang aktif) dan memakai tingkat detail
menurut jarak. Pakaian mereka adalah pakaian asli avatar (bukan batik). **Pak Darto**, penjaga sekolah, mengumumkan lewat
pengeras suara (`announce.js`): piket 13.37, sampah 14.02, gerbang 14.24, kunci
kelas 14.47, dan satu pengumuman sore di Jalan-jalan Sore. Tiap kelas punya sudut
pintu (sakelar, stopkontak, jadwal piket, keset).

### 8.4 Jalan-jalan Sore (mode bebas)

Terbuka setelah tamat sekali (tombol 🌳 di layar judul). Tanpa Mika, tanpa
cerita, dan tanpa checkpoint (checkpoint cerita tidak disentuh). Jam berhenti
di 14.45 dan cuaca cerah. Pemain mulai di teras XI-B menghadap lapangan; semua
pintu kelas terbuka dan **pintu ujung lorong menuju halaman belakang**, jadi
gedung bisa dikelilingi. Setiap sudut halaman punya nama dan suaranya sendiri.
Mendatangi keenam sudut membuka pencapaian "Penjelajah Sekolah", dan Oyen di
bangku teras bisa dielus. Langkah kaki berbunyi sesuai tanahnya (keramik teras,
paving, rumput), dan selama pemain di luar gedung pohon serta perabot halaman
melempar bayangan matahari sore.

Setelah Best End atau True End tersedia varian **Jalan-jalan bersama Mika**: Mika
mengikuti jejak langkah pemain ±1,5 m di belakang (berjalan lebih cepat bila
tertinggal; bila terpisah > 14 m ia muncul di titik jejak 2–6 m di belakang pemain),
dan berkomentar di tiap sudut halaman. Foto (P) yang memuat Mika di enam tempat
(kelas, lorong, kantin, lapangan, kebun, gerbang) mengisi **Album Kenaikan Kelas**.

Rintangan halaman (pohon, mobil, parkiran, bedeng, podium bendera, teras, dan
lainnya) diturunkan dari konstanta yang sama dengan modelnya
(`yardObstacles()` di `src/exterior.js`). Tes otomatis melakukan **uji
banjir**: dengan pintu ujung ditutup, tidak ada satu titik pun di dalam
gedung yang bisa dicapai dari halaman.

## 9. Sistem pendukung

| Sistem | Isi |
|---|---|
| Simpan otomatis | Checkpoint di awal Babak 2, 3, 4, 5 dan Epilog (tombol **Lanjutkan**); **Pilih Babak** untuk memulai dari babak mana pun yang pernah dicapai |
| Buku Harian (J) | Petunjuk gembok, kenangan, piket, titipan teman, catatan kecil (taruhan es teh, Rara, congklak, petak umpet, Oyen), dan papan **"Siapa M?"**: bukti (catatan, Rara, jam, kalender, mading, surat bersegel); setelah ≥ 3 bukti pemain boleh menebak Mika / Rara / belum yakin, dan tebakannya ditanggapi di taman |
| HP (H) | Pesan masuk mengikuti jam cerita. Titipan: Nadia (foto mading OSIS, Babak 2), Sinta (matikan lampu XI-A, Babak 2–3), Rara (surat untuk Bagas di meja XI-E — boleh ditolak; balasan Bagas di epilog). Semua memakan waktu cerita |
| Misi Oyen | Minta ikan ke Bu Sri di kantin → beri Oyen → ia makan lalu mengikuti pemain ±75 dtk; bila sempat ikut, Oyen tidur di rumput depan bangku taman sepanjang epilog & ending |
| Denah (M) | Posisi & arah pandang, Mika, pintu terbuka, petunjuk yang ditemukan, tujuan (bila panduan menyala); di halaman menampilkan nama sudut halaman |
| Mode Foto (P) | Filter, bingkai, zoom; 12 foto terakhir di Galeri; Album Kenaikan Kelas (6 tempat, bersama Mika) |
| Galeri | Ending & fragmen surat (dan balasan untuk M), pencapaian, foto, **Alur** (peta babak & ending), **Musik** (jukebox 10 trek) |
| Ringkasan & log | Ringkasan permainan di layar ending (📋 Salin). **Log playtest lokal** (babak, pilihan, minigame, ending, FPS) diunduh sebagai CSV/JSON; tidak dikirim ke mana pun |
| Sore hujan | Acak di awal cerita: hujan di kaca, cahaya meredup, gerimis di luar, suara hujan, payung di bangku taman |

### 9.1 Pencapaian (28)

| | Pencapaian | Syarat |
|---|---|---|
| 👣 | Berjalan Beriringan | Berjalan di samping Mika selama ia berjalan |
| 🦶 | Kaki Lincah | Menangkan Engklek |
| 🃏 | Ahli SOS | Kalahkan Mika di SOS |
| 🔓 | Ingatan Tajam | Buka gembok tanpa membuka Riwayat Dialog |
| 🌀 | Penunjuk Jalan | Keluar dari labirin sebelum waktu habis |
| 🏅 | Tanpa Cela | Menangkan keempat minigame cerita dalam satu permainan |
| 💌 | Pembaca Surat | Temukan surat bersegel |
| 🍞 | Jam Istirahat | Temukan kantin |
| ✦ | Penjaga Kenangan | Kumpulkan semua kenangan dalam satu permainan |
| 💗 | Hati Hangat | Pilih jawaban hangat di setiap pilihan |
| 🕒 | Tepat Waktu | Sampai ke taman tanpa sekali pun terlambat |
| 🧭 | Tanpa Kompas | Tamat dengan kompas & penanda tujuan dimatikan |
| 🎯 | Juara Latihan | Menangkan Engklek, SOS, Gembok & Labirin di Mode Minigame |
| 🏆 | Semua Akhir Cerita | Buka keempat ending |
| 🔎 | Detektif Kecil | Temukan keempat petunjuk gembok |
| 🧹 | Siswa Teladan | Selesaikan ketiga tugas piket |
| 🙈 | Mata Elang | Temukan Mika saat petak umpet |
| 📝 | Pendengar yang Baik | Jawab semua pertanyaan kuis Mika dengan benar |
| 📷 | Fotografer Sekolah | Ambil foto di Mode Foto |
| 🌰 | Jago Congklak | Kalahkan Rara di congklak |
| 🐈 | Teman Berbulu | Elus Oyen |
| ✉ | Surat Balasan | Tulis balasan untuk surat M setelah True End |
| 🗺 | Penjelajah Sekolah | Datangi keenam sudut halaman di Jalan-jalan Sore |
| 💫 | Akhir yang Sejati | Capai True End |
| 📱 | Bisa Diandalkan | Selesaikan ketiga titipan teman lewat HP |
| 🐟 | Sahabat Oyen | Beri Oyen ikan dari kantin dan biarkan ia mengikutimu |
| 🔍 | Siapa M? | Tebak dengan benar siapa "M" di papan Buku Harian |
| 🖼 | Album Kenaikan Kelas | Lengkapi keenam foto album di Jalan-jalan Sore bersama Mika |

## 10. Audio & visual

- **Identitas pembuka.** Judul → loading → cutscene → intro memakai bahasa visual
  yang sama: segel lilin **M** berwarna merah muda, huruf Yeseva One, teks krem di
  atas ungu malam, dan ruang kelas XI-B pada cahaya sore. Satu tombol utama per
  layar; pilihan lain tampil lebih tenang. Orang di jendela sengaja membelakangi
  kamera supaya pertanyaan "Siapa M?" tetap terbuka. Setelah True End: "Lepaskan" =
  fajar biru, kelas kosong, suratnya tiada; "Tetap di sini" = senja merah, ia masih
  menunggu.
- **Visual.** Low-poly bersih dengan tekstur buatan kode (kayu, keramik,
  teraso, poster, mading, fasad). Cahaya matahari berubah warna, tinggi, dan
  arah (bergeser 24°) mengikuti jam; berkas cahaya berdebu dari jendela. Grafis
  Tinggi menambah bloom, pewarnaan per lokasi, rumput bergoyang, daun gugur.
  Grafis turun otomatis bila FPS rendah. **Seragam Kamis** (`uniform.js`): atlas
  tekstur Mika diwarnai ulang di kanvas — jaket varsity model menjadi kemeja batik
  kawung (cerah) atau kardigan rajut krem di atas atasan batik (hujan); lipatan &
  bayangan kain asli dipertahankan. Empat pilihan kunci memakai **bilah sinematik**
  dan kamera mendekat ke wajah Mika bila ia menghadap kamera.
- **Animasi.** Semua pose dan gerak tokoh (duduk, bangkit, berjalan, berlari,
  melambai, menggenggam tangan, membaca kertas, ekspresi, gerak bibir) disusun
  per tulang lewat kode di `src/animator.js` — bukan motion capture. Tangan yang
  menyentuh sesuatu dihitung dari titik sentuhnya (IK): kertas dijepit ibu jari &
  empat jari, daun pintu baru berayun setelah gagangnya dipegang (dan pemain mundur
  selangkah bila berdiri terlalu rapat), kenangan diperlihatkan di tangan, telapak
  mengikuti punggung Oyen saat mengelus, dan genggaman Best End mempertemukan
  tangan kedua tokoh. Saat menunggu, Mika melihat HP (ada ponsel di tangan), menyelipkan rambut,
  meregang, atau menoleh; sudut lengannya dicari secara numerik pada kerangka
  model. Bila terus ditatap dari dekat ia memalingkan wajah, dan dengan afeksi
  tinggi pipinya merona (bidang rona ditempel di kepala, karena model tidak
  punya blendshape blush).
- **Audio.** Hampir semua bunyi disintesis dengan Web Audio: BGM sekolah & senja,
  lapisan kotak musik yang makin jelas saat dekat Mika, bel sekolah, suasana per
  lokasi, **suara mengikuti ruangan** (makin dekat jendela luar makin jelas suara
  halaman di baliknya; gumaman dari kelas yang masih berkegiatan), dan **suara
  bicara tokoh**: gumaman bersuku kata (bukan kata sungguhan) dengan nada & tempo
  per tokoh, juga untuk pengumuman Pak Darto dan balon ucapan. Satu-satunya
  rekaman adalah **langkah kaki CC0** (Kenney "Impact Sounds", 10 berkas ±71 KB):
  satu set lantai keras diolah berbeda untuk keramik, teraso (bergema), dan
  paving; rumput punya rekamannya sendiri. Bila rekaman gagal dimuat, langkah
  kembali ke sintesis.

## 11. Antarmuka, kontrol, aksesibilitas

| Masukan | Kontrol |
|---|---|
| Keyboard & mouse | W A S D jalan, Shift lari, mouse lihat, E interaksi, V kamera, J buku harian, H HP, M denah, P foto, L riwayat, Esc jeda; dialog: E/Spasi lanjut, Q kembali, 1–3 pilih, A/S auto/skip |
| Gamepad | Stik kiri jalan (dorong penuh/LT lari), stik kanan lihat, A interaksi, X kamera, Y riwayat, B kembali, Start jeda |
| Layar sentuh | Joystick kiri (tempatnya tetap), geser layar untuk melihat, tombol 🏃 ✋ ☰ ⏸ 🎥 |

Pengaturan: bahasa, kualitas grafis, FPS (dengan ms, draw call & tingkat grafis
untuk uji perangkat), sudut kamera, ukuran & kecepatan teks, kontras tinggi, efek
gerak kamera, panduan, suara bicara tokoh, tingkat kesulitan, warna jaket & rambut
Cuking, pakaian Mika (seragam Kamis / pakaian asli model), log playtest, hapus
semua data.

## 12. Arsitektur teknis

- Satu halaman (`index.html`) + modul ES di `src/` (±50 file). `main.js`
  menyambungkan modul dan menjalankan main loop; `flow.js` adalah state
  machine cerita (`state.js` berisi daftar state & aturan ending).
- Denah dunia (`floorplan.js`) menjadi satu sumber kebenaran untuk tapak
  bangunan, jendela, zona halaman, dan suara ruangan.
- Tabrakan: kotak AABB + aturan dinding; ruang cabang mendaftarkan dinding &
  perabotnya sendiri saat dibangun.
- Simpanan: `localStorage` (pengaturan, checkpoint & simpanan per babak,
  galeri, pencapaian, rekor, balasan surat, log playtest).
- Layar pembuka digambar dari dunia yang sama (`title-scene.js`): kamera ditukar
  hanya selama satu panggilan gambar, jadi posisi & kontrol pemain tidak tersentuh.
- Tes: 16 suite end-to-end di browser sungguhan (`npm test`), mencakup alur
  lengkap, semua ending, bahasa, sentuh, visual, denah jendela, fitur
  tambahan termasuk uji banjir halaman, kehidupan sekolah & misi sampingan,
  stabilitas (penghalang, daun pintu, keluar dari minigame, WebGL gagal), layar
  pembuka & susunan HUD di lima ukuran layar, dan
  **regresi visual** (enam sudut pandang dibandingkan piksel dengan gambar acuan
  di `tests/visual-baseline/`; batas 1,5% piksel, dan uji kepekaan menunjukkan
  perubahan pakaian Mika saja sudah memberi 4,5%). Tes menunggu kondisi (mis. prompt
  interaksi) alih-alih jeda tetap, agar tidak gagal saat FPS rendah.
- Model VRM: tekstur WebP + geometri dikompres `EXT_meshopt_compression`
  tanpa kehilangan data (±8,5 MB → ±3 MB per tokoh; dekoder bawaan three.js).
  Persentase layar loading mengikuti unduhan model Mika yang sebenarnya.
- Build: three.js dan three-vrm dipisah dari kode game (cache browser tetap
  terpakai saat game diperbarui).
- Performa halaman: dari halaman, isi ruangan & lorong yang tidak mungkin terlihat
  tidak digambar. Sebuah ruangan terlihat bila jendela luarnya menghadap kamera dan
  garis ke jendela itu tidak terhalang blok gedung lain, atau pintunya terlihat
  lewat pintu ujung lorong. Penyembunyian lewat layer kamera (ikut keluar dari pass
  bayangan). Struktur lorong, kantin, dan dekor lorong digabung per material.
  Draw call per frame dari halaman (Tinggi, semua pass): 220–510, sebelumnya 700–920.

## 13. Batasan yang diketahui

- Cerita berakhir pukul 15.00, jadi tidak ada suasana malam/gelap sungguhan;
  "senja" di taman epilog adalah suasana yang diatur sendiri.
- Animasi, musik, dan suara dibuat lewat kode, jadi kualitasnya sederhana
  dibanding aset buatan animator/komposer. Suara bicara tokoh adalah gumaman
  sintetis — belum ada rekaman pengisi suara (interjeksi rekaman butuh rekaman
  suara sungguhan terlebih dahulu).
- Seragam batik Mika adalah pewarnaan ulang tekstur jaket varsity model, bukan
  pakaian baru: bentuknya tetap jaket terbuka di atas atasan pendek.
- Draw call dari halaman kini ±220–510 (Tinggi); di dalam lorong masih ±600 karena
  isi kelas terlihat lewat jendela dalam. FPS di perangkat nyata belum diukur —
  overlay FPS & tabel di `docs/playtest.md` (4b) disiapkan untuk itu.
- Bayangan di halaman hanya dari dinding gedung, pohon, dan perabot; atap
  tidak melempar bayangan (agar bayangan atap tidak menggelapkan ruangan).
- Minigame tidak dimuat terpisah (*lazy-load*): ukurannya hanya ±3% dari
  bundel, sedangkan memecahnya mengubah perpindahan state menjadi asinkron.
- Bu Sri (kantin) dan Pak Darto (penjaga) hanya hadir lewat dialog & pengumuman,
  tanpa model. Siswa lain memakai avatar sampel VRoid dengan pakaian aslinya
  (sebagian bergaya fantasi, bukan seragam sekolah); metadata lisensinya melarang
  modifikasi & redistribusi — syarat resminya perlu dipastikan sebelum game
  dipublikasikan (lihat README → Model karakter). Halaman di
  Jalan-jalan Sore tidak berpenghuni selain Oyen (dan Mika bila berjalan bersama).
- Kontrol sentuh diuji lewat emulasi di tes otomatis; belum diuji di ponsel
  nyata bersama pemain.
- Log playtest hanya tersimpan di perangkat yang dipakai; perlu diunduh
  manual setiap sesi.
