// src/hands.js — Tangan Cuking di kamera orang pertama (viewmodel)
// ─────────────────────────────────────────────────────────────────────────────
// Lengannya dipotong dari model 3D Cuking sendiri (hand-rig.js → extractArm), jadi
// jaket, sarung tangan & warnanya persis sama dengan tubuh yang terlihat di kamera
// orang ketiga. Saat model itu sudah dimuat, tangan ini HANYA muncul ketika ada aksi
// (tubuh aslinya terlihat saat menunduk):
//   reach  — menjulur meraih gagang pintu / mengambil barang, lalu kembali
//   paper  — dua tangan menjepit kertas (catatan Mika / surat bersegel)
//   item   — tangan kanan memperlihatkan benda kenangan yang baru diambil
//   pet    — tangan kanan mengelus Oyen
//   hold   — tangan kiri menyambut tangan Mika (Best End, HANYA tanpa model tubuh;
//            dengan model, lengan tubuh aslinya yang bergandengan — handhold.js)
// Tanpa model tubuh (gagal dimuat), kedua tangan (lengan sederhana) tampil terus di
// sudut bawah layar dan berayun saat berjalan — seperti versi sebelumnya.
import * as THREE from 'three';
import { scene, camera } from './scene.js';
import { L } from './i18n.js';
import { dialogTop } from './dialog.js';
import { SHAPES, handQuat, reachLooseArm, simpleArm, extractArm } from './hand-rig.js';
import { GRIP, handHoldTarget } from './handhold.js';

scene.add(camera); // anak-anak kamera (tangan) hanya digambar bila kamera ada di scene

// ── Material ──────────────────────────────────────────────────────
const skinMat   = new THREE.MeshStandardMaterial({ color: 0xf3d2bf, roughness: 0.62 });
const gloveMat  = new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.78 });
const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.85 });
const cuffMat   = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.7 });

const SLEEVE_DEFAULT = 0x141418;
/** Warna lengan jaket viewmodel mengikuti warna jaket Cuking (rgb 0–255, null = asli). */
export function setSleeveColor(rgb) {
  if (!rgb) { sleeveMat.color.setHex(SLEEVE_DEFAULT); return; }
  // Sedikit lebih gelap dari warna dasar — lengan dekat kamera tampak teduh
  sleeveMat.color.setRGB(rgb[0] / 255 * 0.72, rgb[1] / 255 * 0.72, rgb[2] / 255 * 0.72, THREE.SRGBColorSpace);
}
export function getSleeveColor() { return sleeveMat.color.getHexString(); }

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
const MATS = { skin: skinMat, glove: gloveMat, sleeve: sleeveMat, cuff: cuffMat };
const arms = { right: simpleArm('right', MATS), left: simpleArm('left', MATS) };
const rig = new THREE.Group();
rig.name = 'viewmodel';
rig.add(arms.right.group, arms.left.group, paper);
camera.add(rig);

/** Induk kedua lengan & kertas (cuking.js mewarnai jaketnya juga di sini). */
export function getHandsRig() { return rig; }

/**
 * Model tubuh Cuking siap → kedua lengan sederhana diganti lengan asli modelnya.
 * @param {import('@pixiv/three-vrm').VRM} vrm masih pose T
 * @param {number} scale skala model di dunia
 */
export function setHandsModel(vrm, scale) {
  for (const side of ['right', 'left']) {
    let arm = null;
    try { arm = extractArm(vrm, side, scale); } catch (e) { console.warn('Lengan model tidak terpakai:', e); }
    if (!arm) continue;
    const old = arms[side];
    rig.remove(old.group);
    if (!old.real) old.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    arm.group.visible = old.group.visible;
    rig.add(arm.group);
    arms[side] = arm;
  }
}

// Pose tangan KANAN di ruang kamera (x+ kanan, y+ atas, -z depan); kiri = cerminnya.
//   p: pergelangan   f: arah jari   n: arah yang dihadapi telapak   s: bentuk jari
export const POSES = {
  hidden: { p: [0.3, -0.72, -0.24],   f: [-0.2, 0.3, -1],     n: [-0.5, -0.8, 0],    s: 'santai' },
  idle:   { p: [0.25, -0.3, -0.42],   f: [-0.22, 0.28, -1],   n: [-0.75, -0.6, 0],   s: 'santai' },
  reach:  { p: [0.11, -0.13, -0.5],   f: [-0.12, 0.12, -1],   n: [-0.45, -0.85, 0],  s: 'terbuka' },
  grab:   { p: [0.09, -0.13, -0.53],  f: [-0.12, 0.02, -1],   n: [-0.4, -0.9, 0],    s: 'genggam' },
  paper:  { p: [0.179, -0.075, -0.5], f: [-0.56, 0.3, -0.3],  n: [-0.4, 0.3, 0.95],  s: 'jepit' },
  stow:   { p: [0.179, -0.78, -0.47], f: [-0.56, 0.3, -0.3],  n: [-0.4, 0.3, 0.95],  s: 'jepit' }, // diturunkan, tetap menjepit
  // Singgahan di samping-belakang kertas: jari masuk dari baliknya, tidak menembus muka kertas
  near:   { p: [0.29, -0.2, -0.56],   f: [-0.4, 0.6, -0.5],   n: [-0.4, 0.3, 0.95],  s: 'terbuka' },
};
// Bahu & arah tekukan siku di ruang kamera (kanan; kiri dicerminkan)
const SHOULDER = new THREE.Vector3(0.16, -0.3, 0.02);
const POLE = new THREE.Vector3(0.55, -1, 0.25);

const _fv = new THREE.Vector3(), _nv = new THREE.Vector3();
function poseTarget(side, name) {
  const c = POSES[name], m = side === 'left' ? -1 : 1;
  _fv.set(c.f[0] * m, c.f[1], c.f[2]); _nv.set(c.n[0] * m, c.n[1], c.n[2]);
  return { p: new THREE.Vector3(c.p[0] * m, c.p[1], c.p[2]), q: handQuat(side, _fv, _nv), s: SHAPES[c.s] };
}
const TARGETS = {};
/** Hitung ulang tujuan pose (sekali saat dimuat; dipanggil lagi hanya bila POSES diubah). */
export function rebuildPoses() {
  for (const side of ['right', 'left']) {
    TARGETS[side] = {};
    for (const name in POSES) TARGETS[side][name] = poseTarget(side, name);
  }
}
rebuildPoses();

const cur = {};
for (const side of ['right', 'left']) {
  const t = TARGETS[side].hidden, m = side === 'left' ? -1 : 1;
  cur[side] = {
    p: t.p.clone(), q: t.q.clone(), s: Float32Array.from(t.s),
    shoulder: SHOULDER.clone().setX(SHOULDER.x * m), shoulder0: SHOULDER.clone().setX(SHOULDER.x * m), pole: POLE.clone().setX(POLE.x * m),
  };
}

let _bodyMode = false;    // model tubuh Cuking sudah ada → tangan idle disembunyikan
let _visible = true;      // false saat kamera orang ketiga / sorotan sinematik
let _reachT = -1;         // waktu berjalan aksi reach (−1 = tidak aktif)
let _paper = null;        // 'note' | 'letter' | null
let _hold = false;
let _reachAt = null;      // benda yang diraih (dunia), null = pose raih biasa (gagang pintu)
let _paperT = 0;          // lama kertas dipegang (dtk)
let _paperOut = false;    // kertas sedang diturunkan bersama tangan
let _raise = 0;           // tangan & kertas dinaikkan bila kotak dialog tinggi (layar ponsel)
let _item = null;         // kenangan yang diperlihatkan (lihat itemHold)
let _itemOut = false;     // kenangan sedang disimpan (tangan turun sambil memegangnya)
let _pet = null;          // { at, along }: titik & arah elusan di punggung kucing (dunia)
let _petT = 0;
const listeners = [];

/** Model tubuh Cuking siap → tangan hanya muncul saat beraksi. */
export function setHandsBodyMode(on) { _bodyMode = !!on; }
/** Sembunyikan seluruh viewmodel (kamera orang ketiga / sorotan sinematik). */
export function setHandsVisible(on) { _visible = !!on; }
/** Didengar cuking.js: tubuh ikut bergerak (orang ketiga) / lengan tubuh disembunyikan (orang pertama). */
export function onHandAction(fn) { listeners.push(fn); }

/**
 * Jalankan aksi tangan.
 * @param {'reach'|'paper'|'paperOff'|'item'|'itemOff'|'pet'|'petOff'|'hold'|'holdOff'} kind
 * @param {{paper?: 'note'|'letter', at?: THREE.Vector3, along?: THREE.Vector3, item?: THREE.Object3D}} [opts]
 *   at = benda yang diraih / dielus (dunia), along = arah elusan, item = benda kenangan (world.js)
 */
export function handAction(kind, opts = {}) {
  if (kind === 'reach') { if (_itemOut) dropItem(); _reachT = 0; _reachAt = opts.at || null; _paperOut = false; }
  else if (kind === 'paper') {
    if (!_paper) _paperT = 0;
    _paper = opts.paper || 'note';
    paper.material = paperMat(_paper);
  } else if (kind === 'paperOff') { _paperOut = _paperOut || !!_paper; _paper = null; }
  else if (kind === 'item') { dropItem(); _item = itemHold(opts.item); _itemOut = false; _paperOut = false; }
  else if (kind === 'itemOff') { _itemOut = !!_item; }
  else if (kind === 'pet') { _pet = { at: opts.at, along: opts.along }; _petT = 0; }
  else if (kind === 'petOff') _pet = null;
  else if (kind === 'hold') _hold = true;
  else if (kind === 'holdOff') _hold = false;
  for (const fn of listeners) fn(kind, opts);
}

/** Tangan kiri menjulur ke Mika — hanya terlihat bila tubuh Cuking tidak ada. */
export function setViewmodelReach(on) { handAction(on ? 'hold' : 'holdOff'); }

/** Lengan kanan / kiri viewmodel sedang dipakai (tubuh menyembunyikan lengannya). */
export function handsBusy() {
  return { right: _reachT >= 0 || !!_paper || _paperOut || !!_item || !!_pet, left: !!_paper || _paperOut || (_hold && !_bodyMode) };
}

// ── Benda kenangan di tangan kanan ────────────────────────────────
// Pegangannya sama dengan kertas (pose 'jepit'): ibu jari di muka, jari di balik. Yang
// berbeda hanya letak bendanya terhadap ibu jari dan tangan yang lebih dekat ke mata.
const THUMB = new THREE.Vector3(0.108, 0.008, 0);        // ujung ibu jari pada bidang kertas
const ITEM_VIEW = new THREE.Vector3(-0.015, 0.005, -0.33); // pusat benda di ruang kamera
const items = new Map(); // benda di dunia → { mesh, at, pose, stow, low }
function itemHold(source) {
  if (!items.has(source)) {
    const h = source.userData.hold;
    // Cincin dijepit di sisi kanannya (benda menggantung); lembaran dijepit di tepi kanan bawah
    const at = h.ring ? new THREE.Vector3(THUMB.x - 0.013, THUMB.y, 0.012)
      : new THREE.Vector3(THUMB.x + 0.024 - h.halfW, THUMB.y + h.halfH * 0.35, h.lift);
    const mesh = source.clone();
    mesh.rotation.set(0, 0, 0);
    mesh.traverse(o => { o.frustumCulled = false; o.renderOrder = 1; });
    mesh.visible = false;
    rig.add(mesh);
    // Geser tangan supaya pusat benda jatuh di ITEM_VIEW
    const centre = at.clone().setY(at.y - (h.ring ? h.halfH : 0)).applyQuaternion(PAPER_QUAT).add(PAPER_POS);
    const g = TARGETS.right.paper, p = g.p.clone().add(ITEM_VIEW).sub(centre);
    items.set(source, {
      mesh, at, halfH: h.halfH, name: source.name,
      pose: { p, q: g.q, s: g.s }, stow: { p: p.clone().setY(p.y - 0.72), q: g.q, s: g.s },
    });
  }
  return items.get(source);
}
function dropItem() {
  if (_item) _item.mesh.visible = false;
  _item = null;
  _itemOut = false;
}

const _tipV = new THREE.Vector3();
/** Ujung ruas terakhir sebuah jari di dunia → _tipV (±1,8 cm melewati sendinya). */
function tipWorld(node) {
  _tipV.copy(node.position).normalize().multiplyScalar(0.018);
  return node.localToWorld(_tipV);
}
/** Ujung jari relatif terhadap kertas (x, y pada kertas; z+ = sisi pembaca). */
function tipOnPaper(node) {
  tipWorld(node);
  return paper.worldToLocal(_tipV).toArray().map(v => +v.toFixed(3));
}

/** Status untuk tes / debug. */
export function viewmodelState() {
  const st = {
    action: _reachT >= 0 ? 'reach' : _paper ? 'paper' : _item && !_itemOut ? 'item' : _pet ? 'pet' : _hold ? 'hold' : null,
    paper: _paper, item: _item ? _item.name : null, visible: _visible, bodyMode: _bodyMode,
    model: arms.right.real && arms.left.real,
    rightY: +cur.right.p.y.toFixed(3), leftY: +cur.left.p.y.toFixed(3),
    shown: { right: arms.right.group.visible, left: arms.left.group.visible, paper: paper.visible },
  };
  if (_paper) {
    camera.updateMatrixWorld(true);
    st.grip = {};
    for (const side of ['right', 'left']) {
      const a = arms[side];
      st.grip[side] = { thumb: tipOnPaper(a.thumb[2]), fingers: a.fingers.map(f => tipOnPaper(f[2])) };
    }
    // Tepi bawah kertas & tepi atas kotak dialog (bagian tinggi layar, 0 atas … 1 bawah)
    _tipV.set(0, -paper.geometry.parameters.height / 2, 0);
    st.paperBottom = +((1 - paper.localToWorld(_tipV).project(camera).y) / 2).toFixed(3);
    st.dialogTop = +dialogTop().toFixed(3);
  } else if (_item) {
    camera.updateMatrixWorld(true);
    const e = arms.right, toItem = n => { tipWorld(n); return _item.mesh.worldToLocal(_tipV).toArray().map(v => +v.toFixed(3)); };
    st.itemGrip = { thumb: toItem(e.thumb[2]), fingers: e.fingers.map(f => toItem(f[2])) };
    _tipV.set(0, _item.mesh.userData.hold.ring ? -0.09 : -_item.halfH, 0);
    st.itemBottom = +((1 - _item.mesh.localToWorld(_tipV).project(camera).y) / 2).toFixed(3);
    st.dialogTop = +dialogTop().toFixed(3);
  } else if (_pet) st.petGap = +petGap().toFixed(3);
  return st;
}

function lerpTo(c, t, k) {
  c.p.lerp(t.p, k);
  c.shoulder.lerp(t.shoulder || c.shoulder0, Math.min(1, k * 2.5)); // bahu lebih dulu: pangkal lengan tidak melintas di layar
  c.q.slerp(t.q, k);
  for (let i = 0; i < c.s.length; i++) c.s[i] += (t.s[i] - c.s[i]) * k;
}

const _wrist = new THREE.Vector3(), _hq = new THREE.Quaternion(), _sway = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);
function applyPose(side, lift, sway) {
  const c = cur[side];
  _wrist.copy(c.p); _wrist.y += lift;
  _hq.copy(c.q);
  if (sway) _hq.premultiply(_sway.setFromAxisAngle(X_AXIS, sway));
  reachLooseArm(arms[side], c.shoulder, _wrist, _hq, c.pole, c.s);
}

const _hold3 = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: GRIP.cuking.shape };
/** Titik genggam Mika (dunia) → ruang kamera. */
function holdTarget() {
  handHoldTarget('cuking', _hold3.p, _hold3.q);
  camera.updateWorldMatrix(true, false);
  camera.worldToLocal(_hold3.p);
  _hold3.q.premultiply(camera.getWorldQuaternion(_hq).invert());
  return _hold3;
}

const _reach3 = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: SHAPES.terbuka };
const REACH_LEN = 0.6; // jangkauan ujung jari dari mata (m)
/** Tangan kanan menuju benda di dunia: ujung jari berada pada garis pandang ke benda itu. */
function reachTarget(grab) {
  const pose = grab ? POSES.grab : POSES.reach, t = _reach3;
  camera.updateWorldMatrix(true, false);
  const v = camera.worldToLocal(t.p.copy(_reachAt));
  if (v.z > -0.2) return TARGETS.right[grab ? 'hidden' : 'reach']; // gagang sudah lewat ke samping: lepaskan
  const d = Math.min(v.length(), REACH_LEN);
  v.normalize();
  v.x = THREE.MathUtils.clamp(v.x, -0.3, 0.45); v.y = THREE.MathUtils.clamp(v.y, -0.42, 0.2);
  v.normalize();
  _fv.set(v.x - 0.12, v.y + 0.12, v.z).normalize();
  handQuat('right', _fv, _nv.fromArray(pose.n), t.q);
  v.multiplyScalar(d).addScaledVector(_fv, grab ? -0.09 : -0.15);
  t.s = SHAPES[pose.s];
  return t;
}

const PET_SHOULDER = new THREE.Vector3(0.44, -0.16, 0.02); // lengan masuk dari tepi kanan layar
const _pet3 = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: SHAPES.santai, shoulder: PET_SHOULDER };
const PALM = 0.075; // pergelangan → tengah telapak (m)
/** Titik elusan saat ini di dunia: maju-mundur menyusuri punggung kucing, sedikit terangkat saat kembali. */
function petPoint(out) {
  const k = Math.sin(_petT * 2.6);
  out.copy(_pet.at).addScaledVector(_pet.along, k * 0.055);
  out.y += Math.max(0, Math.cos(_petT * 2.6)) * 0.018;
  return out;
}
/** Telapak rebah di punggung kucing. Tangan datang dari kanan melintang layar: punggung tangan & jarinya terlihat, muka Oyen tidak tertutup lengan. */
function petTarget() {
  const t = _pet3;
  petPoint(t.p);
  camera.updateWorldMatrix(true, false);
  camera.getWorldDirection(_nv).setY(0).normalize();
  _fv.set(_nv.x * 0.45 + _nv.z * 0.9, -0.1, _nv.z * 0.45 - _nv.x * 0.9).normalize(); // ke kiri, sedikit menjauh
  handQuat('right', _fv, _nv.set(0, -1, 0), t.q);
  t.p.addScaledVector(_fv, -PALM);
  t.p.y += 0.022; // tebal telapak
  camera.worldToLocal(t.p);
  t.q.premultiply(camera.getWorldQuaternion(_hq).invert());
  return t;
}
/** Jarak telapak ke punggung kucing (m) — untuk tes. */
function petGap() {
  camera.updateMatrixWorld(true);
  const hand = arms.right.hand, m = hand.matrixWorld;
  _tipV.set(arms.right.side === 'left' ? -PALM : PALM, 0, 0).divideScalar(arms.right.scale).applyMatrix4(m);
  return _tipV.distanceTo(petPoint(new THREE.Vector3()));
}

// Kertas menempel pada tangan kanan persis seperti pada pose membaca: terangkat dari
// meja bersama tangannya, lalu tangan kiri menyusul memegang sisi satunya.
const PAPER_POS = new THREE.Vector3(0, -0.025, -0.5);
const PAPER_QUAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0));
const _gq = new THREE.Quaternion();
/** Letakkan obj di bidang kertas pada tangan kanan; `at` = geseran pada bidang itu (null = kertasnya sendiri). */
function placeInHand(obj, at, lift) {
  const g = TARGETS.right.paper, c = cur.right;
  _gq.copy(c.q).multiply(_hq.copy(g.q).invert()); // putaran tangan sejak pose membaca
  obj.position.copy(PAPER_POS).sub(g.p);
  if (at) obj.position.add(_fv.copy(at).applyQuaternion(PAPER_QUAT));
  obj.position.applyQuaternion(_gq).add(c.p);
  obj.position.y += lift;
  obj.quaternion.copy(_gq).multiply(PAPER_QUAT);
}
/** Kenaikan (m) agar tepi bawah benda (tinggi `low`, jarak `far` dari mata) tetap di atas kotak dialog. */
function raiseAbove(low, far) {
  const edge = (1 - 2 * dialogTop() + 0.05) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * far;
  return THREE.MathUtils.clamp(edge - low, 0, 0.09);
}

const LEFT_JOIN = 0.34; // tangan kiri menyusul setelah kertas terangkat (dtk)
const REACH_OUT = 0.42, REACH_GRAB = 0.62, REACH_END = 1.05;

/** Dipanggil tiap frame dari main.js. */
export function updateViewmodel(speed = 0, delta = 0.016) {
  const t = performance.now() * 0.001;
  const k = 1 - Math.exp(-11 * delta);
  const kSlow = 1 - Math.exp(-7 * delta);

  // ── Tangan kanan ──
  const TR = TARGETS.right, TL = TARGETS.left;
  let targetR;
  if (_reachT >= 0) {
    _reachT += delta;
    const grab = _reachT >= REACH_OUT;
    if (_paper) targetR = TR.paper; // kertas sudah terambil → langsung diangkat
    else if (_item && !_itemOut) targetR = _item.pose;
    else if (_reachT < REACH_GRAB) targetR = _reachAt ? reachTarget(grab) : grab ? TR.grab : TR.reach;
    else targetR = TR.hidden;
    if (_reachT >= REACH_END) _reachT = -1;
  } else if (_paper) targetR = TR.paper;
  else if (_item) targetR = _itemOut ? _item.stow : _item.pose;
  else if (_pet) { _petT += delta; targetR = petTarget(); }
  else if (_paperOut) targetR = TR.stow;
  else targetR = _bodyMode ? TR.hidden : TR.idle;
  lerpTo(cur.right, targetR, _reachT >= 0 && !_paper ? k : kSlow);

  // ── Tangan kiri ──
  const holding = _hold && !_bodyMode;
  if (_paper) _paperT += delta;
  const joining = _paper && _paperT < LEFT_JOIN;
  const targetL = joining ? TL.near : _paper ? TL.paper : _paperOut ? TL.stow : holding ? holdTarget() : (_bodyMode ? TL.hidden : TL.idle);
  lerpTo(cur.left, targetL, joining ? k : kSlow);

  // Ayunan saat berjalan (hanya tangan idle tanpa tubuh): jalan pelan = kecil, lari = besar
  let swing = 0;
  if (!_bodyMode && !_paper && _reachT < 0) {
    const amp = Math.min(speed * 0.028, 0.11);
    swing = Math.sin(t * (4 + speed * 2.2)) * amp;
  }
  // Napas halus saat memegang kertas
  const showing = _item && !_itemOut;
  _raise += ((_paper ? raiseAbove(-0.116, 0.47) : showing ? raiseAbove(ITEM_VIEW.y - _item.halfH, -ITEM_VIEW.z) : 0) - _raise) * kSlow;
  const breathe = _raise + (_paper || showing ? Math.sin(t * 1.5) * 0.006 : 0);

  // Lengan yang sepenuhnya di luar layar disembunyikan & tidak dihitung (hemat draw call)
  const showR = _visible && cur.right.p.y > -0.62, showL = _visible && cur.left.p.y > -0.62;
  arms.right.group.visible = showR;
  arms.left.group.visible = showL;
  if (showR) applyPose('right', breathe - swing * 0.25, -swing);
  if (showL) applyPose('left', breathe + swing * 0.25, holding ? 0 : swing);

  if (_paperOut && cur.right.p.y < -0.5) _paperOut = false;
  paper.visible = _visible && (!!_paper || _paperOut);
  if (paper.visible) placeInHand(paper, null, breathe);
  if (_item) {
    if (_itemOut && cur.right.p.y < -0.5) { dropItem(); return; }
    _item.mesh.visible = _visible;
    placeInHand(_item.mesh, _item.at, breathe);
  }
}
