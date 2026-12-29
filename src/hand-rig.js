// src/hand-rig.js — Rangka lengan & jari bersama (tangan orang pertama + genggaman)
// ─────────────────────────────────────────────────────────────────────────────
// Tiga hal yang dipakai hands.js (tangan di kamera) dan handhold.js (tubuh):
//   1. solveArm()      — siku & bahu dihitung dari posisi pergelangan (IK dua ruas)
//   2. SHAPES          — bentuk jari per ruas: terbuka, menggenggam, menjepit kertas
//   3. lengan tiruan   — extractArm() memotong lengan ASLI dari model VRM Cuking
//                        (jaket, sarung tangan & warnanya ikut), simpleArm() membuat
//                        lengan sederhana bila model itu gagal dimuat.
//
// Konvensi pose T model VRM 0.x (menghadap -Z): lengan kiri ke -X, kanan ke +X,
// telapak menghadap -Y, ibu jari ke depan (-Z). Semua tulang berotasi nol di pose T.
import * as THREE from 'three';

export const FINGER_NAMES = ['Index', 'Middle', 'Ring', 'Little'];
const FINGER_JOINTS = ['Proximal', 'Intermediate', 'Distal'];
const THUMB_JOINTS = ['Metacarpal', 'Proximal', 'Distal'];

// ═══════════════════════════════════════════════════════════════
// ORIENTASI TANGAN & IK
// ═══════════════════════════════════════════════════════════════
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** Rotasi yang membawa sumbu lengan pose T (∓X) ke `dir` dan punggung (+Y) ke `up`. */
function aim(side, dir, up, out) {
  _x.copy(dir).normalize();
  if (side === 'left') _x.negate();
  _y.copy(up).addScaledVector(_x, -up.dot(_x)).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

const _back = new THREE.Vector3();
/**
 * Orientasi tangan dari dua arah yang mudah dibayangkan.
 * @param {'left'|'right'} side
 * @param {THREE.Vector3} fingers arah jari
 * @param {THREE.Vector3} palm    arah yang dihadapi telapak
 */
export function handQuat(side, fingers, palm, out = new THREE.Quaternion()) {
  return aim(side, fingers, _back.copy(palm).negate(), out);
}

const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3();
const _e = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
const _w = new THREE.Vector3(), _h = new THREE.Vector3(), _c = new THREE.Vector3();
/** Bagian puntiran tangan yang dipikul lengan bawah (sisanya di pergelangan). */
const FOREARM_TWIST = 0.7;

/**
 * IK dua ruas. Semua masukan dalam satu ruang yang sama.
 * @param {'left'|'right'} side
 * @param {THREE.Vector3} shoulder
 * @param {number} lu panjang lengan atas   @param {number} lf panjang lengan bawah
 * @param {THREE.Vector3} wrist   titik pergelangan yang dituju
 * @param {THREE.Quaternion} hand orientasi tangan (lihat handQuat)
 * @param {THREE.Vector3} pole    arah tekukan siku
 * @param {{upper:THREE.Quaternion, fore:THREE.Quaternion}} out orientasi lengan atas & bawah
 * @returns {number} jarak yang tidak terjangkau (0 = pergelangan tepat di tujuan)
 */
export function solveArm(side, shoulder, lu, lf, wrist, hand, pole, out) {
  _d.subVectors(wrist, shoulder);
  const want = _d.length() || 1e-6;
  const L = THREE.MathUtils.clamp(want, Math.abs(lu - lf) + 0.01, (lu + lf) * 0.998);
  _d.divideScalar(want);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_p.lengthSq() < 1e-8) _p.set(0, -1, 0).addScaledVector(_d, _d.y);
  _p.normalize();
  const a = (lu * lu + L * L - lf * lf) / (2 * L);
  const h = Math.sqrt(Math.max(0, lu * lu - a * a));
  _e.copy(_d).multiplyScalar(a).addScaledVector(_p, h);    // siku, relatif terhadap bahu
  _w.copy(_d).multiplyScalar(L);                           // pergelangan, relatif terhadap bahu
  _u.copy(_e).normalize();
  _f.subVectors(_w, _e).normalize();
  // Sumbu engsel siku pada pose T = Y (kiri -Y, kanan +Y)
  _n.crossVectors(_p, _d).normalize();
  if (side === 'left') _n.negate();
  aim(side, _u, _n, out.upper);
  // Lengan bawah ikut memuntir ke arah punggung tangan → pergelangan tidak terpelintir
  _h.set(0, 1, 0).applyQuaternion(hand);
  _h.addScaledVector(_f, -_h.dot(_f));
  let twist = 0;
  if (_h.lengthSq() > 1e-6) {
    _h.normalize();
    twist = Math.atan2(_c.crossVectors(_n, _h).dot(_f), _n.dot(_h));
  }
  _n.applyAxisAngle(_f, twist * FOREARM_TWIST);
  aim(side, _f, _n, out.fore);
  return Math.abs(want - L);
}

// ═══════════════════════════════════════════════════════════════
// BENTUK JARI
// ═══════════════════════════════════════════════════════════════
// curl   : tekukan [pangkal, tengah, ujung] (rad) untuk telunjuk, tengah, manis, kelingking
// spread : bukaan ke arah ibu jari (rad)
// thumb  : rotasi Euler [x, y, z] ketiga ruas ibu jari, ditulis untuk tangan KIRI
//          (y+ = merapat ke telunjuk, z+ = turun ke telapak); kanan dicerminkan
export const makeShape = (curl, spread, thumb) => new Float32Array([...curl.flat(), ...spread, ...thumb.flat()]);
const SHAPE_LEN = 12 + 4 + 9;
export const SHAPES = {
  datar: new Float32Array(SHAPE_LEN),
  santai: makeShape(
    [[0.22, 0.38, 0.22], [0.3, 0.46, 0.26], [0.38, 0.52, 0.3], [0.44, 0.56, 0.32]],
    [0.05, 0, -0.04, -0.09], [[0, 0.1, 0.25], [0, 0.15, 0], [0, 0.2, 0]]),
  terbuka: makeShape(
    [[0.02, 0.16, 0.1], [0.06, 0.18, 0.12], [0.1, 0.22, 0.14], [0.14, 0.26, 0.16]],
    [0.1, 0.02, -0.07, -0.17], [[0, -0.05, 0.15], [0, 0.05, 0], [0, 0.1, 0]]),
  genggam: makeShape(
    [[1.0, 1.35, 0.7], [1.1, 1.4, 0.75], [1.15, 1.4, 0.75], [1.2, 1.35, 0.75]],
    [0.03, 0, -0.03, -0.06], [[0, 0.1, 0.75], [0, 0.45, 0.1], [0, 0.6, 0]]),
  /** Menjepit kertas: ibu jari di muka, empat jari menopang di baliknya (dicari numerik). */
  jepit: makeShape(
    [[0.37, 0.42, 0.15], [0.42, 0.47, 0.15], [0.47, 0.49, 0.2], [0.52, 0.52, 0.2]],
    [0.06, 0.01, -0.04, -0.09], [[-0.59, 0.06, 0.41], [0, 0.66, -0.19], [0, 0.41, 0]]),
};

const _eu = new THREE.Euler(), _q = new THREE.Quaternion();
/** Terapkan bentuk jari; w < 1 → dicampur dari jari lurus (pose T). */
export function applyShape(arm, s, w = 1) {
  const m = arm.side === 'left' ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const node = arm.fingers[i][j];
      if (!node) continue;
      node.quaternion.setFromEuler(_eu.set(0, j === 0 ? -m * s[12 + i] * w : 0, m * s[i * 3 + j] * w, 'YXZ'));
    }
  }
  for (let j = 0; j < 3; j++) {
    const node = arm.thumb[j];
    if (!node) continue;
    const k = 16 + j * 3;
    node.quaternion.setFromEuler(_eu.set(s[k] * w, m * s[k + 1] * w, m * s[k + 2] * w, 'YXZ'));
  }
}

// ═══════════════════════════════════════════════════════════════
// LENGAN PADA TUBUH VRM (Mika & Cuking)
// ═══════════════════════════════════════════════════════════════
/** Simpul lengan satu sisi dari rangka "normalized" three-vrm. */
export function bodyArm(vrm, side) {
  const g = n => vrm.humanoid.getNormalizedBoneNode(side + n);
  const arm = {
    side, root: vrm.scene,
    upper: g('UpperArm'), lower: g('LowerArm'), hand: g('Hand'),
    fingers: FINGER_NAMES.map(f => FINGER_JOINTS.map(j => g(f + j))),
    thumb: THUMB_JOINTS.map(j => g('Thumb' + j)),
    posed: false, miss: 0,
  };
  return arm.upper && arm.lower && arm.hand ? arm : null;
}

const _sol = { upper: new THREE.Quaternion(), fore: new THREE.Quaternion() };
const _pq = new THREE.Quaternion(), _s = new THREE.Vector3();
/**
 * Bawa tangan tubuh ke titik dunia `wrist` dengan orientasi `hand`.
 * w = 0…1 dicampur dari pose animasi. Panggil setelah animator, sebelum vrm.update().
 */
export function reachBodyArm(arm, wrist, hand, pole, fingerShape, w) {
  if (w <= 0) {
    if (arm.posed) { applyShape(arm, SHAPES.datar); arm.posed = false; }
    return;
  }
  arm.posed = true;
  const parent = arm.upper.parent;
  parent.updateWorldMatrix(true, false);
  parent.getWorldQuaternion(_pq);
  _s.copy(arm.upper.position).applyMatrix4(parent.matrixWorld);
  const k = arm.root.scale.x;
  arm.miss = solveArm(arm.side, _s, arm.lower.position.length() * k, arm.hand.position.length() * k, wrist, hand, pole, _sol);
  arm.upper.quaternion.slerp(_q.copy(_pq).invert().multiply(_sol.upper), w);
  arm.lower.quaternion.slerp(_q.copy(_sol.upper).invert().multiply(_sol.fore), w);
  arm.hand.quaternion.slerp(_q.copy(_sol.fore).invert().multiply(hand), w);
  applyShape(arm, fingerShape, w);
}

// ═══════════════════════════════════════════════════════════════
// LENGAN LEPAS UNTUK KAMERA ORANG PERTAMA
// ═══════════════════════════════════════════════════════════════
/**
 * Gerakkan lengan lepas (hasil extractArm / simpleArm) di ruang induknya.
 * Bahu bergeser bila tujuan di luar jangkauan, jadi tangan selalu tepat di tempatnya.
 */
export function reachLooseArm(arm, shoulder, wrist, hand, pole, fingerShape) {
  const lu = arm.lu * arm.scale, lf = arm.lf * arm.scale;
  _s.subVectors(wrist, shoulder);
  const over = _s.length() - (lu + lf) * 0.985;
  _s.normalize().multiplyScalar(Math.max(0, over)).add(shoulder);
  solveArm(arm.side, _s, lu, lf, wrist, hand, pole, _sol);
  arm.upper.position.copy(_s).divideScalar(arm.scale);
  arm.upper.quaternion.copy(_sol.upper);
  arm.lower.quaternion.copy(_sol.upper).invert().multiply(_sol.fore);
  arm.hand.quaternion.copy(_sol.fore).invert().multiply(hand);
  applyShape(arm, fingerShape);
}

// Tangan sedekat ini mengisi banyak piksel: kulit putihnya melewati ambang bloom dan
// berpendar. Salinan material sedikit diredam; teksturnya tetap milik model.
const NEAR_DIM = { color: 0.66, shadeColorFactor: 0.52 };
const nearMats = new Map();
function nearMaterial(m) {
  if (!nearMats.has(m)) {
    const c = m.clone();
    c.name = m.name;
    for (const key in NEAR_DIM) if (c[key] && c[key].isColor) c[key].multiplyScalar(NEAR_DIM[key]);
    nearMats.set(m, c);
  }
  return nearMats.get(m);
}

/**
 * Potong lengan dari mesh tubuh VRM menjadi mesh sendiri dengan tulang salinan.
 * Teksturnya dipakai bersama → jaket & sarung tangan selalu sama dengan tubuhnya.
 * Panggil saat model masih pose T (sebelum animator pertama kali berjalan).
 */
export function extractArm(vrm, side, scale) {
  const raw = n => vrm.humanoid.getRawBoneNode(side + n);
  const src = raw('UpperArm');
  if (!src || !raw('LowerArm') || !raw('Hand')) return null;
  const copy = new Map();
  const cloneBone = b => {
    const c = new THREE.Bone();
    c.name = `vm_${b.name}`;
    c.position.copy(b.position);
    copy.set(b, c);
    for (const ch of b.children) if (ch.isBone) c.add(cloneBone(ch));
    return c;
  };
  const group = new THREE.Group();
  const upper = cloneBone(src);
  group.scale.setScalar(scale);
  group.add(upper);

  let triangles = 0;
  vrm.scene.traverse(o => {
    if (!o.isSkinnedMesh || !o.geometry.index) return;
    const g = o.geometry, idx = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const bones = o.skeleton.bones, inArm = bones.map(b => copy.has(b));
    if (!inArm.includes(true)) return;
    const at = (attr, v, c) => attr.getComponent(v, c);
    const mine = v => { let s = 0; for (let c = 0; c < 4; c++) if (inArm[at(si, v, c)]) s += at(sw, v, c); return s >= 0.5; };
    const remap = new Map(), index = [];
    for (let i = 0; i < idx.count; i += 3) {
      const tri = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      if (!tri.every(mine)) continue;
      for (const v of tri) { if (!remap.has(v)) remap.set(v, remap.size); index.push(remap.get(v)); }
    }
    if (!index.length) return;

    const used = [], slot = new Map(); // tulang sumber → indeks tulang salinan
    const slotOf = b => {
      const key = inArm[b] ? b : bones.indexOf(src); // bobot bahu/dada dialihkan ke lengan atas
      if (!slot.has(key)) { slot.set(key, used.length); used.push(key); }
      return slot.get(key);
    };
    const geo = new THREE.BufferGeometry();
    const take = (name, n) => {
      const a = g.attributes[name], arr = new Float32Array(remap.size * n);
      for (const [v, k] of remap) for (let c = 0; c < n; c++) arr[k * n + c] = at(a, v, c);
      geo.setAttribute(name, new THREE.BufferAttribute(arr, n));
    };
    take('position', 3); take('normal', 3); take('uv', 2); take('skinWeight', 4);
    const skin = new Uint16Array(remap.size * 4);
    for (const [v, k] of remap) for (let c = 0; c < 4; c++) skin[k * 4 + c] = at(sw, v, c) > 0 ? slotOf(at(si, v, c)) : 0;
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
    geo.setIndex(index);
    if (Array.isArray(o.material)) o.material.forEach((_, i) => geo.addGroup(0, index.length, i));

    const mesh = new THREE.SkinnedMesh(geo, Array.isArray(o.material) ? o.material.map(nearMaterial) : nearMaterial(o.material));
    mesh.name = `lengan-${side}`;
    group.add(mesh);
    mesh.bind(new THREE.Skeleton(used.map(b => copy.get(bones[b])), used.map(b => o.skeleton.boneInverses[b].clone())), o.bindMatrix);
    triangles += index.length / 3;
  });
  if (!triangles) return null;
  finish(group);
  const node = n => copy.get(raw(n)) || null;
  return {
    side, group, scale, real: true, triangles,
    upper, lower: node('LowerArm'), hand: node('Hand'),
    fingers: FINGER_NAMES.map(f => FINGER_JOINTS.map(j => node(f + j))),
    thumb: THUMB_JOINTS.map(j => node('Thumb' + j)),
    lu: raw('LowerArm').position.length(), lf: raw('Hand').position.length(),
  };
}

function finish(group) {
  group.traverse(o => { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 2; });
}

/**
 * Lengan sederhana (tanpa model Cuking): ukuran & sendinya sama dengan model,
 * bentuknya dari elipsoid dan kapsul yang saling menyambung.
 * @param {{skin:THREE.Material, glove:THREE.Material, sleeve:THREE.Material, cuff:THREE.Material}} mats
 */
export function simpleArm(side, mats) {
  const s = side === 'left' ? -1 : 1; // lengan kiri ke -X
  const group = new THREE.Group();
  const joint = (parent, x, y, z) => { const n = new THREE.Group(); n.position.set(s * x, y, z); parent.add(n); return n; };
  const blob = (parent, mat, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat);
    m.position.set(s * x, y, z); m.scale.set(rx, ry, rz); parent.add(m);
  };
  const tube = (parent, mat, r0, r1, x0, x1, seg = 16) => {
    const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, seg, 1);
    g.rotateZ(-s * Math.PI / 2);
    g.translate(s * (x0 + x1) / 2, 0, 0);
    parent.add(new THREE.Mesh(g, mat));
  };
  /** Ruas jari: kapsul dari sendi ini ke sendi berikutnya (vektor x, y, z). */
  const segment = (parent, mat, r, x, y, z) => {
    const v = new THREE.Vector3(s * x, y, z), len = v.length();
    const g = new THREE.CapsuleGeometry(r, len, 5, 12);
    g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, mat);
    m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, v.normalize());
    parent.add(m);
  };

  const upper = joint(group, 0, 0, 0);
  tube(upper, mats.sleeve, 0.056, 0.05, -0.02, 0.24);
  const lower = joint(upper, 0.24, 0, 0);
  blob(lower, mats.sleeve, 0, 0, 0, 0.05, 0.05, 0.05);
  tube(lower, mats.sleeve, 0.05, 0.039, 0, 0.225);
  tube(lower, mats.cuff, 0.041, 0.04, 0.222, 0.25);
  const hand = joint(lower, 0.264, 0, 0);
  blob(hand, mats.glove, -0.004, 0, 0, 0.034, 0.021, 0.027);          // pergelangan
  blob(hand, mats.glove, 0.042, 0.004, 0.004, 0.05, 0.0165, 0.041);   // punggung & telapak
  blob(hand, mats.glove, 0.026, -0.006, -0.019, 0.032, 0.016, 0.02);  // pangkal ibu jari

  // Sendi jari mengikuti kerangka model: [x, y, z pangkal], panjang tiga ruas, jari-jari
  const F = [
    [0.072, 0.006, -0.026, 0.037, 0.023, 0.019, 0.0088],
    [0.074, 0.007, -0.007, 0.041, 0.025, 0.02, 0.0092],
    [0.073, 0.006, 0.012, 0.038, 0.022, 0.019, 0.0088],
    [0.067, 0.004, 0.03, 0.032, 0.019, 0.016, 0.0078],
  ];
  const fingers = F.map(([x, y, z, a, b, c, r]) => {
    const j0 = joint(hand, x, y, z);
    blob(j0, mats.glove, 0, 0, 0, r * 1.35, r * 1.3, r * 1.25);        // buku jari
    segment(j0, mats.skin, r, a, 0, 0);
    tube(j0, mats.glove, r * 1.16, r * 1.14, 0, a * 0.42, 14);         // sarung tangan tanpa jari
    const j1 = joint(j0, a, 0, 0);
    segment(j1, mats.skin, r * 0.94, b, 0, 0);
    const j2 = joint(j1, b, 0, 0);
    segment(j2, mats.skin, r * 0.88, c * 0.55, 0, 0);
    return [j0, j1, j2];
  });
  const t0 = joint(hand, 0.012, -0.008, -0.018);
  segment(t0, mats.glove, 0.0135, 0.034, -0.002, -0.026);
  const t1 = joint(t0, 0.036, -0.002, -0.029);
  segment(t1, mats.skin, 0.0102, 0.024, -0.001, -0.018);
  const t2 = joint(t1, 0.025, -0.001, -0.02);
  segment(t2, mats.skin, 0.0094, 0.013, 0, -0.01);

  finish(group);
  return { side, group, scale: 1, real: false, upper, lower, hand, fingers, thumb: [t0, t1, t2], lu: 0.24, lf: 0.264 };
}
