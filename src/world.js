// src/world.js — Dunia 3D: kelas, lorong, pintu, properti cerita, taman epilog
// ─────────────────────────────────────────────────────────────────────────────
// Modul ini hanya MEMBANGUN dan MENGANIMASIKAN dunia. Logika cerita ada di
// flow.js, pemain & kamera di player.js.
import * as THREE from 'three';

import { scene, hemiLight, ambientLight, dirLight, DIR_LIGHT_OFFSET } from './scene.js';
import {
  createClassroom, createCorridor, CLASSROOM_SIZE, CORRIDOR, CORRIDOR_DOOR_SLOTS,
  BACK_DOOR_GAP, EXIT_DOOR_GAP, CORRIDOR_DOOR_PANEL_WIDTH, CLASS_LAYOUT, classChair, classDesk,
  setClassroomActive, updateCeilingFans, WALL_THICKNESS, mergeStaticMeshes,
} from './environment.js';
import { bindDaylight, setDaylightOverride, createSunBeams } from './scenery.js';
import { buildCorridorDecor, CLASS_NAMES } from './decor.js';
import { createGardenAtmosphere } from './atmosphere.js';
import {
  createField, createSunsetSky, FIELD, MIKA_BENCH, FIELD_OBSTACLES,
  createCanteen, CANTEEN, CANTEEN_LIGHTS, CANTEEN_MEMORY_POS,
} from './locations.js';
import { registerRoomObstacles, initCollisionDoorState, addWorldObstacle, setObstacleActive, addDoorLeaf } from './collision.js';
import {
  sideRoomTransform, sideRoomToWorld, MAIN_ROOM_WINDOWS, SIDE_ROOM_WINDOWS, CORRIDOR_WINDOWS, WINDOWS, SIDE_ROOM_DOORS,
  OSIS_FLIPCHART, isOutdoor, BLOCKS, blockAt,
} from './floorplan.js';
import { createExterior, yardObstacles, setYardShadows } from './exterior.js';
import { MEMORIES } from './story.js';
import { L } from './i18n.js';
import { addStudents, setStudentsActive } from './students.js';

// ═══════════════════════════════════════════════════════════════
// KONSTANTA POSISI
// ═══════════════════════════════════════════════════════════════
export const HALF_D      = CLASSROOM_SIZE.depth / 2;
export const BACK_WALL_Z = HALF_D;   // z = 7
export const CX          = CORRIDOR.centerX;
export const SOS_Z       = 20;       // meja SOS di lorong
export const EXIT_Z      = 43.5;     // prop trigger akhir lorong (CORRIDOR.endZ = 46)
export const END_Z       = CORRIDOR.endZ;

// Catatan "M" di meja Cuking: meja berdua kolom ke-2 (Cuking di kursi kanan), baris ke-3 —
// dua baris di belakang bangku Mika (kursi kiri meja kolom yang sama, baris terdepan),
// sesuai isi catatan. Sedikit ke arah kursi Cuking dari pusat daun meja.
const CUKING_CHAIR = classChair(1, 1, 2), CUKING_DESK = classDesk(1, 2);
export const NOTE_POS = new THREE.Vector3(CUKING_CHAIR.x - 0.04, 0.779, CUKING_DESK.z - 0.04);

// Surat bersegel: kelas kosong pintu lorong ke-3 (kiri, z = 22.5)
export const SECRET_ROOM_SLOT = 2;
// Kantin: pintu lorong ke-5 (kanan, z = 39)
export const CANTEEN_SLOT = CORRIDOR_DOOR_SLOTS.findIndex(s => s.kind === 'kantin');

export const INDOOR_BOUNDS = { xMin: -25, xMax: 25, zMin: -HALF_D - 1, zMax: END_Z + 0.5 };
export const GARDEN_BOUNDS = {
  xMin: FIELD.centerX - FIELD.width / 2 + 0.45, xMax: FIELD.centerX + FIELD.width / 2 - 0.45,
  zMin: FIELD.centerZ - FIELD.depth / 2 + 0.45, zMax: FIELD.centerZ + FIELD.depth / 2 - 0.45,
};
export const GARDEN_SPAWN      = { x: FIELD.centerX, z: FIELD.centerZ - FIELD.depth / 2 + 1.6 };
export { MIKA_BENCH };
// Bangku menghadap -Z: Mika di sisi kiri dudukan, pemain di sisi kanan
export const MIKA_BENCH_SEAT   = new THREE.Vector3(MIKA_BENCH.x - 0.38, -0.345, MIKA_BENCH.z - 0.08);
export const PLAYER_BENCH_SEAT = { x: MIKA_BENCH.x + 0.42, z: MIKA_BENCH.z + 0.02 };
// Matahari senja di depan-kiri bangku (pemain & Mika menghadap -Z) — terlihat
// saat duduk, dan wajah Mika tersinari cahaya sore.
const SUN_DIR_GARDEN = new THREE.Vector3(-0.8, 0.26, -0.55).normalize();
/** Posisi piringan matahari di langit taman (untuk kamera Best End). */
export const GARDEN_SUN_POS = new THREE.Vector3(FIELD.centerX, 0, FIELD.centerZ).addScaledVector(SUN_DIR_GARDEN, 86);

export const P_BACK_DOOR = { x: BACK_DOOR_GAP.xLeft + BACK_DOOR_GAP.width / 2, z: BACK_WALL_Z };
export const P_SOS       = { x: CX, z: SOS_Z };
export const P_EXIT      = { x: CX, z: EXIT_Z };

// Arah matahari relatif pemain (diubah saat masuk taman)
export const sunOffset = DIR_LIGHT_OFFSET.clone();

/** Status pintu — dibaca collision.js lewat getter. */
export const doors = { backOpen: false, endOpen: false };

// ═══════════════════════════════════════════════════════════════
// KELAS + LORONG
// ═══════════════════════════════════════════════════════════════
// Jendela tiap ruang mengikuti denah (floorplan.js): hanya di dinding yang benar-benar
// menghadap ke luar, atau tembus ke ruang di baliknya (lorong ↔ kelas).
// Kursi yang dimiringkan untuk tugas piket (piket.js) tidak ikut digabung
// (jauh dari bangku Mika & meja Cuking): [x, z] lokal kelas utama
export const PIKET_CHAIRS = [classChair(3, -1, 1), classChair(0, 1, 3), classChair(3, -1, 3)].map(c => [c.x, c.z]);
export const mainRoom = createClassroom({
  doorGap: BACK_DOOR_GAP, windows: MAIN_ROOM_WINDOWS, movableChairs: PIKET_CHAIRS, merge: true,
});
mainRoom.name = 'kelas-XI-B';
setClassroomActive(mainRoom, true, true); // kelas kita: lampu menyala, kipas berputar
scene.add(mainRoom);
{
  const corridor = createCorridor({ windows: CORRIDOR_WINDOWS });
  corridor.name = 'lorong';
  const glow = corridor.getObjectByName('cahaya-ujung-lorong');
  if (glow) glow.userData.noMerge = true;       // dicari lewat nama (Jalan-jalan Sore)
  mergeStaticMeshes(corridor);                  // ±130 → ±30 draw call (per material)
  scene.add(corridor);
}
{
  // Dekor lorong digabung PER BLOK (lorong / kantin): hasil gabungan tetap berada di
  // dalam satu ruang, jadi culling halaman masih bisa menyembunyikannya per ruang.
  const decor = buildCorridorDecor();
  decor.name = 'dekor-lorong';
  decor.updateMatrixWorld(true);
  const sub = new Map(), bb = new THREE.Box3(), c = new THREE.Vector3();
  for (const o of [...decor.children]) {
    bb.setFromObject(o);
    if (bb.isEmpty()) continue;
    bb.getCenter(c);
    const id = (blockAt(c.x, c.z) || { id: 'lain' }).id;
    if (!sub.has(id)) { const g = new THREE.Group(); g.name = `dekor-${id}`; decor.add(g); sub.set(id, g); }
    sub.get(id).attach(o);
  }
  for (const g of sub.values()) mergeStaticMeshes(g);
  scene.add(decor);
}
bindDaylight({ dirLight, hemiLight, ambientLight, sunOffset });

// Halaman sekolah di sekeliling gedung (lapangan, kebun, parkiran, atap, langit) —
// inilah yang terlihat dari jendela luar. Disembunyikan saat pindah ke taman epilog.
const exterior = createExterior();
scene.add(exterior);

/**
 * Berkas cahaya matahari untuk jendela LUAR satu ruangan (jendela dalam tidak dilewati
 * sinar matahari langsung). createSunBeams sendiri menyembunyikan berkas dari jendela
 * yang membelakangi matahari.
 */
function sunBeamsFor(room, opts) {
  const list = WINDOWS.filter(w => w.room === room && w.kind === 'exterior')
    .map(w => ({ c: w.c, n: w.n.clone().negate(), w: w.w, h: w.h }));
  if (list.length) scene.add(createSunBeams(list, opts));
}
sunBeamsFor('XI-B');
sunBeamsFor('lorong', { dust: 40 });

// ── Pintu belakang kelas ─────────────────────────────────────
const backDoorPivot = new THREE.Group();
{
  const { xLeft, width, height } = BACK_DOOR_GAP;
  const xRight = xLeft + width;
  const dMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  backDoorPivot.position.set(xLeft, 0, BACK_WALL_Z); // pivot di tepi kiri bukaan
  scene.add(backDoorPivot);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.08), dMat);
  panel.position.set(width / 2, height / 2, 0);
  panel.castShadow = true;
  backDoorPivot.add(panel);
  // Gagang di kedua sisi daun pintu
  const knobMat = new THREE.MeshStandardMaterial({ color: 0xc9c9cf, roughness: 0.3, metalness: 0.85 });
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.008), knobMat);
    plate.position.set(width - 0.1, 1.0, s * 0.044);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.022), knobMat);
    lever.position.set(width - 0.14, 1.02, s * 0.068);
    backDoorPivot.add(plate, lever);
  }

  const fMat = new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 });
  for (const f of [
    { w: width + 0.15, h: 0.12,          x: xLeft + width / 2, y: height + 0.06 },
    { w: 0.12,         h: height + 0.12, x: xLeft - 0.07,      y: height / 2 + 0.06 },
    { w: 0.12,         h: height + 0.12, x: xRight + 0.07,     y: height / 2 + 0.06 },
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h, 0.16), fMat);
    m.position.set(f.x, f.y, BACK_WALL_Z);
    scene.add(m);
  }
}
/** @param {boolean} [instant] langsung terbuka penuh  @param {number} [wait] jeda (dtk) sampai tangan memegang gagang */
export function openBackDoor(instant = false, wait = 0) {
  doors.backOpen = true;
  backDoorWait = instant ? 0 : wait;
  if (instant) backDoorPivot.rotation.y = Math.PI / 2;
}
let backDoorWait = 0;

// Gagang yang sedang dipegang: titiknya ikut berayun bersama daun pintu, jadi tangan
// benar-benar menarik pintu itu (semua pintu kelas terbuka ke arah pemain).
const heldHandle = { pivot: null, local: new THREE.Vector3(), at: new THREE.Vector3() };
const Y_AXIS = new THREE.Vector3(0, 1, 0);
function moveHeldHandle() {
  const h = heldHandle;
  if (h.pivot) h.at.copy(h.local).applyAxisAngle(Y_AXIS, h.pivot.rotation.y).add(h.pivot.position);
}
/** @returns {THREE.Vector3} titik di dunia yang terus diperbarui updateWorld */
function holdHandle(pivot, x, y, z) {
  heldHandle.pivot = pivot;
  heldHandle.local.set(x, y, z);
  moveHeldHandle();
  return heldHandle.at;
}
/** Tuas pintu belakang kelas di sisi pemain — sasaran tangan saat membukanya. */
export function backDoorHandle() { return holdHandle(backDoorPivot, BACK_DOOR_GAP.width - 0.15, 1.03, -0.08); }

// ═══════════════════════════════════════════════════════════════
// PROPERTI CERITA
// ═══════════════════════════════════════════════════════════════

// ── Catatan terlipat di meja Cuking ──────────────────────────
export const noteGroup = new THREE.Group();
const notePaperMat = new THREE.MeshStandardMaterial({
  color: 0xe8dcc4, roughness: 0.92, emissive: 0xffe6c0, emissiveIntensity: 0.05,
});
{
  noteGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.14), notePaperMat));
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.003, 0.07), notePaperMat);
  flap.position.set(0, 0.009, -0.034);
  flap.rotation.x = -0.22;
  noteGroup.add(flap);
  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.004, 16),
    new THREE.MeshStandardMaterial({ color: 0xff79c6, emissive: 0xff79c6, emissiveIntensity: 0.6 })
  );
  seal.position.set(0.055, 0.004, 0.035);
  noteGroup.add(seal);
  // "Di luarnya hanya tertulis satu huruf: M" — tulisan tangan di sisi luar kertas
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.strokeStyle = '#5a2140'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); // goresan sekali tarik, sedikit miring
  g.moveTo(20, 106); g.quadraticCurveTo(30, 60, 42, 24); g.quadraticCurveTo(52, 58, 62, 84);
  g.quadraticCurveTo(78, 50, 96, 22); g.quadraticCurveTo(96, 66, 106, 104); g.quadraticCurveTo(110, 110, 118, 100);
  g.stroke();
  const inkTex = new THREE.CanvasTexture(cv);
  inkTex.colorSpace = THREE.SRGBColorSpace; inkTex.anisotropy = 8;
  const ink = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05),
    new THREE.MeshStandardMaterial({ map: inkTex, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  ink.rotation.x = -Math.PI / 2;
  ink.position.set(-0.045, 0.0026, 0.036);
  noteGroup.add(ink);
  noteGroup.position.copy(NOTE_POS);
  noteGroup.rotation.y = 0.35;
  scene.add(noteGroup);
}

// ── Meja SOS ─────────────────────────────────────────────────
{
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xc9992b, roughness: 0.7 }); // "meja kuning" di naskah & petunjuk
  const legMat   = new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.4, metalness: 0.6 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), tableMat);
  top.position.set(CX, 0.75, SOS_Z);
  top.castShadow = true;
  scene.add(top);
  const legGeo = new THREE.BoxGeometry(0.04, 0.725, 0.04);
  for (const [lx, lz] of [[0.35, 0.35], [-0.35, 0.35], [0.35, -0.35], [-0.35, -0.35]]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(CX + lx, 0.3625, SOS_Z + lz);
    leg.castShadow = true;
    scene.add(leg);
  }
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.04, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xffdd44, emissiveIntensity: 0.9 })
  );
  glow.position.set(CX, 0.795, SOS_Z);
  scene.add(glow);
  const sosLight = new THREE.PointLight(0xffdd44, 1.5, 4, 2);
  sosLight.position.set(CX, 2.4, SOS_Z);
  scene.add(sosLight);
  addWorldObstacle(CX - 0.42, CX + 0.42, SOS_Z - 0.42, SOS_Z + 0.42);
}

// ── Prop trigger akhir lorong ────────────────────────────────
const exitPropGroup = new THREE.Group();
const exitPropLight = new THREE.PointLight(0xff79c6, 2.2, 6, 2);
let exitPropOrb, exitPropObstacle;
{
  const pMat = new THREE.MeshStandardMaterial({ color: 0xff79c6, emissive: 0xff79c6, emissiveIntensity: 0.6 });
  const bMat = new THREE.MeshStandardMaterial({ color: 0x1e1e30, roughness: 0.6 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 28), pMat);
  disc.position.y = 0.02;
  exitPropGroup.add(disc);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.2, 12), bMat);
  pillar.position.y = 0.62;
  pillar.castShadow = true;
  exitPropGroup.add(pillar);
  exitPropOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), pMat);
  exitPropOrb.position.y = 1.28;
  exitPropGroup.add(exitPropOrb);
  exitPropGroup.position.set(CX, 0, EXIT_Z);
  scene.add(exitPropGroup);
  exitPropLight.position.set(CX, 2.8, EXIT_Z);
  scene.add(exitPropLight);
  exitPropObstacle = addWorldObstacle(CX - 0.12, CX + 0.12, EXIT_Z - 0.12, EXIT_Z + 0.12);
}
export function hideExitProp() {
  exitPropGroup.visible = false;
  setObstacleActive(exitPropObstacle, false); // tiangnya hilang → rintangannya juga
  exitPropLight.intensity = 0; // jangan remove: jumlah lampu tetap → tanpa compile ulang shader
}

// ── Pintu akhir lorong + gembok ──────────────────────────────
const endDoorPivot = new THREE.Group();
const padlock = new THREE.Group();
{
  const dW = EXIT_DOOR_GAP.width, dH = EXIT_DOOR_GAP.height;
  const dMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  endDoorPivot.position.set(CX - dW / 2, 0, END_Z);
  scene.add(endDoorPivot);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(dW, dH, 0.08), dMat);
  panel.position.set(dW / 2, dH / 2, 0);
  panel.castShadow = true;
  endDoorPivot.add(panel);

  const lockMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.8 });
  padlock.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.05), lockMat));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 16, Math.PI), lockMat);
  shackle.position.y = 0.05;
  padlock.add(shackle);
  padlock.position.set(dW - 0.14, 1.05, -0.07);
  endDoorPivot.add(padlock);
}
export function openEndDoor() {
  padlock.visible = false;
  doors.endOpen = true;
}

// Lantai pendek di balik pintu akhir, sampai bidang cahaya dari environment.js
// (z = END_Z + 1.6) — Mika berjalan di atasnya lalu "hilang ke dalam cahaya".
export const OUTSIDE_LIGHT_Z = END_Z + 1.6;
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7),
    new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CX, 0.002, END_Z + 0.85);
  scene.add(floor);
}

// ═══════════════════════════════════════════════════════════════
// PINTU KELAS DI LORONG + KELAS CABANG
// ═══════════════════════════════════════════════════════════════
// Posisi & rotasi kelas cabang ada di floorplan.js (denah) — diekspor ulang di sini
export { sideRoomTransform, sideRoomToWorld };

// Lampu dibuat sejak awal & hanya diubah intensitasnya — jumlah lampu tetap
// (menambah/menghapus lampu saat runtime = compile ulang semua shader → lag).
// Di atas meja guru (pojok depan sisi jendela — kelas cabang berjendela di dinding kiri lokal)
export const SECRET_ITEM_POS = sideRoomToWorld(CORRIDOR_DOOR_SLOTS[SECRET_ROOM_SLOT], -CLASS_LAYOUT.teacherX, 0.817, -HALF_D + 1.45);
export const secretItem = new THREE.Group();
const secretLight = new THREE.PointLight(0xff79c6, 0, 3.2, 2);
let secretSparkle = null;

// ── Kenangan: satu benda di tiap kelas kosong lainnya ─────────
function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// Kilau: inti kecil, pendar tipis, dan empat sinar halus — benda di bawahnya tetap terlihat
const sparkleTex = canvasTexture(128, 128, (c, w) => {
  const m = w / 2;
  const glow = (r, stops) => {
    const g = c.createRadialGradient(m, m, 0, m, m, r);
    for (const [at, a] of stops) g.addColorStop(at, `rgba(255,240,222,${a})`);
    c.fillStyle = g;
  };
  glow(m, [[0, 0.5], [0.18, 0.2], [0.5, 0.05], [1, 0]]);
  c.fillRect(0, 0, w, w);
  for (const a of [0, Math.PI / 2]) {
    c.save();
    c.translate(m, m); c.rotate(a); c.scale(1, 0.05); c.translate(-m, -m);
    glow(m, [[0, 1], [0.35, 0.55], [1, 0]]);
    c.fillRect(0, 0, w, w);
    c.restore();
  }
  glow(m * 0.2, [[0, 1], [1, 0]]);
  c.fillRect(0, 0, w, w);
});

/**
 * Benda kenangan digambar TEGAK (muka +Z, atas +Y) karena dipakai dua kali: direbahkan di
 * atas meja, lalu diperlihatkan di tangan Cuking saat diambil (hands.js).
 * userData.hold: setengah lebar & tinggi (m); ring = digantung pada cincinnya.
 */
function buildMemoryItem(id) {
  const g = new THREE.Group();
  const sheet = (w, h, tex, glow) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, side: THREE.DoubleSide,
  }));
  if (id === 'foto') {
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.003),
      new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.8 })));
    // "Aku dan Mika, main engklek di halaman" — mulai pudar
    const photo = sheet(0.084, 0.084, canvasTexture(256, 256, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#f0a583'); sky.addColorStop(1, '#f3c9a6');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d9a67e'; c.fillRect(0, 84, w, 62);                       // gedung sekolah
      c.fillStyle = '#8f5a45'; c.fillRect(0, 74, w, 12);
      c.fillStyle = '#a97a63'; for (let x = 14; x < w; x += 34) c.fillRect(x, 100, 18, 24);
      c.fillStyle = '#b79c86'; c.fillRect(0, 146, w, h - 146);                 // halaman
      c.strokeStyle = '#fff6e6'; c.lineWidth = 3;                              // kotak engklek dari kapur
      for (const [x, y, s] of [[112, 222, 34], [112, 194, 30], [98, 170, 26], [128, 170, 26]]) c.strokeRect(x, y, s, s * 0.7);
      const anak = (x, y, hair, shirt, arm) => {
        c.lineCap = 'round'; c.strokeStyle = '#4a3b52'; c.lineWidth = 9;
        c.beginPath(); c.moveTo(x - 5, y + 48); c.lineTo(x - 7, y + 82); c.moveTo(x + 6, y + 48); c.lineTo(x + 14, y + 66); c.stroke();
        c.strokeStyle = shirt; c.lineWidth = 8;
        c.beginPath(); c.moveTo(x - 10, y + 22); c.lineTo(x - 28, y + 22 - arm); c.moveTo(x + 10, y + 22); c.lineTo(x + 28, y + 26 - arm); c.stroke();
        c.fillStyle = shirt; c.fillRect(x - 13, y + 14, 26, 38);
        c.fillStyle = '#f2cdb0'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill();
        c.fillStyle = hair; c.beginPath(); c.arc(x, y - 3, 16, Math.PI, 0); c.fill();
        return [x, y];
      };
      c.fillStyle = '#5a3f78'; c.fillRect(74, 88, 34, 46);                     // rambut panjang Mika
      anak(91, 92, '#5a3f78', '#f4efe6', 14);
      c.fillStyle = '#3b2852'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(91 + s * 14, 84); c.lineTo(91 + s * 12, 66); c.lineTo(91 + s * 3, 77); c.fill(); }
      anak(176, 96, '#3a2c2a', '#2f2f36', 4);
      c.fillStyle = 'rgba(255,238,214,.22)'; c.fillRect(0, 0, w, h);           // pudar
    }), 0.16);
    photo.position.set(0, 0.012, 0.0021);
    g.add(photo);
    g.userData.hold = { halfW: 0.05, halfH: 0.06, lift: 0.002 };
  } else if (id === 'gantungan') {
    const metal = new THREE.MeshStandardMaterial({ color: 0xc0c0c8, metalness: 0.8, roughness: 0.3 });
    const pink  = new THREE.MeshStandardMaterial({ color: 0xf08fc8, roughness: 0.5, emissive: 0xff79c6, emissiveIntensity: 0.12 });
    const dark  = new THREE.MeshStandardMaterial({ color: 0x3a1f33, roughness: 0.4 });
    const blush = new THREE.MeshStandardMaterial({ color: 0xffd0e6, roughness: 0.6 });
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
    const ball = new THREE.SphereGeometry(1, 20, 14);
    // Cincin → tiga mata rantai → kepala kucing
    add(new THREE.TorusGeometry(0.016, 0.0021, 8, 24), metal, 0, 0, -0.012);
    const link = new THREE.TorusGeometry(0.0052, 0.0013, 6, 12);
    [-0.0195, -0.027, -0.0345].forEach((y, i) => { add(link, metal, 0, y, -0.012).rotation.y = i % 2 ? 0 : Math.PI / 2; });
    add(ball, pink, 0, -0.064, 0, 0.031, 0.026, 0.017);
    for (const s of [-1, 1]) {
      const ear = add(new THREE.ConeGeometry(0.011, 0.02, 4), pink, s * 0.018, -0.041, 0, 1, 1, 0.6);
      ear.rotation.z = -s * 0.35;
      add(ball, dark, s * 0.0115, -0.062, 0.0152, 0.0032, 0.0042, 0.002);     // mata
      add(ball, blush, s * 0.0185, -0.07, 0.0118, 0.0042, 0.0028, 0.002);     // pipi
      for (const k of [0, 1]) add(ball, dark, s * 0.024, -0.0665 - k * 0.0055, 0.0098, 0.006, 0.0005, 0.0005).rotation.y = s * 0.6; // kumis
    }
    add(ball, dark, 0, -0.0675, 0.0166, 0.0022, 0.0015, 0.0012);              // hidung
    g.userData.hold = { halfW: 0.031, halfH: 0.05, lift: 0.0165, ring: true };
  } else if (id === 'skor') {
    g.add(sheet(0.13, 0.16, canvasTexture(384, 480, (c, w, h) => {
      c.scale(3, 3); // digambar pada kisi 128 × 160
      c.fillStyle = '#efe8d6'; c.fillRect(0, 0, 128, 160);
      c.strokeStyle = '#9aa7c7'; c.lineWidth = 1;
      for (let i = 0; i <= 6; i++) {
        c.beginPath(); c.moveTo(14 + i * 17, 14); c.lineTo(14 + i * 17, 116); c.stroke();
        c.beginPath(); c.moveTo(14, 14 + i * 17); c.lineTo(116, 14 + i * 17); c.stroke();
      }
      c.font = 'bold 13px "Segoe Print", "Comic Sans MS", cursive'; c.textAlign = 'center';
      for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) {
        if ((r * 7 + k * 3) % 4 === 0) continue;
        c.fillStyle = (r + k) % 2 ? '#c94486' : '#3b5ba5';
        c.fillText((r * 5 + k) % 3 ? 'S' : 'O', 22.5 + k * 17, 27 + r * 17);
      }
      c.fillStyle = '#b01f56'; c.font = 'bold 9.5px "Segoe Print", "Comic Sans MS", cursive';
      c.fillText('Mika 41 — Cuking 38', 64, 134);
      c.font = '8.5px "Segoe Print", "Comic Sans MS", cursive';
      c.fillText(L('Revans kapan-kapan!', 'Rematch someday!'), 64, 149);
    }), 0.12));
    g.userData.hold = { halfW: 0.065, halfH: 0.08, lift: 0.002 };
  } else if (id === 'kupon') {
    g.add(sheet(0.15, 0.075, canvasTexture(512, 256, (c, w, h) => {
      c.scale(4, 4); // digambar pada kisi 128 × 64
      c.fillStyle = '#f6c6dc'; c.fillRect(0, 0, 128, 64);
      c.setLineDash([5, 4]); c.strokeStyle = '#b3204a'; c.lineWidth = 2; c.strokeRect(4, 4, 120, 56);
      c.fillStyle = '#b3204a'; c.textAlign = 'center';
      c.font = 'bold 14px "Segoe UI", sans-serif'; c.fillText(L('KUPON ES TEH', 'ICED TEA COUPON'), 64, 27);
      c.font = '11px "Segoe UI", sans-serif'; c.fillText(L('Beli 1 Gratis 1 ♥', 'Buy 1 Get 1 ♥'), 64, 45);
    }), 0.12));
    g.userData.hold = { halfW: 0.075, halfH: 0.0375, lift: 0.002 };
  }
  return g;
}

/** Kilau kecil di atas benda agar mudah ditemukan. */
function makeSparkle(color, size) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sparkleTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sp.scale.setScalar(size);
  return sp;
}
const MEMORY_YAW = { foto: -0.4, gantungan: 0.5, skor: 0.3, kupon: -0.5 };
/** Benda direbahkan (muka ke atas) + kilaunya. */
function layOnDesk(item, yaw) {
  const g = new THREE.Group();
  const flat = new THREE.Group();
  flat.rotation.set(-Math.PI / 2, 0, yaw);
  flat.position.y = item.userData.hold.lift;
  flat.add(item);
  g.add(flat);
  const sparkle = makeSparkle(0xffe2a8, 0.16);
  sparkle.position.y = 0.16;
  g.add(sparkle);
  g.userData.sparkle = sparkle;
  return g;
}

// ── Surat bersegel: amplop tertutup di meja guru kelas rahasia ──
{
  const paperTex = canvasTexture(480, 320, (c, w, h) => {
    c.fillStyle = '#d9c4a0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${i % 2 ? '120,90,50' : '255,245,220'},${(i % 7) * 0.008})`; c.fillRect((i * 97) % w, (i * 57) % h, 3, 1); }
    // Lipatan samping & bawah, lalu lidah amplop yang menutup dari atas
    c.strokeStyle = 'rgba(96,68,34,.45)'; c.lineWidth = 2.5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.44, h * 0.5); c.moveTo(w, h); c.lineTo(w * 0.56, h * 0.5); c.stroke();
    c.fillStyle = '#e2cfad'; c.shadowColor = 'rgba(70,45,15,.5)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2 - 14, h * 0.6); c.quadraticCurveTo(w / 2, h * 0.65, w / 2 + 14, h * 0.6); c.lineTo(w, 0); c.closePath(); c.fill();
    c.shadowColor = 'transparent'; c.stroke();
  });
  const plain = new THREE.MeshStandardMaterial({ color: 0xd9c4a0, roughness: 0.85 });
  const front = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.85, emissive: 0xff79c6, emissiveIntensity: 0.05 });
  const sealMat = new THREE.MeshStandardMaterial({ color: 0xc2185b, emissive: 0xff2d7a, emissiveIntensity: 0.35, roughness: 0.4 });
  // Rebah di meja (muka ke atas), sedikit miring
  const envelope = new THREE.Group();
  envelope.rotation.set(-Math.PI / 2, 0, 0.22);
  envelope.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.008), [plain, plain, plain, plain, front, plain]));
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.006, 24), sealMat);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.02, 0.006);
  envelope.add(seal);
  secretItem.add(envelope);
  secretSparkle = makeSparkle(0xff9ad5, 0.24);
  secretSparkle.position.y = 0.13;
  secretItem.add(secretSparkle);
  secretItem.position.copy(SECRET_ITEM_POS);
  secretItem.rotation.y = sideRoomTransform(CORRIDOR_DOOR_SLOTS[SECRET_ROOM_SLOT]).rotY + Math.PI; // terbaca dari sisi murid
  secretItem.visible = false; // tampil saat kelasnya dibuka
  scene.add(secretItem);
  secretLight.position.copy(SECRET_ITEM_POS).setY(1.9);
  scene.add(secretLight);
}

// Posisi lokal di kelas cabang (di atas meja siswa, tinggi daun meja 0.775)
const deskTop = (pair, row) => { const d = classDesk(pair, row); return [d.x, 0.779, d.z]; };
const MEMORY_LOCAL = {
  foto:      deskTop(2, 2),
  gantungan: deskTop(1, 2), // meja kosong di belakang anggota OSIS yang sedang rapat
  skor:      deskTop(2, 1),
};

/** item = bendanya sendiri (dipegang Cuking saat diambil), mesh = benda di meja beserta kilaunya.
 *  @type {{id:string, name:string, slot:number, pos:THREE.Vector3, item:THREE.Group, mesh:THREE.Group}[]} */
export const memoryItems = Object.entries(MEMORIES).map(([id, m]) => {
  const slot = CORRIDOR_DOOR_SLOTS[m.slot];
  const pos = m.slot === CANTEEN_SLOT ? CANTEEN_MEMORY_POS.clone() : sideRoomToWorld(slot, ...MEMORY_LOCAL[id]);
  const item = buildMemoryItem(id);
  item.name = id;
  const mesh = layOnDesk(item, MEMORY_YAW[id]);
  mesh.position.copy(pos);
  mesh.visible = false; // tampil saat kelasnya dibuka
  scene.add(mesh);
  return { id, name: m.name, slot: m.slot, pos, item, mesh };
});

export const corridorDoors = [];
{
  const doorMat  = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 });
  const sillMat  = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.6 });
  const glowSillMat = new THREE.MeshStandardMaterial({ color: 0xff79c6, emissive: 0xff79c6, emissiveIntensity: 0.85 });
  const paneMat  = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.12, metalness: 0.4, emissive: 0x1d2a33, emissiveIntensity: 0.6 });
  const knobMat  = new THREE.MeshStandardMaterial({ color: 0xc9c9cf, roughness: 0.3, metalness: 0.85 });
  const W = CORRIDOR_DOOR_PANEL_WIDTH, half = W / 2, leafW = half - 0.012;

  CORRIDOR_DOOR_SLOTS.forEach((slot, idx) => {
    const isLeft   = slot.side === 'left';
    const isSecret = idx === SECRET_ROOM_SLOT;
    // Pintu GANDA: dua daun @ 0.6 m, engsel di kedua tepi bukaan, berayun ke arah lorong
    const leaves = [-1, 1].map(s => {
      const pivot = new THREE.Group();
      pivot.position.set(slot.x, 0, slot.z + s * half);
      scene.add(pivot);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, leafW), doorMat);
      leaf.position.set(0, 1.0, -s * leafW / 2);
      leaf.castShadow = true;
      pivot.add(leaf);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.44, 0.24), paneMat); // kaca kecil
      pane.position.set(0, 1.42, -s * leafW / 2);
      pivot.add(pane);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.11), knobMat);
      knob.position.set(0, 1.0, -s * (leafW - 0.07));
      pivot.add(knob);
      return { pivot, knob, openAngle: (isLeft ? 1 : -1) * (s < 0 ? 1 : -1) * Math.PI / 2 };
    });

    const fxSign = isLeft ? 1 : -1;
    const fxBase = slot.x + fxSign * 0.076;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, W + 0.06), frameMat);
    frameTop.position.set(fxBase, 2.05, slot.z);
    scene.add(frameTop);
    const frameSides = [];
    for (const dz of [-(half + 0.03), half + 0.03]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 0.08), frameMat);
      f.position.set(fxBase, 1.0, slot.z + dz);
      scene.add(f);
      frameSides.push(f);
    }
    // Ambang lantai: menutup celah lantai lorong ↔ lantai kelas cabang
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, W), isSecret ? glowSillMat : sillMat);
    sill.position.set(slot.x - fxSign * 0.12, 0.004, slot.z);
    sill.receiveShadow = true;
    scene.add(sill);

    // Pintu kelas rahasia: cahaya pink merembes ke lantai LORONG lewat celah bawah pintu
    let spillMat = null, spillMesh = null, signMesh = null;
    if (isSecret) {
      const tex = canvasTexture(64, 4, (c, w, h) => {
        const grad = c.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = grad; c.fillRect(0, 0, w, h);
      });
      spillMat = new THREE.MeshBasicMaterial({
        color: 0xff79c6, map: tex, transparent: true, opacity: 0.6,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.7, W), spillMat);
      spill.rotation.x = -Math.PI / 2;
      if (!isLeft) spill.rotation.z = Math.PI;
      spill.position.set(slot.x + fxSign * 0.35, 0.008, slot.z);
      scene.add(spill);
      spillMesh = spill;
    }

    // Papan nama "KANTIN" di atas pintu (sisi lorong)
    if (slot.kind === 'kantin') {
      const signTex = canvasTexture(256, 64, (c, w, h) => {
        c.fillStyle = '#1f3a2c'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#c9a227'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
        c.fillStyle = '#ffe9a8'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(L('KANTIN', 'CANTEEN'), w / 2, h / 2 + 2);
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.35 }));
      sign.position.set(slot.x - 0.09, 2.62, slot.z);
      sign.rotation.y = -Math.PI / 2; // menghadap ke dalam lorong (-X)
      scene.add(sign);
      signMesh = sign;
    }

    corridorDoors.push({
      index: idx, leaves, pivot: leaves[0].pivot, openAngle: leaves[0].openAngle,
      parts: [frameTop, ...frameSides, sill, ...(spillMesh ? [spillMesh] : []), ...(signMesh ? [signMesh] : [])], // culling halaman
      slot, slotX: slot.x, slotZ: slot.z, isLeft, isSecret, isCanteen: slot.kind === 'kantin',
      sillMat: sill.material, spillMat,
      isOpen: false, classroomBuilt: false,
      memory: memoryItems.find(m => m.slot === idx) || null,
    });
  });
}
export const secretDoor = corridorDoors[SECRET_ROOM_SLOT];
export const canteenDoor = corridorDoors[CANTEEN_SLOT];

// ── Kelas cabang: dibangun SEJAK AWAL ─────────────────────────
// Isi kelas terlihat lewat jendela lorong & jendela luar sebelum pintunya dibuka,
// jadi ruangannya harus sudah ada. Tanpa PointLight (jumlah lampu tetap) dan mesh
// statisnya digabung per material (±15 draw call per kelas).
// Kelas MENYAMPING: pintu & jendela dalam di dinding panjang sisi lorong, jendela luar di
// dinding panjang seberangnya (kiri murid), papan tulis di dinding pendek.
for (const d of corridorDoors) {
  if (d.isCanteen) continue;
  const name = CLASS_NAMES[d.index];
  const rg = createClassroom({
    door: SIDE_ROOM_DOORS[d.index], withLights: false, board: name,
    windows: SIDE_ROOM_WINDOWS[d.index] || [], merge: true,
    belongings: name === 'XI-D' ? null : 1000 + d.index * 77, // kelas rahasia kosong melompong
  });
  const t = sideRoomTransform(d.slot);
  rg.position.set(t.x, 0, t.z);
  rg.rotation.y = t.rotY;
  rg.updateMatrixWorld(true);
  rg.name = `kelas-${name}`;
  scene.add(rg);
  registerRoomObstacles(rg, SIDE_ROOM_DOORS[d.index], rg.userData.teacherSide);
  d.room = rg;
  addStudents(name, rg);
  sunBeamsFor(name, { dust: 50 });
  if (name === OSIS_FLIPCHART.room) addOsisFlipchart(rg, d.slot);
}

// Flipchart rapat OSIS di XI-C — kertasnya menghadap jendela lorong (petunjuk BULAN)
function addOsisFlipchart(rg, slot) {
  const g = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.5, metalness: 0.5 });
  const tex = canvasTexture(360, 480, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,.08)'; for (let y = 60; y < h; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    const HANDF = '"Segoe Print", "Comic Sans MS", cursive';
    c.textAlign = 'center';
    c.fillStyle = '#1d3b8f'; c.font = `bold 40px ${HANDF}`; c.fillText(L('RAPAT OSIS', 'COUNCIL MTG'), w / 2, 62);
    c.fillStyle = '#2b2b2b'; c.font = `30px ${HANDF}`; c.fillText(L('Evaluasi', 'Review:'), w / 2, 140);
    c.fillStyle = '#c62828'; c.font = `bold 50px ${HANDF}`; c.fillText(L('KEMAH XI', 'YEAR XI CAMP'), w / 2, 210);
    c.font = `bold 66px ${HANDF}`; c.fillText(L('APRIL', 'APRIL'), w / 2, 300);
    c.strokeStyle = '#c62828'; c.lineWidth = 5; c.beginPath(); c.ellipse(w / 2, 280, 118, 50, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#2e7d32'; c.font = `24px ${HANDF}`;
    c.fillText(L('• foto kenangan → mading', '• photos → notice board'), w / 2, 380);
    c.fillText(L('• laporan dana', '• budget report'), w / 2, 420);
  });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  paper.position.set(0.03, 1.5, 0);
  paper.rotation.y = Math.PI / 2; // lokal +X = arah dinding lorong
  g.add(paper);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.05, 0.8), legMat);
  board.position.set(0, 1.5, 0);
  g.add(board);
  for (const [lx, lz, rz] of [[0.0, -0.32, -0.12], [0.0, 0.32, 0.12]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.9, 0.03), legMat);
    leg.position.set(lx, 0.93, lz); leg.rotation.x = rz; g.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.4, 0.03), legMat);
  back.position.set(-0.32, 0.68, 0); back.rotation.z = -0.25; g.add(back);
  g.position.set(OSIS_FLIPCHART.x, 0, OSIS_FLIPCHART.z);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  rg.add(g);
  const a = sideRoomToWorld(slot, OSIS_FLIPCHART.x - 0.45, 0, OSIS_FLIPCHART.z - 0.38);
  const b = sideRoomToWorld(slot, OSIS_FLIPCHART.x + 0.12, 0, OSIS_FLIPCHART.z + 0.38);
  addWorldObstacle(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z));
}

// ── Kelas lain "hidup": lampu & kipas mengikuti jam cerita dan cuaca ──
// (hanya emissive & putaran kipas — jumlah lampu di scene tetap)
const ROOM_SCHEDULE = {
  'XI-A': (min, rain) => min < 855 || rain > 0.4,  // piket kelas XI-A selesai ±14.15
  'XI-C': () => true,                               // rapat OSIS sampai sore
  'XI-D': () => false,                              // kelas kosong (rahasia)
  'XI-E': (min, rain) => min > 862 || rain > 0.3,   // ekskul mulai ±14.20 / hari mendung
};
const _roomActive = {};
/** Dipanggil tiap frame (main.js) dengan jam cerita (menit) & tingkat hujan. */
export function updateRoomActivity(storyMin, rain) {
  for (const d of corridorDoors) {
    if (!d.room) continue;
    const name = CLASS_NAMES[d.index];
    const on = !!(ROOM_SCHEDULE[name] && ROOM_SCHEDULE[name](storyMin, rain));
    setStudentsActive(name, on && !_yardOpen && !_lightsForgot[name]); // sekolah sepi saat Jalan-jalan Sore
    if (_lightsForgot[name] && !on) { if (_roomActive[name] !== true) { _roomActive[name] = true; setClassroomActive(d.room, true); } continue; }
    if (_roomActive[name] === on) continue;
    _roomActive[name] = on;
    setClassroomActive(d.room, on);
  }
}
export function getRoomActivity() { return { ..._roomActive }; }

// Lampu & kipas yang LUPA dimatikan (titipan Sinta, phone.js): tetap menyala setelah
// kegiatannya selesai sampai pemain menekan saklar di samping pintu.
const _lightsForgot = {};
export function setLightsForgotten(name, on) { _lightsForgot[name] = !!on; }
/** Posisi dunia saklar di samping pintu sebuah kelas cabang. */
export function roomSwitchWorld(name) {
  const d = corridorDoors.find(x => CLASS_NAMES[x.index] === name);
  if (!d || !d.room || !d.room.userData.switchLocal) return null;
  return d.room.localToWorld(d.room.userData.switchLocal.clone());
}
/** Posisi dunia sebuah titik lokal kelas cabang (mis. meja tujuan surat Rara). */
export function roomLocalToWorld(name, x, y, z) {
  const d = corridorDoors.find(q => CLASS_NAMES[q.index] === name);
  if (!d || !d.room) return null;
  d.room.updateMatrixWorld(true);
  return d.room.localToWorld(new THREE.Vector3(x, y, z));
}
/** Tambahkan benda kecil ke grup kelas cabang (ikut tersembunyi saat kelasnya di-cull). */
export function addToRoom(name, obj) {
  const d = corridorDoors.find(q => CLASS_NAMES[q.index] === name);
  if (!d || !d.room) return false;
  d.room.add(obj);
  return true;
}

// ── Kantin: dibangun & terlihat sejak awal (jendelanya menghadap taman timur) ──
const canteen = createCanteen({
  menuTitle: L('KANTIN BU SRI', "MRS. SRI'S CANTEEN"),
  menuLines: L(
    ['Nasi Goreng ....... 10rb', 'Mie Ayam ........... 12rb', 'Gorengan .............. 1rb', 'Es Teh ................. 3rb'],
    ['Fried Rice ......... 10k', 'Chicken Noodle ..... 12k', 'Fritters ............ 1k', 'Iced Tea ............ 3k'],
  ),
});
canteen.group.name = 'kantin';
mergeStaticMeshes(canteen.group);                  // statis seluruhnya: ±140 → ±25 draw call
scene.add(canteen.group);
for (const [xMin, xMax, zMin, zMax, tall] of canteen.obstacles) addWorldObstacle(xMin, xMax, zMin, zMax, !!tall);
// Lampu kantin dibuat sejak awal dengan intensitas 0 (jumlah lampu tetap)
const canteenLights = CANTEEN_LIGHTS.map(([x, z]) => {
  const l = new THREE.PointLight(0xfff1d6, 0, 9, 1.5);
  l.position.set(x, CANTEEN.height - 0.25, z);
  scene.add(l);
  return l;
});

/**
 * Buka pintu kelas lorong. Ruangannya sudah ada sejak awal; saat pertama dibuka
 * benda cerita di dalamnya (surat / kenangan) dimunculkan.
 * @param {object} d  entri corridorDoors
 * @param {{instant?:boolean, wait?:number, secretCollected?:boolean, memoriesCollected?:string[]}} [opts]
 *   wait = jeda (dtk) sebelum daun pintu berayun: tangan meraih gagangnya dulu
 */
export function openCorridorDoor(d, opts = {}) {
  d.isOpen = true;
  d.wait = opts.instant ? 0 : opts.wait || 0;
  if (opts.instant) for (const lf of d.leaves) lf.pivot.rotation.y = lf.openAngle;
  if (d.classroomBuilt) return;
  d.classroomBuilt = true; // "sudah pernah dibuka" — nama lama dipertahankan
  if (d.isCanteen) {
    for (const l of canteenLights) l.intensity = 4.2;
    if (d.memory && !(opts.memoriesCollected || []).includes(d.memory.id)) d.memory.mesh.visible = true;
    return;
  }
  if (d.isSecret && !opts.secretCollected) {
    secretItem.visible = true;
    secretLight.intensity = 1.6;
  }
  if (d.memory && !(opts.memoriesCollected || []).includes(d.memory.id)) d.memory.mesh.visible = true;
}

/** Gagang pintu kelas lorong yang paling dekat dengan sebuah titik; ikut berayun bersama daunnya. */
export function corridorDoorHandle(d, near) {
  const side = Math.sign(near.x - d.slotX) || 1; // sisi daun pintu tempat pemain berdiri
  const lf = d.leaves.reduce((a, b) => (Math.abs(a.pivot.position.z + a.knob.position.z - near.z) <= Math.abs(b.pivot.position.z + b.knob.position.z - near.z) ? a : b));
  return holdHandle(lf.pivot, side * 0.055, lf.knob.position.y, lf.knob.position.z);
}

export function takeSecretItem() {
  secretItem.visible = false;
  secretLight.intensity = 0;
  secretDoor.sillMat.emissiveIntensity = 0.12;
  secretDoor.spillMat.opacity = 0;
}

export function takeMemory(item) {
  item.mesh.visible = false;
}

initCollisionDoorState(
  { get isBackDoorOpen() { return doors.backOpen; }, get isEndDoorOpen() { return doors.endOpen; } },
  corridorDoors
);
// Daun pintu yang terbuka ikut menahan pemain (arahnya sama dengan sudut buka di updateWorld)
// swing: engsel tiap daun (+ arah ke tengah bukaan), arah bukanya & panjang daun — dipakai
// juga oleh player.stepBackFromDoor
for (const d of corridorDoors) {
  const len = CORRIDOR_DOOR_PANEL_WIDTH / 2;
  d.swing = {
    out: { x: d.isLeft ? 1 : -1, z: 0 }, len, // berayun ke arah lorong
    hinges: [-1, 1].map(s => ({ x: d.slotX, z: d.slotZ + s * len, inward: { x: 0, z: -s } })),
  };
  for (const h of d.swing.hinges) addDoorLeaf(h, d.swing.out, h.inward, len, () => d.isOpen);
}
export const BACK_DOOR_SWING = {
  out: { x: 0, z: -1 }, len: BACK_DOOR_GAP.width,
  hinges: [{ x: BACK_DOOR_GAP.xLeft, z: BACK_WALL_Z, inward: { x: 1, z: 0 } }],
};
addDoorLeaf(BACK_DOOR_SWING.hinges[0], BACK_DOOR_SWING.out, BACK_DOOR_SWING.hinges[0].inward, BACK_DOOR_SWING.len, () => doors.backOpen);
addDoorLeaf({ x: CX - EXIT_DOOR_GAP.width / 2, z: END_Z }, { x: 0, z: 1 }, { x: 1, z: 0 }, EXIT_DOOR_GAP.width, () => doors.endOpen);

// ═══════════════════════════════════════════════════════════════
// TAMAN BELAKANG (EPILOG) — dibangun sejak awal, disembunyikan
// ═══════════════════════════════════════════════════════════════
const fieldGroup = mergeStaticMeshes(createField()); // ±200 pohon, pagar & bangku → satu mesh per material
fieldGroup.add(createGardenAtmosphere()); // rumput bergoyang, daun gugur, pegunungan, gedung sekolah
fieldGroup.visible = false;
scene.add(fieldGroup);
const skyGroup = createSunsetSky(new THREE.Vector3(FIELD.centerX, 0, FIELD.centerZ), SUN_DIR_GARDEN);
skyGroup.visible = false;
scene.add(skyGroup);
for (const [xMin, xMax, zMin, zMax] of FIELD_OBSTACLES) addWorldObstacle(xMin, xMax, zMin, zMax);

/** Tampilkan taman: langit senja & cahaya hangat (hanya warna/intensitas → tanpa compile ulang). */
// Senja cerah vs mendung gerimis — dicampur oleh setGardenRain (0…1)
const GARDEN_SKY = {
  clear: { bg: 0xe9b48a, fog: 0xe2a47c, fogD: 0.011, hemi: 0xffd9b0, hemiI: 0.95, amb: 0xffe4c8, ambI: 0.3, sun: 0xffb27a, sunI: 2.1 },
  rain:  { bg: 0x8d939b, fog: 0x8a9098, fogD: 0.022, hemi: 0xc9d2dc, hemiI: 0.9,  amb: 0xd6dce4, ambI: 0.42, sun: 0xb9c3cf, sunI: 0.55 },
};
const _ca = new THREE.Color(), _cb = new THREE.Color();
const mixHex = (a, b, k) => _ca.set(a).lerp(_cb.set(b), k);
let _gardenRain = 0;

// Payung biru terselip di sandaran bangku (hanya saat hujan)
const umbrella = new THREE.Group();
{
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x7d9de3, roughness: 0.55, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.34, 8, 1, true), canopyMat);
  canopy.position.y = 1.02;
  canopy.castShadow = true;
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.5, metalness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.25, 6), ribMat);
  pole.position.y = 0.55;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), ribMat);
  tip.position.y = 1.2;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), ribMat);
  handle.position.set(0.05, -0.08, 0);
  handle.rotation.z = Math.PI;
  umbrella.add(canopy, pole, tip, handle);
  umbrella.position.set(MIKA_BENCH.x + 0.02, 0.78, MIKA_BENCH.z + 0.26);
  umbrella.rotation.set(-0.16, 0, 0.05);
  umbrella.visible = false;
  scene.add(umbrella);
}

// Kubah mendung (abu-abu, transparan) di atas langit senja — memudar saat hujan reda
const rainDome = (() => {
  const R = 88;
  const geo = new THREE.SphereGeometry(R, 24, 12);
  const top = new THREE.Color(0x5a616b), hor = new THREE.Color(0x9ba2aa), c = new THREE.Color();
  const pos = geo.attributes.position, colors = [];
  for (let i = 0; i < pos.count; i++) {
    c.copy(hor).lerp(top, THREE.MathUtils.clamp(pos.getY(i) / R / 0.7, 0, 1));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, transparent: true, opacity: 0,
  }));
  m.visible = false;
  skyGroup.add(m);
  return m;
})();

function applyGardenLights() {
  const k = _gardenRain;
  const A = GARDEN_SKY.clear, B = GARDEN_SKY.rain;
  scene.background.copy(mixHex(A.bg, B.bg, k));
  scene.fog.color.copy(mixHex(A.fog, B.fog, k));
  scene.fog.density = A.fogD + (B.fogD - A.fogD) * k;
  hemiLight.color.copy(mixHex(A.hemi, B.hemi, k));
  hemiLight.groundColor.set(0x4a6b34);
  hemiLight.intensity = A.hemiI + (B.hemiI - A.hemiI) * k;
  ambientLight.color.copy(mixHex(A.amb, B.amb, k));
  ambientLight.intensity = A.ambI + (B.ambI - A.ambI) * k;
  dirLight.color.copy(mixHex(A.sun, B.sun, k));
  dirLight.intensity = A.sunI + (B.sunI - A.sunI) * k;
  // Kubah langit: warna senja diredam abu-abu; matahari tertutup awan
  const sun = skyGroup.children[1];
  sun.material.opacity = 0.95 * (1 - k * 0.92);
  rainDome.material.opacity = 0.93 * k;
  rainDome.visible = k > 0.005;
  umbrella.visible = fieldGroup.visible && k > 0.35;
}

/** Tampilkan taman: langit senja & cahaya hangat (hanya warna/intensitas → tanpa compile ulang). */
export function applyGardenAtmosphere(camera) {
  fieldGroup.visible = true;
  skyGroup.visible   = true;
  exterior.visible   = false; // halaman gedung (dan langitnya) tidak dipakai di taman epilog
  camera.far = 160;
  camera.updateProjectionMatrix();
  setDaylightOverride(true); // senja taman diatur di sini, bukan oleh jam cerita
  sunOffset.copy(SUN_DIR_GARDEN).multiplyScalar(16);
  applyGardenLights();
}

/** Cuaca taman (0 senja cerah … 1 mendung gerimis). Hujan reda = nilai turun pelan. */
export function setGardenRain(r) {
  r = Math.max(0, Math.min(1, r));
  if (Math.abs(r - _gardenRain) < 0.002) return;
  _gardenRain = r;
  if (fieldGroup.visible) applyGardenLights();
}
export function isUmbrellaVisible() { return umbrella.visible; }

/** Taman epilog sedang tampil? */
export function isGardenVisible() { return fieldGroup.visible; }

/** Objek tersembunyi yang perlu di-compile saat loading (hindari patah-patah). */
export function hiddenForPrecompile() {
  return [fieldGroup, skyGroup, rainDome, umbrella, secretItem, canteen.group, ...memoryItems.map(m => m.mesh)];
}

// ═══════════════════════════════════════════════════════════════
// JALAN-JALAN SORE — sekolah dibuka seluruhnya, halaman bisa dikunjungi
// ═══════════════════════════════════════════════════════════════
let _yardOpen = false;
/** Buka semua pintu (termasuk pintu ujung lorong ke halaman belakang) dan pasang rintangan halaman. */
export function openSchoolForWalk() {
  if (_yardOpen) return;
  _yardOpen = true;
  openBackDoor(true);
  const allMemories = memoryItems.map(m => m.id);
  for (const d of corridorDoors) {
    if (!d.isOpen) openCorridorDoor(d, { instant: true, secretCollected: true, memoriesCollected: allMemories });
  }
  takeSecretItem(); // cahaya merah muda kelas rahasia padam
  openEndDoor();
  hideExitProp();
  // Bidang cahaya putih di balik pintu ujung hanya untuk momen cerita — di sini halaman terlihat apa adanya
  const glow = scene.getObjectByName('cahaya-ujung-lorong');
  if (glow) glow.visible = false;
  for (const [x0, x1, z0, z1, tall] of yardObstacles()) addWorldObstacle(x0, x1, z0, z1, tall);
  setYardShadows({ receive: true });
}
export function isYardOpen() { return _yardOpen; }

// Matahari di halaman (Jalan-jalan Sore): area bayangan ±10 m cukup untuk ruangan,
// tetapi di halaman batasnya terlihat — bayangan pohon 12 m di depan belum muncul.
// Selama pemain di luar, area diperlebar ±20 m dan matahari dijauhkan (×2.4) agar
// pohon tinggi di arah matahari tetap masuk kamera bayangannya.
const _sun0 = { half: dirLight.shadow.camera.right, far: dirLight.shadow.camera.far };
let _sunWide = false;
export const sunReach = { k: 1 };

// ── Culling isi ruangan (Jalan-jalan Sore, pemain & kamera di halaman) ──────
// Dari halaman, frustum culling biasa tetap menggambar isi SEMUA ruangan di balik
// dinding (±50 draw call per kelas, ±300 untuk lorong + dekornya). Isi sebuah
// ruangan hanya bisa terlihat lewat:
//   • jendela luarnya — kamera harus berada di sisi luar bidang dinding jendela itu;
//   • pintunya di lorong — dilihat menembus pintu ujung lorong yang terbuka;
//   • (lorong saja) menembus sebuah kelas yang terlihat: lewat pintu/jendela dalam
//     kelas itu — dihitung hanya bila kamera ≤ 12 m dari jendela luarnya (lebih jauh,
//     lorong di balik dua kaca & satu ruangan tinggal beberapa piksel).
// Bila tidak mungkin terlihat, isinya (mesh yang seluruhnya di dalam muka dalam
// dinding) tidak digambar. Pintu lorong ikut dua ruang: tampil bila salah satunya
// terlihat. Dinding, lantai, jendela & kaca tidak pernah disembunyikan.
// Disembunyikan lewat LAYER kamera (bukan .visible): logika lain yang menyalakan/
// mematikan benda (jadwal siswa, item kenangan) tidak tertimpa; pass bayangan juga
// menguji layer kamera utama, jadi benda itu ikut keluar dari peta bayangan.
// Saat status berganti kamera tepat sebidang dinding jendela → tidak terlihat "pop".
const CULL_LAYER = 21;
const CORRIDOR_SEE_THROUGH = 12;
let _roomCull = null;
function buildRoomCull() {
  const views = [];
  const box = new THREE.Box3();
  const END = { z: CORRIDOR.endZ, x0: CX - EXIT_DOOR_GAP.width / 2 + 0.05, x1: CX + EXIT_DOOR_GAP.width / 2 - 0.05 };
  const taken = new Set();
  // Batas blok = muka LUAR dinding; m = tebal dinding − 5 mm → mesh harus seluruhnya di
  // dalam muka DALAM dinding. Dinding (menembus tebal tembok, juga muka luarnya yang
  // terlihat dari halaman) tidak pernah lolos; poster/loker/papan yang menempel lolos.
  const inside = (o, blk, m = WALL_THICKNESS - 0.005) => {
    box.setFromObject(o);
    if (box.isEmpty()) return false;
    return box.min.x > blk.x0 + m && box.max.x < blk.x1 - m && box.min.z > blk.z0 + m && box.max.z < blk.z1 - m;
  };
  const cullable = o => (o.isMesh || o.isPoints || o.isSprite) && !o.isSkinnedMesh && !o.userData.glass && o.layers.mask === 1 && !taken.has(o);
  for (const blk of BLOCKS) {
    if (blk.kind !== 'kelas' && blk.kind !== 'kantin' && blk.kind !== 'lorong') continue;
    // dekor lorong & papan congklak berdiri sendiri di scene → ikut ruang yang memuatnya
    const roots = [blk.kind === 'lorong' ? 'lorong' : blk.id === 'kantin' ? 'kantin' : `kelas-${blk.id}`, 'dekor-lorong', 'papan-congklak'];
    const content = [];
    for (const name of roots) {
      const group = scene.getObjectByName(name);
      if (!group) continue;
      group.updateMatrixWorld(true);
      group.traverse(o => { if (cullable(o) && inside(o, blk)) { content.push(o); taken.add(o); } });
    }
    const wins = WINDOWS.filter(w => w.room === blk.id && w.kind === 'exterior');
    // Titik-titik di ambang pintu ruangan ini yang mungkin terlihat menembus pintu ujung lorong
    const doorPts = [];
    if (blk.id === 'XI-B') for (const k of [-0.4, 0, 0.4]) doorPts.push([P_BACK_DOOR.x + k * BACK_DOOR_GAP.width, P_BACK_DOOR.z]);
    for (const d of corridorDoors) {
      const id = d.isCanteen ? 'kantin' : CLASS_NAMES[d.index];
      if (id !== blk.id) continue;
      for (const k of [-0.45, 0, 0.45]) doorPts.push([d.slotX, d.slotZ + k]);
    }
    views.push({ id: blk.id, corridor: blk.kind === 'lorong', content, wins, doorPts, vis: true });
  }
  // Pintu lorong (daun, kusen, ambang, papan nama): milik lorong & ruangan di baliknya
  const units = views.map(v => ({ ids: [v.id], meshes: v.content, shown: true }));
  const doorUnit = (ids, objs) => {
    const meshes = [];
    for (const r of objs) r.traverse(o => { if (cullable(o)) { meshes.push(o); taken.add(o); } });
    if (meshes.length) units.push({ ids, meshes, shown: true });
  };
  for (const d of corridorDoors) {
    doorUnit([d.isCanteen ? 'kantin' : CLASS_NAMES[d.index], 'lorong'], [...d.leaves.map(l => l.pivot), ...(d.parts || [])]);
  }
  doorUnit(['XI-B', 'lorong'], [backDoorPivot]);
  return { views, units, END };
}
// Garis kamera → titik jendela menembus blok gedung lain? (Liang–Barsky 2D; gedung satu
// lantai & kamera setinggi mata → tidak bisa melihat melewati atap)
function segHitsBlock(x0, z0, x1, z1, b) {
  const dx = x1 - x0, dz = z1 - z0, e = 0.1;
  const p = [-dx, dx, -dz, dz], q = [x0 - (b.x0 + e), (b.x1 - e) - x0, z0 - (b.z0 + e), (b.z1 - e) - z0];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t0 < t1 - 1e-6;
}
/** Jendela luar terlihat: kamera di sisi luar bidangnya & minimal satu titik jendela tidak terhalang. */
function windowSeen(w, own, cx, cz) {
  if ((cx - w.c.x) * w.n.x + (cz - w.c.z) * w.n.z <= 0.02) return false;
  const tx = -w.n.z, tz = w.n.x, hw = (w.w || 1.2) * 0.45;
  for (const k of [0, -1, 1]) {
    const px = w.c.x + tx * hw * k, pz = w.c.z + tz * hw * k;
    let blocked = false;
    for (const b of BLOCKS) if (b.id !== own && segHitsBlock(cx, cz, px, pz, b)) { blocked = true; break; }
    if (!blocked) return true;
  }
  return false;
}
function roomVisibleFrom(r, cx, cz, END) {
  for (const w of r.wins) if (windowSeen(w, r.id, cx, cz)) return true;
  if (cz > END.z + 0.02) {
    if (r.corridor) return true;                    // menembus pintu ujung yang terbuka
    for (const [dx, dz] of r.doorPts) {
      const t = (cz - END.z) / (cz - dz);            // garis kamera → ambang memotong bidang pintu ujung
      const x = cx + (dx - cx) * t;
      if (x > END.x0 && x < END.x1) return true;
    }
  }
  return false;
}
function corridorSeenThroughRoom(views, cx, cz) {
  const r2 = CORRIDOR_SEE_THROUGH * CORRIDOR_SEE_THROUGH;
  for (const v of views) {
    if (v.corridor || !v.vis) continue;
    for (const w of v.wins) {
      const dx = cx - w.c.x, dz = cz - w.c.z;
      if (dx * dx + dz * dz < r2 && windowSeen(w, v.id, cx, cz)) return true;
    }
  }
  return false;
}
/** Tiap frame dari flow.js (Jalan-jalan Sore). active=false → semua isi ruangan tampil. */
export function updateRoomCulling(active, camPos) {
  if (!_yardOpen) return;
  if (!_roomCull) { if (!active) return; _roomCull = buildRoomCull(); }
  const vis = {};
  for (const v of _roomCull.views) if (!v.corridor) { v.vis = !active || roomVisibleFrom(v, camPos.x, camPos.z, _roomCull.END); vis[v.id] = v.vis; }
  for (const v of _roomCull.views) if (v.corridor) {
    v.vis = !active || roomVisibleFrom(v, camPos.x, camPos.z, _roomCull.END) || corridorSeenThroughRoom(_roomCull.views, camPos.x, camPos.z);
    vis[v.id] = v.vis;
  }
  for (const u of _roomCull.units) {
    const show = u.ids.some(id => vis[id]);
    if (show === u.shown) continue;
    u.shown = show;
    for (const o of u.meshes) o.layers.set(show ? 0 : CULL_LAYER);
  }
}
export function roomCullingDebug() {
  if (!_roomCull) return null;
  return _roomCull.views.map(v => {
    const u = _roomCull.units.filter(u => u.ids.includes(v.id));
    return { id: v.id, content: v.content.length, shown: v.vis, wins: v.wins.length, doors: v.doorPts.length / 3,
      units: u.length, hiddenMeshes: u.filter(x => !x.shown).reduce((n, x) => n + x.meshes.length, 0) };
  });
}
export function setOutdoorSun(on) {
  on = !!on;
  if (on === _sunWide) return;
  _sunWide = on;
  const c = dirLight.shadow.camera, h = on ? 20 : _sun0.half;
  c.left = -h; c.right = h; c.top = h; c.bottom = -h;
  c.far = on ? 72 : _sun0.far;
  c.updateProjectionMatrix();
  sunReach.k = on ? 2.4 : 1;
  setYardShadows({ cast: on });
}

/** Zona suasana berdasarkan posisi pemain. */
export function zoneAt(x, z) {
  // Di luar gedung: labirin & taman belakang (cerita) atau halaman sekolah (Jalan-jalan Sore)
  if (_yardOpen ? isOutdoor(x, z) : z > END_Z + 2) return 'taman';
  if (x > CANTEEN.xMin && x < CANTEEN.xMax && z > CANTEEN.zMin && z < CANTEEN.zMax) return 'kantin';
  if (z > BACK_WALL_Z + 0.1 && Math.abs(x - CX) <= CORRIDOR.halfWidth + 0.1) return 'lorong';
  return 'kelas';
}

// ═══════════════════════════════════════════════════════════════
// ANIMASI DUNIA (per frame)
// ═══════════════════════════════════════════════════════════════
// Laju ayunan pintu per DETIK (bukan per frame): sama cepat di layar 30, 60, atau 144 Hz
const DOOR_SWING     = 5;
const END_DOOR_SWING = 1.83; // pintu akhir lorong pelan — momen sinematik

export function updateWorld(delta, time, secretCollected) {
  if (backDoorWait > 0) backDoorWait -= delta;
  backDoorPivot.rotation.y = THREE.MathUtils.damp(backDoorPivot.rotation.y, doors.backOpen && backDoorWait <= 0 ? Math.PI / 2 : 0, DOOR_SWING, delta);
  for (const d of corridorDoors) {
    if (d.wait > 0) { d.wait -= delta; continue; } // tangan masih menuju gagang
    for (const lf of d.leaves) lf.pivot.rotation.y = THREE.MathUtils.damp(lf.pivot.rotation.y, d.isOpen ? lf.openAngle : 0, DOOR_SWING, delta);
  }
  moveHeldHandle();
  updateCeilingFans(delta);
  endDoorPivot.rotation.y = THREE.MathUtils.damp(endDoorPivot.rotation.y, doors.endOpen ? -Math.PI / 2 : 0, END_DOOR_SWING, delta);

  // Denyut halus penanda (tetap di bawah ambang bloom — kertas tidak menyilaukan)
  if (noteGroup.visible) notePaperMat.emissiveIntensity = 0.03 + (Math.sin(time * 3) * 0.5 + 0.5) * 0.09;
  if (secretItem.visible) {
    secretSparkle.material.opacity = 0.6 + Math.sin(time * 2.4) * 0.3;
    secretSparkle.position.y = 0.13 + Math.sin(time * 1.7) * 0.02;
  }
  if (!secretCollected) {
    const pulse = Math.sin(time * 2.4);
    secretDoor.sillMat.emissiveIntensity = 0.55 + pulse * 0.3;
    secretDoor.spillMat.opacity = secretDoor.isOpen ? 0 : 0.5 + pulse * 0.2;
  }
  for (const m of memoryItems) {
    if (!m.mesh.visible) continue;
    const sp = m.mesh.userData.sparkle;
    sp.material.opacity = 0.55 + Math.sin(time * 3.1 + m.slot) * 0.35;
    sp.position.y = 0.16 + Math.sin(time * 2 + m.slot) * 0.025;
  }
  if (exitPropOrb) exitPropOrb.scale.setScalar(1 + Math.sin(time * 3) * 0.08);
}
