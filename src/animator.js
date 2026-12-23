// src/animator.js — Animasi karakter VRM berbasis kode (dipakai Mika & Cuking)
// ─────────────────────────────────────────────────────────────────────────────
// Tidak ada file motion-capture (.vrma) di proyek ini: semua gerakan adalah pose
// per tulang (tulang "normalized" three-vrm) yang dipadukan halus (crossfade).
//
// Konvensi (model VRM 0.x, menghadap -Z):
//   upperLeg  x+  = paha ke depan        lowerLeg x−  = lutut menekuk
//   upperArm  z   = ±PI/2.4 lengan turun (kiri +, kanan −); x+ = lengan ke depan
//   lowerArm  y   = siku menekuk (kiri −, kanan +)
//   spine/chest/head x+ = condong ke belakang / mendongak
// Entri boleh berisi urutan Euler ke-4 (mis. 'ZYX') untuk tulang yang diputar
// pada porosnya dulu (lengan melambai).
import * as THREE from 'three';

export const PI = Math.PI;
export const ARM_DOWN = PI / 2.4;
/** Kecepatan jalan dasar (m/dtk) — Mika berjalan secepat ini, pemain juga. */
export const BASE_WALK_SPEED = 1.35;
/** Kecepatan saat langkah sudah penuh "lari kecil" (k = 1 pada klip walk). */
const JOG_SPEED = 3.0;

export const ANIM_BONES = [
  'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
  'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot',
];
export const STAND_POSE = {
  leftUpperArm:  [0.05, 0, ARM_DOWN],  rightUpperArm: [0.05, 0, -ARM_DOWN],
  leftLowerArm:  [0, -0.12, 0],        rightLowerArm: [0, 0.12, 0],
};
export const SIT_POSE = {
  leftUpperLeg:  [PI / 2, 0, 0],       rightUpperLeg: [PI / 2, 0, 0],
  leftLowerLeg:  [-PI / 2, 0, 0],      rightLowerLeg: [-PI / 2, 0, 0],
  leftUpperArm:  [-0.3, 0, PI / 2.5],  rightUpperArm: [-0.3, 0, -PI / 2.5],
  leftLowerArm:  [0, -0.6, 0],         rightLowerArm: [0, 0.6, 0],
};

export function makePose() {
  const b = {};
  for (const n of ANIM_BONES) b[n] = [0, 0, 0, 'XYZ'];
  return { b, y: 0 };
}
function clearPose(p, base) {
  for (const n of ANIM_BONES) { const a = p.b[n]; a[0] = a[1] = a[2] = 0; a[3] = 'XYZ'; }
  if (base) for (const n in base) { const s = base[n], d = p.b[n]; d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; }
  p.y = 0;
}
function add(p, n, x, y, z) { const a = p.b[n]; a[0] += x; a[1] += y; a[2] += z; }
function set(p, n, x, y, z, order = 'XYZ') { const a = p.b[n]; a[0] = x; a[1] = y; a[2] = z; a[3] = order; }
const ZERO3 = [0, 0, 0];
function mixPoseInto(p, from, to, k) {
  for (const n of ANIM_BONES) {
    const a = p.b[n], f = from[n] || ZERO3, t = to[n] || ZERO3;
    a[0] = f[0] + (t[0] - f[0]) * k; a[1] = f[1] + (t[1] - f[1]) * k; a[2] = f[2] + (t[2] - f[2]) * k;
  }
}
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;

/** 0 = jalan santai … 1 = lari kecil, dari kecepatan (m/dtk). */
export const gaitK = speed => clamp01((speed - BASE_WALK_SPEED) / (JOG_SPEED - BASE_WALK_SPEED));

// Meter per siklus langkah (2 langkah) — fase dihitung dari JARAK tempuh
// sehingga kaki tidak "meluncur" di semua kecepatan.
export const CYCLE_WALK = 1.45;
export const CYCLE_RUN  = 2.3;
export const cycleLength = speed => lerp(CYCLE_WALK, CYCLE_RUN, gaitK(speed));

// ── Klip dasar (satu aktif, dengan crossfade) ───────────────────
export const CLIPS = {
  idleStand(p, t) {
    clearPose(p, STAND_POSE);
    const br = Math.sin(t * 1.7), sway = Math.sin(t * 0.45);
    add(p, 'chest', 0.018 * br, 0, 0);
    add(p, 'hips', 0, 0.02 * sway, -0.018 * sway);
    add(p, 'spine', 0, -0.012 * sway, 0.02 * sway);
    add(p, 'leftUpperArm', 0, 0, -0.025 * br);
    add(p, 'rightUpperArm', 0, 0, 0.025 * br);
    p.y = 0.003 * br;
  },

  idleSit(p, t) {
    clearPose(p, SIT_POSE);
    const br = Math.sin(t * 1.6);
    add(p, 'chest', 0.02 * br, 0, 0);
    add(p, 'spine', 0, 0, 0.012 * Math.sin(t * 0.4));
    p.y = 0.003 * br;
  },

  /** ctx: { phase, speed, sad } — fase dihitung dari JARAK tempuh (kaki tidak "meluncur"). */
  walk(p, t, ctx) {
    clearPose(p);
    const k = gaitK(ctx.speed || BASE_WALK_SPEED); // 0 jalan … 1 menyusul / lari
    const sad = ctx.sad ? 1 : 0;
    const s = Math.sin(ctx.phase || 0), c = Math.cos(ctx.phase || 0);
    const legA = lerp(0.42, 0.68, k) * (sad ? 0.7 : 1);
    const knee = lerp(0.8, 1.35, k);
    const armA = lerp(0.3, 0.62, k) * (sad ? 0.3 : 1);
    const elbow = lerp(0.22, 1.25, k);

    // Kaki: paha berayun, lutut menekuk saat kaki diayun ke depan
    set(p, 'leftUpperLeg',  0.04 + legA * s, 0, 0);
    set(p, 'rightUpperLeg', 0.04 - legA * s, 0, 0);
    const lk = 0.1 + knee * Math.max(0, c), rk = 0.1 + knee * Math.max(0, -c);
    set(p, 'leftLowerLeg',  -lk, 0, 0);
    set(p, 'rightLowerLeg', -rk, 0, 0);
    set(p, 'leftFoot',  0.25 * lk - 0.12 * Math.max(0, -s), 0, 0);
    set(p, 'rightFoot', 0.25 * rk - 0.12 * Math.max(0, s), 0, 0);

    // Panggul berputar & miring sedikit, badan mengimbangi
    set(p, 'hips',  -0.03 - 0.1 * k, 0.09 * s, 0.035 * c);
    set(p, 'spine', -0.03 - 0.08 * k - 0.07 * sad, -0.06 * s, -0.02 * c);
    set(p, 'chest', 0.01, -0.05 * s, 0);
    set(p, 'neck', -0.08 * sad, 0.03 * s, 0);
    set(p, 'head', 0.03 * k - 0.24 * sad, 0.02 * s, 0);

    // Lengan berayun berlawanan dengan kaki; siku makin menekuk saat menyusul
    const armZ = ARM_DOWN - 0.08 * (1 - sad) + 0.06 * sad;
    set(p, 'leftUpperArm',  -armA * s + 0.04, 0, armZ);
    set(p, 'rightUpperArm',  armA * s + 0.04, 0, -armZ);
    set(p, 'leftLowerArm',  0, -(elbow + 0.18 * Math.max(0, -s)), 0);
    set(p, 'rightLowerArm', 0,  (elbow + 0.18 * Math.max(0, s)), 0);

    // Pinggul turun saat kedua kaki terbuka lebar (kaki tetap menapak)
    p.y = 0.012 - 0.05 * s * s * (1 - 0.4 * k) + 0.02 * k * Math.abs(c);
  },

  /** Berdiri dari kursi lalu bergeser ke lorong antar-bangku. ctx.p = progres 0…1 */
  standUp(p, t, ctx) {
    const u = ctx.p || 0;
    clearPose(p);
    const rise = smooth(0.15, 0.62, u);          // duduk → berdiri
    mixPoseInto(p, SIT_POSE, STAND_POSE, rise);
    // Badan condong ke depan untuk bangkit, lalu tegak kembali
    const lean = smooth(0.0, 0.3, u) * (1 - smooth(0.42, 0.8, u));
    add(p, 'spine', -0.42 * lean, 0, 0);
    add(p, 'chest', -0.12 * lean, 0, 0);
    add(p, 'head', 0.18 * lean, 0, 0);          // pandangan tetap ke depan
    // Tangan menumpu meja saat bangkit
    const push = smooth(0.05, 0.25, u) * (1 - smooth(0.4, 0.6, u));
    add(p, 'leftUpperArm',  0.55 * push, 0, -0.25 * push);
    add(p, 'rightUpperArm', 0.55 * push, 0,  0.25 * push);
    add(p, 'leftLowerArm',  0, -0.35 * push, 0);
    add(p, 'rightLowerArm', 0,  0.35 * push, 0);
    // Langkah kecil ke samping
    const step = smooth(0.55, 0.65, u) * (1 - smooth(0.92, 1, u));
    const ph = Math.sin((u - 0.55) * PI * 4.4);
    add(p, 'leftUpperLeg',  0.28 * ph * step, 0, 0);
    add(p, 'rightUpperLeg', -0.28 * ph * step, 0, 0);
    add(p, 'leftLowerLeg',  -0.35 * Math.max(0, ph) * step, 0, 0);
    add(p, 'rightLowerLeg', -0.35 * Math.max(0, -ph) * step, 0, 0);
    p.y = lerp(ctx.fromY || 0, 0, smooth(0.12, 0.6, u));
  },
};

// ── Lapisan tambahan (menimpa sebagian tulang, dengan bobot naik-turun) ──
export const OVERLAYS = {
  /** Melambai dengan tangan kanan (berdiri maupun duduk). */
  wave: {
    duration: 2.8,
    bones: ['rightUpperArm', 'rightLowerArm', 'rightHand'],
    fn(p, t) {
      // Lengan diangkat ke samping & diputar pada porosnya → lengan bawah tegak
      set(p, 'rightUpperArm', PI / 2, 0.15, 0.32, 'ZYX');
      set(p, 'rightLowerArm', 0, 1.35 + 0.32 * Math.sin(t * 9), 0);
      set(p, 'rightHand', 0, 0, 0.12 * Math.sin(t * 9 + 0.7));
    },
  },
  /** Mika: menggenggam tangan pemain yang duduk di sisi KANANNYA (Best End). */
  holdHand: {
    duration: Infinity,
    bones: ['rightUpperArm', 'rightLowerArm', 'rightHand'],
    fn(p, t) {
      set(p, 'rightUpperArm', 0.18, 0, -1.02);
      set(p, 'rightLowerArm', 0, 0.28, 0);
      set(p, 'rightHand', 0, 0, -0.25 + 0.02 * Math.sin(t * 1.3));
    },
  },
  /** Cuking: menggenggam tangan Mika yang duduk di sisi KIRINYA (cermin holdHand). */
  holdHandL: {
    duration: Infinity,
    bones: ['leftUpperArm', 'leftLowerArm', 'leftHand'],
    fn(p, t) {
      set(p, 'leftUpperArm', 0.18, 0, 1.02);
      set(p, 'leftLowerArm', 0, -0.28, 0);
      set(p, 'leftHand', 0, 0, 0.25 - 0.02 * Math.sin(t * 1.3 + 0.4));
    },
  },
  /** Cuking (kamera orang ketiga): menjulurkan tangan kanan — membuka pintu / mengambil barang. */
  reachR: {
    duration: 1.1,
    bones: ['rightUpperArm', 'rightLowerArm', 'rightHand'],
    fn(p, t) {
      const g = Math.sin(Math.min(1, t / 1.1) * PI); // maju lalu kembali
      set(p, 'rightUpperArm', 0.2 + 1.0 * g, 0, -ARM_DOWN + 0.35 * g);
      set(p, 'rightLowerArm', 0, 0.12 + 0.25 * g, 0);
      set(p, 'rightHand', 0, 0, -0.15 * g);
    },
  },
  /** Cuking (kamera orang ketiga): memegang kertas di depan dada dengan dua tangan. */
  readPaper: {
    duration: Infinity,
    bones: ['leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand'],
    fn(p, t) {
      const b = 0.02 * Math.sin(t * 1.4);
      set(p, 'leftUpperArm',  0.62 + b, 0, 1.05);
      set(p, 'rightUpperArm', 0.62 + b, 0, -1.05);
      set(p, 'leftLowerArm',  0, -1.35, 0);
      set(p, 'rightLowerArm', 0,  1.35, 0);
    },
  },

  // ── Gerak "menunggu" Mika (dipilih acak oleh npc.js saat pemain jauh) ──
  // Sudut lengan phone & hairTuck dicari numerik pada kerangka mika.vrm
  // (jari di depan dada / di telinga kiri), bukan ditebak.
  /** Melihat HP di tangan kanan — menunduk, jempol mengetik sesekali. */
  phone: {
    duration: 7.5, fadeIn: 0.6, fadeOut: 0.6,
    bones: ['rightUpperArm', 'rightLowerArm', 'rightHand', 'neck'],
    fn(p, t) {
      const tap = Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.9) > 0 ? 1 : 0);
      set(p, 'rightUpperArm', -0.133, 0.127, -1.375, 'ZYX');
      set(p, 'rightLowerArm', 0, 1.631, 0);
      set(p, 'rightHand', 0, 0, -0.5 + 0.06 * tap);
      set(p, 'neck', -0.32, 0.06, 0);
    },
  },
  /** Menyelipkan rambut ke belakang telinga kiri (jari meluncur ke belakang). */
  hairTuck: {
    duration: 2.6, fadeIn: 0.65, fadeOut: 0.7,
    bones: ['leftUpperArm', 'leftLowerArm', 'leftHand', 'neck'],
    fn(p, t) {
      const slide = smooth(0.7, 1.5, t);
      set(p, 'leftUpperArm', 1.385, -0.902 + 0.22 * slide, 0.017 + 0.05 * slide, 'ZYX');
      set(p, 'leftLowerArm', 0, -2.546, 0);
      set(p, 'leftHand', 0, 0, -0.174 + 0.25 * slide);
      set(p, 'neck', 0, 0, 0.09 * smooth(0.2, 0.8, t));
    },
  },
  /** Peregangan kecil: dua tangan ke atas, badan sedikit melenting. */
  stretch: {
    duration: 3.0,
    bones: ['leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'spine', 'chest', 'neck'],
    fn(p, t) {
      const g = smooth(0.1, 1.0, t) * (1 - smooth(2.1, 2.9, t));
      set(p, 'leftUpperArm',  0.12 * g, 0, lerp(ARM_DOWN, -1.25, g));
      set(p, 'rightUpperArm', 0.12 * g, 0, lerp(-ARM_DOWN, 1.25, g));
      set(p, 'leftLowerArm',  0, -0.12 - 0.25 * g, 0);
      set(p, 'rightLowerArm', 0,  0.12 + 0.25 * g, 0);
      set(p, 'spine', 0.1 * g, 0, 0);
      set(p, 'chest', 0.06 * g, 0, 0);
      set(p, 'neck', 0.12 * g, 0, 0);
    },
  },
  /** Menoleh ke kiri lalu ke kanan — mencari seseorang. */
  lookAround: {
    duration: 3.6,
    bones: ['neck', 'chest'],
    fn(p, t) {
      const y = 0.55 * (smooth(0.2, 0.9, t) - 2 * smooth(1.5, 2.3, t) + smooth(2.8, 3.4, t));
      set(p, 'neck', 0.02, y, 0);
      set(p, 'chest', 0, 0.3 * y, 0);
    },
  },
};

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();

/**
 * Animator satu karakter VRM: satu klip dasar aktif (crossfade) + satu lapisan.
 * Pemanggil mengatur posisi akar; update() mengembalikan offset tinggi akar.
 */
export class Animator {
  constructor(vrm, startClip = 'idleStand') {
    this.nodes = {};
    this.fromQ = {};
    this.lastQ = {};
    for (const n of ANIM_BONES) {
      const node = vrm.humanoid?.getNormalizedBoneNode(n);
      if (!node) continue;
      this.nodes[n] = node;
      this.fromQ[n] = new THREE.Quaternion();
      this.lastQ[n] = new THREE.Quaternion();
    }
    this.clip = startClip; this.t = 0; this.ctx = {};
    this.fade = 1; this.fadeDur = 0.3;
    this.fromY = 0; this.lastY = 0;
    this.pose = makePose();
    this.ovPose = makePose();
    this.overlay = null; // { name, t, out, outT }
  }

  /** Ganti klip dasar dengan crossfade (fade = 0 → langsung). */
  setClip(name, fade = 0.3, ctx = null) {
    for (const n in this.nodes) this.fromQ[n].copy(this.lastQ[n]);
    this.fromY = this.lastY;
    this.clip = name;
    this.t = 0;
    this.ctx = ctx || {};
    this.fadeDur = fade;
    this.fade = fade > 0 ? 0 : 1;
  }

  playOverlay(name) { this.overlay = { name, t: 0, out: false, outT: 0 }; }
  clearOverlay(instant = false) {
    if (!this.overlay) return;
    if (instant) this.overlay = null;
    else if (!this.overlay.out) { this.overlay.out = true; this.overlay.outT = 0; }
  }
  get overlayName() { return this.overlay ? this.overlay.name : null; }

  /**
   * @param {number} dt
   * @param {{pre?:(n:string,q:THREE.Quaternion)=>void, post?:(n:string,q:THREE.Quaternion)=>void}} [hooks]
   *   pre  — diterapkan sebelum pose disimpan (mis. postur sesuai ekspresi)
   *   post — diterapkan di atas pose (mis. menoleh ke pemain)
   * @returns {number} offset tinggi akar
   */
  update(dt, hooks = null) {
    this.t += dt;
    (CLIPS[this.clip] || CLIPS.idleStand)(this.pose, this.t, this.ctx);
    if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / Math.max(0.001, this.fadeDur));
    const kf = smooth(0, 1, this.fade);

    let ow = 0, ov = null;
    if (this.overlay) {
      const o = this.overlay, def = OVERLAYS[o.name];
      o.t += dt;
      if (o.out) o.outT += dt;
      const fin = def.duration !== Infinity && o.t >= def.duration;
      const fi = def.fadeIn || 0.35, fo = def.fadeOut || 0.45;
      ow = smooth(0, fi, o.t) * (o.out ? 1 - smooth(0, fo, o.outT) : 1)
         * (def.duration === Infinity ? 1 : 1 - smooth(def.duration - fo, def.duration, o.t));
      if (fin || (o.out && o.outT >= fo)) this.overlay = null;
      else { def.fn(this.ovPose, o.t); ov = def; }
    }

    for (const n in this.nodes) {
      const a = this.pose.b[n];
      _q.setFromEuler(_e.set(a[0], a[1], a[2], a[3]));
      if (kf < 1) _q.copy(_q2.copy(this.fromQ[n]).slerp(_q, kf));
      if (ov && ow > 0 && ov.bones.includes(n)) {
        const b = this.ovPose.b[n];
        _q2.setFromEuler(_e.set(b[0], b[1], b[2], b[3]));
        _q.slerp(_q2, ow);
      }
      if (hooks && hooks.pre) hooks.pre(n, _q);
      this.lastQ[n].copy(_q);
      if (hooks && hooks.post) hooks.post(n, _q);
      this.nodes[n].quaternion.copy(_q);
    }
    this.lastY = lerp(this.fromY, this.pose.y, kf);
    return this.lastY;
  }
}
