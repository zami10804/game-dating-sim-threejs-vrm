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
import { CORRIDOR, WALL_THICKNESS } from './environment.js';
/** Titik berdiri untuk mengelus: dari arah tengah lorong. */
export const catPetSpot = () => ({ x: CAT_SPOTS.lorong.x + Math.sign(CORRIDOR.centerX - CAT_SPOTS.lorong.x) * 0.75, z: CAT_SPOTS.lorong.z });
/** Tempat berdiri untuk mengelus Oyen di bangku teras (Jalan-jalan Sore) — di sisi luar bangku, antara tiang. */
export const catTerasPetSpot = () => ({ x: CAT_SPOTS.teras.x + 0.75, z: CAT_SPOTS.teras.z - 0.25 });
import { TERAS } from './floorplan.js';
import { addWorldObstacle } from './collision.js';
import { playerGroup, dist2D } from './player.js';
import { MIKA_BENCH } from './locations.js';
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
  // Epilog: meringkuk di rumput, di ujung kiri bangku Mika (terlihat dari tempat duduk)
  taman:  { x: MIKA_BENCH.x - 1.05, y: 0, z: MIKA_BENCH.z - 0.55, rotY: Math.PI * 0.62, pose: 'sleep' },
};
/** Tempat meminta ikan: depan etalase konter kantin Bu Sri. */
export const FISH_SPOT = { x: 2.6, z: 44.2 };
export const OYEN_FOLLOW_TIME = 75;
addWorldObstacle(CAT_SPOTS.lorong.x - 0.32, CAT_SPOTS.lorong.x + 0.3, CAT_SPOTS.lorong.z - 0.3, CAT_SPOTS.lorong.z + 0.3);

// ── Model ──────────────────────────────────────────────────────
const furTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e0913f'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#b8662a';
  for (let i = 0; i < 9; i++) { g.save(); g.translate(8 + i * 14, 0); g.rotate(0.12); g.fillRect(0, 0, 6, 40); g.restore(); }
  g.fillStyle = '#f6dcb8'; g.fillRect(0, 46, 128, 18); // perut terang
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const M = {
  fur:   new THREE.MeshStandardMaterial({ map: furTex, roughness: 0.95 }),
  plain: new THREE.MeshStandardMaterial({ color: 0xe0913f, roughness: 0.95 }),
  light: new THREE.MeshStandardMaterial({ color: 0xf6dcb8, roughness: 0.95 }),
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
const sph = new THREE.SphereGeometry(1, 16, 12);

const root = new THREE.Group();
root.name = 'kucing-oyen';
const body = new THREE.Group();
root.add(body);
const torso = part(sph, M.fur, 0, 0.13, 0, 0.13, 0.11, 0.22);
body.add(torso);
const chest = part(sph, M.light, 0, 0.12, 0.15, 0.09, 0.08, 0.07);
body.add(chest);
// Kaki terlipat (bentuk "roti tawar")
const paws = [];
for (const [x, z] of [[-0.07, 0.15], [0.07, 0.15], [-0.08, -0.12], [0.08, -0.12]]) {
  const pw = part(sph, M.plain, x, 0.035, z, 0.045, 0.035, 0.06);
  body.add(pw); paws.push(pw);
}
// Kaki berdiri/berjalan (hanya tampil saat makan & mengikuti pemain)
const legs = [];
{
  const legGeo = new THREE.CylinderGeometry(0.024, 0.019, 0.13, 6).translate(0, -0.065, 0);
  for (const [x, z] of [[-0.065, 0.14], [0.065, 0.14], [-0.07, -0.13], [0.07, -0.13]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.09, z);
    pivot.add(part(legGeo, M.plain, 0, 0, 0));
    pivot.add(part(sph, M.light, 0, -0.13, 0.01, 0.026, 0.014, 0.034)); // telapak
    pivot.visible = false;
    body.add(pivot); legs.push(pivot);
  }
}
const head = new THREE.Group();
head.position.set(0, 0.25, 0.2);
body.add(head);
head.add(part(sph, M.plain, 0, 0, 0, 0.085, 0.075, 0.08));
head.add(part(sph, M.light, 0, -0.025, 0.055, 0.05, 0.035, 0.035));        // moncong
head.add(part(sph, M.nose, 0, -0.008, 0.088, 0.012, 0.009, 0.008));
const eyes = [];
for (const x of [-0.033, 0.033]) {
  const e = part(sph, M.eye, x, 0.018, 0.068, 0.016, 0.014, 0.008);
  head.add(e); eyes.push(e);
  head.add(part(sph, M.dark, x, 0.018, 0.075, 0.005, 0.012, 0.004));        // pupil
}
const ears = [];
const coneGeo = new THREE.ConeGeometry(0.03, 0.06, 4);
for (const s of [-1, 1]) {
  const ear = part(coneGeo, M.plain, s * 0.048, 0.068, -0.005);
  ear.rotation.z = -s * 0.25;
  head.add(ear); ears.push(ear);
}
// Ekor: rantai segmen yang digoyang
const tail = [];
{
  let parent = body;
  const segGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.07, 8).translate(0, 0.035, 0);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    if (i === 0) { g.position.set(0, 0.1, -0.2); g.rotation.x = -1.9; }
    else g.position.set(0, 0.068, 0);
    const seg = part(segGeo, i >= 4 ? M.light : M.plain, 0, 0, 0);
    g.add(seg);
    parent.add(g);
    tail.push(g);
    parent = g;
  }
}
// Ikan pindang dari kantin (tampil saat Oyen makan)
const fish = new THREE.Group();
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
let mode = 'spot';           // 'spot' (di tempatnya) | 'eat' | 'follow'
let modeT = 0, followT = 0, walkPhase = 0, moving = false;
const trail = [];            // jejak pemain yang diikuti Oyen
const _target = new THREE.Vector3();

function spotFor(state) {
  if (state === GAME_STATES.EKSPLORASI_1 || state === GAME_STATES.MINIGAME_2_ENGKLEK || state === GAME_STATES.JALAN_JALAN) return 'teras';
  if (state === GAME_STATES.EKSPLORASI_2 || state === GAME_STATES.MINIGAME_3_SOS || state === GAME_STATES.EKSPLORASI_3) return 'lorong';
  if (state === GAME_STATES.EPILOG_TAMAN && gameState.oyenFollowed) return 'taman';
  return null;
}
function setPose(p) {
  pose = p;
  // Tidur: tubuh lebih rata, kepala rebah di kaki depan, mata terpejam
  const sleeping = p === 'sleep', standing = p === 'stand';
  torso.scale.set(0.14, sleeping ? 0.085 : standing ? 0.1 : 0.11, 0.22);
  body.position.y = standing ? 0.085 : 0;
  head.position.set(sleeping ? 0.05 : 0, sleeping ? 0.11 : 0.25, sleeping ? 0.2 : 0.2);
  head.rotation.set(sleeping ? 0.35 : 0, 0, sleeping ? 0.5 : 0);
  for (const e of eyes) e.scale.y = sleeping ? 0.002 : 0.014;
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
  setPose('stand');
  // Hadapkan Oyen ke pemain, piring ikan di depan moncongnya
  const p = playerGroup.position;
  root.rotation.y = Math.atan2(p.x - root.position.x, p.z - root.position.z);
  fish.position.set(root.position.x + Math.sin(root.rotation.y) * 0.36, 0, root.position.z + Math.cos(root.rotation.y) * 0.36);
  fish.rotation.y = root.rotation.y + Math.PI / 2;
  fish.scale.setScalar(1);
  fish.visible = true;
  purr = 4;
  return true;
}
function endFollow(natural) {
  mode = 'spot';
  fish.visible = false;
  trail.length = 0;
  spotId = null; // dipasang ulang ke tempatnya pada frame berikut
  if (natural) showToast(L('🐈 Oyen menguap lebar, lalu kembali tidur di lorong.', '🐈 Oyen gives a big yawn, then wanders back to his nap spot in the hallway.'), 3600);
}
function updateMission(dt) {
  modeT += dt;
  const p = playerGroup.position;
  if (mode === 'eat') {
    head.rotation.x = 0.55 + Math.max(0, Math.sin(modeT * 9)) * 0.12; // mengunyah
    fish.scale.setScalar(Math.max(0.25, 1 - modeT / 3.4));
    if (modeT > 3.3) {
      fish.visible = false;
      head.rotation.x = 0;
      mode = 'follow'; followT = 0;
      trail.length = 0;
      gameState.oyenFollowed = true;
      showToast(L('🐟 Oyen makan dengan lahap... lalu berjalan mengikutimu!', '🐟 Oyen gobbles it up... then starts trotting after you!'), 3400);
    }
    return;
  }
  // mode 'follow' — berjalan di jejak pemain, ±1,3 m di belakang
  followT += dt;
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.3) trail.push({ x: p.x, z: p.z });
  if (trail.length > 400) trail.splice(0, trail.length - 400);
  const d = Math.hypot(p.x - root.position.x, p.z - root.position.z);
  if (d > 12) { // tertinggal jauh (mis. pemain berlari jauh) → "menyusul" dari belakang pemain
    const back = [...trail].reverse().find(q => Math.hypot(q.x - p.x, q.z - p.z) > 1.6) || { x: p.x, z: p.z };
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
    walkPhase += step * 13;
    moving = true;
    turnTo(Math.atan2(dx, dz), dt, 8);
  } else turnTo(Math.atan2(p.x - root.position.x, p.z - root.position.z), dt, 3);
  legs.forEach((lg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI; // pasangan diagonal bergantian
    lg.rotation.x += ((moving ? Math.sin(walkPhase + ph) * 0.6 : 0) - lg.rotation.x) * Math.min(1, dt * 14);
  });
  body.position.y = 0.085 + (moving ? Math.abs(Math.sin(walkPhase)) * 0.008 : 0);
  if (followT > 20) unlock('oyenIkut');
  if (followT > OYEN_FOLLOW_TIME) endFollow(true);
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
  if (mode !== 'spot' && !missionAllowed()) endFollow(false);
  if (mode === 'spot') {
    const want = spotFor(gameState.current);
    if (want !== spotId) place(want);
    if (!spotId) return;
  }
  t += delta;
  if (mode !== 'spot') updateMission(delta);
  purr = Math.max(0, purr - delta);
  // Napas
  const br = 1 + Math.sin(t * (purr > 0 ? 5 : 2.2)) * (purr > 0 ? 0.035 : 0.02);
  torso.scale.y = (pose === 'sleep' ? 0.085 : pose === 'stand' ? 0.1 : 0.11) * br;
  // Ekor bergoyang pelan (lebih aktif saat dielus)
  const amp = purr > 0 ? 0.45 : pose === 'sleep' ? 0.12 : 0.28;
  tail.forEach((g, i) => { if (i > 0) { g.rotation.z = Math.sin(t * 1.6 - i * 0.7) * amp * (i / 5); g.rotation.x = 0.18; } });
  // Telinga berkedut sesekali
  earT -= delta;
  if (earT < 0) { earT = 2 + Math.random() * 4; ears[Math.random() < 0.5 ? 0 : 1].rotation.x = -0.5; }
  for (const e of ears) e.rotation.x *= 0.85;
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
  if (pose === 'sleep') for (const e of eyes) e.scale.y = 0.006; // setengah membuka mata
}

export function catState() {
  return {
    spot: mode === 'spot' ? spotId : mode, mode, visible: root.visible, x: +root.position.x.toFixed(2), z: +root.position.z.toFixed(2),
    purring: purr > 0, followT: +followT.toFixed(1), moving,
  };
}
/** Pemulihan checkpoint / permainan baru: Oyen kembali ke tempatnya. */
export function resetCatMission() { if (mode !== 'spot') endFollow(false); }
export function catNear(r = 1.4) {
  return spotId === 'lorong' && dist2D(CAT_SPOTS.lorong.x, CAT_SPOTS.lorong.z) < r;
}
