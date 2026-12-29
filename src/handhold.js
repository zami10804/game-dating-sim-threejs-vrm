// src/handhold.js — Mika menggenggam tangan Cuking di bangku taman (Best End)
// ─────────────────────────────────────────────────────────────────────────────
// Kedua tubuh asli yang bergandengan, bukan tangan tempelan di kamera: tangan kanan
// Mika & tangan kiri Cuking dibawa ke satu titik temu yang sama di dunia (IK), jadi
// genggamannya benar dari mata Cuking, dari belakang bangku, maupun sudut lain.
// Titik temunya tetap — napas, tolehan, dan postur badan tidak melepas genggaman.
//
// Tangan Cuking terulur di atas bangku; Mika menjulurkan tangan dari atas, lalu
// jarinya melingkari punggung tangan Cuking. (Lengan baju Mika menutup sampai buku
// jari, jadi jarinyalah yang harus terlihat — bukan punggung tangannya.)
import * as THREE from 'three';
import { MIKA_BENCH } from './locations.js';
import { makeShape, handQuat, bodyArm, reachBodyArm } from './hand-rig.js';

/** Titik temu kedua tangan (dunia), di antara kedua tempat duduk yang menghadap -Z. */
export const CLASP = new THREE.Vector3(MIKA_BENCH.x + 0.07, 0.62, MIKA_BENCH.z - 0.16);

// fingers: arah jari   normal: arah yang dihadapi telapak   pole: arah tekukan siku
// touch: letak titik temu dari pergelangan [sepanjang jari, ke arah telapak] (m) —
//        di punggung tangan Cuking (negatif) dan di sisi telapak pangkal jari Mika
export const GRIP = {
  cuking: {
    side: 'left', fingers: [-0.62, -0.1, -0.78], normal: [-0.3, -0.9, -0.2], touch: [0.058, -0.013], pole: [0.5, -0.6, 0.6],
    shape: makeShape(
      [[0.42, 0.55, 0.3], [0.47, 0.6, 0.35], [0.54, 0.65, 0.35], [0.62, 0.7, 0.4]],
      [0.05, 0, -0.04, -0.08], [[0, 0.3, 0.2], [0, 0.35, 0], [0, 0.35, 0]]),
  },
  mika: {
    side: 'right', fingers: [0.88, -0.36, -0.3], normal: [-0.3, -0.9, -0.2], touch: [0.081, 0.012], pole: [-0.5, -0.8, 0.3],
    shape: makeShape(
      [[0.16, 0.4, 0.55], [0.16, 0.42, 0.6], [0.2, 0.44, 0.6], [0.26, 0.45, 0.6]],
      [0.05, 0.01, -0.03, -0.07], [[0, 0.1, 0.8], [0, 0.3, 0.1], [0, 0.4, 0]]),
  },
};

const _f = new THREE.Vector3(), _n = new THREE.Vector3(), _w = new THREE.Vector3(), _pole = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** Pergelangan & orientasi tangan saat menggenggam (dunia). lift = 0…1 lengkung kedatangan. */
export function handHoldTarget(who, wrist, quat, lift = 0) {
  const g = GRIP[who];
  _f.fromArray(g.fingers).normalize();
  _n.fromArray(g.normal);
  _n.addScaledVector(_f, -_n.dot(_f)).normalize();
  handQuat(g.side, _f, _n, quat);
  wrist.copy(CLASP).addScaledVector(_f, -g.touch[0]).addScaledVector(_n, -g.touch[1]);
  wrist.y += 0.07 * lift;
}

const arms = { cuking: null, mika: null };

/**
 * Terapkan genggaman ke tubuh satu karakter; panggil setelah animator dan
 * sebelum vrm.update(). w = bobot lapisan animasi (0 = lepas … 1 = menggenggam).
 */
export function applyHandHold(who, vrm, w) {
  const g = GRIP[who];
  if (!arms[who] || arms[who].root !== vrm.scene) arms[who] = bodyArm(vrm, g.side);
  const arm = arms[who];
  if (!arm) return;
  // Tangan Mika datang dari atas, bukan menembus tangan Cuking dari samping
  if (w > 0) handHoldTarget(who, _w, _q, who === 'mika' ? Math.sin(Math.PI * Math.min(1, w)) : 0);
  reachBodyArm(arm, _w, _q, _pole.fromArray(g.pole), g.shape, w);
  arm.w = w;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Untuk tes / debug: jarak antara kedua titik sentuh pada tangan yang sebenarnya tergambar (m). */
export function handHoldState() {
  const m = arms.mika, c = arms.cuking;
  if (!m || !c) return { on: false };
  const touch = (arm, g, out) => {
    // Dari orientasi tulang tangan yang nyata, bukan dari tujuannya
    out.set((g.side === 'left' ? -1 : 1) * g.touch[0], -g.touch[1], 0);
    arm.hand.getWorldQuaternion(_q);
    return out.applyQuaternion(_q).add(arm.hand.getWorldPosition(_w));
  };
  return {
    on: m.w > 0.98 && c.w > 0.98,
    mika: { w: +(m.w || 0).toFixed(3), miss: +m.miss.toFixed(3) }, cuking: { w: +(c.w || 0).toFixed(3), miss: +c.miss.toFixed(3) },
    gap: +touch(m, GRIP.mika, _a).distanceTo(touch(c, GRIP.cuking, _b)).toFixed(4),
    at: CLASP.toArray().map(v => +v.toFixed(3)),
  };
}
