// src/hands.js — Tangan Cuking di kamera orang pertama (viewmodel)
// ─────────────────────────────────────────────────────────────────────────────
// Lengan jaket hitam + sarung tangan tanpa jari, serasi dengan model 3D Cuking.
// Saat model tubuh Cuking sudah dimuat, tangan ini HANYA muncul ketika ada aksi
// (tubuh aslinya terlihat saat menunduk):
//   reach  — menjulur meraih gagang pintu / mengambil barang, lalu kembali
//   paper  — dua tangan memegang kertas (catatan Mika / surat bersegel)
//   hold   — tangan kiri menggenggam tangan Mika (Best End)
// Tanpa model tubuh (gagal dimuat), kedua tangan tampil terus di sudut bawah
// layar dan berayun saat berjalan — seperti versi sebelumnya.
import * as THREE from 'three';
import { scene, camera } from './scene.js';
import { L } from './i18n.js';

scene.add(camera); // anak-anak kamera (tangan) hanya digambar bila kamera ada di scene

// ── Material ──────────────────────────────────────────────────────
const skinMat   = new THREE.MeshStandardMaterial({ color: 0xf3d2bf, roughness: 0.62 });
const gloveMat  = new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.78 });
const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.85 });
const cuffMat   = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.7 });
const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.6 });

const SLEEVE_DEFAULT = 0x141418;
/** Warna lengan jaket viewmodel mengikuti warna jaket Cuking (rgb 0–255, null = asli). */
export function setSleeveColor(rgb) {
  if (!rgb) { sleeveMat.color.setHex(SLEEVE_DEFAULT); return; }
  // Sedikit lebih gelap dari warna dasar — lengan dekat kamera tampak teduh
  sleeveMat.color.setRGB(rgb[0] / 255 * 0.72, rgb[1] / 255 * 0.72, rgb[2] / 255 * 0.72, THREE.SRGBColorSpace);
}
export function getSleeveColor() { return sleeveMat.color.getHexString(); }

const _capsule = new Map();
function capsule(r, len) {
  const k = `${r}_${len}`;
  if (!_capsule.has(k)) {
    const g = new THREE.CapsuleGeometry(r, len, 3, 8);
    g.rotateX(Math.PI / 2);          // sumbu panjang → Z
    g.translate(0, 0, -len / 2 - r); // pangkal di origin, ujung ke -Z
    _capsule.set(k, g);
  }
  return _capsule.get(k);
}

/**
 * Satu lengan. Origin grup = pergelangan; jari menunjuk -Z, telapak menghadap -Y.
 * side: +1 kanan, -1 kiri.
 */
function buildArm(side) {
  const arm = new THREE.Group();

  // Lengan jaket (dari pergelangan ke belakang, keluar dari bawah layar)
  const sleeveGeo = new THREE.CylinderGeometry(0.043, 0.054, 0.42, 14, 1, true);
  sleeveGeo.rotateX(Math.PI / 2);
  sleeveGeo.translate(0, 0, 0.23);
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  arm.add(sleeve);
  // Garis putih di lengan jaket (seperti jaket model Cuking)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.36), stripeMat);
  stripe.position.set(side * 0.03, 0.036, 0.24);
  stripe.rotation.z = side * 0.75;
  arm.add(stripe);
  // Manset (ujung lengan) — tutup dalam lengan
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 14), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = 0.03;
  arm.add(cuff);

  // Punggung tangan / telapak (sarung tangan tanpa jari)
  const palmGeo = new THREE.BoxGeometry(0.074, 0.026, 0.084);
  palmGeo.translate(0, 0, -0.044);
  const palm = new THREE.Mesh(palmGeo, gloveMat);
  arm.add(palm);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.035, 0.03, 12), gloveMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.z = 0.004;
  arm.add(wrist);

  // Jari: dua ruas, pangkal ikut sarung tangan (hitam), ujung kulit
  const fingers = [];
  const xs = [-0.027, -0.009, 0.009, 0.027];
  const lens = [0.026, 0.03, 0.029, 0.023];
  xs.forEach((fx, i) => {
    const root = new THREE.Group();
    root.position.set(fx * side, 0, -0.084);
    const prox = new THREE.Mesh(capsule(0.0088, lens[i]), i === 0 || i === 3 ? skinMat : skinMat);
    root.add(prox);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.012, 8), gloveMat);
    band.rotation.x = Math.PI / 2;
    band.position.z = -0.005;
    root.add(band);
    const mid = new THREE.Group();
    mid.position.z = -(lens[i] + 0.0176);
    mid.add(new THREE.Mesh(capsule(0.0082, lens[i] * 0.78), skinMat));
    root.add(mid);
    arm.add(root);
    fingers.push({ root, mid });
  });
  // Ibu jari di sisi dalam
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.036, -0.006, -0.026);
  thumb.rotation.set(-0.15, side * 0.75, 0);
  thumb.add(new THREE.Mesh(capsule(0.0098, 0.026), skinMat));
  const thumbTip = new THREE.Group();
  thumbTip.position.z = -0.045;
  thumbTip.add(new THREE.Mesh(capsule(0.009, 0.02), skinMat));
  thumb.add(thumbTip);
  arm.add(thumb);

  arm.traverse(o => { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 2; });
  return { arm, fingers, thumb, thumbTip, side };
}

// ── Kertas di tangan (catatan / surat) ────────────────────────────
function paperTexture(kind) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 360;
  const c = cv.getContext('2d');
  // Kertas krem lembut (bukan putih) — tidak menyilaukan & tidak ikut berpendar (bloom)
  c.fillStyle = kind === 'letter' ? '#e6d3b2' : '#eee2c9';
  c.fillRect(0, 0, 512, 360);
  // Serat kertas tipis agar tidak tampak seperti layar polos
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 0.05;
    c.fillStyle = Math.random() < 0.5 ? `rgba(120,96,60,${a})` : `rgba(255,250,235,${a})`;
    c.fillRect(Math.random() * 512, Math.random() * 360, 1 + Math.random() * 3, 1);
  }
  const edge = c.createRadialGradient(256, 180, 120, 256, 180, 330);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(110,80,40,.18)');
  c.fillStyle = edge; c.fillRect(0, 0, 512, 360);
  c.strokeStyle = 'rgba(90,110,160,.4)'; c.lineWidth = 2;
  for (let y = 92; y < 340; y += 34) { c.beginPath(); c.moveTo(28, y); c.lineTo(484, y); c.stroke(); }
  c.strokeStyle = 'rgba(200,70,100,.4)';
  c.beginPath(); c.moveTo(64, 20); c.lineTo(64, 350); c.stroke();
  c.fillStyle = '#231d33';
  c.font = 'italic 34px "Segoe Script", "Comic Sans MS", cursive';
  if (kind === 'letter') {
    c.fillText(L('Cuking...', 'Cuking...'), 84, 80);
    c.font = 'italic 27px "Segoe Script", "Comic Sans MS", cursive';
    c.fillText(L('kita pernah bertemu', "we've met before"), 84, 152);
    c.fillText(L('sebelumnya.', 'before this.'), 84, 186);
    c.fillStyle = '#c2185b';
    c.beginPath(); c.arc(436, 300, 26, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd3e6'; c.font = 'bold 26px serif'; c.textAlign = 'center'; c.fillText('M', 436, 309);
  } else {
    c.fillText(L('Untuk Cuking —', 'To Cuking —'), 84, 80);
    c.font = 'italic 26px "Segoe Script", "Comic Sans MS", cursive';
    c.fillText(L('temui aku di bangku', 'meet me at my seat,'), 84, 152);
    c.fillText(L('dua baris di depanmu.', 'two rows ahead of you.'), 84, 186);
    c.fillStyle = '#b8336f'; c.font = 'italic bold 34px "Segoe Script", cursive';
    c.fillText('— M ♡', 330, 300);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const paperMats = {};
function paperMat(kind) {
  if (!paperMats[kind]) {
    const map = paperTexture(kind);
    // Tanpa emissive: kertas hanya memantulkan cahaya ruangan. Warna pengali sedikit
    // diredam agar bagian paling terang tetap di bawah ambang bloom (0.82).
    paperMats[kind] = new THREE.MeshStandardMaterial({
      map, color: 0xe4d9c6, roughness: 0.95, metalness: 0, side: THREE.DoubleSide,
    });
  }
  return paperMats[kind];
}
const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.19), paperMat('note'));
paper.frustumCulled = false;
paper.renderOrder = 1;
paper.visible = false;

// ── Rakit ─────────────────────────────────────────────────────────
const R = buildArm(1);
const Lh = buildArm(-1);
const rig = new THREE.Group();
rig.name = 'viewmodel';
rig.add(R.arm, Lh.arm, paper);
camera.add(rig);

// Pose = posisi pergelangan & rotasi lengan di ruang kamera + tekukan jari
//   p: [x, y, z]   r: [x, y, z]   curl: 0 terbuka … 1 menggenggam
const POSES = {
  hiddenR: { p: [0.34, -0.66, -0.3],  r: [0.5, 0.3, 0.2],    curl: 0.5 },
  hiddenL: { p: [-0.34, -0.66, -0.3], r: [0.5, -0.3, -0.2],  curl: 0.5 },
  idleR:   { p: [0.25, -0.34, -0.43], r: [0.36, 0.28, 0.42], curl: 0.55 },
  idleL:   { p: [-0.25, -0.34, -0.43], r: [0.36, -0.28, -0.42], curl: 0.55 },
  reachR:  { p: [0.1, -0.15, -0.56],  r: [0.12, 0.16, 0.08], curl: 0.08 },
  grabR:   { p: [0.08, -0.16, -0.58], r: [0.08, 0.12, 0.1],  curl: 0.92 },
  // Kertas diangkat setinggi mata (di atas kotak dialog) — tangan memegang sudut bawahnya
  paperR:  { p: [0.168, -0.06, -0.47], r: [1.4, 0.05, 0.42], curl: 0.6 },
  paperL:  { p: [-0.168, -0.06, -0.47], r: [1.4, -0.05, -0.42], curl: 0.6 },
  holdL:   { p: [-0.25, -0.3, -0.44], r: [0.55, -0.35, -0.9], curl: 0.75 },
};

const cur = {
  R: { p: new THREE.Vector3(...POSES.hiddenR.p), r: new THREE.Vector3(...POSES.hiddenR.r), curl: 0.5 },
  L: { p: new THREE.Vector3(...POSES.hiddenL.p), r: new THREE.Vector3(...POSES.hiddenL.r), curl: 0.5 },
};

let _bodyMode = false;    // model tubuh Cuking sudah ada → tangan idle disembunyikan
let _visible = true;      // false saat kamera orang ketiga / sorotan sinematik
let _reachT = -1;         // waktu berjalan aksi reach (−1 = tidak aktif)
let _paper = null;        // 'note' | 'letter' | null
let _hold = false;
let _paperShow = 0;
const listeners = [];

/** Model tubuh Cuking siap → tangan hanya muncul saat beraksi. */
export function setHandsBodyMode(on) { _bodyMode = !!on; }
/** Sembunyikan seluruh viewmodel (kamera orang ketiga / sorotan sinematik). */
export function setHandsVisible(on) { _visible = !!on; }
/** Didengar cuking.js: tubuh ikut bergerak (orang ketiga) / lengan tubuh disembunyikan (orang pertama). */
export function onHandAction(fn) { listeners.push(fn); }

/**
 * Jalankan aksi tangan.
 * @param {'reach'|'paper'|'paperOff'|'hold'|'holdOff'} kind
 * @param {{paper?: 'note'|'letter'}} [opts]
 */
export function handAction(kind, opts = {}) {
  if (kind === 'reach') _reachT = 0;
  else if (kind === 'paper') {
    _paper = opts.paper || 'note';
    paper.material = paperMat(_paper);
  } else if (kind === 'paperOff') _paper = null;
  else if (kind === 'hold') _hold = true;
  else if (kind === 'holdOff') _hold = false;
  for (const fn of listeners) fn(kind, opts);
}

/** Kompatibilitas lama: tangan kiri menjulur menggenggam tangan Mika. */
export function setViewmodelReach(on) { handAction(on ? 'hold' : 'holdOff'); }

/** Lengan kanan / kiri viewmodel sedang dipakai (tubuh menyembunyikan lengannya). */
export function handsBusy() {
  return { right: _reachT >= 0 || !!_paper, left: !!_paper || _hold };
}

/** Status untuk tes / debug. */
export function viewmodelState() {
  return {
    action: _reachT >= 0 ? 'reach' : _paper ? 'paper' : _hold ? 'hold' : null,
    paper: _paper, visible: _visible, bodyMode: _bodyMode,
    rightY: +cur.R.p.y.toFixed(3), leftY: +cur.L.p.y.toFixed(3),
  };
}

function applyPose(h, c) {
  h.arm.position.copy(c.p);
  h.arm.rotation.set(c.r.x, c.r.y, c.r.z);
  const k = c.curl;
  h.fingers.forEach((f, i) => {
    const s = 1 - i * 0.06;
    f.root.rotation.x = -k * 1.25 * s;
    f.mid.rotation.x  = -k * 1.45 * s;
  });
  h.thumb.rotation.x = -0.15 - k * 0.45;
  h.thumbTip.rotation.x = -k * 0.6;
}

function lerpTo(c, pose, k) {
  c.p.x += (pose.p[0] - c.p.x) * k; c.p.y += (pose.p[1] - c.p.y) * k; c.p.z += (pose.p[2] - c.p.z) * k;
  c.r.x += (pose.r[0] - c.r.x) * k; c.r.y += (pose.r[1] - c.r.y) * k; c.r.z += (pose.r[2] - c.r.z) * k;
  c.curl += (pose.curl - c.curl) * k;
}

const REACH_OUT = 0.42, REACH_GRAB = 0.62, REACH_END = 1.05;

/** Dipanggil tiap frame dari main.js. */
export function updateViewmodel(speed = 0, delta = 0.016) {
  const t = performance.now() * 0.001;
  const k = 1 - Math.exp(-11 * delta);
  const kSlow = 1 - Math.exp(-7 * delta);

  // ── Tangan kanan ──
  let targetR;
  if (_reachT >= 0) {
    _reachT += delta;
    targetR = _reachT < REACH_OUT ? POSES.reachR : _reachT < REACH_GRAB ? POSES.grabR : (_paper ? POSES.paperR : POSES.hiddenR);
    if (_reachT >= REACH_END) _reachT = -1;
  } else if (_paper) targetR = POSES.paperR;
  else targetR = _bodyMode ? POSES.hiddenR : POSES.idleR;
  lerpTo(cur.R, targetR, _reachT >= 0 ? k : kSlow);

  // ── Tangan kiri ──
  const targetL = _paper ? POSES.paperL : _hold ? POSES.holdL : (_bodyMode ? POSES.hiddenL : POSES.idleL);
  lerpTo(cur.L, targetL, _hold ? 1 - Math.exp(-4 * delta) : kSlow);

  // Ayunan saat berjalan (hanya tangan idle tanpa tubuh): jalan pelan = kecil, lari = besar
  if (!_bodyMode && !_paper && _reachT < 0) {
    const amp = Math.min(speed * 0.028, 0.11);
    const sway = Math.sin(t * (4 + speed * 2.2)) * amp;
    cur.R.r.x = THREE.MathUtils.lerp(cur.R.r.x, POSES.idleR.r[0] - sway, 0.3);
    if (!_hold) cur.L.r.x = THREE.MathUtils.lerp(cur.L.r.x, POSES.idleL.r[0] + sway, 0.3);
  }
  // Napas halus saat memegang kertas
  const breathe = _paper ? Math.sin(t * 1.5) * 0.006 : 0;

  applyPose(R, cur.R);
  applyPose(Lh, cur.L);
  R.arm.position.y += breathe; Lh.arm.position.y += breathe;

  // Kertas di antara kedua tangan
  _paperShow += ((_paper ? 1 : 0) - _paperShow) * kSlow;
  paper.visible = _paperShow > 0.02;
  if (paper.visible) {
    paper.position.set(0, -0.025 + (1 - _paperShow) * -0.32 + breathe, -0.5);
    paper.rotation.set(-0.3, 0, 0);
  }

  // Sembunyikan lengan yang sepenuhnya di luar layar (hemat draw call)
  const hiddenR = cur.R.p.y < -0.6, hiddenL = cur.L.p.y < -0.6;
  R.arm.visible = _visible && !hiddenR;
  Lh.arm.visible = _visible && !hiddenL;
  paper.visible = paper.visible && _visible;
}
