# Fall in Love — "Surat dari M"

Game petualangan romantis 3D (dating-sim first-person) berbasis web,
dibangun dengan JavaScript murni + Three.js + `@pixiv/three-vrm`.
Semua coding dikerjakan di VS Code; tool tambahannya hanya Node.js untuk
dev server dan browser untuk melihat hasilnya.

## Fitur

- **Cerita bercabang "Surat dari M"**: 5 babak + epilog, 4 pilihan
  penting, 4 ending (Best, Bittersweet, Bad, Secret) dan satu **True End**.
  Seluruh naskah ada di `src/story.js`.
- **Fragmen surat & True End**: setiap ending menyimpan satu potong surat
  dari "M" (layar ending & Galeri). Setelah keempatnya terkumpul, kunjungan
  berikutnya ke taman membuka True End dengan pilihan terakhir **"Tetap di
  sini"** atau **"Lepaskan"**. Pilihan itu juga mengubah layar judul.
- **Rara** (`src/rara.js`, model VRM ketiga): teman sekelas di kantin pada
  Babak 2–3. Ia menunjukkan arah petunjuk gembok, dan kamu boleh menduga
  dialah si "M" (bukan!). Setelah mengobrol, kamu bisa menantangnya main
  **congklak** di papan kayu di meja kantin (`src/congklak-prop.js`,
  `src/minigame-congklak.js`, ±5 menit cerita). Menang = Rara membocorkan
  petunjuk gembok yang belum kamu temukan (bila masih ada).
- **Petunjuk dari dunia** (`src/inspect.js`): mading, kalender, catatan
  tempel di jam lorong, loker Mika, flipchart rapat OSIS di XI-C (terlihat
  dari jendela lorong), jendela (zoom), wastafel, dan pintu
  toilet/gudang yang terkunci. Petunjuk gembok yang ditemukan dicatat di
  **Buku Harian** (J). Petunjuk gembok juga bisa diintip lewat jendela.
- **Duduk di mana saja** (`src/duduk.js`): semua tempat duduk bisa diduduki Cuking —
  kursi siswa & guru di kelima kelas, bangku kantin, lorong, teras, dan taman. Hadapkan
  pandangan ke kursinya lalu tekan E; selama duduk pandangan tetap bebas, dan E atau tombol
  jalan untuk berdiri. Kursi yang sedang dipakai Mika atau siswa tidak ditawarkan, tetapi
  kursi di sebelahnya bisa.
- **Oyen si kucing sekolah** (`src/kucing.js`): berjemur di bangku teras pada
  Babak 1 (terlihat dari jendela XI-B), lalu tidur di lorong pada Babak 2–3.
  Bisa dielus (Cuking membungkuk dan tangannya mengusap punggung Oyen; ada
  dengkuran, renungan, pencapaian), dan Mika ikut berkomentar.
  **Misi Oyen**: minta ikan ke Bu Sri di kantin, berikan ke Oyen → ia merunduk
  makan dari piringnya lalu **mengikutimu** ±75 detik (berjalan dengan empat
  kaki). Setelah itu ia berjalan pulang ke tempat tidurnya lewat jejaknya
  sendiri. Bila sempat ikut, di epilog Oyen tidur di rumput depan bangku taman;
  kamera meliriknya saat ia disebut.
- **HP & titipan teman** (`src/phone.js`, tombol **H** atau ikon HP di kiri atas):
  HP bergetar saat pesan masuk. Tiga titipan kecil yang memakan waktu cerita:
  **Nadia** minta foto mading OSIS (Mode Foto, P), **Sinta** lupa mematikan lampu
  XI-A (sakelar di dekat pintu), **Rara** menitipkan surat untuk Bagas di meja XI-E
  (boleh ditolak). Ketiganya selesai → pencapaian, dan balasan Bagas muncul di epilog.
- **Papan "Siapa M?"** (Buku Harian, J): bukti yang sudah ditemukan tercatat di
  sana; setelah minimal tiga bukti kamu boleh menebak **Mika / Rara / belum yakin**.
  Tebakanmu ditanggapi di taman sebelum rahasianya terungkap.
- **Sekolah berpenghuni** (`src/students.js`, `src/announce.js`):
  - **14 siswa lain** (avatar sampel VRoid, model VRM) mengikuti jadwal kelas:
    piket di XI-A (menyapu, menghapus papan, mengobrol, bersedekap), rapat OSIS di
    XI-C (ketua di depan, satu anggota mencatat), ekskul musik di XI-E (gitaris,
    penyanyi, penonton bergoyang & bertepuk tangan). Mereka berkedip, mulutnya
    bergerak saat bicara/bernyanyi, menoleh ke pemain yang mendekat, dan bisa
    disapa (E). Modelnya dimuat bertahap setelah Mika & Cuking, hanya untuk kelas
    yang sedang berkegiatan;
  - **Pak Darto** (penjaga sekolah) mengumumkan lewat pengeras suara: piket,
    sampah, gerbang ditutup, kunci kelas; Mika kadang menanggapinya;
  - sudut pintu tiap kelas: sakelar lampu, stopkontak, jadwal piket, dan keset.
- **Seragam hari Kamis** (`src/uniform.js`): cerita terjadi hari Kamis, jadi Mika
  memakai **batik** (motif kawung, warna redup). Siswa lain memakai pakaian asli
  avatar VRoid-nya (lihat *Model karakter* — metadata lisensinya melarang
  modifikasi, jadi tampilannya tidak diwarnai ulang). Saat sore hujan
  Mika memakai **kardigan rajut** di atas atasan batik. Model VRM Mika aslinya
  memakai jaket varsity — teksturnya diwarnai ulang di kanvas (lipatan & bayangan
  kain asli dipertahankan); *Pengaturan → Pakaian Mika → Pakaian asli model*
  mengembalikannya.
- **Denah sekolah** (`src/denah.js`, tombol **M** atau menu jeda): posisi dan
  arah pandangmu, Mika, pintu yang sudah terbuka, petunjuk yang ditemukan, dan
  tujuan saat ini (bila panduan menyala). Denah digambar seperti saat kamu
  menghadap ujung lorong.
- **Buku Harian** (`src/diary.js`): petunjuk, kenangan, piket, dan catatan
  kecil (taruhan es teh, Rara, petak umpet).
- **Kegiatan opsional yang memakan waktu**: masuk kelas kosong (±2 menit),
  masuk kantin (±5 menit), **piket** (`src/piket.js`: hapus papan tulis,
  rapikan kursi, pilah sampah, masing-masing +2 poin), **petak umpet**
  dengan Mika di awal Babak 3 (75 detik, ikuti cekikikannya), dan kuis
  kecil "kamu memperhatikan nggak?" di taman.
- **Mode Foto** (P): filter, bingkai, zoom. Foto ukuran penuh diunduh,
  12 foto terakhir tampil di Galeri.
- **Sore hujan** (`src/weather.js`): kadang (15%, atau 40% di New Game+)
  sore itu mendung. Hujan turun di kaca jendela, cahaya meredup, gerimis
  turun di labirin & taman, suara hujan disintesis, dan payung biru ada di
  bangku taman. Di Best End hujan reda tepat saat matahari senja muncul.
- **Musik berlapis**: lapisan "kotak musik" makin jelas saat kamu dekat
  Mika. Saat petak umpet, lapisan ini sekaligus jadi petunjuk panas-dingin.
- **Jejak New Game+**: dialog berubah, tulisan papan tulis makin jelas setiap
  kali tamat, dan semua jam dinding berhenti di pukul 15.00.
- **Jalan & lari**: berjalan (W A S D) sama cepat dengan langkah Mika
  (1,35 m/dtk), jadi kamu bisa berjalan beriringan dengannya. Tahan
  **Shift** untuk berlari (4 m/dtk). Saat berlari langkah lebih lebar,
  kamera sedikit bergoyang dan pandangan melebar; efek ini bisa dimatikan
  di Pengaturan.
- **Dialog gaya visual novel** (`src/dialog.js`): papan nama, efek
  ketik, pilihan jawaban, tombol **Kembali**, **Riwayat Dialog**, mode
  **Auto** dan **Skip** (Skip hanya melewati teks yang sudah pernah dibaca).
- **Mika yang hidup** (`src/npc.js`, `src/chatter.js`):
  - animasi dibuat lewat kode (tanpa file motion capture): bangkit dari
    kursi, siklus jalan (langkah lesu saat sedih, lebih cepat saat
    menyusul), melambai, dan menggenggam tangan;
  - ekspresi wajah per baris dialog dan gerak bibir saat bicara;
  - menoleh ke pemain;
  - berjalan sendiri antar lokasi dan sesekali berceletuk lewat balon
    ucapan saat menunggumu;
  - **saat menunggu** ia melihat HP (ada ponselnya di tangan), menyelipkan
    rambut ke telinga, meregangkan badan, atau menoleh ke sekeliling (pose
    dihitung pada kerangka modelnya, bukan rekaman gerak);
  - **tersipu**: bila terus ditatap dari dekat ia memalingkan wajah; dengan
    afeksi tinggi pipinya merona (lapisan rona ditempel di wajah, karena model
    tidak punya blendshape blush).
- **Pilihan penting yang sinematik**: empat pilihan kunci menampilkan bilah
  hitam atas-bawah, dan kamera mendekat ke wajah Mika bila ia menghadap kamera.
- **Cuking punya tubuh** (`src/cuking.js`, model VRM kedua):
  - orang pertama: kepala disembunyikan, kaki & sepatu terlihat saat
    menunduk, dan tubuhnya menjatuhkan bayangan;
  - tekan **V** (atau tombol 🎥 di layar sentuh) untuk **kamera orang ketiga**
    di belakang bahu Cuking. Kamera berhenti sebelum dinding/plafon, dan
    otomatis kembali ke mata Cuking saat dialog atau adegan;
  - animasi jalan/lari/duduk memakai animator kode yang sama dengan Mika
    (`src/animator.js`).
- **Tangan yang bereaksi** (`src/hands.js`, `src/hand-rig.js`): tangan di kamera
  adalah lengan model Cuking sendiri (jaket, sarung tangan & warnanya ikut),
  memegang gagang sebelum pintunya berayun lalu ikut menariknya (Cuking mundur
  selangkah bila berdiri terlalu rapat di depan pintu), serta mengambil catatan "M" dan surat
  bersegel dari tempatnya lalu menjepitnya dengan dua tangan saat dibaca.
  Kenangan (foto, gantungan kunci, kertas skor, kupon) diangkat dari meja dan
  diperlihatkan di tangan selama dialognya. Bila model Cuking gagal dimuat,
  tangan sederhana menggantikannya.
- **Bergandengan di Best End** (`src/handhold.js`): tangan Mika & Cuking dibawa
  ke satu titik temu di dunia, jadi genggamannya nyata dari sudut mana pun.
  Kamera mendekat ke kedua tangan, di atas kotak dialog, lalu kembali ke mata
  Cuking.
- **Suasana mengikuti jam cerita** (`src/scenery.js`):
  - 13.30 terang → 15.00 keemasan: warna & arah matahari, langit,
    berkas cahaya berdebu dari jendela;
  - langit (awan bergerak, matahari, pegunungan) di halaman ikut berubah warna;
  - jam dinding di kelas, lorong, dan kantin menunjukkan jam cerita;
  - papan tulis kelas XI-B berganti tulisan per babak (dan di New Game+);
    tiap kelas lain punya tulisan sendiri;
  - arah matahari bergeser 24° dari 13.30 ke 15.00 (selain makin rendah), jadi
    berkas cahaya di lantai ikut berpindah;
  - kelas lain "hidup" mengikuti jam & cuaca: lampu & kipas XI-A padam setelah
    piket selesai (±14.15), rapat OSIS di XI-C sampai sore, ekskul XI-E mulai
    ±14.20 (atau lebih awal saat mendung), XI-D kosong. Mika menanggapi hujan
    deras dan lampu kelas yang padam/menyala.
- **Denah & jendela yang masuk akal** (`src/floorplan.js`, `src/exterior.js`):
  - setiap jendela adalah **lubang nyata** di dinding dengan kaca bening —
    bukan gambar pemandangan. Yang terlihat di baliknya adalah dunia 3D yang
    memang ada di tempat itu, jadi tiap jendela menampilkan perspektif sesuai
    posisi, arah hadap, dan sudut pandang pemain;
  - gedung berbentuk satu persegi panjang rapat: XI-B (kelasmu) di depan
    dengan ruang guru di satu sisi dan **teras beratap** di sisi lain; lorong
    lurus ke belakang dengan XI-C, XI-E & kantin di satu deret dan XI-A, XI-D &
    toilet/gudang di deret seberangnya — tidak ada kelas yang "terpisah";
  - kelas cabang **menyamping**: pintu & jendela dalam di dinding panjang sisi
    lorong, jendela luar di dinding panjang seberangnya (di kiri murid), papan
    tulis di dinding pendek. Pintu keempat kelas cabang ada di ujung **depan**
    dinding lorong — di samping dinding papan tulis, di ruang kosong depan kelas
    (seberang meja guru). Meja SOS berdiri di depan pintu XI-C; bila keduanya
    terjangkau, interaksi yang paling dekat yang ditawarkan. Setiap kelas
    berjendela ke halaman:
    XI-B & XI-C ke lapangan (XI-B lewat teras), XI-E & kantin ke taman rumput,
    XI-A ke parkiran, XI-D ke kebun;
  - jendela lorong menjadi **jendela dalam** yang tembus ke isi kelas di
    baliknya (dinding kelasnya ikut berlubang di tempat yang sama);
  - halaman sekolah di sekeliling gedung: halaman depan berkamboja dengan
    gerbang & papan nama sekolah, lapangan upacara/basket dengan tiang bendera
    Merah Putih berkibar, gedung kelas X, kebun, parkiran sepeda & mobil guru,
    taman rumput, tandon air, pagar keliling, dan atap genteng;
  - ujung pelana gedung tidak lagi polos: list beton setinggi puncak dinding,
    roster ventilasi loteng, lisplang di teritis miring, talang & pipa turun
    di sudut, serta kanopi beton + lampu dinding di atas pintu ujung lorong
    (tanpa jendela/pintu baru — dinding itu di dalam adalah dinding papan tulis
    dan dinding kantin);
  - langit berupa kubah yang mengikuti kamera: matahari, awan & gunung berada
    di arah dunia yang tetap, jadi jendela di sisi gedung yang berbeda
    memperlihatkan langit yang berbeda pula;
  - "Lihat ke Luar Jendela" memberi renungan sesuai pemandangannya, dan jendela
    dalam lorong menjadi "Intip ke Dalam Kelas";
  - kelas cabang kini sudah ada sejak awal (terlihat lewat jendela), digabung
    per material agar ringan; benda cerita di dalamnya tetap muncul saat
    pintunya dibuka.
- **Sekolah yang lebih hidup** (`src/textures.js`, `src/decor.js`): lantai
  keramik & teraso, meja bertekstur kayu, cat dinding dua warna, papan nama
  kelas XI-A…XI-E, loker, mading, poster, lemari piala, bangku, tempat
  sampah, tanaman, dan APAR. Semua tekstur digambar lewat kode (tanpa file gambar).
- **Grafis Tinggi** (`src/post.js`, `src/atmosphere.js`): bloom lembut,
  pewarnaan per lokasi (lorong sejuk, kantin & taman hangat), rumput
  bergoyang tertiup angin, daun gugur, serbuk keemasan, pegunungan dan gedung
  sekolah di kejauhan. Sedang = rumput & daun dikurangi; Rendah = tanpa efek.
- **Ending sinematik** (`src/fx.js`): Best End, Mika menggenggam tanganmu lalu
  kamera menoleh ke matahari senja dan mundur memperlihatkan kalian berdua
  di bangku; Bittersweet, layar meredup (sorotan berdua saat senja);
  Bad End, kamera di belakang bahu Cuking melihat Mika pergi; Secret End,
  layar "rusak" dan Mika berbicara menembus layar.
- **Kenangan**: 4 benda tersembunyi, yaitu 3 di kelas kosong dan 1 di
  **kantin sekolah** (pintu ke-5 di lorong). Mika bereaksi pada tiap kenangan
  yang dibawa ke taman (+5 poin).
- **Jalan-jalan Sore** (terbuka setelah tamat sekali, tombol 🌳 di layar
  judul): mode bebas tanpa cerita. Sekolah sudah sepi, semua pintu terbuka
  (termasuk pintu ujung lorong), jam berhenti di 14.45, dan kamu bisa keluar
  ke halaman lalu mengelilingi gedung. Ada nama tiap sudut halaman, suara
  sesuai tempatnya (bola basket di lapangan, bel sepeda di parkiran, kicau
  burung di kebun), Oyen di bangku teras, dan pencapaian bila keenam sudut
  halaman sudah didatangi. Langkah kaki berbunyi sesuai tanahnya (keramik
  teras, paving selasar & lapangan, rumput). Di halaman, pohon, tiang lampu,
  ring basket, sepeda dan pemain melempar bayangan matahari sore; area
  bayangannya diperlebar selama kamu di luar gedung. Checkpoint cerita tidak disentuh.
  Setelah **Best End atau True End**, ada tombol kedua **💗 Jalan-jalan bersama
  Mika**: Mika berjalan di belakangmu mengikuti jejakmu (menyusul bila tertinggal
  jauh) dan berkomentar di tiap sudut halaman. Foto (P) yang memuat Mika di enam
  tempat mengisi **Album Kenaikan Kelas** di Galeri → Foto.
- **Jam yang berarti** (13.30 → 15.00): jam berjalan selama menjelajah.
  Bila jam mentok di batas babak, kamu **terlambat**: Mika menegurmu dan
  keterlambatan tercatat di layar ending.
- **28 pencapaian** (`src/achievements.js`): notifikasi saat terbuka, tab
  khusus di Galeri.
- **Galeri**: ending & fragmen surat, pencapaian, foto, **Alur** (peta babak,
  ending yang sudah/belum tercapai, dan kegiatan sampingan per babak), dan
  **Musik** (jukebox: tema sekolah & senja, versi dengan lapisan Mika, suara
  suasana kelas/lorong/kantin/taman, hujan, bel).
- **Pilih Babak** di layar judul (muncul setelah ada checkpoint): mulai lagi
  dari awal babak mana pun yang pernah dicapai.
- **Balas surat M** (`src/letter-reply.js`): setelah True End kamu bisa menulis
  balasan (tersimpan, bisa diunduh sebagai .txt, tampil di kartu True End).
- **Mode Minigame** di layar judul: memainkan ulang Engklek, SOS, Gembok
  (kode acak), Labirin 2D (peta acak setiap main) dan Congklak tanpa cerita,
  dengan rekor tersimpan. Bisa keluar kapan saja (**ESC**, tombol **✕ Keluar**,
  atau B di gamepad); permainan yang ditinggalkan tidak dicatat di rekor.
- **Tingkat kesulitan minigame** (Pengaturan): Cerita / Normal / Tantangan.
  Bila kalah, muncul pilihan **Coba lagi**, **Minta bantuan Mika** (lebih
  mudah), atau **Lewati**.
- **Aksesibilitas**: ukuran teks, mode kontras tinggi, dan grafis adaptif
  (turun otomatis bila FPS < 30 selama 5 detik; tidak mengukur saat loading,
  compile shader, atau saat model siswa sedang dimuat di latar).
- **Gamepad** (`src/gamepad.js`): stik kiri jalan, stik kanan lihat,
  A interaksi, X kamera, Y riwayat, B kembali/tutup, Start jeda.
- **Warna jaket & rambut Cuking** bisa dipilih di Pengaturan.
- **Dua bahasa**: Indonesia dan English (Pengaturan → Bahasa, atau `?lang=en`).
- **Kontrol layar sentuh** (`src/touch.js`): joystick yang tempatnya tetap,
  tombol lari (ketuk = terus berlari, tahan = lari selama ditahan), geser untuk
  melihat, dan tombol interaksi/riwayat/jeda.
  Aktif otomatis di ponsel/tablet.
- **Mode gim di ponsel** (`src/fullscreen.js`): sentuhan pertama setelah link dibuka
  menyalakan layar penuh dan posisi mendatar (browser melarang situs melakukannya
  tanpa sentuhan sama sekali). Gim hanya dimainkan mendatar: saat ponsel tegak, yang
  tampil hanya ajakan mengetuk atau memutar layar. Lewat **Pasang Gim** di layar judul, gim menjadi ikon
  di layar utama dan berikutnya langsung layar penuh sejak dibuka
  (`public/manifest.webmanifest`). Safari iPhone tidak mendukung layar penuh untuk
  situs web, jadi di sana cara kedua ini yang dipakai (Bagikan → Tambah ke Layar
  Utama); simpanan gim di ikon itu terpisah dari simpanan di Safari. Bisa dimatikan
  di *Pengaturan → Layar penuh*.
- **Kualitas grafis** Rendah / Sedang / Tinggi, dipilih otomatis sesuai
  perangkat, plus penghitung FPS opsional untuk uji di perangkat sungguhan:
  `FPS · frame terlambat (ms) · draw call · segitiga · tingkat grafis`. Sudut kamera (orang pertama /
  orang ketiga) juga bisa dipilih di Pengaturan.
- **Simpan otomatis** (localStorage, `src/save.js`):
  - checkpoint di awal Babak 2, 3, 4, 5 dan Epilog, dilanjutkan lewat
    tombol **Lanjutkan** di layar judul;
  - Galeri Ending, pencapaian, dan rekor minigame;
  - **New Game+**: setelah tamat, beberapa dialog berubah karena Mika
    "samar-samar ingat" permainan sebelumnya.
- **Ringkasan permainan** di layar ending (waktu bermain, nada jawaban,
  keterlambatan, pencapaian) dan tombol **📋 Salin ringkasan** untuk catatan
  playtest. Lihat [docs/playtest.md](docs/playtest.md).
- **Log playtest lokal** (`src/playlog.js`): babak, pilihan, minigame,
  ending, dan sampel FPS dicatat di perangkat itu saja (tidak dikirim ke mana
  pun). Diunduh lewat *Pengaturan → Playtest → Data log → ⬇ CSV / JSON*;
  bisa dimatikan atau dihapus di tempat yang sama.
- **Suara per lokasi** (`src/audio.js`, `src/soundscape.js`). Hampir semuanya
  disintesis lewat kode (Web Audio). Satu-satunya berkas audio adalah **10 rekaman
  langkah kaki CC0** dari Kenney "Impact Sounds" (`public/audio/steps/`, ±71 KB,
  lisensi disertakan). Bila rekaman gagal dimuat atau tidak bisa didekode
  browser, langkah kembali memakai sintesis.
  - kelas: detak jam dinding (sunyi bila jamnya berhenti di New Game+); lorong: langkah bergema; kantin: dengung kulkas;
    taman & halaman: angin + kicau burung; langkah berbeda di keramik, teraso,
    paving dan rumput (satu set rekaman lantai keras diolah berbeda per lantai,
    rumput punya rekamannya sendiri);
  - **suara mengikuti ruangan**: makin dekat jendela luar, makin jelas suara
    halaman di baliknya (pantulan bola di lapangan, bel sepeda di parkiran,
    burung di kebun) dan suara hujan; dekat kelas yang masih ada kegiatannya
    terdengar gumaman orang (lebih jelas bila pintunya terbuka);
  - **suara bicara tokoh**: gumaman bersuku kata yang disintesis (bukan rekaman
    suara, bukan kata sungguhan) dengan nada & tempo berbeda per tokoh (Mika,
    Cuking, Rara, Pak Darto, siswa); juga di balon ucapan. Narasi surat tetap
    bunyi ketik. Bisa dimatikan: *Pengaturan → Suara bicara tokoh*;
  - BGM sekolah & epilog, lapisan kotak musik Mika, dan bel sekolah.
- **5 minigame**:
  - **Engklek**: lempar gacuk, lompat mengikuti irama, ambil gacuk, lalu
    giliran Mika;
  - **SOS** 5×5 melawan Mika, dengan taruhan es teh;
  - **Gembok** 4 digit: petunjuknya tersebar di dialog dan di sekolah;
  - **Labirin pagar tanaman 3D** (`src/maze3d.js`) yang dijelajahi sendiri
    menuju taman. Mika memanggil dari arah gerbang, dan ada bunga bonus di
    jalan buntu terjauh;
  - **Congklak** (opsional) melawan Rara di kantin: 7 lubang + lumbung per
    pemain, biji bisa "makan" lubang seberang, tombol **F** mempercepat
    animasi.

  Setelah setiap minigame ada pilihan reaksi (0–5 poin) yang tidak dihitung
  sebagai jawaban dingin.
- **Layar pembuka** (`src/title-scene.js`): latar judul, cutscene, dan intro adalah
  ruang kelas XI-B yang sungguhan, digambar langsung oleh game (bukan gambar
  tempelan). Judul menampilkan surat bertanda M dan seseorang di jendela pada
  cahaya sore; cutscene berpindah dari cahaya ponsel ke kelas lalu ke surat;
  intro memakai surat itu sebagai latar, dan kamera meluncur masuk ke mata Cuking
  saat cerita dimulai. Suasananya berubah setelah True End.
- **Tes otomatis** (`npm test`): 16 suite end-to-end di browser sungguhan,
  termasuk **regresi visual** (enam sudut pandang dibandingkan dengan gambar acuan).

## Alur cerita

| Bagian | Lokasi | Isi |
|---|---|---|
| Babak 1 | Kelas | Baca catatan bertanda "M" di mejamu → temui Mika (pilihan 1) → Engklek |
| Babak 2 | Lorong | Dialog Engklek (pilihan 2) → Mika bangkit dari kursinya; ikuti dia ke lorong (ia membuka pintu belakang) → SOS di meja kuning |
| Babak 3 | Lorong | Dialog SOS (pilihan 3) → (opsional) petak umpet → ikuti Mika ke ujung lorong |
| Opsional | Kelas kosong & kantin | Pintu berpendar pink: **surat bersegel**. Tiga kelas lain dan kantin: **kenangan**. Kantin: **Rara** & **congklak**. Mading, kalender, jam lorong, flipchart OSIS: **petunjuk gembok**. Piket di kelas & tempat sampah. **Oyen** di lorong |
| Babak 4 | Ujung lorong | Gembok 4 digit; petunjuknya bisa dibaca ulang lewat Riwayat & Buku Harian |
| Babak 5 | Pintu terbuka | Mika keluar lebih dulu → labirin pagar tanaman 3D menuju taman |
| Epilog | Taman belakang | Duduk di samping Mika → kuis kecil → pilihan terakhir → bel terakhir → ending (atau True End → balas surat M) |
| Setelah tamat | Seluruh sekolah & halaman | **Jalan-jalan Sore**: jelajah bebas tanpa cerita (layar judul) |

## Aturan ending

| Ending | Syarat |
|---|---|
| 📜 True End | Keempat fragmen surat sudah terkumpul (Best, Bittersweet, Bad, Secret) dan True End belum pernah dicapai. Pilih **Tetap di sini** atau **Lepaskan** |
| 😔 Bad End | ≥ 2 jawaban **dingin** di 3 pilihan pertama (Mika pergi setelah SOS) |
| ✨ Secret End | Surat bersegel ditemukan **dan** poin ≥ 55, sehingga jawaban rahasia muncul di pilihan terakhir, lalu jawaban itu dipilih |
| 💖 Best End | Jawaban terakhir hangat **dan** poin ≥ 60 |
| 🌅 Bittersweet End | Selain di atas |

Poin afeksi:

- Jawaban hangat +10, netral +5, dingin 0. Di pilihan terakhir: hangat +10, netral 0.
- Setiap minigame: menang +10, kalah +5. Reaksi setelah minigame: 0 / 3 / 5
  (tidak dihitung dingin).
- Tiap kenangan yang dibawa ke taman +5. Piket +2 per tugas, petak umpet
  ketemu +3, bunga bonus labirin +3, kuis +1 per jawaban benar.

Angka ambang ada di `RULES` (`src/state.js`).

## Kontrol

| Tombol | Fungsi |
|---|---|
| W A S D / panah | Berjalan (sama cepat dengan Mika) |
| Tahan Shift | Berlari |
| Mouse | Lihat sekitar |
| V | Ganti kamera: orang pertama ⇄ orang ketiga |
| E | Interaksi (pintu, barang, ngobrol, periksa benda) |
| J | Buku Harian (termasuk papan "Siapa M?") |
| H | HP: pesan & titipan teman |
| M | Denah sekolah |
| P | Mode Foto (Q/E atau roda mouse = zoom, V = sudut kamera) |
| L / Tab | Riwayat dialog (juga saat menjelajah & saat gembok) |
| ESC | Menu jeda (di Mode Minigame: keluar ke daftar minigame) |
| **Gamepad** | Stik kiri jalan (dorong penuh / LT = lari), stik kanan lihat, A interaksi, X kamera, Y riwayat, B kembali/tutup, Start jeda |
| **Dialog:** E / Spasi / Enter / klik teks | Lanjut (atau tampilkan teks penuh) |
| Q / Backspace / ← | Kembali ke baris sebelumnya |
| 1 · 2 · 3 | Pilih jawaban |
| A · S | Mode Auto · mode Skip |

**Layar sentuh:** joystick kiri untuk berjalan, 🏃 lari (ketuk atau tahan),
geser layar untuk melihat, ✋ interaksi, ☰ riwayat, ⏸ jeda, 🎥 ganti kamera.
Ketuk teks dialog untuk lanjut. Mode ini bisa dipaksa lewat
*Pengaturan → Kontrol layar sentuh* atau URL `?touch=1`.

## Cara menjalankan

Butuh Node.js (cek dengan `node -v` di terminal VS Code; unduh dari
nodejs.org kalau belum ada).

```bash
npm install
npm run dev
```

Buka URL yang muncul di terminal (biasanya `http://localhost:5173`).
Tambahkan `?lang=en` untuk bahasa Inggris, atau `?touch=1` untuk mencoba
kontrol sentuh di laptop.

## Tes otomatis

```bash
npm test                    # semua suite (±18 menit)
npm test -- movement touch  # hanya suite tertentu
SHOTS=1 npm test            # sekaligus simpan screenshot ke tests/screenshots/
npm test -- regresi         # regresi visual saja
UPDATE_VISUAL=1 npm test -- regresi   # perbarui gambar acuan (setelah perubahan tampilan yang disengaja)
```

`npm test` menyalakan server Vite sendiri lalu menjalankan Chrome/Edge yang
sudah terpasang di komputer (lewat `puppeteer-core`, tanpa mengunduh browser).
Bila browser tidak ditemukan, set `CHROME_PATH` ke lokasi `chrome.exe`/`msedge.exe`.

| Suite | Yang diuji |
|---|---|
| `01-movement` | Kecepatan jalan (1,35) & lari (4,0), FOV lari, Mika bangkit dari kursi, berjalan seiring pemain, melambai |
| `02-menus` | Layar judul, kualitas grafis, FPS, Galeri & Pencapaian (28), Mode Minigame (5 permainan) |
| `03-story` | Alur lengkap Babak 1 → Secret End, kantin, kenangan, pencapaian, ringkasan, New Game+ |
| `04-endings` | Menu jeda, jam & terlambat, checkpoint Lanjutkan, Bad/Best/Bittersweet End, hapus data |
| `05-language` | Bahasa Inggris dan ganti bahasa lewat Pengaturan |
| `06-touch` | Joystick tetap di tempatnya, tombol lari (ketuk & tahan), geser untuk melihat, tombol sentuh & HP bisa diketuk, petunjuk putar layar, satu ketukan = layar penuh & mendatar, Pasang Gim (Android & iPhone) |
| `07-visuals` | Cahaya & jam dinding mengikuti jam cerita, papan tulis per babak, dekorasi + collision, model Cuking, kamera orang ketiga (V), tangan bereaksi, sorotan Best End berdua, efek per tingkat grafis |
| `08-extras` | Benda yang bisa diperiksa & petunjuk, Buku Harian, Mode Foto, piket, Rara, petak umpet, labirin 3D, sore hujan, musik berlapis, jam berhenti di New Game+, fragmen surat, True End & layar judul |
| `09-denah` | Audit denah jendela, jendela pindah ke dinding luar, jendela dalam lorong ↔ kelas (lubang berpasangan), sinar tembus kaca ke isi kelas & halaman, atap & teritis, label "Intip"/"Lihat ke luar", halaman disembunyikan di taman |
| `10-fitur` | Denah (M), Oyen, suara mengikuti ruangan, congklak lawan Rara, log playtest, Pilih Babak, Galeri Alur & Musik, balasan surat M, Jalan-jalan Sore (uji banjir: tidak ada celah dinding dari halaman ke dalam gedung, keluar lewat pintu ujung, bunyi langkah per permukaan, bayangan halaman, culling isi ruangan, 6 sudut halaman) |
| `11-regresi-visual` | Enam sudut pandang tetap (kelas XI-B, Mika berseragam Kamis, lorong, kantin, lapangan, depan sekolah) dibandingkan piksel demi piksel di browser dengan `tests/visual-baseline/`. HUD disembunyikan, gambar diperkecil ke 192×108, batas 1,5% piksel berbeda / rata-rata 5. Bila acuan belum ada, suite membuatnya. Saat gagal (atau dengan `VISUAL_SAVE=1`), gambar sekarang & peta beda disimpan di `tests/screenshots/visual/`. Selama pengambilan gambar Mika & kipas angin dibekukan dan jam cerita dikunci agar hasilnya stabil. Acuan bergantung pada GPU/driver, jadi buat ulang di mesin yang dipakai menguji |
| `12-kehidupan-sekolah` | Seragam Kamis (batik/kardigan/asli), penanda tujuan 3D mengikuti pengaturan panduan, pengumuman Pak Darto, langkah rekaman CC0, suara bicara tokoh, bilah sinematik pilihan penting, overlay FPS, siswa VRM per kelas (dimuat bertahap) + menyapa siswa, Mika menunggu & tersipu, HP + tiga titipan, misi Oyen, papan "Siapa M?", Jalan-jalan bersama Mika + album + menyusul, culling lorong dari halaman |
| `13-stabilitas` | Tidak ada penghalang tak terlihat, daun pintu terbuka menahan pemain, tanpa bunyi langkah saat mendorong dinding, detak jam mengikuti jarumnya, konteks grafis terputus & browser tanpa WebGL 2, pesan paling banyak dua sekaligus (sisanya antre), penanda tujuan memudar bila ditatap dari dekat, tinggi kotak dialog tetap, Mika memberi jalan & berputar halus, Oyen berjalan pulang, keluar dari kelima minigame, konfirmasi hapus foto, draf balasan surat, HUD labirin di layar sentuh |
| `14-pembuka` | Layar judul & HUD bawah di lima ukuran layar: tidak ada yang bertumpuk atau keluar layar, satu tombol utama, kamera judul tidak menggeser pemain, Mika kembali ke bangkunya, prompt interaksi di bawah tengah |
| `15-tangan` | Tangan di kamera = lengan model Cuking dengan warna jaketnya, catatan berpindah dari meja ke tangan tanpa sempat hilang, ibu jari di muka & jari di balik kertas, kertas tidak tertutup kotak dialog (termasuk di layar ponsel), pintu menunggu tangan di gagangnya, pintu belakang tidak menembus kamera walau dibuka dari jarak rapat, kenangan berpindah dari meja ke tangan, telapak menempel di punggung Oyen, Oyen makan dari piringnya & tetap di taman saat ending, tangan sederhana bila model Cuking gagal dimuat |
| `16-duduk` | Semua 181 tempat duduk terdaftar, 180 di sekolah bisa dicapai dengan berjalan (uji banjir), satu dari tiap jenis diduduki (letak, arah hadap, tinggi mata, berdiri di tempat semula), kursi terisi Mika/siswa/Oyen, prioritas terhadap catatan, obrolan & piket, menoleh dibatasi, tombol jalan / joystick untuk berdiri, kamera orang ketiga |

Tes menunggu kondisi, bukan jeda tetap: sebelum menekan E, tes memanggil
`p.waitInteraction('npc')` (`tests/lib.mjs`), yang menunggu sampai prompt
interaksi benar-benar berganti. Setelah teleport, sasaran interaksi baru
dihitung di frame berikutnya, dan saat FPS rendah jeda 300 ms bisa belum cukup.

## Playtest

Panduan sesi uji coba bersama pemain (prosedur, lembar observasi,
kuesioner, dan cara memakai ringkasan permainan) ada di
[docs/playtest.md](docs/playtest.md).

## Build & deploy online

```bash
npm run build     # hasil di folder dist/
npm run preview   # coba hasil build di http://localhost:4173
```

`vite.config.js` memakai `base: './'`, jadi isi `dist/` bisa diunggah ke
subfolder mana pun. Pustaka dipisah dari kode game (`three`, `three-vrm`,
kode game): saat game diperbarui, browser pemain cukup mengunduh ulang chunk
game (±185 kB gzip), sedangkan three.js tetap diambil dari cache.

- **GitHub Pages** (otomatis): push repo ke GitHub. Lalu di
  *Settings → Pages → Source* pilih **GitHub Actions**. Workflow
  `.github/workflows/deploy.yml` akan mem-build dan mempublikasikan setiap
  ada push ke `main`/`master`. Alamatnya: `https://<user>.github.io/<repo>/`.
- **Netlify / Vercel**: impor repo, isi *build command* `npm run build` dan
  *output directory* `dist`.
- **Cloudflare**: *Workers & Pages → Create application → From Git repository*,
  nama proyek `fall-in-love` (harus sama dengan `name` di `wrangler.jsonc`),
  *build command* `npm run build`, *deploy command* `npx wrangler deploy`.
- **itch.io**: zip isi folder `dist/`, unggah sebagai proyek HTML.

## Model karakter

| File yang dimuat game | Tokoh | Model asli (`model-source/`) |
|---|---|---|
| `public/models/mika.vrm` (±3,4 MB) | Mika | `6493143135142452442.vrm` (±27 MB) — VRoid AvatarSample_B |
| `public/models/cuking.vrm` (±2,8 MB) | Cuking | `8329890252317737768.vrm` (±19 MB) — VRoid AvatarSample_C |
| `public/models/rara.vrm` (±3,1 MB) | Rara | `8590256991748008892.vrm` (±25 MB) — VRoid AvatarSample_A |

Ketiganya adalah model contoh resmi VRoid Studio (pixiv, VRoid Project);
lisensi di metadata VRM-nya mengizinkan pemakaian, modifikasi, dan
redistribusi, dan kredit tidak diwajibkan. Kredit tetap dicantumkan di sini:
**model karakter: AvatarSample_A, AvatarSample_B & AvatarSample_C,
VRoid Project (pixiv)**. Rara dimuat setelah Mika & Cuking, jadi tidak
menambah waktu loading awal.

### Siswa lain (`src/students.js`)

14 avatar sampel VRoid Studio (**VRM 1.0**), sumbernya `model-source/AvatarSample_<huruf>.vrm`
(±16–21 MB), dimuat dari `public/models/siswa/<huruf>.vrm` (±2 MB, total ±29 MB):

| Kelas | Kegiatan | Avatar |
|---|---|---|
| XI-A | piket: menyapu (X), mengobrol (W), menghapus papan (M), bersedekap (T) | X, W, M, T |
| XI-C | rapat OSIS: ketua berdiri mendekap map (Y), anggota duduk (Z, O, P), mencatat (V) | Y, Z, O, P, V |
| XI-E | ekskul musik: gitar (G), bergoyang (K), menonton (S), bertepuk tangan (L), bernyanyi (R) | G, K, S, L, R |

`AvatarSample_A.vrm` di `model-source/` **tidak dipakai**: itu tokoh yang sama
dengan Rara (AvatarSample_A versi VRM 1.0), jadi akan muncul "kembaran Rara".

**Lisensi — perlu diperhatikan sebelum dipublikasikan.** Berbeda dengan A/B/C di
atas, metadata lisensi di 15 file AvatarSample VRM 1.0 ini menulis: pemakaian avatar
*onlyAuthor*, *personalNonProfit* (non-komersial pribadi), redistribusi **tidak
diizinkan**, modifikasi **dilarang**, kredit **wajib**. Halaman syarat resmi VRoid
untuk model sampel tidak bisa dibuka otomatis saat dicek, jadi syarat resminya
belum terverifikasi. Konsekuensinya:
- tampilan avatar tidak diubah (tidak diwarnai ulang); yang diubah hanya format
  berkasnya (tekstur diperkecil ke WebP 512 px & geometri meshopt) agar muat di web;
- kredit dicantumkan di layar judul dan di sini: **avatar siswa: AvatarSample_G, K,
  L, M, O, P, R, S, T, V, W, X, Y, Z — © pixiv VRoid Project**;
- **sebelum game diunggah ke publik**, pastikan syarat resmi model sampel VRoid
  (vroid.pixiv.help → "Do VRoid Studio's sample models come with conditions of
  use?") mengizinkan berkas VRM-nya disajikan di situs web. Bila tidak, ganti
  dengan model yang lisensinya mengizinkan redistribusi.

Teknis: model VRM 1.0 menghadap +Z, sedangkan pose `animator.js` disusun untuk
VRM 0.x (menghadap −Z) — tiap kuaternion tulang dicerminkan terhadap sumbu Y
(x, z dibalik) lewat hook `post` animator. Skala dari tinggi mata (tinggi badan
1,52–1,70 m); siswa yang duduk diturunkan sampai pinggulnya di 0,55 m (dudukan kursi).
Map ketua OSIS diletakkan ulang tiap frame dari tulang lengan kirinya: tegak 0,16 m
di depan badan, tepinya di titik lengan bawah yang sudah ≥ 7 cm di depan map, jadi
lengan selalu di depan map dan dada/jari tidak menembusnya (dicek per verteks).

File di `public/models/` adalah versi terkompresi dua tahap: teksturnya
diubah ke WebP 2048 px (`EXT_texture_webp`), lalu geometrinya — terutama
morph target ekspresi wajah — dikompres **tanpa kehilangan data** dengan
`EXT_meshopt_compression` (±8,5 MB → ±3 MB per model). Dekodernya bawaan
three.js dan dipasang di loader (`setMeshoptDecoder`). Folder `model-source/`
tidak ikut ter-deploy. Tinggi Cuking disesuaikan otomatis saat dimuat
(tinggi mata model = tinggi mata kamera 1,5 m).

Untuk mengganti model:

1. Taruh file `.vrm` baru di `model-source/`.
2. Jalankan:

   ```bash
   npm install --no-save sharp meshoptimizer@0.21.0
   node model-source/compress-vrm.cjs model-source/<model>.vrm public/models/mika.vrm
   node model-source/meshopt-vrm.mjs public/models/mika.vrm public/models/mika.vrm
   # ganti mika.vrm dengan cuking.vrm (tokoh pemain) atau rara.vrm
   # siswa (VRM 0.x & 1.0 didukung): tekstur dibatasi 512 px
   node model-source/compress-vrm.cjs --max=512 model-source/AvatarSample_G.vrm public/models/siswa/g.vrm
   node model-source/meshopt-vrm.mjs public/models/siswa/g.vrm public/models/siswa/g.vrm
   ```

   `meshopt-vrm.mjs` memeriksa sendiri bahwa hasil dekodenya sama dengan
   aslinya sebelum menulis file, dan berhenti kalau ada yang berbeda.

Pose dan animasi di `animator.js` (duduk, berdiri, berjalan, melambai,
menggenggam tangan, meraih, membaca kertas) disusun per tulang lewat kode,
tanpa file motion capture (genggaman tangan & lengan orang pertama memakai IK
dua ruas di `hand-rig.js`), dan disetel untuk model
**VRM 0.x** dari VRoid (menghadap -Z, dengan ekspresi Joy/Sorrow/Angry/Fun/
Surprised dan mulut A/I/O). Model lain dengan proporsi berbeda mungkin perlu
menyetel ulang sudut di `STAND_POSE`, `SIT_POSE`, `CLIPS` dan `OVERLAYS`.

Seragam Kamis (`src/uniform.js`) memakai koordinat atlas tekstur model Mika ini
(`JACKET_RECT`, `TOP_RECT`). Bila model Mika diganti, sesuaikan koordinatnya
atau pilih *Pengaturan → Pakaian Mika → Pakaian asli model*.

## Huruf

Judul, kartu babak, dan ending memakai **Yeseva One** (© The Yeseva One Project
Authors, lisensi SIL Open Font License 1.1). Berkasnya disimpan di
`public/fonts/` bersama lisensinya, jadi game tidak memuat apa pun dari situs lain.
Segel lilin M dan ikon menu adalah gambar vektor (SVG) di `index.html`.

## Audio

Musik, efek, suasana, dan suara bicara tokoh disintesis lewat kode (Web Audio).
Pengecualiannya hanya rekaman langkah kaki di `public/audio/steps/`:
**"Impact Sounds" oleh Kenney (www.kenney.nl), lisensi CC0 1.0** — bebas dipakai,
kredit tidak wajib tetapi dicantumkan di sini. Berkas lisensinya ikut disertakan
(`LICENSE-Kenney-CC0.txt`). Yang dipakai hanya 10 berkas (5 lantai keras, 5 rumput).
Suara bicara tokoh **bukan rekaman suara**. Bila ingin interjeksi rekaman sungguhan
(mis. "eh?", "hehe"), rekaman suara pengisi suara perlu disiapkan terlebih dahulu.

## Struktur folder

```
fall-in-love-web/
├── index.html               # layar judul, loading, cutscene, menu jeda, modal kontrol
├── vite.config.js
├── .github/workflows/       # deploy otomatis ke GitHub Pages
├── docs/                    # GDD.md (dokumen desain), playtest.md, kuesioner.md
├── tests/                   # tes end-to-end (npm test)
│   ├── run.mjs              # menyalakan Vite + browser, menjalankan suite
│   ├── lib.mjs              # helper tes
│   ├── suites/              # 01-movement … 16-duduk
│   └── visual-baseline/     # gambar acuan regresi visual
├── model-source/            # model VRM asli + skrip kompresi (tidak di-deploy)
├── public/models/           # mika.vrm, cuking.vrm, rara.vrm — model yang dimuat game
│   └── siswa/               # 14 avatar siswa (g … z.vrm, tekstur 512 px)
├── public/fonts/            # Yeseva One (huruf judul, 17 kB) + lisensinya
├── public/audio/steps/      # 10 rekaman langkah CC0 (Kenney) + lisensinya
└── src/
    ├── main.js              # titik masuk: menyambungkan modul + main loop
    ├── world.js             # dunia 3D: kelas, lorong, kantin, pintu, catatan, surat, kenangan, taman
    ├── player.js            # pointer lock, jalan/lari + collision, kamera sinematik
    ├── flow.js              # alur cerita: state machine, interaksi, jam, checkpoint, ending
    ├── input.js             # keyboard
    ├── touch.js             # kontrol layar sentuh
    ├── fullscreen.js        # mode gim di ponsel: layar penuh, mendatar, pasang di layar utama
    ├── device.js            # deteksi layar sentuh
    ├── i18n.js              # bahasa (Indonesia / English)
    ├── menu.js              # menu jeda, pengaturan, galeri (ending, pencapaian, foto, alur, musik), Pilih Babak, Mode Minigame
    ├── title-scene.js       # adegan 3D di balik judul, cutscene & intro (sudut kamera, jam, Mika di jendela)
    ├── intro.js             # layar intro "Surat dari M"
    ├── session.js           # status sesi bersama antar modul
    ├── dialog.js            # UI dialog: pilihan, Kembali, Riwayat, Auto/Skip
    ├── story.js             # seluruh naskah, kenangan, info ending
    ├── chatter.js           # celetukan Mika (balon ucapan)
    ├── achievements.js      # daftar pencapaian + notifikasi
    ├── fx.js                # efek layar ending (senja, redup, glitch, CRT)
    ├── state.js             # daftar state, aturan ending, data progres
    ├── save.js              # localStorage: pengaturan, checkpoint, galeri, pencapaian, rekor
    ├── npc.js               # Mika (VRM): animasi, ekspresi, gerak bibir, berjalan, menoleh
    ├── cuking.js            # tubuh Cuking (VRM): orang pertama/ketiga, duduk, bayangan
    ├── animator.js          # animasi berbasis kode untuk Mika & Cuking
    ├── hands.js             # tangan orang pertama: meraih, memegang gagang, kertas & kenangan, mengelus
    ├── hand-rig.js          # rangka lengan & jari: IK, bentuk jari, lengan yang dipotong dari model
    ├── handhold.js          # genggaman Mika & Cuking di bangku taman (Best End)
    ├── audio.js             # musik, efek suara, suasana per lokasi
    ├── ui.js                # prompt, HUD, jam, toast, kompas, kartu babak, layar ending, FPS
    ├── scene.js             # scene, kamera, renderer, pencahayaan, kualitas grafis
    ├── environment.js       # geometri kelas & lorong (dinding berlubang pintu/jendela, penggabungan mesh)
    ├── floorplan.js         # denah dunia: tapak bangunan, apa di balik tiap dinding, rencana & audit jendela
    ├── exterior.js          # halaman sekolah, atap, pagar, kubah langit, rintangan halaman (Jalan-jalan Sore)
    ├── scenery.js           # jam cerita → cahaya & langit; kaca jendela, jam dinding, papan tulis, berkas cahaya
    ├── decor.js             # dekorasi lorong: papan nama kelas, loker, mading, poster, piala
    ├── textures.js          # tekstur buatan kode (kayu, keramik, teraso, rumput, paving, poster, mading)
    ├── atmosphere.js        # taman: rumput bergoyang, daun gugur, pegunungan, gedung jauh
    ├── post.js              # bloom + color grading per lokasi (grafis Tinggi)
    ├── locations.js         # taman belakang, kantin, langit senja
    ├── collision.js         # deteksi tabrakan
    ├── rara.js              # Rara (VRM) di kantin: petunjuk & "tersangka" M, ajakan congklak
    ├── congklak-prop.js     # papan congklak 3D di meja kantin
    ├── kucing.js            # Oyen si kucing sekolah (teras / lorong) + misi ikan & mengikuti
    ├── phone.js             # HP (H): pesan & titipan Nadia / Sinta / Rara
    ├── album.js             # Jalan-jalan bersama Mika: Album Kenaikan Kelas
    ├── students.js          # 14 siswa VRM per kelas (dimuat bertahap, pose kegiatan, bisa disapa)
    ├── announce.js          # pengumuman Pak Darto lewat pengeras suara
    ├── uniform.js           # seragam Kamis: batik Mika, kardigan saat hujan
    ├── denah.js             # Denah sekolah (M)
    ├── soundscape.js        # suara mengikuti ruangan (jendela luar, gumaman kelas, sudut halaman)
    ├── letter-reply.js      # balasan surat M setelah True End
    ├── playlog.js           # log playtest lokal (CSV/JSON)
    ├── inspect.js           # benda yang bisa diperiksa (mading, kalender, jam, loker, jendela)
    ├── duduk.js             # semua tempat duduk yang bisa diduduki Cuking
    ├── diary.js             # Buku Harian (J)
    ├── photo.js             # Mode Foto (P)
    ├── piket.js             # piket opsional: papan tulis, kursi, pilah sampah
    ├── maze3d.js            # labirin pagar tanaman 3D (Babak 5)
    ├── weather.js           # gerimis di luar ruangan (varian sore hujan)
    ├── gamepad.js           # dukungan gamepad
    ├── perf.js              # grafis adaptif (turunkan kualitas bila FPS rendah)
    ├── minigame-kit.js      # poin, tingkat kesulitan, panel kalah (coba lagi / bantuan / lewati)
    └── minigame-*.js        # Engklek, SOS, Gembok, Labirin 2D, Congklak
```

## Debug (mode dev saja)

Saat `npm run dev`, objek `window.__game` tersedia di console browser.
Contoh:

- `__game.state`, `__game.ap`, `__game.mika`, `__game.clock`, `__game.checkpoint`
- `__game.speed`, `__game.running`, `__game.speeds` (kecepatan jalan/lari)
- `__game.achievements`, `__game.minigameStats`, `__game.graphics`, `__game.summary`
- `__game.cuking`, `__game.view`, `__game.hands`, `__game.handHold` (tubuh Cuking, mode kamera, tangan, genggaman)
- `__game.daylight`, `__game.board`, `__game.post`, `__game.atmosphere` (suasana & efek)
- `__game.teleport(-3.8, 20)`
- `__game.switchState('EPILOG_TAMAN')`
- `__game.setClock(870)` (atur jam cerita, dalam menit sejak 00.00)
- `__game.weather`, `__game.mikaLayer`, `__game.hideSeek`, `__game.maze`, `__game.piket`, `__game.rara`
- `__game.cat`, `__game.soundscape`, `__game.map`, `__game.jukebox`, `__game.playlogCount`, `__game.rooms`
- `__game.freeRoam` (Jalan-jalan Sore: sudut halaman yang sudah didatangi, batas, zona suasana)
- `__game.windows` (daftar jendela: ruang, jenis luar/dalam, apa yang terlihat),
  `__game.windowAudit` (periksa ulang denah), `__game.exterior` (halaman & atap),
  `__game.rayProbe([x,y,z], [dx,dy,dz])` (benda padat pertama yang terlihat, kaca dilewati),
  `await __game.measureRender()` (draw call & segitiga satu frame),
  `__game.roomCull` (Jalan-jalan Sore: isi ruangan mana yang sedang digambar dari halaman),
  `__game.frameInfo` (draw call, segitiga & tingkat grafis frame terakhir)
- `__game.phone`, `__game.openPhone()`, `__game.mikaIdle`, `__game.mikaIdleMove('phone')`,
  `__game.mikaUniform`, `__game.students`, `__game.announce`, `__game.forceAnnouncement('piket')`,
  `__game.voice`, `__game.steps`, `__game.album`, `__game.setMGuess('mika')`
- `window.__forceRain = true` sebelum mulai baru → paksa sore hujan;
  `window.__forceTrueEnd = true` → paksa True End di taman

Objek ini tidak ikut ke hasil `npm run build`. Untuk menghapus data
tersimpan, gunakan **Pengaturan → Hapus semua data**.

## Menyesuaikan

- **Kecepatan**: `MIKA_WALK_SPEED` (`src/npc.js`) dipakai juga sebagai
  kecepatan jalan pemain; `RUN_SPEED` ada di `src/player.js`.
- **Lamanya jam cerita**: `REAL_SECONDS_PER_MINUTE` dan `CHAPTER_CLOCK` di `src/flow.js`.
- **Tata letak ruangan**: furnitur dibuat dari primitif kotak di
  `src/environment.js`. Meja berdua diatur lewat `CLASS_LAYOUT` (`pairs` = kolom
  meja, `seat` = jarak kursi dari pusat meja, `rows` = baris, `desk` = ukuran
  meja); kotak tabrakan ikut dari angka yang sama. Bangku Mika, catatan "M",
  kursi piket, benda kenangan, meja Bagas, jalur Mika di Babak 2, tempat
  sembunyi petak umpet, dan kursi siswa VRM dihitung lewat `classChair()` /
  `classDesk()`, jadi ikut berpindah bila tata letaknya diubah. Lebar bersih
  ruang jalan saat ini: lorong tengah 1,14 m, lorong antar-kolom 1,04 m,
  antar-baris 1,04 m, tepi dinding ±1,0 m (pemain berjari-jari 0,35 m). Ukuran
  ruangan ada di `CLASSROOM_SIZE`. Kantin ada di `createCanteen()`
  (`src/locations.js`).
- **Jendela & halaman**: jangan menaruh jendela secara manual — atur
  `CORRIDOR_WINDOW_SLOTS` / posisi ruang, lalu `src/floorplan.js` memilih dinding
  yang menghadap ke luar (atau membuat jendela dalam ke kelas di baliknya).
  Saat `npm run dev`, console memberi peringatan bila ada jendela yang
  menghadap tembok. Isi halaman (pohon, lapangan, gedung kelas X) ada di
  `src/exterior.js`; pohon yang menembus gedung otomatis tidak dipasang.
  Benda halaman yang ditambahkan perlu kotak tabrakannya di `yardObstacles()`
  (dipakai Jalan-jalan Sore); tes `10-fitur` memeriksa tidak ada celah
  dinding dari halaman ke dalam gedung. Benda halaman yang boleh melempar
  bayangan didaftarkan lewat materialnya di `YARD_CASTERS`, dan permukaan tanah
  baru perlu masuk `PAVED` agar bunyi langkahnya (`groundAt()`) ikut benar.
- **Performa halaman**: dari halaman, isi ruangan yang tidak mungkin terlihat
  tidak digambar (`updateRoomCulling()` di `src/world.js`). Sebuah ruangan dianggap
  terlihat bila ada jendela luarnya yang menghadap kamera **dan** garis ke jendela
  itu tidak terhalang blok gedung lain, atau pintunya terlihat lewat pintu ujung
  lorong. Lorong (pintu, loker, dekor) ikut di-cull, kecuali bila kamera ≤ 12 m dari
  jendela kelas yang terlihat (lorong bisa diintip menembus kelas). Benda yang
  di-cull adalah mesh yang seluruhnya di dalam muka dalam dinding; dinding sendiri
  tidak pernah. Penyembunyian lewat *layer* kamera, jadi ikut keluar dari pass
  bayangan dan tidak bentrok dengan logika lain yang menyalakan/mematikan benda.
  Struktur lorong, kantin, dan dekor lorong (per ruang) juga digabung per material.
  Terukur (grafis Tinggi, 1280×720, semua pass): teras 757 → 400 draw call,
  lapangan 916 → 507, gerbang depan 699 → 220, kebun 771 → 395.
- **Performa siswa VRM** (`src/students.js`): siswa sebuah kelas hanya digambar &
  digerakkan bila kamera di dalam kelas itu atau di lorong ≤ 12 m dari pusat
  kelasnya. Tingkat detail menurut jarak: < 4 m garis luar MToon + bayangan + rambut/rok
  (spring bone), < 6,5 m rambut/rok saja, lebih jauh polos (garis luar & bayangan
  masing-masing menggambar ulang seluruh model). Satu avatar ±15–22 draw call &
  30–50 ribu segitiga. Terukur di XI-C (5 siswa, dari belakang kelas, Tinggi
  1280×720): 542 → 677 draw call (+135) & 244 → 540 ribu segitiga dibanding kelas
  kosong.
