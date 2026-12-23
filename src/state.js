// src/state.js — State Machine & Data Global Game

// ── Daftar State ─────────────────────────────────────────────────────────────
export const GAME_STATES = {
  START: 'START',

  // ── Babak 1: Di Dalam Kelas ───────────────────────────────────────────────
  EKSPLORASI_1:       'EKSPLORASI_1',       // Baca catatan di meja → temui Mika
  MINIGAME_2_ENGKLEK: 'MINIGAME_2_ENGKLEK', // Minigame: Engklek (injak kotak 1–8 berurutan)

  // ── Babak 2: Di Lorong Utama ──────────────────────────────────────────────
  EKSPLORASI_2:       'EKSPLORASI_2',       // Buka pintu belakang, temui Mika di meja SOS
  MINIGAME_3_SOS:     'MINIGAME_3_SOS',     // Minigame: Board Game SOS 5×5 melawan Mika

  // ── Babak 3: Ujung Lorong ─────────────────────────────────────────────────
  EKSPLORASI_3:       'EKSPLORASI_3',       // Ikuti Mika ke pintu di ujung lorong
  MINIGAME_4_GEMBOK:  'MINIGAME_4_GEMBOK',  // Babak 4: Gembok angka 4 digit (petunjuk tersebar di dialog)

  // ── Babak 5: Labirin → Epilog ─────────────────────────────────────────────
  MINIGAME_5_LABIRIN: 'MINIGAME_5_LABIRIN', // Pintu terbuka → Mika keluar lebih dulu
  LABIRIN_3D:         'LABIRIN_3D',         // Labirin pagar tanaman 3D menuju gerbang taman
  EPILOG_TAMAN:       'EPILOG_TAMAN',       // Taman belakang — percakapan terakhir dengan Mika

  // ── Endings ───────────────────────────────────────────────────────────────
  ENDING_C:    'ENDING_C',    // Routing node — tentukan ending dari pilihan & poin
  ENDING_BEST: 'ENDING_BEST', // Best End        — jawaban terakhir hangat + poin cukup
  ENDING_A:    'ENDING_A',    // Bittersweet End — selain itu
  ENDING_B:    'ENDING_B',    // Bad End         — terlalu sering menjawab dingin
  ENDING_S:    'ENDING_S',    // Secret End      — baca surat rahasia + poin cukup + pilih jawaban rahasia
  ENDING_T:    'ENDING_T',    // True End        — keempat fragmen surat terkumpul (pilihan: tetap / lepaskan)

  // ── Mode bebas (terbuka setelah tamat sekali) ─────────────────────────────
  JALAN_JALAN: 'JALAN_JALAN', // Jalan-jalan Sore — sekolah & halaman tanpa cerita
};

// ── Aturan ending (satu sumber kebenaran, dipakai main.js & story.js) ────────
export const RULES = {
  BAD_END_COLD_CHOICES: 2,   // ≥ 2 jawaban dingin dari 3 pilihan pertama → Mika pergi
  BEST_END_MIN_AP:      60,  // poin minimal Best End (dihitung setelah pilihan terakhir)
  SECRET_OPTION_MIN_AP: 55,  // poin minimal agar jawaban rahasia muncul di pilihan terakhir
};

// ── Data Progres Global ───────────────────────────────────────────────────────
// Nilai awal dibuat ulang oleh freshState() — array/objek tidak pernah dibagi
// antar permainan (aman untuk reset & pemulihan checkpoint).
function freshState() {
  return {
    current:             GAME_STATES.START,
    affectionPoints:     0,
    coldChoices:         0,     // jumlah jawaban dingin yang dipilih
    noteRead:            false, // catatan di meja sudah dibaca
    secretItemFound:     false,
    secretItemCollected: false,
    engklekWon:          false,
    sosWon:              false,
    gembokWon:           false,
    labirinWon:          false,
    finalWarm:           false, // jawaban hangat di pilihan terakhir
    secretRoute:         false, // memilih jawaban rahasia di pilihan terakhir
    memories:            [],    // id kenangan yang ditemukan di kelas-kelas kosong & kantin

    // ── Minigame & dunia (pengembangan Tahap 2–4) ──
    minigameResults:     {},    // { engklek: {won, helped, ap}, ... } — poin minigame sekali saja
    reactions:           {},    // { engklek: 'warm'|'neutral'|'cold' } — pilihan reaksi setelah minigame
    esTehBet:            null,  // taruhan SOS: 'mika' (Mika traktir) | 'cuking' | 'seri'
    clues:               [],    // petunjuk gembok yang ditemukan di dunia: bulan / minggu / hari / jam
    mazeBonus:           false, // bunga di jalan buntu labirin ditemukan
    mazeHelped:          false, // jejak kelopak dinyalakan di labirin
    piket:               [],    // tugas piket yang diselesaikan: papan / kursi / sampah
    raraTalks:           0,     // berapa kali mengobrol dengan Rara
    suspectRara:         false, // sempat menduga Rara adalah "M"
    congklak:            null,  // congklak lawan Rara di kantin: 'menang' | 'kalah' | null (belum main)
    wantHideSeek:        false, // setuju main petak umpet di awal Babak 3
    hideSeekFound:       null,  // petak umpet Babak 3: true ketemu / false menyerah / null belum
    quizScore:           null,  // kuis perhatian di taman (0–3)
    inspected:           [],    // benda yang sudah diperiksa dari dekat (loker, mading, ...)
    rainy:               false, // varian sore hujan
    trueStay:            false, // True End: "Tetap di sini"
    trueRelease:         false, // True End: "Lepaskan"

    // ── Statistik permainan (ringkasan di layar ending & pencapaian) ──
    choiceTones:         { warm: 0, neutral: 0, cold: 0 },
    lateChapters:        [],    // babak yang jam ceritanya sempat "mentok" (terlambat)
    playTime:            0,     // detik bermain (tanpa jeda / menu)
    gembokUsedLog:       false, // membuka Riwayat Dialog saat memecahkan gembok
    guideUsed:           false, // kompas & penanda tujuan sempat menyala saat menjelajah

    // ── HP Cuking & titipan teman (phone.js) ──
    phone:               [],    // pesan: { from, text, me?, read }
    favors:              { nadia: null, sinta: null, rara: null }, // null | 'active' | 'done' | 'declined'
    // ── Misi Oyen (kucing) ──
    oyenFish:            false, // sudah minta ikan di kantin
    oyenFed:             false, // ikan sudah diberikan
    oyenFollowed:        false, // Oyen sempat mengikuti pemain
    // ── Papan "Siapa M?" di buku harian ──
    mGuess:              null,  // 'mika' | 'rara' | 'ragu' | null
  };
}

export const gameState = {
  ...freshState(),
  reset() { Object.assign(this, freshState()); },
  /** Pulihkan dari salinan JSON (checkpoint) — field baru yang belum ada memakai nilai awal. */
  restoreFrom(saved = {}) {
    const base = freshState();
    for (const k of Object.keys(base)) {
      const v = saved[k];
      if (v === undefined || v === null && base[k] !== null) continue;
      if (Array.isArray(base[k])) base[k] = Array.isArray(v) ? [...v] : base[k];
      else if (base[k] && typeof base[k] === 'object') base[k] = { ...base[k], ...(typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : {}) };
      else base[k] = v;
    }
    Object.assign(this, base);
  },
};
