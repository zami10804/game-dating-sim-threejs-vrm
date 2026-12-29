// src/students.js — Siswa lain di kelas yang masih berkegiatan
// ─────────────────────────────────────────────────────────────────────────────
// Model: 14 avatar sampel VRoid Studio (AvatarSample_G … _Z, © pixiv VRoid Project —
// lihat README "Model karakter"), sumbernya di model-source/, dikompres ke
// public/models/siswa/ (tekstur WebP ≤ 512 px + geometri meshopt, ±2 MB per model).
// AvatarSample_A sengaja tidak dipakai: itu tokoh yang sama dengan Rara (rara.js).
//   XI-A  piket: menyapu, menghapus papan, mengobrol, mengawasi sambil bersedekap
//   XI-C  rapat OSIS: ketua berdiri di depan, empat anggota duduk (satu mencatat)
//   XI-E  ekskul musik: gitaris, penyanyi, tiga penonton (bergoyang, bertepuk tangan)
// Dimuat BERTAHAP: satu model sekali muat, hanya untuk kelas yang sedang berkegiatan,
// dan baru setelah Mika & Cuking siap (main.js → enableStudentLoading) — layar loading
// tidak bertambah lama. Tampil mengikuti jadwal kegiatan kelas (world.js →
// setStudentsActive). Bisa disapa (tombol E) — sapaan pendek.
//
// Hemat GPU/CPU: siswa sebuah kelas hanya digambar & digerakkan bila kamera di dalam
// kelas itu atau di lorong dekat kelasnya (jendela & pintu lorong). Tingkat detail menurut
// jarak kamera: < 4 m garis luar (outline MToon) + bayangan + rambut/rok (spring bone),
// < 6.5 m rambut/rok saja, lebih jauh polos. Garis luar & bayangan masing-masing
// menggambar ulang seluruh model, jadi keduanya hanya untuk siswa yang benar-benar dekat.
//
// Gerak dibuat lewat kode (animator.js — bukan motion capture). Pose animator.js
// ditulis untuk VRM 0.x yang menghadap −Z; avatar sampel ini VRM 1.0 (menghadap +Z),
// jadi tiap kuaternion tulang dicerminkan terhadap sumbu Y: (x, y, z, w) → (−x, y, −z, w).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Animator, CLIPS, ARM_DOWN, PI } from './animator.js';
import { scene, camera, renderer, getGraphicsLevel } from './scene.js';
import { BLOCKS, blockAt } from './floorplan.js';
import { CLASS_LAYOUT, classChair } from './environment.js';
import { withPipelineTarget } from './post.js';
import { L } from './i18n.js';

const MODEL_DIR = './models/siswa/';
/** Tinggi pinggul saat duduk (dudukan kursi 0.47 m + bantalan paha) — sama dengan Mika. */
const SEAT_HIP_Y = 0.55;
/** Tinggi mata ≈ 0.93 × tinggi badan (proporsi model VRoid). */
const EYE_RATIO = 0.93;
/** Jarak tingkat detail (m): [garis luar + bayangan, spring bone]; grafis rendah lebih pendek. */
const LOD_DIST = [4, 6.5], LOD_DIST_LOW = [2.5, 4];
/** Dari lorong, kelas dianggap terlihat (lewat jendela/pintu lorong) bila pusatnya sedekat ini di sumbu lorong. */
const CORRIDOR_SEE_DZ = 12;
/** Map ketua OSIS: jarak bidang map di depan pusat badan, jarak bebas lengan, setengah lebar. */
const MAP_FP = 0.16, MAP_CLR = 0.07, MAP_HW = 0.11;

// ── Penghuni tiap kelas (koordinat LOKAL kelas: papan di −Z, pintu di +X) ──
// m = huruf avatar (public/models/siswa/<m>.vrm), h = tinggi badan (m),
// at = titik berdiri / pusat dudukan kursi, rot = arah hadap (0 → +Z lokal).
// Kursi: kolom meja 0..3, −1 kursi kiri / +1 kursi kanan, baris 0..3 (environment.js).
const seat = (pair, side, row) => { const c = classChair(pair, side, row); return [c.x, c.z]; };
const AISLE_L = (CLASS_LAYOUT.pairs[0] + CLASS_LAYOUT.pairs[1]) / 2; // lorong antar-kolom kiri
const ROSTER = {
  'XI-A': [ // piket, berkumpul di belakang kelas + satu menghapus papan
    { m: 'x', girl: false, h: 1.68, pose: 'stand', act: 'sweep', at: [-0.7, 5.15], rot: -PI / 2 },
    { m: 'w', girl: true,  h: 1.54, pose: 'stand', act: 'talk',  at: [0.6, 4.1],   rot: -1.49 },
    { m: 'm', girl: true,  h: 1.56, pose: 'stand', act: 'wipe',  at: [-0.4, -6.25], rot: PI },
    { m: 't', girl: false, h: 1.70, pose: 'stand', act: 'cross', at: [-1.9, 4.3],  rot: 0.95 },
  ],
  'XI-C': [ // rapat OSIS — ketua di depan menghadap anggota, anggota duduk menghadap papan
    { m: 'y', girl: true,  h: 1.57, pose: 'stand', act: 'present', at: [0.6, -5.3], rot: 0 },
    { m: 'z', girl: false, h: 1.68, pose: 'sit', at: seat(2, -1, 1), rot: PI },
    { m: 'o', girl: true,  h: 1.52, pose: 'sit', at: seat(1, 1, 1),  rot: PI },
    { m: 'p', girl: false, h: 1.66, pose: 'sit', at: seat(1, -1, 1), rot: PI },
    { m: 'v', girl: false, h: 1.69, pose: 'sit', act: 'write', at: seat(2, -1, 2), rot: PI },
  ],
  'XI-E': [ // ekskul musik — penyanyi berdiri di lorong antarmeja menghadap penonton
    { m: 'g', girl: false, h: 1.64, pose: 'sit', act: 'guitar', at: seat(1, -1, 2), rot: PI },
    { m: 'k', girl: true,  h: 1.56, pose: 'sit', act: 'sway',   at: seat(1, 1, 2),  rot: PI },
    { m: 's', girl: true,  h: 1.53, pose: 'sit', at: seat(2, -1, 2), rot: PI },
    { m: 'l', girl: false, h: 1.67, pose: 'sit', act: 'clap',   at: seat(2, 1, 2),  rot: PI },
    { m: 'r', girl: true,  h: 1.55, pose: 'stand', act: 'sing', at: [AISLE_L, -0.35], rot: 0.93 },
  ],
};
const GREET = {
  'XI-A': [L('"Piket dulu, Cuking! Mau bantu nyapu?" — anak XI-A', '"Cleaning duty first, Cuking! Wanna help sweep?" — an XI-A student'),
    L('"Sebentar lagi beres, kok." — anak XI-A', '"Almost done here." — an XI-A student')],
  'XI-C': [L('"Ssst, lagi rapat OSIS." — anggota OSIS', '"Shh, council meeting in progress." — a council member'),
    L('"Nyari Mika? Tadi dia lewat sini sambil senyum-senyum sendiri." — anggota OSIS', '"Looking for Mika? She walked by earlier, smiling to herself." — a council member')],
  'XI-E': [L('"Mau request lagu? Jangan yang galau, ya." — anak ekskul musik', '"Got a song request? Nothing too sad, okay?" — a music club kid'),
    L('"Latihan buat pensi kenaikan kelas!" — anak ekskul musik', '"Practising for the end-of-year show!" — a music club kid')],
};

// ── Pose kegiatan (konvensi animator.js / VRM 0.x — lihat kepala animator.js) ──
function setB(p, n, x, y, z) { const a = p.b[n]; a[0] = x; a[1] = y; a[2] = z; a[3] = 'XYZ'; }
function addB(p, n, x, y, z) { const a = p.b[n]; a[0] += x; a[1] += y; a[2] += z; }
const ACTS = {
  idle() {},
  /** Mengobrol: tangan kanan bergerak menjelaskan, kepala mengangguk. */
  talk(p, t) {
    const g = Math.sin(t * 1.3);
    setB(p, 'rightUpperArm', 0.4, 0.15, -ARM_DOWN + 0.08);
    setB(p, 'rightLowerArm', 0, 1.25 + 0.25 * g, 0);
    addB(p, 'head', 0.05 * Math.sin(t * 2.2), 0.12 * Math.sin(t * 0.5), 0);
  },
  /**
   * Ketua OSIS: mendekap map di depan dada — lengan bawah kiri melintang DI DEPAN map,
   * telapak menempel di permukaannya — sementara tangan kanan menjelaskan.
   */
  present(p, t) {
    setB(p, 'leftUpperArm', 0.8, -1.3, ARM_DOWN - 0.01);
    setB(p, 'leftLowerArm', 0, -1.2, 0);
    setB(p, 'leftHand', 0, 0, -0.5);
    const g = Math.sin(t * 0.9);
    setB(p, 'rightUpperArm', 0.55 + 0.25 * Math.max(0, g), 0.2, -ARM_DOWN + 0.35); // siku agak keluar: lengan bawah tidak memotong map
    setB(p, 'rightLowerArm', 0, 0.9 + 0.3 * Math.sin(t * 1.7), 0);
    addB(p, 'head', 0.04 * Math.sin(t * 2.1), 0.25 * Math.sin(t * 0.35), 0);
  },
  /** Bersedekap mengawasi teman piket, berat badan di satu kaki. */
  cross(p, t) {
    setB(p, 'leftUpperArm', 0.32, -1.0, PI / 2 - 0.12);
    setB(p, 'leftLowerArm', 0, -1.72, 0);
    setB(p, 'rightUpperArm', 0.3, 1.0, -(PI / 2 - 0.12));
    setB(p, 'rightLowerArm', 0, 1.58, 0);
    addB(p, 'hips', 0, 0, 0.04);
    addB(p, 'head', -0.04, 0.15 * Math.sin(t * 0.4), 0.05);
  },
  /** Menyapu: kedua tangan di gagang, badan berayun kiri-kanan. */
  sweep(p, t) {
    const s = Math.sin(t * 2.4);
    setB(p, 'rightUpperArm', 0.35, 0, -ARM_DOWN);
    setB(p, 'rightLowerArm', 0, 0.55, 0);
    setB(p, 'leftUpperArm', 0.6, -0.55, PI / 2 + 0.15);
    setB(p, 'leftLowerArm', 0, -1.15, 0);
    addB(p, 'spine', -0.12, 0.22 * s, 0);
    addB(p, 'hips', 0, -0.06 * s, 0);
    addB(p, 'head', -0.25, -0.1 * s, 0);
  },
  /** Menghapus papan tulis: lengan kanan terangkat, gerakan memutar. */
  wipe(p, t) {
    setB(p, 'rightUpperArm', 2.35 + 0.12 * Math.sin(t * 3), 0, -PI / 2 + 0.22 * Math.cos(t * 3));
    setB(p, 'rightLowerArm', 0, 0.3, 0);
    addB(p, 'head', 0.18, 0, 0);
    addB(p, 'spine', 0.03, 0, 0.03 * Math.cos(t * 3));
  },
  /** Mencatat notulen di meja. */
  write(p, t) {
    addB(p, 'spine', -0.2, 0, 0);
    addB(p, 'head', -0.32, 0.05 * Math.sin(t * 0.6), 0);
    setB(p, 'rightUpperArm', 0.85, 0, -ARM_DOWN);
    setB(p, 'rightLowerArm', 0, 0.95 + 0.05 * Math.sin(t * 7), 0);
    setB(p, 'leftUpperArm', 0.75, 0, ARM_DOWN);
    setB(p, 'leftLowerArm', 0, -1.1, 0);
  },
  /** Bermain gitar: tangan kiri di leher gitar, tangan kanan memetik. */
  guitar(p, t) {
    setB(p, 'leftUpperArm', 0.75, -0.2, PI / 2.6);
    setB(p, 'leftLowerArm', 0, -0.95, 0);
    setB(p, 'rightUpperArm', 0.3, 0.1, -ARM_DOWN);
    setB(p, 'rightLowerArm', 0, 1.05 + 0.16 * Math.sin(t * 7), 0);
    addB(p, 'head', -0.18, 0.08 * Math.sin(t * 1.2), 0.08);
  },
  /** Penonton: bergoyang mengikuti lagu. */
  sway(p, t) {
    addB(p, 'spine', 0, 0, 0.06 * Math.sin(t * 2));
    addB(p, 'head', 0.03 * Math.sin(t * 4), 0, 0.08 * Math.sin(t * 2 + 0.6));
  },
  /** Penonton: bertepuk tangan mengikuti irama. */
  clap(p, t) {
    const c = Math.max(0, Math.sin(t * 8));
    setB(p, 'leftUpperArm', 0.85, -0.45 - 0.12 * c, PI / 2 + 0.05);
    setB(p, 'leftLowerArm', 0, -1.25, 0);
    setB(p, 'rightUpperArm', 0.85, 0.45 + 0.12 * c, -(PI / 2 + 0.05));
    setB(p, 'rightLowerArm', 0, 1.25, 0);
    addB(p, 'head', 0.03 * Math.sin(t * 4), 0, 0);
  },
  /** Penyanyi: mikrofon di tangan kanan dekat mulut, tangan kiri ikut bergerak. */
  sing(p, t) {
    setB(p, 'rightUpperArm', 0.45, 0.35, -ARM_DOWN);
    setB(p, 'rightLowerArm', 0, 2.15, 0);
    setB(p, 'leftUpperArm', 0.4, 0, ARM_DOWN - 0.3 - 0.2 * Math.sin(t * 1.6));
    setB(p, 'leftLowerArm', 0, -0.7, 0);
    addB(p, 'hips', 0, 0.06 * Math.sin(t * 2), 0.03 * Math.sin(t * 2));
    addB(p, 'head', 0.06 + 0.04 * Math.sin(t * 4), 0, 0.06 * Math.sin(t * 2));
  },
};
// Satu klip "siswa" di animator: napas berdiri/duduk bawaan + pose kegiatan di atasnya
CLIPS.siswa = (p, t, ctx) => {
  (ctx.sit ? CLIPS.idleSit : CLIPS.idleStand)(p, t);
  (ACTS[ctx.act] || ACTS.idle)(p, t);
};

// ── Properti sederhana (mengikuti posisi tangan tiap frame) ──
const propMat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
function makeProp(act) {
  const g = new THREE.Group();
  if (act === 'sweep') { // sapu ijuk: gagang +Y dari ujung bawah (0) ke atas
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.15, 8), propMat(0x9c7a4e));
    stick.position.y = 0.575 + 0.12;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.24, 10), propMat(0xc9a25a, 0.95));
    head.position.y = 0.12;
    g.add(stick, head);
  } else if (act === 'wipe') { // penghapus papan
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.06), propMat(0x3a3a44)));
  } else if (act === 'guitar') { // badan gitar di pangkuan, leher ke arah +X
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 18), propMat(0x8a5a30, 0.5));
    body.rotation.x = PI / 2; body.scale.set(1, 1, 1.2);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.025), propMat(0x4a3020, 0.6));
    neck.position.x = 0.38;
    g.add(body, neck);
  } else if (act === 'sing') { // mikrofon
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.17, 10), propMat(0x222226, 0.35));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), propMat(0x9a9aa2, 0.4));
    ball.position.y = 0.1;
    g.add(mic, ball);
  } else if (act === 'present') { // map rapat, didekap di depan dada
    g.add(new THREE.Mesh(new THREE.BoxGeometry(MAP_HW * 2, 0.29, 0.012), propMat(0x2f5d8a)));
  } else return null;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.visible = false;
  scene.add(g);
  return g;
}

const rooms = {}; // nama → { group, list:[st], greet, requested }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _o = new THREE.Vector3(), _fwd = new THREE.Vector3(), _side = new THREE.Vector3();
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _xAxis = new THREE.Vector3(1, 0, 0);
/** Bangun tempat penghuni sebuah kelas di dalam grup ruangannya (dipanggil world.js). */
export function addStudents(name, roomGroup) {
  const cfgs = ROSTER[name];
  if (!cfgs) return;
  const group = new THREE.Group();
  group.name = `siswa-${name}`;
  group.visible = false;
  const list = cfgs.map((cfg, i) => {
    const g = new THREE.Group(); // penampung: model VRM masuk ke sini setelah dimuat
    g.position.set(cfg.at[0], 0, cfg.at[1]);
    g.rotation.y = cfg.rot;
    group.add(g);
    return { g, cfg, room: name, vrm: null, anim: null, prop: null, failed: false,
      phase: (i * 1.7 + name.charCodeAt(3) * 0.9) % 6.28, look: 0, blinkT: 0, nextBlink: 1.5 + i * 0.7, baseY: 0,
      lod: -1, outlines: [], meshes: [] };
  });
  roomGroup.add(group);
  const blk = BLOCKS.find(b => b.id === name);
  rooms[name] = { group, list, greet: 0, requested: false, seen: true,
    cx: blk ? (blk.x0 + blk.x1) / 2 : 0, cz: blk ? (blk.z0 + blk.z1) / 2 : 0 };
}

// ── Pemuatan bertahap ─────────────────────────────────────────────
let _loader = null, _enabled = false, _busy = false;
const _queue = [];
/** Dipanggil main.js setelah Mika & Cuking selesai dimuat. */
export function enableStudentLoading() { _enabled = true; pump(); }
function request(name) {
  const r = rooms[name];
  if (!r || r.requested) return;
  r.requested = true;
  _queue.push(...r.list);
  pump();
}
/** Grafis adaptif (perf.js) tidak mengukur FPS selama model dimuat & shader-nya di-compile. */
const holdPerf = s => window.dispatchEvent(new CustomEvent('game:perf-hold', { detail: s }));
function pump() {
  if (!_enabled || _busy || !_queue.length) return;
  const st = _queue.shift();
  _busy = true;
  holdPerf(3);
  if (!_loader) {
    _loader = new GLTFLoader();
    _loader.setMeshoptDecoder(MeshoptDecoder); // geometri dikompres meshopt (model-source/meshopt-vrm.mjs)
    _loader.register(parser => new VRMLoaderPlugin(parser));
  }
  _loader.load(`${MODEL_DIR}${st.cfg.m}.vrm`, gltf => {
    try { setupStudent(st, gltf); } catch (e) { st.failed = true; console.warn('Siswa gagal disiapkan:', st.cfg.m, e); }
    holdPerf(2.5);
    _busy = false; pump();
  }, undefined, err => {
    st.failed = true; console.warn('Model siswa gagal dimuat (kelas tetap bisa dimasuki):', st.cfg.m, err);
    _busy = false; pump();
  });
}

const MIRROR = { post: (n, q) => { q.x = -q.x; q.z = -q.z; } };
function setupStudent(st, gltf) {
  const v = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  // Skala dari tinggi mata (rambut tinggi/aksesori kepala tidak ikut terhitung)
  v.scene.updateMatrixWorld(true);
  const eye = v.humanoid.getRawBoneNode('leftEye') || v.humanoid.getRawBoneNode('head');
  eye.getWorldPosition(_v);
  const s = (st.cfg.h * EYE_RATIO) / (_v.y || 1.5);
  v.scene.scale.setScalar(s);
  const sit = st.cfg.pose === 'sit';
  if (sit) {
    v.humanoid.getRawBoneNode('hips').getWorldPosition(_v2); // sudah termasuk skala di atas
    st.baseY = SEAT_HIP_Y - _v2.y;
    v.scene.position.z = 0.08; // pinggul sedikit di depan pusat dudukan (seperti Mika)
  }
  v.scene.position.y = st.baseY;
  v.scene.traverse(o => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    st.meshes.push(o);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.isOutline) st.outlines.push(m);
  });
  setLod(st, 0);
  st.anim = new Animator(v, 'siswa');
  st.anim.setClip('siswa', 0, { act: st.cfg.act || 'idle', sit });
  st.anim.t = st.phase;
  st.g.add(v.scene);
  st.vrm = v;
  st.prop = makeProp(st.cfg.act);
  st.anim.update(0, MIRROR);
  v.update(0);
  v.scene.updateMatrixWorld(true);
  // Batas pandang dihitung dari pose kegiatan (+25%) → model di luar layar tidak digambar
  v.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.computeBoundingSphere();
    if (o.boundingSphere) o.boundingSphere.radius *= 1.25;
  });
  if (v.springBoneManager && typeof v.springBoneManager.reset === 'function') v.springBoneManager.reset();
  try { withPipelineTarget(() => renderer.compileAsync(v.scene, camera, scene)).catch(() => {}); } catch (e) { /* abaikan */ }
}

/** Kelas berkegiatan → penghuninya tampil (dan modelnya mulai dimuat bila belum). */
export function setStudentsActive(name, on) {
  const r = rooms[name];
  if (!r) return;
  r.group.visible = !!on;
  if (on) request(name);
}

/** Titik tabrakan (dunia) para siswa yang berdiri di kelas yang aktif. */
export function studentCircles(out) {
  for (const r of Object.values(rooms)) {
    if (!r.group.visible) continue;
    for (const st of r.list) {
      if (st.cfg.pose !== 'stand' || !st.vrm) continue;
      st.g.getWorldPosition(_v);
      out.push({ x: _v.x, z: _v.z, r: 0.26 });
    }
  }
  return out;
}

// ── Pembaruan per frame ────────────────────────────────────────────
/** Tingkat detail: 2 = garis luar + bayangan + spring bone, 1 = spring bone, 0 = polos. */
function setLod(st, lod) {
  if (st.lod === lod) return;
  const springsOn = lod >= 1 && st.lod < 1;
  st.lod = lod;
  const full = lod >= 2;
  for (const m of st.outlines) m.visible = full;
  for (const o of st.meshes) o.castShadow = full;
  if (springsOn && st.vrm && st.vrm.springBoneManager && typeof st.vrm.springBoneManager.reset === 'function') {
    st.vrm.scene.updateMatrixWorld(true);
    st.vrm.springBoneManager.reset(); // rambut tidak "terlempar" setelah lama tidak diperbarui
  }
}
const lodFor = (d, dist) => (d < dist[0] ? 2 : d < dist[1] ? 1 : 0);
/** Kelas terlihat dari kamera? Di dalamnya, atau di lorong dekat jendela/pintunya, atau dari luar gedung. */
function roomSeen(r, name, cam) {
  const b = blockAt(cam.x, cam.z);
  if (b && b.id === name) return true;
  if (!b) return Math.hypot(cam.x - r.cx, cam.z - r.cz) < 16; // halaman: lewat jendela luar
  if (b.kind === 'lorong') return Math.abs(cam.z - r.cz) < CORRIDOR_SEE_DZ;
  return false; // ruangan lain: terhalang dinding
}
let _frozen = false;
const _cam = new THREE.Vector3();
const _player = new THREE.Vector3();
const LOOK_DIST = 2.8;
/** Kepala menoleh ke pemain (dunia → sudut lokal siswa, dibatasi ±0.9 rad). */
function lookTarget(st) {
  st.g.getWorldPosition(_v);
  const dx = _player.x - _v.x, dz = _player.z - _v.z, d = Math.hypot(dx, dz);
  if (d > LOOK_DIST) return 0;
  st.g.getWorldQuaternion(_q);
  const yaw = 2 * Math.atan2(_q.y, _q.w); // rotasi Y penampung di dunia
  let a = Math.atan2(dx, dz) - yaw;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  if (Math.abs(a) > 1.7) return 0; // pemain di belakang
  return Math.max(-0.9, Math.min(0.9, a));
}
const _qLook = new THREE.Quaternion();
function headHook(st) {
  if (!st._hook) st._hook = { post: (n, q) => {
    q.x = -q.x; q.z = -q.z;
    if (n === 'head' && Math.abs(st.look) > 0.001) q.premultiply(_qLook.setFromAxisAngle(_up, st.look));
  } };
  return st._hook;
}
function setExpr(v, name, val) {
  const em = v.expressionManager;
  if (em && em.getExpression(name)) em.setValue(name, val);
}
const TALKERS = new Set(['talk', 'present', 'sing']);
function updateProp(st, t) {
  const p = st.prop;
  if (!p) return;
  const h = st.vrm.humanoid;
  const act = st.cfg.act;
  if (act === 'sweep') {
    // Ujung bawah di lantai depan badan (ikut ayunan), gagang menuju tangan kanan
    _v.set(0.05 - 0.38 * Math.sin(t * 2.4 + 0.25), 0.01, 0.62);
    st.g.localToWorld(_v);
    h.getRawBoneNode('rightHand').getWorldPosition(_v2);
    p.position.copy(_v);
    p.quaternion.setFromUnitVectors(_up, _v3.subVectors(_v2, _v).normalize());
  } else if (act === 'wipe' || act === 'sing') {
    h.getRawBoneNode('rightHand').getWorldPosition(_v);
    const mid = h.getRawBoneNode('rightMiddleProximal');
    if (mid) { mid.getWorldPosition(_v2); _v.lerp(_v2, act === 'sing' ? 1.3 : 1.6); }
    p.position.copy(_v);
    st.g.getWorldQuaternion(p.quaternion);
    if (act === 'sing') p.rotateX(-0.5);
  } else if (act === 'present') {
    // Map tegak sejajar badan, MAP_FP di depan pusat badan (bebas dari dada). Siku lebih dekat
    // ke badan daripada tangan, jadi tepi kiri map diletakkan di titik lengan bawah yang sudah
    // MAP_CLR di depan bidang map → lengan selalu di depan map, tidak pernah menembusnya.
    st.g.getWorldPosition(_o);
    st.g.getWorldQuaternion(p.quaternion);
    _fwd.set(0, 0, 1).applyQuaternion(p.quaternion);
    _side.set(1, 0, 0).applyQuaternion(p.quaternion); // sisi kiri tokoh
    h.getRawBoneNode('leftLowerArm').getWorldPosition(_v).sub(_o);  // siku
    h.getRawBoneNode('leftHand').getWorldPosition(_v2).sub(_o);     // pergelangan
    const ef = _v.dot(_fwd), hf = _v2.dot(_fwd), front = MAP_FP + MAP_CLR;
    const k = ef >= front ? 0 : hf <= ef ? 1 : Math.min(1, (front - ef) / (hf - ef));
    const ex = _v.dot(_side), xc = ex + (_v2.dot(_side) - ex) * k;
    const cx = Math.min(0.05, Math.max(-0.08, xc - MAP_HW - 0.02)); // telapak jatuh di atas map
    p.position.copy(_o).addScaledVector(_side, cx).addScaledVector(_fwd, MAP_FP);
    p.position.y += _v.y + (_v2.y - _v.y) * k - 0.02;
    p.rotateX(-0.05);
  } else if (act === 'guitar') {
    // Badan gitar di pangkuan sisi kanan, leher menuju tangan kiri
    _v.set(-0.1, 0, 0.2);
    h.getRawBoneNode('hips').getWorldPosition(_v2);
    st.g.localToWorld(_v); _v.y = _v2.y + 0.08;
    h.getRawBoneNode('leftHand').getWorldPosition(_v3);
    p.position.copy(_v);
    p.quaternion.setFromUnitVectors(_xAxis, _v3.sub(_v).normalize());
  }
}
/** Animasi: napas, kegiatan, kedip, mulut saat bicara, menoleh ke pemain, rambut/rok. */
export function updateStudents(delta, playerPos) {
  if (_frozen) return;
  if (playerPos) _player.copy(playerPos);
  camera.getWorldPosition(_cam);
  const lodD = getGraphicsLevel() === 'rendah' ? LOD_DIST_LOW : LOD_DIST;
  for (const [name, r] of Object.entries(rooms)) {
    const show = r.group.visible && roomSeen(r, name, _cam);
    r.seen = show;
    for (const st of r.list) {
      if (st.prop) st.prop.visible = show && !!st.vrm;
      st.g.visible = show;
      if (!show || !st.vrm) continue;
      const v = st.vrm;
      st.g.getWorldPosition(_v);
      setLod(st, lodFor(_v.distanceTo(_cam), lodD));
      // Kedip
      st.blinkT += delta;
      if (st.blinkT > st.nextBlink) { st.blinkT = 0; st.nextBlink = 2 + Math.random() * 3; }
      setExpr(v, 'blink', st.blinkT < 0.12 ? 1 : 0);
      // Mulut bergerak saat mengobrol/menjelaskan/bernyanyi (dengan jeda)
      const t = st.anim.t;
      if (TALKERS.has(st.cfg.act)) {
        const speaking = Math.sin(t * 0.7) > -0.3;
        setExpr(v, 'aa', speaking ? (Math.sin(t * (st.cfg.act === 'sing' ? 7 : 11)) * 0.5 + 0.5) * 0.55 : 0);
      }
      st.look += (lookTarget(st) - st.look) * (1 - Math.exp(-4 * delta));
      const y = st.anim.update(delta, headHook(st));
      v.scene.position.y = st.baseY + y;
      if (st.lod >= 1) v.update(delta); // termasuk spring bone (rambut/rok) & animasi material
      else { v.humanoid.update(); if (v.expressionManager) v.expressionManager.update(); }
      updateProp(st, t);
    }
  }
}

/**
 * Uji regresi visual: semua siswa pada pose baku (klip t = 0, mata terbuka, mulut
 * tertutup, tidak menoleh, rambut diendapkan), lalu berhenti diperbarui sampai dilepas.
 */
export function setStudentsFrozen(on) {
  _frozen = !!on;
  if (!_frozen) return;
  camera.getWorldPosition(_cam);
  const lodD = getGraphicsLevel() === 'rendah' ? LOD_DIST_LOW : LOD_DIST;
  for (const [name, r] of Object.entries(rooms)) for (const st of r.list) {
    r.seen = r.group.visible && roomSeen(r, name, _cam);
    st.g.visible = r.seen;
    if (st.prop) st.prop.visible = r.seen && !!st.vrm;
    if (!st.vrm) continue;
    st.g.getWorldPosition(_v);
    setLod(st, lodFor(_v.distanceTo(_cam), lodD));
    st.anim.setClip('siswa', 0, st.anim.ctx);
    st.look = 0;
    setExpr(st.vrm, 'blink', 0);
    setExpr(st.vrm, 'aa', 0);
    st.vrm.scene.position.y = st.baseY + st.anim.update(0, MIRROR);
    for (let i = 0; i < 90; i++) st.vrm.update(1 / 60);
    updateProp(st, 0);
  }
}

/** Kursi di titik dunia (x, z) ditempati siswa di kelas yang sedang berkegiatan. */
export function isStudentSeat(x, z) {
  for (const r of Object.values(rooms)) {
    if (!r.group.visible) continue;
    for (const st of r.list) {
      if (st.cfg.pose !== 'sit' || st.failed) continue;
      st.g.getWorldPosition(_v);
      if (Math.hypot(_v.x - x, _v.z - z) < 0.3) return true;
    }
  }
  return false;
}

/** Siswa terdekat yang bisa disapa (bila menghadapnya). */
export function findStudent(px, pz, camDir, maxD = 1.7) {
  let best = null;
  for (const [name, r] of Object.entries(rooms)) {
    if (!r.group.visible) continue;
    for (const st of r.list) {
      if (!st.vrm) continue;
      st.g.getWorldPosition(_v);
      const dx = _v.x - px, dz = _v.z - pz, d = Math.hypot(dx, dz);
      if (d > maxD || (best && d >= best.d)) continue;
      if (camDir && (dx * camDir.x + dz * camDir.z) / (d || 1) < 0.5) continue;
      best = { name, d, girl: st.cfg.girl, x: _v.x, y: st.cfg.pose === 'sit' ? 1.1 : 1.4, z: _v.z };
    }
  }
  return best;
}
/** Sapaan bergiliran per kelas. */
export function greetLine(name) {
  const r = rooms[name], lines = GREET[name] || [];
  if (!r || !lines.length) return '';
  return lines[r.greet++ % lines.length];
}

export function studentsDebug() {
  const out = Object.fromEntries(Object.entries(rooms).map(([k, r]) => [k, {
    visible: r.group.visible, count: r.list.length,
    loaded: r.list.filter(s => s.vrm).length, failed: r.list.filter(s => s.failed).length,
    models: r.list.map(s => s.cfg.m).join(''), seen: r.seen, lod: r.list.map(s => s.lod).join(''),
  }]));
  out.pending = _queue.length + (_busy ? 1 : 0);
  out.enabled = _enabled;
  return out;
}
