// src/collision.js — Obstacle Registry & Collision Detection
import {
  CLASSROOM_SIZE, CORRIDOR, EXIT_DOOR_GAP, BACK_DOOR_GAP, WALL_THICKNESS, CORRIDOR_DOOR_PANEL_WIDTH,
  classroomFurnitureRects, MAIN_TEACHER_SIDE,
} from './environment.js';

const BACK_WALL_Z = CLASSROOM_SIZE.depth / 2;
const HALF_W      = CLASSROOM_SIZE.width  / 2;
const HALF_D      = CLASSROOM_SIZE.depth  / 2;

// Radius hit-box tubuh pemain
export const PLAYER_RADIUS = 0.35;

// Kelonggaran saat melewati celah pintu: pusat pemain boleh berada sejauh
// (separuh lebar celah − DOOR_SLACK) dari tengah celah. Dengan aturan lama
// ("seluruh tubuh harus di dalam celah") jendela lewat hanya ±0.1 m sehingga
// pemain sering "nyangkut" di kusen pintu.
const DOOR_SLACK = 0.15;

// Batas celah pintu belakang — diturunkan dari BACK_DOOR_GAP (sebelumnya
// hardcode -4.4 … -3.2 yang tidak sinkron dengan bukaan visual -4.3 … -3.3).
const BACK_GAP_MIN = BACK_DOOR_GAP.xLeft + DOOR_SLACK;
const BACK_GAP_MAX = BACK_DOOR_GAP.xLeft + BACK_DOOR_GAP.width - DOOR_SLACK;

// Celah pintu kelas lorong (pintu ganda 1.2 m): pusat pemain harus dalam
// ±SIDE_DOOR_WINDOW dari slot.z (separuh lebar celah − DOOR_SLACK)
const SIDE_DOOR_WINDOW = CORRIDOR_DOOR_PANEL_WIDTH / 2 - DOOR_SLACK;
// Daun pintu tertutup menahan pemain sepanjang ±DOOR_BLOCK_HALF dari slot.z
const DOOR_BLOCK_HALF = CORRIDOR_DOOR_PANEL_WIDTH / 2 + 0.05;

export const obstacles = [];

// Obstacle bergerak (mis. Mika) — diisi ulang oleh main.js tiap frame.
// Format: { x, z, r }
export const dynamicCircles = [];

// Perabot kelas (meja berdua, kursi, meja guru, lemari...) berasal dari tata letak
// yang SAMA dengan yang dibangun environment.js → tidak bisa desync.
// Kelas utama tidak diputar/dipindah → koordinat lokal = koordinat dunia
for (const [xMin, xMax, zMin, zMax, tall] of classroomFurnitureRects(MAIN_TEACHER_SIDE)) {
  obstacles.push({ xMin, xMax, zMin, zMax, tall: !!tall });
}

/**
 * Mentransformasikan titik koordinat lokal objek 2D menjadi koordinat dunia (World Space)
 * berdasarkan posisi global dan rotasi Y dari grup ruangan.
 */
function localPointToWorld(localX, localZ, group) {
  const angle = group.rotation.y;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return {
    x: group.position.x + (localX * cos + localZ * sin),
    z: group.position.z + (-localX * sin + localZ * cos),
  };
}

/**
 * Menghitung bounding box baru setelah koordinat lokal diputar/dipindahkan
 * lalu menambahkannya ke dalam array rintangan global.
 */
function addTransformedRectObstacle(xMin, xMax, zMin, zMax, group, tall = false) {
  const corners = [
    localPointToWorld(xMin, zMin, group),
    localPointToWorld(xMin, zMax, group),
    localPointToWorld(xMax, zMin, group),
    localPointToWorld(xMax, zMax, group),
  ];

  const xs = corners.map(c => c.x);
  const zs = corners.map(c => c.z);

  obstacles.push({
    xMin: Math.min(...xs),
    xMax: Math.max(...xs),
    zMin: Math.min(...zs),
    zMax: Math.max(...zs),
    tall,
  });
}

/**
 * Tambahkan obstacle kotak statis dalam koordinat dunia (mis. meja SOS di lorong).
 * tall = setinggi langit-langit (dinding, lemari) → juga menahan kamera orang ketiga.
 */
export function addWorldObstacle(xMin, xMax, zMin, zMax, tall = false) {
  const obs = { xMin, xMax, zMin, zMax, tall, off: false };
  obstacles.push(obs);
  return obs; // simpan bila bendanya bisa hilang → setObstacleActive()
}

/**
 * Nyalakan/matikan rintangan milik benda yang bisa hilang atau berpindah (tiang ujung
 * lorong, Rara, Oyen) supaya tidak tertinggal penghalang yang tidak terlihat.
 * (px, pz) = posisi pemain: rintangan baru aktif setelah pemain tidak berdiri di
 * tempatnya — kalau tidak, pemain terkunci di dalam kotak dan tidak bisa bergerak.
 */
export function setObstacleActive(obs, on, px, pz) {
  if (!on) { obs.off = true; return; }
  if (!obs.off) return;
  const r = PLAYER_RADIUS + 0.02;
  if (px !== undefined && px + r > obs.xMin && px - r < obs.xMax && pz + r > obs.zMin && pz - r < obs.zMax) return;
  obs.off = false;
}

// Daun pintu yang TERBUKA menonjol dari dinding. Ditulis sebagai kotak untuk pusat pemain
// (radius sudah termasuk): longgar 0.1 m di sisi bukaan supaya jalan lewat pintu tidak
// menyempit, 0.3 m di sisi luar & ujung daun supaya pemain tidak menembus papannya.
const doorLeaves = []; // { xMin, xMax, zMin, zMax, isOpen() }
const LEAF_IN = 0.1, LEAF_OUT = 0.3;
/**
 * @param {{x:number,z:number}} hinge  engsel   @param {{x:number,z:number}} dir  arah daun saat terbuka (satuan)
 * @param {{x:number,z:number}} inward arah dari daun ke tengah bukaan (satuan)
 * @param {number} len panjang daun   @param {() => boolean} isOpen
 */
export function addDoorLeaf(hinge, dir, inward, len, isOpen) {
  const t = 0.04; // separuh tebal daun
  const xs = [], zs = [];
  for (const along of [0, len + 0.12]) for (const side of [t + LEAF_IN, -(t + LEAF_OUT)]) {
    xs.push(hinge.x + dir.x * along + inward.x * side);
    zs.push(hinge.z + dir.z * along + inward.z * side);
  }
  doorLeaves.push({ xMin: Math.min(...xs), xMax: Math.max(...xs), zMin: Math.min(...zs), zMax: Math.max(...zs), isOpen });
}
function overlapsLeaf(x, z) {
  for (let i = 0; i < doorLeaves.length; i++) {
    const d = doorLeaves[i];
    if (x > d.xMin && x < d.xMax && z > d.zMin && z < d.zMax && d.isOpen()) return true;
  }
  return false;
}

/**
 * Mendaftarkan rintangan (furnitur + 4 dinding) untuk kelas cabang di lorong.
 * @param {THREE.Group} roomGroup — grup ruangan yang sudah diposisikan/diputar
 * @param {{wall:'left'|'right'|'front'|'back', at:number, width:number}|null} door — bukaan pintu (lokal)
 * @param {number} [side] — sisi jendela/meja guru (±1)
 */
export function registerRoomObstacles(roomGroup, door, side = -1) {
  for (const [xMin, xMax, zMin, zMax, tall] of classroomFurnitureRects(side)) {
    addTransformedRectObstacle(xMin, xMax, zMin, zMax, roomGroup, !!tall);
  }

  const hw = CLASSROOM_SIZE.width  / 2;
  const hd = CLASSROOM_SIZE.depth  / 2;
  const wt = WALL_THICKNESS / 2;
  // Celah pintu diperlebar sebesar (radius pemain + slack) supaya jendela lewat sama
  // longgarnya dengan aturan dinding lorong di checkCollision.
  const passHalf = SIDE_DOOR_WINDOW + PLAYER_RADIUS;
  const walls = {
    front: { a0: -hw - wt, a1: hw + wt, r: (a, b) => [a, b, -hd - wt, -hd + wt] },
    back:  { a0: -hw - wt, a1: hw + wt, r: (a, b) => [a, b, hd - wt, hd + wt] },
    left:  { a0: -hd - wt, a1: hd + wt, r: (a, b) => [-hw - wt, -hw + wt, a, b] },
    right: { a0: -hd - wt, a1: hd + wt, r: (a, b) => [hw - wt, hw + wt, a, b] },
  };
  for (const [name, w] of Object.entries(walls)) {
    if (door && door.wall === name) {
      addTransformedRectObstacle(...w.r(w.a0, door.at - passHalf), roomGroup, true);
      addTransformedRectObstacle(...w.r(door.at + passHalf, w.a1), roomGroup, true);
    } else {
      addTransformedRectObstacle(...w.r(w.a0, w.a1), roomGroup, true);
    }
  }
}

// State eksternal yang diinjeksikan dari main loop game
let _doorState = null;
let _corridorDoors = null;

export function initCollisionDoorState(doorState, corridorDoors) {
  _doorState     = doorState;
  _corridorDoors = corridorDoors;
}

/**
 * True jika titik (x, z) sedang tumpang-tindih dengan obstacle dinamis mana pun: karakter
 * atau daun pintu terbuka (pintu bisa berayun ke tempat pemain berdiri).
 */
export function overlapsDynamic(x, z) {
  if (overlapsLeaf(x, z)) return true;
  for (let i = 0; i < dynamicCircles.length; i++) {
    const c = dynamicCircles[i];
    const dx = x - c.x, dz = z - c.z;
    const rr = c.r + PLAYER_RADIUS;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

/**
 * Mengecek apakah posisi koordinat (x, z) pemain menabrak dinding atau objek rintangan.
 * @param {number} x - Koordinat X pemain
 * @param {number} z - Koordinat Z pemain
 * @param {boolean} [ignoreDynamic=false] - lewati obstacle dinamis (karakter)
 * @returns {boolean} True jika terjadi tabrakan, False jika jalan aman.
 */
export function checkCollision(x, z, ignoreDynamic = false) {
  return hitTest(x, z, PLAYER_RADIUS, ignoreDynamic, false);
}

/**
 * Kamera orang ketiga menabrak dinding? Hanya dinding & benda setinggi
 * langit-langit (kamera melayang di atas meja/kursi, jadi furnitur rendah diabaikan).
 */
export function checkCameraCollision(x, z) {
  return hitTest(x, z, 0.16, true, true);
}

function hitTest(x, z, r, ignoreDynamic, wallsOnly) {
  // Guard Clause: Lewati pengecekan jika state pintu belum ter-inisialisasi
  if (!_doorState || !_corridorDoors) return false;

  const { isBackDoorOpen, isEndDoorOpen } = _doorState;

  // 1. FURNITUR & OBSTACLE STATIS
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.off || (wallsOnly && !obs.tall)) continue;
    if (x + r > obs.xMin && x - r < obs.xMax && z + r > obs.zMin && z - r < obs.zMax) {
      return true;
    }
  }

  // 1b. OBSTACLE DINAMIS (karakter)
  if (!ignoreDynamic && overlapsDynamic(x, z)) return true;

  const inBackDoor = isBackDoorOpen && x > BACK_GAP_MIN && x < BACK_GAP_MAX;

  // 2. DINDING DEPAN KELAS
  if (Math.abs(z - (-HALF_D)) < 0.1 + r && x > -HALF_W - 0.1 && x < HALF_W + 0.1) {
    return true;
  }

  // 3. DINDING BELAKANG KELAS (Dapat dilewati jika pintu belakang terbuka)
  if (Math.abs(z - BACK_WALL_Z) < 0.1 + r && x > -HALF_W - 0.1 && x < HALF_W + 0.1) {
    if (!inBackDoor) return true;
  }

  // 4. DINDING KIRI KELAS (solid)
  if (Math.abs(x - (-HALF_W)) < 0.1 + r && z > -HALF_D - 0.1 && z < BACK_WALL_Z + 0.1) {
    return true;
  }

  // 5. DINDING KANAN KELAS (solid)
  if (Math.abs(x - HALF_W) < 0.1 + r && z > -HALF_D - 0.1 && z < BACK_WALL_Z + 0.1) {
    return true;
  }

  // 6. PINTU LORONG (Menjadi penghalang padat/solid jika statusnya tertutup)
  for (let i = 0; i < _corridorDoors.length; i++) {
    const d = _corridorDoors[i];
    if (!d.isOpen && Math.abs(x - d.slotX) < 0.1 + r && Math.abs(z - d.slotZ) < DOOR_BLOCK_HALF) {
      return true;
    }
  }

  // 7. DINDING SISI LORONG (Kiri & Kanan Koridor)
  const cLX = CORRIDOR.centerX - CORRIDOR.halfWidth;
  const cRX = CORRIDOR.centerX + CORRIDOR.halfWidth;

  if (z > CORRIDOR.startZ - 0.5 && z < CORRIDOR.endZ + 0.5) {
    // Sisi Kiri Lorong
    if (Math.abs(x - cLX) < 0.1 + r) {
      const open = _corridorDoors.some(d => d.isLeft && d.isOpen && Math.abs(z - d.slotZ) < SIDE_DOOR_WINDOW);
      if (!open) return true;
    }
    // Sisi Kanan Lorong
    if (Math.abs(x - cRX) < 0.1 + r) {
      const open = _corridorDoors.some(d => !d.isLeft && d.isOpen && Math.abs(z - d.slotZ) < SIDE_DOOR_WINDOW);
      if (!open) return true;
    }
  }

  // 8. JUNCTION WALL (Blok penutup celah arsitektur sudut belakang kelas)
  if (z > 6.5 && z < 8.0 && !inBackDoor) {
    if (x < cLX + 0.45 && x > -HALF_W - 1) return true;
    if (x > cRX - 0.45 && x < HALF_W + 1)  return true;
  }

  // 9. DINDING UJUNG LORONG — solid kecuali pintu sudah terbuka DAN pemain di celahnya
  if (Math.abs(z - CORRIDOR.endZ) < 0.1 + r && x > cLX - 0.1 && x < cRX + 0.1) {
    const half = EXIT_DOOR_GAP.width / 2 - DOOR_SLACK;
    const inGap = Math.abs(x - CORRIDOR.centerX) < half;
    if (!(isEndDoorOpen && inGap)) return true;
  }

  return false; // Bebas dari tabrakan objek
}
