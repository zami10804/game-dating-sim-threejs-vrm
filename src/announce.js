// src/announce.js — Pengumuman pengeras suara sekolah (Pak Darto, penjaga sekolah)
// ─────────────────────────────────────────────────────────────────────────────
// Bunyi "ding-dong", lalu suara bergumam lewat jalur pengeras suara (pita sempit,
// sedikit pecah, bergema) dengan teks terjemahannya sebagai subtitle. Menambah
// "orang" di sekolah tanpa model karakter baru. Sekali per pengumuman per
// permainan; ditunda bila pemain sedang berdialog / bermain minigame.
import { GAME_STATES, gameState } from './state.js';
import { sfxChime, speakText } from './audio.js';
import { showToast } from './ui.js';
import { getSettings } from './save.js';
import { L } from './i18n.js';

const SPEAKER = L('📢 Pak Darto (penjaga sekolah)', '📢 Mr. Darto (caretaker)');
const S = GAME_STATES;

/** at = jam cerita (menit); states = state tempat pengumuman boleh terdengar. */
export const ANNOUNCEMENTS = [
  { id: 'piket', at: 817, states: [S.EKSPLORASI_1],
    text: L('Selamat siang. Yang piket hari ini, kelasnya dirapikan dulu sebelum pulang, ya. Terima kasih.',
      "Good afternoon. Whoever's on cleaning duty today, please tidy your classroom before going home. Thank you.") },
  { id: 'sampah', at: 842, states: [S.EKSPLORASI_2],
    text: L('Perhatian. Yang masih ada kegiatan, sampahnya jangan ditinggal di kelas. Terima kasih.',
      "Attention. If you're still here for activities, please don't leave rubbish in the classrooms. Thank you.") },
  { id: 'gerbang', at: 864, states: [S.EKSPLORASI_3],
    text: L('Pengumuman. Yang dijemput, ditunggu di depan pos satpam. Gerbang ditutup jam setengah empat.',
      'Announcement. Students being picked up, please wait by the security post. The gate closes at half past three.') },
  { id: 'kunci', at: 887, states: [S.LABIRIN_3D],
    text: L('Rapat OSIS sudah selesai. Kunci ruang XI-C harap dikembalikan ke ruang guru. Terima kasih.',
      'The student council meeting is over. Please return the XI-C key to the staff room. Thank you.') },
  // Jalan-jalan Sore: jam berhenti → berdasarkan lama berjalan-jalan
  { id: 'sore', after: 70, states: [S.JALAN_JALAN],
    text: L('Yang masih jalan-jalan di halaman, hati-hati pulangnya, ya. Pintu-pintu kelas nanti Bapak tutup.',
      "To anyone still strolling around the grounds, get home safely. I'll lock the classroom doors later.") },
];

const played = new Set();
let pending = null;    // pengumuman yang menunggu pemain bebas bergerak
let freeTime = 0;
let busyUntil = 0;
const log = [];

export function resetAnnouncements() { played.clear(); pending = null; freeTime = 0; busyUntil = 0; log.length = 0; }

/**
 * Dipanggil tiap frame (flow.js).
 * @param {number} delta
 * @param {{acting:boolean, clock:number, onSpoken?:(id:string)=>void}} ctx
 */
export function updateAnnouncements(delta, { acting, clock, onSpoken }) {
  const s = gameState.current;
  if (s === S.JALAN_JALAN && acting) freeTime += delta;
  if (!pending) {
    pending = ANNOUNCEMENTS.find(a => !played.has(a.id) && a.states.includes(s)
      && (a.after != null ? freeTime >= a.after : clock >= a.at)) || null;
  }
  if (!pending || !acting || performance.now() < busyUntil) return;
  if (!pending.states.includes(s)) { pending = null; return; } // babaknya sudah lewat
  const a = pending;
  pending = null;
  played.add(a.id);
  log.push(a.id);
  sfxChime();
  busyUntil = performance.now() + 9000;
  setTimeout(() => {
    const dur = getSettings().typeBlips !== false ? speakText('penjaga', a.text, { maxDur: 6 }) : 0;
    showToast(`${SPEAKER}: “${a.text}”`, Math.max(4200, dur * 1000 + 1600));
    if (onSpoken) setTimeout(() => onSpoken(a.id), dur * 1000 + 500);
  }, 1500);
}

export function announceDebug() { return { played: log.slice(), pending: pending && pending.id, freeTime: +freeTime.toFixed(1) }; }
/** Uji: paksa pengumuman berikutnya segera (melewati jeda jam). */
export function _forceAnnouncement(id) {
  const a = ANNOUNCEMENTS.find(x => x.id === id);
  if (a) { played.delete(id); pending = a; busyUntil = 0; }
}
