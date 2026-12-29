// src/player.js — Pemain: kontrol mouse (pointer lock), gerak + collision, kamera
//   Kamera: orang pertama (default) atau orang ketiga (tombol V / Pengaturan),
//   plus sorotan sinematik untuk ending (session.cinematicShot).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

import { scene, camera, renderer } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { checkCollision, overlapsDynamic, checkCameraCollision } from './collision.js';
import { isDialogActive, isBacklogOpen } from './dialog.js';
import { isChapterCardActive, showToast } from './ui.js';
import { L } from './i18n.js';
import { sfxStep, getAudioCtx } from './audio.js';
import { getSettings, setSetting, onSettingsChange } from './save.js';
import { getMikaHeadPosition, MIKA_WALK_SPEED } from './npc.js';
import { INDOOR_BOUNDS } from './world.js';
import { underRoof } from './floorplan.js';
import { CLASSROOM_SIZE } from './environment.js';
import { isCukingLoaded, setCukingView, cukingSit, cukingStand } from './cuking.js';
import { setHandsVisible } from './hands.js';
import { session } from './session.js';
import { TOUCH } from './device.js';

export const EYE_HEIGHT        = 1.5;
export const SEATED_EYE_HEIGHT = 1.15;

// Kecepatan gerak (meter/detik)
//   Jalan — sama dengan langkah Mika, jadi bisa berjalan berdampingan
//   Lari  — tahan Shift (= kecepatan jalan versi sebelumnya)
export const WALK_SPEED = MIKA_WALK_SPEED; // 1.35
export const RUN_SPEED  = 4.0;
// Panjang satu langkah → irama bunyi langkah & goyangan kamera mengikuti jarak
const STRIDE_WALK = 0.7;
const STRIDE_RUN  = 1.3;
const BASE_FOV    = 60;
const RUN_FOV     = 65;

export const playerGroup = new THREE.Group();
playerGroup.position.set(0, 0, 1.0); // di samping bangku Cuking
scene.add(playerGroup);

/** Tinggi mata & batas dunia yang sedang berlaku (diubah saat duduk / masuk taman); seat = kursi yang diduduki. */
export const player = { eyeHeight: EYE_HEIGHT, bounds: INDOOR_BOUNDS, seat: null };

camera.position.set(0, EYE_HEIGHT, 1.0);
// Pandangan awal: catatan di meja (bawah) dan bangku Mika di kejauhan
camera.lookAt(-1, 0.95, -1.5);

export const controls = new PointerLockControls(camera, document.body);
// Layar sentuh: pandangan hanya diputar oleh geseran di touch.js. Tanpa ini, mousemove
// (tiruan browser setelah ketukan, atau mouse sungguhan) ikut memutar kamera saat
// joystick disentuh, karena kuncinya disimulasikan (isLocked tanpa pointer lock).
controls.pointerSpeed = TOUCH ? 0 : getSettings().mouseSens;
onSettingsChange((key, value) => { if (key === 'mouseSens' && !TOUCH) controls.pointerSpeed = value; });

document.body.style.cursor = 'auto';

// ═══════════════════════════════════════════════════════════════
// STATUS
// ═══════════════════════════════════════════════════════════════
export function isExplorationState(s = gameState.current) {
  return s === GAME_STATES.EKSPLORASI_1 || s === GAME_STATES.EKSPLORASI_2
      || s === GAME_STATES.EKSPLORASI_3 || s === GAME_STATES.LABIRIN_3D || s === GAME_STATES.EPILOG_TAMAN
      || s === GAME_STATES.JALAN_JALAN;
}

/** Ada lapisan UI yang sedang memegang input (dialog / riwayat / menu). */
export function isUiBlocking() {
  return isDialogActive() || isBacklogOpen() || session.isMenuOpen() || !!session.panel;
}

/** Pemain boleh bergerak & berinteraksi dengan dunia 3D. */
export function canPlayerAct() {
  return controls.isLocked && !isUiBlocking() && !session.pendingTransition
      && !isChapterCardActive() && isExplorationState();
}

// Mode sentuh: ponsel tidak punya pointer lock. "Terkunci" di sini berarti
// pemain sedang mengendalikan dunia 3D (joystick + geser layar, lihat touch.js);
// lock/unlock disimulasikan dengan event yang sama supaya alur game tidak berubah.
//
// Gamepad memakai kunci "virtual" yang sama: browser tidak menganggap tombol
// gamepad sebagai interaksi pengguna, jadi pointer lock asli tidak bisa diminta.
// Mode ini aktif saat gamepad dipakai dan mati lagi saat mouse diklik.
let _virtualMode = TOUCH;  // lock/unlock disimulasikan
let _virtLocked = false;   // sedang "terkunci" secara virtual
const _realLock = controls.lock.bind(controls);
const _realUnlock = controls.unlock.bind(controls);
controls.lock = function lockAny() {
  if (!_virtualMode) { _realLock(); return; }
  if (this.isLocked) return;
  _virtLocked = true;
  this.isLocked = true;
  this.dispatchEvent({ type: 'lock' });
};
controls.unlock = function unlockAny() {
  if (!_virtLocked) { _realUnlock(); return; }
  _virtLocked = false;
  if (!this.isLocked) return;
  this.isLocked = false;
  this.dispatchEvent({ type: 'unlock' });
};
/** gamepad.js: pakai kunci virtual (true) atau pointer lock asli (false). */
export function setVirtualLockMode(on) {
  if (TOUCH) return;
  _virtualMode = !!on;
}
export function isVirtualLockMode() { return _virtualMode; }
/** Mouse diklik saat kunci virtual aktif → ganti ke pointer lock asli (klik = interaksi pengguna). */
export function switchToMouseLock() {
  if (TOUCH) return;
  _virtualMode = false;
  if (!_virtLocked) return;
  _virtLocked = false;
  controls.isLocked = false;
  _realLock();
}

// Status pointer lock yang selalu akurat. JANGAN pakai controls.isLocked di dalam
// handler 'lock'/'unlock': PointerLockControls mengirim event itu SEBELUM
// memperbarui isLocked, sehingga nilainya masih yang lama.
export function isPointerLocked() {
  if (_virtLocked || TOUCH) return controls.isLocked;
  return document.pointerLockElement === document.body;
}

// ═══════════════════════════════════════════════════════════════
// POINTER LOCK & MENU JEDA
// ═══════════════════════════════════════════════════════════════
// Tampilan menu jeda dibuat di menu.js; di sini hanya kapan ia muncul.
const pauseUi = { show: null, hide: null };
export function setPauseUi(h) { Object.assign(pauseUi, h); }

const lockListeners = [];
export function onPointerLock(fn) { lockListeners.push(fn); }

/** Tampilkan menu jeda / "klik untuk mulai" bila memang relevan. */
export function showPauseMenu() {
  if (isPointerLocked() || isUiBlocking() || session.ended) return;
  const startPending = gameState.current === GAME_STATES.START && session.introDone;
  if (!isExplorationState() && !startPending) return;
  if (pauseUi.show) pauseUi.show(startPending ? 'start' : 'pause');
}

/**
 * Minta pointer lock dengan aman. Browser menolak permintaan tanpa interaksi
 * pengguna yang baru saja terjadi — saat ditolak, tampilkan menu jeda.
 */
export function requestLock() {
  if (TOUCH || _virtualMode) { controls.lock(); return; }
  try {
    const p = document.body.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => showPauseMenu());
  } catch (e) {
    showPauseMenu();
  }
}
document.addEventListener('pointerlockerror', showPauseMenu);

/** Kunci mouse lagi setelah dialog/riwayat/kartu babak selesai, bila sedang menjelajah. */
export function maybeResumeLock() {
  if (isExplorationState() && !session.pendingTransition && !isUiBlocking()
      && !isChapterCardActive() && !isPointerLocked()) {
    requestLock();
  }
}

// Cadangan: klik langsung di kanvas saat menjelajah tetapi mouse tidak terkunci
renderer.domElement.addEventListener('click', () => {
  if (!isPointerLocked() && !isUiBlocking() && !session.pendingTransition
      && !isChapterCardActive() && isExplorationState()) {
    requestLock();
  }
});

controls.addEventListener('lock', () => {
  if (pauseUi.hide) pauseUi.hide();
  document.body.style.cursor = 'none';
  document.body.classList.add('pl-locked'); // crosshair hanya tampil saat mouse terkunci
  const ctx = getAudioCtx();
  if (ctx && ctx.state === 'suspended') ctx.resume();
  for (const fn of lockListeners) fn();
});

controls.addEventListener('unlock', () => {
  document.body.style.cursor = 'auto';
  document.body.classList.remove('pl-locked');
  resetMoveState();
  // Dialog, riwayat, minigame & ending melepas kunci mouse dengan sengaja →
  // jangan tampilkan menu jeda yang menyesatkan.
  if (isUiBlocking() || session.pendingTransition || isChapterCardActive() || !isExplorationState()) return;
  showPauseMenu();
});

// ═══════════════════════════════════════════════════════════════
// GERAK
// ═══════════════════════════════════════════════════════════════
// analog: joystick layar sentuh — x = kanan, y = maju, mag = 0…1
export const moveState = {
  forward: false, back: false, left: false, right: false, sprint: false,
  analog: { x: 0, y: 0, mag: 0 },
};
export function resetMoveState() {
  moveState.forward = moveState.back = moveState.left = moveState.right = moveState.sprint = false;
  moveState.analog.x = moveState.analog.y = moveState.analog.mag = 0;
}
window.addEventListener('blur', resetMoveState);

const ANALOG_DEAD = 0.12; // zona mati joystick
export const ANALOG_RUN = 0.88; // mulai dari sini = lari (stik gamepad penuh, atau tombol lari di layar sentuh)

const wantsToMove = () => moveState.forward || moveState.back || moveState.left || moveState.right
  || moveState.analog.mag > ANALOG_DEAD;
export function isMoving() { return canPlayerAct() && !isSeated() && wantsToMove(); }

let _speedNow = 0;   // kecepatan sebenarnya frame ini (m/dtk)
let _running  = false;
let _moveYaw  = null; // arah langkah (rotasi Y model VRM0), null saat diam
/** Kecepatan pemain saat ini (0 bila diam). */
export function getPlayerSpeed() { return _speedNow; }
/** Pemain sedang berlari. */
export function isRunning() { return _running && _speedNow > 0; }
/** Arah langkah pemain (untuk tubuh Cuking di kamera orang ketiga), null saat diam. */
export function getMoveYaw() { return _moveYaw; }

export function dist2D(x, z) {
  const dx = playerGroup.position.x - x, dz = playerGroup.position.z - z;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Pindahkan pemain; opsional arahkan pandangan ke (lx, ly, lz). */
export function teleport(x, z, look) {
  _back = null;
  if (isSeated()) { player.seat = _glide = null; player.eyeHeight = EYE_HEIGHT; cukingStand(); }
  playerGroup.position.set(x, 0, z);
  camera.position.set(x, player.eyeHeight, z);
  if (look) camera.lookAt(look.x, look.y, look.z);
}

// Vektor dialokasikan sekali (tanpa new Vector3 tiap frame)
const _v_dir  = new THREE.Vector3();
const _v_side = new THREE.Vector3();
const _v_vel  = new THREE.Vector3();
const _v_head = new THREE.Vector3();
const _m_look = new THREE.Matrix4();
const _q_look = new THREE.Quaternion();
let _stepDist = 0;  // jarak sejak langkah terakhir (bunyi langkah per jarak, bukan per waktu)
let _bobY     = 0;  // goyangan vertikal kamera

// ── Mundur selangkah saat menarik pintu ──────────────────────────
// Semua pintu kelas berayun ke arah pemain. Kalau ia berdiri rapat di depannya, daun pintu
// akan menembus kamera — jadi ia mundur sambil menarik gagang, secukupnya saja.
const STEP_BACK_TIME = 0.42; // selesai sebelum daun sampai di tempat pemain tadi berdiri
const LEAF_CLEAR = 0.14;     // jarak ujung daun ke mata pemain (m)
let _back = null;            // { x, z: arah & jauhnya (m), t: waktu berjalan (dtk) }
/** @param {{hinges:{x:number, z:number, inward:{x:number, z:number}}[], out:{x:number, z:number}, len:number}} swing */
export function stepBackFromDoor({ hinges, out, len }) {
  const p = playerGroup.position, r = len + LEAF_CLEAR;
  let need = 0;
  for (const h of hinges) {
    const dx = p.x - h.x, dz = p.z - h.z;
    const along = dx * h.inward.x + dz * h.inward.z, away = dx * out.x + dz * out.z;
    if (along > -0.1 && along < r) need = Math.max(need, Math.sqrt(r * r - along * along) - away);
  }
  _back = need > 0.03 ? { x: out.x * need, z: out.z * need, t: 0 } : null;
}
function updateStepBack(delta) {
  const p = playerGroup.position, e = t => THREE.MathUtils.smoothstep(t, 0, STEP_BACK_TIME);
  const k = e(_back.t + delta) - e(_back.t), nx = p.x + _back.x * k, nz = p.z + _back.z * k;
  _back.t += delta;
  if (checkCollision(nx, nz, true)) { _back = null; return; } // ada meja / dinding di belakang
  if (delta > 0) _speedNow = Math.hypot(nx - p.x, nz - p.z) / delta; // kaki melangkah, badan tetap menghadap pintu
  p.x = nx; p.z = nz;
  if (_back.t >= STEP_BACK_TIME) { _back = null; sfxStep(false); }
}

// ── Duduk & berdiri ──────────────────────────────────────────────
const SIT_TIME = 0.55;
const SEAT_TURN = 1.95;     // sejauh ini kepala bisa menoleh dari arah kursi (rad), kamera orang pertama
let _glide = null;          // perpindahan yang sedang berjalan: { x0, z0, h0, x1, z1, h1, t, q0?, q1? }
const _e_look = new THREE.Euler(0, 0, 0, 'YXZ');
/** Sedang duduk, atau sedang bergerak untuk duduk / berdiri. */
export function isSeated() { return !!player.seat || !!_glide; }
/** Benar-benar sudah duduk (bukan sedang bergerak ke kursi). */
export function isSettled() { return !!player.seat && !_glide; }
function glideTo(x, z, h) {
  const p = playerGroup.position;
  _back = null;
  _glide = { x0: p.x, z0: p.z, h0: player.eyeHeight, x1: x, z1: z, h1: h, t: 0 };
  player.eyeHeight = h;
}
/** @param {{x:number, z:number, rotY:number, top?:number}} seat dari findSeat() (duduk.js) */
export function sitDown(seat) {
  if (isSeated()) return;
  const p = playerGroup.position;
  player.seat = { ...seat, back: { x: p.x, z: p.z }, ready: false };
  glideTo(seat.x, seat.z, SEATED_EYE_HEIGHT);
  _glide.q0 = camera.quaternion.clone();
  _glide.q1 = new THREE.Quaternion().setFromEuler(_e_look.set(-0.1, seat.rotY, 0)); // pandangan ikut berbalik ke arah kursi
  cukingSit(seat, seat.rotY, SIT_TIME);
}
/** Berdiri di tempat pemain tadi mulai duduk (pasti tidak di dalam perabot). */
export function standUp() {
  if (!isSettled()) return;
  const { back } = player.seat;
  player.seat = null;
  glideTo(back.x, back.z, EYE_HEIGHT);
  cukingStand(SIT_TIME);
}
function updateGlide(delta) {
  const g = _glide, p = playerGroup.position;
  g.t += delta;
  const k = THREE.MathUtils.smoothstep(g.t, 0, SIT_TIME);
  p.x = g.x0 + (g.x1 - g.x0) * k;
  p.z = g.z0 + (g.z1 - g.z0) * k;
  if (g.q0 && controls.isLocked) camera.quaternion.slerpQuaternions(g.q0, g.q1, k);
  if (k >= 1) { _glide = null; if (!player.seat) sfxStep(false); }
}
/** Tinggi mata saat ini (di tengah gerak duduk / berdiri). */
function eyeHeightNow() {
  if (!_glide) return player.eyeHeight;
  return _glide.h0 + (_glide.h1 - _glide.h0) * THREE.MathUtils.smoothstep(_glide.t, 0, SIT_TIME);
}
/** Orang pertama: menoleh secukupnya dari kursi, tidak memutar kepala ke punggung sendiri. */
function limitSeatedLook() {
  if (!isSettled() || _third || !controls.isLocked) return;
  _e_look.setFromQuaternion(camera.quaternion);
  const off = Math.atan2(Math.sin(_e_look.y - player.seat.rotY), Math.cos(_e_look.y - player.seat.rotY));
  if (Math.abs(off) <= SEAT_TURN) return;
  _e_look.y = player.seat.rotY + Math.sign(off) * SEAT_TURN;
  camera.quaternion.setFromEuler(_e_look);
}

function updateMovement(delta) {
  _speedNow = 0;
  _moveYaw = null;
  _running = _running && !_back;
  if (_back) { updateStepBack(delta); return; }
  if (_glide) { updateGlide(delta); return; }
  if (!canPlayerAct()) return;
  if (player.seat) { // tombol jalan / joystick = berdiri, setelah tombol yang dipakai mendekat dilepas dulu
    if (!wantsToMove()) player.seat.ready = true;
    else if (player.seat.ready) standUp();
    return;
  }

  camera.getWorldDirection(_v_dir); _v_dir.y = 0; _v_dir.normalize();
  _v_side.crossVectors(camera.up, _v_dir).normalize(); // arah KIRI pemain
  _v_vel.set(0, 0, 0);

  const a = moveState.analog;
  let speed;
  if (a.mag > ANALOG_DEAD) {
    // Joystick / stik: dorong sedikit = jalan pelan
    _v_vel.addScaledVector(_v_dir, a.y).addScaledVector(_v_side, -a.x);
    _running = a.mag >= ANALOG_RUN;
    speed = _running ? RUN_SPEED
      : WALK_SPEED * THREE.MathUtils.clamp(0.45 + 0.55 * (a.mag - ANALOG_DEAD) / (ANALOG_RUN - ANALOG_DEAD), 0.45, 1);
  } else {
    if (moveState.forward) _v_vel.add(_v_dir);
    if (moveState.back)    _v_vel.sub(_v_dir);
    if (moveState.left)    _v_vel.add(_v_side);
    if (moveState.right)   _v_vel.sub(_v_side);
    _running = moveState.sprint;
    speed = _running ? RUN_SPEED : WALK_SPEED;
  }

  if (_v_vel.lengthSq() === 0) { _stepDist = 0; return; }

  _v_vel.normalize();
  _moveYaw = Math.atan2(-_v_vel.x, -_v_vel.z); // model VRM0 menghadap -Z
  _v_vel.multiplyScalar(speed * delta);

  const p = playerGroup.position;
  // Kalau pemain sudah tumpang-tindih dengan karakter, abaikan collision karakter
  const ignoreDyn = overlapsDynamic(p.x, p.z);
  const ox = p.x, oz = p.z;
  p.x += _v_vel.x;
  if (checkCollision(p.x, p.z, ignoreDyn)) p.x = ox;
  p.z += _v_vel.z;
  if (checkCollision(p.x, p.z, ignoreDyn)) p.z = oz;

  const b = player.bounds;
  p.x = THREE.MathUtils.clamp(p.x, b.xMin, b.xMax);
  p.z = THREE.MathUtils.clamp(p.z, b.zMin, b.zMax);

  // Bunyi langkah, goyangan kepala & kaki Cuking mengikuti jarak yang BENAR-BENAR ditempuh:
  // mendorong dinding = diam, menyusuri dinding miring = langkah lebih pelan.
  const want = speed * delta;
  const k = want > 0 ? Math.hypot(p.x - ox, p.z - oz) / want : 0;
  if (k < 0.05) { _moveYaw = null; return; }
  _speedNow = k > 0.98 ? speed : speed * k;
  const stride = _running ? STRIDE_RUN : STRIDE_WALK;
  _stepDist += _speedNow * delta;
  if (_stepDist >= stride) { _stepDist -= stride; sfxStep(_running); }
}

let _fovOverride = null;
/** FOV paksa (mis. memandang ke luar jendela / mode foto); null = normal. */
export function setFovOverride(v) { _fovOverride = v || null; }

/** Goyangan kepala & FOV lari (bisa dimatikan: Pengaturan → Efek gerak kamera). */
function updateCameraMotion(delta) {
  const fx = getSettings().headBob;
  let bobT = 0;
  if (fx && _speedNow > 0) {
    const stride = _running ? STRIDE_RUN : STRIDE_WALK;
    // Naik di tengah langkah, turun saat kaki menapak (bersamaan bunyi langkah)
    bobT = Math.sin((_stepDist / stride) * Math.PI) * (_running ? 0.045 : 0.022);
  }
  _bobY += (bobT - _bobY) * (1 - Math.exp(-14 * delta));
  const fovT = _fovOverride || (fx && _running && _speedNow > 0 ? RUN_FOV : BASE_FOV);
  if (Math.abs(camera.fov - fovT) > 0.01) {
    camera.fov += (fovT - camera.fov) * (1 - Math.exp(-(_fovOverride ? 3 : 6) * delta));
    camera.updateProjectionMatrix();
  }
}

// ═══════════════════════════════════════════════════════════════
// SUDUT PANDANG: ORANG PERTAMA / ORANG KETIGA
// ═══════════════════════════════════════════════════════════════
const TP_DIST     = 2.5;   // jarak kamera di belakang Cuking
const TP_SHOULDER = 0.34;  // geser ke bahu kanan (over-the-shoulder)
const TP_RISE     = 0.14;
const CEILING     = CLASSROOM_SIZE.height;

let _tp = 0;          // 0 = orang pertama … 1 = orang ketiga (transisi halus)
let _tpDist = TP_DIST;
let _shot = 0;        // bobot sorotan sinematik
let _lastShot = null;
let _third = false;

/** Mode kamera pilihan pemain: 'fp' | 'tp'. */
export function getViewMode() { return getSettings().view === 'tp' ? 'tp' : 'fp'; }
/** Tombol V / tombol 🎥 layar sentuh. */
export function toggleViewMode() { setSetting('view', getViewMode() === 'tp' ? 'fp' : 'tp'); }
/** Ganti kamera + kabari pemain (tombol V / 🎥). */
export function toggleViewModeWithToast() {
  if (!isCukingLoaded()) {
    showToast(L('⏳ Model Cuking masih dimuat...', "⏳ Cuking's model is still loading..."), 2200);
    return;
  }
  toggleViewMode();
  showToast(getViewMode() === 'tp'
    ? L('🎥 Kamera orang ketiga — tekan V lagi untuk kembali', '🎥 Third-person camera — press V again to switch back')
    : L('👁 Kamera orang pertama', '👁 First-person camera'), 2200);
}
/** Mode kamera yang sedang tampil: 'fp' | 'tp' | 'shot'. */
export function getCameraMode() { return _shot > 0.12 && !(_lastShot && _lastShot.fp) ? 'shot' : _third ? 'tp' : 'fp'; }

/** Orang ketiga hanya saat menjelajah bebas — dialog & adegan kembali ke mata Cuking. */
function thirdPersonAllowed() {
  return isCukingLoaded() && isExplorationState() && !isDialogActive() && !isBacklogOpen()
    && !session.pendingTransition && !isChapterCardActive() && !session.cinematicLookTarget
    && !session.cinematicTrackMika && !session.cinematicShot && (player.eyeHeight === EYE_HEIGHT || !!player.seat);
}

const _eye    = new THREE.Vector3();
const _pivot  = new THREE.Vector3();
const _cDir   = new THREE.Vector3();
const _cRight = new THREE.Vector3();
const _tpPos  = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _shotPos = new THREE.Vector3();
const ease = k => k * k * (3 - 2 * k);

/**
 * Titik kamera dari pivot mundur sepanjang arah pandang, berhenti sebelum
 * dinding / plafon / lantai. Dipakai kamera orang ketiga & sorotan ending.
 */
function backOff(pivot, dir, want, out) {
  let dist = want;
  // Jalan-jalan Sore: batas = seluruh halaman, tetapi di bawah atap gedung tetap ada plafon
  const roofed = player.bounds === INDOOR_BOUNDS || (player.bounds.yard && underRoof(pivot.x, pivot.z));
  const ceil = roofed ? CEILING - 0.28 : 14;
  if (dir.y < -0.01) dist = Math.min(dist, Math.max(0.2, (ceil - pivot.y) / -dir.y));
  if (dir.y > 0.01) dist = Math.min(dist, Math.max(0.2, (pivot.y - 0.3) / dir.y));
  for (let d = 0.1; d <= dist + 1e-6; d += 0.08) {
    if (checkCameraCollision(pivot.x - dir.x * d, pivot.z - dir.z * d)) { dist = Math.max(0.22, d - 0.14); break; }
  }
  out.copy(pivot).addScaledVector(dir, -dist);
  return dist;
}

function thirdPersonPos(eye, out) {
  camera.getWorldDirection(_cDir);
  _cRight.crossVectors(_cDir, camera.up);
  if (_cRight.lengthSq() < 1e-6) _cRight.set(1, 0, 0);
  _cRight.normalize();
  _pivot.set(eye.x, eye.y - 0.06 + TP_RISE, eye.z);
  // Geser ke bahu kanan — kecuali ada dinding tepat di samping
  let sh = TP_SHOULDER;
  while (sh > 0 && checkCameraCollision(_pivot.x + _cRight.x * sh, _pivot.z + _cRight.z * sh)) sh -= 0.08;
  _pivot.addScaledVector(_cRight, Math.max(0, sh));
  _tpDist = backOff(_pivot, _cDir, TP_DIST, out);
  return out;
}

/**
 * Sorotan sinematik: posisi kamera diusulkan flow.js, dijaga agar tidak di
 * balik dinding (mundur dari kepala pemain menuju titik usulan).
 */
function resolveShotPos(shot, out) {
  if (!shot.safe) {
    _pivot.set(playerGroup.position.x, player.eyeHeight, playerGroup.position.z);
    _cDir.copy(_pivot).sub(shot.pos);
    const want = _cDir.length();
    _cDir.normalize();
    backOff(_pivot, _cDir, want, out);
    return out;
  }
  return out.copy(shot.pos);
}

/** Dipanggil tiap frame: gerak, posisi kamera, dan kamera sinematik. */
export function updatePlayer(delta) {
  updateMovement(delta);
  updateCameraMotion(delta);
  limitSeatedLook();
  _eye.set(playerGroup.position.x, eyeHeightNow() + _bobY, playerGroup.position.z);

  // Orang pertama ↔ orang ketiga (transisi halus)
  const wantTp = getViewMode() === 'tp' && thirdPersonAllowed();
  _tp += ((wantTp ? 1 : 0) - _tp) * (1 - Math.exp(-(wantTp ? 5 : 9) * delta));
  if (_tp < 0.002) _tp = 0;
  _camPos.copy(_eye);
  if (_tp > 0) _camPos.lerp(thirdPersonPos(_eye, _tpPos), ease(_tp));

  // Sorotan sinematik (ending): kamera meluncur pelan ke titik sorotan
  const shot = session.cinematicShot;
  if (shot) { _shot = Math.min(1, _shot + delta * (shot.speed || 0.5)); _lastShot = shot; }
  else _shot = Math.max(0, _shot - delta * 2.5);
  if (_shot > 0 && _lastShot) _camPos.lerp(resolveShotPos(_lastShot, _shotPos), ease(_shot));
  camera.position.copy(_camPos);

  // Kamera sinematik (dialog / pintu terbuka / Mika berjalan / sorotan) — hanya saat mouse lepas
  let target, speed;
  if (shot) {
    target = shot.target === 'mika' ? getMikaHeadPosition(_v_head) : shot.target;
    speed = shot.lookSpeed || 1.4;
  } else {
    target = session.cinematicTrackMika ? getMikaHeadPosition(_v_head) : session.cinematicLookTarget;
    speed = session.cinematicSpeed || 3;
  }
  if (target && !controls.isLocked) {
    _m_look.lookAt(camera.position, target, camera.up);
    _q_look.setFromRotationMatrix(_m_look);
    camera.quaternion.slerp(_q_look, 1 - Math.exp(-speed * delta));
  }

  // Model lengkap (orang ketiga / sorotan) atau tanpa kepala (orang pertama)
  // Sorotan `fp` (mendekat ke tangan) berangkat dari mata Cuking → kepalanya tetap disembunyikan
  const third = (_tp > 0.35 && _tpDist > 0.75) || (_shot > 0.12 && !(_lastShot && _lastShot.fp));
  if (third !== _third) {
    _third = third;
    setCukingView(third ? 'tp' : 'fp');
    setHandsVisible(!third);
    document.body.classList.toggle('view-tp', third);
  }
}
