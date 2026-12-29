// src/session.js — Status sesi bersama antar modul (bukan progres cerita)
// ─────────────────────────────────────────────────────────────────────────────
// Progres cerita ada di state.js (gameState). Di sini hanya status sementara
// yang dibaca banyak modul: transisi, kamera sinematik, menu yang terbuka.
export const session = {
  pendingTransition:   false, // fade/kartu babak/jalan sinematik — input pemain ditahan
  introDone:           false, // tombol "Mulai Cerita" di layar intro sudah diklik
  continueRun:         false, // pemain memilih "Lanjutkan" di layar judul
  freeRoam:            false, // Jalan-jalan Sore (mode bebas tanpa cerita, dari layar judul)
  walkWithMika:        false, // Jalan-jalan Sore bersama Mika (terbuka setelah Best/True End)
  cinematicLookTarget: null,  // THREE.Vector3 — kamera menoleh halus ke sini saat mouse lepas
  cinematicTrackMika:  false, // kamera mengikuti kepala Mika (mis. Mika berjalan pergi)
  cinematicSpeed:      3,     // kecepatan kamera menoleh (lebih kecil = lebih pelan, mis. ke matahari)
  cinematicShot:       null,  // { pos, target: Vector3|'mika', speed, lookSpeed, safe?, fp? } — sorotan kamera ending (tubuh Cuking terlihat; fp = tanpa kepala)
  minigameMode:        false, // sedang di Mode Minigame (dari layar judul)
  corridorHints:       false, // petunjuk pintu bercahaya & kenangan di lorong aktif
  ended:               false, // layar ending sudah tampil
  chapterLabel:        '',    // ditampilkan di menu jeda
  /** Panel dalam permainan yang memegang input (periksa benda / buku harian / mode foto):
   *  { id, onKey(e) } atau null. Dialog & menu jeda tidak ikut campur selama terbuka. */
  panel:               null,
  /** Diisi menu.js — true bila ada modal (pengaturan/galeri/konfirmasi/kontrol) terbuka. */
  isMenuOpen:          () => false,
};
