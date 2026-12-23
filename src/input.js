// src/input.js — Keyboard: satu pintu masuk, diteruskan sesuai lapisan yang aktif
// ─────────────────────────────────────────────────────────────────────────────
// Urutan prioritas:
//   1. Menu (pengaturan / galeri / konfirmasi / kontrol) — ESC menutup
//   2. Dialog & riwayat dialog (dialog.js)
//   3. L / Tab  → buka riwayat dialog
//   4. E        → interaksi
//   5. V        → kamera orang pertama / orang ketiga
//      J        → buku harian · M → denah · P → mode foto · H → HP (panel memegang input selama terbuka)
//   6. WASD / panah / Shift → gerak
import { GAME_STATES, gameState } from './state.js';
import { handleDialogKey, openBacklog } from './dialog.js';
import { isChapterCardActive } from './ui.js';
import { controls, moveState, isExplorationState, toggleViewModeWithToast } from './player.js';
import { interact } from './flow.js';
import { session } from './session.js';
import { openDiary, canOpenDiary } from './diary.js';
import { startPhotoMode, canStartPhoto } from './photo.js';
import { openMap, canOpenMap } from './denah.js';
import { openPhone, canOpenPhone } from './phone.js';

const MOVE_KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back',    ArrowDown: 'back',
  KeyA: 'left',    ArrowLeft: 'left',
  KeyD: 'right',   ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

let menuKeyHandler = null;
/** menu.js mendaftarkan penangan tombol untuk modal yang sedang terbuka. */
export function setMenuKeyHandler(fn) { menuKeyHandler = fn; }

/** Riwayat dialog boleh dibuka saat menjelajah & saat memecahkan gembok. */
function canOpenBacklogNow() {
  if (isChapterCardActive() || session.pendingTransition || session.ended) return false;
  return isExplorationState() || gameState.current === GAME_STATES.MINIGAME_4_GEMBOK;
}

document.addEventListener('keydown', e => {
  if (session.isMenuOpen()) {
    if (menuKeyHandler) menuKeyHandler(e);
    return;
  }
  // Panel dalam permainan (periksa benda, buku harian, mode foto) — memegang semua tombol
  if (session.panel) {
    if (session.panel.onKey) session.panel.onKey(e);
    return;
  }
  // Dialog & riwayat menangani input-nya sendiri (Lanjut/Kembali/Riwayat/Auto/Skip/pilihan)
  if (handleDialogKey(e)) return;

  if ((e.code === 'KeyL' || e.code === 'Tab') && canOpenBacklogNow()) {
    e.preventDefault();
    if (!e.repeat) openBacklog();
    return;
  }

  if (e.code === 'KeyE') {
    if (!e.repeat) interact(); // tahan E tidak boleh memicu interaksi berulang
    return;
  }

  if (e.code === 'KeyJ') {
    if (!e.repeat && canOpenDiary() && !isChapterCardActive() && !session.pendingTransition) openDiary();
    return;
  }

  if (e.code === 'KeyH') {
    if (!e.repeat && canOpenPhone() && !isChapterCardActive() && !session.pendingTransition) openPhone();
    return;
  }

  if (e.code === 'KeyM') {
    if (!e.repeat && canOpenMap() && !isChapterCardActive() && !session.pendingTransition) openMap();
    return;
  }

  if (e.code === 'KeyP') {
    if (!e.repeat && canStartPhoto() && controls.isLocked && !isChapterCardActive()) startPhotoMode();
    return;
  }

  if (e.code === 'KeyV') {
    if (!e.repeat && isExplorationState() && !session.ended) toggleViewModeWithToast();
    return;
  }

  const key = MOVE_KEYS[e.code];
  if (key) {
    moveState[key] = true;
    if (controls.isLocked && e.code.startsWith('Arrow')) e.preventDefault();
  }
});

document.addEventListener('keyup', e => {
  const key = MOVE_KEYS[e.code];
  if (key) moveState[key] = false;
});
