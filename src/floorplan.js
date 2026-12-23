// src/floorplan.js — Denah gedung sekolah (koordinat dunia) & logika jendela
// ─────────────────────────────────────────────────────────────────────────────
// Sumber kebenaran untuk HUBUNGAN ANTAR-RUANG. Tiap jendela adalah lubang nyata
// di dinding, dan modul ini menentukan di dinding mana lubang itu boleh ada
// berdasarkan apa yang benar-benar berada di baliknya.
//
// Gedung berbentuk SATU PERSEGI PANJANG (dilihat dari atas, utara ke atas):
//
//   ┌─────────────┬──┬────────────┐ z = 46
//   │ toilet /    │  │   KANTIN   │
//   │ gudang      │L │            │
//   ├─────────────┤O ├────────────┤ z = 35.3
//   │    XI-D     │R │    XI-E    │
//   ├─────────────┤O ├────────────┤ z = 21.2
//   │    XI-A     │N │    XI-C    │
//   ├─────────────┴┬─┴──────┬─────┤ z = 7
//   │  ruang guru  │  XI-B  │teras│
//   └──────────────┴────────┴─────┘ z = -7
//
//   • Kelas cabang MENYAMPING: sisi panjangnya (14 m) sejajar lorong, sama seperti
//     XI-B. Murid menghadap ke kiri/kanan pintu; papan tulis di dinding pendek;
//     dinding panjang luar penuh jendela, dinding panjang dalam berisi pintu (di ujung
//     DEPAN, samping dinding papan tulis — seberang meja guru) + jendela dalam ke lorong. Arah hadap tiap deret dipilih supaya jendela luar
//     ada di sisi KIRI murid (tangan kanan tidak membayangi tulisan).
//   • Kedua deret sejajar & rata di kedua ujung; celah diisi ruang pelengkap
//     (ruang guru, toilet/gudang — terkunci). Teras beratap di samping XI-B
//     menjaga garis gedung tetap rapi tanpa menutup jendela XI-B.
//
//   • BLOCKS    — tapak tiap bangunan, termasuk tebal dinding
//   • behind()  — apa yang ada tepat di balik sebuah titik dinding: ruang lain atau luar
//   • Aturan jendela:
//       1. Jendela kelas dipasang di dinding panjang yang menghadap ke LUAR gedung.
//          Bila kedua dinding panjang menempel ruang lain, jendela pindah ke dinding
//          depan mengapit papan tulis.
//       2. Jendela lorong yang membelakangi sebuah kelas menjadi jendela DALAM:
//          dinding kelas itu ikut dilubangi di titik yang sama sehingga lorong ↔
//          kelas saling terlihat (isi kelas sungguhan, bukan gambar).
//       3. Jendela yang menghadap tembok/ruang buntu tidak dipasang.
//   • SITE      — zona halaman di sekitar gedung (dibangun exterior.js). Dipakai
//                 untuk label "apa yang terlihat" tiap jendela (inspect.js & tes).
import * as THREE from 'three';
import {
  CLASSROOM_SIZE, CORRIDOR, CORRIDOR_DOOR_SLOTS, CORRIDOR_WINDOW_SLOTS, WALL_THICKNESS, SIDE_ROOM_DOOR, CLASS_NAMES,
} from './environment.js';
import { CANTEEN, CANTEEN_WINDOW_Z } from './locations.js';
import { L } from './i18n.js';

const HW = CLASSROOM_SIZE.width / 2;
const HD = CLASSROOM_SIZE.depth / 2;
const WT = WALL_THICKNESS / 2;
const _Y = new THREE.Vector3(0, 1, 0);

// ═══════════════════════════════════════════════════════════════
// KELAS CABANG DI SAMPING LORONG (menyamping, dua deret sejajar)
// ═══════════════════════════════════════════════════════════════
const ROOM_PITCH = 2 * HD + WALL_THICKNESS;          // 14.15 m per kelas (dinding tidak bertumpuk)
const ROW_Z0 = CORRIDOR.startZ + WALL_THICKNESS;      // 7.15 — dinding selatan deret pertama
/** Urutan kelas di deretnya (0 = dekat XI-B) untuk satu slot pintu lorong. */
export function sideRoomRow(slot) { return Math.floor((slot.z - ROW_Z0) / ROOM_PITCH); }

/**
 * Posisi & rotasi grup kelas cabang untuk satu slot pintu lorong.
 *  kiri  : rotY 0  → papan di selatan, jendela luar di barat (kiri murid), pintu di timur (lorong)
 *  kanan : rotY π  → papan di utara,   jendela luar di timur (kiri murid), pintu di barat (lorong)
 * Dinding kelas digeser setebal dinding dari dinding lorong (tidak bertumpuk).
 */
export function sideRoomTransform(slot) {
  const z = ROW_Z0 + HD + sideRoomRow(slot) * ROOM_PITCH;
  const off = HW + WALL_THICKNESS;
  return slot.side === 'left'
    ? { x: slot.x - off, z, rotY: 0 }
    : { x: slot.x + off, z, rotY: Math.PI };
}
export function sideRoomToWorld(slot, lx, ly, lz) {
  const t = sideRoomTransform(slot);
  return new THREE.Vector3(lx, ly, lz).applyAxisAngle(_Y, t.rotY).add(new THREE.Vector3(t.x, 0, t.z));
}

// Ruang (kelas) sebagai bingkai koordinat lokal → dunia
function roomFrame(id, x, z, rotY) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const r = (v) => Math.round(v * 1e6) / 1e6;
  return {
    id, rotY,
    toWorld: (lx, lz) => ({ x: r(x + lx * c + lz * s), z: r(z - lx * s + lz * c) }),
    dirToWorld: (dx, dz) => ({ x: r(dx * c + dz * s), z: r(-dx * s + dz * c) }),
    toLocal: (wx, wz) => { const dx = wx - x, dz = wz - z; return { x: r(dx * c - dz * s), z: r(dx * s + dz * c) }; },
  };
}

// ═══════════════════════════════════════════════════════════════
// TAPAK BANGUNAN
// ═══════════════════════════════════════════════════════════════
function boundsOf(frame, x0, x1, z0, z1) {
  const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([lx, lz]) => frame.toWorld(lx, lz));
  return {
    x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)),
    z0: Math.min(...pts.map(p => p.z)), z1: Math.max(...pts.map(p => p.z)),
  };
}

const MAIN_FRAME = roomFrame('XI-B', 0, 0, 0);
const SIDE_FRAMES = {};
CORRIDOR_DOOR_SLOTS.forEach((slot, i) => {
  if (slot.kind === 'kantin') return;
  const t = sideRoomTransform(slot);
  SIDE_FRAMES[i] = roomFrame(CLASS_NAMES[i], t.x, t.z, t.rotY);
});

const CORR_BLOCK = {
  id: 'lorong', kind: 'lorong',
  x0: CORRIDOR.centerX - CORRIDOR.halfWidth - WT, x1: CORRIDOR.centerX + CORRIDOR.halfWidth + WT,
  z0: HD + WT, z1: CORRIDOR.endZ + WT,
};
const SIDE_BLOCKS = Object.entries(SIDE_FRAMES).map(([i, f]) => ({
  id: f.id, kind: 'kelas', slot: +i, ...boundsOf(f, -HW - WT, HW + WT, -HD - WT, HD + WT),
}));
const WEST_X = Math.min(...SIDE_BLOCKS.map(b => b.x0));                          // muka luar deret barat
const EAST_X = Math.max(...SIDE_BLOCKS.map(b => b.x1));                          // muka luar deret timur
const WEST_ROW_END = Math.max(...SIDE_BLOCKS.filter(b => b.x1 <= CORR_BLOCK.x0 + 0.01).map(b => b.z1));

/** Tapak seluruh gedung (satu persegi panjang) — atap & halaman memakai ini. */
export const BUILDING = { x0: WEST_X, x1: EAST_X, z0: -HD - WT, z1: CORRIDOR.endZ + WT };
/** Teras beratap di sisi jendela XI-B (terbuka — tidak menghalangi jendela). */
export const TERAS = { x0: HW + WT, x1: EAST_X, z0: -HD - WT, z1: HD + WT };

/** @type {{id:string, kind:'kelas'|'lorong'|'kantin'|'pelengkap', slot?:number, x0:number,x1:number,z0:number,z1:number}[]} */
export const BLOCKS = [
  { id: 'XI-B', kind: 'kelas', ...boundsOf(MAIN_FRAME, -HW - WT, HW + WT, -HD - WT, HD + WT) },
  CORR_BLOCK,
  ...SIDE_BLOCKS,
  { id: 'kantin', kind: 'kantin', x0: CANTEEN.xMin, x1: CANTEEN.xMax + WT, z0: CANTEEN.zMin - WT, z1: CANTEEN.zMax + WT },
  // Ruang pelengkap (tidak bisa dimasuki): menggenapkan gedung menjadi persegi panjang
  { id: 'ruang-guru', kind: 'pelengkap', x0: WEST_X, x1: -HW - WT, z0: -HD - WT, z1: HD + WT },
  { id: 'toilet', kind: 'pelengkap', x0: WEST_X, x1: CORR_BLOCK.x0, z0: WEST_ROW_END, z1: CORRIDOR.endZ + WT },
];

/** Flipchart rapat OSIS di XI-C (lokal kelas) — menghadap jendela lorong z = 14.4, petunjuk BULAN. */
// z digeser setengah daun jendela dari tiang tengah agar tulisan tidak tertutup kusen
export const OSIS_FLIPCHART = { room: 'XI-C', slot: CLASS_NAMES.indexOf('XI-C'), x: 2.2, z: -0.6 };
export function osisFlipchartWorld(y = 1.55) {
  return sideRoomToWorld(CORRIDOR_DOOR_SLOTS[OSIS_FLIPCHART.slot], OSIS_FLIPCHART.x, y, OSIS_FLIPCHART.z);
}

/** Pintu ruang pelengkap di lorong (terkunci) — dibangun decor.js, diperiksa lewat inspect.js. */
export const LOCKED_DOORS = [
  { id: 'toilet', z: 39.6, x: CORRIDOR.centerX - CORRIDOR.halfWidth, side: 'left' },
  { id: 'gudang', z: 43.0, x: CORRIDOR.centerX - CORRIDOR.halfWidth, side: 'left' },
];

/** Blok bangunan yang memuat titik (x, z), selain `exclude`. */
export function blockAt(x, z, exclude = null) {
  for (const b of BLOCKS) {
    if (b.id === exclude) continue;
    if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b;
  }
  return null;
}

/** Titik (x, z) di luar gedung (termasuk teras)? pad = kelonggaran di tepi dinding. */
export function isOutdoor(x, z, pad = 0.25) {
  return !blockAt(x, z) && !blockAt(x - pad, z) && !blockAt(x + pad, z) && !blockAt(x, z - pad) && !blockAt(x, z + pad);
}

/**
 * Apa yang ada di balik dinding: berjalan dari (x, z) searah (nx, nz).
 * @returns {{block: object, dist: number} | null} null = ruang terbuka (luar gedung)
 */
export function behind(x, z, nx, nz, { exclude = null, maxDist = 3 } = {}) {
  for (let d = 0.02; d <= maxDist; d += 0.05) {
    const b = blockAt(x + nx * d, z + nz * d, exclude);
    if (b) return { block: b, dist: +d.toFixed(2) };
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════
// PINTU KELAS CABANG (lokal) — ujung depan dinding panjang yang menempel lorong
// ═══════════════════════════════════════════════════════════════
/** { [slotIndex]: { wall, at, width, height } } */
export const SIDE_ROOM_DOORS = {};
for (const [i, f] of Object.entries(SIDE_FRAMES)) {
  const slot = CORRIDOR_DOOR_SLOTS[i];
  const nx = slot.side === 'left' ? -1 : 1;
  const lp = f.toLocal(slot.x + nx * WALL_THICKNESS, slot.z);
  SIDE_ROOM_DOORS[i] = { wall: lp.x > 0 ? 'right' : 'left', at: +lp.z.toFixed(3), ...SIDE_ROOM_DOOR };
  if (import.meta.env && import.meta.env.DEV && Math.abs(lp.z) + SIDE_ROOM_DOOR.width / 2 > HD - 0.3) {
    console.warn(`[denah] pintu ${f.id} terlalu dekat sudut kelas (z lokal ${lp.z})`);
  }
}

// ═══════════════════════════════════════════════════════════════
// ZONA HALAMAN (isi dibangun exterior.js)
// ═══════════════════════════════════════════════════════════════
const BX0 = BUILDING.x0 - 0.05, BX1 = BUILDING.x1 + 0.05;
const BZ0 = BUILDING.z0 - 0.05, BZ1 = BUILDING.z1 + 0.05;
export const SITE = {
  bounds: { x0: -30, x1: 46, z0: -24, z1: 60 }, // pagar keliling sekolah
  zones: [
    // Lapangan upacara & basket di sisi timur (jendela XI-B lewat teras, jendela XI-C)
    { id: 'lapangan', x0: BX1, x1: 46, z0: -24, z1: 20.5 },
    // Halaman rumput di depan XI-E & kantin, gedung kelas X di seberangnya
    { id: 'taman-timur', x0: BX1, x1: 46, z0: 20.5, z1: BZ1 },
    // Halaman belakang (utara) — tandon air
    { id: 'belakang', x0: -30, x1: 46, z0: BZ1, z1: 60 },
    // Kebun sekolah di sisi barat (jendela XI-D)
    { id: 'kebun', x0: -30, x1: BX0, z0: 21.2, z1: BZ1 },
    // Parkiran sepeda di sisi barat (jendela XI-A)
    { id: 'parkir', x0: -30, x1: BX0, z0: -24, z1: 21.2 },
    // Halaman depan (selatan) — gerbang sekolah
    { id: 'depan', x0: BX0, x1: BX1, z0: -24, z1: BZ0 },
  ],
};
export function zoneAt(x, z) {
  for (const zn of SITE.zones) if (x > zn.x0 && x < zn.x1 && z > zn.z0 && z < zn.z1) return zn.id;
  return 'luar';
}
/** Nama sudut halaman untuk pemain (Jalan-jalan Sore). 'luar' = teras XI-B (di dalam tapak gedung). */
export const YARD_NAMES = {
  lapangan: L('Lapangan upacara & basket', 'Assembly ground & basketball court'),
  'taman-timur': L('Taman rumput · gedung kelas X', 'The lawn · Year X building'),
  belakang: L('Halaman belakang · menara tandon air', 'Back yard · water tower'),
  kebun: L('Kebun sekolah', 'School garden'),
  parkir: L('Parkiran sepeda & mobil guru', "Bike shed & teachers' parking"),
  depan: L('Halaman depan · gerbang sekolah', 'Front yard · school gate'),
  luar: L('Teras XI-B', 'XI-B veranda'),
};
/** Di bawah atap gedung (ruang mana pun atau teras)? */
export function underRoof(x, z) {
  return x > BUILDING.x0 && x < BUILDING.x1 && z > BUILDING.z0 && z < BUILDING.z1;
}

// ═══════════════════════════════════════════════════════════════
// RENCANA JENDELA
// ═══════════════════════════════════════════════════════════════
const WIN_CLASS = { y: 1.8, w: 1.4, h: 1.2 };   // jendela luar kelas
const WIN_CORR  = { y: 1.9, w: 1.2, h: 1.0 };   // jendela lorong (dan pasangannya di kelas)

// Dinding lokal kelas: posisi bidang dinding & arah KELUAR
export const ROOM_WALLS = {
  right: { axis: 'z', at:  HW, n: [ 1, 0] },
  left:  { axis: 'z', at: -HW, n: [-1, 0] },
  front: { axis: 'x', at: -HD, n: [0, -1] },
  back:  { axis: 'x', at:  HD, n: [0,  1] },
};

/** Titik lokal (x, z) pada sebuah dinding: `at` sepanjang dinding, `off` ke arah luar dari bidang tengah dinding. */
function wallPoint(wall, along, off) {
  const W = ROOM_WALLS[wall];
  return W.axis === 'z'
    ? { x: W.at + W.n[0] * off, z: along }
    : { x: along, z: W.at + W.n[1] * off };
}

/** Jendela kelas (spesifikasi lokal) menghadap ke luar? Diperiksa di 3 titik selebar jendela. */
function specIsExterior(frame, spec) {
  const n = frame.dirToWorld(...ROOM_WALLS[spec.wall].n);
  for (const k of [-0.5, 0, 0.5]) {
    const lp = wallPoint(spec.wall, spec.at + k * (spec.w - 0.1), WT + 0.01);
    const p = frame.toWorld(lp.x, lp.z);
    if (behind(p.x, p.z, n.x, n.z, { exclude: frame.id, maxDist: 3 })) return false;
  }
  return true;
}

/** Aturan 1: dinding panjang yang menghadap luar → dinding depan → tanpa jendela luar. */
function planClassroomWindows(frame) {
  for (const wall of ['right', 'left']) {
    const specs = [-4, 0, 4].map(at => ({ wall, at, ...WIN_CLASS, kind: 'exterior' }));
    if (specs.every(s => specIsExterior(frame, s))) return specs;
  }
  const front = [-3.4, 3.4].map(at => ({ wall: 'front', at, ...WIN_CLASS, kind: 'exterior' }));
  if (front.every(s => specIsExterior(frame, s))) return front;
  return [];
}

export const MAIN_ROOM_WINDOWS = planClassroomWindows(MAIN_FRAME);
/** Spesifikasi jendela lokal per slot kelas cabang: { [slotIndex]: spec[] } */
export const SIDE_ROOM_WINDOWS = {};
for (const [i, f] of Object.entries(SIDE_FRAMES)) SIDE_ROOM_WINDOWS[i] = planClassroomWindows(f);

/** Aturan 2 & 3: jendela lorong — luar, dalam (ke kelas di baliknya), atau tidak dipasang. */
export const CORRIDOR_WINDOWS = [];
export const SKIPPED_WINDOWS = [];
for (const s of CORRIDOR_WINDOW_SLOTS) {
  const right = s.x > CORRIDOR.centerX;
  const nx = right ? 1 : -1;
  const hit = behind(s.x + nx * (WT + 0.01), s.z, nx, 0, { exclude: 'lorong', maxDist: 3 });
  if (!hit) {
    CORRIDOR_WINDOWS.push({ x: s.x, z: s.z, side: right ? 'right' : 'left', kind: 'exterior', ...WIN_CORR });
    continue;
  }
  const b = hit.block;
  if (b.kind === 'kelas' && b.slot !== undefined && hit.dist < 0.3) {
    // Titik yang sama di dinding kelas itu (koordinat lokal kelas)
    const f = SIDE_FRAMES[b.slot];
    const lp = f.toLocal(s.x + nx * WALL_THICKNESS, s.z);
    const onSide = Math.abs(Math.abs(lp.x) - HW) < 0.2;
    const wall = onSide ? (lp.x > 0 ? 'right' : 'left') : (lp.z > 0 ? 'back' : 'front');
    const at = onSide ? lp.z : lp.x;
    const half = onSide ? HD : HW;
    const door = SIDE_ROOM_DOORS[b.slot];
    const clearDoor = !(door.wall === wall && Math.abs(at - door.at) < door.width / 2 + WIN_CORR.w / 2 + 0.25);
    if (Math.abs(at) + WIN_CORR.w / 2 < half - 0.3 && clearDoor) {
      CORRIDOR_WINDOWS.push({ x: s.x, z: s.z, side: right ? 'right' : 'left', kind: 'interior', room: b.id, roomSlot: b.slot, ...WIN_CORR });
      SIDE_ROOM_WINDOWS[b.slot].push({ wall, at: +at.toFixed(3), ...WIN_CORR, kind: 'interior', glass: false, to: 'lorong' });
      continue;
    }
  }
  SKIPPED_WINDOWS.push({ x: s.x, z: s.z, reason: `menghadap ${b.id} (${hit.dist} m)` });
}

// ═══════════════════════════════════════════════════════════════
// DAFTAR JENDELA (koordinat dunia) — dipakai berkas cahaya, inspect & tes
// ═══════════════════════════════════════════════════════════════
/**
 * @type {{id:string, room:string, kind:'exterior'|'interior', c:THREE.Vector3, n:THREE.Vector3,
 *         w:number, h:number, sees:string, wall?:string}[]}
 *   c = pusat kaca (sisi dalam ruangan), n = arah KELUAR (mendatar)
 */
export const WINDOWS = [];

function seesFrom(c, n) {
  const p = c.clone().addScaledVector(n, 5);
  return zoneAt(p.x, p.z);
}
function addRoomWindows(frame, specs) {
  specs.forEach((s, k) => {
    const nl = ROOM_WALLS[s.wall].n;
    const n = frame.dirToWorld(nl[0], nl[1]);
    const lp = wallPoint(s.wall, s.at, -WT - 0.005); // muka dinding sisi dalam
    const p = frame.toWorld(lp.x, lp.z);
    const c = new THREE.Vector3(p.x, s.y, p.z);
    const nv = new THREE.Vector3(n.x, 0, n.z).normalize();
    WINDOWS.push({
      id: `${frame.id}-${s.wall}-${k}`, room: frame.id, wall: s.wall, kind: s.kind, c, n: nv, w: s.w, h: s.h,
      sees: s.kind === 'interior' ? s.to : seesFrom(c, nv),
    });
  });
}
addRoomWindows(MAIN_FRAME, MAIN_ROOM_WINDOWS);
for (const [i, f] of Object.entries(SIDE_FRAMES)) addRoomWindows(f, SIDE_ROOM_WINDOWS[i]);
CORRIDOR_WINDOWS.forEach((w, k) => {
  const nx = w.side === 'right' ? 1 : -1;
  const c = new THREE.Vector3(w.x - nx * 0.08, w.y, w.z);
  const n = new THREE.Vector3(nx, 0, 0);
  WINDOWS.push({
    id: `lorong-${k}`, room: 'lorong', wall: w.side, kind: w.kind, c, n, w: w.w, h: w.h,
    sees: w.kind === 'interior' ? w.room : seesFrom(c, n),
  });
});
for (const z of CANTEEN_WINDOW_Z) {
  const c = new THREE.Vector3(CANTEEN.xMax - 0.08, 1.85, z);
  const n = new THREE.Vector3(1, 0, 0);
  WINDOWS.push({ id: `kantin-${z}`, room: 'kantin', wall: 'east', kind: 'exterior', c, n, w: 1.8, h: 1.3, sees: seesFrom(c, n) });
}

/**
 * Periksa ulang seluruh jendela terhadap denah:
 *  • jendela luar  → tidak ada bangunan dalam 3 m di baliknya (di 3 titik selebar kaca)
 *  • jendela dalam → di baliknya langsung ruang yang disebut, dan ruang itu punya
 *                    lubang pasangan di titik yang sama
 */
export function auditWindows() {
  const problems = [];
  for (const w of WINDOWS) {
    const ax = new THREE.Vector3(-w.n.z, 0, w.n.x);
    for (const k of [-0.45, 0, 0.45]) {
      // c ada di muka dalam dinding → lompat setebal dinding agar mulai tepat di luar muka luarnya
      const p = w.c.clone().addScaledVector(ax, k * w.w).addScaledVector(w.n, WALL_THICKNESS + 0.02);
      const hit = behind(p.x, p.z, w.n.x, w.n.z, { exclude: w.room, maxDist: 3 });
      if (w.kind === 'exterior' && hit) { problems.push(`${w.id}: jendela luar menghadap ${hit.block.id} (${hit.dist} m)`); break; }
      if (w.kind === 'interior' && (!hit || hit.block.id !== w.sees || hit.dist > 0.3)) {
        problems.push(`${w.id}: jendela dalam tidak langsung ke ${w.sees}`); break;
      }
    }
    if (w.kind === 'interior') {
      const mate = WINDOWS.find(o => o !== w && o.room === w.sees && o.kind === 'interior' && o.sees === w.room
        && Math.abs(o.c.z - w.c.z) + Math.abs(o.c.x - w.c.x) < 0.5 && Math.abs(o.c.y - w.c.y) < 0.01);
      if (!mate) problems.push(`${w.id}: tidak ada lubang pasangan di ${w.sees}`);
    }
    if (w.kind === 'exterior' && w.sees === 'luar') problems.push(`${w.id}: pemandangan di luar zona halaman`);
  }
  return { ok: problems.length === 0, problems, skipped: SKIPPED_WINDOWS.slice() };
}

/** Ringkasan untuk tes / debug. */
export function windowsDebug() {
  return WINDOWS.map(w => ({
    id: w.id, room: w.room, kind: w.kind, sees: w.sees, wall: w.wall,
    c: w.c.toArray().map(v => +v.toFixed(3)), n: [+w.n.x.toFixed(3), +w.n.z.toFixed(3)], w: w.w, h: w.h,
  }));
}

/** Denah ringkas untuk tes / peta: blok, pintu, arah hadap kelas. */
export function floorplanDebug() {
  return {
    building: { ...BUILDING }, teras: { ...TERAS },
    blocks: BLOCKS.map(b => ({ id: b.id, kind: b.kind, x0: +b.x0.toFixed(3), x1: +b.x1.toFixed(3), z0: +b.z0.toFixed(3), z1: +b.z1.toFixed(3) })),
    doors: Object.fromEntries(Object.entries(SIDE_ROOM_DOORS).map(([i, d]) => [CLASS_NAMES[i], { ...d }])),
    rooms: Object.fromEntries(Object.entries(SIDE_FRAMES).map(([i, f]) => {
      const t = sideRoomTransform(CORRIDOR_DOOR_SLOTS[i]);
      // arah hadap murid (lokal -Z) & arah jendela luar di dunia
      const face = f.dirToWorld(0, -1);
      const win = SIDE_ROOM_WINDOWS[i].find(w => w.kind === 'exterior');
      const wn = win ? f.dirToWorld(...ROOM_WALLS[win.wall].n) : null;
      return [f.id, { x: t.x, z: t.z, rotY: +t.rotY.toFixed(4), face: [face.x, face.z], windowDir: wn && [wn.x, wn.z], windowWall: win && win.wall }];
    })),
    locked: LOCKED_DOORS.map(d => ({ ...d })),
  };
}

if (import.meta.env && import.meta.env.DEV) {
  const a = auditWindows();
  if (!a.ok) console.warn('[denah] jendela tidak konsisten:', a.problems);
  if (a.skipped.length) console.info('[denah] jendela lorong tidak dipasang:', a.skipped);
}
