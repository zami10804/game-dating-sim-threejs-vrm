// src/photo.js — Mode Foto (tombol P / menu jeda)
// ─────────────────────────────────────────────────────────────────────────────
// Selama mode foto: gerak berhenti, HUD disembunyikan, mouse tetap untuk
// melihat sekitar. Spasi/Enter memotret; 1–4 filter; F bingkai; Q/E atau roda
// mouse zoom; V kamera orang ketiga; P/ESC keluar.
// Hasil: PNG diunduh + gambar kecil (JPEG) tersimpan di Galeri → tab "Foto".
import { renderer } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { controls, requestLock, isExplorationState, setFovOverride, toggleViewModeWithToast } from './player.js';
import { showToast } from './ui.js';
import { addPhoto } from './save.js';
import { notePhoto } from './phone.js';
import { noteAlbumPhoto } from './album.js';
import { unlock } from './achievements.js';
import { sfxCollect } from './audio.js';
import { L, LANG } from './i18n.js';

export const FILTERS = [
  { id: 'normal', name: L('Normal', 'Normal'), css: 'none' },
  { id: 'hangat', name: L('Senja Hangat', 'Warm Dusk'), css: 'sepia(.35) saturate(1.25) brightness(1.05)' },
  { id: 'bw', name: L('Hitam-Putih', 'Black & White'), css: 'grayscale(1) contrast(1.12)' },
  { id: 'pudar', name: L('Kenangan Pudar', 'Faded Memory'), css: 'sepia(.5) contrast(.9) brightness(1.08) saturate(.8)' },
];
export const FRAMES = [
  { id: 'none', name: L('Tanpa bingkai', 'No frame') },
  { id: 'polaroid', name: 'Polaroid' },
  { id: 'hati', name: L('Hati', 'Hearts') },
  { id: 'film', name: L('Film', 'Film strip') },
];
const ZOOM_MIN = 22, ZOOM_MAX = 80, ZOOM_BASE = 70;

const css = document.createElement('style');
css.textContent = `
  body.photo-mode #hud, body.photo-mode #controls-hint, body.photo-mode #crosshair, body.photo-mode #compass,
  body.photo-mode #hud-clock, body.photo-mode #hud-mem, body.photo-mode #maze-hud, body.photo-mode #mika-bubble,
  body.photo-mode #interact-prompt, body.photo-mode #touch-ui, body.photo-mode #inspect-cap { visibility: hidden !important; }
  #photo-ui { position: fixed; inset: 0; z-index: 150; pointer-events: none; }
  #photo-ui.hidden { display: none; }
  #photo-ui .pf { position: absolute; inset: 0; pointer-events: none; }
  #photo-ui .pf.polaroid { border: 18px solid #f3efe6; border-bottom-width: 70px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.2); }
  #photo-ui .pf.hati { border: 14px solid #ff9ac8; box-shadow: inset 0 0 40px rgba(255,121,198,.45); }
  #photo-ui .pf.film { border-top: 34px solid #111; border-bottom: 34px solid #111;
    background: repeating-linear-gradient(90deg, transparent 0 18px, rgba(255,255,255,.0) 18px 36px); }
  #photo-ui .bar { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); pointer-events: auto;
    display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 99px;
    background: rgba(10,10,20,.72); border: 1px solid rgba(255,255,255,.14); font: 600 .82rem 'Segoe UI', sans-serif; color: #eee; }
  #photo-ui .bar button { font: inherit; cursor: pointer; padding: 7px 12px; border-radius: 99px; border: 1px solid rgba(255,255,255,.18);
    background: rgba(255,255,255,.06); color: #f1eef8; }
  #photo-ui .bar button.shoot { background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #170b1b; border: 0; padding: 8px 16px; }
  #photo-ui .bar small { opacity: .65; font-weight: 500; }
  html.touch #photo-ui .bar small { display: none; } /* petunjuk tombol keyboard */
  #photo-ui .tag { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); padding: 6px 14px; border-radius: 99px;
    background: rgba(10,10,20,.6); color: #ff9ad5; font: 700 .8rem 'Segoe UI', sans-serif; letter-spacing: 1.2px; }
  #photo-flash { position: fixed; inset: 0; background: #fff; z-index: 2000; opacity: 0; pointer-events: none; transition: opacity .35s; }
  #photo-flash.on { opacity: .85; transition: none; }
`;
document.head.appendChild(css);

const ui = document.createElement('div');
ui.id = 'photo-ui';
ui.className = 'hidden';
ui.innerHTML = `<div class="pf"></div><div class="tag">📷 ${L('MODE FOTO', 'PHOTO MODE')}</div>
  <div class="bar">
    <button data-p="filter" data-gp>🎨 <span class="fn"></span> <small>[1–4]</small></button>
    <button data-p="frame" data-gp>🖼 <span class="fr"></span> <small>[F]</small></button>
    <button data-p="zin" data-gp>＋</button><button data-p="zout" data-gp>－</button>
    <button data-p="shoot" class="shoot" data-gp>📸 ${L('Ambil', 'Shoot')} <small>[${L('Spasi', 'Space')}]</small></button>
    <button data-p="exit" data-gp>✕ <small>[P]</small></button>
  </div>`;
document.body.appendChild(ui);
const flash = document.createElement('div');
flash.id = 'photo-flash';
document.body.appendChild(flash);

let active = false;
let filterIdx = 0, frameIdx = 0, zoom = ZOOM_BASE;
let _capture = false;

function canvasEl() { return renderer.domElement; }
function refreshUi() {
  ui.querySelector('.fn').textContent = FILTERS[filterIdx].name;
  ui.querySelector('.fr').textContent = FRAMES[frameIdx].name;
  ui.querySelector('.pf').className = 'pf ' + FRAMES[frameIdx].id;
  canvasEl().style.filter = FILTERS[filterIdx].css === 'none' ? '' : FILTERS[filterIdx].css;
  setFovOverride(zoom === ZOOM_BASE ? null : zoom);
}

export function canStartPhoto() {
  return isExplorationState() && !session.pendingTransition && !session.ended && !session.panel
    && gameState.current !== GAME_STATES.START;
}

export function startPhotoMode() {
  if (active || !canStartPhoto()) return false;
  active = true;
  zoom = ZOOM_BASE;
  session.panel = { id: 'photo', onKey };
  document.body.classList.add('photo-mode');
  ui.classList.remove('hidden');
  refreshUi();
  if (!controls.isLocked) requestLock();
  return true;
}

export function stopPhotoMode() {
  if (!active) return;
  active = false;
  session.panel = null;
  document.body.classList.remove('photo-mode');
  ui.classList.add('hidden');
  canvasEl().style.filter = '';
  setFovOverride(null);
}
export function isPhotoMode() { return active; }

function onKey(e) {
  if (e.repeat && !['KeyQ', 'KeyE', 'Minus', 'Equal'].includes(e.code)) return;
  const c = e.code;
  if (c === 'KeyP' || c === 'Escape') { e.preventDefault(); stopPhotoMode(); return; }
  if (c === 'Space' || c === 'Enter') { e.preventDefault(); shoot(); return; }
  if (/^Digit[1-4]$/.test(c)) { filterIdx = +c.slice(5) - 1; refreshUi(); return; }
  if (c === 'KeyF') { frameIdx = (frameIdx + 1) % FRAMES.length; refreshUi(); return; }
  if (c === 'KeyQ' || c === 'Equal') { zoom = Math.max(ZOOM_MIN, zoom - 4); refreshUi(); return; }
  if (c === 'KeyE' || c === 'Minus') { zoom = Math.min(ZOOM_MAX, zoom + 4); refreshUi(); return; }
  if (c === 'KeyV') toggleViewModeWithToast();
}
window.addEventListener('wheel', e => {
  if (!active) return;
  zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom + Math.sign(e.deltaY) * 3));
  refreshUi();
}, { passive: true });
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-p]');
  if (!b) return;
  const a = b.dataset.p;
  if (a === 'filter') filterIdx = (filterIdx + 1) % FILTERS.length;
  else if (a === 'frame') frameIdx = (frameIdx + 1) % FRAMES.length;
  else if (a === 'zin') zoom = Math.max(ZOOM_MIN, zoom - 6);
  else if (a === 'zout') zoom = Math.min(ZOOM_MAX, zoom + 6);
  else if (a === 'shoot') { shoot(); return; }
  else if (a === 'exit') { stopPhotoMode(); return; }
  refreshUi();
});
// Mouse lepas (ESC dari browser) → keluar mode foto
controls.addEventListener('unlock', () => { if (active && !session.isMenuOpen()) stopPhotoMode(); });

function shoot() { _capture = true; }

/** Dipanggil main.js tepat setelah frame digambar (isi kanvas masih utuh). */
export function photoAfterRender() {
  if (!_capture) return;
  _capture = false;
  try {
    const src = canvasEl();
    const maxW = 1600;
    const s = Math.min(1, maxW / src.width);
    const w = Math.round(src.width * s), h = Math.round(src.height * s);
    const out = composite(src, w, h);
    flash.classList.add('on');
    setTimeout(() => flash.classList.remove('on'), 60);
    sfxCollect();
    // Unduh PNG
    const a = document.createElement('a');
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    a.download = `surat-dari-m-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;
    a.href = out.toDataURL('image/png');
    if (!window.__photoNoDownload) { document.body.appendChild(a); a.click(); a.remove(); }
    // Gambar kecil untuk galeri
    const tw = 320, th = Math.round(h * tw / w);
    const tc = document.createElement('canvas');
    tc.width = tw; tc.height = th;
    tc.getContext('2d').drawImage(out, 0, 0, tw, th);
    const thumb = tc.toDataURL('image/jpeg', 0.72);
    addPhoto({ img: thumb, place: session.chapterLabel || '' });
    noteAlbumPhoto(thumb); // Album Kenaikan Kelas (Jalan-jalan Sore bersama Mika)
    unlock('fotografer');
    showToast(L('📸 Foto tersimpan — diunduh & ada di Galeri → Foto', '📸 Photo saved — downloaded & in Gallery → Photos'), 3200);
    notePhoto(); // titipan Kak Nadia: foto papan OSIS
    window.__lastPhoto = { w, h, filter: FILTERS[filterIdx].id, frame: FRAMES[frameIdx].id };
  } catch (err) {
    console.warn('[foto] gagal', err);
  }
}

function composite(src, w, h) {
  const frame = FRAMES[frameIdx].id;
  const pad = frame === 'polaroid' ? { t: 26, s: 26, b: 96 } : frame === 'hati' ? { t: 20, s: 20, b: 20 } : frame === 'film' ? { t: 46, s: 0, b: 46 } : { t: 0, s: 0, b: 0 };
  const cv = document.createElement('canvas');
  cv.width = w + pad.s * 2; cv.height = h + pad.t + pad.b;
  const c = cv.getContext('2d');
  c.fillStyle = frame === 'polaroid' ? '#f3efe6' : frame === 'hati' ? '#ff9ac8' : '#111';
  c.fillRect(0, 0, cv.width, cv.height);
  c.filter = FILTERS[filterIdx].css;
  c.drawImage(src, pad.s, pad.t, w, h);
  c.filter = 'none';
  const stamp = `Surat dari M · ${(document.getElementById('clk-time') || {}).textContent || ''}`.trim();
  if (frame === 'polaroid') {
    c.fillStyle = '#3a2f55'; c.font = '30px "Segoe Print", "Comic Sans MS", cursive'; c.textAlign = 'center';
    c.fillText(session.chapterLabel ? session.chapterLabel.split('·').pop().trim() : 'Surat dari M', cv.width / 2, h + pad.t + 58);
  } else if (frame === 'hati') {
    c.fillStyle = '#fff'; c.font = '34px "Segoe UI", sans-serif'; c.textAlign = 'center';
    for (const [x, y] of [[pad.s + 26, pad.t + 38], [cv.width - pad.s - 26, pad.t + 38], [pad.s + 26, cv.height - pad.b - 14], [cv.width - pad.s - 26, cv.height - pad.b - 14]]) c.fillText('♥', x, y);
  } else if (frame === 'film') {
    c.fillStyle = '#e8e2d0';
    for (let x = 10; x < cv.width; x += 42) { c.fillRect(x, 12, 22, 20); c.fillRect(x, cv.height - 32, 22, 20); }
  }
  c.fillStyle = 'rgba(255,190,120,.9)'; c.font = '600 18px monospace'; c.textAlign = 'right';
  c.fillText(stamp + (LANG === 'en' ? '' : ''), cv.width - pad.s - 14, h + pad.t - 14);
  return cv;
}

/** Untuk tes (dev). */
export const _photoDebug = {
  get active() { return active; },
  get filter() { return FILTERS[filterIdx].id; },
  get frame() { return FRAMES[frameIdx].id; },
  get zoom() { return zoom; },
  shoot,
};
