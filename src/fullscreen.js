// src/fullscreen.js — Mode gim di ponsel: layar penuh & mendatar
// ─────────────────────────────────────────────────────────────────────────────
// Browser melarang situs masuk layar penuh sendiri begitu link dibuka; harus ada satu
// sentuhan. Karena itu:
//   • sentuhan PERTAMA di mana pun (termasuk panel "Ketuk untuk bermain" saat ponsel
//     tegak, lihat touch.js) langsung menyalakan layar penuh & posisi mendatar, dan
//     sentuhan berikutnya menyalakannya lagi bila sempat keluar;
//   • gim yang dipasang di layar utama (public/manifest.webmanifest) sudah layar penuh
//     sejak dibuka, tanpa sentuhan. Safari iPhone tidak punya layar penuh untuk situs
//     web, jadi di sana inilah satu-satunya cara.
// Dimatikan lewat Pengaturan → Layar penuh.
import { TOUCH } from './device.js';
import { getSettings, setSetting, onSettingsChange } from './save.js';

const root = document.documentElement;
const request = root.requestFullscreen || root.webkitRequestFullscreen;

/** Browser ini bisa menampilkan situs web layar penuh. */
export const CAN_FULLSCREEN = !!request && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
/** Dibuka dari ikon di layar utama. */
export const INSTALLED = navigator.standalone === true
  || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

export function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

/** Kunci posisi mendatar. @returns {Promise<boolean>} berhasil */
async function lockLandscape() {
  try { await screen.orientation.lock('landscape'); return true; } catch (e) { return false; }
}

// html.tap-full = satu ketukan cukup untuk layar penuh & mendatar (menentukan isi panel tegak di touch.js)
let canRotate = true;
function syncPanel() {
  root.classList.toggle('tap-full', TOUCH && CAN_FULLSCREEN && !INSTALLED && canRotate && getSettings().autoFull);
}

/** Panggil dari dalam handler sentuhan / klik. */
export async function enterGameMode({ landscape = true } = {}) {
  try {
    if (!isFullscreen()) await request.call(root, { navigationUI: 'hide' });
  } catch (e) { return false; }
  if (landscape) { canRotate = await lockLandscape(); syncPanel(); } // gagal → panel beralih ke "putar perangkatmu"
  return true;
}

/** Tombol di Pengaturan. Di ponsel pilihannya diingat, supaya sentuhan berikutnya tidak menyalakannya lagi. */
export async function toggleFullscreen() {
  const on = !isFullscreen();
  if (TOUCH) setSetting('autoFull', on);
  if (on) return enterGameMode({ landscape: TOUCH });
  try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* sudah keluar */ }
  return true;
}

if (TOUCH && CAN_FULLSCREEN && !INSTALLED) {
  syncPanel();
  onSettingsChange(syncPanel);
  let refused = 0;
  // pointerup, bukan pointerdown: untuk sentuhan, baru saat jari diangkat browser mengizinkannya
  window.addEventListener('pointerup', async e => {
    if (isFullscreen() || !getSettings().autoFull || refused > 2) return;
    const at = e.target instanceof Element ? e.target : root;
    if (at.closest('[data-t="fullscreen"], #btn-install')) return; // punya urusan sendiri dengan izin sentuhan ini
    const portrait = root.classList.contains('rot-ok') || !!at.closest('#rotate-hint button'); // pemain memilih tetap tegak
    if (!(await enterGameMode({ landscape: !portrait }))) refused++;
  }, true);
}

// ── Pasang di layar utama ─────────────────────────────────────────
// Peristiwa `beforeinstallprompt` ditangkap di <head> index.html (bisa datang sebelum skrip ini)
export const NEEDS_MANUAL_INSTALL = IOS;
export function canInstall() { return TOUCH && !INSTALLED && !!(window.__installPrompt || (IOS && !CAN_FULLSCREEN)); }
/** Android: buka dialog pemasangan milik browser. @returns {Promise<boolean>} dipasang */
export async function promptInstall() {
  const p = window.__installPrompt;
  if (!p) return false;
  window.__installPrompt = null; // hanya bisa dipakai sekali
  p.prompt();
  const { outcome } = await p.userChoice;
  return outcome === 'accepted';
}
