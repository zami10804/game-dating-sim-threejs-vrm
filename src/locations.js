// src/locations.js — Lokasi Tambahan
// Taman belakang (createField + createSunsetSky) dipakai untuk Epilog.
// Kantin (createCanteen) ada di balik pintu ke-5 lorong — tempat kenangan ke-4.
// Lorong Gedung Tua & tangga belum dipakai (cadangan pengembangan).
import * as THREE from 'three';
import { createWindow, createWallClock, createSunBeams } from './scenery.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ceilingTexture, grassTexture, pavingTexture, woodTexture, rng } from './textures.js';

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ───────────────────────────────────────────────────────────────
// KANTIN  —  di balik pintu ke-5 lorong (dinding kanan, z = 39).
// Dibangun dalam koordinat DUNIA. Sisi barat ruangan = dinding kanan lorong
// (x = -1.7) yang sudah punya lubang pintu. Lampu TIDAK ada di sini: dibuat
// world.js sejak awal (intensitas 0) supaya jumlah lampu tidak berubah.
// ───────────────────────────────────────────────────────────────
// Ujung timur kantin rata dengan deret kelas timur (x 8.45), ujung utaranya rata dengan
// ujung lorong (z 46) → gedung berbentuk satu persegi panjang (lihat floorplan.js).
export const CANTEEN = { xMin: -1.625, xMax: 8.45, zMin: 35.45, zMax: 46.0, height: 3.2, doorZ: 39 };
export const CANTEEN_LIGHTS = [[1.4, 40.6], [6.2, 40.6]];             // posisi lampu (x, z)
/** Jendela dinding timur kantin (z) — satu-satunya dinding kantin yang menghadap ke luar gedung. */
export const CANTEEN_WINDOW_Z = [38.4, 42.6];
export const CANTEEN_MEMORY_POS = new THREE.Vector3(3.95, 0.785, 41.55); // kupon di atas meja
const CANTEEN_TABLES = [[1.2, 38.6], [3.9, 38.6], [6.6, 38.6], [1.2, 41.9], [3.9, 41.9], [6.6, 41.9]];
/** Bangku kantin: di kedua sisi tiap meja (side −1 kiri / +1 kanan), memanjang sepanjang z. */
export const CANTEEN_BENCHES = CANTEEN_TABLES.flatMap(([x, z]) => [-1, 1].map(side => ({ x: x + side * 0.62, z, side, len: 2.0 })));

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param {{menuTitle?:string, menuLines?:string[]}} [text] teks papan menu (sesuai bahasa)
 * @returns {{group: THREE.Group, obstacles: number[][]}}
 */
export function createCanteen(text = {}) {
  const g = new THREE.Group();
  const { xMin, xMax, zMin, zMax, height: H } = CANTEEN;
  const W = xMax - xMin, D = zMax - zMin;
  const cx = (xMin + xMax) / 2, cz = (zMin + zMax) / 2;

  // Lantai keramik kotak-kotak hijau-krem
  const tileTex = canvasTex(64, 64, (c, w) => {
    c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#7fa889'; c.fillRect(0, 0, w / 2, w / 2); c.fillRect(w / 2, w / 2, w / 2, w / 2);
    c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; c.strokeRect(0, 0, w, w);
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(W / 1.2, D / 1.2);
  const fMat  = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.55 });
  const wMat  = new THREE.MeshStandardMaterial({ color: 0xf1e7cf, roughness: 0.9 });
  const dado  = new THREE.MeshStandardMaterial({ color: 0x5f8f6e, roughness: 0.8 });
  const cMat  = new THREE.MeshStandardMaterial({ map: ceilingTexture(W, D, 'kantin'), roughness: 1.0 });
  const tMat  = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.55 });
  const legM  = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.4, metalness: 0.6 });
  const benM  = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.6 });
  const ctrM  = new THREE.MeshStandardMaterial({ color: 0xb8453a, roughness: 0.7 });
  const topM  = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.3, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcdebf7, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.25 });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xfff7e0, emissiveIntensity: 1.1 });

  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), fMat);
  fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.003, cz); fl.receiveShadow = true;
  g.add(fl);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), cMat);
  cl.rotation.x = Math.PI / 2; cl.position.set(cx, H, cz);
  g.add(cl);

  // Dinding selatan, utara, timur (+ lis hijau setinggi pinggang)
  g.add(box(W, H, 0.15, wMat, cx, H / 2, zMin));
  g.add(box(W, H, 0.15, wMat, cx, H / 2, zMax));
  // Dinding timur dengan lubang jendela nyata (lihat floorplan.js: menghadap halaman belakang)
  {
    const WY = 1.85, WH = 1.3, WW = 1.8;
    let cur = zMin;
    const seg = (a, b, y0, y1) => { if (b - a > 0.001 && y1 - y0 > 0.001) g.add(box(0.15, y1 - y0, b - a, wMat, xMax, (y0 + y1) / 2, (a + b) / 2)); };
    for (const wz of CANTEEN_WINDOW_Z) {
      seg(cur, wz - WW / 2, 0, H);
      seg(wz - WW / 2, wz + WW / 2, 0, WY - WH / 2);
      seg(wz - WW / 2, wz + WW / 2, WY + WH / 2, H);
      cur = wz + WW / 2;
    }
    seg(cur, zMax, 0, H);
  }
  g.add(box(W, 0.9, 0.02, dado, cx, 0.45, zMin + 0.085));
  g.add(box(0.02, 0.9, D, dado, xMax - 0.085, 0.45, cz));

  // Jendela di dinding timur — kaca bening ke halaman belakang + berkas cahaya sore
  const winZ = CANTEEN_WINDOW_Z;
  for (const wz of winZ) g.add(createWindow({ x: xMax - 0.08, y: 1.85, z: wz, w: 1.8, h: 1.3, facing: '-x', mullions: 2, outer: 0.15 }));
  g.add(createSunBeams(winZ.map(wz => ({ c: new THREE.Vector3(xMax - 0.08, 1.85, wz), n: new THREE.Vector3(-1, 0, 0), w: 1.8, h: 1.3 })), { dust: 60 }));

  // Meja panjang + bangku di kedua sisi
  for (const [tx, tz] of CANTEEN_TABLES) {
    g.add(box(0.8, 0.05, 2.2, tMat, tx, 0.76, tz));
    for (const lz of [-0.95, 0.95]) g.add(box(0.06, 0.74, 0.06, legM, tx, 0.37, tz + lz));
  }
  for (const b of CANTEEN_BENCHES) {
    g.add(box(0.3, 0.05, b.len, benM, b.x, 0.44, b.z));
    for (const lz of [-0.85, 0.85]) g.add(box(0.05, 0.42, 0.05, legM, b.x, 0.21, b.z + lz));
  }

  // Konter + etalase kaca berisi gorengan
  g.add(box(5.2, 1.0, 0.7, ctrM, 3.9, 0.5, zMax - 0.75));
  g.add(box(5.3, 0.05, 0.8, topM, 3.9, 1.02, zMax - 0.75));
  g.add(box(2.4, 0.45, 0.55, glass, 2.6, 1.27, zMax - 0.78));
  const foodMats = [0xc98a3a, 0xe0a54a, 0xb5742e, 0xd9b36a].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const bakwan = new THREE.SphereGeometry(0.085, 9, 6).scale(1, 0.42, 0.8), tempe = new THREE.BoxGeometry(0.17, 0.035, 0.11);
  // Dua nampan di atas konter; tiap gorengan bertumpu di nampannya (tidak ada yang melayang)
  for (const [n, tx] of [2.02, 3.18].entries()) {
    g.add(box(1.04, 0.012, 0.44, legM, tx, 1.051, zMax - 0.78));
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(n ? tempe : bakwan, foodMats[(i + n) % 4]);
      m.position.set(tx - 0.36 + (i % 4) * 0.24, 1.057 + (n ? 0.0175 : 0.034), zMax - 0.88 + Math.floor(i / 4) * 0.2);
      m.rotation.y = ((i * 0.7) % 1) - 0.4;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
  }
  // Termos es teh & gelas
  const thermo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: 0.5 }));
  thermo.position.set(5.9, 1.3, zMax - 0.75);
  g.add(thermo);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 16), topM);
  lid.position.set(5.9, 1.575, zMax - 0.75);
  g.add(lid, box(0.05, 0.05, 0.08, topM, 5.9, 1.14, zMax - 0.94)); // tutup & keran

  // Papan menu di atas konter
  const title = text.menuTitle || 'KANTIN BU SRI';
  const lines = text.menuLines || ['Nasi Goreng ....... 10rb', 'Mie Ayam ........... 12rb', 'Gorengan .............. 1rb', 'Es Teh ................. 3rb'];
  const menuTex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#1f3a2c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a227'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#ffe9a8'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center';
    c.fillText(title, w / 2, 58);
    c.fillStyle = '#f4f1ea'; c.font = '26px monospace'; c.textAlign = 'left';
    lines.forEach((l, i) => c.fillText(l, 52, 110 + i * 36));
  });
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3),
    new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: menuTex, emissiveIntensity: 0.25 }));
  menu.position.set(3.9, 2.25, zMax - 0.09);
  menu.rotation.y = Math.PI;
  g.add(menu);

  // Kulkas minuman (pintu kaca bercahaya)
  g.add(box(0.8, 1.9, 0.7, new THREE.MeshStandardMaterial({ color: 0xe8e8ec, roughness: 0.4 }), 7.75, 0.95, zMax - 0.5));
  // Isi kulkas digambar di pintunya (botol 3D di balik panel ini dulu tidak pernah terlihat)
  const fridgeTex = canvasTex(192, 464, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#dcebf0'); bg.addColorStop(1, '#a9c3cd');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const drinks = ['#d8435f', '#3f9f57', '#e08a2c', '#3b7fc4', '#7a4a2a', '#e8d9a0'];
    const rows = 4, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const floor = (r + 1) * rh - 12;
      for (let k = 0; k < 6; k++) {
        const x = 12 + k * 29, bw = 22, bh = r % 2 ? 62 : 80, col = drinks[(k + r * 2) % drinks.length];
        c.fillStyle = 'rgba(40,60,70,.25)'; c.fillRect(x + 3, floor - bh, bw, bh);
        c.fillStyle = col; c.beginPath(); c.roundRect(x, floor - bh, bw, bh, 5); c.fill();
        if (!(r % 2)) { c.fillRect(x + 7, floor - bh - 13, 8, 14); c.fillStyle = '#f4f4f4'; c.fillRect(x + 6, floor - bh - 17, 10, 6); } // leher & tutup botol
        c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x, floor - bh * 0.62, bw, bh * 0.26); // label
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 3, floor - bh + 5, 3, bh - 12);   // kilau
      }
      c.fillStyle = '#7e959e'; c.fillRect(0, floor, w, 5);                                       // rak
    }
    c.fillStyle = 'rgba(255,255,255,.13)';                                                       // pantulan kaca
    c.beginPath(); c.moveTo(20, 0); c.lineTo(78, 0); c.lineTo(8, h); c.lineTo(-50, h); c.fill();
    c.strokeStyle = '#5b6a72'; c.lineWidth = 8; c.strokeRect(0, 0, w, h);
  });
  const fridgeFront = box(0.62, 1.5, 0.02,
    new THREE.MeshStandardMaterial({ map: fridgeTex, emissive: 0xffffff, emissiveMap: fridgeTex, emissiveIntensity: 0.35, roughness: 0.15 }),
    7.75, 1.05, zMax - 0.86);
  fridgeFront.castShadow = false;
  g.add(fridgeFront, box(0.03, 0.4, 0.04, legM, 7.41, 1.05, zMax - 0.875)); // gagang pintu

  // Jam dinding di dinding selatan (jarum mengikuti jam cerita)
  const clock = createWallClock(0.28);
  clock.position.set(3.9, 2.3, zMin + 0.085);
  g.add(clock);

  // Rumah lampu (emissive)
  for (const lx of [1.4, 3.9, 6.4]) for (const lz of [38.6, 42.2]) {
    const lamp = box(1.0, 0.06, 0.22, lampM, lx, H - 0.05, lz);
    lamp.castShadow = false;
    g.add(lamp);
  }

  const obstacles = [
    [xMin, xMax + 0.1, zMin - 0.1, zMin + 0.1, true],    // dinding selatan (true = setinggi plafon)
    [xMin, xMax + 0.1, zMax - 0.1, zMax + 0.1, true],    // dinding utara
    [xMax - 0.1, xMax + 0.1, zMin, zMax, true],          // dinding timur
    [1.25, 6.55, zMax - 1.1, zMax],                      // konter
    [7.3, xMax, zMax - 0.85, zMax, true],                // kulkas
    ...CANTEEN_TABLES.map(([tx, tz]) => [tx - 0.77, tx + 0.77, tz - 1.0, tz + 1.0]),
  ];
  return { group: g, obstacles };
}

// ───────────────────────────────────────────────────────────────
// TAMAN BELAKANG  —  lokasi Epilog (Z = 86–114), dipakai main.js
// Langit terbuka (kubah langit senja), rumput, pohon, bangku.
// Sengaja TANPA lampu sendiri: memakai cahaya global di scene.js agar
// jumlah lampu tidak berubah (berubah = semua shader di-compile ulang).
// ───────────────────────────────────────────────────────────────
export const FIELD = { centerX: 0, centerZ: 100, width: 30, depth: 28, gateWidth: 3 };

// Bangku tempat Mika menunggu (dudukan menghadap -Z, sandaran di +Z)
export const FIELD_BENCHES = [
  { x: -3.5, z: FIELD.centerZ - 3 },
  { x:  3.5, z: FIELD.centerZ + 3 },
];
export const MIKA_BENCH = FIELD_BENCHES[0];
/** Epilog: Oyen meringkuk di rumput di depan bangku itu — terlihat dari tempat duduk, tidak terhalang Mika. */
export const OYEN_GARDEN_SPOT = { x: MIKA_BENCH.x + 0.15, z: MIKA_BENCH.z - 1.15 };

export const FIELD_TREES = [
  [-10, FIELD.centerZ - 10], [-10, FIELD.centerZ], [-10, FIELD.centerZ + 10],
  [ 10, FIELD.centerZ - 10], [ 10, FIELD.centerZ], [ 10, FIELD.centerZ + 10],
];

/** Kotak collision taman (koordinat dunia): [xMin, xMax, zMin, zMax] */
export const FIELD_OBSTACLES = [
  ...FIELD_BENCHES.map(b => [b.x - 0.85, b.x + 0.85, b.z - 0.3, b.z + 0.3]),
  ...FIELD_TREES.map(([x, z]) => [x - 0.3, x + 0.3, z - 0.3, z + 0.3]),
];

// ── Bunga di sepanjang jalur: tangkai, dua daun, kelopak & putik (InstancedMesh per warna) ──
function flowerGeometry(petalColor, coreColor) {
  const geos = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (geo, color, x, y, z, rx, ry, rz, sx, sy, sz) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)));
    c.set(color);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    g.deleteAttribute('uv');
    geos.push(g);
  };
  add(new THREE.CylinderGeometry(0.005, 0.007, 0.3, 5), 0x3f7a30, 0, 0.15, 0, 0, 0, 0, 1, 1, 1);
  for (const s of [0, 2.4]) add(new THREE.SphereGeometry(1, 5, 3), 0x4b8a38, Math.sin(s) * 0.045, 0.09 + s * 0.02, Math.cos(s) * 0.045, -0.7, s, 0, 0.018, 0.005, 0.055);
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2;
    add(new THREE.SphereGeometry(1, 6, 3), petalColor, Math.sin(a) * 0.036, 0.306, Math.cos(a) * 0.036, -0.32, a, 0, 0.0185, 0.0055, 0.032);
  }
  add(new THREE.SphereGeometry(1, 7, 4), coreColor, 0, 0.309, 0, 0, 0, 0, 0.018, 0.012, 0.018);
  return mergeGeometries(geos, false);
}
/** Rumpun 4–5 bunga berselang di kedua tepi jalur. */
function flowerBeds(cx, z0) {
  const r = rng(913);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const spots = [[], [], []];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1, x = cx + side * (1.55 + (i * 37 % 5) * 0.12), z = z0 + 2 + i * 1.05;
    for (let k = 0, n = 4 + (i % 2); k < n; k++) {
      const a = r() * 6.28, d = 0.06 + r() * 0.2;
      spots[(i + (k === n - 1 ? 1 : 0)) % 3].push([Math.max(1.32, Math.abs(x + Math.cos(a) * d - cx)) * side + cx, z + Math.sin(a) * d, r() * 6.28, 0.85 + r() * 0.45, (r() - 0.5) * 0.3]);
    }
  }
  const o = new THREE.Object3D();
  return [[0xf07ab8, 0xf6d36a], [0xf0b73c, 0x9a5a1e], [0xf0ece0, 0xe9b83a]].map(([petal, core], i) => {
    const mesh = new THREE.InstancedMesh(flowerGeometry(petal, core), mat, spots[i].length);
    spots[i].forEach(([x, z, ry, s, tilt], k) => {
      o.position.set(x, 0, z); o.rotation.set(tilt, ry, tilt * 0.6); o.scale.setScalar(s); o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    });
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  });
}

export function createField() {
  const g = new THREE.Group();
  const { centerX: cx, centerZ: cZ, width: W, depth: D, gateWidth: GW } = FIELD;
  const hw = W / 2, hd = D / 2;

  const grassMat  = new THREE.MeshStandardMaterial({ map: grassTexture([W / 1.6, D / 1.6]), color: 0xd6e2c4, roughness: 1.0 });
  const groundMat = new THREE.MeshStandardMaterial({ map: grassTexture([160 / 2.4, 110 / 2.4]), color: 0xaebf98, roughness: 1.0 });
  const pathMat   = new THREE.MeshStandardMaterial({ map: pavingTexture([2.4 / 1.2, D / 1.2]), color: 0xf0d9b4, roughness: 0.9 });
  const fenceMat  = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 0.7 });
  const benchMat  = new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xf2d3a4, roughness: 0.6 });
  const ironMat   = new THREE.MeshStandardMaterial({ color: 0x2b2b33, roughness: 0.5, metalness: 0.6 });
  const trunkMat  = new THREE.MeshStandardMaterial({ color: 0x5a3a18, roughness: 0.8 });
  const crownMat  = new THREE.MeshStandardMaterial({ color: 0x2f6b25, roughness: 0.9 });
  const crownMat2 = new THREE.MeshStandardMaterial({ color: 0x3f7d2c, roughness: 0.9 });

  // Tanah luas di luar pagar (agar tidak terlihat "melayang di kehampaan")
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 110), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.01, cZ); ground.receiveShadow = true;
  g.add(ground);

  // Rumput dalam pagar
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), grassMat);
  grass.rotation.x = -Math.PI / 2; grass.position.set(cx, 0.001, cZ); grass.receiveShadow = true;
  g.add(grass);

  // Jalur batu tengah (dari gerbang ke ujung taman)
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, D), pathMat);
  path.rotation.x = -Math.PI / 2; path.position.set(cx, 0.002, cZ); path.receiveShadow = true;
  g.add(path);

  // Pagar keliling — sisi depan punya celah gerbang selebar GW
  const fH = 1.2;
  const segW = (W - GW) / 2;
  g.add(box(segW, fH, 0.18, fenceMat, cx - GW / 2 - segW / 2, fH / 2, cZ - hd));
  g.add(box(segW, fH, 0.18, fenceMat, cx + GW / 2 + segW / 2, fH / 2, cZ - hd));
  g.add(box(W, fH, 0.18, fenceMat, cx, fH / 2, cZ + hd));
  g.add(box(0.18, fH, D, fenceMat, cx - hw, fH / 2, cZ));
  g.add(box(0.18, fH, D, fenceMat, cx + hw, fH / 2, cZ));

  // Gerbang besi melengkung di celah depan
  for (const sx of [-1, 1]) g.add(box(0.16, 2.6, 0.16, ironMat, cx + sx * (GW / 2 + 0.08), 1.3, cZ - hd));
  g.add(box(GW + 0.5, 0.14, 0.16, ironMat, cx, 2.6, cZ - hd));

  // Pohon (batang silinder + dua lapis mahkota)
  function addTree(tx, tz, s = 1) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.8 * s, 8), trunkMat);
    trunk.position.set(tx, 0.9 * s, tz); trunk.castShadow = true;
    g.add(trunk);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * s, 2.4 * s, 9), crownMat);
    c1.position.set(tx, 2.6 * s, tz); c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.0 * s, 1.8 * s, 9), crownMat2);
    c2.position.set(tx, 3.5 * s, tz); c2.castShadow = true;
    g.add(c2);
  }
  for (const [tx, tz] of FIELD_TREES) addTree(tx, tz);
  // Barisan pohon di luar pagar untuk kedalaman pemandangan (posisi tetap/deterministik)
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    addTree(-21 - (i % 3) * 2.5, cZ - 16 + t * 34, 1.2 + (i % 2) * 0.3);
    addTree( 21 + (i % 3) * 2.5, cZ - 14 + t * 32, 1.1 + ((i + 1) % 2) * 0.35);
  }
  for (let i = 0; i < 9; i++) addTree(-16 + i * 4, cZ + hd + 5 + (i % 2) * 3, 1.3);
  // Barisan pohon di depan pagar (sisi gerbang) — menutupi gedung sekolah di kejauhan
  // (bagian tengah dikosongkan — di sana ada labirin pagar tanaman, lihat maze3d.js)
  for (let i = 0; i < 13; i++) {
    const tx = -24 + i * 4;
    if (Math.abs(tx) < 13) continue;
    addTree(tx, cZ - hd - 4 - (i % 2) * 2.5, 1.25 + (i % 3) * 0.15);
  }

  // Bangku taman: dudukan menghadap -Z (sandaran di sisi +Z)
  // Bilah kayu bercelah; tinggi & tebalnya sama dengan bangku papan sebelumnya (dudukan 0,45 m)
  function addBench(bx, bz) {
    for (let i = 0; i < 4; i++) g.add(box(1.6, 0.04, 0.112, benchMat, bx, 0.43, bz - 0.192 + i * 0.128)); // dudukan
    for (let i = 0; i < 3; i++) {                                                                        // sandaran
      const slat = box(1.6, 0.105, 0.03, benchMat, bx, 0.545 + i * 0.128, bz + 0.222 + i * 0.012);
      slat.rotation.x = 0.09;
      g.add(slat);
    }
    for (const lx of [-0.62, 0.62]) {
      g.add(box(0.05, 0.43, 0.05, ironMat, bx + lx, 0.205, bz - 0.19));       // kaki depan
      const back = box(0.05, 0.9, 0.035, ironMat, bx + lx, 0.43, bz + 0.258); // kaki belakang menerus ke sandaran
      back.rotation.x = 0.09;
      g.add(back);
      g.add(box(0.05, 0.035, 0.46, ironMat, bx + lx, 0.392, bz + 0.02));      // penopang dudukan
    }
  }
  for (const b of FIELD_BENCHES) addBench(b.x, b.z);

  for (const m of flowerBeds(cx, cZ - hd)) g.add(m);

  return g;
}

/**
 * Kubah langit senja (gradien warna per-vertex) + piringan matahari.
 * Tidak terpengaruh fog maupun tone mapping agar warnanya tepat.
 */
export function createSunsetSky(center, sunDir) {
  const g = new THREE.Group();
  const R = 90;
  const geo = new THREE.SphereGeometry(R, 32, 16);
  const top = new THREE.Color(0x2c2a5e), mid = new THREE.Color(0xc96a7a), low = new THREE.Color(0xffc48a);
  const colors = [];
  const pos = geo.attributes.position;
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / R; // -1 … 1
    if (h > 0.25) c.copy(mid).lerp(top, Math.min(1, (h - 0.25) / 0.6));
    else c.copy(low).lerp(mid, Math.max(0, (h + 0.05) / 0.3));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
  }));
  g.add(dome);

  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(5, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false, toneMapped: false, transparent: true, opacity: 0.95 })
  );
  sun.position.copy(sunDir).normalize().multiplyScalar(R - 4);
  sun.lookAt(0, 0, 0);
  g.add(sun);

  g.position.copy(center);
  g.renderOrder = -1;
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