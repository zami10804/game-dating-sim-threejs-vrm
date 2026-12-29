// src/ui.js — UI: Prompt, HUD, Toast, Kartu Babak, Ending, Kompas & Marker 3D
import * as THREE from 'three';
import { gameState } from './state.js';
import { scene, camera } from './scene.js';
import { L } from './i18n.js';
import { TOUCH, keyText } from './device.js';
import { session } from './session.js';

// ── Interact Prompt ──────────────────────────────────────────
// Susunan bagian bawah layar (dari bawah ke atas): baris kontrol di pojok kiri →
// prompt interaksi di tengah → toast. Jaraknya dihitung dari --prompt-bottom,
// jadi ketiganya bergeser bersama di semua ukuran layar.
const interactPrompt = document.createElement('div');
interactPrompt.id = 'interact-prompt';
interactPrompt.innerHTML = `
  <div id="ip-inner" style="background: rgba(10, 10, 15, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 10px 22px; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: white; font-family: 'Segoe UI', sans-serif; font-size: 15px; font-weight: bold; display: flex; align-items: center; box-shadow: 0 8px 24px rgba(0,0,0,0.5);">
    <span style="background: #fff; color: #000; padding: 3px 9px; border-radius: 4px; margin-right: 12px; font-size: 13px; box-shadow: inset 0 -2px 0 #ccc; font-family: monospace;">${TOUCH ? '✋' : 'E'}</span>
    <span id="ip-label" style="letter-spacing: 0.5px;"></span>
  </div>`;
document.body.appendChild(interactPrompt);

export function showPrompt(label) {
  document.getElementById('ip-label').textContent = label;
  interactPrompt.style.display = 'block';
}
export function hidePrompt() { 
  interactPrompt.style.display = 'none'; 
}

const styleEl = document.createElement('style');
styleEl.innerHTML = `
  :root { --prompt-bottom: max(56px, 7.2vh); --prompt-h: 47px; }
  #interact-prompt {
    position: fixed; left: 50%; bottom: var(--prompt-bottom); transform: translateX(-50%);
    display: none; pointer-events: none; z-index: 15; width: max-content; max-width: calc(100vw - 40px);
  }
  /* Muncul lembut tiap kali display berubah dari none */
  #ip-inner { animation: ipIn .2s cubic-bezier(.2,.8,.3,1); }
  @keyframes ipIn { from { opacity: 0; transform: translateY(10px); } }
  @media (max-height: 520px) { :root { --prompt-bottom: 30px; } }
  #hud-hint { max-width: 280px; }
  html.touch #hud-hint { max-width: min(280px, calc(50vw - 128px)); } /* tidak sampai ke tombol jeda di tengah atas */
  /* Layar sentuh tegak: prompt di atas joystick & tombol aksi, tombol jeda pindah ke pojok */
  @media (max-width: 640px) and (orientation: portrait) {
    html.touch { --prompt-bottom: 196px; }
    html.touch #hud { top: 68px !important; }
    html.touch #hud-hint { max-width: 230px; }
    html.touch #tbtn-pause { left: auto; right: 20px; margin: 0; }
  }
  @media (prefers-reduced-motion: reduce) { #ip-inner { animation: none; } }
  @keyframes blink    { 0%,100%{opacity:1} 50%{opacity:.25} }
  @keyframes hudPulse { 0%{transform:scale(1)} 40%{transform:scale(1.18)} 100%{transform:scale(1)} }
  @keyframes hudGlow  { 0%,100%{text-shadow:none} 50%{text-shadow:0 0 12px #ff5555aa} }
  @keyframes apGain   { 0%{opacity:0;transform:translateY(6px)} 15%{opacity:1;transform:translateY(0)} 75%{opacity:1} 100%{opacity:0;transform:translateY(-14px)} }
`;
document.head.appendChild(styleEl);

// Kotak dialog, typewriter, pilihan & riwayat kini ada di dialog.js

// ── HUD ──────────────────────────────────────────────────────
// Garis tepi gelap rapat + pendar lembut: terbaca di dinding krem maupun lorong gelap
const HUD_SHADOW = '0 0 2px rgba(0,0,0,.95), 0 1px 3px rgba(0,0,0,.9), 0 0 10px rgba(0,0,0,.55)';
const hudEl = document.createElement('div');
hudEl.id = 'hud';
hudEl.style.cssText = `
  position: absolute;
  top: 20px;
  right: 24px;
  color: white;
  font-family: 'Segoe UI', sans-serif;
  font-size: 15px;
  text-align: right;
  pointer-events: none;
  z-index: 10;
  text-shadow: ${HUD_SHADOW};
`;
hudEl.innerHTML = `
  <div style="position: relative;">
    <span id="hud-gain" style="position: absolute; right: 100%; margin-right: 10px; top: 0; font-weight: 700; font-size: 15px; color: #ff79c6; opacity: 0; white-space: nowrap;"></span>
    <div id="hud-heart" style="font-weight: bold; font-size: 16px; color: #ff7b86;"></div>
  </div>
  <div id="hud-goal" style="display: flex; justify-content: flex-end; align-items: flex-start; gap: 12px; margin-top: 8px;"><div id="hud-hint" style="font-size: 13.5px; font-weight: 600; color: #f1effa; line-height: 1.45;"></div></div>`;
document.body.appendChild(hudEl);

export function updateHUD(withPulse = false) {
  const el = document.getElementById('hud-heart');
  if (!el) return;
  el.textContent = `❤️ ${gameState.affectionPoints} ${L('poin afeksi', 'affection points')}`;
  el.style.display = session.freeRoam ? 'none' : ''; // Jalan-jalan Sore: tanpa poin
  if (withPulse) {
    el.style.animation = 'none';
    void el.offsetWidth; // Force reflow
    el.style.animation = 'hudPulse .45s ease, hudGlow .45s ease';
    setTimeout(() => { el.style.animation = ''; }, 480);
  }
}
updateHUD();

/** Tampilkan "+N ❤" melayang di samping HUD saat poin afeksi bertambah. */
export function showAffectionGain(delta) {
  const el = document.getElementById('hud-gain');
  if (!el || !delta) return;
  el.textContent = (delta > 0 ? '+' : '') + delta + ' ❤';
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = 'apGain 1.6s ease forwards';
}

export function setHint(text) {
  document.getElementById('hud-hint').textContent = keyText(text);
}

// ── Penghitung kenangan (di bawah petunjuk) ──────────────────
const memEl = document.createElement('div');
memEl.id = 'hud-mem';
memEl.style.cssText = 'margin-top:6px;font-size:12px;font-weight:700;color:#f1c27d;letter-spacing:.5px;display:none;';
hudEl.appendChild(memEl);
export function setMemoryCount(n, total) {
  memEl.style.display = n > 0 ? 'block' : 'none';
  memEl.textContent = `✦ ${L('Kenangan', 'Memories')} ${n}/${total}`;
}

// ── Jam cerita (kiri atas): menuju bel terakhir pukul 15.00 ──
const clockEl = document.createElement('div');
clockEl.id = 'hud-clock';
clockEl.style.cssText = `
  position:absolute; top:18px; left:22px; z-index:10; pointer-events:none; display:none;
  font-family:'Segoe UI',sans-serif; color:#f3f1fb; text-shadow:${HUD_SHADOW};
`;
clockEl.innerHTML = `
  <div style="display:flex;align-items:baseline;gap:8px;">
    <span id="clk-time" style="font:700 22px ui-monospace,Consolas,monospace;letter-spacing:1px;">13:30</span>
    <span style="font-size:11px;font-weight:600;color:#dcdaea;letter-spacing:1px;text-transform:uppercase;">WIB</span>
  </div>
  <div id="clk-sub" style="font-size:12px;font-weight:600;color:#dcdaea;letter-spacing:.3px;margin-top:2px;"></div>`;
document.body.appendChild(clockEl);
const _clkTime = clockEl.querySelector('#clk-time');
const _clkSub  = clockEl.querySelector('#clk-sub');
let _clkText = '';
/** @param {number} minutes menit sejak 00:00 (mis. 13*60+30) */
export function setClockDisplay(minutes) {
  const m = Math.floor(minutes);
  const text = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  if (text === _clkText) return;
  _clkText = text;
  _clkTime.textContent = text;
  const left = 15 * 60 - m;
  _clkTime.style.color = left <= 0 ? '#ff79c6' : (left <= 10 ? '#ffb86c' : '#e8e6f3');
  _clkSub.textContent = session.freeRoam ? L('Jalan-jalan Sore · tanpa buru-buru', 'Afternoon Stroll · no rush')
    : left > 0
    ? L(`Bel terakhir 15.00 · ${left} menit lagi`, `Last bell 15:00 · ${left} min left`)
    : L('Bel terakhir berbunyi', 'The last bell has rung');
}
export function showClock(on) { clockEl.style.display = on ? 'block' : 'none'; }

// ── Panduan (kompas & penanda tujuan) bisa dimatikan di Pengaturan ──
let _guideVisible = true;
export function setGuideVisible(on) {
  _guideVisible = !!on;
  showCompass(_compassHasTarget);
  if (_objectiveMarker) _objectiveMarker.visible = _guideVisible;
}

// ── Penghitung FPS (Pengaturan → Tampilkan FPS) ───────────────
const fpsEl = document.createElement('div');
fpsEl.id = 'hud-fps';
fpsEl.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:25;pointer-events:none;display:none;'
  + 'font:600 11px ui-monospace,Consolas,monospace;color:#8be9fd;background:rgba(0,0,0,.45);padding:3px 7px;border-radius:6px;';
document.body.appendChild(fpsEl);
// Untuk uji di perangkat sungguhan: FPS rata-rata, waktu frame terburuk (0,5 dtk
// terakhir), draw call & segitiga satu frame penuh (semua pass), tingkat grafis & skala.
let _fpsOn = false, _fpsFrames = 0, _fpsTime = 0, _fpsWorst = 0;
export function setFpsVisible(on) { _fpsOn = !!on; fpsEl.style.display = _fpsOn ? 'block' : 'none'; }
export function isFpsVisible() { return _fpsOn; }
/** @param {number} delta  @param {{calls:number, triangles:number}} [frame]  @param {{level:string, scale:number}} [gfx] */
export function updateFps(delta, frame, gfx) {
  if (!_fpsOn) return;
  _fpsFrames++; _fpsTime += delta;
  if (delta > _fpsWorst) _fpsWorst = delta;
  if (_fpsTime >= 0.5) {
    const fps = Math.round(_fpsFrames / _fpsTime);
    let txt = `${fps} FPS · ${Math.round(_fpsWorst * 1000)} ms`;
    if (frame) txt += ` · ${frame.calls} draw · ${(frame.triangles / 1000).toFixed(0)}k tri`;
    if (gfx) txt += ` · ${gfx.level}${gfx.scale && gfx.scale !== 1 ? ' ×' + gfx.scale : ''}`;
    fpsEl.textContent = txt;
    fpsEl.style.color = fps >= 50 ? '#8be9fd' : fps >= 30 ? '#f1fa8c' : '#ff8a8a';
    _fpsFrames = 0; _fpsTime = 0; _fpsWorst = 0;
  }
}

// ── Toast ─────────────────────────────────────────────────────
// Pesan yang datang berdekatan ditumpuk (terbaru di bawah), bukan saling menimpa. Paling
// banyak dua sekaligus supaya tidak menutupi pandangan; sisanya antre sampai ada tempat.
// Saat dialog terbuka tumpukan pindah ke atas layar agar tidak tertutup kotak dialog.
const MAX_TOASTS = 2, MAX_WAITING = 4;
styleEl.textContent += `
  #toasts { position: absolute; left: 50%; bottom: calc(var(--prompt-bottom) + var(--prompt-h) + 14px); transform: translateX(-50%); z-index: 30; pointer-events: none;
    display: flex; flex-direction: column; align-items: center; gap: 8px; width: min(680px, calc(100vw - 32px)); }
  body.dlg-open #toasts, body.cap-open #toasts { bottom: auto; top: 84px; }
  body.cap-open #crosshair { visibility: hidden; } /* sedang mengelus / duduk / mengamati — tidak membidik apa pun */
  /* Layar pendek (ponsel mendatar): di kiri, bukan di tengah — di tengah ada benda yang mau diambil atau sedang dipegang */
  @media (max-height: 520px) { #toasts, body.dlg-open #toasts, body.cap-open #toasts { bottom: auto; top: 62px; left: 70px; transform: none; align-items: flex-start; }
    body #toasts .toast { max-width: min(270px, 34vw); padding: 8px 14px; border-radius: 14px; font-size: .78rem; text-align: left; } }
  @media (min-width: 641px) { html.touch #toasts { width: min(680px, calc(100vw - 372px)); } } /* di antara joystick & tombol kanan */
  #toasts .toast { padding: 10px 24px; border-radius: 24px; border: 1px solid #ff79c6; background: rgba(22,21,34,.94);
    color: #ff9ad5; font: 600 .95rem/1.4 'Segoe UI', sans-serif; text-align: center; box-shadow: 0 4px 20px rgba(0,0,0,.35);
    opacity: 0; transform: translateY(14px); transition: opacity .3s ease, transform .3s ease; }
  #toasts .toast.show { opacity: 1; transform: none; }
`;
const toastBox = document.createElement('div');
toastBox.id = 'toasts';
toastBox.setAttribute('role', 'status');
toastBox.setAttribute('aria-live', 'polite');
document.body.appendChild(toastBox);
const toasts = []; // { el, text, timer }
function closeToast(t) {
  const i = toasts.indexOf(t);
  if (i < 0) return;
  toasts.splice(i, 1);
  clearTimeout(t.timer);
  t.el.classList.remove('show');
  setTimeout(() => t.el.remove(), 320);
  if (waiting.length) setTimeout(nextToast, 340);
}
const waiting = []; // { text, duration }
function nextToast() {
  if (!waiting.length || toasts.length >= MAX_TOASTS) return;
  const w = waiting.shift();
  openToast(w.text, w.duration);
  if (waiting.length) hurryOldest();
}
const TOAST_MIN = 2200; // waktu baca minimum sebelum digantikan pesan berikutnya (ms)
/** Ada yang menunggu: pesan terlama tidak perlu menghabiskan seluruh waktunya. */
function hurryOldest() {
  const old = toasts[0], now = performance.now();
  if (!old) return;
  clearTimeout(old.timer);
  old.timer = setTimeout(() => closeToast(old), Math.max(0, Math.min(TOAST_MIN - (now - old.at), old.until - now)));
}

export function showToast(msg, duration = 3000) {
  // Mode dev: riwayat toast untuk tes
  if (import.meta.env && import.meta.env.DEV) (window.__toastLog = window.__toastLog || []).push(String(msg));
  const text = keyText(msg);
  if (waiting.some(w => w.text === text)) return;
  if (toasts.length >= MAX_TOASTS && !toasts.some(x => x.text === text)) {
    waiting.push({ text, duration });
    if (waiting.length > MAX_WAITING) waiting.shift(); // kabar terlama sudah basi
    hurryOldest();
    return;
  }
  openToast(text, duration);
}
function openToast(text, duration) {
  let t = toasts.find(x => x.text === text); // pesan yang sama: perpanjang, jangan digandakan
  if (!t) {
    t = { el: document.createElement('div'), text, timer: null, at: performance.now(), until: 0 };
    t.el.className = 'toast';
    t.el.textContent = text;
    toastBox.appendChild(t.el);
    toasts.push(t);
    void t.el.offsetWidth; // mulai transisi dari keadaan tersembunyi
    t.el.classList.add('show');
  }
  clearTimeout(t.timer);
  t.until = performance.now() + duration;
  t.timer = setTimeout(() => closeToast(t), duration);
}

// ── Chapter Title Card ────────────────────────────────────────
// Selama kartu babak tampil, main.js menahan gerak & interaksi pemain
// (sebelumnya pemain bisa berjalan "buta" di balik kartu yang hampir opak).
let _chapterCardsActive = 0;
export function isChapterCardActive() { return _chapterCardsActive > 0; }

export function showChapterCard(chapter, title, callback, duration = 2400) {
  _chapterCardsActive++;
  const card = document.createElement('div');
  card.style.cssText = [
    'position:fixed;inset:0;background:rgba(6,6,10,.9);',
    'display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'z-index:350;pointer-events:none;opacity:0;transition:opacity .55s ease;',
    'font-family:"Segoe UI",sans-serif;color:white;text-align:center;gap:8px;',
  ].join('');
  card.innerHTML = `
    <p style="color:#9895b3;font-size:.68rem;letter-spacing:5px;text-transform:uppercase;">
      ${L('Surat dari M', 'Letter from M')}
    </p>
    <p style="color:#a9b6e3;font-size:.8rem;letter-spacing:5px;margin-top:4px;text-transform:uppercase;">
      ${typeof chapter === 'number' ? `${L('Babak', 'Chapter')} ${chapter}` : chapter}
    </p>
    <h2 style="font:400 clamp(1.8rem,4vw,2.7rem)/1.2 var(--display);color:#fff3e6;margin:8px 20px 0;">
      ${title}
    </h2>
    <div style="width:48px;height:1px;background:rgba(255,121,198,.3);margin-top:14px;"></div>
  `;
  document.body.appendChild(card);
  requestAnimationFrame(() => { card.style.opacity = '1'; });
  setTimeout(() => {
    card.style.opacity = '0';
    setTimeout(() => {
      card.parentNode && card.parentNode.removeChild(card);
      _chapterCardsActive = Math.max(0, _chapterCardsActive - 1);
      if (callback) callback();
    }, 560);
  }, duration);
}

// ── Fade Transition ───────────────────────────────────────────
export function fadeTransition(halfDuration = 400, callback) {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:fixed;inset:0;background:#000;z-index:450;',
    'opacity:0;pointer-events:none;',
    `transition:opacity ${halfDuration}ms ease;`,
  ].join('');
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; });
  setTimeout(() => {
    if (callback) callback();
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => { el.parentNode && el.parentNode.removeChild(el); }, halfDuration);
    }, 80);
  }, halfDuration);
}

// ── Ending Screen ─────────────────────────────────────────────
/**
 * @param {{memories?:number, memoriesTotal?:number, endingsUnlocked?:number, endingsTotal?:number,
 *          isNew?:boolean, playTime?:string, tones?:{warm:number,neutral:number,cold:number},
 *          lateCount?:number, newAchievements?:Array<{icon:string,title:string}>, summary?:string}} [extras]
 */
const escHtml = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Kotak fragmen surat (kertas sepia redup — tidak menyilaukan). */
function fragmentHtml(f) {
  const head = f.whole
    ? L('📜 Surat dari M — utuh', '📜 Letter from M — complete')
    : `${f.isNew ? '✦ ' : ''}${L('📜 Fragmen surat', '📜 Letter fragment')} #${f.n} · ${L('terkumpul', 'collected')} ${f.got}/${f.total}`;
  const body = f.whole
    ? f.lines.map(t => `<p style="margin:0 0 8px;">${escHtml(t)}</p>`).join('')
    : `<p style="margin:0;">"${escHtml(f.text)}"</p>`;
  const foot = !f.whole && f.got >= f.total
    ? `<div style="margin-top:10px;font:600 .74rem 'Segoe UI',sans-serif;font-style:normal;color:#f1c27d;">${L('Semua fragmen terkumpul — temui Mika di taman sekali lagi.', 'All fragments collected — meet Mika in the garden once more.')}</div>`
    : '';
  return `<div class="ending-fragment" style="max-width:540px;width:100%;box-sizing:border-box;margin:0 auto 22px;padding:14px 20px;border-radius:10px;
      background:linear-gradient(160deg,#3a3125,#2c251c);border:1px solid #6b5a3e;color:#e6d9bd;
      font-family:Georgia,serif;font-style:italic;font-size:.92rem;line-height:1.7;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.4);">
      <div style="font:600 .68rem 'Segoe UI',sans-serif;letter-spacing:2px;text-transform:uppercase;color:#c9a86a;margin-bottom:8px;">${head}</div>
      ${body}${foot}</div>`;
}

export function showEndingScreen(title, msg, color, controls, extras = {}) {
  controls.unlock();
  document.body.style.cursor = 'auto';

  const existingEnding = document.getElementById('game-ending-screen');
  if (existingEnding) existingEnding.remove();

  const ap = gameState.affectionPoints;
  // Poin maksimal 100 (4 pilihan hangat + menang semua minigame + 4 kenangan)
  const grade = ap >= 80 ? { label: 'S', desc: 'Perfect Bond' }
              : ap >= 60 ? { label: 'A', desc: 'Close Friends' }
              : ap >= 40 ? { label: 'B', desc: 'Getting There' }
              : ap >= 20 ? { label: 'C', desc: 'Acquaintance' }
              :             { label: 'D', desc: 'Strangers' };

  const div = document.createElement('div');
  div.id = 'game-ending-screen';
  div.style.cssText = [
    'position:fixed;inset:0;background:#06060a;overflow:auto;',
    // flex-start + margin auto di anak pertama/terakhir: tetap di tengah, tapi
    // bila isinya lebih tinggi dari layar, bagian atas tidak terpotong
    'display:flex;flex-direction:column;align-items:center;justify-content:flex-start;',
    'color:white;font-family:"Segoe UI",sans-serif;z-index:999;',
    'padding:32px 20px;box-sizing:border-box;opacity:0;transition:opacity .8s ease;',
  ].join('');

  const stat = (value, label, c = '#ff79c6', size = '1.8rem') => `
      <div style="text-align:center;min-width:72px;">
        <div style="font-size:${size};font-weight:700;color:${c};font-family:monospace;">${value}</div>
        <div style="font-size:.7rem;color:#a9b6e3;letter-spacing:2px;margin-top:2px;text-transform:uppercase;">${label}</div>
      </div>`;
  const sep = '<div style="width:1px;height:44px;background:#282a36;"></div>';
  const t = extras.tones;
  const ach = extras.newAchievements || [];

  div.innerHTML = `
    <p style="color:#9895b3;font-size:.72rem;letter-spacing:4px;text-transform:uppercase;margin-top:auto;margin-bottom:22px;text-align:center;">
      ${L('S.M.A. Cahaya Bangsa — Hari Terakhir', 'Cahaya Bangsa High School — The Last Day')}
    </p>
    <h1 style="font:400 clamp(1.9rem,6vw,3.3rem)/1.15 var(--display);color:${color};
               margin-bottom:16px;text-align:center;text-shadow:0 0 30px ${color}55;">
      ${title}
    </h1>
    <p style="font-size:1rem;color:#d1d1db;text-align:center;max-width:540px;
              white-space:pre-line;line-height:1.9;margin-bottom:24px;">${msg}</p>
    ${extras.fragment ? fragmentHtml(extras.fragment) : ''}

    <div style="display:flex;gap:22px;align-items:center;justify-content:center;flex-wrap:wrap;margin-bottom:14px;
                background:#0d0d18;border:1px solid #282a36;border-radius:16px;padding:16px 28px;">
      <div style="text-align:center;">
        <div style="font-size:2.6rem;font-weight:900;color:${color};font-family:monospace;
                    text-shadow:0 0 20px ${color}88;">${grade.label}</div>
        <div style="font-size:.72rem;color:#a9b6e3;letter-spacing:1.5px;margin-top:2px;">${grade.desc}</div>
      </div>
      ${sep}
      ${stat(ap, L('Poin afeksi', 'Affection'))}
      ${sep}
      ${stat(gameState.secretItemFound ? '✓' : '✗', L('Surat rahasia', 'Secret letter'), gameState.secretItemFound ? '#bd93f9' : '#8a88a6')}
      ${extras.memoriesTotal ? sep + stat(`${extras.memories || 0}/${extras.memoriesTotal}`, L('Kenangan', 'Memories'), '#f1c27d') : ''}
    </div>

    ${extras.playTime || t ? `
    <div style="display:flex;gap:18px;justify-content:center;flex-wrap:wrap;font-size:.82rem;color:#aaa8c2;letter-spacing:.5px;margin-bottom:16px;">
      ${extras.playTime ? `<span>⏱ ${L('Waktu bermain', 'Play time')} <b style="color:#e8e6f3">${extras.playTime}</b></span>` : ''}
      ${t ? `<span>💬 ${L('Pilihan', 'Choices')}
        <b style="color:#ff79c6">${t.warm} ${L('hangat', 'warm')}</b> ·
        <b style="color:#c9c7dc">${t.neutral} ${L('netral', 'neutral')}</b> ·
        <b style="color:#8be9fd">${t.cold} ${L('dingin', 'cold')}</b></span>` : ''}
      ${typeof extras.lateCount === 'number' ? `<span>🕒 ${extras.lateCount ? L(`Terlambat ${extras.lateCount}×`, `Late ${extras.lateCount}×`) : L('Selalu tepat waktu', 'Always on time')}</span>` : ''}
    </div>` : ''}

    ${ach.length ? `
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:560px;margin-bottom:16px;">
      ${ach.map(a => `<span class="ach-chip" style="font-size:.78rem;padding:5px 12px;border-radius:99px;background:rgba(241,194,125,.1);
        border:1px solid rgba(241,194,125,.35);color:#f1c27d;">${a.icon} ${a.title}</span>`).join('')}
    </div>` : ''}

    ${extras.endingsTotal ? `
    <p style="font-size:.82rem;color:#aaa8c2;letter-spacing:1px;margin:0 0 22px;text-align:center;">
      ${extras.isNew ? '<span style="color:' + color + ';font-weight:700;">' + L('✦ Ending baru terbuka!', '✦ New ending unlocked!') + '</span> · ' : ''}
      ${L('Galeri ending', 'Ending gallery')}: ${extras.endingsUnlocked}/${extras.endingsTotal}
    </p>` : ''}

    <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-bottom:auto;">
      <button id="btn-restart" style="
        padding:13px 40px;border-radius:30px;background:${color};color:#0a0a0f;
        border:none;font-size:.95rem;font-weight:700;cursor:pointer;letter-spacing:1px;font-family:inherit;
        box-shadow:0 6px 24px ${color}44;transition:transform .2s,box-shadow .2s;
      ">${L('↩ Main Lagi', '↩ Play Again')}</button>
      ${extras.onReply ? `<button id="btn-letter-reply" style="
        padding:13px 26px;border-radius:30px;background:transparent;color:#f1c27d;
        border:1px solid #6b5a3e;font-size:.9rem;font-weight:600;cursor:pointer;font-family:inherit;
      ">${L('✉ Balas surat M', '✉ Reply to M')}</button>` : ''}
      ${extras.summary ? `<button id="btn-copy-summary" title="${L('Salin ringkasan permainan (untuk catatan playtest)', 'Copy a playthrough summary (for playtest notes)')}" style="
        padding:13px 26px;border-radius:30px;background:transparent;color:#c9c7dc;
        border:1px solid #3a3a5a;font-size:.9rem;font-weight:600;cursor:pointer;font-family:inherit;
      ">${L('📋 Salin ringkasan', '📋 Copy summary')}</button>` : ''}
    </div>
  `;
  document.body.appendChild(div);
  requestAnimationFrame(() => { div.style.opacity = '1'; });

  const btn = div.querySelector('#btn-restart');
  btn.addEventListener('mouseenter', () => { btn.style.transform = 'scale(1.07)'; btn.style.boxShadow = `0 10px 32px ${color}66`; });
  btn.addEventListener('mouseleave', () => { btn.style.transform = 'scale(1)';    btn.style.boxShadow = `0 6px 24px ${color}44`;  });
  btn.addEventListener('click', () => window.location.reload());

  const replyBtn = div.querySelector('#btn-letter-reply');
  if (replyBtn) replyBtn.addEventListener('click', () => extras.onReply());

  const copyBtn = div.querySelector('#btn-copy-summary');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(extras.summary); ok = true; } catch (e) {
        // Cadangan untuk browser yang menolak Clipboard API
        const ta = document.createElement('textarea');
        ta.value = extras.summary; ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        ta.remove();
      }
      copyBtn.textContent = ok ? L('✓ Tersalin!', '✓ Copied!') : L('Gagal menyalin', 'Copy failed');
      setTimeout(() => { copyBtn.textContent = L('📋 Salin ringkasan', '📋 Copy summary'); }, 2200);
    });
  }
  window.__lastSummary = extras.summary || '';
}

// ── Compass & Marker 3D ───────────────────────────────────────
// Kompas & jaraknya berdampingan dengan teks tujuan (kanan atas): arah, jarak, dan
// apa yang dituju terbaca sekali lihat, dan bagian bawah layar bebas untuk prompt.
const compassEl = document.createElement('div');
compassEl.id = 'compass';
compassEl.style.cssText = `
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: none;
  width: 58px;
  text-align: center;
  pointer-events: none;
  transition: opacity .25s ease;
`;
compassEl.innerHTML = `
  <svg id="compass-svg" width="42" height="42" viewBox="-19 -19 38 38"
    style="filter: drop-shadow(0 0 8px #ff79c6bb); transition: opacity .3s;">
    <circle r="17" fill="rgba(18,12,28,.62)" stroke="rgba(255,255,255,.34)" stroke-width="1.6"/>
    <polygon id="compass-arrow" points="0,-13 4,5 0,2 -4,5" fill="#ff79c6" style="transform-origin: 0px 0px; transition: transform 0.1s ease-out;"/>
    <circle r="2.2" fill="#1a1a2e"/>
  </svg>
  <div id="compass-dist" style="font-size: 12px; line-height: 1.2; color: #ff9ad5; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap;"></div>
`;
document.getElementById('hud-goal').appendChild(compassEl);

const _markerMat = new THREE.MeshStandardMaterial({
  color: 0xff79c6, 
  emissive: 0xff79c6, 
  emissiveIntensity: 1.2, 
  side: THREE.DoubleSide,
  transparent: true,
});
// Memudar bila dekat (m) DAN sedang ditatap (sudut dari tengah layar, rad); di tepi pandangan ia
// tetap menunjuk — cerita dimulai hanya ±1 m dari catatan pertama. Sangat dekat = selalu hilang.
const MARKER_NEAR = [1.7, 2.7], MARKER_GAZE = [0.38, 0.63], MARKER_TOUCH = [0.5, 0.8];
const _toMarker = new THREE.Vector3(), _gaze = new THREE.Vector3();
function markerOpacity(at) {
  const { smoothstep } = THREE.MathUtils;
  const d = _toMarker.subVectors(at, camera.position).length();
  const away = _toMarker.angleTo(camera.getWorldDirection(_gaze));
  return Math.max(smoothstep(d, ...MARKER_NEAR), smoothstep(away, ...MARKER_GAZE)) * smoothstep(d, ...MARKER_TOUCH);
}

export let _objectiveMarker = null;
export let _markerBaseY = 2.2;

function disposeMarkerMemory(markerGroup) {
  if (!markerGroup) return;
  markerGroup.traverse(obj => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
    }
  });
}

export function setObjectiveMarker(x, y, z) {
  if (_objectiveMarker) { 
    disposeMarkerMemory(_objectiveMarker);
    scene.remove(_objectiveMarker); 
    _objectiveMarker = null; 
  }
  
  _markerBaseY = y;
  const g = new THREE.Group();

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), _markerMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 8), _markerMat);
  stem.position.y = 0.45;
  g.add(stem);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 8), _markerMat);
  tip.rotation.z = Math.PI;
  tip.position.y = 0.2;
  g.add(tip);

  g.position.set(x, y, z);
  g.visible = _guideVisible;
  scene.add(g);
  _objectiveMarker = g;
}

export function clearObjectiveMarker() {
  if (_objectiveMarker) { 
    disposeMarkerMemory(_objectiveMarker);
    scene.remove(_objectiveMarker); 
    _objectiveMarker = null; 
  }
}

export function updateMarkerAnimation(time) {
  if (!_objectiveMarker) return;
  // Hormati Pengaturan → "Kompas & penanda tujuan": sebelumnya baris ini
  // menimpa visible tiap frame sehingga penanda tetap muncul walau dimatikan.
  // Dari dekat cincinnya memenuhi layar dan menutupi benda yang ditunjuknya → memudar
  const seen = _markerMat.opacity = markerOpacity(_objectiveMarker.position);
  _objectiveMarker.scale.setScalar(THREE.MathUtils.clamp(_toMarker.length() / 2.4, 0.4, 1)); // ukuran di layar tidak membengkak dari dekat
  _objectiveMarker.visible = _guideVisible && seen > 0.01 && !document.body.classList.contains('photo-mode');
  _objectiveMarker.position.y = _markerBaseY + Math.sin(time * 3.5) * 0.12;
  _objectiveMarker.rotation.y = time * 1.5;
}

// Target kompas kini dikirim dari main.js (satu sumber kebenaran posisi objektif).
// Sebelumnya koordinat target diduplikasi di sini dan bisa desync dengan main.js,
// juga selalu menunjuk lurus menembus dinding kelas saat target ada di lorong.
const _camDir = new THREE.Vector3(); // dialokasikan sekali, bukan tiap frame
const _compassSvg   = compassEl.querySelector('#compass-svg');
const _compassDist  = compassEl.querySelector('#compass-dist');
const _compassArrow = compassEl.querySelector('#compass-arrow');
let _lastCompassText = null;
let _compassHasTarget = true;
/** Tanpa tujuan (Jalan-jalan Sore) atau panduan dimatikan, kompas tidak memakan tempat di samping teks. */
function showCompass(hasTarget) {
  _compassHasTarget = hasTarget;
  const d = _guideVisible && hasTarget ? 'flex' : 'none';
  if (compassEl.style.display !== d) compassEl.style.display = d;
}

/**
 * @param {THREE.Object3D} playerGroup
 * @param {{isLocked:boolean}} controls
 * @param {{x:number,z:number}|null} target
 */
export function updateCompass(playerGroup, controls, target) {
  showCompass(!!target);
  if (!target || !controls.isLocked) {
    _compassSvg.style.opacity = '0.35';
    if (_lastCompassText !== '') { _compassDist.textContent = ''; _lastCompassText = ''; }
    return;
  }
  _compassSvg.style.opacity = '1';

  const dx = target.x - playerGroup.position.x;
  const dz = target.z - playerGroup.position.z;
  const dist = Math.sqrt(dx * dx + dz * dz);

  camera.getWorldDirection(_camDir);
  const camAngle    = Math.atan2(_camDir.x, _camDir.z);
  const targetAngle = Math.atan2(dx, dz);

  // Panah SVG: rotasi positif = searah jarum jam (ke kanan layar). Sudut
  // atan2(x, z) bertambah ke arah kiri pemain, jadi selisihnya dibalik.
  const relDeg = ((camAngle - targetAngle) * 180 / Math.PI + 360) % 360;

  _compassArrow.style.transform = `rotate(${relDeg}deg)`;
  const text = dist < 1.6 ? L('✓ SAMPAI', '✓ HERE') : `${dist.toFixed(1)} m`;
  if (text !== _lastCompassText) { _compassDist.textContent = text; _lastCompassText = text; }
}