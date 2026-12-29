// src/touch.js — Kontrol layar sentuh (ponsel / tablet)
// ─────────────────────────────────────────────────────────────────────────────
// Aktif bila device.js menyatakan TOUCH (otomatis di layar sentuh, atau dipaksa
// lewat Pengaturan / URL ?touch=1). Tata letak:
//   • joystick (kiri bawah) — selalu di tempat yang sama; makin jauh didorong, makin
//                             cepat jalannya (paling cepat = langkah Mika)
//   • tombol LARI (di atas ✋) — ketuk = lari terus sampai diketuk lagi;
//                             tahan = lari selama ditahan
//   • sisa layar            — geser untuk melihat sekeliling
//   • tombol ✋ (kanan bawah) = interaksi (E), berdenyut bila ada yang bisa disentuh
//   • tombol ☰ = riwayat dialog, ⏸ = jeda, 🎥 = kamera orang pertama / ketiga
// Dialog, menu, dan minigame sudah bisa diketuk langsung, jadi tidak perlu tombol lain.
import * as THREE from 'three';
import { TOUCH } from './device.js';
import { CAN_FULLSCREEN, INSTALLED } from './fullscreen.js';
import { camera } from './scene.js';
import { controls, moveState, canPlayerAct, isExplorationState, isRunning, toggleViewModeWithToast, ANALOG_RUN } from './player.js';
import { interact, hasInteraction } from './flow.js';
import { openBacklog } from './dialog.js';
import { getSettings } from './save.js';
import { session } from './session.js';
import { L } from './i18n.js';

const JOY_RADIUS = 56;          // px — jarak knob maksimum
const JOY_X = 92, JOY_Y = 110;  // px — titik tengah joystick dari tepi kiri & bawah layar
const JOY_CATCH = 92;           // px — jarak dari titik tengah yang masih dianggap menyentuh joystick
const WALK_MAX = ANALOG_RUN - 0.001; // joystick saja tidak pernah sampai lari
const RUN_HOLD = 400;           // md — menekan tombol lari lebih lama dari ini = "tahan"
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
    #touch-ui { --joy-x: calc(${JOY_X}px + env(safe-area-inset-left, 0px)); }
    #touch-ui .tz { position: absolute; left: 0; bottom: 0; }
    #touch-ui .tz-look { right: 0; top: 0; }
    #touch-ui .tz-move { width: calc(var(--joy-x) + ${JOY_CATCH}px); height: ${JOY_Y + JOY_CATCH}px; } /* termasuk pojok kiri bawah */
    #touch-joy {
      position: absolute; width: ${JOY_RADIUS * 2}px; height: ${JOY_RADIUS * 2}px; margin: -${JOY_RADIUS}px 0 0 -${JOY_RADIUS}px;
      border-radius: 50%; border: 2px solid rgba(255,255,255,.28); background: rgba(20,16,32,.28);
      pointer-events: none; opacity: .55; left: var(--joy-x); top: calc(100% - ${JOY_Y}px); transition: opacity .2s;
    }
    #touch-joy.on { opacity: 1; transition: none; }
    #touch-joy .knob {
      position: absolute; left: 50%; top: 50%; width: 50px; height: 50px; margin: -25px 0 0 -25px;
      border-radius: 50%; background: rgba(255,255,255,.75); box-shadow: 0 2px 10px rgba(0,0,0,.35);
    }
    #touch-joy.run { border-color: rgba(255,121,198,.85); }
    #touch-joy.run .knob { background: #ff79c6; }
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
    #tbtn-run { right: 34px; bottom: 122px; width: 62px; height: 62px; flex-direction: column; font-size: 22px; line-height: 1; }
    #tbtn-run small { font: 700 9.5px/1 'Segoe UI', sans-serif; letter-spacing: 1.2px; margin-top: 3px; }
    #tbtn-run.on { background: rgba(224,72,150,.88); border-color: #ffd0ea; box-shadow: 0 0 16px rgba(255,121,198,.55); }
    #tbtn-log   { right: 120px; bottom: 30px; width: 50px; height: 50px; }
    #tbtn-view  { right: 120px; bottom: 92px; width: 50px; height: 50px; font-size: 19px; }
    #tbtn-pause { left: 50%; margin-left: -23px; top: 10px; width: 46px; height: 46px; font-size: 17px; }
    html.touch #controls-hint { display: none !important; }

    #rotate-hint {
      position: fixed; inset: 0; z-index: 2000; display: none; flex-direction: column; gap: 18px;
      align-items: center; justify-content: center; text-align: center; padding: 30px;
      background: var(--night-bg, #160a1c); color: #f1e6ec; font: 500 16px/1.6 'Segoe UI', sans-serif;
    }
    #rotate-hint .ico { font-size: 54px; animation: rotHint 2s ease-in-out infinite; }
    @keyframes rotHint { 0%,30% { transform: rotate(0); } 60%,100% { transform: rotate(-90deg); } }
    #rotate-hint button { padding: 10px 22px; border-radius: 20px; border: 1px solid rgba(255,243,230,.35); background: none; color: rgba(255,243,230,.82); font: inherit; font-size: 13px; }
    @media (orientation: portrait) { html.touch:not(.rot-ok) #rotate-hint { display: flex; } }
    /* Bisa memutar sendiri (tap-full, fullscreen.js) → satu ketukan; kalau tidak → minta diputar */
    #rotate-hint .seal { width: 104px; height: 104px; transform: rotate(-9deg); animation: tapHint 1.8s ease-in-out infinite; }
    #rotate-hint .tap b { display: block; color: #fff3e6; font: 400 30px/1.25 'Yeseva One', Georgia, serif; margin-bottom: 8px; }
    @keyframes tapHint { 50% { transform: rotate(-9deg) scale(1.08); } }
    #rotate-hint div.tap, #rotate-hint div.turn { display: flex; flex-direction: column; gap: 18px; align-items: center; }
    html:not(.tap-full) #rotate-hint .tap, html.tap-full #rotate-hint .turn { display: none; }
    @media (prefers-reduced-motion: reduce) { #rotate-hint .seal, #rotate-hint .ico { animation: none; } }
  `;
  document.head.appendChild(css);

  // ── Lapisan kontrol ──────────────────────────────────────────
  const ui = document.createElement('div');
  ui.id = 'touch-ui';
  ui.innerHTML = `
    <div class="tz tz-look"></div>
    <div class="tz tz-move"></div>
    <div id="touch-joy"><div class="knob"></div></div>
    <button class="tbtn" id="tbtn-log" aria-label="${L('Riwayat dialog', 'Dialogue log')}">☰</button>
    <button class="tbtn" id="tbtn-view" aria-label="${L('Ganti kamera', 'Switch camera')}">🎥</button>
    <button class="tbtn" id="tbtn-run" aria-pressed="false" aria-label="${L('Lari', 'Run')}">🏃<small>${L('LARI', 'RUN')}</small></button>
    <button class="tbtn" id="tbtn-act" aria-label="${L('Interaksi', 'Interact')}">✋</button>
    <button class="tbtn" id="tbtn-pause" aria-label="${L('Jeda', 'Pause')}">⏸</button>
  `;
  document.body.appendChild(ui);

  const rot = document.createElement('div');
  rot.id = 'rotate-hint';
  rot.innerHTML = `
    <div class="tap"><svg class="seal" aria-hidden="true"><use href="#seal"/></svg>
      <div><b>${L('Ketuk untuk bermain', 'Tap to play')}</b>${L('Gim akan tampil layar penuh<br>dan mendatar secara otomatis.', 'The game goes fullscreen<br>and sideways automatically.')}</div></div>
    <div class="turn"><div class="ico">📱</div>
      <div>${L('Putar perangkatmu ke posisi <b>mendatar</b><br>untuk pengalaman terbaik.', 'Turn your device <b>sideways</b><br>for the best experience.')}</div>
      ${CAN_FULLSCREEN || INSTALLED ? '' : `<small>${L('Mau layar penuh? Pilih <b>Pasang Gim</b> di layar judul.', 'Want fullscreen? Choose <b>Install Game</b> on the title screen.')}</small>`}</div>
    <button type="button"><span class="tap">${L('Main dengan posisi tegak', 'Play upright instead')}</span><span class="turn">${L('Tetap lanjutkan', 'Continue anyway')}</span></button>`;
  document.body.appendChild(rot);
  rot.querySelector('button').addEventListener('click', () => document.documentElement.classList.add('rot-ok'));

  const joy  = ui.querySelector('#touch-joy');
  const knob = joy.querySelector('.knob');
  const btnAct = ui.querySelector('#tbtn-act');
  const btnRun = ui.querySelector('#tbtn-run');
  const zoneMove = ui.querySelector('.tz-move');
  const zoneLook = ui.querySelector('.tz-look');

  // ── Joystick (tempatnya tetap; knob mengikuti jari) ──────────
  let joyId = null, joyX = 0, joyY = 0; // titik tengah joystick di layar
  let pushX = 0, pushY = 0;             // dorongan knob, −1…1
  let running = false;                  // tombol lari menyala
  function applyMove() {
    const a = moveState.analog, mag = Math.hypot(pushX, pushY);
    a.x = pushX; a.y = -pushY;
    a.mag = running && mag > 0.12 ? 1 : mag * WALK_MAX;
  }
  function joyTo(e) {
    let dx = e.clientX - joyX, dy = e.clientY - joyY;
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) { dx *= JOY_RADIUS / len; dy *= JOY_RADIUS / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    pushX = dx / JOY_RADIUS; pushY = dy / JOY_RADIUS;
    applyMove();
  }
  function joyReset() {
    joyId = null;
    pushX = pushY = 0;
    applyMove();
    joy.classList.remove('on', 'run');
    knob.style.transform = '';
  }
  zoneMove.addEventListener('pointerdown', e => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    const r = joy.getBoundingClientRect();
    joyX = r.left + r.width / 2; joyY = r.top + r.height / 2;
    joy.classList.add('on');
    try { zoneMove.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
    joyTo(e);
  });
  zoneMove.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyTo(e); });
  const joyEnd = e => { if (e.pointerId === joyId) joyReset(); };
  zoneMove.addEventListener('pointerup', joyEnd);
  zoneMove.addEventListener('pointercancel', joyEnd);
  zoneMove.addEventListener('lostpointercapture', joyEnd);

  // ── Tombol lari ──────────────────────────────────────────────
  let runPress = null; // { id, t } — sentuhan yang baru saja menyalakannya
  function setRunning(on) {
    running = on;
    btnRun.classList.toggle('on', on);
    btnRun.setAttribute('aria-pressed', String(on));
    applyMove(); // jari yang sudah diam di joystick langsung ikut berubah laju
  }
  btnRun.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (runPress) return;
    if (running) { setRunning(false); return; }
    runPress = { id: e.pointerId, t: performance.now() };
    try { btnRun.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
    setRunning(true);
  });
  const runEnd = e => {
    if (!runPress || e.pointerId !== runPress.id) return;
    const held = performance.now() - runPress.t > RUN_HOLD;
    runPress = null;
    if (held) setRunning(false);
  };
  btnRun.addEventListener('pointerup', runEnd);
  btnRun.addEventListener('pointercancel', runEnd);
  btnRun.addEventListener('lostpointercapture', runEnd);

  // ── Geser untuk melihat ──────────────────────────────────────
  // Tiap jari dilacak sendiri: ibu jari kiri yang meleset dari joystick tidak mengunci pandangan
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const looks = new Map(); // pointerId → { x, y }
  zoneLook.addEventListener('pointerdown', e => {
    e.preventDefault();
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { zoneLook.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
  });
  zoneLook.addEventListener('pointermove', e => {
    const at = looks.get(e.pointerId);
    if (!at) return;
    const dx = e.clientX - at.x, dy = e.clientY - at.y;
    at.x = e.clientX; at.y = e.clientY;
    if (!canPlayerAct()) return;
    const k = LOOK_SENS * (getSettings().mouseSens || 1);
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= dx * k;
    euler.x = THREE.MathUtils.clamp(euler.x - dy * k, -PITCH_MAX, PITCH_MAX);
    camera.quaternion.setFromEuler(euler);
  });
  const lookEnd = e => { looks.delete(e.pointerId); };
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

  controls.addEventListener('unlock', () => {
    joyReset();
    looks.clear();
    if (runPress) { runPress = null; setRunning(false); } // sedang ditahan saat dialog / menu terbuka
  });

  // Tombol interaksi berdenyut bila ada yang bisa disentuh
  let lastReady = null;
  (function poll() {
    const ready = controls.isLocked && hasInteraction();
    if (ready !== lastReady) { btnAct.classList.toggle('ready', ready); lastReady = ready; }
    if (joyId !== null) joy.classList.toggle('run', isRunning());
    requestAnimationFrame(poll);
  })();
}
