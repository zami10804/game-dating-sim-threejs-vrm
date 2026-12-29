// src/save.js — Data tersimpan di localStorage browser
// ─────────────────────────────────────────────────────────────────────────────
//  settings   : volume, sensitivitas mouse, kecepatan teks, auto/skip, panduan
//  endings    : ending yang sudah terbuka (galeri)
//  playCount  : jumlah permainan yang sudah tamat (New Game+)
//  lastEnding : ending terakhir — Mika "ingat" di permainan berikutnya
//  checkpoint : progres terakhir per babak (tombol "Lanjutkan")
//  seen       : hash baris dialog yang sudah pernah dibaca (untuk Skip)
//  achievements : pencapaian yang sudah terbuka { id: timestamp }
//  minigames  : rekor Mode Minigame { engklek: { played, won, best } ... }

const KEY = 'surat-dari-m.save.v1';

export const DEFAULT_SETTINGS = {
  musicVol:   0.7,
  sfxVol:     0.8,
  mouseSens:  1.0,   // pengali kecepatan pandangan mouse
  textSpeed:  3,     // 1 (lambat) … 5 (instan)
  autoDelay:  2,     // 1 (cepat) … 3 (lambat) jeda mode Auto
  skipUnread: false, // Skip juga melewati teks yang belum pernah dibaca
  showGuide:  true,  // kompas & penanda tujuan
  graphics:   null,  // 'rendah' | 'sedang' | 'tinggi' (null = dipilih otomatis saat pertama main)
  showFps:    false, // penghitung FPS di pojok layar
  headBob:    true,  // kamera sedikit bergoyang saat berjalan / FOV melebar saat lari
  touch:      'auto',// kontrol layar sentuh: 'auto' | 'on' | 'off'
  autoFull:   true,  // ponsel: sentuhan pertama menyalakan layar penuh & posisi mendatar
  lang:       'id',  // 'id' | 'en' — berlaku setelah halaman dimuat ulang
  view:       'fp',  // kamera: 'fp' orang pertama | 'tp' orang ketiga (tombol V)
  autoGraphics: true,   // turunkan grafis otomatis bila FPS < 30 selama 5 detik
  renderScale:  1,      // 1 | 0.85 | 0.7 — resolusi render (lebih kecil = lebih ringan)
  textSize:     'normal', // 'normal' | 'besar' | 'sangat' — ukuran teks dialog
  highContrast: false,  // kotak dialog & balon ucapan kontras tinggi
  jacketColor:  'hitam',// warna jaket Cuking
  hairColor:    'asli', // warna rambut Cuking
  mikaOutfit:   'kamis',// 'kamis' (batik / kardigan saat hujan) | 'asli' (pakaian model)
  difficulty:   'normal', // 'cerita' | 'normal' | 'tantangan' — tingkat kesulitan minigame
  playlog:      true,   // catat log playtest lokal (hanya di perangkat ini)
  typeBlips:    true,   // suara ketik dialog berbeda per tokoh
};

export const ENDING_IDS = ['BEST', 'A', 'B', 'S'];

function blank() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    endings: {},
    playCount: 0,
    lastEnding: null,
    checkpoint: null,
    seen: [],
    achievements: {},
    minigames: {},
    photos: [],      // mode foto: [{ t, img (JPEG kecil, dataURL), place }] — maks MAX_PHOTOS
    trueEnd: null,   // True End: 'tetap' (Tetap di sini) | 'lepas' (Lepaskan)
    chapterSaves: {},// Pilih Babak: checkpoint awal tiap babak yang pernah dicapai { B2: cp, ... }
    letterReply: null, // balasan surat M setelah True End: { text, t }
    album: {},       // Album Kenaikan Kelas (Jalan-jalan Sore bersama Mika): { spotId: { img, t } }
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const data = JSON.parse(raw);
    const base = blank();
    return {
      ...base, ...data,
      settings: { ...base.settings, ...(data.settings || {}) },
      endings:  { ...(data.endings || {}) },
      seen:     Array.isArray(data.seen) ? data.seen : [],
      achievements: { ...(data.achievements || {}) },
      minigames:    { ...(data.minigames || {}) },
      photos:       Array.isArray(data.photos) ? data.photos : [],
      chapterSaves: data.chapterSaves && typeof data.chapterSaves === 'object' ? { ...data.chapterSaves } : {},
      album:        data.album && typeof data.album === 'object' ? { ...data.album } : {},
    };
  } catch (e) {
    return blank();
  }
}

const data = load();
const seenSet = new Set(data.seen);

let _persistTimer = null, _saveWarned = false;
let _wiped = false; // setelah "Hapus semua data", jangan tulis ulang saat halaman ditutup
function persist(now = false) {
  if (_wiped) return;
  const write = () => {
    _persistTimer = null;
    data.seen = Array.from(seenSet);
    // Penyimpanan penuh: progres lebih penting daripada foto lama — buang foto tertua lalu coba lagi
    for (;;) {
      try { localStorage.setItem(KEY, JSON.stringify(data)); return; } catch (e) {
        if (data.photos.length) { data.photos.pop(); continue; }
        if (!_saveWarned) { _saveWarned = true; window.dispatchEvent(new Event('game:save-failed')); }
        return;
      }
    }
  };
  if (now) { if (_persistTimer) clearTimeout(_persistTimer); write(); return; }
  if (!_persistTimer) _persistTimer = setTimeout(write, 400);
}
window.addEventListener('beforeunload', () => persist(true));

// ── Pengaturan ──────────────────────────────────────────────────
const settingListeners = [];
export function getSettings() { return data.settings; }
export function setSetting(key, value) {
  data.settings[key] = value;
  persist();
  for (const fn of settingListeners) fn(key, value, data.settings);
}
export function onSettingsChange(fn) { settingListeners.push(fn); }
export function resetSettings() {
  // Bahasa & kualitas grafis tidak ikut di-reset (bahasa butuh muat ulang;
  // grafis sudah dipilih otomatis sesuai perangkat)
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    if (k === 'lang' || k === 'graphics') continue;
    setSetting(k, DEFAULT_SETTINGS[k]);
  }
}
/** Simpan seketika (mis. sebelum halaman dimuat ulang untuk ganti bahasa). */
export function flushSave() { persist(true); }

// ── Baris dialog yang sudah dibaca ─────────────────────────────
function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
export function lineKey(who, text) { return hash(who + '|' + text); }
export function isSeen(key) { return seenSet.has(key); }
export function markSeen(key) {
  if (seenSet.has(key)) return;
  seenSet.add(key);
  persist();
}

// ── Checkpoint ──────────────────────────────────────────────────
export function getCheckpoint() { return data.checkpoint; }
export function saveCheckpoint(cp) {
  data.checkpoint = { ...cp, savedAt: Date.now() };
  // Salinan untuk Pilih Babak (tanpa riwayat dialog agar save tetap kecil)
  if (cp.id) data.chapterSaves[cp.id] = { ...cp, backlog: [], savedAt: Date.now() };
  persist(true);
}

// ── Pilih Babak ─────────────────────────────────────────────────
/** Babak yang sudah pernah dicapai (selain Babak 1 yang selalu tersedia). */
export function getChapterSaves() { return data.chapterSaves; }
/** Jadikan awal babak `id` sebagai checkpoint aktif — lalu mulai dengan "Lanjutkan". */
export function useChapterSave(id) {
  const cp = data.chapterSaves[id];
  if (!cp) return false;
  data.checkpoint = { ...cp, savedAt: Date.now(), fromChapterSelect: true };
  persist(true);
  return true;
}

// ── Balasan surat M (setelah True End) ─────────────────────────
export function getLetterReply() { return data.letterReply; }
export function saveLetterReply(text) {
  data.letterReply = text ? { text: String(text).slice(0, 1200), t: Date.now() } : null;
  persist(true);
}
export function clearCheckpoint() {
  data.checkpoint = null;
  persist(true);
}

/** Hapus SEMUA data tersimpan (pengaturan, galeri, checkpoint, riwayat baca). */
export function wipeAll() {
  if (_persistTimer) { clearTimeout(_persistTimer); _persistTimer = null; }
  Object.assign(data, blank());
  seenSet.clear();
  try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
  _wiped = true;
}

// ── Ending & New Game+ ─────────────────────────────────────────
export function getEndings() { return data.endings; }
export function getPlayCount() { return data.playCount; }
export function getLastEnding() { return data.lastEnding; }
export function recordEnding(id) {
  data.endings[id] = data.endings[id] || Date.now();
  data.playCount += 1;
  data.lastEnding = id;
  data.checkpoint = null; // cerita tamat → tidak ada yang perlu dilanjutkan
  persist(true);
}

// ── Fragmen surat (satu per ending) & True End ─────────────────
/** Fragmen surat "M" yang sudah terkumpul = ending yang pernah dicapai. */
export function getFragments() { return ENDING_IDS.filter(k => data.endings[k]); }
export function hasAllFragments() { return getFragments().length === ENDING_IDS.length; }
export function getTrueEnd() { return data.trueEnd; }
export function recordTrueEnd(choice) {
  data.trueEnd = choice;
  data.playCount += 1;
  data.lastEnding = 'T';
  data.checkpoint = null;
  persist(true);
}

// ── Foto (mode foto) ───────────────────────────────────────────
export const MAX_PHOTOS = 12;
export function getPhotos() { return data.photos; }
export function addPhoto(photo) {
  data.photos.unshift({ ...photo, t: Date.now() });
  if (data.photos.length > MAX_PHOTOS) data.photos.length = MAX_PHOTOS;
  persist(true);
}
export function deletePhoto(t) {
  data.photos = data.photos.filter(p => p.t !== t);
  persist(true);
}

// ── Album Kenaikan Kelas ───────────────────────────────────────
export function getAlbum() { return data.album; }
export function setAlbumPhoto(id, img) {
  data.album[id] = { img, t: Date.now() };
  persist(true);
}

// ── Pencapaian ─────────────────────────────────────────────────
export function getAchievements() { return data.achievements; }
/** @returns {boolean} true bila pencapaian ini BARU terbuka */
export function recordAchievement(id) {
  if (data.achievements[id]) return false;
  data.achievements[id] = Date.now();
  persist(true);
  return true;
}

// ── Mode Minigame ──────────────────────────────────────────────
export function getMinigameStats() { return data.minigames; }
/**
 * @param {string} id
 * @param {{won:boolean, score?:number, lowerIsBetter?:boolean, rev?:number}} result
 */
export function recordMinigame(id, result) {
  const st = data.minigames[id] || { played: 0, won: 0, best: null };
  // Aturan minigame berubah (rev baru) → rekor lama tidak sebanding lagi
  if ((st.rev || 1) !== (result.rev || 1)) { st.best = null; st.rev = result.rev || 1; }
  st.played += 1;
  if (result.won) st.won += 1;
  if (result.won && typeof result.score === 'number') {
    const better = st.best === null || (result.lowerIsBetter ? result.score < st.best : result.score > st.best);
    if (better) st.best = result.score;
  }
  data.minigames[id] = st;
  persist(true);
  return st;
}
