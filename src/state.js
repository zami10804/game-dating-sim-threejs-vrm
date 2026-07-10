// src/state.js — State Machine & Data Global Game

// ── Daftar State ─────────────────────────────────────────────────────────────
export const GAME_STATES = {
  START: 'START',

  // ── Babak 1: Di Dalam Kelas ───────────────────────────────────────────────
  EKSPLORASI_1:       'EKSPLORASI_1',       // Kelas XI-A — temui siswi sekelas, dengar info Mika
  MINIGAME_2_ENGKLEK: 'MINIGAME_2_ENGKLEK', // Minigame: Engklek (klik kotak 1–8 berurutan)

  // ── Babak 2: Di Lorong Utama ──────────────────────────────────────────────
  EKSPLORASI_2:       'EKSPLORASI_2',       // Lorong — buka pintu belakang, temui Mika di meja SOS
  MINIGAME_3_SOS:     'MINIGAME_3_SOS',     // Minigame: Board Game SOS 4×4 melawan Mika

  // ── Babak 3: Ujung Lorong ─────────────────────────────────────────────────
  EKSPLORASI_3:       'EKSPLORASI_3',       // Lorong — ikuti Mika menuju pintu biru di ujung
  MINIGAME_4_GEMBOK:  'MINIGAME_4_GEMBOK',  // Minigame: Gembok Angka 4 digit (hint: 4-1-8-2)

  // ── Babak 4: Labirin ──────────────────────────────────────────────────────
  MINIGAME_5_LABIRIN: 'MINIGAME_5_LABIRIN', // Minigame: Navigasi Labirin 11×11 dalam 90 detik

  // ── Endings ───────────────────────────────────────────────────────────────
  ENDING_A: 'ENDING_A', // Bittersweet End — afeksi cukup tapi tidak maksimal
  ENDING_B: 'ENDING_B', // Bad End         — terlalu ragu sejak awal
  ENDING_C: 'ENDING_C', // Routing node    — cek secret item & total poin lalu arahkan ke ending
  ENDING_S: 'ENDING_S', // Secret End      — temukan surat rahasia + raih poin cukup
};

// ── Data Progres Global ───────────────────────────────────────────────────────
export const gameState = {
  current:             GAME_STATES.START,
  affectionPoints:     0,
  secretItemFound:     false,
  secretItemCollected: false,
  gembokWon:           false,
  sosWon:              false,
  engklekWon:          false, // true = menang; false = skip/belum main → risiko Bad End

  reset() {
    this.current             = GAME_STATES.START;
    this.affectionPoints     = 0;
    this.secretItemFound     = false;
    this.secretItemCollected = false;
    this.gembokWon           = false;
    this.sosWon              = false;
    this.engklekWon          = false;
  },
};