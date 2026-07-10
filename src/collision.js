// src/collision.js — Obstacle Registry & Collision Detection
import { CLASSROOM_SIZE, CORRIDOR } from './environment.js';

const BACK_WALL_Z = CLASSROOM_SIZE.depth / 2;
const HALF_W      = CLASSROOM_SIZE.width  / 2;
const HALF_D      = CLASSROOM_SIZE.depth  / 2;

export const obstacles = [];

// Layout Meja/Kursi default di dalam ruang kelas utama
const columnX = [-3, -1, 1, 3];
const rowZ    = [-3.5, -1.5, 0.5, 2.5];

// Daftarkan furnitur awal untuk kelas utama
for (const x of columnX) {
  for (const z of rowZ) {
    // Area Meja
    obstacles.push({ xMin: x - 0.55, xMax: x + 0.55, zMin: z - 0.7, zMax: z + 0.1 });
    // Area Kursi
    obstacles.push({ xMin: x - 0.3,  xMax: x + 0.3,  zMin: z + 0.2, zMax: z + 0.7 });
  }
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
function addTransformedRectObstacle(xMin, xMax, zMin, zMax, group) {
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
  });
}

/**
 * Mendaftarkan rintangan meja & kursi untuk ruangan tambahan dinamis (instanced rooms)
 */
export function registerRoomObstacles(roomGroup) {
  for (const x of columnX) {
    for (const z of rowZ) {
      addTransformedRectObstacle(x - 0.55, x + 0.55, z - 0.7, z + 0.1, roomGroup);
      addTransformedRectObstacle(x - 0.3,  x + 0.3,  z + 0.2, z + 0.7, roomGroup);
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
 * Mengecek apakah posisi koordinat (x, z) pemain menabrak dinding atau objek rintangan.
 * @param {number} x - Koordinat X pemain
 * @param {number} z - Koordinat Z pemain
 * @returns {boolean} True jika terjadi tabrakan, False jika jalan aman.
 */
export function checkCollision(x, z) {
  const r = 0.35; // Radius hit-box ketebalan tubuh pemain

  // Guard Clause: Lewati pengecekan jika state pintu belum ter-inisialisasi
  if (!_doorState || !_corridorDoors) return false;

  const { isBackDoorOpen } = _doorState; // isLeftDoorOpen & isRightDoorOpen dihapus — pintu itu dead code

  // 1. FURNITUR (Meja & Kursi)
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (x + r > obs.xMin && x - r < obs.xMax && z + r > obs.zMin && z - r < obs.zMax) {
      return true;
    }
  }

  // 2. DINDING DEPAN KELAS
  if (Math.abs(z - (-HALF_D)) < 0.1 + r && x > -HALF_W - 0.1 && x < HALF_W + 0.1) {
    return true;
  }

  // 3. DINDING BELAKANG KELAS (Dapat dilewati jika pintu belakang terbuka)
  if (Math.abs(z - BACK_WALL_Z) < 0.1 + r && x > -HALF_W - 0.1 && x < HALF_W + 0.1) {
    if (isBackDoorOpen) {
      if (x - r < -4.4 || x + r > -3.2) return true; // Celah pintu di koordinat X (-4.4 s/d -3.2)
    } else {
      return true;
    }
  }

  // 4. DINDING KIRI KELAS (solid — tidak ada pintu interaktif di sisi kiri)
  if (Math.abs(x - (-HALF_W)) < 0.1 + r && z > -HALF_D - 0.1 && z < BACK_WALL_Z + 0.1) {
    return true;
  }

  // 5. DINDING KANAN KELAS (solid — tidak ada pintu interaktif di sisi kanan)
  if (Math.abs(x - HALF_W) < 0.1 + r && z > -HALF_D - 0.1 && z < BACK_WALL_Z + 0.1) {
    return true;
  }

  // 6. PINTU LORONG (Menjadi penghalang padat/solid jika statusnya tertutup)
  for (let i = 0; i < _corridorDoors.length; i++) {
    const d = _corridorDoors[i];
    if (!d.isOpen && Math.abs(x - d.slotX) < 0.1 + r && Math.abs(z - d.slotZ) < 0.5) {
      return true;
    }
  }

  // 7. DINDING SISI LORONG (Kiri & Kanan Koridor)
  const cLX = CORRIDOR.centerX - CORRIDOR.halfWidth;
  const cRX = CORRIDOR.centerX + CORRIDOR.halfWidth;
  
  if (z > CORRIDOR.startZ - 0.5 && z < CORRIDOR.endZ + 0.5) {
    // Sisi Kiri Lorong
    if (Math.abs(x - cLX) < 0.1 + r) {
      const open = _corridorDoors.some(d => d.isLeft && d.isOpen && Math.abs(z - d.slotZ) < 0.5);
      if (!open) return true;
    }
    // Sisi Kanan Lorong
    if (Math.abs(x - cRX) < 0.1 + r) {
      const open = _corridorDoors.some(d => !d.isLeft && d.isOpen && Math.abs(z - d.slotZ) < 0.5);
      if (!open) return true;
    }
  }

  // 8. JUNCTION WALL (Blok penutup celah arsitektur sudut belakang kelas)
  if (z > 6.5 && z < 8.0) {
    if (x < cLX + 0.45 && x > -HALF_W - 1) {
      const inDoor = isBackDoorOpen && x > -4.4 && x < -3.2;
      if (!inDoor) return true;
    }
    if (x > cRX - 0.45 && x < HALF_W + 1) {
      const inDoor = isBackDoorOpen && x > -4.4 && x < -3.2;
      if (!inDoor) return true;
    }
  }

  return false; // Bebas dari tabrakan objek
}