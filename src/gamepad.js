// src/gamepad.js — Dukungan gamepad (tata letak standar Xbox / PlayStation)
// ─────────────────────────────────────────────────────────────────────────────
// Menjelajah:  stik kiri = jalan (dorong penuh / tahan LT = lari)
//              stik kanan = melihat · A = interaksi · X = kamera (V)
//              Y / View = riwayat dialog · Start = jeda
// Dialog:      A = lanjut · B = kembali · Y = riwayat · X = Auto · RB = Skip
//              atas/bawah + A = pilih jawaban
// Menu, layar judul, minigame: D-pad / stik kiri memindah sorotan antar-tombol,
//              A = tekan, B = tutup (ESC), kiri/kanan = ubah slider
//
// Tombol diterjemahkan menjadi event keyboard tiruan (KeyE, KeyQ, …) sehingga
// semua logika tetap di input.js / dialog.js. Browser tidak menganggap tombol
// gamepad sebagai interaksi pengguna, jadi pointer lock memakai kunci virtual
// (player.js) seperti mode layar sentuh.
import * as THREE from 'three';
import { camera } from './scene.js';
import {
  controls, moveState, canPlayerAct, requestLock, setVirtualLockMode, isVirtualLockMode, isPointerLocked,
  switchToMouseLock, isExplorationState,
} from './player.js';
import { isDialogActive, isBacklogOpen } from './dialog.js';
import { getSettings } from './save.js';
import { showToast } from './ui.js';
import { session } from './session.js';
import { L } from './i18n.js';
import { TOUCH } from './device.js';

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.18;
const LOOK_RATE = 2.6;        // rad/dtk pada dorongan penuh (dikali sensitivitas)
const PITCH_MAX = Math.PI / 2 - 0.05;
const NAV_DELAY = 0.38, NAV_REPEAT = 0.13;

const css = document.createElement('style');
css.textContent = `
  .gp-focus { outline: 3px solid #ff79c6 !important; outline-offset: 3px; box-shadow: 0 0 0 6px rgba(255,121,198,.25) !important; }
  body:not(.gp-active) .gp-focus { outline: none !important; box-shadow: none !important; }
`;
document.head.appendChild(css);

let _active = false;          // gamepad sedang dipakai
let _fake = null;             // status tiruan (hook debug / tes)
let _prev = [];
let _drivingMove = false;
let _navDir = null, _navT = 0;
let _focus = null;
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _log = [];              // tombol tiruan yang dikirim (untuk tes)

window.addEventListener('gamepadconnected', e => {
  if (TOUCH) return;
  showToast(L(`🎮 Gamepad terhubung — ${shortName(e.gamepad.id)}`, `🎮 Gamepad connected — ${shortName(e.gamepad.id)}`), 3800);
});
window.addEventListener('gamepaddisconnected', () => { if (_active) releaseMove(); });
function shortName(id) { return String(id || '').replace(/\(.*?\)/g, '').trim().slice(0, 32) || 'Gamepad'; }

// Mouse dipakai lagi → kembali ke pointer lock asli & sembunyikan sorotan
window.addEventListener('mousedown', e => {
  if (!e.isTrusted) return;
  document.body.classList.remove('gp-active');
  if (_active) { _active = false; switchToMouseLock(); }
}, true);
window.addEventListener('mousemove', e => {
  if (e.isTrusted && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) document.body.classList.remove('gp-active');
}, true);

function readPad() {
  if (_fake) return _fake;
  if (!navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  for (const p of pads) if (p && p.connected) return p;
  return null;
}

function key(code, opts = {}) {
  _log.push(code);
  if (_log.length > 40) _log.shift();
  const init = { code, key: opts.key || code, bubbles: true, cancelable: true };
  document.dispatchEvent(new KeyboardEvent('keydown', init));
  document.dispatchEvent(new KeyboardEvent('keyup', init));
}

// Tombol yang sedang "ditahan" di mode kunci-tombol (minigame berbasis keyboard)
const _held = {}, _rep = {};
function keyEvt(type, code, repeat = false) {
  document.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, repeat, bubbles: true, cancelable: true }));
}
function releaseHeld() {
  for (const code in _held) if (_held[code]) { keyEvt('keyup', code); _held[code] = false; }
}

function releaseMove() {
  if (_drivingMove) {
    moveState.analog.x = moveState.analog.y = moveState.analog.mag = 0;
    _drivingMove = false;
  }
}

function markActive() {
  document.body.classList.add('gp-active');
  if (_active || TOUCH) return;
  _active = true;
  setVirtualLockMode(true);
}

// ── Navigasi sorotan antar-tombol (menu, layar judul, minigame) ──────────
const NAV_SEL = 'button:not(:disabled), [data-gp], a[href], input[type=range], [role=button]';
function isReachable(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return false;
  const hit = document.elementFromPoint(cx, cy);
  return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
}
function navCandidates() {
  const root = isDialogActive() ? document.getElementById('dlg') : document;
  return Array.from(root.querySelectorAll(NAV_SEL)).filter(isReachable);
}
function setFocus(el) {
  if (_focus === el) return;
  if (_focus) _focus.classList.remove('gp-focus');
  _focus = el;
  if (el) {
    el.classList.add('gp-focus');
    try { el.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }
}
function ensureFocus(list) {
  if (_focus && list.includes(_focus)) return _focus;
  const pick = list.find(el => el.classList.contains('primary') || el.id === 'intro-btn' || el.id === 'btn-start')
    || list.find(el => el.classList.contains('dlg-choice')) || list[0] || null;
  setFocus(pick);
  return pick;
}
function moveFocus(dir) {
  const list = navCandidates();
  if (!list.length) { setFocus(null); return; }
  const cur = ensureFocus(list);
  if (!cur || !dir) return;
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const cross = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (main <= 4) continue;
    const score = main + cross * 2.2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) setFocus(best);
}
function adjustRange(el, dir) {
  const step = Number(el.step) || 1;
  const v = Math.min(Number(el.max), Math.max(Number(el.min), Number(el.value) + dir * step * 2));
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
function activateFocus() {
  const list = navCandidates();
  const el = ensureFocus(list);
  if (el) el.click();
}

// ── Per frame ────────────────────────────────────────────────────────────
/** Dipanggil tiap frame dari main.js. */
export function updateGamepad(dt) {
  const pad = readPad();
  if (!pad) { releaseMove(); _prev = []; return; }
  const btn = i => { const b = pad.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
  const axis = i => { const v = pad.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : v; };
  const down = i => btn(i) && !_prev[i];
  const any = pad.buttons.some((b, i) => btn(i)) || pad.axes.some(v => Math.abs(v) > 0.35);
  if (any) markActive();

  const lx = axis(0), ly = axis(1), rx = axis(2), ry = axis(3);
  const acting = canPlayerAct();

  if (acting) {
    setFocus(null);
    // Jalan / lari
    const mag = Math.min(1, Math.hypot(lx, ly));
    if (mag > 0) {
      const sprint = btn(BTN.LT) || btn(BTN.L3);
      moveState.analog.x = lx / (mag || 1) * (sprint ? 1 : mag);
      moveState.analog.y = -ly / (mag || 1) * (sprint ? 1 : mag);
      moveState.analog.mag = sprint ? 1 : mag;
      _drivingMove = true;
    } else releaseMove();
    // Melihat
    if (rx || ry) {
      const k = LOOK_RATE * (getSettings().mouseSens || 1) * dt;
      const cx = Math.sign(rx) * Math.pow(Math.abs(rx), 1.6), cy = Math.sign(ry) * Math.pow(Math.abs(ry), 1.6);
      _euler.setFromQuaternion(camera.quaternion);
      _euler.y -= cx * k;
      _euler.x = THREE.MathUtils.clamp(_euler.x - cy * k * 0.8, -PITCH_MAX, PITCH_MAX);
      camera.quaternion.setFromEuler(_euler);
    }
    if (down(BTN.A)) key('KeyE');
    if (down(BTN.X)) key('KeyV');
    if (down(BTN.Y) || down(BTN.VIEW)) key('KeyL');
    if (down(BTN.START)) controls.unlock(); // menu jeda
  } else {
    releaseMove();
    const dlg = isDialogActive() && !isBacklogOpen() && !session.isMenuOpen();
    const choice = dlg && document.querySelector('#dlg.is-choice');
    // Arah navigasi (D-pad atau stik kiri), dengan pengulangan saat ditahan
    let dir = btn(BTN.UP) ? 'up' : btn(BTN.DOWN) ? 'down' : btn(BTN.LEFT) ? 'left' : btn(BTN.RIGHT) ? 'right' : null;
    if (!dir && (Math.abs(lx) > 0.6 || Math.abs(ly) > 0.6)) dir = Math.abs(lx) > Math.abs(ly) ? (lx > 0 ? 'right' : 'left') : (ly > 0 ? 'down' : 'up');
    let step = false;
    if (dir !== _navDir) { _navDir = dir; _navT = NAV_DELAY; step = !!dir; }
    else if (dir) { _navT -= dt; if (_navT <= 0) { _navT = NAV_REPEAT; step = true; } }

    // Minigame berbasis keyboard (Engklek, Labirin 2D): arah = tombol panah ditahan, A = Spasi
    const keyHost = document.querySelector('[data-gp-keys]');
    if (keyHost && !document.querySelector('.mg-panel') && !session.isMenuOpen() && !isBacklogOpen()) {
      setFocus(null);
      const want = {
        ArrowLeft: btn(BTN.LEFT) || lx < -0.5, ArrowRight: btn(BTN.RIGHT) || lx > 0.5,
        ArrowUp: btn(BTN.UP) || ly < -0.5, ArrowDown: btn(BTN.DOWN) || ly > 0.5, Space: btn(BTN.A),
      };
      const repeat = keyHost.dataset.gpKeys === 'repeat';
      for (const code in want) {
        if (want[code] && !_held[code]) { _held[code] = true; _rep[code] = NAV_DELAY; _log.push(code); keyEvt('keydown', code); }
        else if (!want[code] && _held[code]) { _held[code] = false; keyEvt('keyup', code); }
        else if (want[code] && repeat && code !== 'Space') {
          _rep[code] -= dt;
          if (_rep[code] <= 0) { _rep[code] = NAV_REPEAT; keyEvt('keydown', code, true); }
        }
      }
      if (down(BTN.B) || down(BTN.START)) key('Escape'); // Mode Minigame: keluar
      _prev = pad.buttons.map((b, i) => btn(i));
      return;
    }
    releaseHeld();

    if (isBacklogOpen()) {
      const body = document.querySelector('#dlg-log .log-body');
      if (body && (ly || ry)) body.scrollTop += (ly || ry) * 900 * dt;
      if (down(BTN.B) || down(BTN.Y) || down(BTN.VIEW) || down(BTN.START)) key('Escape');
    } else if (dlg && !choice) {
      setFocus(null);
      if (down(BTN.A)) key('KeyE');
      if (down(BTN.B)) key('KeyQ');
      if (down(BTN.Y) || down(BTN.VIEW)) key('KeyL');
      if (down(BTN.X)) key('KeyA');
      if (down(BTN.RB)) key('KeyS');
    } else {
      // Pilihan dialog, menu, layar judul, minigame: sorotan antar-tombol
      if (step) {
        if (_focus && _focus.matches('input[type=range]') && (dir === 'left' || dir === 'right')) adjustRange(_focus, dir === 'left' ? -1 : 1);
        else moveFocus(dir);
      } else if (any && !_focus) moveFocus(null);
      if (down(BTN.A)) activateFocus();
      if (down(BTN.B)) { if (session.isMenuOpen() || session.panel || document.querySelector('.mg-quit')) key('Escape'); else if (dlg) key('KeyQ'); }
      if (down(BTN.Y) && dlg) key('KeyL');
      if (down(BTN.START)) {
        const ov = document.getElementById('overlay');
        if (session.isMenuOpen() || session.panel) key('Escape');
        else if (!dlg && ((ov && !ov.classList.contains('hidden')) || isExplorationState())) requestLock();
      }
    }
  }
  _prev = pad.buttons.map((b, i) => btn(i));
}

// ── Hook debug / tes ─────────────────────────────────────────────────────
/** Pasang status gamepad tiruan: { buttons: [indeks yang ditekan], axes: [lx, ly, rx, ry] } (null = lepas). */
export function simulateGamepad(state) {
  if (!state) { _fake = null; return; }
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const on = (state.buttons || []).includes(i);
    return { pressed: on, value: on ? 1 : 0 };
  });
  _fake = { id: 'Simulated pad', connected: true, buttons, axes: (state.axes || [0, 0, 0, 0]).slice(0, 4) };
}
export function getGamepadState() {
  return {
    active: _active, virtualLock: isVirtualLockMode(), locked: isPointerLocked(),
    focus: _focus ? (_focus.id || _focus.dataset.v || _focus.textContent.trim().slice(0, 24)) : null,
    sent: [..._log], analog: { ...moveState.analog },
  };
}
export { BTN as GAMEPAD_BUTTONS };
