// src/cuking.js — Tubuh 3D Cuking (karakter yang kita jalankan)
// ─────────────────────────────────────────────────────────────────────────────
// Model: AvatarSample_C dari VRoid Project (lisensi bebas pakai, lihat README),
// dikompres ke public/models/cuking.vrm. Dimuat SETELAH Mika supaya layar
// loading awal tidak bertambah lama; game tetap jalan bila model gagal dimuat.
//
// Kamera orang pertama: kepala & rambut disembunyikan (VRMFirstPerson three-vrm,
// layer 9 = hanya orang pertama, layer 10 = hanya orang ketiga). Tubuh tetap
// digambar → kaki terlihat saat menunduk & bayangan tubuh jatuh di lantai
// (kamera bayangan matahari ikut melihat layer 10 = model lengkap).
// Kamera orang ketiga / sorotan ending: model lengkap terlihat.
//
// Animasi memakai animator yang sama dengan Mika (animator.js): diam, jalan,
// lari, duduk, menjulurkan tangan, memegang kertas, menggenggam tangan.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

import { scene, camera, renderer, dirLight } from './scene.js';
import { withPipelineTarget } from './post.js';
import { Animator, cycleLength } from './animator.js';
import { onHandAction, handsBusy, setHandsBodyMode, setHandsModel, getHandsRig, setSleeveColor } from './hands.js';
import { applyHandHold } from './handhold.js';
import { getSettings, onSettingsChange } from './save.js';

const MODEL_URL = './models/cuking.vrm';
export const FP_LAYER = 9;   // VRMFirstPerson.DEFAULT_FIRSTPERSON_ONLY_LAYER
export const TP_LAYER = 10;  // VRMFirstPerson.DEFAULT_THIRDPERSON_ONLY_LAYER

// Kamera mulai dalam mode orang pertama; bayangan selalu dari model lengkap
camera.layers.enable(FP_LAYER);
camera.layers.disable(TP_LAYER);
dirLight.shadow.camera.layers.enable(TP_LAYER);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder); // geometri VRM dikompres meshopt (model-source/meshopt-vrm.mjs)
loader.register(parser => new VRMLoaderPlugin(parser));

/** @type {import('@pixiv/three-vrm').VRM|null} */
let vrm = null;
/** @type {Animator|null} */
let anim = null;
let rawArms = null;
let modelScale = 1;
let hipsY = 0.95;           // tinggi pinggul saat berdiri (m, setelah diskala)
let _view = 'fp';           // 'fp' | 'tp'
const st = {
  pose: 'stand',            // 'stand' | 'sit'
  seat: null,               // { x, y, z, rotY }
  baseY: 0,                 // tinggi model tanpa gerak napas / langkah
  yaw: 0, phase: 0,
  lastX: 0, lastZ: 0,
  hold: false,
  armsHidden: { left: false, right: false },
};

// ═══════════════════════════════════════════════════════════════
// MUAT MODEL
// ═══════════════════════════════════════════════════════════════
let _resolveReady;
/** Selesai saat model Cuking siap dipakai (atau null bila gagal). */
export const cukingReady = new Promise(r => { _resolveReady = r; });

/**
 * Muat model Cuking dan skalakan agar matanya tepat di tinggi kamera.
 * @param {number} eyeHeight tinggi mata pemain saat berdiri (m)
 */
export function loadCuking(eyeHeight) {
  loader.load(
    MODEL_URL,
    gltf => {
      const v = gltf.userData.vrm;
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);

      // Ukur tinggi mata model (±1,62 m) → skala agar pas dengan kamera (1,5 m).
      // Hasilnya Cuking ±1,64 m — tetap sedikit lebih tinggi dari Mika (±1,57 m).
      v.scene.updateMatrixWorld(true);
      const h = v.humanoid;
      const eye = h.getRawBoneNode('leftEye');
      const head = h.getRawBoneNode('head');
      const eyeY = eye ? eye.getWorldPosition(new THREE.Vector3()).y
        : head ? head.getWorldPosition(new THREE.Vector3()).y + 0.08 : 1.6;
      modelScale = eyeHeight / eyeY;
      const hips = h.getRawBoneNode('hips');
      hipsY = (hips ? hips.getWorldPosition(new THREE.Vector3()).y : 1.0) * modelScale;
      v.scene.scale.setScalar(modelScale);

      // Tangan di kamera orang pertama = lengan model ini juga (dipotong selagi pose T)
      setHandsModel(v, modelScale);

      // Kepala & rambut hanya untuk kamera orang ketiga
      v.firstPerson.setup({ firstPersonOnlyLayer: FP_LAYER, thirdPersonOnlyLayer: TP_LAYER });
      v.scene.traverse(o => {
        if (!o.isMesh) return;
        o.frustumCulled = false; // skinned mesh kadang ter-cull salah saat pose berubah
        o.receiveShadow = true;
        // Salinan tanpa kepala (layer 9) tidak ikut membuat bayangan → bayangan tidak dobel
        o.castShadow = !o.layers.isEnabled(FP_LAYER) || o.layers.isEnabled(TP_LAYER);
      });

      rawArms = { left: h.getRawBoneNode('leftUpperArm'), right: h.getRawBoneNode('rightUpperArm') };
      scene.add(v.scene);
      vrm = v;
      anim = new Animator(v, 'idleStand');
      anim.update(0);
      v.update(0);
      setHandsBodyMode(true);
      applyOutfit();
      // Compile shader MToon sekarang (tidak memblokir) supaya tidak patah-patah saat pertama terlihat
      // — juga lengan di kamera, yang baru tampil saat pemain mengambil sesuatu
      for (const o of [v.scene, getHandsRig()]) {
        try { withPipelineTarget(() => renderer.compileAsync(o, camera, scene)).catch(() => {}); } catch (e) { /* abaikan */ }
      }
      _resolveReady(v);
    },
    undefined,
    err => {
      console.warn('Model Cuking gagal dimuat — tangan versi lama dipakai:', err);
      _resolveReady(null);
    }
  );
  return cukingReady;
}

export function isCukingLoaded() { return !!vrm; }

// ═══════════════════════════════════════════════════════════════
// WARNA JAKET & RAMBUT (Pengaturan → Penampilan Cuking)
// ═══════════════════════════════════════════════════════════════
// Model memakai satu atlas tekstur untuk tubuh, pakaian & rambut (plus atlas
// bayangan MToon dengan tata letak sama). Area jaket & rambut di atlas diwarnai
// ulang di kanvas: kecerahan tiap piksel dipertahankan (lipatan & garis tetap),
// warnanya diganti. Garis putih, kaus abu-abu & tali merah tidak ikut berubah.
export const JACKET_COLORS = {
  hitam: null,               // asli
  navy:  [46, 66, 128],
  marun: [100, 26, 38],
  hijau: [62, 88, 56],
  abu:   [118, 120, 128],
};
export const HAIR_COLORS = {
  asli:   null,              // cokelat tua asli
  hitam:  [24, 22, 26],
  cokelat:[128, 82, 48],
  abu:    [158, 158, 166],
};
// Area di atlas (0…1, origin kiri atas): [x0, y0, x1, y1]
const JACKET_RECTS = [[0, 0, 0.49, 0.31]];
const HAIR_RECTS = [[0.5, 0, 0.7495, 0.252], [0.185, 0.885, 0.315, 1]];
const ATLAS_MAT = /Body|Shoes|Hair/;

let _outfitSlots = null;      // [{ mat, key, orig }]
const _outfitTex = new Map(); // tekstur asli → tekstur hasil pewarnaan saat ini
let _outfit = { jacket: 'hitam', hair: 'asli' };
let _recoloredSources = 0;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
function recolorRect(c, w, h, rect, target, ref, lumMax, satMax) {
  const x0 = Math.floor(rect[0] * w), y0 = Math.floor(rect[1] * h);
  const x1 = Math.ceil(rect[2] * w), y1 = Math.ceil(rect[3] * h);
  const img = c.getImageData(x0, y0, x1 - x0, y1 - y0);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // Bobot halus di tepi ambang (tidak ada garis patah di batas warna)
    const wgt = clamp01((lumMax - lum) / 22) * clamp01((satMax - sat) / 14);
    if (wgt <= 0) continue;
    const f = Math.min(2.4, Math.max(0.28, lum / ref));
    d[i]     = r + (Math.min(255, target[0] * f) - r) * wgt;
    d[i + 1] = g + (Math.min(255, target[1] * f) - g) * wgt;
    d[i + 2] = b + (Math.min(255, target[2] * f) - b) * wgt;
  }
  c.putImageData(img, x0, y0);
}

// Satu gambar atlas dipakai beberapa material (tiap material punya klon tekstur
// sendiri karena KHR_texture_transform) → pewarnaan dilakukan sekali per gambar.
function recolorSource(source, jacket, hair) {
  const src = source.data;
  const w = src.width, h = src.height;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(src, 0, 0);
  if (jacket) for (const r of JACKET_RECTS) recolorRect(c, w, h, r, jacket, 50, 100, 34);
  if (hair) for (const r of HAIR_RECTS) recolorRect(c, w, h, r, hair, 66, 125, 48);
  return new THREE.Source(cv);
}

function collectOutfitSlots() {
  const slots = [], seen = new Set();
  const collect = o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m) || !ATLAS_MAT.test(m.name || '')) continue;
      seen.add(m);
      for (const key of ['map', 'shadeMultiplyTexture']) {
        const t = m[key];
        if (t && t.image && t.image.width >= 512) slots.push({ mat: m, key, orig: t });
      }
    }
  };
  vrm.scene.traverse(collect);
  getHandsRig().traverse(collect); // lengan di kamera orang pertama
  return slots;
}

/** Terapkan warna jaket & rambut dari Pengaturan ke model dan lengan viewmodel. */
function applyOutfit() {
  const s = getSettings();
  const jacketKey = JACKET_COLORS[s.jacketColor] !== undefined ? s.jacketColor : 'hitam';
  const hairKey = HAIR_COLORS[s.hairColor] !== undefined ? s.hairColor : 'asli';
  const jacket = JACKET_COLORS[jacketKey], hair = HAIR_COLORS[hairKey];
  setSleeveColor(jacket);
  _outfit = { jacket: jacketKey, hair: hairKey };
  if (!vrm) return;
  if (!_outfitSlots) _outfitSlots = collectOutfitSlots();
  for (const t of _outfitTex.values()) t.dispose();
  _outfitTex.clear();
  const sources = new Map(); // sumber asli → sumber hasil pewarnaan
  for (const slot of _outfitSlots) {
    let tex = slot.orig;
    if (jacket || hair) {
      if (!_outfitTex.has(slot.orig)) {
        try {
          let ns = sources.get(slot.orig.source);
          if (!ns) { ns = recolorSource(slot.orig.source, jacket, hair); sources.set(slot.orig.source, ns); }
          const t = slot.orig.clone();
          t.source = ns;
          t.needsUpdate = true;
          _outfitTex.set(slot.orig, t);
        } catch (e) { /* kanvas gagal → warna asli */ }
      }
      tex = _outfitTex.get(slot.orig) || slot.orig;
    }
    slot.mat[slot.key] = tex;
  }
  _recoloredSources = sources.size;
}
onSettingsChange(key => { if (key === 'jacketColor' || key === 'hairColor') applyOutfit(); });
setSleeveColor(JACKET_COLORS[getSettings().jacketColor] || null);
export function getOutfitState() {
  return {
    ..._outfit,
    recolored: _outfitTex.size, sources: _recoloredSources,
    slots: _outfitSlots ? _outfitSlots.length : 0,
    custom: _outfitSlots ? _outfitSlots.filter(sl => sl.mat[sl.key] !== sl.orig).length : 0,
  };
}
export function getCukingScene() { return vrm ? vrm.scene : null; }

// ═══════════════════════════════════════════════════════════════
// SUDUT PANDANG
// ═══════════════════════════════════════════════════════════════
/** 'fp' = kepala disembunyikan (orang pertama), 'tp' = model lengkap. */
export function setCukingView(mode) {
  if (mode === _view) return;
  _view = mode;
  if (mode === 'tp') { camera.layers.disable(FP_LAYER); camera.layers.enable(TP_LAYER); }
  else { camera.layers.enable(FP_LAYER); camera.layers.disable(TP_LAYER); }
  // Lengan yang disembunyikan untuk viewmodel harus kembali saat orang ketiga
  if (mode === 'tp') { setArmHidden('left', false); setArmHidden('right', false); }
}
export function getCukingView() { return _view; }

// ═══════════════════════════════════════════════════════════════
// POSE
// ═══════════════════════════════════════════════════════════════
// Berpindah dari / ke tempat duduk dengan mulus: letak awal tubuh, dicampur ke letak tujuannya
let shift = null; // { x, y, z, rotY, t, dur }
function beginShift(dur) {
  shift = null;
  if (!vrm) return;
  if (!dur) { settle(); return; }
  const r = vrm.scene;
  shift = { x: r.position.x, y: st.baseY, z: r.position.z, rotY: r.rotation.y, t: 0, dur };
}
/** Cuking duduk. seat: { x, z, top? } letak & tinggi dudukan, rotY arah hadap, dur = lama geraknya (dtk; 0 = langsung). */
export function cukingSit(seat, rotY = 0, dur = 0) {
  beginShift(dur);
  // Pinggul ±9 cm di atas dudukan, seperti Mika
  st.pose = 'sit';
  st.seat = { x: seat.x, y: (seat.top || 0.45) + 0.09 - hipsY, z: seat.z, rotY };
  st.yaw = rotY;
  if (anim) anim.setClip('idleSit', dur || 0.2);
}
/** Cuking berdiri lagi (posisi mengikuti pemain). */
export function cukingStand(dur = 0) {
  if (st.pose === 'stand') return;
  beginShift(dur);
  st.pose = 'stand';
  st.seat = null;
  if (anim) anim.setClip('idleStand', dur || 0.2);
}
/** Tangan kiri Cuking menyambut tangan Mika (Best End) — lengan tubuhnya sendiri, lihat handhold.js. */
export function setCukingHoldHand(on) {
  st.hold = !!on;
  if (!anim) return;
  if (on) anim.playOverlay('holdHandL');
  else if (anim.overlayName === 'holdHandL') anim.clearOverlay();
}

// Aksi tangan dari hands.js: di orang ketiga tubuhnya yang bergerak
onHandAction(kind => {
  if (!anim) return;
  if (kind === 'reach' && _view === 'tp') anim.playOverlay('reachR');
  else if (kind === 'paper') anim.playOverlay('readPaper');
  else if (kind === 'paperOff' && anim.overlayName === 'readPaper') {
    anim.clearOverlay();
    if (st.hold) anim.playOverlay('holdHandL');
  }
});

function settle() {
  if (!vrm) return;
  try {
    vrm.scene.updateMatrixWorld(true);
    if (vrm.springBoneManager && typeof vrm.springBoneManager.reset === 'function') vrm.springBoneManager.reset();
  } catch (e) { /* abaikan */ }
}

// Lengan tubuh disembunyikan (diskala ~0 di bahu) saat viewmodel memakai lengan
// yang sama — tidak ada "tangan ganda" ketika pemain menunduk.
function setArmHidden(side, hidden) {
  if (!rawArms || !rawArms[side] || st.armsHidden[side] === hidden) return;
  st.armsHidden[side] = hidden;
  rawArms[side].scale.setScalar(hidden ? 0.0001 : 1);
}

function angleTo(from, to, k) {
  let d = to - from;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return from + d * k;
}

/**
 * Dipanggil tiap frame dari main.js (setelah kamera diperbarui).
 * @param {number} dt
 * @param {{x:number, z:number, camYaw:number, camPitch:number, speed:number, moveYaw:number|null, mode:'fp'|'tp'|'shot'}} s
 */
export function updateCuking(dt, s) {
  if (!vrm || !anim) return;
  const root = vrm.scene;

  if (st.pose === 'sit') {
    root.position.set(st.seat.x, st.seat.y, st.seat.z);
    root.rotation.set(0, st.seat.rotY, 0);
    if (anim.clip !== 'idleSit') anim.setClip('idleSit', 0.25);
  } else {
    const moving = s.speed > 0.05;
    if (moving) {
      st.phase += s.speed * dt * (2 * Math.PI / cycleLength(s.speed));
      if (anim.clip !== 'walk') anim.setClip('walk', 0.2, { phase: st.phase, speed: s.speed });
      anim.ctx.phase = st.phase;
      anim.ctx.speed = s.speed;
    } else if (anim.clip !== 'idleStand') {
      anim.setClip('idleStand', 0.28);
    }
    // Arah hadap: orang pertama = arah kamera; orang ketiga = arah langkah
    if (s.mode === 'fp') st.yaw = s.camYaw;
    else if (s.mode === 'tp' && moving && s.moveYaw !== null) st.yaw = angleTo(st.yaw, s.moveYaw, 1 - Math.exp(-10 * dt));
    root.rotation.set(0, st.yaw, 0);

    // Orang pertama: tubuh sedikit di belakang kamera, makin mundur saat menunduk
    // (pemain melihat kaki & lantai di depan, bukan bagian dalam kerah jaket)
    let back = 0;
    if (s.mode === 'fp') back = 0.12 + 0.2 * Math.min(1, Math.max(0, -s.camPitch / 1.1));
    root.position.x = s.x + Math.sin(st.yaw) * back;
    root.position.z = s.z + Math.cos(st.yaw) * back;
  }

  st.baseY = st.pose === 'sit' ? st.seat.y : 0;
  if (shift) {
    shift.t += dt;
    const k = THREE.MathUtils.smoothstep(shift.t, 0, shift.dur);
    root.position.x = shift.x + (root.position.x - shift.x) * k;
    root.position.z = shift.z + (root.position.z - shift.z) * k;
    root.rotation.y = angleTo(shift.rotY, root.rotation.y, k);
    st.baseY = shift.y + (st.baseY - shift.y) * k;
    if (k >= 1) shift = null;
  }

  // Lompat jauh (teleport) → rambut/jaket (spring bone) jangan "terlempar"
  if (Math.hypot(root.position.x - st.lastX, root.position.z - st.lastZ) > 1.2) settle();
  st.lastX = root.position.x; st.lastZ = root.position.z;

  const busy = s.mode === 'fp' ? handsBusy() : null;
  setArmHidden('right', !!(busy && busy.right));
  setArmHidden('left', !!(busy && busy.left));

  const y = anim.update(dt);
  root.position.y = st.baseY + y;
  applyHandHold('cuking', vrm, anim.overlayName === 'holdHandL' ? anim.overlayWeight : 0);
  vrm.update(dt);
}

/** Posisi kepala Cuking di dunia (untuk sorotan kamera), atau null. */
export function getCukingHeadPosition(out = new THREE.Vector3()) {
  if (!vrm) return null;
  const head = vrm.humanoid.getRawBoneNode('head');
  if (!head) return null;
  return head.getWorldPosition(out);
}

/** Status untuk tes / debug. */
export function getCukingState() {
  if (!vrm) return { loaded: false };
  const r = vrm.scene;
  return {
    loaded: true, visible: r.visible, view: _view, pose: st.pose,
    x: +r.position.x.toFixed(3), y: +r.position.y.toFixed(3), z: +r.position.z.toFixed(3), rotY: +r.rotation.y.toFixed(3),
    scale: +modelScale.toFixed(3), clip: anim.clip, overlay: anim.overlayName,
    armsHidden: { ...st.armsHidden },
  };
}
