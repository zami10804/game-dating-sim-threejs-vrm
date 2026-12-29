// src/npc.js — Karakter VRM Mika: muat model, animasi, ekspresi, berjalan
//
// Catatan desain:
// Siswi yang duduk di kelas (Babak 1) dan Mika di lorong (Babak 2+) adalah
// karakter yang SAMA — dialog Babak 1 sudah menyebutnya "Mika" — dan keduanya
// tidak pernah tampil bersamaan. Sebelumnya file VRM 28 MB yang sama dimuat
// DUA KALI (dua kali parse + dua kali memori GPU). Sekarang dimuat sekali,
// lalu satu instance dipindah posisi & pose-nya sesuai babak.
//
// Model ini VRM 0.x → secara default menghadap -Z. Rotasi Y = 0 berarti
// menghadap ke arah -Z dunia (ke papan tulis di kelas / ke arah pintu masuk lorong).
//
// Animasi: tidak ada file motion-capture (.vrma) di proyek ini, jadi semua
// gerakan dibuat dengan kode — pose per tulang (animator.js, dipakai bersama
// Cuking) yang dipadukan halus (crossfade): diam/bernapas, duduk, berjalan
// (normal, sedih, menyusul), berdiri dari kursi, melambai, menggenggam tangan.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

import { scene } from './scene.js';
import { Animator, BASE_WALK_SPEED, smooth, lerp, cycleLength } from './animator.js';
import { applyHandHold } from './handhold.js';
import { initMikaUniform } from './uniform.js';
import { classChair } from './environment.js';

// Versi terkompresi (tekstur WebP 2048 px, ±8,7 MB). Sumber aslinya (±28 MB)
// disimpan di folder model-source/ — lihat README.
const MODEL_URL = './models/mika.vrm';

/** Kecepatan jalan Mika (m/dtk) — kecepatan jalan pemain disamakan dengan ini. */
export const MIKA_WALK_SPEED = BASE_WALK_SPEED; // 1.35

// Posisi duduk Mika di kelas: kursi KIRI meja berdua kolom ke-2, baris terdepan
// (pinggul 0.1 m di depan pusat kursi, y relatif terhadap tinggi duduk model)
const MIKA_CHAIR = classChair(1, -1, 0);
export const NPC_SEAT_POS = new THREE.Vector3(MIKA_CHAIR.x, -0.32, MIKA_CHAIR.z - 0.1);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder); // geometri VRM dikompres meshopt (model-source/meshopt-vrm.mjs)
loader.register(parser => new VRMLoaderPlugin(parser));

// npcVrm & mikaVrm menunjuk ke instance yang sama (dipertahankan dua nama
// supaya kode lama yang membaca salah satunya tetap jalan).
export let npcVrm  = null;
export let mikaVrm = null;
export let mikaPose = 'sitting'; // 'sitting' | 'standing'

const vrmCharacters = [];

// ======================================================
// LOAD VRM (sekali) + Promise kesiapan aset
// ======================================================
// Resolve dengan VRM saat berhasil, atau null saat gagal — game tetap bisa
// dimainkan tanpa model (interaksi NPC memakai posisi tetap, bukan posisi model).
export const charactersReady = new Promise(resolve => {
  loader.load(
    MODEL_URL,
    gltf => {
      const vrm = gltf.userData.vrm;

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      // removeUnnecessaryJoints sudah deprecated di three-vrm v3 → combineSkeletons
      VRMUtils.combineSkeletons(gltf.scene);

      vrm.scene.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false; // skinned mesh kadang ter-cull salah saat pose berubah
        }
      });

      vrm.scene.userData.blinkTimer    = 0;
      vrm.scene.userData.blinkInterval = 2 + Math.random() * 2;

      scene.add(vrm.scene);
      vrmCharacters.push(vrm);
      try { attachBlush(vrm); } catch (e) { console.warn('blush', e); } // masih pose-T, menghadap -Z
      try { initMikaUniform(vrm); } catch (e) { console.warn('uniform', e); }

      npcVrm  = vrm;
      mikaVrm = vrm;
      initAnimator(vrm);
      placeMikaSitting();
      animateMika(vrm, 0);
      vrm.update(0); // perbarui matriks tulang seketika
      window.__assetProgress = 1;
      resolve(vrm);
    },
    // Progres unduhan untuk persentase di layar loading (index.html)
    xhr => {
      if (!xhr || !xhr.total) return;
      window.__assetProgress = Math.min(1, xhr.loaded / xhr.total);
      window.__assetBytes = { loaded: xhr.loaded, total: xhr.total };
    },
    err => {
      console.warn('VRM Load Error:', err);
      resolve(null);
    }
  );
});

// ======================================================
// PENEMPATAN MIKA
// ======================================================
/** Setelah Mika dipindah seketika, rambut/rok (spring bone) jangan "terlempar". */
function settleSpringBones(vrm) {
  try {
    vrm.scene.updateMatrixWorld(true);
    if (vrm.springBoneManager && typeof vrm.springBoneManager.reset === 'function') vrm.springBoneManager.reset();
  } catch (e) { /* abaikan */ }
}

/**
 * Mika duduk. Default: di bangkunya di kelas (Babak 1).
 * @param {THREE.Vector3} [pos] — posisi akar model (y negatif agar pinggul pas di dudukan)
 * @param {number} [rotY]
 */
export function placeMikaSitting(pos = NPC_SEAT_POS, rotY = 0) {
  if (!mikaVrm) return;
  walk = null;
  standUp = null; // penempatan langsung membatalkan animasi berdiri yang sedang jalan
  mikaPose = 'sitting';
  mikaVrm.scene.position.copy(pos);
  mikaVrm.scene.rotation.set(0, rotY, 0);
  mikaVrm.scene.userData.baseY = pos.y;
  mikaVrm.scene.visible = true;
  setClip('idleSit', 0);
  clearOverlay(true);
  settleSpringBones(mikaVrm);
}

/**
 * Mika berdiri di (x, z) menghadap sudut rotY.
 * rotY = 0 → menghadap -Z; gunakan faceRotation() untuk menghadap titik tertentu.
 */
export function placeMikaStanding(x, z, rotY = 0) {
  if (!mikaVrm) return;
  walk = null;
  standUp = null;
  bodyTurn = null;
  mikaPose = 'standing';
  mikaVrm.scene.position.set(x, 0, z);
  mikaVrm.scene.rotation.set(0, rotY, 0);
  mikaVrm.scene.userData.baseY = 0;
  mikaVrm.scene.visible = true;
  setClip('idleStand', 0);
  clearOverlay(true);
  settleSpringBones(mikaVrm);
}

export function hideMika() {
  walk = null;
  standUp = null;
  if (mikaVrm) mikaVrm.scene.visible = false;
}

/** Sudut rotasi Y agar karakter di (fromX, fromZ) menghadap ke (toX, toZ). */
export function faceRotation(fromX, fromZ, toX, toZ) {
  // Model VRM0 menghadap -Z lokal: forward(θ) = (-sinθ, -cosθ)
  return Math.atan2(-(toX - fromX), -(toZ - fromZ));
}

// ======================================================
// BLINK (timer per karakter — sebelumnya satu timer global dipakai bersama
// dan interval diacak ulang setiap frame)
// ======================================================
function updateBlink(vrm, dt) {
  if (!vrm.expressionManager) return;
  // Ekspresi "senang" (Joy) VRoid sudah memejamkan mata — jangan tumpuk kedipan
  if ((exprCurrent.happy || 0) > 0.3) return;
  const ud = vrm.scene.userData;

  ud.blinkTimer += dt;
  if (ud.blinkTimer > ud.blinkInterval) {
    ud.blinkTimer    = 0;
    ud.blinkInterval = 2 + Math.random() * 2;
    vrm.expressionManager.setValue('blink', 1);
    setTimeout(() => vrm.expressionManager.setValue('blink', 0), 120);
  }
}

// ======================================================
// EKSPRESI WAJAH & GERAK BIBIR
// ======================================================
// Nama ekspresi three-vrm untuk model VRM 0.x (VRoid):
//   Joy → 'happy', Sorrow → 'sad', Angry → 'angry', Fun → 'relaxed',
//   kustom 'Surprised'; mulut 'aa' / 'oh' / 'ih'.
// Naskah memakai nama yang mudah dibaca (lihat story.js):
const EXPRESSION_PRESETS = {
  netral: {},
  senyum: { relaxed: 0.9 },
  senang: { happy: 0.75 },
  malu:   { relaxed: 0.55, sad: 0.3 },
  sedih:  { sad: 0.85 },
  kaget:  { Surprised: 0.9 },
  kesal:  { angry: 0.55 },
};
const MANAGED_EXPRESSIONS = ['happy', 'sad', 'angry', 'relaxed', 'Surprised'];
const MOUTH_SHAPES = ['aa', 'oh', 'ih'];

const exprTarget  = {};   // nama → bobot target
const exprCurrent = {};   // nama → bobot sekarang (di-lerp tiap frame)
let currentExpression = 'netral';
let talking = false;
let talkPhase = 0;

/** Set ekspresi Mika (lihat EXPRESSION_PRESETS). Transisi halus ±0,2 dtk. */
let exprSerial = 0; // naik tiap ekspresi diganti (agar reaksi malu tidak menimpa naskah)
export function setMikaExpression(name = 'netral') {
  exprSerial++;
  const preset = EXPRESSION_PRESETS[name] || EXPRESSION_PRESETS.netral;
  currentExpression = EXPRESSION_PRESETS[name] ? name : 'netral';
  for (const k of MANAGED_EXPRESSIONS) exprTarget[k] = preset[k] || 0;
}
export function getMikaExpression() { return currentExpression; }

/** Gerak bibir sederhana selama teks Mika sedang "diucapkan". */
export function setMikaTalking(on) { talking = !!on; }

function updateExpressions(vrm, dt) {
  const em = vrm.expressionManager;
  if (!em) return;
  const k = 1 - Math.exp(-12 * dt);
  for (const name of MANAGED_EXPRESSIONS) {
    const cur = exprCurrent[name] || 0;
    const next = cur + ((exprTarget[name] || 0) - cur) * k;
    exprCurrent[name] = next;
    if (em.getExpression(name)) em.setValue(name, next);
  }
  // Mulut: buka-tutup bergantian antar vokal selama bicara
  talkPhase += dt * 14;
  const open = talking ? Math.max(0, Math.sin(talkPhase)) * (0.35 + 0.25 * Math.sin(talkPhase * 0.37)) : 0;
  const vowel = Math.floor(talkPhase / Math.PI) % MOUTH_SHAPES.length;
  MOUTH_SHAPES.forEach((m, i) => {
    if (!em.getExpression(m)) return;
    const target = i === vowel ? open : 0;
    const cur = em.getValue(m) || 0;
    em.setValue(m, cur + (target - cur) * (1 - Math.exp(-25 * dt)));
  });
}

// ======================================================
// ANIMATOR — pose berbasis kode (lihat animator.js)
// ======================================================
// Pergeseran postur per ekspresi (kepala & badan) — Mika terlihat "merasa"
const MOOD_POSE = {
  netral: { head: [0, 0, 0],        spine: [0, 0, 0] },
  senyum: { head: [0.02, 0, -0.03], spine: [0.01, 0, 0] },
  senang: { head: [0.05, 0, -0.05], spine: [0.03, 0, 0] },
  malu:   { head: [-0.12, 0, 0.09], spine: [-0.03, 0, 0] },
  sedih:  { head: [-0.2, 0, 0],     spine: [-0.06, 0, 0] },
  kaget:  { head: [0.08, 0, 0],     spine: [0.05, 0, 0] },
  kesal:  { head: [-0.03, 0, 0.07], spine: [0, 0, 0] },
};

/** @type {Animator|null} */
let A = null;
let _pendingClip = 'idleSit';
const mood = { head: [0, 0, 0], spine: [0, 0, 0] };
const _e = new THREE.Euler();
const _q2 = new THREE.Quaternion();

// Postur ekspresi diterapkan sebelum pose disimpan; menoleh ke pemain di atasnya
const MIKA_HOOKS = {
  pre(n, q) {
    if (n === 'head' || n === 'spine') { const m = mood[n]; q.multiply(_q2.setFromEuler(_e.set(m[0], m[1], m[2]))); }
  },
  post(n, q) {
    if (n === 'head') q.multiply(_q2.setFromEuler(_e.set(track.pitch, track.yaw, track.roll, 'YXZ')));
    else if (n === 'spine') q.multiply(_q2.setFromEuler(_e.set(0, track.spine, 0)));
    else if (n === 'chest') q.multiply(_q2.setFromEuler(_e.set(0, track.chest, 0)));
  },
};

function initAnimator(vrm) {
  A = new Animator(vrm, _pendingClip);
}

/** Ganti klip dasar dengan crossfade (fade = 0 → langsung). */
function setClip(name, fade = 0.3, ctx = null) {
  if (!A) { _pendingClip = name; return; }
  A.setClip(name, fade, ctx);
}
function playOverlay(name) { if (A) A.playOverlay(name); }
function clearOverlay(instant = false) { if (A) A.clearOverlay(instant); }

/** Info animasi (untuk tes/debug). */
export function getMikaAnimState() { return { clip: A ? A.clip : _pendingClip, overlay: A ? A.overlayName : null }; }

/** Mika melambai (sekali, ±3 dtk). */
export function mikaWave() { if (mikaVrm && mikaVrm.scene.visible) playOverlay('wave'); }
/** Mika menggenggam tangan pemain (Best End) — tahan sampai dimatikan. */
export function setMikaHoldHand(on) {
  if (!mikaVrm) return;
  if (on) playOverlay('holdHand'); else if (A && A.overlayName === 'holdHand') clearOverlay();
}

function animateMika(vrm, dt) {
  if (!A) return;
  if (A.clip === 'walk' && walk) { A.ctx.phase = walk.phase; A.ctx.speed = walk.speed; A.ctx.sad = walk.sad; }
  if (A.clip === 'standUp' && standUp) A.ctx.p = standUp.p;

  // Postur sesuai ekspresi (dihaluskan)
  const mt = MOOD_POSE[currentExpression] || MOOD_POSE.netral;
  const km = 1 - Math.exp(-5 * dt);
  for (const part of ['head', 'spine']) for (let i = 0; i < 3; i++) mood[part][i] += (mt[part][i] - mood[part][i]) * km;

  const y = A.update(dt, MIKA_HOOKS);
  const root = vrm.scene;
  root.position.y = (root.userData.baseY ?? 0) + y;
  root.rotation.z = 0;
  applyHandHold('mika', vrm, A.overlayName === 'holdHand' ? A.overlayWeight : 0);
}

// ======================================================
// BERDIRI DARI KURSI
// ======================================================
let standUp = null; // { p, dur, from, to, rotFrom, rotTo, onDone }

/**
 * Mika berdiri dari bangkunya lalu bergeser ke (to.x, to.z) menghadap faceTo.
 * Tanpa model: langsung memanggil onDone.
 */
export function mikaStandUp(to, { faceTo = null, duration = 1.9, onDone } = {}) {
  if (!mikaVrm || !mikaVrm.scene.visible) { if (onDone) onDone(); return; }
  const root = mikaVrm.scene;
  walk = null;
  const fromY = root.userData.baseY ?? 0;
  root.userData.baseY = 0;
  standUp = {
    p: 0, dur: duration, onDone,
    from: { x: root.position.x, z: root.position.z }, to: { x: to.x, z: to.z },
    rotFrom: root.rotation.y,
    rotTo: faceTo ? faceRotation(to.x, to.z, faceTo.x, faceTo.z) : root.rotation.y,
  };
  // Pose duduk → klip standUp (fromY = tinggi duduk, turun ke 0)
  setClip('standUp', 0.12, { p: 0, fromY });
  if (A) { A.fromY = fromY; A.lastY = fromY; }
}
export function isMikaStandingUp() { return !!standUp; }

function updateStandUp(dt) {
  const st = standUp;
  const root = mikaVrm.scene;
  st.p = Math.min(1, st.p + dt / st.dur);
  const move = smooth(0.18, 1, st.p);
  root.position.x = lerp(st.from.x, st.to.x, move);
  root.position.z = lerp(st.from.z, st.to.z, move);
  let dr = st.rotTo - st.rotFrom;
  dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  root.rotation.y = st.rotFrom + dr * smooth(0.5, 1, st.p);
  if (st.p >= 1) {
    standUp = null;
    mikaPose = 'standing';
    setClip('idleStand', 0.25);
    if (st.onDone) st.onDone();
  }
}

// ======================================================
// BERJALAN
// ======================================================
let walk = null; // { points, i, speed, phase, onArrive, faceAt, sad }

/**
 * Mika berjalan melewati titik-titik [{x, z, onReach?}], lalu memanggil onArrive.
 * @param {Array<{x:number,z:number,onReach?:Function}>} points
 * @param {{speed?:number, onArrive?:Function, faceAt?:{x:number,z:number}, sad?:boolean}} opts
 */
export function walkMikaTo(points, opts = {}) {
  if (!mikaVrm || !points.length) { // tanpa model: langsung "sampai"
    for (const p of points) if (p.onReach) p.onReach();
    if (opts.onArrive) opts.onArrive();
    return;
  }
  standUp = null;
  mikaPose = 'standing';
  mikaVrm.scene.userData.baseY = 0;
  walk = { points, i: 0, speed: opts.speed || MIKA_WALK_SPEED, phase: 0, onArrive: opts.onArrive, faceAt: opts.faceAt, sad: !!opts.sad };
  setClip('walk', 0.3, { phase: 0, speed: walk.speed, sad: walk.sad });
}
export function isMikaWalking() { return !!walk; }

/** Ubah kecepatan jalan yang sedang berlangsung (mis. Mika "menyusul" pemain). */
export function setMikaWalkSpeed(speed) { if (walk) walk.speed = speed; }

/** Posisi Mika di lantai, atau null bila model belum ada / disembunyikan. */
export function getMikaPosition() {
  if (!mikaVrm || !mikaVrm.scene.visible) return null;
  return mikaVrm.scene.position;
}

/** Berhenti di tempat (tanpa onArrive) — teman jalan yang sudah cukup dekat dengan pemain. */
export function stopMikaWalk() {
  if (!walk || !mikaVrm) return;
  walk = null;
  setClip('idleStand', 0.35);
}

/** Selesaikan perjalanan seketika (mis. pemain sudah tiba duluan). */
export function finishMikaWalk() {
  if (!walk || !mikaVrm) return;
  const w = walk;
  for (let i = w.i; i < w.points.length; i++) if (w.points[i].onReach) w.points[i].onReach();
  const last = w.points[w.points.length - 1];
  mikaVrm.scene.position.set(last.x, 0, last.z);
  endWalk(w, true);
}

// Badan berputar halus ke arah tujuan saat berdiri (dulu langsung "patah" ke faceAt)
let bodyTurn = null; // sudut tujuan (rad), null = diam
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function updateBodyTurn(root, viewerPos, dt) {
  if (mikaPose !== 'standing') { bodyTurn = null; return; }
  // Sedang bicara tetapi pemain di samping/belakangnya → menghadap pemain, bukan hanya menoleh
  if (talking && viewerPos) {
    const want = faceRotation(root.position.x, root.position.z, viewerPos.x, viewerPos.z);
    if (Math.abs(angleDiff(want, bodyTurn === null ? root.rotation.y : bodyTurn)) > 0.8) bodyTurn = want;
  }
  if (bodyTurn === null) return;
  const d = angleDiff(bodyTurn, root.rotation.y);
  if (Math.abs(d) < 0.01) { root.rotation.y = bodyTurn; bodyTurn = null; return; }
  root.rotation.y += d * (1 - Math.exp(-6 * dt));
}

function endWalk(w, instant = false) {
  walk = null;
  mikaVrm.scene.userData.baseY = 0;
  setClip('idleStand', instant ? 0 : 0.35);
  const p = mikaVrm.scene.position;
  bodyTurn = null;
  if (w.faceAt) {
    const yaw = faceRotation(p.x, p.z, w.faceAt.x, w.faceAt.z);
    if (instant) mikaVrm.scene.rotation.y = yaw; else bodyTurn = yaw;
  }
  if (w.onArrive) w.onArrive();
}

// Pemain berdiri tepat di jalur Mika → ia melambat lalu berhenti sebentar, tidak menembus
// pemain. Bila pemain tidak juga minggir, ia lewat (cerita tidak boleh macet).
const YIELD_WAIT = 1.8, YIELD_PASS = 3;
function yieldFactor(w, root, dx, dz, dist, viewerPos, dt) {
  if (w.passT > 0) { w.passT -= dt; return 1; }
  if (!viewerPos || dist < 0.01) return 1;
  const px = viewerPos.x - root.position.x, pz = viewerPos.z - root.position.z;
  const ahead = (px * dx + pz * dz) / dist, side = Math.abs(px * dz - pz * dx) / dist;
  if (ahead <= 0 || ahead > 1.3 || side > 0.5) { w.waitT = 0; return 1; }
  const k = THREE.MathUtils.clamp((ahead - 0.7) / 0.6, 0, 1);
  if (k > 0.1) { w.waitT = 0; return k; }
  w.waitT = (w.waitT || 0) + dt;
  if (w.waitT > YIELD_WAIT) { w.waitT = 0; w.passT = YIELD_PASS; return 1; }
  return 0;
}

function updateWalk(vrm, dt, viewerPos) {
  const w = walk;
  const root = vrm.scene;
  const target = w.points[w.i];
  const dx = target.x - root.position.x, dz = target.z - root.position.z;
  const dist = Math.hypot(dx, dz);
  const k = yieldFactor(w, root, dx, dz, dist, viewerPos, dt);
  if (k === 0) { // menunggu pemain lewat: berdiri, bukan membeku di tengah langkah
    if (!w.held) { w.held = true; setClip('idleStand', 0.3); }
    return;
  }
  if (w.held) { w.held = false; setClip('walk', 0.3, { phase: w.phase, speed: w.speed, sad: w.sad }); }
  const step = w.speed * k * dt;

  // Putar badan menghadap arah jalan (halus)
  if (dist > 0.01) {
    const want = faceRotation(root.position.x, root.position.z, target.x, target.z);
    let diff = want - root.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    root.rotation.y += diff * Math.min(1, dt * 7);
  }

  // Fase langkah mengikuti jarak tempuh → panjang langkah konsisten di semua kecepatan
  w.phase += Math.min(step, dist) * (2 * Math.PI / cycleLength(w.speed));

  if (dist <= step) {
    root.position.x = target.x; root.position.z = target.z;
    if (target.onReach) target.onReach();
    w.i++;
    if (w.i >= w.points.length) { endWalk(w); return; }
  } else {
    root.position.x += (dx / dist) * step;
    root.position.z += (dz / dist) * step;
  }
}

// ======================================================
// MIKA MENOLEH KE PEMAIN (kepala + badan)
// ======================================================
const HEAD_TRACK_SITTING  = 2.5;  // jarak Mika mulai menoleh saat duduk
const HEAD_TRACK_STANDING = 5.0;  // jarak Mika mulai menoleh saat berdiri
const track = { yaw: 0, pitch: 0, spine: 0, chest: 0, roll: 0 };
const _vLocal = new THREE.Vector3();

/** Posisi dunia kepala Mika (untuk kamera sinematik & balon ucapan), atau null. */
export function getMikaHeadPosition(out = new THREE.Vector3()) {
  if (!mikaVrm || !mikaVrm.scene.visible) return null;
  const h = mikaVrm.humanoid;
  const head = (h && h.getRawBoneNode ? h.getRawBoneNode('head') : null) || (h && h.getNormalizedBoneNode('head'));
  if (head) head.getWorldPosition(out);
  else out.copy(mikaVrm.scene.position).setY(mikaPose === 'sitting' ? 1.05 : 1.4);
  return out;
}

/** Hitung sudut menoleh (dihaluskan). Diterapkan di atas pose oleh animator. */
function updateTracking(viewerPos, dt) {
  const sitting = mikaPose === 'sitting';
  const range = sitting ? HEAD_TRACK_SITTING : HEAD_TRACK_STANDING;
  const p = mikaVrm.scene.position;
  const d = Math.hypot(viewerPos.x - p.x, viewerPos.z - p.z);
  let yawT = 0, tp = 0;
  if (!walk && !standUp && d < range) { // saat berjalan/berdiri, pandangan lurus ke depan
    mikaVrm.scene.worldToLocal(_vLocal.copy(viewerPos));
    // Model VRM 0.x menghadap -Z lokal
    const yaw = Math.atan2(-_vLocal.x, -_vLocal.z);
    if (Math.abs(yaw) <= (sitting ? 2.6 : 1.9)) { // di luar jangkauan → kembali ke depan
      yawT = yaw;
      const headH = sitting ? 1.05 : 1.4;
      tp = THREE.MathUtils.clamp(Math.atan2(_vLocal.y - headH, Math.hypot(_vLocal.x, _vLocal.z)), -0.3, 0.4);
    }
  }
  // Malu ditatap lama: buang muka ke samping & menunduk; afeksi rendah: memiringkan kepala
  let rollT = 0;
  if (idle.shyT > 0) {
    if (idle.shyMode === 'malu') { yawT = THREE.MathUtils.clamp(yawT + idle.shySide * 0.8, -1.3, 1.3); tp = -0.24; }
    else rollT = 0.16 * idle.shySide;
  }
  // Saat duduk, badan (spine + chest) ikut memutar — pemain datang dari belakang
  const twist = sitting ? THREE.MathUtils.clamp(yawT * 0.22, -0.35, 0.35) : 0;
  const k = 1 - Math.exp(-5 * dt);
  track.spine += (twist - track.spine) * k;
  track.chest += (twist - track.chest) * k;
  const rest = THREE.MathUtils.clamp(yawT - 2 * twist, -1.3, 1.3);
  track.yaw   += (rest - track.yaw) * k;
  track.pitch += (tp - track.pitch) * k;
  track.roll  += (rollT - track.roll) * k;
}

// ======================================================
// MIKA "HIDUP" SAAT MENUNGGU — gerak acak, HP, tatapan, pipi merona
// ======================================================
// Saat berdiri menunggu dan pemain cukup jauh, tiap 6–12 dtk Mika memainkan
// satu gerak kecil (lihat OVERLAYS di animator.js). Pemain mendekat → gerak
// dihentikan (HP disimpan). Ditatap dari dekat ±2 dtk → malu (afeksi ≥ 45)
// atau memiringkan kepala sambil tersenyum (afeksi rendah).
const IDLE_MOVES = [['phone', 3], ['hairTuck', 2], ['lookAround', 2], ['stretch', 1]];
const IDLE_SET = new Set(IDLE_MOVES.map(m => m[0]));
export const SHY_AFFECTION = 45;
const idle = {
  allowed: false, affection: 0, timer: 6, last: null, played: {},
  gazeT: 0, shyT: 0, shyMode: null, shySide: 1, shyCool: 0, shyCount: 0, prevExpr: null,
  blush: 0, phoneOn: false,
};
/** Dipanggil flow tiap frame: boleh bergerak sendiri? (pemain bebas, bukan dialog/cutscene) */
export function setMikaIdleContext(allowed, affection = 0) { idle.allowed = !!allowed; idle.affection = affection; }
/** Debug/tes: mainkan satu gerak menunggu sekarang. */
export function mikaIdleMove(name) { if (A && IDLE_SET.has(name)) { A.playOverlay(name); idle.last = name; } }
export function getMikaIdleState() {
  return {
    allowed: idle.allowed, timer: +idle.timer.toFixed(2), overlay: A ? A.overlayName : null, played: { ...idle.played },
    gaze: +idle.gazeT.toFixed(2), shy: idle.shyT > 0 ? idle.shyMode : null, shyCount: idle.shyCount,
    blush: +idle.blush.toFixed(2), phone: idle.phoneOn,
  };
}

const _vh = new THREE.Vector3(), _vd = new THREE.Vector3();
function updateIdle(vrm, dt, viewerPos, viewerDir) {
  if (!A) return;
  const standingIdle = mikaPose === 'standing' && !walk && !standUp;
  const p = vrm.scene.position;
  const d = viewerPos ? Math.hypot(viewerPos.x - p.x, viewerPos.z - p.z) : 99;
  const ov = A.overlayName;
  const idleOv = ov && IDLE_SET.has(ov);
  const free = standingIdle && idle.allowed && !talking;

  // Pemain mendekat / cerita mengambil alih → gerak menunggu dihentikan
  if (idleOv && (!free || d < 2.6) && !A.overlay.out) A.clearOverlay();
  if (!ov && free && d > 3.2) {
    idle.timer -= dt;
    if (idle.timer <= 0) {
      let pool = IDLE_MOVES.filter(([n]) => n !== idle.last && (n !== 'phone' || d > 4));
      let sum = pool.reduce((s, m) => s + m[1], 0), r = Math.random() * sum, pick = pool[0][0];
      for (const [n, w] of pool) { if ((r -= w) <= 0) { pick = n; break; } }
      A.playOverlay(pick);
      idle.last = pick;
      idle.played[pick] = (idle.played[pick] || 0) + 1;
      idle.timer = 6 + Math.random() * 6;
    }
  } else if (!idleOv) idle.timer = Math.max(idle.timer, 2.5);

  // Tatapan: pemain dekat, menatap kepala Mika
  idle.shyCool = Math.max(0, idle.shyCool - dt);
  if (idle.shyT > 0) {
    idle.shyT -= dt;
    if (idle.shyT <= 0 || !free) {
      idle.shyT = 0;
      if (exprSerial === idle.shySerial && idle.prevExpr) setMikaExpression(idle.prevExpr);
    }
  } else if (free && viewerDir && d > 0.6 && d < 2.4 && getMikaHeadPosition(_vh)) {
    _vd.copy(_vh).sub(viewerPos).normalize();
    const looking = _vd.dot(viewerDir) > 0.965 && Math.abs(track.yaw) < 1.0;
    idle.gazeT = looking ? idle.gazeT + dt : Math.max(0, idle.gazeT - dt * 2);
    if (idle.gazeT > 2.2 && idle.shyCool <= 0) {
      idle.gazeT = 0;
      idle.shyT = 2.8;
      idle.shyCool = 14;
      idle.shyCount++;
      idle.shySide = Math.random() < 0.5 ? -1 : 1;
      idle.shyMode = idle.affection >= SHY_AFFECTION ? 'malu' : 'senyum';
      idle.prevExpr = currentExpression;
      setMikaExpression(idle.shyMode);
      idle.shySerial = exprSerial;
    }
  } else idle.gazeT = Math.max(0, idle.gazeT - dt * 2);
}

// ── Pipi merona (dua bidang kecil menempel di tulang kepala) ──
let blushMat = null;
function blushTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 16, 1, 32, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.55, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.scale(2, 1); g.fillStyle = r; g.fillRect(0, 0, 32, 32); g.restore();
  // garis-garis halus khas anime
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
  for (const x of [22, 32, 42]) { g.beginPath(); g.moveTo(x + 3, 10); g.lineTo(x - 3, 22); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Diukur dengan raycast ke wajah mika.vrm (tulang mata VRoid ada di tengah kepala,
// ±1,5 cm dari garis tengah): pipi ±3,6 cm ke samping, 3,5 cm di bawah tulang
// mata, permukaannya ±7 cm di depan & miring ±0,5 rad ke samping.
export const BLUSH_OFFSET = { x: 0.036, down: 0.035, fwd: 0.0735, yaw: 0.5, w: 0.034, h: 0.018 };
function attachBlush(vrm) {
  const h = vrm.humanoid;
  const head = h && h.getRawBoneNode('head');
  if (!head) return;
  vrm.scene.updateMatrixWorld(true);
  blushMat = new THREE.MeshBasicMaterial({
    map: blushTexture(), color: 0xff6f8e, transparent: true, opacity: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const geo = new THREE.PlaneGeometry(BLUSH_OFFSET.w, BLUSH_OFFSET.h);
  const hc = head.getWorldPosition(new THREE.Vector3());
  const headInv = head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const Y = new THREE.Vector3(0, 1, 0);
  for (const side of ['left', 'right']) {
    const eye = h.getRawBoneNode(side + 'Eye');
    const w = new THREE.Vector3();
    if (eye) eye.getWorldPosition(w);
    else w.set(hc.x, hc.y + 0.06, hc.z - 0.02);
    // Model VRM 0.x menghadap -Z, sisi kanannya +X (tangan kanan di +X)
    const out = side === 'right' ? 1 : -1;
    w.x = hc.x + out * BLUSH_OFFSET.x; w.y -= BLUSH_OFFSET.down; w.z -= BLUSH_OFFSET.fwd;
    const m = new THREE.Mesh(geo, blushMat);
    head.worldToLocal(m.position.copy(w));
    // bidang (+Z) diputar 180° agar menghadap ke depan wajah, lalu miring mengikuti pipi
    m.quaternion.copy(headInv).multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI - out * BLUSH_OFFSET.yaw));
    m.renderOrder = 3;
    m.name = 'blush-' + side;
    head.add(m);
  }
}
function updateBlush(dt) {
  if (!blushMat) return;
  const target = currentExpression === 'malu' ? 0.62 : currentExpression === 'senang' ? 0.22 : 0;
  idle.blush += (target - idle.blush) * (1 - Math.exp(-3 * dt));
  blushMat.opacity = idle.blush;
  blushMat.visible = idle.blush > 0.01;
}

// ── HP di tangan kanan saat gerak "phone" ──
let phoneProp = null;
function makePhone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.138, 0.009),
    new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.3 }));
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#f3b6c8'); gr.addColorStop(1, '#9fb6e8');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 128);
  x.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 4; i++) x.fillRect(8 + (i % 2) * 14, 30 + i * 20, 40 - (i % 2) * 14, 12);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.124),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = 0.0052;
  g.add(body, screen);
  g.visible = false;
  scene.add(g);
  return g;
}
const _hp = new THREE.Vector3(), _hm = new THREE.Vector3(), _hh = new THREE.Vector3();
function updatePhone(vrm) {
  const o = A && A.overlay;
  const on = !!(o && o.name === 'phone' && o.t > 0.5 && !(o.out && o.outT > 0.15) && o.t < OVERLAY_PHONE_END) && vrm.scene.visible;
  idle.phoneOn = on;
  if (!on) { if (phoneProp) phoneProp.visible = false; return; }
  if (!phoneProp) phoneProp = makePhone();
  const h = vrm.humanoid;
  const hand = h.getRawBoneNode('rightHand');
  if (!hand) return;
  hand.getWorldPosition(_hp);
  const mid = h.getRawBoneNode('rightMiddleProximal');
  if (mid) { mid.getWorldPosition(_hm); _hp.lerp(_hm, 1.25); }
  phoneProp.position.copy(_hp);
  if (getMikaHeadPosition(_hh)) phoneProp.lookAt(_hh);
  phoneProp.visible = true;
}
const OVERLAY_PHONE_END = 6.95;

// ── Update Semua VRM ──────────────────────────────────────────
// Dipanggil sekali per frame dari main.js. viewerPos = posisi kamera pemain.
// ── Uji regresi visual: Mika dibekukan pada pose baku ─────────────
// Napas, goyang berdiri, kedip, menoleh & rambut membuat tiap tangkapan sedikit
// berbeda (fasenya bergantung kecepatan mesin). setMikaFrozen(true) menaruh Mika
// pada pose yang selalu sama (klip duduk/berdiri t = 0, tanpa menoleh, ekspresi netral,
// mata terbuka, rambut diendapkan) lalu berhenti memperbarui Mika sampai dilepas.
let _frozen = false;
export function setMikaFrozen(on) {
  _frozen = !!on;
  if (!_frozen || !mikaVrm || !A) return;
  setMikaExpression('netral');
  talking = false;
  for (const k of Object.keys(track)) track[k] = 0;
  for (const part of ['head', 'spine']) for (let i = 0; i < 3; i++) mood[part][i] = MOOD_POSE.netral[part][i];
  if (A.overlay) A.overlay = null;
  A.setClip(mikaPose === 'sitting' ? 'idleSit' : 'idleStand', 0);
  const em = mikaVrm.expressionManager;
  if (em) for (const n of [...MANAGED_EXPRESSIONS, ...MOUTH_SHAPES, 'blink']) { exprCurrent[n] = 0; if (em.getExpression(n)) em.setValue(n, 0); }
  if (phoneProp) phoneProp.visible = false;
  A.update(0, MIKA_HOOKS);
  // rambut & rok (spring bone) mengendap pada pose ini
  for (let i = 0; i < 120; i++) mikaVrm.update(1 / 60);
}
export function isMikaFrozen() { return _frozen; }

export function updateNPCs(delta, time, viewerPos, viewerDir = null) {
  for (const vrm of vrmCharacters) {
    if (!vrm.scene.visible) { if (vrm === mikaVrm && phoneProp) phoneProp.visible = false; continue; } // tidak perlu update karakter tersembunyi
    if (_frozen && vrm === mikaVrm) continue;
    if (vrm === mikaVrm) {
      if (walk) updateWalk(vrm, delta, viewerPos);
      else if (standUp) updateStandUp(delta);
      else updateBodyTurn(vrm.scene, viewerPos, delta);
      updateIdle(vrm, delta, viewerPos, viewerDir);
      if (viewerPos) updateTracking(viewerPos, delta);
      animateMika(vrm, delta);
      updateBlush(delta);
    }
    updateBlink(vrm, delta);
    updateExpressions(vrm, delta);
    vrm.update(delta);
    if (vrm === mikaVrm) updatePhone(vrm);
  }
}

// ======================================================
// KOMPATIBILITAS (pose instan)
// ======================================================
export function applySittingPose() { setClip('idleSit', 0); }
export function applyStandingPose() { setClip('idleStand', 0); }
