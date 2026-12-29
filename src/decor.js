// src/decor.js — Dekorasi lorong sekolah (papan nama kelas, loker, mading,
//                poster, lemari piala, bangku, tempat sampah, tanaman, APAR,
//                wastafel, dispenser, papan OSIS, pintu toilet/gudang terkunci,
//                papan penunjuk gantung, rambu jalur evakuasi)
// ─────────────────────────────────────────────────────────────────────────────
// Benda berdiri hanya di dinding KIRI lorong (x = -5.9): jalur Mika & adegan
// jalan bersama ada di sisi kanan. Dinding kanan hanya diberi benda tipis
// (poster, papan petunjuk). Tidak ada lampu baru (jumlah lampu tetap).
import * as THREE from 'three';
import { CORRIDOR, WALL_THICKNESS, CORRIDOR_DOOR_SLOTS, CLASS_NAMES } from './environment.js';
import { addWorldObstacle } from './collision.js';
import {
  classPlateTexture, posterTexture, corkboardTexture, lockerTexture, woodTexture, canvasTexture,
  rng,
} from './textures.js';
import { LOCKED_DOORS } from './floorplan.js';
import { L } from './i18n.js';

// Nama kelas didefinisikan di environment.js (dipakai juga floorplan.js)
export { CLASS_NAMES };

const LEFT_FACE  = CORRIDOR.centerX - CORRIDOR.halfWidth + WALL_THICKNESS / 2; // -5.825
const RIGHT_FACE = CORRIDOR.centerX + CORRIDOR.halfWidth - WALL_THICKNESS / 2; // -1.775

const M = {
  lockerBody: new THREE.MeshStandardMaterial({ color: 0x3c6591, roughness: 0.45, metalness: 0.35 }),
  cabinet:    new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xd8b48a, roughness: 0.5 }),
  glass:      new THREE.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false }),
  shelf:      new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.6 }),
  gold:       new THREE.MeshStandardMaterial({ color: 0xe8b83a, roughness: 0.32, metalness: 0.35, emissive: 0x3a2a05, emissiveIntensity: 0.6 }),
  silver:     new THREE.MeshStandardMaterial({ color: 0xd6d9e0, roughness: 0.3, metalness: 0.35, emissive: 0x202228, emissiveIntensity: 0.6 }),
  benchSeat:  new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xe6c49a, roughness: 0.5 }),
  iron:       new THREE.MeshStandardMaterial({ color: 0x2b2b33, roughness: 0.45, metalness: 0.6 }),
  binGreen:   new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.55 }),
  binYellow:  new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.55 }),
  pot:        new THREE.MeshStandardMaterial({ color: 0xb3573a, roughness: 0.8 }),
  soil:       new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 1 }),
  leaf:       new THREE.MeshStandardMaterial({ color: 0x3f8a3c, roughness: 0.6, side: THREE.DoubleSide }),
  leaf2:      new THREE.MeshStandardMaterial({ color: 0x6fae4c, roughness: 0.6, side: THREE.DoubleSide }),
  red:        new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.4, metalness: 0.2 }),
  black:      new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.5 }),
  frame:      new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.6 }),
  ceramic:    new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.25 }),
  chrome:     new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.2, metalness: 0.9 }),
  // Cermin tanpa peta lingkungan: kilau abu-kebiruan palsu (metal penuh akan tampak hitam)
  mirror:     new THREE.MeshStandardMaterial({ color: 0xb4c3cc, roughness: 0.18, metalness: 0.05, emissive: 0x3a4a55, emissiveIntensity: 0.5 }),
  dispenser:  new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.4 }),
  gallon:     new THREE.MeshStandardMaterial({ color: 0x7fb6e6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.75 }),
  lockedDoor: new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 }),
};

function mesh(geo, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** Bidang bertekstur menempel dinding (side 'left' menghadap +X, 'right' menghadap -X). */
function wallPlane(tex, w, h, side, z, y, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: opts.roughness ?? 0.7,
    ...(opts.emissive ? { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opts.emissive } : {}),
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const off = opts.offset ?? 0.012;
  p.position.set(side === 'left' ? LEFT_FACE + off : RIGHT_FACE - off, y, z);
  p.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2;
  p.receiveShadow = true;
  return p;
}

// ── Loker siswa (satu badan + muka bertekstur berulang) ───────────
function lockerBank(g, z0, z1) {
  const len = z1 - z0, depth = 0.42, h = 1.8;
  const x = LEFT_FACE + depth / 2;
  g.add(mesh(new THREE.BoxGeometry(depth, h, len), M.lockerBody, x, h / 2, (z0 + z1) / 2));
  const units = Math.round(len / 0.4);
  const tex = lockerTexture();
  tex.wrapS = THREE.RepeatWrapping;
  const geo = new THREE.PlaneGeometry(len, h - 0.06);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * units);
  const front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.3 }));
  front.position.set(LEFT_FACE + depth + 0.002, h / 2, (z0 + z1) / 2);
  front.rotation.y = Math.PI / 2;
  front.receiveShadow = true;
  g.add(front);
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + depth + 0.02, z0, z1, true);
}

// ── Lemari piala berkaca ───────────────────────────────────────────
function trophyCabinet(g, z0, z1) {
  const len = z1 - z0, depth = 0.45, h = 1.9, zc = (z0 + z1) / 2;
  const x0 = LEFT_FACE;
  const xc = x0 + depth / 2;
  const t = 0.04;
  g.add(mesh(new THREE.BoxGeometry(depth, h, t), M.cabinet, xc, h / 2, z0 + t / 2));      // sisi
  g.add(mesh(new THREE.BoxGeometry(depth, h, t), M.cabinet, xc, h / 2, z1 - t / 2));
  g.add(mesh(new THREE.BoxGeometry(depth, t, len), M.cabinet, xc, h - t / 2, zc));       // atap
  g.add(mesh(new THREE.BoxGeometry(depth, 0.5, len), M.cabinet, xc, 0.25, zc));          // laci bawah
  g.add(mesh(new THREE.BoxGeometry(0.02, h, len), M.shelf, x0 + 0.01, h / 2, zc, false)); // punggung terang
  for (const sy of [0.98, 1.42]) g.add(mesh(new THREE.BoxGeometry(depth - 0.04, 0.025, len - 0.08), M.shelf, xc, sy, zc, false));
  // Piala: cawan + gagang + alas, emas & perak
  const cup = new THREE.CylinderGeometry(0.07, 0.035, 0.12, 14);
  const stem = new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8);
  const base = new THREE.BoxGeometry(0.1, 0.05, 0.1);
  const handle = new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI);
  const rows = [0.5, 0.98, 1.42];
  rows.forEach((ry, r) => {
    const n = r === 0 ? 0 : 3;
    for (let i = 0; i < n; i++) {
      const tz = z0 + 0.3 + i * ((len - 0.6) / (n - 1));
      const mat = (i + r) % 3 === 1 ? M.silver : M.gold;
      const s = r === 1 ? 1.25 : 1;
      const tg = new THREE.Group();
      tg.add(mesh(base, M.black, 0, 0.025, 0, false));
      tg.add(mesh(stem, mat, 0, 0.09, 0, false));
      tg.add(mesh(cup, mat, 0, 0.19, 0, false));
      for (const sz of [-1, 1]) {
        const hnd = mesh(handle, mat, 0, 0.2, sz * 0.07, false);
        hnd.rotation.set(0, Math.PI / 2, sz > 0 ? -Math.PI / 2 : Math.PI / 2);
        tg.add(hnd);
      }
      tg.scale.setScalar(s);
      tg.position.set(xc - 0.02, ry + 0.012, tz);
      g.add(tg);
    }
  });
  // Pintu kaca
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.06, h - 0.56), M.glass);
  glass.position.set(x0 + depth - 0.005, 0.5 + (h - 0.56) / 2, zc);
  glass.rotation.y = Math.PI / 2;
  glass.renderOrder = 2;
  g.add(glass);
  g.add(mesh(new THREE.BoxGeometry(0.03, h - 0.5, 0.025), M.cabinet, x0 + depth - 0.005, 0.5 + (h - 0.5) / 2, zc, false));
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + depth + 0.02, z0, z1, true);
}

// ── Bangku tunggu ──────────────────────────────────────────────────
function bench(g, z0, z1) {
  const len = z1 - z0, zc = (z0 + z1) / 2, x = LEFT_FACE + 0.24;
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.05, len), M.benchSeat, x, 0.45, zc));
  for (const dz of [-len / 2 + 0.12, len / 2 - 0.12]) g.add(mesh(new THREE.BoxGeometry(0.36, 0.43, 0.05), M.iron, x, 0.215, zc + dz));
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + 0.46, z0, z1);
}

// ── Tempat sampah organik / anorganik ─────────────────────────────
function bins(g, z) {
  const geo = new THREE.CylinderGeometry(0.19, 0.16, 0.62, 16);
  const lid = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16);
  const x = LEFT_FACE + 0.26;
  [[M.binGreen, z], [M.binYellow, z + 0.46]].forEach(([mat, bz]) => {
    g.add(mesh(geo, mat, x, 0.31, bz));
    g.add(mesh(lid, mat, x, 0.64, bz));
  });
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + 0.48, z - 0.22, z + 0.68);
}

// ── Tanaman pot ────────────────────────────────────────────────────
const potGeo = new THREE.CylinderGeometry(0.2, 0.15, 0.4, 14);
const soilGeo = new THREE.CircleGeometry(0.19, 14);
/** Rumpun daun: helai pipih meruncing yang melengkung keluar dari tengah pot. */
function foliageGeometry(blades, seed) {
  const r = rng(seed), pos = [], idx = [], SEG = 6;
  for (let b = 0; b < blades; b++) {
    const ring = b / blades;                                 // 0 = tengah (tegak) … 1 = tepi (rebah)
    const yaw = b * 2.39996 + (r() - 0.5) * 0.5;             // sudut emas: menyebar merata
    const len = 0.66 - ring * 0.2 + (r() - 0.5) * 0.1, wid = 0.034 + r() * 0.012;
    const lean = 0.08 + ring * 0.55, curl = 0.5 + ring * 0.75 + r() * 0.25;
    const dx = Math.sin(yaw), dz = Math.cos(yaw), base = pos.length / 3;
    let out = 0.02 + ring * 0.07, y = 0.38;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, a = lean + curl * t * t;            // sudut dari tegak lurus
      if (i) { out += Math.sin(a) * len / SEG; y += Math.cos(a) * len / SEG; }
      const hw = wid * Math.pow(Math.sin(Math.PI * (0.16 + 0.84 * t)), 0.75) + 0.0015;
      const fold = hw * 0.45;                                // tulang daun lebih rendah dari tepinya
      for (const s of [-1, 0, 1]) pos.push(dx * out + dz * hw * s, y - (s === 0 ? fold : 0), dz * out - dx * hw * s);
      if (i) for (const k of [0, 1]) { const p = base + (i - 1) * 3 + k, q = p + 3; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const foliageA = foliageGeometry(17, 5), foliageB = foliageGeometry(13, 9);
function plant(g, x, z, s = 1) {
  const pg = new THREE.Group();
  pg.add(mesh(potGeo, M.pot, 0, 0.2, 0));
  const soil = mesh(soilGeo, M.soil, 0, 0.39, 0, false);
  soil.rotation.x = -Math.PI / 2;
  pg.add(soil);
  pg.add(mesh(foliageA, M.leaf, 0, 0, 0), mesh(foliageB, M.leaf2, 0, 0, 0));
  pg.rotation.y = z * 1.7; // tiap pot menghadap berbeda
  pg.scale.setScalar(s);
  pg.position.set(x, 0, z);
  g.add(pg);
  addWorldObstacle(x - 0.22 * s, x + 0.22 * s, z - 0.22 * s, z + 0.22 * s);
}

// ── APAR (alat pemadam api ringan) ────────────────────────────────
function extinguisher(g, z) {
  const x = RIGHT_FACE - 0.1;
  g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 14), M.red, x, 1.0, z));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 10), M.black, x, 1.27, z));
  const hose = mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 12, Math.PI), M.black, x - 0.05, 1.12, z);
  hose.rotation.y = Math.PI / 2;
  g.add(hose);
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.06, 0.2), M.black, RIGHT_FACE - 0.012, 1.3, z, false)); // braket
}

// ── Papan nama kelas di atas pintu ────────────────────────────────
function classPlate(g, name, side, z) {
  g.add(wallPlane(classPlateTexture(name), 0.62, 0.23, side, z, 2.78, { roughness: 0.5, emissive: 0.12, offset: 0.014 }));
}

// ── Panel roster (lubang angin) di atas pintu kelas ───────────────
const rosterPanelTex = () => canvasTexture('decor-roster-panel', 192, 48, (c, w, h) => {
  c.fillStyle = '#d9d0bd'; c.fillRect(0, 0, w, h);
  const n = 8, cw = w / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = '#c7bca6'; c.fillRect(i * cw + 2, 3, cw - 4, h - 6);
    c.fillStyle = '#2c2925';
    c.beginPath(); c.arc(i * cw + cw / 2, h / 2, Math.min(cw, h) * 0.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#c7bca6';
    c.fillRect(i * cw + cw / 2 - 1.5, 6, 3, h - 12); c.fillRect(i * cw + 6, h / 2 - 1.5, cw - 12, 3);
  }
});
function rosterAboveDoor(g, side, z) {
  g.add(wallPlane(rosterPanelTex(), 1.2, 0.3, side, z, 2.3, { roughness: 0.85, offset: 0.01 }));
}

// ── Wastafel cuci tangan + cermin ─────────────────────────────────
function washbasin(g, z) {
  const x = LEFT_FACE;
  g.add(mesh(new THREE.BoxGeometry(0.45, 0.16, 0.56), M.ceramic, x + 0.24, 0.8, z));
  const bowl = mesh(new THREE.BoxGeometry(0.34, 0.02, 0.44), M.black, x + 0.26, 0.875, z, false);
  g.add(bowl);
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), M.ceramic, x + 0.12, 0.36, z));             // kaki
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), M.chrome, x + 0.07, 0.96, z));    // keran
  const spout = mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), M.chrome, x + 0.13, 1.03, z, false);
  g.add(spout);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), M.mirror);
  mirror.position.set(x + 0.008, 1.55, z);
  mirror.rotation.y = Math.PI / 2;
  g.add(mirror);
  g.add(wallPlane(signTexture('cuci'), 0.42, 0.14, 'left', z, 1.98, { emissive: 0.08 }));
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + 0.5, z - 0.3, z + 0.3);
}

// ── Dispenser air minum + galon ───────────────────────────────────
function waterDispenser(g, z) {
  const x = LEFT_FACE + 0.2;
  g.add(mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), M.dispenser, x, 0.475, z));
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.1, 0.05), M.red, x + 0.165, 0.8, z - 0.06, false));
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a6fd6, roughness: 0.4 }), x + 0.165, 0.8, z + 0.06, false));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 16), M.gallon, x, 1.16, z, false));
  addWorldObstacle(LEFT_FACE - 0.1, LEFT_FACE + 0.4, z - 0.2, z + 0.2);
}

// ── Pintu ruang yang tidak bisa dimasuki (toilet, gudang) ─────────
function lockedDoor(g, d) {
  const x = LEFT_FACE, W = 0.9, H = 2.05;
  g.add(mesh(new THREE.BoxGeometry(0.04, H, W), M.lockedDoor, x + 0.02, H / 2, d.z, false));
  for (const dz of [-(W / 2 + 0.04), W / 2 + 0.04]) g.add(mesh(new THREE.BoxGeometry(0.07, H + 0.06, 0.08), M.frame, x + 0.035, (H + 0.06) / 2, d.z + dz, false));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.08, W + 0.16), M.frame, x + 0.035, H + 0.04, d.z, false));
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.12), M.chrome, x + 0.07, 1.0, d.z + W / 2 - 0.12, false));
  g.add(wallPlane(signTexture(d.id), 0.46, 0.16, 'left', d.z, 1.62, { emissive: 0.1, offset: 0.045 }));
  if (d.id === 'gudang') g.add(wallPlane(signTexture('terkunci'), 0.3, 0.1, 'left', d.z - 0.2, 1.08, { offset: 0.045 }));
}

// ── Papan & rambu bergambar sederhana ─────────────────────────────
const SIGN_TEXT = {
  toilet:   () => [L('TOILET', 'RESTROOM'), '#2d5f8a', '#ffffff'],
  gudang:   () => [L('GUDANG', 'STORAGE'), '#5b4a3a', '#f3e6cf'],
  terkunci: () => [L('TERKUNCI', 'LOCKED'), '#b23a2a', '#ffffff'],
  cuci:     () => [L('CUCI TANGAN', 'WASH HANDS'), '#2e7d5b', '#ffffff'],
};
function signTexture(id) {
  const [text, bg, fg] = SIGN_TEXT[id]();
  return canvasTexture(`decor-sign-${id}`, 192, 64, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = fg; c.font = `bold ${text.length > 9 ? 22 : 28}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 1);
  });
}
/** Papan penunjuk arah gantung (dua muka), di tengah lorong. */
function hangingSign(g, z, front, back) {
  const mk = (key, lines) => canvasTexture(key, 512, 96, (c, w, h) => {
    c.fillStyle = '#1f4e3d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9dfb8'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#fbf6e4'; c.font = 'bold 28px sans-serif'; c.textBaseline = 'middle';
    c.textAlign = 'left'; c.fillText(lines[0], 18, h / 2 + 1);
    c.textAlign = 'right'; c.fillText(lines[1], w - 18, h / 2 + 1);
  });
  const geo = new THREE.PlaneGeometry(1.8, 0.34);
  for (const [lines, rotY, dz, key] of [[front, Math.PI, -0.006, 'f'], [back, 0, 0.006, 'b']]) {
    const tex = mk(`decor-hang-${z}-${key}`, lines);
    const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 }));
    p.position.set(CORRIDOR.centerX, 2.82, z + dz);
    p.rotation.y = rotY;
    g.add(p);
  }
  g.add(mesh(new THREE.BoxGeometry(1.82, 0.36, 0.008), M.black, CORRIDOR.centerX, 2.82, z, false));
  for (const dx of [-0.7, 0.7]) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.21, 6), M.chrome, CORRIDOR.centerX + dx, 3.095, z, false));
}

/** Papan OSIS (dinding kanan — benda tipis). */
const osisTexture = () => canvasTexture('decor-osis', 384, 256, (c, w, h) => {
  c.fillStyle = '#20365a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f3d36b'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
  c.fillText(L('PAPAN OSIS', 'STUDENT COUNCIL'), w / 2, 40);
  const notes = [
    ['#fff6c8', L('Rapat OSIS', 'Council meeting'), L('Kamis 14.00 — XI-C', 'Thu 2 pm — XI-C')],
    ['#d8f0ff', L('Classmeeting', 'Class games'), L('Futsal & tarik tambang', 'Futsal & tug of war')],
    ['#ffd9e4', L('Pensi 2026', 'Arts night'), L('Daftar ke ketua kelas', 'Sign up with your rep')],
    ['#dff5d8', L('Jumat bersih', 'Clean-up Friday'), L('Bawa sapu & kain lap', 'Bring a broom & rag')],
  ];
  notes.forEach(([bg, t1, t2], i) => {
    const x = 18 + (i % 2) * 180, y = 62 + Math.floor(i / 2) * 94;
    c.save(); c.translate(x + 82, y + 40); c.rotate((i % 2 ? 1 : -1) * 0.03); c.translate(-(x + 82), -(y + 40));
    c.fillStyle = bg; c.fillRect(x, y, 164, 80);
    c.fillStyle = '#c0392b'; c.beginPath(); c.arc(x + 82, y + 8, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2b2b2b'; c.textAlign = 'left';
    c.font = 'bold 17px sans-serif'; c.fillText(t1, x + 10, y + 36);
    c.font = '14px sans-serif'; c.fillText(t2, x + 10, y + 60);
    c.restore();
  });
});

/** Rambu jalur evakuasi (hijau, orang berlari + panah). */
const evacTexture = (dir) => canvasTexture(`decor-evac-${dir}`, 256, 96, (c, w, h) => {
  c.fillStyle = '#138a4a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff';
  // orang berlari (sederhana)
  const px = dir === 'up' ? 46 : 52;
  c.beginPath(); c.arc(px, 24, 8, 0, Math.PI * 2); c.fill();
  c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(px - 2, 34); c.lineTo(px - 8, 58); c.lineTo(px + 6, 76); c.moveTo(px - 8, 58); c.lineTo(px - 22, 72);
  c.moveTo(px - 2, 38); c.lineTo(px + 14, 46); c.moveTo(px - 2, 38); c.lineTo(px - 18, 48); c.stroke();
  // panah
  c.beginPath();
  if (dir === 'up') { c.moveTo(108, 70); c.lineTo(108, 30); c.moveTo(96, 42); c.lineTo(108, 28); c.lineTo(120, 42); }
  else { c.moveTo(84, 48); c.lineTo(124, 48); c.moveTo(112, 36); c.lineTo(126, 48); c.lineTo(112, 60); }
  c.stroke();
  c.font = 'bold 20px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText(L('JALUR', 'EXIT'), 140, 34);
  c.fillText(L('EVAKUASI', 'ROUTE'), 140, 62);
});

/** Titik celetukan Mika (di depan benda, di tengah lantai lorong). */
export const DECOR_SPOTS = {
  mading: { x: LEFT_FACE + 0.75, z: 14.0 },
  trofi:  { x: LEFT_FACE + 0.75, z: 33.3 },
  lari:   { x: RIGHT_FACE - 0.75, z: 25.6 },
  osis:   { x: RIGHT_FACE - 0.75, z: 17.3 },
  rapat:  { x: RIGHT_FACE - 0.75, z: 13.2 },  // di antara dua jendela dalam XI-C (rapat OSIS)
  toilet: { x: LEFT_FACE + 0.75, z: 39.6 },
  kucing: { x: RIGHT_FACE - 1.0, z: 36.6 },    // Oyen tidur di lantai lorong (kucing.js)
};

/** Bangun semua dekorasi lorong. */
export function buildCorridorDecor() {
  const g = new THREE.Group();

  // Papan nama di atas pintu kelas lorong (kantin sudah punya papan sendiri)
  CORRIDOR_DOOR_SLOTS.forEach((slot, i) => {
    if (slot.kind === 'kantin') return;
    classPlate(g, CLASS_NAMES[i], slot.side === 'left' ? 'left' : 'right', slot.z);
    rosterAboveDoor(g, slot.side === 'left' ? 'left' : 'right', slot.z);
  });
  // XI-B di atas pintu belakang kelas utama (sisi lorong, menghadap +Z)
  {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshStandardMaterial({
      map: classPlateTexture('XI-B'), roughness: 0.5, emissive: 0xffffff, emissiveMap: classPlateTexture('XI-B'), emissiveIntensity: 0.12,
    }));
    p.position.set(CORRIDOR.centerX, 2.45, CORRIDOR.startZ + WALL_THICKNESS / 2 + 0.012);
    g.add(p);
  }

  // Dinding kiri: benda berdiri (loker di antara pintu XI-A dan mading)
  lockerBank(g, 9.4, 12.6);
  lockerBank(g, 28.2, 31.4);
  trophyCabinet(g, 32.5, 34.1);
  bench(g, 35.0, 36.8);
  bins(g, 37.3);
  plant(g, LEFT_FACE + 0.26, 15.4);
  plant(g, LEFT_FACE + 0.26, 21.0);
  plant(g, LEFT_FACE + 0.3, 45.45, 1.1);
  plant(g, RIGHT_FACE - 0.3, 45.45, 1.1);
  for (const d of LOCKED_DOORS) lockedDoor(g, d);
  washbasin(g, 41.3);
  waterDispenser(g, 44.3);

  // Mading & poster (di antara pintu & jendela dalam — tidak menutupi bukaan)
  g.add(wallPlane(corkboardTexture(), 1.8, 1.2, 'left', 14.0, 1.6, { roughness: 0.85 }));
  g.add(wallPlane(posterTexture('baca'), 0.6, 0.76, 'left', 17.9, 1.6));
  g.add(wallPlane(posterTexture('pensi'), 0.6, 0.76, 'left', 25.9, 1.6));
  g.add(wallPlane(posterTexture('bersih'), 0.6, 0.76, 'right', 15.65, 1.6));
  g.add(wallPlane(posterTexture('lari'), 0.6, 0.76, 'right', 25.6, 1.6));
  g.add(wallPlane(posterTexture('kantin'), 0.6, 0.76, 'right', 36.4, 1.6, { emissive: 0.15 })); // dekat pintu kantin
  g.add(wallPlane(osisTexture(), 1.2, 0.8, 'right', 17.3, 1.6, { roughness: 0.8 }));
  extinguisher(g, 10.6);

  // Papan penunjuk gantung (di antara lampu TL) & rambu evakuasi
  // Muka depan dibaca sambil berjalan menjauhi XI-B (kanan pemain = sisi XI-A/XI-D),
  // muka belakang sambil berjalan kembali ke XI-B.
  hangingSign(g, 9.0,
    ['◀ XI-C · XI-E', 'XI-A · XI-D ▶'],
    [L('KANTIN ▲', 'CANTEEN ▲'), L('XI-B ▼', 'XI-B ▼')]);
  hangingSign(g, 37.6,
    [L('◀ KANTIN', '◀ CANTEEN'), L('TOILET ▶', 'RESTROOM ▶')],
    ['◀ XI-A · XI-D', 'XI-C · XI-E ▶']);
  {
    const ev = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshStandardMaterial({
      map: evacTexture('up'), emissive: 0xffffff, emissiveMap: evacTexture('up'), emissiveIntensity: 0.55, roughness: 0.5,
    }));
    ev.position.set(CORRIDOR.centerX, 2.72, CORRIDOR.endZ - WALL_THICKNESS / 2 - 0.012);
    ev.rotation.y = Math.PI;
    g.add(ev);
    for (const z of [18.5, 32.4]) g.add(wallPlane(evacTexture('right'), 0.5, 0.19, 'right', z, 2.3, { emissive: 0.45 }));
  }

  return g;
}
