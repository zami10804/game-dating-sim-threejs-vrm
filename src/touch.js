// src/touch.js — Kontrol layar sentuh (ponsel / tablet)
// ─────────────────────────────────────────────────────────────────────────────
// Aktif bila device.js menyatakan TOUCH (otomatis di layar sentuh, atau dipaksa
// lewat Pengaturan / URL ?touch=1). Tata letak:
//   • separuh kiri layar  — joystick melayang: dorong sedikit = jalan,
//                           dorong sampai tepi = lari
//   • separuh kanan layar — geser untuk melihat sekeliling
//   • tombol ✋ (kanan bawah) = interaksi (E), berdenyut bila ada yang bisa disentuh
//   • tombol ☰ = riwayat dialog, ⏸ = jeda, 🎥 = kamera orang pertama / ketiga
// Dialog, menu, dan minigame sudah bisa diketuk langsung, jadi tidak perlu tombol lain.
import * as THREE from 'three';
import { TOUCH } from './device.js';
import { camera } from './scene.js';
import { controls, moveState, canPlayerAct, isExplorationState, onPointerLock, isRunning, toggleViewModeWithToast } from './player.js';
import { interact, hasInteraction } from './flow.js';
import { openBacklog } from './dialog.js';
import { getSettings } from './save.js';
import { session } from './session.js';
import { L } from './i18n.js';

const JOY_RADIUS = 56;          // px — jarak knob maksimum
const LOOK_SENS  = 0.0042;      // rad per px (dikali sensitivitas di Pengaturan)
const PITCH_MAX  = Math.PI / 2 - 0.05;

if (TOUCH) initTouch();

function initTouch() {
  const css = document.createElement('style');
  css.textContent = `
    html.touch, html.touch body { overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    html.touch canvas { touch-action: none; }
    html.touch button { touch-action: manipulation; }
    #touch-ui { position: fixed; inset: 0; z-index: 14; display: none; touch-action: none; }
    body.pl-locked:not(.dlg-open) #touch-ui { display: block; }
    #touch-ui .tz { position: absolute; top: 0; bottom: 0; }
    #touch-ui .tz-move { left: 0; width: 45%; }
    #touch-ui .tz-look { right: 0; width: 55%; }
    #touch-joy {
      position: absolute; width: ${JOY_RADIUS * 2}px; height: ${JOY_RADIUS * 2}px; margin: -${JOY_RADIUS}px 0 0 -${JOY_RADIUS}px;
      border-radius: 50%; border: 2px solid rgba(255,255,255,.28); background: rgba(20,16,32,.28);
      pointer-events: none; opacity: .55; left: 92px; top: calc(100% - 110px); transition: opacity .2s;
    }
    #touch-joy.on { opacity: 1; transition: none; }
    #touch-joy .knob {
      position: absolute; left: 50%; top: 50%; width: 50px; height: 50px; margin: -25px 0 0 -25px;
      border-radius: 50%; background: rgba(255,255,255,.75); box-shadow: 0 2px 10px rgba(0,0,0,.35);
    }
    #touch-joy.run { border-color: rgba(255,121,198,.85); }
    #touch-joy.run .knob { background: #ff79c6; }
    #touch-joy .lbl {
      position: absolute; left: 0; right: 0; top: -24px; text-align: center; font: 700 11px 'Segoe UI', sans-serif;
      letter-spacing: 2px; color: #ff79c6; opacity: 0; text-shadow: 0 1px 3px #000;
    }
    #touch-joy.run .lbl { opacity: 1; }
    .tbtn {
      position: absolute; border-radius: 50%; border: 2px solid rgba(255,255,255,.35);
      background: rgba(20,16,32,.5); color: #fff; font: 700 20px 'Segoe UI', sans-serif;
      display: flex; align-items: center; justify-content: center; padding: 0;
      -webkit-tap-highlight-color: transparent; backdrop-filter: blur(4px);
    }
    .tbtn:active { transform: scale(.92); background: rgba(255,121,198,.35); }
    #tbtn-act { right: 26px; bottom: 34px; width: 78px; height: 78px; font-size: 28px; opacity: .45; }
    #tbtn-act.ready { opacity: 1; border-color: #ff79c6; animation: tbtnPulse 1.2s ease-in-out infinite; }
    @keyframes tbtnPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(255,121,198,.55); } 50% { box-shadow: 0 0 0 12px rgba(255,121,198,0); } }
    #tbtn-log   { right: 120px; bottom: 30px; width: 50px; height: 50px; }
    #tbtn-view  { right: 120px; bottom: 92px; width: 50px; height: 50px; font-size: 19px; }
    #tbtn-pause { left: 50%; margin-left: -23px; top: 10px; width: 46px; height: 46px; font-size: 17px; }
    html.touch #controls-hint { display: none !important; }

    #rotate-hint {
      position: fixed; inset: 0; z-index: 2000; display: none; flex-direction: column; gap: 18px;
      align-items: center; justify-content: center; text-align: center; padding: 30px;
      background: #07060c; color: #e8e6f3; font: 500 16px/1.6 'Segoe UI', sans-serif;
    }
    #rotate-hint .ico { font-size: 54px; animation: rotHint 2s ease-in-out infinite; }
    @keyframes rotHint { 0%,30% { transform: rotate(0); } 60%,100% { transform: rotate(-90deg); } }
    #rotate-hint button { padding: 10px 22px; border-radius: 20px; border: 1px solid #6272a4; background: none; color: #b9b9d6; font: inherit; font-size: 13px; }
    @media (orientation: portrait) { html.touch:not(.rot-ok) #rotate-hint { display: flex; } }
  `;
  document.head.appendChild(css);

  // ── Lapisan kontrol ──────────────────────────────────────────
  const ui = document.createElement('div');
  ui.id = 'touch-ui';
  ui.innerHTML = `
    <div class="tz tz-move"></div>
    <div class="tz tz-look"></div>
    <div id="touch-joy"><div class="lbl">${L('LARI', 'RUN')}</div><div class="knob"></div></div>
    <button class="tbtn" id="tbtn-log" aria-label="${L('Riwayat dialog', 'Dialogue log')}">☰</button>
    <button class="tbtn" id="tbtn-view" aria-label="${L('Ganti kamera', 'Switch camera')}">🎥</button>
    <button class="tbtn" id="tbtn-act" aria-label="${L('Interaksi', 'Interact')}">✋</button>
    <button class="tbtn" id="tbtn-pause" aria-label="${L('Jeda', 'Pause')}">⏸</button>
  `;
  document.body.appendChild(ui);

  const rot = document.createElement('div');
  rot.id = 'rotate-hint';
  rot.innerHTML = `
    <div class="ico">📱</div>
    <div>${L('Putar perangkatmu ke posisi <b>mendatar</b><br>untuk pengalaman terbaik.', 'Turn your device <b>sideways</b><br>for the best experience.')}</div>
    <button type="button">${L('Tetap lanjutkan', 'Continue anyway')}</button>`;
  document.body.appendChild(rot);
  rot.querySelector('button').addEventListener('click', () => document.documentElement.classList.add('rot-ok'));

  const joy  = ui.querySelector('#touch-joy');
  const knob = joy.querySelector('.knob');
  const btnAct = ui.querySelector('#tbtn-act');
  const zoneMove = ui.querySelector('.tz-move');
  const zoneLook = ui.querySelector('.tz-look');

  // ── Joystick ─────────────────────────────────────────────────
  let joyId = null, joyX = 0, joyY = 0;
  function joyReset() {
    joyId = null;
    moveState.analog.x = moveState.analog.y = moveState.analog.mag = 0;
    joy.classList.remove('on', 'run');
    joy.style.left = ''; joy.style.top = '';
    knob.style.transform = '';
  }
  zoneMove.addEventListener('pointerdown', e => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    joyX = e.clientX; joyY = e.clientY;
    joy.style.left = `${joyX}px`; joy.style.top = `${joyY}px`;
    joy.classList.add('on');
    try { zoneMove.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
  });
  zoneMove.addEventListener('pointermove', e => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - joyX, dy = e.clientY - joyY;
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) { dx *= JOY_RADIUS / len; dy *= JOY_RADIUS / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const mag = Math.min(1, len / JOY_RADIUS);
    moveState.analog.x = dx / JOY_RADIUS;
    moveState.analog.y = -dy / JOY_RADIUS;
    moveState.analog.mag = mag;
  });
  const joyEnd = e => { if (e.pointerId === joyId) joyReset(); };
  zoneMove.addEventListener('pointerup', joyEnd);
  zoneMove.addEventListener('pointercancel', joyEnd);
  zoneMove.addEventListener('lostpointercapture', joyEnd);

  // ── Geser untuk melihat ──────────────────────────────────────
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let lookId = null, lookX = 0, lookY = 0;
  zoneLook.addEventListener('pointerdown', e => {
    if (lookId !== null) return;
    e.preventDefault();
    lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
    try { zoneLook.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
  });
  zoneLook.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    const dx = e.clientX - lookX, dy = e.clientY - lookY;
    lookX = e.clientX; lookY = e.clientY;
    if (!canPlayerAct()) return;
    const k = LOOK_SENS * (getSettings().mouseSens || 1);
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= dx * k;
    euler.x = THREE.MathUtils.clamp(euler.x - dy * k, -PITCH_MAX, PITCH_MAX);
    camera.quaternion.setFromEuler(euler);
  });
  const lookEnd = e => { if (e.pointerId === lookId) lookId = null; };
  zoneLook.addEventListener('pointerup', lookEnd);
  zoneLook.addEventListener('pointercancel', lookEnd);
  zoneLook.addEventListener('lostpointercapture', lookEnd);

  // ── Tombol ───────────────────────────────────────────────────
  const tap = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
  tap(btnAct, () => interact());
  tap(ui.querySelector('#tbtn-log'), () => {
    if (isExplorationState() && !session.pendingTransition) openBacklog();
  });
  tap(ui.querySelector('#tbtn-pause'), () => controls.unlock());
  tap(ui.querySelector('#tbtn-view'), () => { if (canPlayerAct()) toggleViewModeWithToast(); });

  controls.addEventListener('unlock', () => { joyReset(); lookId = null; });

  // Tombol interaksi berdenyut bila ada yang bisa disentuh
  let lastReady = null;
  (function poll() {
    const ready = controls.isLocked && hasInteraction();
    if (ready !== lastReady) { btnAct.classList.toggle('ready', ready); lastReady = ready; }
    if (joyId !== null) {
      const run = isRunning();
      joy.classList.toggle('run', run);
    }
    requestAnimationFrame(poll);
  })();

  // Layar penuh + kunci orientasi pada sentuhan pertama yang memulai game
  // (lock disimulasikan sinkron di dalam handler klik → user activation masih ada)
  let fsTried = false;
  onPointerLock(() => {
    if (fsTried) return;
    fsTried = true;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req || document.fullscreenElement) return;
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.then) {
        p.then(() => {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        }).catch(() => {});
      }
    } catch (err) { /* abaikan */ }
  });
}
