import * as THREE from 'three';

// -----------------------------------------------------------------
// Cache Geometri (Mencegah Duplikasi Alokasi Memori di GPU)
// -----------------------------------------------------------------
const geometryCache = new Map();

function getBoxGeometry(w, h, d) {
  const key = `${w}_${h}_${d}`;
  if (!geometryCache.has(key)) {
    geometryCache.set(key, new THREE.BoxGeometry(w, h, d));
  }
  return geometryCache.get(key);
}

// -----------------------------------------------------------------
// Materials (PBR Teroptimasi dengan Tekstur Warna Solid yang Lebih Hidup)
// -----------------------------------------------------------------
const materials = {
  floor: new THREE.MeshStandardMaterial({ color: 0x7a5c3f, roughness: 0.6, metalness: 0.1 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xe3dac9, roughness: 0.9 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.95 }),
  deskTop: new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.5 }),
  deskLeg: new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.4, metalness: 0.6 }),
  chairSeat: new THREE.MeshStandardMaterial({ color: 0x2e4a73, roughness: 0.7 }),
  chairLeg: new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.4, metalness: 0.6 }),
  whiteboard: new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.2 }),
  whiteboardFrame: new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.5 }),
  door: new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.6, side: THREE.DoubleSide }),
  window: new THREE.MeshStandardMaterial({
    color: 0xcdebf7,
    roughness: 0.05,
    metalness: 0.9,
    emissive: 0x5ca7c7,
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.85
  }),
};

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

// -----------------------------------------------------------------
// Meja & Kursi Komponen
// -----------------------------------------------------------------
function createDesk() {
  const group = new THREE.Group();
  group.add(box(0.9, 0.05, 0.6, materials.deskTop, 0, 0.75, 0));

  const legOffsets = [
    [0.4, 0.25], [-0.4, 0.25], [0.4, -0.25], [-0.4, -0.25]
  ];
  for (const [lx, lz] of legOffsets) {
    group.add(box(0.05, 0.75, 0.05, materials.deskLeg, lx, 0.375, lz));
  }
  return group;
}

function createChair() {
  const group = new THREE.Group();
  group.add(box(0.5, 0.05, 0.5, materials.chairSeat, 0, 0.45, 0));
  group.add(box(0.5, 0.5, 0.05, materials.chairSeat, 0, 0.7, 0.225));

  const legOffsets = [
    [0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]
  ];
  for (const [lx, lz] of legOffsets) {
    group.add(box(0.05, 0.45, 0.05, materials.chairLeg, lx, 0.225, lz));
  }
  return group;
}

function createTeacherDesk() {
  const group = new THREE.Group();
  group.add(box(1.6, 0.06, 0.7, materials.deskTop, 0, 0.78, 0));

  const legOffsets = [
    [0.7, 0.3], [-0.7, 0.3], [0.7, -0.3], [-0.7, -0.3]
  ];
  for (const [lx, lz] of legOffsets) {
    group.add(box(0.06, 0.78, 0.06, materials.deskLeg, lx, 0.39, lz));
  }
  return group;
}

// -----------------------------------------------------------------
// Konstruksi Ruang Kelas Utama / Duplikat
// -----------------------------------------------------------------
export const CLASSROOM_SIZE = { width: 10, depth: 14, height: 3.2 };

export function createClassroom(hasBackDoorOpening = false) {
  const room = new THREE.Group();

  const ROOM_WIDTH = CLASSROOM_SIZE.width;
  const ROOM_DEPTH = CLASSROOM_SIZE.depth;
  const ROOM_HEIGHT = CLASSROOM_SIZE.height;
  const HALF_W = ROOM_WIDTH / 2;
  const HALF_D = ROOM_DEPTH / 2;

  // --- Lantai & Langit-langit ---
  const floorGeo = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
  
  const floorMesh = new THREE.Mesh(floorGeo, materials.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  room.add(floorMesh);

  const ceilingMesh = new THREE.Mesh(floorGeo, materials.ceiling);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.y = ROOM_HEIGHT;
  room.add(ceilingMesh);

  // --- Struktur Dinding ---
  room.add(box(ROOM_WIDTH, ROOM_HEIGHT, 0.15, materials.wall, 0, ROOM_HEIGHT / 2, -HALF_D)); // Depan

  // Dinding belakang — jika hasBackDoorOpening, dibagi 3 segmen agar ada bukaan pintu interaktif.
  // Ukuran bukaan harus sinkron dengan posisi backDoorPivot di main.js:
  //   x: -4.3 s.d. -3.3 (lebar 1.0 m), y: 0 s.d. 2.1 m
  if (hasBackDoorOpening) {
    room.add(box(0.7, ROOM_HEIGHT,       0.15, materials.wall, -4.65, ROOM_HEIGHT / 2, HALF_D)); // kiri bukaan
    room.add(box(8.3, ROOM_HEIGHT,       0.15, materials.wall,  0.85, ROOM_HEIGHT / 2, HALF_D)); // kanan bukaan
    room.add(box(1.0, ROOM_HEIGHT - 2.1, 0.15, materials.wall, -3.8,  2.65,           HALF_D)); // atas bukaan
  } else {
    room.add(box(ROOM_WIDTH, ROOM_HEIGHT, 0.15, materials.wall, 0, ROOM_HEIGHT / 2, HALF_D));    // belakang penuh
    room.add(box(1.0, 2.1, 0.08, materials.door, -HALF_W + 1.2, 1.05, HALF_D - 0.04));          // pintu dekoratif
  }

  room.add(box(0.15, ROOM_HEIGHT, ROOM_DEPTH, materials.wall, -HALF_W, ROOM_HEIGHT / 2, 0)); // Kiri
  room.add(box(0.15, ROOM_HEIGHT, ROOM_DEPTH, materials.wall, HALF_W, ROOM_HEIGHT / 2, 0));  // Kanan

  // --- Whiteboard (Dinding Depan) ---
  room.add(box(3.2, 1.3, 0.05, materials.whiteboardFrame, 0, 1.85, -HALF_D + 0.08));
  room.add(box(3.0, 1.1, 0.02, materials.whiteboard, 0, 1.85, -HALF_D + 0.091));

  // --- Jendela (Dinding Kanan) ---
  for (const wz of [-4, 0, 4]) {
    room.add(box(0.04, 1.2, 1.4, materials.window, HALF_W - 0.076, 1.8, wz));
  }

  // --- Furnitur Guru ---
  const teacherDesk = createTeacherDesk();
  teacherDesk.position.set(0, 0, -HALF_D + 1.3);
  room.add(teacherDesk);

  const teacherChair = createChair();
  teacherChair.rotation.y = Math.PI; // Menghadap murid
  teacherChair.position.set(0, 0, -HALF_D + 0.6);
  room.add(teacherChair);

  // --- Furnitur Siswa (4 Kolom x 4 Baris) ---
  const columnX = [-3, -1, 1, 3];
  const rowZ = [-3.5, -1.5, 0.5, 2.5];

  for (const x of columnX) {
    for (const z of rowZ) {
      const desk = createDesk();
      desk.position.set(x, 0, z - 0.3);
      room.add(desk);

      const chair = createChair();
      chair.position.set(x, 0, z + 0.4);
      room.add(chair);
    }
  }

  // --- Sistem Pencahayaan Interior Kelas ---
  const lightPositions = [
    [-2.5, ROOM_HEIGHT - 0.1, -4],
    [2.5, ROOM_HEIGHT - 0.1, -4],
    [-2.5, ROOM_HEIGHT - 0.1, 2],
    [2.5, ROOM_HEIGHT - 0.1, 2],
  ];
  for (const [lx, ly, lz] of lightPositions) {
    // Rumah lampu
    room.add(box(0.6, 0.06, 0.25, materials.ceiling, lx, ly, lz));

    // Titik Cahaya PBR Efisien (Tanpa cast shadow per lampu untuk menjaga framerate)
    const pointLight = new THREE.PointLight(0xfff5dd, 4, 9, 1.5);
    pointLight.position.set(lx, ly - 0.1, lz);
    room.add(pointLight);
  }

  return room;
}

// ===================================================================
// LORONG SEKOLAH (CORRIDOR)
// ===================================================================
export const CORRIDOR = {
  centerX: -3.8,
  halfWidth: 2.1,
  startZ: 7.0,
  endZ: 46.0,  // Diperpanjang: 7→46 = 39m total. Zona pintu samping z=12–27, zona eksplorasi z=28–44, ujung z=46
};

// Pintu kelas di samping lorong — di-spasi 5m agar tidak menumpuk dekat pintu masuk.
// x dihitung otomatis dari CORRIDOR.centerX ± halfWidth (selalu menempel ke dinding).
export const CORRIDOR_DOOR_SLOTS = [
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 12, side: 'left'  },
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 17, side: 'right' },
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 22, side: 'left'  },
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 27, side: 'right' },
];

// Jendela ditempatkan di dinding seberang pintu pada z yang sama (selang-seling)
const CORRIDOR_WINDOW_SLOTS = [
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 12 },
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 17 },
  { x: CORRIDOR.centerX + CORRIDOR.halfWidth, z: 22 },
  { x: CORRIDOR.centerX - CORRIDOR.halfWidth, z: 27 },
];

export function createCorridor() {
  const group = new THREE.Group();

  const length = CORRIDOR.endZ - CORRIDOR.startZ;
  const centerZ = (CORRIDOR.startZ + CORRIDOR.endZ) / 2;
  const corridorWidth = CORRIDOR.halfWidth * 2;
  const wallHeight = CLASSROOM_SIZE.height;
  const leftWallX = CORRIDOR.centerX - CORRIDOR.halfWidth;
  const rightWallX = CORRIDOR.centerX + CORRIDOR.halfWidth;

  const corridorFloorMat = new THREE.MeshStandardMaterial({ color: 0x22222b, roughness: 0.5 });
  const corridorWallMat = new THREE.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.85 });
  const corridorCeilingMat = new THREE.MeshStandardMaterial({ color: 0x121218, roughness: 0.9 });

  // --- Lantai Lorong ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(corridorWidth, length), corridorFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CORRIDOR.centerX, 0.002, centerZ); // Diangkat sedikit (0.002) menghindari bug z-clipping lantai kelas
  floor.receiveShadow = true;
  group.add(floor);

  // --- Langit-langit Lorong ---
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(corridorWidth, length), corridorCeilingMat);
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
  function buildSideWallWithGaps(xWall, gapZs) {
    const gapHalf = 0.45; // separuh lebar pintu (0.9m), harus sinkron dgn main.js door mesh
    const sorted  = [...gapZs].sort((a, b) => a - b);
    let cursor = CORRIDOR.startZ;
    for (const z of sorted) {
      const segEnd = z - gapHalf;
      if (segEnd > cursor) {
        const len = segEnd - cursor;
        group.add(box(0.15, wallHeight, len, corridorWallMat, xWall, wallHeight / 2, cursor + len / 2));
      }
      cursor = z + gapHalf;
    }
    if (CORRIDOR.endZ > cursor) {
      const len = CORRIDOR.endZ - cursor;
      group.add(box(0.15, wallHeight, len, corridorWallMat, xWall, wallHeight / 2, cursor + len / 2));
    }
  }
  const leftGapZs  = CORRIDOR_DOOR_SLOTS.filter(s => s.side === 'left').map(s => s.z);
  const rightGapZs = CORRIDOR_DOOR_SLOTS.filter(s => s.side !== 'left').map(s => s.z);
  buildSideWallWithGaps(leftWallX,  leftGapZs);
  buildSideWallWithGaps(rightWallX, rightGapZs);

  // --- Panel Jendela Lorong Statis ---
  for (const slot of CORRIDOR_WINDOW_SLOTS) {
    const isLeftWall = slot.x === leftWallX;
    const xOffset = isLeftWall ? 0.076 : -0.076;
    group.add(box(0.02, 1.0, 1.2, materials.window, slot.x + xOffset, 1.9, slot.z));
  }

  // --- Lampu Lorong Gantung (setiap 6m sepanjang koridor) ---
  for (let z = CORRIDOR.startZ + 4; z < CORRIDOR.endZ; z += 6) {
    group.add(box(0.3, 0.06, 0.5, materials.ceiling, CORRIDOR.centerX, wallHeight - 0.05, z));
    const light = new THREE.PointLight(0xffeed0, 3.5, 8, 1.5);
    light.position.set(CORRIDOR.centerX, wallHeight - 0.2, z);
    group.add(light);
  }

  // --- Dinding Ujung Lorong — dibagi 3 segmen agar ada bukaan pintu 1.2m × 2.4m ---
  // Sinkron dengan endDoorPivot di main.js (centerX ± 0.6, tinggi 2.4m)
  {
    const _eW  = new THREE.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.85 });
    const _fMat= new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8  });
    const _eZ  = CORRIDOR.endZ;
    const _dW  = 1.2;                                   // lebar bukaan pintu
    const _dH  = 2.4;                                   // tinggi bukaan pintu
    const _lX  = CORRIDOR.centerX - _dW / 2;           // x kiri bukaan  = -4.4
    const _rX  = CORRIDOR.centerX + _dW / 2;           // x kanan bukaan = -3.2
    const _cLX = CORRIDOR.centerX - corridorWidth / 2; // x kiri lorong
    const _cRX = CORRIDOR.centerX + corridorWidth / 2; // x kanan lorong

    // Kiri
    group.add(box(_lX - _cLX, wallHeight, 0.15, _eW,
      (_cLX + _lX) / 2, wallHeight / 2, _eZ));
    // Kanan
    group.add(box(_cRX - _rX, wallHeight, 0.15, _eW,
      (_rX + _cRX) / 2, wallHeight / 2, _eZ));
    // Atas bukaan
    group.add(box(_dW, wallHeight - _dH, 0.15, _eW,
      CORRIDOR.centerX, _dH + (wallHeight - _dH) / 2, _eZ));

    // Kusen pintu akhir lorong
    group.add(box(0.14, _dH + 0.12, 0.16, _fMat, _lX, _dH / 2,        _eZ)); // kiri
    group.add(box(0.14, _dH + 0.12, 0.16, _fMat, _rX, _dH / 2,        _eZ)); // kanan
    group.add(box(_dW + 0.14, 0.13, 0.16, _fMat, CORRIDOR.centerX, _dH, _eZ)); // atas
  }

  return group;
}