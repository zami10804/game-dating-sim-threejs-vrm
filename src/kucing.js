// src/kucing.js — Oyen, kucing sekolah (oranye belang)
// ─────────────────────────────────────────────────────────────────────────────
// Model prosedural (bentuk dasar, tanpa file aset) dengan animasi kode: napas,
// ekor bergoyang, telinga berkedut, kepala menoleh ke pemain yang mendekat.
//   • Babak 1      : berjemur di bangku teras — terlihat dari jendela XI-B
//   • Babak 2–3    : tidur di lantai lorong, di dinding seberang bangku (bisa dielus)
//   • Jalan-jalan Sore: kembali ke bangku teras — bisa dielus dari halaman
//   • Epilog       : bila pernah diberi ikan & mengikuti pemain — tidur di samping bangku taman
//   • lainnya      : tidak tampil
// Misi Oyen (Babak 2–3, opsional): minta ikan ke Bu Sri di kantin → berikan ke
// Oyen di lorong → ia makan, lalu berjalan mengikuti jejak pemain ±75 detik.
// Mengelus Oyen: dengkuran, renungan singkat, pencapaian "Teman Berbulu",
// dan celetukan Mika bila ia berada di dekatnya.
import * as THREE from 'three';
import { scene } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { CORRIDOR, WALL_THICKNESS, mergeStaticMeshes } from './environment.js';
/** Titik berdiri untuk mengelus: dari arah tengah lorong. */
export const catPetSpot = () => ({ x: CAT_SPOTS.lorong.x + Math.sign(CORRIDOR.centerX - CAT_SPOTS.lorong.x) * 0.75, z: CAT_SPOTS.lorong.z });
/** Tempat berdiri untuk mengelus Oyen di bangku teras (Jalan-jalan Sore) — di sisi luar bangku, antara tiang. */
export const catTerasPetSpot = () => ({ x: CAT_SPOTS.teras.x + 0.75, z: CAT_SPOTS.teras.z - 0.25 });
import { TERAS } from './floorplan.js';
import { addWorldObstacle, setObstacleActive } from './collision.js';
import { playerGroup, dist2D, isSeated } from './player.js';
import { OYEN_GARDEN_SPOT } from './locations.js';
import { unlock } from './achievements.js';
import { showToast } from './ui.js';
import { L } from './i18n.js';

const RIGHT_FACE = CORRIDOR.centerX + CORRIDOR.halfWidth - WALL_THICKNESS / 2; // -1.775
/** Tempat Oyen: teras (Babak 1) & lorong (Babak 2–3). y = tinggi alas tubuh.
 *  Lorong: dinding kanan antara XI-E dan pintu kantin (z 35.4–38.4 kosong; tempat sampah
 *  piket & bangku ada di dinding seberang). */
export const CAT_SPOTS = {
  teras:  { x: TERAS.x0 + 1.62, y: 0.48, z: -3.9, rotY: -Math.PI / 2, pose: 'loaf' },
  lorong: { x: RIGHT_FACE - 0.4, y: 0, z: 36.6, rotY: Math.PI * 0.12, pose: 'sleep' },
  // Epilog: meringkuk di rumput di depan bangku Mika
  taman:  { ...OYEN_GARDEN_SPOT, y: 0, rotY: Math.PI * 0.62, pose: 'sleep' },
};
/** Tempat meminta ikan: depan etalase konter kantin Bu Sri. */
export const FISH_SPOT = { x: 2.6, z: 44.2 };
export const OYEN_FOLLOW_TIME = 75;
const box = (s, r) => [s.x - r, s.x + r, s.z - r, s.z + r];
const tamanObstacle = addWorldObstacle(...box(CAT_SPOTS.taman, 0.26));
const lorongObstacle = addWorldObstacle(CAT_SPOTS.lorong.x - 0.32, CAT_SPOTS.lorong.x + 0.3, CAT_SPOTS.lorong.z - 0.3, CAT_SPOTS.lorong.z + 0.3);

// ── Model ──────────────────────────────────────────────────────
// Badan & ekor = tabung yang mengikuti garis tengah (sweep). u keliling (0.5 = punggung,
// 0 / 1 = perut), v memanjang (0 = pantat, 1 = dada) → belang melintang dari punggung ke
// sisi seperti kucing sungguhan, dilihat dari sudut mana pun.
const FUR = '#dc8c3c', FUR_DARK = '#a9581f', CREAM = '#f1d8b2';
function furTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  // Serat bulu halus searah badan
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,225,180,.10)' : 'rgba(90,40,10,.09)';
    g.fillRect((i * 73.7) % w, (i * 131.3) % h, 1.5, 5 + (i % 5));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const bodyTex = furTexture(256, 256, (g, w, h) => {
  g.fillStyle = FUR; g.fillRect(0, 0, w, h);
  g.fillStyle = FUR_DARK;
  g.fillRect(w * 0.485, 0, w * 0.03, h); // garis tulang punggung
  for (let i = 0; i < 9; i++) {
    const y = 14 + i * 27, reach = w * (i % 2 ? 0.2 : 0.27); // belang panjang & pendek bergantian
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w / 2, y - 6);
      g.quadraticCurveTo(w / 2 + s * reach * 0.6, y - 7, w / 2 + s * reach, y + 8);
      g.quadraticCurveTo(w / 2 + s * reach * 0.5, y + 6, w / 2, y + 7);
      g.fill();
    }
  }
  for (const [x0, x1] of [[0, w * 0.2], [w, w * 0.8]]) { // perut & dada krem
    const m = g.createLinearGradient(x0, 0, x1, 0);
    m.addColorStop(0, CREAM); m.addColorStop(0.5, CREAM); m.addColorStop(1, 'rgba(241,216,178,0)');
    g.fillStyle = m; g.fillRect(Math.min(x0, x1), 0, w * 0.2, h);
  }
});
const tailTex = furTexture(64, 256, (g, w, h) => {
  g.fillStyle = FUR; g.fillRect(0, 0, w, h);
  g.fillStyle = FUR_DARK; for (let i = 0; i < 6; i++) g.fillRect(0, 10 + i * 34, w, 14);
  g.fillStyle = CREAM; g.fillRect(0, h - 36, w, 36); // ujung ekor (v = 0)
});
// Bola bawaan: u = 0.25 menghadap +Z (muka), v = 1 di ubun-ubun
const headTex = furTexture(256, 128, (g, w, h) => {
  g.fillStyle = FUR; g.fillRect(0, 0, w, h);
  g.fillStyle = FUR_DARK;
  for (const [u, len] of [[0.25, 40], [0.215, 34], [0.285, 34], [0.17, 24], [0.33, 24]]) g.fillRect(w * u - 3, 6, 6, len); // garis dahi
  for (const u of [0.6, 0.68, 0.75, 0.82, 0.9]) g.fillRect(w * u - 5, 8, 9, 62);                                        // tengkuk
  for (const [u, s] of [[0.1, 1], [0.4, -1]]) for (const y of [62, 76]) {                                                // pipi
    g.beginPath(); g.moveTo(w * u - s * 14, y); g.lineTo(w * u + s * 12, y + 3); g.lineTo(w * u - s * 14, y + 6); g.fill();
  }
});
const M = {
  fur:   new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.95 }),
  tail:  new THREE.MeshStandardMaterial({ map: tailTex, roughness: 0.95 }),
  head:  new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.95 }),
  plain: new THREE.MeshStandardMaterial({ color: FUR, roughness: 0.95 }),
  light: new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.95 }),
  band:  new THREE.MeshStandardMaterial({ color: FUR_DARK, roughness: 0.95 }),
  dark:  new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.4 }),
  nose:  new THREE.MeshStandardMaterial({ color: 0xd9777c, roughness: 0.6 }),
  eye:   new THREE.MeshStandardMaterial({ color: 0xc9d64a, roughness: 0.25, emissive: 0x3a4210, emissiveIntensity: 0.4 }),
};
function part(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const sph = new THREE.SphereGeometry(1, 18, 12);

/**
 * Tabung mengikuti garis tengah. rows: [x, y, z, rx, ry] dari pantat ke dada.
 * Garis dihaluskan (Catmull-Rom); bagian di bawah y = 0 diratakan (rebah di lantai).
 */
function sweep(rows, mat, steps = 30, seg = 20) {
  const mid = new THREE.CatmullRomCurve3(rows.map(r => new THREE.Vector3(r[0], r[1], r[2])), false, 'centripetal');
  const rad = new THREE.CatmullRomCurve3(rows.map(r => new THREE.Vector3(r[3], r[4], 0)), false, 'centripetal');
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, r = rad.getPoint(k);
    mid.getPoint(k, p); mid.getTangent(k, tan);
    side.crossVectors(THREE.Object3D.DEFAULT_UP, tan).normalize();
    up.crossVectors(tan, side);
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2;
      v.copy(p).addScaledVector(side, Math.max(0, r.x) * Math.sin(a)).addScaledVector(up, -Math.max(0, r.y) * Math.cos(a));
      pos.push(v.x, Math.max(0.002, v.y), v.z);
      uv.push(j / seg, k);
      if (i < steps && j < seg) { const o = i * (seg + 1) + j; idx.push(o, o + 1, o + seg + 1, o + 1, o + seg + 2, o + seg + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return part(g, mat, 0, 0, 0);
}

const root = new THREE.Group();
root.name = 'kucing-oyen';
const body = new THREE.Group();
root.add(body);

// ── Badan tegak (duduk "roti tawar", berdiri & berjalan): pinggul → dada → leher ──
const upright = new THREE.Group();
body.add(upright);
const torso = sweep([
  [0, 0.115, -0.225, 0.004, 0.004], [0, 0.115, -0.215, 0.05, 0.05], [0, 0.112, -0.17, 0.098, 0.092],
  [0, 0.112, -0.09, 0.112, 0.105], [0, 0.112, 0.0, 0.102, 0.098], [0, 0.118, 0.08, 0.092, 0.096],
  [0, 0.14, 0.135, 0.078, 0.086], [0, 0.185, 0.168, 0.06, 0.064], [0, 0.23, 0.185, 0.048, 0.05], [0, 0.25, 0.19, 0.004, 0.004],
], M.fur);
upright.add(torso);
// Badan saat makan: merunduk, leher menjulur rendah ke piring
const torsoEat = sweep([
  [0, 0.115, -0.225, 0.004, 0.004], [0, 0.115, -0.215, 0.05, 0.05], [0, 0.112, -0.17, 0.098, 0.092],
  [0, 0.112, -0.09, 0.112, 0.105], [0, 0.11, 0.0, 0.102, 0.098], [0, 0.108, 0.08, 0.09, 0.09],
  [0, 0.108, 0.14, 0.074, 0.076], [0, 0.108, 0.19, 0.056, 0.058], [0, 0.108, 0.235, 0.044, 0.046], [0, 0.108, 0.245, 0.004, 0.004],
], M.fur);
upright.add(torsoEat);
// Kaki terlipat (bentuk "roti tawar")
const paws = [];
for (const [x, z] of [[-0.045, 0.165], [0.045, 0.165]]) paws.push(part(sph, M.light, x, 0.022, z, 0.03, 0.022, 0.045));
for (const x of [-0.088, 0.088]) paws.push(part(sph, M.plain, x, 0.055, -0.1, 0.045, 0.055, 0.085)); // paha belakang
upright.add(...paws);
// Kaki berdiri/berjalan (hanya tampil saat makan & mengikuti pemain)
const legs = [];
{
  const legGeo = new THREE.CylinderGeometry(0.026, 0.018, 0.13, 10).translate(0, -0.065, 0);
  for (const [x, z] of [[-0.055, 0.125], [0.055, 0.125], [-0.062, -0.14], [0.062, -0.14]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.09, z);
    pivot.add(part(sph, M.plain, 0, 0.01, z < 0 ? 0.012 : 0, 0.036, 0.05, z < 0 ? 0.055 : 0.038)); // pangkal kaki
    pivot.add(part(legGeo, M.plain, 0, 0, 0));
    pivot.add(part(sph, M.light, 0, -0.13, 0.01, 0.024, 0.014, 0.034)); // telapak
    pivot.visible = false;
    upright.add(pivot); legs.push(pivot);
  }
}

// ── Badan tidur: melingkar, ekor membungkus tubuh, kepala rebah di dekat pangkal ekor ──
const curl = new THREE.Group();
body.add(curl);
const RING = (deg, r, y) => { const a = deg * Math.PI / 180; return [-Math.sin(a) * r, y, Math.cos(a) * r]; };
const curlBody = sweep([
  [...RING(148, 0.1, 0.05), 0.004, 0.004], [...RING(156, 0.104, 0.062), 0.055, 0.055], [...RING(180, 0.108, 0.078), 0.088, 0.084],
  [...RING(215, 0.108, 0.082), 0.094, 0.09], [...RING(255, 0.108, 0.08), 0.09, 0.086], [...RING(295, 0.108, 0.076), 0.084, 0.082],
  [...RING(335, 0.108, 0.074), 0.076, 0.076], [...RING(372, 0.112, 0.076), 0.06, 0.062], [...RING(395, 0.116, 0.082), 0.046, 0.048], [...RING(405, 0.118, 0.084), 0.004, 0.004],
], M.fur, 40);
curl.add(curlBody);
curl.add(sweep([
  [...RING(20, 0.196, 0.02), 0.004, 0.004], [...RING(26, 0.196, 0.021), 0.02, 0.02], [...RING(55, 0.2, 0.024), 0.024, 0.024],
  [...RING(90, 0.198, 0.026), 0.026, 0.026], [...RING(125, 0.186, 0.03), 0.028, 0.028], [...RING(160, 0.165, 0.04), 0.03, 0.03],
], M.tail, 26, 12));
curl.add(part(sph, M.light, ...RING(52, 0.158, 0.02), 0.03, 0.02, 0.04)); // kaki depan di bawah dagu

// ── Kepala ──
const head = new THREE.Group();
body.add(head);
head.name = 'kepala-oyen';
const face = new THREE.Group(); // bagian yang tidak bergerak → digabung per material
head.add(face);
face.add(part(sph, M.head, 0, 0, 0, 0.084, 0.074, 0.076));
for (const s of [-1, 1]) {
  face.add(part(sph, M.plain, s * 0.042, -0.022, 0.03, 0.036, 0.032, 0.036));      // pipi
  face.add(part(sph, M.light, s * 0.017, -0.026, 0.066, 0.023, 0.018, 0.02));      // moncong
  for (const k of [-1, 0, 1]) {                                                    // kumis
    const wk = part(new THREE.CylinderGeometry(0.0007, 0.0004, 0.07, 4).translate(0, 0.035, 0), M.light, s * 0.03, -0.026 + k * 0.006, 0.074);
    wk.rotation.set(0.25, 0, -s * (Math.PI / 2 + k * -0.2)); wk.castShadow = false;
    face.add(wk);
  }
}
face.add(part(sph, M.light, 0, -0.044, 0.052, 0.022, 0.014, 0.02));                // dagu
face.add(part(sph, M.nose, 0, -0.011, 0.083, 0.0095, 0.0068, 0.006));
face.add(part(sph, M.dark, 0, -0.027, 0.0855, 0.0016, 0.007, 0.0016));             // garis mulut
mergeStaticMeshes(face);
const eyes = [], lids = [];
const lidGeo = new THREE.TorusGeometry(0.0135, 0.0021, 5, 12, Math.PI);
for (const x of [-0.032, 0.032]) {
  const e = new THREE.Group();
  e.position.set(x, 0.013, 0.064);
  e.rotation.y = x * 9;
  e.add(part(sph, M.eye, 0, 0, 0, 0.0155, 0.0145, 0.009));
  e.add(part(sph, M.dark, 0, 0, 0.0065, 0.0046, 0.0118, 0.0035));                  // pupil
  head.add(e); eyes.push(e);
  const lid = part(lidGeo, M.dark, x, 0.012, 0.0715);                              // mata terpejam: lengkung ke bawah
  lid.rotation.set(0, x * 9, Math.PI);
  head.add(lid); lids.push(lid);
}
const ears = [];
const earGeo = new THREE.ConeGeometry(0.034, 0.062, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55);
for (const s of [-1, 1]) {
  const ear = new THREE.Group();
  ear.position.set(s * 0.046, 0.062, -0.002);
  ear.rotation.z = -s * 0.3;
  ear.add(part(earGeo, M.plain, 0, 0.012, 0));
  ear.add(part(earGeo, M.nose, 0, 0.007, 0.0062, 0.62, 0.72, 0.62));               // bagian dalam
  head.add(ear); ears.push(ear);
}
/** Mata: 0 = terpejam (lengkung), 1 = terbuka penuh. */
function openEyes(k) {
  for (const e of eyes) { e.visible = k > 0.05; e.scale.y = Math.max(0.1, k); }
  for (const l of lids) l.visible = k <= 0.05;
}
// Ekor: rantai segmen yang digoyang (badan tegak)
const tail = [];
{
  const N = 8, LEN = 0.047;
  let parent = upright;
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group();
    if (i === 0) { g.position.set(0, 0.115, -0.2); g.rotation.x = -1.9; }
    else g.position.set(0, LEN, 0);
    const r0 = 0.024 - i * 0.0011, r1 = 0.024 - (i + 1) * 0.0011;
    const mat = i >= N - 2 ? M.light : i % 2 ? M.band : M.plain;
    g.add(part(new THREE.CylinderGeometry(r1, r0, LEN, 10, 1, true).translate(0, LEN / 2, 0), mat, 0, 0, 0));
    g.add(part(sph, mat, 0, LEN, 0, r1, r1, r1));                                  // sambungan membulat
    parent.add(g);
    tail.push(g);
    parent = g;
  }
}
// Ikan pindang dari kantin (tampil saat Oyen makan)
const fish = new THREE.Group();
fish.name = 'ikan-oyen';
{
  const fm = new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: 0.5, metalness: 0.2 });
  fish.add(part(sph, fm, 0, 0.02, 0, 0.07, 0.022, 0.03));
  const tailFin = part(new THREE.ConeGeometry(0.025, 0.045, 4), fm, -0.085, 0.02, 0);
  tailFin.rotation.z = Math.PI / 2;
  fish.add(tailFin);
  const plate = part(new THREE.CylinderGeometry(0.11, 0.1, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.4 }), 0, 0.006, 0);
  fish.add(plate);
  fish.visible = false;
  scene.add(fish);
}
root.visible = false;
scene.add(root);

// ── Status ─────────────────────────────────────────────────────
let spotId = null, pose = 'loaf', t = 0, earT = 2, purr = 0;
let mode = 'spot';           // 'spot' (di tempatnya) | 'eat' | 'follow' | 'home' (pulang ke tempat tidur)
let modeT = 0, followT = 0, walkPhase = 0, moving = false;
const trail = [];            // jejak pemain yang diikuti Oyen
const homePath = [];         // jejak Oyen sendiri sejak bangun — dilalui mundur saat pulang
const HOME_SPEED = 2.1;
/** Catat langkah Oyen; putaran yang kembali ke titik lama dipotong agar jalan pulang pendek. */
function noteHome(x, z) {
  const last = homePath[homePath.length - 1];
  if (last && Math.hypot(x - last.x, z - last.z) < 0.35) return;
  const i = homePath.findIndex(q => Math.hypot(x - q.x, z - q.z) < 0.35);
  if (i >= 0) homePath.length = i + 1; else homePath.push({ x, z });
}
const _target = new THREE.Vector3();

function spotFor(state) {
  if (state === GAME_STATES.EKSPLORASI_1 || state === GAME_STATES.MINIGAME_2_ENGKLEK || state === GAME_STATES.JALAN_JALAN) return 'teras';
  if (state === GAME_STATES.EKSPLORASI_2 || state === GAME_STATES.MINIGAME_3_SOS || state === GAME_STATES.EKSPLORASI_3) return 'lorong';
  if (state === GAME_STATES.EPILOG_TAMAN && gameState.oyenFollowed) return 'taman';
  if (state.startsWith('ENDING')) return spotId; // ending berlangsung di tempat yang sama — Oyen tidak ikut lenyap
  return null;
}
const EAT_TILT = 0.6;
function setPose(p) {
  pose = p;
  // Tidur: badan melingkar, kepala rebah di kaki depan, mata terpejam
  const sleeping = p === 'sleep', standing = p === 'stand', eating = p === 'eat';
  torso.visible = !eating;
  torsoEat.visible = eating;
  curl.visible = sleeping;
  upright.visible = !sleeping;
  torso.scale.x = standing ? 0.86 : 1;
  body.position.y = standing ? 0.085 : 0;
  if (sleeping) { head.position.set(-0.105, 0.088, 0.045); head.rotation.set(0.12, -2.2, 0.22); }
  else if (eating) { head.position.set(0, 0.112, 0.262); head.rotation.set(EAT_TILT, 0, 0); }
  else { head.position.set(0, 0.275, 0.205); head.rotation.set(0, 0, 0); }
  openEyes(sleeping ? 0 : 1);
  for (const pw of paws) pw.visible = !standing;
  for (const lg of legs) { lg.visible = standing; lg.rotation.x = 0; }
  tail[0].rotation.x = standing ? -1.25 : -1.9; // ekor tegak saat berjalan
}
function place(id) {
  spotId = id;
  root.visible = !!id;
  if (!id) return;
  const s = CAT_SPOTS[id];
  root.position.set(s.x, s.y, s.z);
  root.rotation.y = s.rotY;
  setPose(s.pose);
}

// ── Misi Oyen ───────────────────────────────────────────────────
function missionAllowed() {
  const s = gameState.current;
  return s === GAME_STATES.EKSPLORASI_2 || s === GAME_STATES.EKSPLORASI_3;
}
/** Interaksi misi Oyen di sekitar pemain, atau null. */
export function findOyenInteraction() {
  if (!missionAllowed()) return null;
  if (!gameState.oyenFish && dist2D(FISH_SPOT.x, FISH_SPOT.z) < 1.3) {
    return { id: 'oyen', act: 'fish', label: L('Minta ikan untuk Oyen', 'Ask for a fish for Oyen') };
  }
  if (gameState.oyenFish && !gameState.oyenFed && mode === 'spot' && spotId === 'lorong'
      && dist2D(CAT_SPOTS.lorong.x, CAT_SPOTS.lorong.z) < 1.5) {
    return { id: 'oyen', act: 'give', label: L('Beri ikan ke Oyen', 'Give Oyen the fish') };
  }
  return null;
}
/** Oyen bangun, makan ikan, lalu mengikuti pemain. */
export function giveFish() {
  if (mode !== 'spot' || spotId !== 'lorong') return false;
  gameState.oyenFed = true;
  mode = 'eat'; modeT = 0;
  homePath.length = 0;
  noteHome(root.position.x, root.position.z);
  setPose('eat');
  // Hadapkan Oyen ke pemain, piring ikan di depan moncongnya
  const p = playerGroup.position;
  root.rotation.y = Math.atan2(p.x - root.position.x, p.z - root.position.z);
  fish.position.set(root.position.x + Math.sin(root.rotation.y) * 0.34, 0, root.position.z + Math.cos(root.rotation.y) * 0.34);
  fish.rotation.y = root.rotation.y + Math.PI / 2;
  fish.scale.setScalar(1);
  fish.visible = true;
  purr = 4;
  return true;
}
/** Selesai mengikuti: berjalan pulang lewat jejaknya sendiri (dulu: menghilang di depan pemain). */
function goHome() {
  mode = 'home';
  trail.length = 0;
  showToast(L('🐈 Oyen menguap lebar, lalu kembali tidur di lorong.', '🐈 Oyen gives a big yawn, then wanders back to his nap spot in the hallway.'), 3600);
}
function endFollow() {
  mode = 'spot';
  fish.visible = false;
  trail.length = homePath.length = 0;
  spotId = null; // dipasang ulang ke tempatnya pada frame berikut
}
function animateLegs(dt) {
  legs.forEach((lg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI; // pasangan diagonal bergantian
    lg.rotation.x += ((moving ? Math.sin(walkPhase + ph) * 0.6 : 0) - lg.rotation.x) * Math.min(1, dt * 14);
  });
  body.position.y = 0.085 + (moving ? Math.abs(Math.sin(walkPhase)) * 0.008 : 0);
}
function updateMission(dt) {
  modeT += dt;
  const p = playerGroup.position;
  if (mode === 'eat') {
    head.rotation.x = EAT_TILT + Math.max(0, Math.sin(modeT * 9)) * 0.14; // mengunyah
    fish.scale.setScalar(Math.max(0.25, 1 - modeT / 3.4));
    if (modeT > 3.3) {
      fish.visible = false;
      setPose('stand');
      mode = 'follow'; followT = 0;
      trail.length = 0;
      gameState.oyenFollowed = true;
      showToast(L('🐟 Oyen makan dengan lahap... lalu berjalan mengikutimu!', '🐟 Oyen gobbles it up... then starts trotting after you!'), 3400);
    }
    return;
  }
  if (mode === 'home') { // pulang: titik-titik jejaknya sendiri dari belakang ke depan
    let step = HOME_SPEED * dt;
    walkPhase += step * 13;
    moving = true;
    while (step > 0 && homePath.length) {
      const q = homePath[homePath.length - 1];
      const dx = q.x - root.position.x, dz = q.z - root.position.z, dl = Math.hypot(dx, dz);
      if (dl > 0.02) turnTo(Math.atan2(dx, dz), dt, 8);
      if (dl <= step) { root.position.x = q.x; root.position.z = q.z; step -= dl; homePath.pop(); }
      else { root.position.x += dx / dl * step; root.position.z += dz / dl * step; step = 0; }
    }
    animateLegs(dt);
    if (!homePath.length) endFollow();
    return;
  }
  // mode 'follow' — berjalan di jejak pemain, ±1,3 m di belakang
  followT += dt;
  const last = trail[trail.length - 1];
  if (!isSeated() && (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.3)) trail.push({ x: p.x, z: p.z }); // jejak duduk menembus kursi
  if (trail.length > 400) trail.splice(0, trail.length - 400);
  const d = Math.hypot(p.x - root.position.x, p.z - root.position.z);
  if (d > 12) { // tertinggal jauh (mis. pemain berlari jauh) → "menyusul" dari belakang pemain
    const back = [...trail].reverse().find(q => Math.hypot(q.x - p.x, q.z - p.z) > 1.6) || { x: p.x, z: p.z };
    for (const q of trail) { noteHome(q.x, q.z); if (q === back) break; } // jalan pulang tetap tersambung
    root.position.set(back.x, 0, back.z);
    trail.length = 0;
  }
  while (trail.length && Math.hypot(trail[0].x - root.position.x, trail[0].z - root.position.z) < 0.12) trail.shift();
  moving = false;
  if (d > 1.3 && trail.length) {
    const q = trail[0];
    const dx = q.x - root.position.x, dz = q.z - root.position.z, dl = Math.hypot(dx, dz) || 1;
    const speed = THREE.MathUtils.clamp(1.3 + (d - 1.3) * 1.4, 1.3, 4.2);
    const step = Math.min(dl, speed * dt);
    root.position.x += dx / dl * step;
    root.position.z += dz / dl * step;
    noteHome(root.position.x, root.position.z);
    walkPhase += step * 13;
    moving = true;
    turnTo(Math.atan2(dx, dz), dt, 8);
  } else turnTo(Math.atan2(p.x - root.position.x, p.z - root.position.z), dt, 3);
  animateLegs(dt);
  if (followT > 20) unlock('oyenIkut');
  if (followT > OYEN_FOLLOW_TIME) goHome();
}
function turnTo(yaw, dt, k) {
  let dr = yaw - root.rotation.y;
  dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  root.rotation.y += dr * Math.min(1, dt * k);
}
/** Oyen sedang makan / mengikuti pemain? */
export function isOyenFollowing() { return mode === 'follow'; }

/** Dipanggil tiap frame (main.js). */
export function updateCat(delta) {
  if (mode !== 'spot' && !missionAllowed()) endFollow();
  if (mode === 'spot') {
    const want = spotFor(gameState.current);
    if (want !== spotId) place(want);
  }
  const pp = playerGroup.position;
  setObstacleActive(lorongObstacle, mode === 'eat' || (mode === 'spot' && spotId === 'lorong'), pp.x, pp.z);
  setObstacleActive(tamanObstacle, mode === 'spot' && spotId === 'taman', pp.x, pp.z);
  if (mode === 'spot' && !spotId) return;
  t += delta;
  if (mode !== 'spot') updateMission(delta);
  purr = Math.max(0, purr - delta);
  // Napas
  const br = 1 + Math.sin(t * (purr > 0 ? 5 : 2.2)) * (purr > 0 ? 0.035 : 0.02);
  (pose === 'sleep' ? curlBody : pose === 'eat' ? torsoEat : torso).scale.y = (pose === 'stand' ? 0.94 : 1) * br;
  // Ekor bergoyang pelan (lebih aktif saat dielus)
  const amp = purr > 0 ? 0.45 : pose === 'sleep' ? 0.12 : 0.28;
  tail.forEach((g, i) => { if (i > 0) { g.rotation.z = Math.sin(t * 1.6 - i * 0.55) * amp * (i / 9); g.rotation.x = 0.14; } });
  // Telinga berkedut sesekali
  earT -= delta;
  if (earT < 0) { earT = 2 + Math.random() * 4; ears[Math.random() < 0.5 ? 0 : 1].rotation.x = -0.5; }
  for (const e of ears) e.rotation.x *= Math.exp(-9.75 * delta);
  // Kepala menoleh ke pemain yang mendekat (bila tidak tidur / tidak sedang berjalan)
  if (pose !== 'sleep' && mode === 'spot') {
    const p = playerGroup.position;
    const d = Math.hypot(p.x - root.position.x, p.z - root.position.z);
    let yaw = 0;
    if (d < 6) {
      _target.set(p.x, 0, p.z);
      root.worldToLocal(_target);
      yaw = THREE.MathUtils.clamp(Math.atan2(_target.x, _target.z), -0.9, 0.9);
    }
    head.rotation.y += (yaw - head.rotation.y) * Math.min(1, delta * 3);
  }
}

/** Mengelus: kucing bangun sebentar, mendengkur. */
export function petCat() {
  purr = 6;
  if (pose === 'sleep') openEyes(0.35); // setengah membuka mata
}
/** Titik (dunia) di punggung Oyen yang dielus, dan arah punggungnya → tangan pemain (hands.js). */
export function petSpot() {
  body.updateWorldMatrix(true, false);
  const sleeping = pose === 'sleep';
  const at = body.localToWorld(new THREE.Vector3(...(sleeping ? [0.085, 0.166, -0.03] : [0, 0.212, -0.05])));
  const along = new THREE.Vector3(...(sleeping ? [0.45, 0, 0.9] : [0, 0, 1])).transformDirection(body.matrixWorld);
  return { at, along };
}
export function petDone() { if (pose === 'sleep') openEyes(0); }

export function catState() {
  return {
    spot: mode === 'spot' ? spotId : mode, mode, visible: root.visible, x: +root.position.x.toFixed(2), z: +root.position.z.toFixed(2),
    purring: purr > 0, followT: +followT.toFixed(1), moving,
  };
}
/** Pemulihan checkpoint / permainan baru: Oyen kembali ke tempatnya. */
export function resetCatMission() { if (mode !== 'spot') endFollow(); }
/** Tes: lompati sisa waktu mengikuti. */
export function _skipCatFollow() { if (mode === 'follow') followT = OYEN_FOLLOW_TIME; }
export function catNear(r = 1.4) {
  return mode === 'spot' && spotId === 'lorong' && dist2D(CAT_SPOTS.lorong.x, CAT_SPOTS.lorong.z) < r;
}
