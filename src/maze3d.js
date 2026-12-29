// src/maze3d.js — Labirin pagar tanaman 3D di antara gedung sekolah & gerbang taman
// ─────────────────────────────────────────────────────────────────────────────
// Babak 5: setelah Mika keluar lewat pintu ujung lorong, pemain muncul di
// pintu belakang gedung (z ≈ 58.8) dan harus menembus labirin pagar tanaman
// (9 × 10 sel @ 2,4 m, x ±10,8, z 60–84) menuju gerbang taman (z = 86).
//
//  • Peta dibuat DFS dengan seed (berbeda tiap New Game+), selalu bisa diselesaikan.
//  • Batas waktu per tingkat kesulitan: Cerita 300 dtk · Normal 180 · Tantangan 110.
//  • Bantuan: jejak kelopak merah muda di jalur yang benar (Cerita: sejak awal;
//    Normal/Tantangan: setelah waktu habis → "Minta bantuan Mika").
//  • Suara Mika memanggil dari taman berkala: "ke kanan!", "lurus terus!".
//  • Bonus: setangkai bunga di salah satu jalan buntu terjauh (+3 poin di epilog).
//
// Pagar tanaman adalah rintangan "tinggi" (menahan kamera orang ketiga juga).
import * as THREE from 'three';

import { scene, camera } from './scene.js';
import { FIELD } from './locations.js';
import { addWorldObstacle } from './collision.js';
import { canvasTexture, rng, grassTexture, pavingTexture } from './textures.js';
import { seededRandom } from './minigame-kit.js';
import { gameState } from './state.js';
import { playerGroup } from './player.js';
import { showToast } from './ui.js';
import { sfxCollect, sfxItemNear } from './audio.js';
import { L } from './i18n.js';

export const CELL = 2.4;
export const COLS = 9;
export const ROWS = 10;
export const MAZE_HW = (COLS * CELL) / 2;                 // 10.8
export const MAZE_Z0 = 60;                                // tepi selatan
export const MAZE_Z1 = MAZE_Z0 + ROWS * CELL;             // 84 — tepi utara
const GATE_Z = FIELD.centerZ - FIELD.depth / 2;           // 86
const ENTRY_COL = Math.floor(COLS / 2);                   // 4 → x = 0
const EXIT_COL = ENTRY_COL;
const WALL_T = 0.6;
const WALL_H = 2.2;

export const MAZE_SPAWN = { x: 0, z: MAZE_Z0 - 1.2 };     // di depan pintu belakang gedung
export const MAZE_BOUNDS = { xMin: -MAZE_HW + 0.3, xMax: MAZE_HW - 0.3, zMin: MAZE_Z0 - 1.7, zMax: FIELD.centerZ + FIELD.depth / 2 - 0.45 };
export const MAZE_EXIT_POS = { x: 0, z: GATE_Z - 0.6 };
export const MAZE_TIME = { cerita: 300, normal: 180, tantangan: 110 };

const cellX = c => -MAZE_HW + (c + 0.5) * CELL;
const cellZ = r => MAZE_Z0 + (r + 0.5) * CELL;
export function cellAt(x, z) {
  const c = Math.floor((x + MAZE_HW) / CELL), r = Math.floor((z - MAZE_Z0) / CELL);
  return c >= 0 && c < COLS && r >= 0 && r < ROWS ? { c, r } : null;
}

// ═══════════════════════════════════════════════════════════════
// PEMBUATAN PETA (DFS)
// ═══════════════════════════════════════════════════════════════
// walls[r][c] = { n, s, e, w } (true = ada dinding)
export function generateMaze(seed) {
  const rnd = seededRandom(seed);
  const walls = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ n: true, s: true, e: true, w: true })));
  const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const DIRS = [['n', 0, 1, 's'], ['s', 0, -1, 'n'], ['e', 1, 0, 'w'], ['w', -1, 0, 'e']];
  const stack = [[ENTRY_COL, 0]];
  seen[0][ENTRY_COL] = true;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const opts = DIRS.filter(([, dc, dr]) => {
      const nc = c + dc, nr = r + dr;
      return nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && !seen[nr][nc];
    });
    if (!opts.length) { stack.pop(); continue; }
    const [d, dc, dr, back] = opts[Math.floor(rnd() * opts.length)];
    walls[r][c][d] = false;
    walls[r + dr][c + dc][back] = false;
    seen[r + dr][c + dc] = true;
    stack.push([c + dc, r + dr]);
  }
  // Beberapa jalan pintas (loop) — labirin sempurna terasa terlalu berliku
  let loops = 0;
  for (let tries = 0; tries < 200 && loops < 9; tries++) {
    const c = Math.floor(rnd() * (COLS - 1)), r = Math.floor(rnd() * (ROWS - 1));
    if (rnd() < 0.5) { if (walls[r][c].e) { walls[r][c].e = false; walls[r][c + 1].w = false; loops++; } }
    else if (walls[r][c].n) { walls[r][c].n = false; walls[r + 1][c].s = false; loops++; }
  }
  // Pintu masuk (selatan) & keluar (utara)
  walls[0][ENTRY_COL].s = false;
  walls[ROWS - 1][EXIT_COL].n = false;
  return walls;
}

/** Jalur terpendek antar sel (BFS) — daftar {c, r}. */
export function solvePath(walls, from, to = { c: EXIT_COL, r: ROWS - 1 }) {
  const key = (c, r) => r * COLS + c;
  const prev = new Map([[key(from.c, from.r), null]]);
  const q = [from];
  const STEP = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
  while (q.length) {
    const cur = q.shift();
    if (cur.c === to.c && cur.r === to.r) break;
    for (const d of ['n', 's', 'e', 'w']) {
      if (walls[cur.r][cur.c][d]) continue;
      const nc = cur.c + STEP[d][0], nr = cur.r + STEP[d][1];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const k = key(nc, nr);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      q.push({ c: nc, r: nr });
    }
  }
  const path = [];
  let cur = to;
  if (!prev.has(key(to.c, to.r))) return path;
  while (cur) { path.unshift(cur); cur = prev.get(key(cur.c, cur.r)); }
  return path;
}

// ═══════════════════════════════════════════════════════════════
// MESH (dibuat sekali, tersembunyi sampai dipakai — ikut precompile)
// ═══════════════════════════════════════════════════════════════
export const mazeGroup = new THREE.Group();
mazeGroup.visible = false;
scene.add(mazeGroup);

const hedgeTex = canvasTexture('hedge', 256, 256, (c, w, h) => {
  const r = rng(77);
  c.fillStyle = '#4c8a3c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    const v = r();
    c.fillStyle = v < 0.3 ? 'rgba(30,72,28,.45)' : v < 0.7 ? 'rgba(96,156,70,.4)' : 'rgba(150,196,100,.32)';
    const s = 2 + r() * 4;
    const x = r() * w, y = r() * h, a = r() * Math.PI;
    // gambar 3× agar tekstur menyambung (tileable) di tepi
    for (const [ox, oy] of [[0, 0], [x < 8 ? w : x > w - 8 ? -w : 0, 0], [0, y < 8 ? h : y > h - 8 ? -h : 0]]) {
      c.beginPath(); c.ellipse(x + ox, y + oy, s, s * 0.55, a, 0, Math.PI * 2); c.fill();
    }
  }
}, { repeat: [1, 1] });
const hedgeMat = new THREE.MeshStandardMaterial({ map: hedgeTex, color: 0xe6f2da, roughness: 0.95 });
// UV dari posisi dunia (kotak instanced diregangkan → UV bawaan ikut melar)
hedgeMat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vHedgeW;\nvarying vec3 vHedgeN;')
    .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      mat4 hedgeM = modelMatrix;
      #ifdef USE_INSTANCING
        hedgeM = modelMatrix * instanceMatrix;
      #endif
      vHedgeW = (hedgeM * vec4(transformed, 1.0)).xyz;
      vHedgeN = normalize(mat3(hedgeM) * objectNormal);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vHedgeW;\nvarying vec3 vHedgeN;')
    .replace('#include <map_fragment>', `
      vec3 hn = abs(vHedgeN);
      vec2 huv = (hn.x > hn.y && hn.x > hn.z) ? vHedgeW.zy : ((hn.z > hn.y) ? vHedgeW.xy : vHedgeW.xz);
      vec4 sampledDiffuseColor = texture2D(map, huv * 0.62);
      diffuseColor *= sampledDiffuseColor;
      diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 0.7, vHedgeW.y)); // teduh di kaki pagar`);
};
hedgeMat.customProgramCacheKey = () => 'hedge-worlduv-v2';
const MAX_WALLS = 2 * COLS * ROWS + COLS + ROWS + 8;
const hedges = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hedgeMat, MAX_WALLS);
hedges.castShadow = true;
hedges.receiveShadow = true;
hedges.count = 0;
mazeGroup.add(hedges);

// Alas rumput labirin (sedikit lebih terang dari tanah di luar)
{
  const lawnW = MAZE_HW * 2 + 1, lawnD = MAZE_Z1 - MAZE_Z0 + 5.2;
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(lawnW, lawnD),
    new THREE.MeshStandardMaterial({ map: grassTexture([lawnW / 1.4, lawnD / 1.4]), color: 0xdce8cc, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, 0.004, (MAZE_Z0 + MAZE_Z1) / 2 + 0.6);
  lawn.receiveShadow = true;
  mazeGroup.add(lawn);
  // Jalan setapak dari pintu gedung ke pintu masuk labirin
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), new THREE.MeshStandardMaterial({ map: pavingTexture([1.6 / 1.2, 3.2 / 1.2]), color: 0xe6cda6, roughness: 0.9 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.006, MAZE_Z0 - 1.6);
  mazeGroup.add(path);
  // Pintu belakang gedung (gedung latar di atmosphere.js berakhir di z = 57)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 }));
  frame.position.set(0, 1.2, 57.06);
  mazeGroup.add(frame);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xffe2b8 }));
  glow.position.set(0, 1.1, 57.13);
  mazeGroup.add(glow);
}

// Jejak kelopak (instanced, maks 900)
const PETAL_MAX = 900;
const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 6),
  new THREE.MeshStandardMaterial({ color: 0xff8fcf, emissive: 0xff5fb0, emissiveIntensity: 0.35, roughness: 0.7, side: THREE.DoubleSide }), PETAL_MAX);
petals.count = 0;
petals.frustumCulled = false;
mazeGroup.add(petals);

// Bunga bonus di jalan buntu
const bonusFlower = new THREE.Group();
{
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 5), new THREE.MeshStandardMaterial({ color: 0x3e7d2f }));
  stem.position.y = 0.21;
  bonusFlower.add(stem);
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xff7ac0, emissive: 0xff5fb0, emissiveIntensity: 0.55, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), petalMat);
    const a = i / 6 * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.065, 0.45, Math.sin(a) * 0.065);
    p.scale.set(1, 0.5, 1);
    bonusFlower.add(p);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffc04a, emissiveIntensity: 0.6 }));
  core.position.y = 0.46;
  bonusFlower.add(core);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0xff9ad5, transparent: true, opacity: 0.18, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.01;
  bonusFlower.add(halo);
  bonusFlower.visible = false;
  mazeGroup.add(bonusFlower);
}

// ═══════════════════════════════════════════════════════════════
// MEMBANGUN
// ═══════════════════════════════════════════════════════════════
let walls = null;
let built = false;
let bonusCell = null;
let solution = [];

function addWall(m4, i, x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0;
  m4.compose(new THREE.Vector3((x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2), new THREE.Quaternion(), new THREE.Vector3(w, WALL_H, d));
  hedges.setMatrixAt(i, m4);
  addWorldObstacle(x0, x1, z0, z1, true);
}

/** Bangun labirin (sekali per halaman). Mengembalikan peta dinding. */
export function buildMaze(seed = 4182) {
  if (built) return walls;
  built = true;
  walls = generateMaze(seed);
  const m4 = new THREE.Matrix4();
  const h = WALL_T / 2;
  let i = 0;
  // Dinding utara & timur tiap sel + dinding selatan baris 0 + dinding barat kolom 0
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x0 = -MAZE_HW + c * CELL, z0 = MAZE_Z0 + r * CELL;
      const w = walls[r][c];
      if (w.n) addWall(m4, i++, x0 - h, x0 + CELL + h, z0 + CELL - h, z0 + CELL + h);
      if (w.e) addWall(m4, i++, x0 + CELL - h, x0 + CELL + h, z0 - h, z0 + CELL + h);
      if (r === 0 && w.s) addWall(m4, i++, x0 - h, x0 + CELL + h, z0 - h, z0 + h);
      if (c === 0 && w.w) addWall(m4, i++, x0 - h, x0 + h, z0 - h, z0 + CELL + h);
    }
  }
  hedges.count = i;
  hedges.instanceMatrix.needsUpdate = true;
  hedges.computeBoundingSphere();

  // Pagar depan taman (tidak punya collision sebelumnya) — sisakan celah gerbang
  const hw = FIELD.width / 2, gw = FIELD.gateWidth / 2;
  addWorldObstacle(-hw, -gw, GATE_Z - 0.12, GATE_Z + 0.12, false);
  addWorldObstacle(gw, hw, GATE_Z - 0.12, GATE_Z + 0.12, false);

  solution = solvePath(walls, { c: ENTRY_COL, r: 0 });
  placeBonus();
  return walls;
}

/** Bunga bonus: jalan buntu (3 dinding) terjauh dari jalur yang benar. */
function placeBonus() {
  const onPath = new Set(solution.map(p => p.r * COLS + p.c));
  let best = null, bestD = -1;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const w = walls[r][c];
    if (onPath.has(r * COLS + c)) continue;
    if ([w.n, w.s, w.e, w.w].filter(Boolean).length !== 3) continue;
    const d = Math.min(...solution.map(p => Math.abs(p.c - c) + Math.abs(p.r - r)));
    if (d > bestD) { bestD = d; best = { c, r }; }
  }
  bonusCell = best;
  if (best) bonusFlower.position.set(cellX(best.c), 0, cellZ(best.r));
}

// ═══════════════════════════════════════════════════════════════
// JEJAK KELOPAK
// ═══════════════════════════════════════════════════════════════
function showPetals(path) {
  const r = rng(99);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  let n = 0;
  const pts = [...path.map(pc => ({ x: cellX(pc.c), z: cellZ(pc.r) })), { x: cellX(EXIT_COL), z: GATE_Z - 0.3 }];
  for (let k = 0; k < pts.length - 1 && n < PETAL_MAX; k++) {
    const a = pts[k], b = pts[k + 1];
    for (let t = 0; t < 1 && n < PETAL_MAX; t += 0.11) {
      p.set(a.x + (b.x - a.x) * t + (r() - 0.5) * 0.5, 0.012 + r() * 0.004, a.z + (b.z - a.z) * t + (r() - 0.5) * 0.5);
      e.set(-Math.PI / 2 + (r() - 0.5) * 0.3, 0, r() * Math.PI * 2);
      q.setFromEuler(e);
      s.setScalar(0.8 + r() * 0.6);
      m4.compose(p, q, s);
      petals.setMatrixAt(n++, m4);
    }
  }
  petals.count = n;
  petals.instanceMatrix.needsUpdate = true;
}

// ═══════════════════════════════════════════════════════════════
// SESI LABIRIN
// ═══════════════════════════════════════════════════════════════
const hud = document.createElement('div');
hud.id = 'maze-hud';
hud.className = 'hidden';
document.body.appendChild(hud);
const hudCss = document.createElement('style');
hudCss.textContent = `
  #maze-hud { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 60; pointer-events: none;
    padding: 7px 16px; border-radius: 99px; background: rgba(12,14,22,.6); border: 1px solid rgba(255,255,255,.14);
    color: #f1eef8; font: 600 .95rem 'Segoe UI', sans-serif; letter-spacing: .4px; display: flex; gap: 12px; align-items: center; }
  html.touch #maze-hud { top: 64px; } /* di bawah tombol ⏸ */
  @media (orientation: landscape) { html.touch:has(#maze-hud:not(.hidden)) #hud-hint { max-width: min(280px, calc(50vw - 192px)); } } /* tidak sampai ke penghitung waktu */
  #maze-hud.hidden { display: none; }
  #maze-hud .t.low { color: #ff6e6e; }
  #maze-hud .pt { color: #ff9ad5; font-size: .8rem; }
  body.hi-contrast #maze-hud { background: #000; border: 2px solid #fff; }
`;
document.head.appendChild(hudCss);

let sess = null; // { timeLeft, limit, petals, onTimeout, onExit, nextCall, calls, done, started }

/**
 * Mulai sesi labirin (timer, panggilan Mika, deteksi keluar).
 * @param {{difficulty:string, onTimeout:Function, onExit:Function}} o
 */
export function startMaze(o) {
  mazeGroup.visible = true;
  const limit = MAZE_TIME[o.difficulty] || MAZE_TIME.normal;
  sess = {
    limit, timeLeft: limit, petals: false, onTimeout: o.onTimeout, onExit: o.onExit,
    nextCall: 10, calls: 0, done: false, running: false, callEvery: o.difficulty === 'cerita' ? 16 : 26,
  };
  bonusFlower.visible = !gameState.mazeBonus && !!bonusCell;
  if (o.difficulty === 'cerita') enablePetals();
  renderHud();
  hud.classList.remove('hidden');
}

/** Timer mulai berjalan (setelah kartu babak ditutup). */
export function runMaze() { if (sess) sess.running = true; }
/** Ulangi dari awal dengan waktu penuh. */
export function resetMazeTimer(extra = 0) {
  if (!sess) return;
  sess.timeLeft = sess.limit + extra;
  sess.done = false;
  sess.running = true;
  renderHud();
}
export function enablePetals() {
  if (!sess || !walls) return;
  sess.petals = true;
  gameState.mazeHelped = true;
  const here = cellAt(playerGroup.position.x, playerGroup.position.z) || { c: ENTRY_COL, r: 0 };
  showPetals(solvePath(walls, here));
  renderHud();
}
export function stopMaze() {
  sess = null;
  hud.classList.add('hidden');
  petals.count = 0;
  bonusFlower.visible = false;
}
/** Sembunyikan labirin (mis. saat kembali ke dalam gedung). */
export function hideMaze() { stopMaze(); mazeGroup.visible = false; }
export function isMazeActive() { return !!sess; }

function fmt(s) {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
}
function renderHud() {
  if (!sess) return;
  hud.innerHTML = `<span>🌿 ${L('Labirin', 'Maze')}</span><span class="t ${sess.timeLeft < 20 ? 'low' : ''}">⏱ ${fmt(sess.timeLeft)}</span>`
    + (sess.petals ? `<span class="pt">🌸 ${L('ikuti kelopak', 'follow the petals')}</span>` : '');
}

// Arah relatif dari pandangan pemain ke sel jalur beberapa langkah di depan
const _fwd = new THREE.Vector3();
function directionHint() {
  const here = cellAt(playerGroup.position.x, playerGroup.position.z);
  if (!here) return null;
  const path = solvePath(walls, here);
  const target = path[Math.min(3, path.length - 1)] || { c: EXIT_COL, r: ROWS - 1 };
  const tx = path.length <= 1 ? 0 : cellX(target.c), tz = path.length <= 1 ? GATE_Z : cellZ(target.r);
  camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize();
  const dx = tx - playerGroup.position.x, dz = tz - playerGroup.position.z;
  const len = Math.hypot(dx, dz) || 1;
  const fx = (dx * _fwd.x + dz * _fwd.z) / len;
  const sx = (dx * -_fwd.z + dz * _fwd.x) / len; // + = kanan
  if (fx > 0.7) return 'depan';
  if (fx < -0.7) return 'belakang';
  return sx > 0 ? 'kanan' : 'kiri';
}
const CALLS = {
  depan:    [L('"Lurus terus, Cuking! Aku dengar langkahmu~"', '"Keep going straight, Cuking! I can hear your footsteps~"'), L('"Terus ke depan! Sedikit lagi!"', '"Straight ahead! Almost there!"')],
  kanan:    [L('"Cuking~! Suaraku dari sebelah kanan!"', '"Cuking~! My voice is coming from your right!"'), L('"Coba belok kanan!"', '"Try turning right!"')],
  kiri:     [L('"Aku di sini~ coba ke kiri!"', '"Over here~ try going left!"'), L('"Ke kiri, Cuking! Kiri!"', '"Left, Cuking! Left!"')],
  belakang: [L('"Eh, kayaknya kamu kelewatan... balik sedikit!"', '"Hmm, I think you went past it... turn back a little!"'), L('"Putar balik! Jalannya di belakangmu!"', '"Turn around! The way is behind you!"')],
};

/** Per frame (hanya saat pemain bisa bergerak). */
export function updateMaze(delta, acting) {
  if (!sess || sess.done) return;
  const p = playerGroup.position;

  // Keluar labirin → melewati gerbang taman
  if (p.z > GATE_Z + 0.2) {
    sess.done = true;
    hud.classList.add('hidden');
    const fn = sess.onExit;
    fn && fn();
    return;
  }
  if (!acting || !sess.running) return;

  sess.timeLeft -= delta;
  if (Math.floor(sess.timeLeft + delta) !== Math.floor(sess.timeLeft)) renderHud();

  // Bunga bonus
  if (bonusFlower.visible) {
    bonusFlower.rotation.y += delta * 0.8;
    if (Math.hypot(p.x - bonusFlower.position.x, p.z - bonusFlower.position.z) < 0.9) {
      bonusFlower.visible = false;
      gameState.mazeBonus = true;
      sfxCollect();
      showToast(L('🌸 Setangkai bunga di jalan buntu... Kusimpan untuk Mika.', '🌸 A flower at a dead end... I\'ll keep it for Mika.'), 4200);
    }
  }

  // Panggilan Mika dari taman
  sess.nextCall -= delta;
  if (sess.nextCall <= 0) {
    sess.nextCall = sess.callEvery;
    const dir = sess.calls === 0 ? null : directionHint();
    const line = dir ? CALLS[dir][sess.calls % 2]
      : L('"Cuking~! Aku di taman! Ikuti suaraku, ya!"', '"Cuking~! I\'m in the garden! Follow my voice!"');
    sess.calls++;
    sfxItemNear();
    showToast(`💬 ${line} — Mika`, 3800);
  }

  if (sess.timeLeft <= 0) {
    sess.timeLeft = 0;
    sess.running = false;
    renderHud();
    const fn = sess.onTimeout;
    fn && fn();
  }
}

/** Untuk hook debug/tes (dev). */
export const _mazeDebug = {
  get active() { return !!sess; },
  get built() { return built; },
  get timeLeft() { return sess ? +sess.timeLeft.toFixed(1) : null; },
  get petals() { return petals.count; },
  get walls() { return hedges.count; },
  get cell() { return cellAt(playerGroup.position.x, playerGroup.position.z); },
  get bonus() { return bonusCell; },
  get solution() { return solution.length; },
  /** Titik-titik (x, z) jalur dari posisi sekarang sampai gerbang. */
  route() {
    const here = cellAt(playerGroup.position.x, playerGroup.position.z) || { c: ENTRY_COL, r: 0 };
    return [...solvePath(walls, here).map(pc => ({ x: cellX(pc.c), z: cellZ(pc.r) })), { x: 0, z: MAZE_Z1 + 1 }, { x: 0, z: GATE_Z + 0.8 }];
  },
  bonusPos() { return bonusCell && { x: cellX(bonusCell.c), z: cellZ(bonusCell.r) }; },
  expire() { if (sess) sess.timeLeft = 0.01; },
};
