// src/locations.js — Lokasi Tambahan: Kantin, Lapangan, Lorong Gedung Tua
import * as THREE from 'three';

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ───────────────────────────────────────────────────────────────
// KANTIN  —  dunia koordinat: Z di sekitar 50–70, X = 0 (terhubung
// lewat pintu di ujung lorong utama z=27 → tangga → z=50)
// ───────────────────────────────────────────────────────────────
export const CANTEEN = { centerX: 0, centerZ: 60, width: 18, depth: 16, height: 3.0 };

export function createCanteen() {
  const g  = new THREE.Group();
  const W  = CANTEEN.width, D = CANTEEN.depth, H = CANTEEN.height;
  const hw = W / 2, hd = D / 2;
  const cZ = CANTEEN.centerZ;

  const fMat  = new THREE.MeshStandardMaterial({ color: 0x6b9a7a, roughness: 0.8 });
  const wMat  = new THREE.MeshStandardMaterial({ color: 0xf0e8d8, roughness: 0.9 });
  const cMat  = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 1.0 });
  const tMat  = new THREE.MeshStandardMaterial({ color: 0xc8a86b, roughness: 0.6 });
  const stMat = new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.5 });
  const ctrMat= new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7 });

  // Lantai & langit-langit
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), fMat);
  fl.rotation.x = -Math.PI / 2; fl.position.set(CANTEEN.centerX, 0.001, cZ); fl.receiveShadow = true;
  g.add(fl);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), cMat);
  cl.rotation.x = Math.PI / 2; cl.position.set(CANTEEN.centerX, H, cZ);
  g.add(cl);

  // Dinding (kecuali pintu masuk di z = cZ - hd)
  g.add(box(W, H, 0.15, wMat, CANTEEN.centerX, H/2, cZ - hd));  // depan
  g.add(box(W, H, 0.15, wMat, CANTEEN.centerX, H/2, cZ + hd));  // belakang
  g.add(box(0.15, H, D,  wMat, CANTEEN.centerX - hw, H/2, cZ)); // kiri
  g.add(box(0.15, H, D,  wMat, CANTEEN.centerX + hw, H/2, cZ)); // kanan

  // Meja makan (3 baris × 2 bangku)
  for (let row = 0; row < 3; row++) {
    const tz = cZ - 5 + row * 4;
    for (const tx of [-5, 0, 5]) {
      g.add(box(1.6, 0.06, 0.75, tMat, tx, 0.76, tz));          // tabletop
      for (const [bx, bz] of [[0.85,0],[- 0.85,0]]) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.44, 8), stMat);
        stool.position.set(tx + bx, 0.22, tz + bz); stool.castShadow = true;
        g.add(stool);
      }
    }
  }

  // Konter kasir (di belakang)
  g.add(box(8, 1.0, 0.9, ctrMat, CANTEEN.centerX, 0.5, cZ + hd - 1.5));
  // Lampu konter
  const ctrLight = new THREE.PointLight(0xfff4c8, 6, 7, 2);
  ctrLight.position.set(CANTEEN.centerX, H - 0.3, cZ + hd - 2.5);
  g.add(ctrLight);

  // Pencahayaan umum
  for (const [lx, lz] of [[-4, cZ-3],[4, cZ-3],[-4, cZ+3],[4, cZ+3]]) {
    const pl = new THREE.PointLight(0xfff4d6, 5, 8, 2);
    pl.position.set(lx, H - 0.2, lz);
    g.add(pl);
  }

  return g;
}

// ───────────────────────────────────────────────────────────────
// LAPANGAN / TAMAN BELAKANG  —  outdoor di Z = 85–115
// Langit terbuka (tanpa plafon), rumput, pohon, bangku
// ───────────────────────────────────────────────────────────────
export const FIELD = { centerX: 0, centerZ: 100, width: 30, depth: 28 };

export function createField(scene) {
  const g = new THREE.Group();
  const { centerX: cx, centerZ: cZ, width: W, depth: D } = FIELD;
  const hw = W / 2, hd = D / 2;

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3a7d2a, roughness: 1.0 });
  const pathMat  = new THREE.MeshStandardMaterial({ color: 0xb8a88a, roughness: 0.85 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 0.7 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x9b7a44, roughness: 0.6 });
  const treeBodyM= new THREE.MeshStandardMaterial({ color: 0x5a3a18, roughness: 0.8 });
  const treeCrownM=new THREE.MeshStandardMaterial({ color: 0x2d6a1e, roughness: 0.9 });

  // Rumput
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), grassMat);
  grass.rotation.x = -Math.PI / 2; grass.position.set(cx, 0.001, cZ); grass.receiveShadow = true;
  g.add(grass);

  // Jalur batu tengah
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, D), pathMat);
  path.rotation.x = -Math.PI / 2; path.position.set(cx, 0.002, cZ); path.receiveShadow = true;
  g.add(path);

  // Pagar keliling (4 sisi, ada celah masuk di depan)
  const fH = 1.2;
  g.add(box(W, fH, 0.18, fenceMat, cx, fH/2, cZ - hd));   // depan kiri+kanan (ada celah 3m tengah)
  g.add(box(W, fH, 0.18, fenceMat, cx, fH/2, cZ + hd));   // belakang
  g.add(box(0.18, fH, D, fenceMat, cx - hw, fH/2, cZ));   // kiri
  g.add(box(0.18, fH, D, fenceMat, cx + hw, fH/2, cZ));   // kanan

  // Pohon (batang silinder + mahkota kerucut)
  function addTree(tx, tz) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.6, 8), treeBodyM);
    trunk.position.set(tx, 0.8, tz); trunk.castShadow = true;
    g.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 8), treeCrownM);
    crown.position.set(tx, 2.8, tz); crown.castShadow = true;
    g.add(crown);
  }
  for (const [tx, tz] of [[-10, cZ-10],[-10, cZ],[- 10, cZ+10],[10, cZ-10],[10, cZ],[10, cZ+10]]) addTree(tx, tz);

  // Bangku taman (2 buah di kiri-kanan jalur tengah)
  function addBench(bx, bz) {
    g.add(box(1.6, 0.06, 0.5, benchMat, bx, 0.42, bz));          // dudukan
    g.add(box(1.6, 0.38, 0.06, benchMat, bx, 0.60, bz + 0.22));  // sandaran
    for (const lx of [-0.68, 0.68]) {
      g.add(box(0.08, 0.45, 0.5, benchMat, bx + lx, 0.22, bz));
    }
  }
  addBench(-3.5, cZ - 3);
  addBench( 3.5, cZ + 3);

  // Cahaya luar (matahari buatan)
  const sun = new THREE.DirectionalLight(0xfff8e0, 1.8);
  sun.position.set(10, 20, cZ - 10);
  sun.castShadow = true;
  g.add(sun);
  g.add(new THREE.HemisphereLight(0x87ceeb, 0x3a7d2a, 0.9));

  return g;
}

// ───────────────────────────────────────────────────────────────
// LORONG GEDUNG TUA  —  Z = 32–48, sempit, agak gelap, tembok kusam
// Ini adalah "Eksplorasi 3" di flowchart, beda dengan lorong utama
// ───────────────────────────────────────────────────────────────
export const OLD_CORRIDOR = { centerX: 0, startZ: 32, endZ: 48, halfWidth: 1.6 };

export function createOldCorridor() {
  const g = new THREE.Group();
  const { centerX: cx, startZ: sZ, endZ: eZ, halfWidth: hw } = OLD_CORRIDOR;
  const len   = eZ - sZ;
  const midZ  = (sZ + eZ) / 2;
  const H     = 3.0;
  const lX    = cx - hw, rX = cx + hw;

  const fMat  = new THREE.MeshStandardMaterial({ color: 0x1a1a14, roughness: 0.9 });
  const wMat  = new THREE.MeshStandardMaterial({ color: 0x7a7060, roughness: 1.0 });
  const cMat  = new THREE.MeshStandardMaterial({ color: 0x0f0f0a, roughness: 1.0 });

  const fl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, len), fMat);
  fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.001, midZ); fl.receiveShadow = true;
  g.add(fl);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, len), cMat);
  cl.rotation.x = Math.PI / 2; cl.position.set(cx, H, midZ);
  g.add(cl);

  // Dinding kiri & kanan
  g.add(box(0.15, H, len, wMat, lX, H/2, midZ));
  g.add(box(0.15, H, len, wMat, rX, H/2, midZ));

  // Dinding ujung belakang (ada celah pintu untuk lanjut ke lapangan)
  g.add(box(hw * 2, H, 0.12, wMat, cx, H/2, eZ));

  // Lampu remang (merah kecil)
  for (let z = sZ + 4; z < eZ; z += 6) {
    const light = new THREE.PointLight(0xff4422, 2, 5, 2);
    light.position.set(cx, H - 0.2, z);
    g.add(light);
    g.add(box(0.2, 0.06, 0.35, cMat, cx, H - 0.1, z)); // fixture
  }

  // Ornamen: papan rusak di dinding
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x3a2a14, roughness: 0.9 });
  for (const [bx, bz, rx] of [[lX + 0.1, sZ+5, 0.15],[rX - 0.1, sZ+10, -0.15],[lX + 0.1, sZ+14, 0.1]]) {
    const board = box(0.04, 0.6, 0.9, boardMat, bx, 1.4, bz);
    board.rotation.z = rx;
    g.add(board);
  }

  return g;
}

// Tangga penghubung antar lokasi (visual saja)
export function createStairs(fromZ, toZ, cx) {
  const g = new THREE.Group();
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 0.7 });
  const steps = 6;
  const sW = 3.5;
  const dZ  = (toZ - fromZ) / steps;
  for (let i = 0; i < steps; i++) {
    const s = box(sW, 0.14, Math.abs(dZ) * 0.9, stepMat, cx, i * 0.14, fromZ + i * dZ + dZ / 2);
    g.add(s);
  }
  return g;
}