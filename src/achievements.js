// src/achievements.js — Pencapaian: daftar, membuka, dan notifikasi
// ─────────────────────────────────────────────────────────────────────────────
// Tersimpan di localStorage (save.js) lintas permainan. Ditampilkan di Galeri
// (tab "Pencapaian") dan di ringkasan layar ending.
import { L } from './i18n.js';
import { getAchievements, recordAchievement } from './save.js';
import { sfxAchievement } from './audio.js';

export const ACHIEVEMENTS = [
  { id: 'beriringan', icon: '👣', title: L('Berjalan Beriringan', 'Side by Side'),
    desc: L('Berjalan di samping Mika selama ia berjalan.', 'Walk beside Mika while she walks.') },
  { id: 'engklek', icon: '🦶', title: L('Kaki Lincah', 'Nimble Feet'),
    desc: L('Menangkan Engklek.', 'Win Hopscotch.') },
  { id: 'sos', icon: '🃏', title: L('Ahli SOS', 'SOS Master'),
    desc: L('Kalahkan Mika di permainan SOS.', 'Beat Mika at SOS.') },
  { id: 'gembok', icon: '🔓', title: L('Ingatan Tajam', 'Sharp Memory'),
    desc: L('Buka gembok tanpa membuka Riwayat Dialog.', 'Open the padlock without opening the Dialogue Log.') },
  { id: 'labirin', icon: '🌀', title: L('Penunjuk Jalan', 'Pathfinder'),
    desc: L('Keluar dari labirin sebelum waktu habis.', 'Escape the maze before time runs out.') },
  { id: 'sempurna', icon: '🏅', title: L('Tanpa Cela', 'Flawless'),
    desc: L('Menangkan keempat minigame dalam satu permainan.', 'Win all four minigames in one playthrough.') },
  { id: 'surat', icon: '💌', title: L('Pembaca Surat', 'Letter Reader'),
    desc: L('Temukan surat bersegel di salah satu kelas kosong.', 'Find the sealed letter in an empty classroom.') },
  { id: 'kantin', icon: '🍞', title: L('Jam Istirahat', 'Break Time'),
    desc: L('Temukan kantin sekolah di ujung lorong.', 'Find the school canteen near the end of the hallway.') },
  { id: 'kenangan', icon: '✦', title: L('Penjaga Kenangan', 'Keeper of Memories'),
    desc: L('Kumpulkan semua kenangan dalam satu permainan.', 'Collect every memory in one playthrough.') },
  { id: 'hangat', icon: '💗', title: L('Hati Hangat', 'Warm Heart'),
    desc: L('Pilih jawaban hangat di setiap pilihan.', 'Choose a warm answer at every choice.') },
  { id: 'tepat', icon: '🕒', title: L('Tepat Waktu', 'Right on Time'),
    desc: L('Sampai ke taman tanpa sekali pun terlambat.', 'Reach the garden without ever running late.') },
  { id: 'mandiri', icon: '🧭', title: L('Tanpa Kompas', 'No Compass'),
    desc: L('Tamat dengan kompas & penanda tujuan dimatikan.', 'Finish with the compass & markers turned off.') },
  { id: 'latihan', icon: '🎯', title: L('Juara Latihan', 'Practice Champion'),
    desc: L('Menangkan Engklek, SOS, Gembok & Labirin di Mode Minigame.', 'Win Hopscotch, SOS, Padlock & Maze in Minigame Mode.') },
  { id: 'semua', icon: '🏆', title: L('Semua Akhir Cerita', 'Every Ending'),
    desc: L('Buka keempat ending.', 'Unlock all four endings.') },
  { id: 'detektif', icon: '🔎', title: L('Detektif Kecil', 'Little Detective'),
    desc: L('Temukan keempat petunjuk gembok di sekitar sekolah.', 'Find all four padlock clues around the school.') },
  { id: 'piket', icon: '🧹', title: L('Siswa Teladan', 'Model Student'),
    desc: L('Selesaikan ketiga tugas piket bersama Mika.', 'Finish all three cleaning-duty tasks with Mika.') },
  { id: 'petakumpet', icon: '🙈', title: L('Mata Elang', 'Eagle Eye'),
    desc: L('Temukan Mika saat petak umpet.', 'Find Mika during hide-and-seek.') },
  { id: 'teliti', icon: '📝', title: L('Pendengar yang Baik', 'Good Listener'),
    desc: L('Jawab semua pertanyaan kuis Mika dengan benar.', "Answer all of Mika's quiz questions correctly.") },
  { id: 'fotografer', icon: '📷', title: L('Fotografer Sekolah', 'School Photographer'),
    desc: L('Ambil foto di Mode Foto.', 'Take a picture in Photo Mode.') },
  { id: 'congklak', icon: '🌰', title: L('Jago Congklak', 'Congklak Champ'),
    desc: L('Kalahkan Rara di permainan congklak.', 'Beat Rara at congklak.') },
  { id: 'kucing', icon: '🐈', title: L('Teman Berbulu', 'Furry Friend'),
    desc: L('Elus Oyen, kucing yang suka tidur di sekolah.', 'Pet Oyen, the cat who naps around the school.') },
  { id: 'balasan', icon: '✉', title: L('Surat Balasan', 'A Letter Back'),
    desc: L('Tulis balasan untuk surat M setelah True End.', "Write a reply to M's letter after the True End.") },
  { id: 'penjelajah', icon: '🗺', title: L('Penjelajah Sekolah', 'School Explorer'),
    desc: L('Datangi keenam sudut halaman sekolah di Jalan-jalan Sore.', 'Visit all six corners of the school grounds in the Afternoon Stroll.') },
  { id: 'sejati', icon: '💫', title: L('Akhir yang Sejati', 'The True Ending'),
    desc: L('Kumpulkan semua fragmen surat dan capai True End.', 'Collect every letter fragment and reach the True End.') },
  { id: 'diandalkan', icon: '📱', title: L('Bisa Diandalkan', 'Dependable'),
    desc: L('Selesaikan ketiga titipan teman lewat HP (Kak Nadia, Sinta, Rara).', 'Finish all three favours from your phone (Nadia, Sinta, Rara).') },
  { id: 'oyenIkut', icon: '🐟', title: L('Sahabat Oyen', "Oyen's Best Friend"),
    desc: L('Beri Oyen ikan dari kantin — ia akan mengikutimu.', 'Give Oyen a fish from the canteen — he will follow you around.') },
  { id: 'tebakM', icon: '🔍', title: L('Siapa M?', 'Who Is M?'),
    desc: L('Tebak dengan benar siapa "M" di papan buku harian.', 'Correctly guess who "M" is on the diary board.') },
  { id: 'album', icon: '🖼', title: L('Album Kenaikan Kelas', 'Year-End Album'),
    desc: L('Lengkapi keenam foto album di Jalan-jalan Sore bersama Mika.', 'Complete all six album photos on the Afternoon Stroll with Mika.') },
];
const BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));

/** Pencapaian yang terbuka selama sesi ini (ditampilkan di layar ending). */
export const unlockedThisSession = [];

// ── Notifikasi ──────────────────────────────────────────────────
const css = document.createElement('style');
css.textContent = `
  #ach-toast {
    position: fixed; top: 18px; left: 50%; z-index: 1000; pointer-events: none;
    transform: translate(-50%, -140%); transition: transform .45s cubic-bezier(.2,.9,.3,1.2), opacity .3s;
    display: flex; align-items: center; gap: 12px; padding: 10px 20px 10px 12px; opacity: 0;
    background: linear-gradient(135deg, rgba(30,22,44,.96), rgba(18,14,30,.96));
    border: 1px solid rgba(241,194,125,.45); border-radius: 14px;
    box-shadow: 0 12px 34px rgba(0,0,0,.5), 0 0 24px rgba(241,194,125,.15);
    font-family: 'Segoe UI', system-ui, sans-serif; color: #f3eefc;
  }
  #ach-toast.show { transform: translate(-50%, 0); opacity: 1; }
  #ach-toast.corner { left: auto; right: 18px; transform: translate(0, -140%); }
  #ach-toast.corner.show { transform: none; }
  @media (max-width: 960px) { #ach-toast.corner { right: 10px; top: 10px; padding: 6px 12px 6px 8px; gap: 8px; }
    #ach-toast.corner .ic { width: 32px; height: 32px; font-size: 1.2rem; } #ach-toast.corner .t { font-size: .8rem; } #ach-toast.corner .k { font-size: .5rem; letter-spacing: 1.5px; } }
  #ach-toast .ic { font-size: 1.7rem; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center;
    background: radial-gradient(circle at 30% 30%, rgba(241,194,125,.35), rgba(241,194,125,.08)); }
  #ach-toast .k { font-size: .62rem; letter-spacing: 2.5px; text-transform: uppercase; color: #f1c27d; }
  #ach-toast .t { font-weight: 700; font-size: .95rem; letter-spacing: .3px; }
`;
document.head.appendChild(css);
const toast = document.createElement('div');
toast.id = 'ach-toast';
toast.innerHTML = `<div class="ic"></div><div><div class="k">${L('Pencapaian terbuka', 'Achievement unlocked')}</div><div class="t"></div></div>`;
document.body.appendChild(toast);

/** Tengah atas layar sedang ditempati layar penuh (ending, menu, denah)? HUD & kanvas tidak dihitung. */
function topIsTaken() {
  const el = document.elementFromPoint(window.innerWidth / 2, 46);
  return !!el && el.tagName !== 'CANVAS' && el !== document.body && el !== document.documentElement;
}

const queue = [];
let showing = false;
function pump() {
  if (showing || !queue.length) return;
  const a = queue.shift();
  showing = true;
  toast.querySelector('.ic').textContent = a.icon;
  toast.querySelector('.t').textContent = a.title;
  toast.classList.toggle('corner', topIsTaken());
  void toast.offsetWidth; // mulai transisi dari tempat yang benar
  toast.classList.add('show');
  sfxAchievement();
  // Layar ending bisa muncul saat notifikasi sudah tampil
  const watch = setInterval(() => { if (topIsTaken()) toast.classList.add('corner'); }, 150);
  setTimeout(() => {
    clearInterval(watch);
    toast.classList.remove('show');
    setTimeout(() => { showing = false; pump(); }, 500);
  }, 3200);
}

/** Buka pencapaian (sekali seumur data simpanan). @returns {boolean} baru terbuka */
export function unlock(id) {
  const a = BY_ID[id];
  if (!a || !recordAchievement(id)) return false;
  unlockedThisSession.push(id);
  queue.push(a);
  pump();
  return true;
}

export function isUnlocked(id) { return !!getAchievements()[id]; }
export function achievementCount() {
  const got = getAchievements();
  return { got: ACHIEVEMENTS.filter(a => got[a.id]).length, total: ACHIEVEMENTS.length };
}
export function achievementInfo(id) { return BY_ID[id]; }
