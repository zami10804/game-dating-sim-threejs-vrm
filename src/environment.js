import * as THREE from 'three';
import { ceramicTexture, woodTexture, terrazzoTexture, ceilingTexture, canvasTexture, rng } from './textures.js';
import { createWindow, createWallClock, boardTexture } from './scenery.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { L } from './i18n.js';

// -----------------------------------------------------------------
// Cache Geometri (Mencegah Duplikasi Alokasi Memori di GPU)
// -----------------------------------------------------------------
const geometryCache = new Map();

function getBoxGeometry(w, h, d) {
  const key = `box_${w}_${h}_${d}`;
  if (!geometryCache.has(key)) {
    geometryCache.set(key, new THREE.BoxGeometry(w, h, d));
  }
  return geometryCache.get(key);
}

function getPlaneGeometry(w, h) {
  const key = `plane_${w}_${h}`;
  if (!geometryCache.has(key)) {
    geometryCache.set(key, new THREE.PlaneGeometry(w, h));
  }
  return geometryCache.get(key);
}

// -----------------------------------------------------------------
// Konstanta Bersama (Single Source of Truth)
// -----------------------------------------------------------------
// Diekspor dan dipakai ulang oleh main.js supaya ukuran dinding/pintu
// TIDAK BISA desync antar file — sebelumnya dua file harus menyamakan
// angka ini secara manual (rawan bug kalau salah satu lupa diupdate).
export const WALL_THICKNESS = 0.15;

// Bukaan pintu belakang kelas. xLeft = tepi kiri lubang (juga posisi
// pivot pintu di main.js), width/height = ukuran lubang.
export const BACK_DOOR_GAP = { xLeft: -4.3, width: 1.0, height: 2.1 };

// Bukaan pintu di ujung lorong. Pivot pintu (main.js) ada di tepi kiri,
// yaitu CORRIDOR.centerX - width / 2.
export const EXIT_DOOR_GAP = { width: 1.2, height: 2.4 };

// Lebar bukaan pintu kelas di sepanjang lorong — pintu GANDA (dua daun @ 0.6 m),
// seperti pintu kelas pada umumnya (= 2 × gapHalf pada buildSideWallWithGaps).
export const CORRIDOR_DOOR_PANEL_WIDTH = 1.2;

// Tinggi bukaan pintu kelas di lorong (daun pintu di world.js setinggi 2.0 m,
// kusen atas setebal 0.1 m → lubang dinding setinggi 2.1 m).
export const CORRIDOR_DOOR_HEIGHT = 2.1;

// Ukuran bukaan pintu kelas cabang. Letaknya (dinding & posisi sepanjang dinding,
// dalam koordinat LOKAL ruangan) dihitung floorplan.js dari slot pintu lorong:
// kelas menyamping, jadi pintunya ada di dinding panjang yang menempel lorong,
// di ujung dekat papan tulis (lihat CORRIDOR_DOOR_SLOTS).
export const SIDE_ROOM_DOOR = { width: CORRIDOR_DOOR_PANEL_WIDTH, height: CORRIDOR_DOOR_HEIGHT };

/** Nama kelas per slot pintu lorong (slot 4 = kantin). Kelas Cuking & Mika = XI-B. */
export const CLASS_NAMES = ['XI-A', 'XI-C', 'XI-D', 'XI-E', 'KANTIN'];

// -----------------------------------------------------------------
// Materials (PBR Teroptimasi dengan Tekstur Warna Solid yang Lebih Hidup)
// -----------------------------------------------------------------
const materials = {
  // Lantai keramik krem 40 × 40 cm (tekstur 1,6 m berulang)
  floor: new THREE.MeshStandardMaterial({ map: ceramicTexture(10 / 1.6, 14 / 1.6), roughness: 0.42, metalness: 0.05 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xe3dac9, roughness: 0.9 }),
  // Cat dinding bawah dua warna (khas kelas di Indonesia) + lis pembatas
  dado: new THREE.MeshStandardMaterial({ color: 0x86a493, roughness: 0.75 }),
  dadoRail: new THREE.MeshStandardMaterial({ color: 0x5b7a68, roughness: 0.6 }),
  ceiling: new THREE.MeshStandardMaterial({ map: ceilingTexture(10, 14, 'kelas'), roughness: 0.95 }),
  // Rumah lampu memancarkan cahaya sendiri (emissive) agar tetap tampak menyala
  // di kelas cabang yang sengaja dibangun tanpa PointLight (lihat createClassroom).
  lamp: new THREE.MeshStandardMaterial({ color: 0xfff5dd, emissive: 0xfff5dd, emissiveIntensity: 1.0, roughness: 0.5 }),
  deskTop: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xffffff, roughness: 0.48 }),
  deskLeg: new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.4, metalness: 0.6 }),
  chairSeat: new THREE.MeshStandardMaterial({ color: 0x2e4a73, roughness: 0.7 }),
  chairLeg: new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.4, metalness: 0.6 }),
  whiteboardFrame: new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.5 }),
  door: new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.6, side: THREE.DoubleSide }),
};
const _boardMats = new Map();
function whiteboardMaterial(name) {
  if (!_boardMats.has(name)) _boardMats.set(name, new THREE.MeshStandardMaterial({ map: boardTexture(name), roughness: 0.22 }));
  return _boardMats.get(name);
}

/**
 * Lis dinding bawah (setinggi 1 m) di sepanjang satu muka dinding.
 * axis 'x' = dinding sejajar sumbu X (muka menghadap ±Z), 'z' = sejajar sumbu Z.
 * from/to = rentang sepanjang dinding, at = koordinat muka dinding (sisi ruangan),
 * inward = arah ke dalam ruangan (+1 / -1).
 */
export function addDado(group, axis, from, to, at, inward, mat = materials.dado, railMat = materials.dadoRail) {
  const len = to - from;
  if (len <= 0.02) return;
  const mid = (from + to) / 2;
  const add = (h, d, y, off, m) => {
    const mesh = new THREE.Mesh(axis === 'x' ? getBoxGeometry(len, h, d) : getBoxGeometry(d, h, len), m);
    if (axis === 'x') mesh.position.set(mid, y, at + inward * off);
    else mesh.position.set(at + inward * off, y, mid);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(1.0, 0.016, 0.5, 0.009, mat);       // panel cat bawah
  add(0.04, 0.03, 1.0, 0.016, railMat);   // lis pembatas
}

// -----------------------------------------------------------------
// Helper untuk instansiasi Box Mesh yang efisien
// -----------------------------------------------------------------
function box(w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(getBoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Dinding lurus dengan lubang NYATA (pintu / jendela), dibangun dari kotak-kotak:
 * segmen penuh di antara lubang, ambang bawah & atas di tiap lubang. Muka ujung
 * tiap kotak sekaligus menjadi kusen dalam (reveal) lubang.
 * axis 'x' = membentang sepanjang X (tebal di Z), 'z' = membentang sepanjang Z.
 * openings: [{ c: pusat sepanjang dinding, w: lebar, y0, y1 }]
 */
export function wallWithOpenings(group, { axis, at, from, to, height, mat, openings = [], thickness = WALL_THICKNESS }) {
  // Lubang dengan rentang sama (mis. jendela + roster di atasnya) digabung jadi satu kolom
  const cols = new Map();
  for (const o of openings) {
    const a = +(o.c - o.w / 2).toFixed(3), b = +(o.c + o.w / 2).toFixed(3);
    const k = `${a}|${b}`;
    if (!cols.has(k)) cols.set(k, { a, b, holes: [] });
    cols.get(k).holes.push([o.y0, o.y1]);
  }
  const ops = [...cols.values()].sort((p, q) => p.a - q.a);
  const add = (a, b, y0, y1) => {
    const len = +(b - a).toFixed(4), h = +(y1 - y0).toFixed(4);
    if (len <= 0.001 || h <= 0.001) return;
    const mid = (a + b) / 2, y = (y0 + y1) / 2;
    group.add(axis === 'x' ? box(len, h, thickness, mat, mid, y, at) : box(thickness, h, len, mat, at, y, mid));
  };
  let cur = from;
  for (const o of ops) {
    add(cur, o.a, 0, height);
    let y = 0;
    for (const [y0, y1] of o.holes.sort((p, q) => p[0] - q[0])) { add(o.a, o.b, y, y0); y = y1; }
    add(o.a, o.b, y, height);
    cur = o.b;
  }
  add(cur, to, 0, height);
}

/**
 * Gabungkan semua mesh statis satu grup menjadi satu mesh per material (+ status bayangan).
 * Kelas cabang punya ±250 mesh (meja, kursi, dinding...) → ±15 draw call. Mesh/grup
 * bertanda userData.noMerge (jam dinding yang jarumnya bergerak) dibiarkan utuh.
 */
export function mergeStaticMeshes(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const buckets = new Map();
  const merged = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.noMerge) return;
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, ud: o.userData, depth: o.customDepthMaterial, geos: [] });
    // Seragamkan atribut (semua non-indexed, position/normal/uv) agar bisa digabung
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    b.geos.push(g);
    merged.push(o);
  });
  for (const o of merged) o.parent.remove(o);
  // Buang grup kosong (bekas meja/kursi/jendela)
  const prune = (node) => {
    for (const c of [...node.children]) {
      prune(c);
      if (c.isGroup && c.children.length === 0 && !c.userData.noMerge) node.remove(c);
    }
  };
  prune(root);
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.recv;
    mesh.renderOrder = b.order;
    if (b.depth) mesh.customDepthMaterial = b.depth; // roster: bayangan berpola lubang
    if (b.ud.glass) mesh.userData.glass = true;
    root.add(mesh);
  }
  return root;
}

// -----------------------------------------------------------------
// Tata Letak Kelas (dipakai juga collision.js, flow.js & piket.js)
// -----------------------------------------------------------------
export const CLASSROOM_SIZE = { width: 10, depth: 14, height: 3.2 };
const HW_ = CLASSROOM_SIZE.width / 2;
const HD_ = CLASSROOM_SIZE.depth / 2;

/**
 * Meja BERDUA (khas kelas di Indonesia): 4 kolom meja × 4 baris = 32 kursi.
 * Meja 1.1 × 0.5 m; kursi di x = pusat ± seat; meja di z = baris − 0.3, kursi di z = baris + 0.4.
 * Lebar bersih ruang jalan (pemain berjari-jari 0.35 m, jadi butuh > 0.7 m):
 *   lorong tengah 1.14 m · lorong antar-kolom 1.04 m · antar-baris 1.04 m · tepi dinding ≈ 1.0 m
 * (sebelumnya lorong tengah & antar-baris hanya ±0.75 m — nyaris tidak bisa dilewati).
 */
export const CLASS_LAYOUT = {
  pairs: [-3.35, -1.15, 1.15, 3.35],
  seat: 0.27,
  rows: [-3.7, -1.45, 0.8, 3.05],
  desk: { w: 1.1, d: 0.5 },
  teacherX: 3.2,                         // meja guru di pojok depan, di sisi JENDELA
  teacherChairZ: 0.6,                    // kursi guru: jarak dari dinding papan tulis
  lemari: { x: 1.6, w: 1.8 },            // lemari kelas di dinding belakang
  bin: { x: -2.2 },                      // tempat sampah di dinding belakang
  broom: { x: 4.45 },                    // sapu & pel di pojok belakang
};
/** Kelas XI-B berjendela di dinding kanan → meja guru di pojok kanan depan. */
export const MAIN_TEACHER_SIDE = 1;

/**
 * Kursi siswa (koordinat lokal kelas): kolom meja `pair` 0..3 (dari −X), `side` −1 kursi kiri /
 * +1 kursi kanan, `row` 0..3 (dari papan tulis). Dipakai untuk bangku Mika, meja Cuking, dll.
 */
export function classChair(pair, side, row) {
  return {
    x: +(CLASS_LAYOUT.pairs[pair] + side * CLASS_LAYOUT.seat).toFixed(3),
    z: +(CLASS_LAYOUT.rows[row] + 0.4).toFixed(3),
  };
}
/** Pusat daun meja berdua (koordinat lokal kelas). */
export function classDesk(pair, row) {
  return { x: CLASS_LAYOUT.pairs[pair], z: +(CLASS_LAYOUT.rows[row] - 0.3).toFixed(3) };
}

/** Semua kursi siswa (koordinat lokal kelas). */
export function classroomSeats() {
  const out = [];
  for (const c of CLASS_LAYOUT.pairs) for (const z of CLASS_LAYOUT.rows) {
    for (const s of [-1, 1]) out.push({ x: +(c + s * CLASS_LAYOUT.seat).toFixed(3), z: +(z + 0.4).toFixed(3) });
  }
  return out;
}

/**
 * Kotak tabrakan perabot (lokal): [xMin, xMax, zMin, zMax, tinggi?]. side = sisi jendela (±1)
 * menentukan pojok meja guru.
 */
export function classroomFurnitureRects(side = MAIN_TEACHER_SIDE) {
  const r = [];
  const dw = CLASS_LAYOUT.desk.w / 2 + 0.03;
  for (const c of CLASS_LAYOUT.pairs) for (const z of CLASS_LAYOUT.rows) {
    r.push([c - dw, c + dw, z - 0.58, z - 0.02]);                        // meja berdua
    for (const s of [-1, 1]) {
      const x = c + s * CLASS_LAYOUT.seat;
      r.push([x - 0.25, x + 0.25, z + 0.17, z + 0.63]);                  // kursi
    }
  }
  const tx = side * CLASS_LAYOUT.teacherX;
  r.push([tx - 0.85, tx + 0.85, -HD_ + 0.9, -HD_ + 1.7]);                // meja guru
  r.push([tx - 0.3, tx + 0.3, -HD_ + 0.3, -HD_ + 0.9]);                  // kursi guru
  const lm = CLASS_LAYOUT.lemari;
  r.push([lm.x - lm.w / 2 - 0.05, lm.x + lm.w / 2 + 0.05, HD_ - 0.62, HD_ - 0.05, true]); // lemari
  r.push([CLASS_LAYOUT.bin.x - 0.22, CLASS_LAYOUT.bin.x + 0.22, HD_ - 0.5, HD_ - 0.05]);   // tempat sampah
  r.push([CLASS_LAYOUT.broom.x - 0.3, HW_, HD_ - 0.6, HD_ - 0.05]);           // sapu, pel & ember
  return r;
}

// -----------------------------------------------------------------
// Perabot
// -----------------------------------------------------------------
const furnMat = {
  shelf:   new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.7 }),
  lemari:  new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xb98a5e, roughness: 0.55 }),
  lemariD: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xcfa274, roughness: 0.5 }),
  handle:  new THREE.MeshStandardMaterial({ color: 0xc9c9cf, roughness: 0.3, metalness: 0.8 }),
  bin:     new THREE.MeshStandardMaterial({ color: 0x3f7f5a, roughness: 0.6 }),
  broomH:  new THREE.MeshStandardMaterial({ color: 0x9c7a4e, roughness: 0.7 }),
  broomB:  new THREE.MeshStandardMaterial({ color: 0xd9b25c, roughness: 0.95 }),
  bucket:  new THREE.MeshStandardMaterial({ color: 0x3d7fc9, roughness: 0.5 }),
  mop:     new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 1 }),
  fanBody: new THREE.MeshStandardMaterial({ color: 0xf0efe9, roughness: 0.45, metalness: 0.1 }),
  fanBlade: new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.5, side: THREE.DoubleSide }),
  books:   [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0x8e44ad].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })),
  bags:    [0x2d3e66, 0x7a2b3a, 0x2f5d46, 0x3b3b44].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })),
  bottle:  new THREE.MeshStandardMaterial({ color: 0x7fc8e8, roughness: 0.15, metalness: 0.1 }),
};

function createDesk() {
  // Meja berdua 1.1 × 0.5 m dengan rak buku di bawah daun meja
  const { w, d } = CLASS_LAYOUT.desk, lx = w / 2 - 0.04, lz = d / 2 - 0.04;
  const group = new THREE.Group();
  group.add(box(w, 0.05, d, materials.deskTop, 0, 0.75, 0));
  group.add(box(w - 0.1, 0.02, d - 0.14, furnMat.shelf, 0, 0.56, 0.02));
  for (const [x, z] of [[lx, lz], [-lx, lz], [lx, -lz], [-lx, -lz]]) {
    group.add(box(0.045, 0.75, 0.045, materials.deskLeg, x, 0.375, z));
  }
  return group;
}

function createChair() {
  const group = new THREE.Group();
  group.add(box(0.44, 0.04, 0.42, materials.chairSeat, 0, 0.45, 0));
  group.add(box(0.44, 0.34, 0.04, materials.chairSeat, 0, 0.72, 0.2));
  for (const [lx, lz] of [[0.19, 0.18], [-0.19, 0.18], [0.19, -0.18], [-0.19, -0.18]]) {
    group.add(box(0.035, 0.45, 0.035, materials.chairLeg, lx, 0.225, lz));
  }
  return group;
}

function createTeacherDesk() {
  const group = new THREE.Group();
  group.add(box(1.6, 0.06, 0.7, materials.deskTop, 0, 0.78, 0));
  group.add(box(1.5, 0.62, 0.03, furnMat.shelf, 0, 0.42, 0.32)); // panel depan (menghadap murid); sisi guru terbuka untuk kaki
  for (const [lx, lz] of [[0.7, 0.3], [-0.7, 0.3], [0.7, -0.3], [-0.7, -0.3]]) {
    group.add(box(0.06, 0.78, 0.06, materials.deskLeg, lx, 0.39, lz));
  }
  return group;
}

/** Lemari kelas dua pintu (menempel dinding belakang, menghadap -Z lokal). */
function createLemari() {
  const g = new THREE.Group();
  const { w } = CLASS_LAYOUT.lemari, h = 1.85, d = 0.5;
  g.add(box(w, h, d, furnMat.lemari, 0, h / 2, 0));
  for (const s of [-1, 1]) {
    g.add(box(w / 2 - 0.05, h - 0.16, 0.02, furnMat.lemariD, s * w / 4, h / 2, -d / 2 - 0.006));
    g.add(box(0.025, 0.14, 0.03, furnMat.handle, s * 0.07, h / 2, -d / 2 - 0.022));
  }
  // Tumpukan buku paket & kotak kapur di atas lemari
  [[-0.55, 0.12, 0], [-0.25, 0.09, 1], [0.35, 0.16, 2]].forEach(([x, hh, k]) => g.add(box(0.26, hh, 0.32, furnMat.books[k], x, h + hh / 2, 0)));
  return g;
}

/** Sapu, pel & ember di pojok belakang. */
function createBroomCorner() {
  const g = new THREE.Group();
  const stick = (x, z, tiltX, tiltZ, headMat, headGeo) => {
    const s = new THREE.Group();
    s.add(box(0.03, 1.25, 0.03, furnMat.broomH, 0, 0.72, 0));
    s.add(headGeo(headMat));
    s.position.set(x, 0, z);
    s.rotation.set(tiltX, 0, tiltZ);
    g.add(s);
  };
  stick(0.12, 0.0, 0.12, -0.16, furnMat.broomB, (m) => box(0.26, 0.14, 0.06, m, 0, 0.08, 0));
  stick(-0.12, 0.05, 0.1, 0.12, furnMat.mop, (m) => box(0.18, 0.12, 0.18, m, 0, 0.07, 0));
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 14), furnMat.bucket);
  bucket.position.set(-0.05, 0.15, -0.3);
  bucket.castShadow = bucket.receiveShadow = true;
  g.add(bucket);
  return g;
}

// -----------------------------------------------------------------
// Kipas angin langit-langit (berputar — dianimasikan updateCeilingFans)
// -----------------------------------------------------------------
const _fans = [];
function createCeilingFan(height) {
  const g = new THREE.Group();
  g.userData.noMerge = true;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6), furnMat.fanBody);
  rod.position.y = height - 0.17;
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.11, 16), furnMat.fanBody);
  motor.position.y = height - 0.39;
  const blades = new THREE.Group();
  blades.position.y = height - 0.42;
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.13), furnMat.fanBlade);
    b.position.x = 0.42;
    b.rotation.x = 0.12; // sudut bilah
    const arm = new THREE.Group();
    arm.rotation.y = (i / 3) * Math.PI * 2;
    arm.add(b);
    blades.add(arm);
  }
  for (const m of [rod, motor]) { m.castShadow = false; m.receiveShadow = true; }
  g.add(rod, motor, blades);
  const fan = { group: g, blades, speed: 0, target: 0 };
  _fans.push(fan);
  return fan;
}
/** Putar semua kipas (dipanggil tiap frame). */
// Uji regresi visual: baling-baling diam di sudut 0 (tangkapan bisa diulang persis)
let _fansFrozen = false;
export function setFansFrozen(on) {
  _fansFrozen = !!on;
  if (_fansFrozen) for (const f of _fans) f.blades.rotation.y = 0;
}
export function updateCeilingFans(dt) {
  if (_fansFrozen) return;
  const k = Math.min(1, dt * 0.7);
  for (const f of _fans) {
    f.speed += (f.target - f.speed) * k;
    if (f.speed > 0.01) f.blades.rotation.y += f.speed * dt;
  }
}

// -----------------------------------------------------------------
// Roster (lubang angin) di atas jendela luar — tembus cahaya, bayangannya berpola
// -----------------------------------------------------------------
const rosterTex = canvasTexture('roster', 128, 64, (c, w, h) => {
  c.fillStyle = '#e8dfcf'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d6ccb8';
  for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) c.fillRect(x + 2, y + 2, 28, 28);
  for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) {
    c.clearRect(x + 6, y + 6, 9, 9); c.clearRect(x + 17, y + 6, 9, 9);
    c.clearRect(x + 6, y + 17, 9, 9); c.clearRect(x + 17, y + 17, 9, 9);
  }
});
const rosterMat = new THREE.MeshStandardMaterial({ map: rosterTex, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
const rosterDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: rosterTex, alphaTest: 0.5 });
export const ROSTER_H = 0.32;
function rosterMesh(len, along) {
  const geo = new THREE.BoxGeometry(along === 'x' ? len : WALL_THICKNESS, ROSTER_H, along === 'x' ? WALL_THICKNESS : len);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.64);
  rosterTex.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(geo, rosterMat);
  m.customDepthMaterial = rosterDepth;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// -----------------------------------------------------------------
// Tekstur dinding kelas: lambang Garuda & mading kelas
// -----------------------------------------------------------------
function garudaTexture() {
  return canvasTexture('garuda', 256, 256, (c, w) => {
    c.clearRect(0, 0, w, w);
    const gold = c.createLinearGradient(0, 30, 0, 220);
    gold.addColorStop(0, '#f4d35e'); gold.addColorStop(1, '#c4911d');
    c.fillStyle = gold; c.strokeStyle = '#8a5f12'; c.lineWidth = 2;
    // Sayap terbentang (bulu-bulu bertingkat)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const x0 = 128 + s * 30, y0 = 96 + i * 3;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(128 + s * (62 + i * 8), 40 + i * 9);
        c.lineTo(128 + s * (54 + i * 8), 58 + i * 9);
        c.lineTo(x0, y0 + 16);
        c.closePath(); c.fill(); c.stroke();
      }
    }
    // Badan, ekor, kepala menoleh ke kanan
    c.beginPath(); c.ellipse(128, 128, 32, 46, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(104, 168); c.lineTo(128, 214); c.lineTo(152, 168); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(136, 68, 16, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(150, 62); c.lineTo(166, 70); c.lineTo(150, 76); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(128, 50); c.lineTo(122, 38); c.lineTo(134, 46); c.closePath(); c.fill();
    // Perisai di dada: lima bidang
    c.fillStyle = '#1b1b1b'; c.fillRect(102, 104, 52, 48);
    c.fillStyle = '#c8102e'; c.fillRect(104, 106, 23, 21); c.fillRect(129, 129, 23, 21);
    c.fillStyle = '#f4f4f4'; c.fillRect(129, 106, 23, 21); c.fillRect(104, 129, 23, 21);
    c.fillStyle = '#f4d35e'; c.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 4 : 9; c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    c.closePath(); c.fill();
    // Pita
    c.fillStyle = '#f2efe6'; c.strokeStyle = '#8a5f12';
    c.beginPath(); c.moveTo(58, 196); c.quadraticCurveTo(128, 226, 198, 196); c.lineTo(198, 214); c.quadraticCurveTo(128, 244, 58, 214); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3a2a10'; c.font = 'bold 13px serif'; c.textAlign = 'center';
    c.fillText('BHINNEKA TUNGGAL IKA', 128, 218);
  });
}
function classNoticeTexture(name) {
  return canvasTexture(`kelas-mading-${name}`, 384, 256, (c, w, h) => {
    c.fillStyle = '#b98d5e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9a072'; for (let i = 0; i < 400; i++) c.fillRect((i * 97) % w, (i * 57) % h, 2, 2);
    c.strokeStyle = '#6e4d2c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    const card = (x, y, cw, ch, bg, rot, lines) => {
      c.save(); c.translate(x + cw / 2, y + ch / 2); c.rotate(rot);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-cw / 2 + 3, -ch / 2 + 4, cw, ch);
      c.fillStyle = bg; c.fillRect(-cw / 2, -ch / 2, cw, ch);
      c.fillStyle = '#e0466a'; c.beginPath(); c.arc(0, -ch / 2 + 7, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2a2a33'; c.textAlign = 'center';
      lines.forEach((t, i) => { c.font = i ? '13px sans-serif' : 'bold 14px sans-serif'; c.fillText(t, 0, -ch / 2 + 26 + i * 17); });
      c.restore();
    };
    card(22, 24, 160, 124, '#fdf7e3', -0.03, [L('STRUKTUR KELAS', 'CLASS ROLES'), L(`Wali: Bu Ratna`, 'Homeroom: Mrs. Ratna'), L('Ketua: Dimas', 'Leader: Dimas'), L('Sekretaris: Ayu', 'Secretary: Ayu'), L('Bendahara: Fajar', 'Treasurer: Fajar')]);
    card(198, 22, 160, 104, '#e8f4ff', 0.04, [L('JADWAL PELAJARAN', 'TIMETABLE'), L('Sen: MTK · B.Indo', 'Mon: Maths · Indo'), L('Sel: Fisika · PJOK', 'Tue: Physics · PE'), L('Rab: Kimia · Seni', 'Wed: Chem · Art')]);
    card(206, 142, 146, 92, '#fff1f6', -0.05, [name, L('"Kelas bersih,', '"A clean class,'), L('hati senang"', 'a happy heart"')]);
    card(34, 164, 140, 72, '#f1ffe8', 0.03, [L('PIKET', 'DUTY'), L('lihat jadwal', 'see the rota')]);
  });
}

// -----------------------------------------------------------------
// Konstruksi Ruang Kelas Utama / Kelas Cabang
// -----------------------------------------------------------------
/** Jendela bawaan: tiga jendela di dinding kanan (lokal +X). Rencana per kelas ada di floorplan.js. */
export const DEFAULT_CLASS_WINDOWS = [-4, 0, 4].map(at => ({ wall: 'right', at, y: 1.8, w: 1.4, h: 1.2, kind: 'exterior' }));

/** Spesifikasi jendela lokal → parameter createWindow (pusat kaca di muka dalam dinding). */
function classWindowPlacement(s, hw, hd) {
  const inset = 0.08;
  const base = {
    y: s.y, w: s.w, h: s.h, mullions: s.mullions, glass: s.glass !== false,
    outer: s.kind === 'interior' ? 0 : WALL_THICKNESS,
  };
  switch (s.wall) {
    case 'left':  return { ...base, x: -hw + inset, z: s.at, facing: '+x' };
    case 'front': return { ...base, x: s.at, z: -hd + inset, facing: '+z' };
    case 'back':  return { ...base, x: s.at, z: hd - inset, facing: '-z' };
    default:      return { ...base, x: hw - inset, z: s.at, facing: '-x' };
  }
}

/** Pintu lama { xLeft, width, height } (dinding belakang) → { wall, at, width, height }. */
function normDoor(d) {
  if (!d) return null;
  if (d.wall) return d;
  return { wall: 'back', at: d.xLeft + d.width / 2, width: d.width, height: d.height };
}

// ── Pojok pintu kelas: saklar + stopkontak, jadwal piket, keset ──
const cornerMat = {
  plate:  new THREE.MeshStandardMaterial({ color: 0xebe7dd, roughness: 0.4 }),
  rocker: new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.35 }),
  hole:   new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }),
};
const PIKET_NAMES = ['Dimas', 'Sinta', 'Bayu', 'Nadia', 'Fajar', 'Putri', 'Reza', 'Ayu', 'Galih', 'Wulan',
  'Tegar', 'Intan', 'Rizky', 'Laras', 'Yoga', 'Citra', 'Hendra', 'Dewi', 'Arif', 'Salsa', 'Bagas', 'Nisa'];
function piketTexture(name) {
  return canvasTexture(`jadwal-piket-${name}`, 256, 320, (c, w, h) => {
    const r = rng([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    c.fillStyle = '#d6cdb7'; c.fillRect(0, 0, w, h);                 // kertas krem redup (tidak silau)
    c.strokeStyle = '#7b6a52'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    c.textAlign = 'center'; c.fillStyle = '#3a3024';
    c.font = 'bold 22px sans-serif'; c.fillText(L('JADWAL PIKET', 'CLEANING ROTA'), w / 2, 34);
    c.font = '15px sans-serif'; c.fillText(L(`Kelas ${name}`, `Class ${name}`), w / 2, 54);
    const days = [L('Senin', 'Mon'), L('Selasa', 'Tue'), L('Rabu', 'Wed'), L('Kamis', 'Thu'), L('Jumat', 'Fri')];
    const pool = [...PIKET_NAMES];
    days.forEach((d, i) => {
      const y = 78 + i * 47;
      if (i === 3) { c.fillStyle = 'rgba(214,170,60,.35)'; c.fillRect(12, y - 16, w - 24, 44); } // hari ini
      c.fillStyle = '#5a4a36'; c.textAlign = 'left'; c.font = 'bold 15px sans-serif'; c.fillText(d, 18, y);
      c.font = '14px sans-serif'; c.fillStyle = '#3a3024';
      const names = [0, 1, 2, 3].map(() => pool.splice(Math.floor(r() * pool.length), 1)[0] || '—');
      c.fillText(`${names[0]}, ${names[1]}`, 92, y); c.fillText(`${names[2]}, ${names[3]}`, 92, y + 19);
      c.strokeStyle = 'rgba(90,74,54,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(14, y + 28); c.lineTo(w - 14, y + 28); c.stroke();
    });
  });
}
function doormatTexture() {
  return canvasTexture('keset-sabut', 64, 128, (c, w, h) => {
    c.fillStyle = '#7d5f3e'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = Math.random() < 0.5 ? '#8f7049' : '#6a4f33'; c.fillRect(Math.random() * w, Math.random() * h, 1, 3); }
    c.strokeStyle = '#4a3522'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  });
}

/**
 * Saklar & stopkontak di samping pintu (sisi ruang kosong), jadwal piket di
 * dinding yang sama, keset di ambang pintu. Posisi saklar disimpan di
 * room.userData.switchLocal (dipakai interaksi "matikan lampu").
 */
function addDoorCorner(room, door, windows, HALF_W, HALF_D, name) {
  const inner = WALL_THICKNESS / 2;
  const side = door.wall === 'left' || door.wall === 'right';
  const half = side ? HALF_D : HALF_W;
  const s = door.wall === 'right' || door.wall === 'back' ? 1 : -1;  // arah dinding dari pusat
  // Saklar di sisi pintu yang paling lapang sampai sudut (kelas cabang: sisi papan tulis)
  const roomA = door.at - door.width / 2 - (-half + inner), roomB = (half - inner) - (door.at + door.width / 2);
  const dir = roomA >= 0.4 && (roomA <= roomB || roomB < 0.4) ? -1 : 1;
  const along = door.at + dir * (door.width / 2 + Math.min(0.24, (dir < 0 ? roomA : roomB) / 2));
  const face = (s * (side ? HALF_W : HALF_D)) - s * (inner + 0.006);
  const place = (m, a, y) => { if (side) m.position.set(face, y, a); else m.position.set(a, y, face); room.add(m); };
  const plate = (w, h) => side ? box(0.012, h, w, cornerMat.plate, 0, 0, 0) : box(w, h, 0.012, cornerMat.plate, 0, 0, 0);
  place(plate(0.085, 0.12), along, 1.35);
  for (const k of [-0.019, 0.019]) {
    const rk = side ? box(0.01, 0.07, 0.03, cornerMat.rocker, 0, 0, 0) : box(0.03, 0.07, 0.01, cornerMat.rocker, 0, 0, 0);
    place(rk, along + k, 1.35);
    if (side) rk.position.x -= s * 0.008; else rk.position.z -= s * 0.008;
  }
  place(plate(0.08, 0.08), along, 0.34);
  for (const k of [-0.016, 0.016]) {
    const h = side ? box(0.006, 0.012, 0.012, cornerMat.hole, 0, 0, 0) : box(0.012, 0.012, 0.006, cornerMat.hole, 0, 0, 0);
    place(h, along + k, 0.34);
    if (side) h.position.x -= s * 0.006; else h.position.z -= s * 0.006;
  }
  room.userData.switchLocal = side ? new THREE.Vector3(face, 1.35, along) : new THREE.Vector3(along, 1.35, face);

  // Jadwal piket: di dinding pintu, di seberang saklar — hanya bila tidak menutupi jendela
  const pa = door.at - dir * (door.width / 2 + 0.47);
  const clear = Math.abs(pa) + 0.3 < half - 0.2 && !windows.some(w => w.wall === door.wall && Math.abs(w.at - pa) < w.w / 2 + 0.32);
  if (clear && name) {
    const pk = new THREE.Mesh(getPlaneGeometry(0.5, 0.62), new THREE.MeshStandardMaterial({ map: piketTexture(name), roughness: 0.85 }));
    if (side) { pk.position.set(face - s * 0.004, 1.55, pa); pk.rotation.y = -s * Math.PI / 2; }
    else { pk.position.set(pa, 1.55, face - s * 0.004); pk.rotation.y = s > 0 ? Math.PI : 0; }
    room.add(pk);
  }
  // Keset sabut di ambang pintu (sisi dalam)
  const mat = new THREE.Mesh(getPlaneGeometry(side ? 0.5 : 0.95, side ? 0.95 : 0.5), new THREE.MeshStandardMaterial({ map: doormatTexture(), roughness: 1 }));
  mat.rotation.x = -Math.PI / 2;
  if (side) mat.rotation.z = 0;
  const off = (side ? HALF_W : HALF_D) - inner - 0.3;
  if (side) mat.position.set(s * off, 0.006, door.at); else mat.position.set(door.at, 0.006, s * off);
  mat.receiveShadow = true;
  room.add(mat);
}

/** Barang siswa yang tertinggal (kelas lain terasa baru saja ditinggalkan). */
function addBelongings(room, seed) {
  const r = rng(seed);
  const seats = classroomSeats();
  const pick = (n) => { const out = []; while (out.length < n) { const s = seats[Math.floor(r() * seats.length)]; if (!out.includes(s)) out.push(s); } return out; };
  // Tas tergantung di sandaran kursi
  for (const s of pick(7)) {
    const bag = box(0.3, 0.36, 0.13, furnMat.bags[Math.floor(r() * furnMat.bags.length)], s.x, 0.6, s.z + 0.29);
    bag.rotation.z = (r() - 0.5) * 0.15;
    room.add(bag);
    room.add(box(0.22, 0.12, 0.04, bag.material, s.x, 0.52, s.z + 0.37)); // kantong depan
  }
  // Buku & botol minum di meja
  for (const s of pick(9)) {
    const b = box(0.21, 0.025 + r() * 0.03, 0.28, furnMat.books[Math.floor(r() * furnMat.books.length)], s.x + (r() - 0.5) * 0.08, 0.79, s.z - 0.62);
    b.rotation.y = (r() - 0.5) * 0.6;
    room.add(b);
  }
  for (const s of pick(4)) {
    // Botol di tepi luar meja berdua — tengah meja (tempat benda kenangan) tetap kosong
    const c = CLASS_LAYOUT.pairs.reduce((a, p) => (Math.abs(p - s.x) < Math.abs(a - s.x) ? p : a));
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), furnMat.bottle);
    bt.position.set(c + Math.sign(s.x - c) * 0.48, 0.885, s.z - 0.55);
    room.add(bt);
  }
}

/**
 * @param {object|boolean} [options]
 *   options.door / doorGap — bukaan pintu: { wall, at, width, height } atau gaya lama { xLeft, width, height } (dinding belakang)
 *   options.withLights — tambahkan PointLight interior (default true)
 *   options.windows    — [{ wall:'right'|'left'|'front'|'back', at, y, w, h, kind, glass? }]
 *                        (lihat floorplan.js — hanya dinding yang menghadap ke luar / ruang tetangga)
 *   options.teacherSide — sisi meja guru (+1 kanan / -1 kiri); bawaan = sisi jendela luar
 *   options.movableChairs — [[x, z], ...] kursi yang boleh digeser (piket) → tidak digabung
 *   options.belongings — seed angka: tas & buku siswa yang tertinggal (kelas lain)
 *   options.merge      — gabungkan mesh statis → draw call jauh lebih sedikit
 *   Untuk kompatibilitas lama, `true` = { doorGap: BACK_DOOR_GAP }.
 */
export function createClassroom(options = {}) {
  if (typeof options === 'boolean') options = { doorGap: options ? BACK_DOOR_GAP : null };
  const {
    withLights = true, board = 'main', windows = DEFAULT_CLASS_WINDOWS, merge = false,
    movableChairs = [], belongings = null,
  } = options;
  const door = normDoor(options.door || options.doorGap || null);
  const extWin = windows.find(w => w.kind !== 'interior');
  const side = options.teacherSide ?? (extWin && extWin.wall === 'left' ? -1 : 1);
  const room = new THREE.Group();

  const ROOM_WIDTH = CLASSROOM_SIZE.width;
  const ROOM_DEPTH = CLASSROOM_SIZE.depth;
  const ROOM_HEIGHT = CLASSROOM_SIZE.height;
  const HALF_W = ROOM_WIDTH / 2;
  const HALF_D = ROOM_DEPTH / 2;

  // --- Lantai & Langit-langit ---
  const floorGeo = getPlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
  const floorMesh = new THREE.Mesh(floorGeo, materials.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  room.add(floorMesh);

  const ceilingMesh = new THREE.Mesh(floorGeo, materials.ceiling);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.y = ROOM_HEIGHT;
  room.add(ceilingMesh);

  // --- Struktur Dinding (dengan lubang pintu, jendela & roster NYATA) ---
  // Jendela adalah lubang tembus — yang terlihat di baliknya adalah dunia luar atau
  // ruang tetangga, bukan gambar. Di atas tiap jendela luar ada roster (lubang angin).
  const holes = { front: [], back: [], left: [], right: [] };
  const rosters = [];
  for (const w of windows) {
    holes[w.wall].push({ c: w.at, w: w.w, y0: w.y - w.h / 2, y1: w.y + w.h / 2 });
    if (w.kind !== 'interior') {
      const y0 = w.y + w.h / 2 + 0.2, y1 = y0 + ROSTER_H;
      if (y1 < ROOM_HEIGHT - 0.12) {
        holes[w.wall].push({ c: w.at, w: w.w, y0, y1 });
        rosters.push({ wall: w.wall, at: w.at, len: w.w, y: (y0 + y1) / 2 });
      }
    }
  }
  if (door) holes[door.wall].push({ c: door.at, w: door.width, y0: 0, y1: door.height });
  const T2 = WALL_THICKNESS / 2;
  const wallOpts = { height: ROOM_HEIGHT, mat: materials.wall };
  // Dinding depan & belakang diperpanjang setebal dinding → sudut luar gedung rapat
  wallWithOpenings(room, { ...wallOpts, axis: 'x', at: -HALF_D, from: -HALF_W - T2, to: HALF_W + T2, openings: holes.front });
  wallWithOpenings(room, { ...wallOpts, axis: 'x', at:  HALF_D, from: -HALF_W - T2, to: HALF_W + T2, openings: holes.back });
  if (!door) room.add(box(1.0, 2.1, 0.08, materials.door, -HALF_W + 1.2, 1.05, HALF_D - 0.04)); // pintu dekoratif
  wallWithOpenings(room, { ...wallOpts, axis: 'z', at: -HALF_W, from: -HALF_D, to: HALF_D, openings: holes.left });
  wallWithOpenings(room, { ...wallOpts, axis: 'z', at:  HALF_W, from: -HALF_D, to: HALF_D, openings: holes.right });
  for (const ro of rosters) {
    const m = rosterMesh(ro.len, ro.wall === 'front' || ro.wall === 'back' ? 'x' : 'z');
    const p = ro.wall === 'left' ? [-HALF_W, ro.y, ro.at] : ro.wall === 'right' ? [HALF_W, ro.y, ro.at]
      : ro.wall === 'front' ? [ro.at, ro.y, -HALF_D] : [ro.at, ro.y, HALF_D];
    m.position.set(...p);
    room.add(m);
  }

  // --- Whiteboard (Dinding Depan) ---
  room.add(box(3.2, 1.3, 0.05, materials.whiteboardFrame, 0, 1.85, -HALF_D + 0.08));
  // Permukaan papan DI DEPAN muka bingkai (bingkai: -HALF_D+0.08 ± 0.025).
  // Tulisan papan: kelas XI-B berganti per babak (scenery.setMainBoard), kelas lain tetap.
  room.add(box(3.0, 1.1, 0.02, whiteboardMaterial(board), 0, 1.85, -HALF_D + 0.112));
  room.add(box(1.2, 0.03, 0.08, materials.whiteboardFrame, 0.6, 1.2, -HALF_D + 0.13)); // baki spidol

  // --- Lambang Garuda di atas papan tulis, jam dinding di sampingnya ---
  {
    const g = new THREE.Mesh(getPlaneGeometry(0.46, 0.46), new THREE.MeshStandardMaterial({
      map: garudaTexture(), transparent: true, alphaTest: 0.35, roughness: 0.5, metalness: 0.15,
    }));
    g.position.set(0, 2.78, -HALF_D + 0.09);
    room.add(g);
  }
  const clock = createWallClock(0.2);
  clock.position.set(2.1, 2.76, -HALF_D + 0.085);
  clock.userData.noMerge = true; // jarumnya bergerak
  room.add(clock);

  // --- Jendela: bingkai + kaca di tiap lubang dinding ---
  for (const w of windows) room.add(createWindow(classWindowPlacement(w, HALF_W, HALF_D)));

  // --- Cat dinding bawah dua warna (terputus di pintu) ---
  const inner = WALL_THICKNESS / 2;
  const dadoWall = (wall, axis, from, to, at, inward) => {
    if (door && door.wall === wall) {
      addDado(room, axis, from, door.at - door.width / 2 - 0.08, at, inward);
      addDado(room, axis, door.at + door.width / 2 + 0.08, to, at, inward);
    } else if (!door && wall === 'back') {
      addDado(room, axis, from, -HALF_W + 0.62, at, inward);
      addDado(room, axis, -HALF_W + 1.78, to, at, inward);
    } else addDado(room, axis, from, to, at, inward);
  };
  dadoWall('front', 'x', -HALF_W + inner, HALF_W - inner, -HALF_D + inner, 1);
  dadoWall('back', 'x', -HALF_W + inner, HALF_W - inner, HALF_D - inner, -1);
  dadoWall('left', 'z', -HALF_D + inner, HALF_D - inner, -HALF_W + inner, 1);
  dadoWall('right', 'z', -HALF_D + inner, HALF_D - inner, HALF_W - inner, -1);

  // --- Pojok pintu: saklar & stopkontak, jadwal piket, keset ---
  if (door) addDoorCorner(room, door, windows, HALF_W, HALF_D, board === 'main' ? 'XI-B' : board);

  // --- Furnitur Guru (pojok depan, di sisi jendela — papan tulis tidak terhalang) ---
  const tx = side * CLASS_LAYOUT.teacherX;
  const teacherDesk = createTeacherDesk();
  teacherDesk.position.set(tx, 0, -HALF_D + 1.3);
  room.add(teacherDesk);
  const teacherChair = createChair();
  teacherChair.rotation.y = Math.PI; // menghadap murid
  teacherChair.position.set(tx, 0, -HALF_D + CLASS_LAYOUT.teacherChairZ);
  room.add(teacherChair);

  // --- Furnitur Siswa: meja berdua, 4 kolom × 4 baris ---
  for (const c of CLASS_LAYOUT.pairs) {
    for (const z of CLASS_LAYOUT.rows) {
      const desk = createDesk();
      desk.position.set(c, 0, z - 0.3);
      room.add(desk);
      for (const s of [-1, 1]) {
        const x = c + s * CLASS_LAYOUT.seat;
        const chair = createChair();
        chair.position.set(x, 0, z + 0.4);
        chair.userData.studentChair = { x: +x.toFixed(3), z: +(z + 0.4).toFixed(3) }; // dipakai piket.js
        if (movableChairs.some(([mx, mz]) => Math.abs(mx - x) < 0.01 && Math.abs(mz - (z + 0.4)) < 0.01)) chair.userData.noMerge = true;
        room.add(chair);
      }
    }
  }

  // --- Bagian belakang kelas: lemari, mading kelas, tempat sampah, sapu & pel ---
  {
    const lm = createLemari();
    lm.position.set(CLASS_LAYOUT.lemari.x, 0, HALF_D - inner - 0.26);
    room.add(lm);
    const notice = new THREE.Mesh(getPlaneGeometry(1.35, 0.9), new THREE.MeshStandardMaterial({ map: classNoticeTexture(board === 'main' ? 'XI-B' : board), roughness: 0.85 }));
    notice.position.set(-0.85, 1.65, HALF_D - inner - 0.012);
    notice.rotation.y = Math.PI;
    room.add(notice);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.48, 14), furnMat.bin);
    bin.position.set(CLASS_LAYOUT.bin.x, 0.24, HALF_D - inner - 0.24);
    bin.castShadow = bin.receiveShadow = true;
    room.add(bin);
    const br = createBroomCorner();
    br.position.set(CLASS_LAYOUT.broom.x, 0, HALF_D - inner - 0.2);
    room.add(br);
  }
  if (belongings != null) addBelongings(room, belongings);

  // --- Kipas angin langit-langit ---
  const fans = [createCeilingFan(ROOM_HEIGHT), createCeilingFan(ROOM_HEIGHT)];
  fans[0].group.position.set(0, 0, -1.8);
  fans[1].group.position.set(0, 0, 3.4);
  for (const f of fans) room.add(f.group);

  // --- Sistem Pencahayaan Interior Kelas ---
  // Kelas cabang memakai material lampu sendiri → bisa dinyalakan/dimatikan per kelas
  // (hanya emissive; jumlah lampu di scene tidak berubah).
  const lampMat = withLights ? materials.lamp : materials.lamp.clone();
  const lightPositions = [
    [-2.5, ROOM_HEIGHT - 0.1, -4],
    [2.5, ROOM_HEIGHT - 0.1, -4],
    [-2.5, ROOM_HEIGHT - 0.1, 2],
    [2.5, ROOM_HEIGHT - 0.1, 2],
  ];
  for (const [lx, ly, lz] of lightPositions) {
    // Rumah lampu TL (emissive — tetap terlihat menyala walau tanpa PointLight).
    const lamp = box(1.2, 0.05, 0.16, lampMat, lx, ly, lz);
    lamp.castShadow = false;
    room.add(lamp);
    if (withLights) {
      const pointLight = new THREE.PointLight(0xfff5dd, 4, 9, 1.5);
      pointLight.position.set(lx, ly - 0.1, lz);
      room.add(pointLight);
    }
  }
  room.userData.fans = fans;
  room.userData.lampMat = lampMat;
  room.userData.teacherSide = side;

  if (merge) mergeStaticMeshes(room);
  return room;
}

/** Nyalakan/matikan lampu & kipas sebuah kelas (lampu hanya emissive). */
export function setClassroomActive(room, lightsOn, fansOn = lightsOn) {
  const m = room.userData.lampMat;
  if (m) m.emissiveIntensity = lightsOn ? 1.0 : 0.04;
  for (const f of room.userData.fans || []) f.target = fansOn ? 5.5 : 0;
}

// ===================================================================
// LORONG SEKOLAH (CORRIDOR)
// ===================================================================
export const CORRIDOR = {
  centerX: -3.8,
  halfWidth: 2.1,
  startZ: 7.0,
  endZ: 46.0,  // Diperpanjang: 7→46 = 39m total. Pintu kelas z≈8–34, pintu kantin z=39, ujung z=46
};

// Pintu kelas di samping lorong. x dihitung dari CORRIDOR.centerX ± halfWidth
// (selalu menempel ke dinding). Kelas menyamping (sisi panjang sejajar lorong, deret
// 14 m + tebal dinding): SEMUA pintu kelas ada di ujung DEPAN dinding panjangnya —
// di samping dinding papan tulis, mengisi ruang kosong antara dinding depan dan baris
// meja pertama (sisi seberang meja guru), seperti kelas pada umumnya.
// Deret kiri: papan tulis di ujung z kecil; deret kanan (diputar π): di ujung z besar.
const SIDE_ROW_Z0 = CORRIDOR.startZ + WALL_THICKNESS;          // garis dinding depan/belakang deret pertama
const SIDE_ROW_PITCH = CLASSROOM_SIZE.depth + WALL_THICKNESS;  // 14.15 m per kelas
/** Pusat pintu = 1.2 m dari garis dinding depan (daun pintu 0.5 m dari sudut). */
export const SIDE_DOOR_FROM_FRONT = 1.2;
const frontDoorZ = (row, side) => +(SIDE_ROW_Z0 + row * SIDE_ROW_PITCH
  + (side === 'left' ? SIDE_DOOR_FROM_FRONT : CLASSROOM_SIZE.depth - SIDE_DOOR_FROM_FRONT)).toFixed(3);
export const CORRIDOR_DOOR_SLOTS = [
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: frontDoorZ(0, 'left'),  side: 'left'  },  // XI-A  8.35
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: frontDoorZ(0, 'right'), side: 'right' },  // XI-C 19.95
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: frontDoorZ(1, 'left'),  side: 'left'  },  // XI-D 22.5
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: frontDoorZ(1, 'right'), side: 'right' },  // XI-E 34.1
  // Pintu ke-5: kantin (bukan kelas) — ruangannya dibangun di locations.js
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 39, side: 'right', kind: 'kantin' },
];

// Jendela lorong: dua per kelas, di dinding yang menempel kelas itu (floorplan.js
// menjadikannya jendela DALAM — tembus ke isi kelas). Letaknya menghindari pintu,
// loker, mading, lemari piala, dan jam dinding lorong.
export const CORRIDOR_WINDOW_SLOTS = [
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 16.3 },  // XI-A
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 19.5 },
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 24.6 },  // XI-D
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 27.2 },
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 12.0 },  // XI-C
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 14.4 },
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 24.3 },  // XI-E
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 31.0 },
];

/**
 * @param {{windows?: {x:number,z:number,side:'left'|'right',kind:'exterior'|'interior',y:number,w:number,h:number}[]}} [opts]
 *   windows — rencana jendela lorong dari floorplan.js (jendela dalam = tembus ke kelas di baliknya)
 */
export function createCorridor(opts = {}) {
  const winList = opts.windows || CORRIDOR_WINDOW_SLOTS.map(s => ({
    x: s.x, z: s.z, side: s.x > CORRIDOR.centerX ? 'right' : 'left', kind: 'exterior', y: 1.9, w: 1.2, h: 1.0,
  }));
  const group = new THREE.Group();

  const length = CORRIDOR.endZ - CORRIDOR.startZ;
  const centerZ = (CORRIDOR.startZ + CORRIDOR.endZ) / 2;
  const corridorWidth = CORRIDOR.halfWidth * 2;
  const wallHeight = CLASSROOM_SIZE.height;
  const leftWallX = CORRIDOR.centerX - CORRIDOR.halfWidth;
  const rightWallX = CORRIDOR.centerX + CORRIDOR.halfWidth;

  // Lantai teraso (keping 60 cm berselang) — diredupkan sedikit agar lorong tetap teduh
  const corridorFloorMat = new THREE.MeshStandardMaterial({
    map: terrazzoTexture(corridorWidth / 1.2, length / 1.2), color: 0xb4b4bc, roughness: 0.38, metalness: 0.05,
  });
  const corridorDadoMat = new THREE.MeshStandardMaterial({ color: 0x7f8fa6, roughness: 0.75 });
  const corridorRailMat = new THREE.MeshStandardMaterial({ color: 0x55647a, roughness: 0.6 });
  const corridorWallMat = new THREE.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.85 });
  const corridorCeilingMat = new THREE.MeshStandardMaterial({ map: ceilingTexture(corridorWidth, length, 'lorong'), color: 0xb5b0a6, roughness: 0.95 });

  // --- Lantai Lorong ---
  const corridorPlaneGeo = getPlaneGeometry(corridorWidth, length);
  const floor = new THREE.Mesh(corridorPlaneGeo, corridorFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CORRIDOR.centerX, 0.002, centerZ); // Diangkat sedikit (0.002) menghindari bug z-clipping lantai kelas
  floor.receiveShadow = true;
  group.add(floor);

  // --- Langit-langit Lorong ---
  const ceiling = new THREE.Mesh(corridorPlaneGeo, corridorCeilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(CORRIDOR.centerX, wallHeight, centerZ);
  group.add(ceiling);

  // --- Dinding Lorong (kiri & kanan) ---
  // FIX: Sebelumnya dinding dibangun sebagai satu box solid penuh tanpa lubang, lalu panel
  // pintu dekoratif statis ditumpuk DI ATAS dinding solid itu (overlay non-fungsional) —
  // sementara di main.js dibangun lagi pintu INTERAKTIF terpisah di lokasi yang sama persis.
  // Hasilnya dua mesh pintu bertumpuk (z-fighting) yang terlihat tebal/aneh dan tidak
  // benar-benar membuka jalan ke ruangan di baliknya.
  // Sekarang: dinding dipotong nyata (real gap) tepat di posisi tiap CORRIDOR_DOOR_SLOTS,
  // sehingga pintu interaktif dari main.js pas mengisi lubang tsb — tidak ada lagi overlay ganda.
  // Lubang pintu (setinggi CORRIDOR_DOOR_HEIGHT, ada ambang atas) dan lubang jendela
  // (ambang bawah + atas) dibangun dari kotak-kotak oleh wallWithOpenings.
  function buildSideWallWithGaps(xWall, gapZs, wins) {
    const inward = xWall < CORRIDOR.centerX ? 1 : -1; // arah ke dalam lorong
    const gapHalf = CORRIDOR_DOOR_PANEL_WIDTH / 2; // separuh lebar pintu — dipakai ulang oleh world.js
    wallWithOpenings(group, {
      axis: 'z', at: xWall, from: CORRIDOR.startZ, to: CORRIDOR.endZ, height: wallHeight, mat: corridorWallMat,
      openings: [
        ...gapZs.map(z => ({ c: z, w: gapHalf * 2, y0: 0, y1: CORRIDOR_DOOR_HEIGHT })),
        ...wins.map(w => ({ c: w.z, w: w.w, y0: w.y - w.h / 2, y1: w.y + w.h / 2 })),
      ],
    });
    // Lis dinding bawah — terputus hanya di pintu (jendela mulai di atas 1 m)
    const sorted  = [...gapZs].sort((a, b) => a - b);
    let cursor = CORRIDOR.startZ;
    for (const z of sorted) {
      const segEnd = z - gapHalf;
      if (segEnd > cursor) {
        addDado(group, 'z', cursor + (cursor === CORRIDOR.startZ ? 0.08 : 0.1), segEnd - 0.1, xWall + inward * WALL_THICKNESS / 2, inward, corridorDadoMat, corridorRailMat);
      }
      cursor = z + gapHalf;
    }
    if (CORRIDOR.endZ > cursor) {
      addDado(group, 'z', cursor + 0.1, CORRIDOR.endZ - 0.08, xWall + inward * WALL_THICKNESS / 2, inward, corridorDadoMat, corridorRailMat);
    }
  }
  const leftGapZs  = CORRIDOR_DOOR_SLOTS.filter(s => s.side === 'left').map(s => s.z);
  const rightGapZs = CORRIDOR_DOOR_SLOTS.filter(s => s.side !== 'left').map(s => s.z);
  buildSideWallWithGaps(leftWallX,  leftGapZs,  winList.filter(w => w.side === 'left'));
  buildSideWallWithGaps(rightWallX, rightGapZs, winList.filter(w => w.side !== 'left'));

  // --- Penutup Pangkal Lorong ---
  // Lorong (x -5.9 … -1.7) lebih lebar ke kiri daripada kelas (x -5 … 5), jadi di
  // pangkal lorong (z = startZ) ada celah 0.9 m di antara dinding kiri lorong dan
  // dinding kiri kelas yang tembus pandang ke ruang kosong. Tutup dengan dinding.
  {
    const classLeftX = -CLASSROOM_SIZE.width / 2 - WALL_THICKNESS / 2; // muka luar dinding kiri kelas
    if (classLeftX > leftWallX) {
      const w = classLeftX - leftWallX;
      group.add(box(w, wallHeight, WALL_THICKNESS, corridorWallMat, leftWallX + w / 2, wallHeight / 2, CORRIDOR.startZ));
    }
  }

  // --- Jendela Lorong: ke halaman (luar) atau tembus ke kelas di baliknya (dalam) ---
  for (const w of winList) {
    const isLeftWall = w.side === 'left';
    group.add(createWindow({
      x: w.x + (isLeftWall ? 0.08 : -0.08), y: w.y, z: w.z, w: w.w, h: w.h,
      facing: isLeftWall ? '+x' : '-x', outer: w.kind === 'exterior' ? WALL_THICKNESS : 0,
    }));
  }

  // --- Jam dinding lorong (dinding kanan, dekat pintu kelas XI-B) ---
  {
    const clock = createWallClock(0.18);
    clock.position.set(rightWallX - 0.085, 2.45, 9.6);
    clock.rotation.y = -Math.PI / 2;
    group.add(clock);
  }

  // --- Lampu TL panjang di plafon lorong (setiap 6 m) ---
  for (let z = CORRIDOR.startZ + 4; z < CORRIDOR.endZ; z += 6) {
    const lamp = box(0.16, 0.05, 1.25, materials.lamp, CORRIDOR.centerX, wallHeight - 0.04, z);
    lamp.castShadow = false; // lihat catatan rumah lampu di createClassroom()
    group.add(lamp);
    const light = new THREE.PointLight(0xffeed0, 3.5, 8, 1.5);
    light.position.set(CORRIDOR.centerX, wallHeight - 0.2, z);
    group.add(light);
  }

  // --- Dinding Ujung Lorong — dibagi 3 segmen agar ada bukaan pintu ---
  // Ukuran bukaan diturunkan dari EXIT_DOOR_GAP (diekspor di atas) — main.js
  // memakai konstanta yang SAMA untuk endDoorPivot, jadi tidak bisa desync.
  {
    const _eW  = new THREE.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.85 });
    const _fMat= new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8  });
    const _eZ  = CORRIDOR.endZ;
    const _dW  = EXIT_DOOR_GAP.width;                  // lebar bukaan pintu
    const _dH  = EXIT_DOOR_GAP.height;                 // tinggi bukaan pintu
    const _lX  = CORRIDOR.centerX - _dW / 2;           // x kiri bukaan  = -4.4
    const _rX  = CORRIDOR.centerX + _dW / 2;           // x kanan bukaan = -3.2
    const _cLX = CORRIDOR.centerX - corridorWidth / 2; // x kiri lorong
    const _cRX = CORRIDOR.centerX + corridorWidth / 2; // x kanan lorong

    // Kiri
    group.add(box(_lX - _cLX, wallHeight, WALL_THICKNESS, _eW,
      (_cLX + _lX) / 2, wallHeight / 2, _eZ));
    // Kanan
    group.add(box(_cRX - _rX, wallHeight, WALL_THICKNESS, _eW,
      (_rX + _cRX) / 2, wallHeight / 2, _eZ));
    // Atas bukaan
    group.add(box(_dW, wallHeight - _dH, WALL_THICKNESS, _eW,
      CORRIDOR.centerX, _dH + (wallHeight - _dH) / 2, _eZ));

    // Kusen pintu akhir lorong
    group.add(box(0.14, _dH + 0.12, 0.16, _fMat, _lX, _dH / 2,        _eZ)); // kiri
    group.add(box(0.14, _dH + 0.12, 0.16, _fMat, _rX, _dH / 2,        _eZ)); // kanan
    group.add(box(_dW + 0.14, 0.13, 0.16, _fMat, CORRIDOR.centerX, _dH, _eZ)); // atas

    // Cahaya hangat di balik pintu — tertutup daun pintu selama pintu terkunci,
    // lalu terlihat saat pintu berayun terbuka di ending (bukan lagi ruang hampa gelap).
    const glow = new THREE.Mesh(
      getPlaneGeometry(_dW + 4.0, wallHeight + 1.0),
      new THREE.MeshBasicMaterial({ color: 0xfff1d6, fog: false })
    );
    glow.position.set(CORRIDOR.centerX, (wallHeight + 1.0) / 2 - 0.3, _eZ + _dW + 0.4); // di luar jangkauan ayunan daun pintu
    glow.rotation.y = Math.PI; // menghadap ke arah lorong (-Z)
    glow.name = 'cahaya-ujung-lorong'; // dimatikan di Jalan-jalan Sore (halaman terlihat apa adanya)
    group.add(glow);
  }

  return group;
}