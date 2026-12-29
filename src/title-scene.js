// src/title-scene.js — Adegan 3D di balik layar judul, cutscene & layar intro
// ─────────────────────────────────────────────────────────────────────────────
// Ruang kelas XI-B sudah digambar tiap frame sejak halaman dibuka, jadi layar
// pembuka memakainya sebagai latar hidup (tanpa gambar tambahan).
//
// Kamera game TIDAK dipindahkan: posisi, arah & FOV-nya ditukar tepat sebelum
// frame digambar lalu dikembalikan, sehingga gerak pemain, kompas, dan tubuh
// Cuking tidak tahu-menahu. Satu-satunya yang benar-benar dipindahkan adalah
// Mika (berdiri di jendela pada layar judul) — dikembalikan ke bangkunya begitu
// layar judul ditinggalkan, kecuali cerita sudah menempatkannya di tempat lain.
import * as THREE from 'three';
import { camera } from './scene.js';
import { gameState, GAME_STATES } from './state.js';
import { session } from './session.js';
import { getSettings, getTrueEnd } from './save.js';
import { NOTE_POS, noteGroup } from './world.js';
import { mikaVrm, mikaPose, placeMikaStanding, placeMikaSitting, faceRotation } from './npc.js';
import { getCukingScene } from './cuking.js';

/** Jam cerita di layar judul: menjelang bel terakhir, cahaya keemasan. */
const TITLE_MIN = 886;
const MIKA_SPOT = { x: 4.0, z: 0.2 };

// Subjek selalu di sepertiga kanan karena kolom teks ada di kiri. `tall` = arah pandang
// untuk jendela tegak: subjek di tengah atas, menu di bawahnya.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOTS = {
  // Surat di meja Cuking, Mika memandang ke luar jendela
  judul: { pos: V(-2.6, 1.2, 0.5), look: V(1.4, 1.02, -0.55), tall: V(1.4, 0.62, 0.16), fov: 32, sway: 0.07 },
  // Kelas dari bangku belakang: "Kamu terbangun…"
  kelas: { pos: V(-0.6, 1.22, 4.6), look: V(0.2, 1.12, -4), fov: 46, sway: 0.05 },
  // Surat bertanda M dari dekat
  surat: { pos: V(-1.42, 1.12, 1.08), look: V(-1.12, 0.8, 0.4), tall: V(-0.9, 0.52, 0.46), fov: 34, sway: 0.018 },
};

const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
/** Gerak kamera dimatikan di sistem operasi atau di Pengaturan → Efek gerak kamera. */
const still = () => calm.matches || !getSettings().headBob;

let shot = SHOTS.judul;
let shotName = 'judul';
let on = false;            // latar pembuka sedang dipakai
let mikaAtWindow = false;
let cast = 'jendela';      // Mika: 'jendela' (berdiri) · 'bangku' (tempat duduknya) · 'tidak' (tak terlihat)
let hold = 0;              // detik sudut lama dipertahankan setelah cerita mulai (tertutup layar intro)
let waiting = 0;           // detik menunggu model Mika sebelum latar tetap dibuka
let settled = 0;           // frame yang sudah digambar setelah aset siap (kompilasi shader selesai)
let sceneShown = false;
let glide = null;          // { from, dur, pos, quat, fov } — perpindahan halus dari pose sebelumnya
let clock = 0;

const cur = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 38 };
const goal = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 38 };
const saved = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 };
const _m = new THREE.Matrix4(), _look = new THREE.Vector3(), _side = new THREE.Vector3();
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
const _gaze = new THREE.Vector3(9, 1.45, 0.2);

window.addEventListener('pointermove', e => {
  if (!on || e.pointerType === 'touch') return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });

/**
 * Pilih sudut kamera pembuka.
 * @param {'judul'|'kelas'|'surat'} name
 * @param {number} [seconds] lama meluncur dari sudut sebelumnya (0 = langsung)
 * @param {'jendela'|'bangku'|'tidak'} [mika]
 */
export function setOpeningShot(name, seconds = 0, mika = 'bangku') {
  if (!SHOTS[name]) return;
  cast = mika;
  if (name === shotName) return;
  shotName = name;
  shot = SHOTS[name];
  startGlide(seconds);
}
window.__openingShot = setOpeningShot; // dipakai cutscene di index.html

function startGlide(seconds) {
  glide = seconds > 0 && !still()
    ? { from: performance.now(), dur: seconds * 1000, pos: cur.pos.clone(), quat: cur.quat.clone(), fov: cur.fov } : null;
}

/** Jam cerita yang ditampilkan (menit), atau null = ikuti cerita. */
export function openingStoryMin() { return on && shotName === 'judul' ? TITLE_MIN : null; }
/** Titik yang dipandang Mika di layar judul, atau null = memandang pemain. */
export function openingGaze() { return on && mikaAtWindow ? _gaze : null; }

function releaseMika() {
  if (!mikaAtWindow) return;
  mikaAtWindow = false;
  const p = mikaVrm && mikaVrm.scene.position;
  // Cerita (checkpoint, mode bebas) mungkin sudah menempatkan Mika — jangan ditimpa
  if (p && mikaPose === 'standing' && p.x === MIKA_SPOT.x && p.z === MIKA_SPOT.z) placeMikaSitting();
}

/** Tiap frame, sebelum dunia diperbarui. */
export function updateOpening(delta) {
  let want = gameState.current === GAME_STATES.START;
  if (!want && on && session.introDone && gameState.current !== GAME_STATES.EKSPLORASI_1) {
    // Lanjutkan / Jalan-jalan: pemain mulai di tempat lain → tunggu layar intro menutup dulu
    hold += delta;
    want = hold < 0.35;
  }
  if (want !== on) {
    on = want;
    hold = 0;
    document.body.classList.toggle('opening', on);
    // Cerita baru dimulai di samping meja itu: kamera meluncur masuk ke mata Cuking
    if (!on) startGlide(session.introDone && gameState.current === GAME_STATES.EKSPLORASI_1 ? 1.3 : 0);
  }
  if (on && !sceneShown) revealScene(delta);
  const wantMika = on && gameState.current === GAME_STATES.START && cast === 'jendela' && getTrueEnd() !== 'lepas';
  if (wantMika && !mikaAtWindow && mikaVrm) {
    placeMikaStanding(MIKA_SPOT.x, MIKA_SPOT.z, faceRotation(MIKA_SPOT.x, MIKA_SPOT.z, 8, 0.2));
    mikaAtWindow = true;
  } else if (!wantMika) releaseMika();

  if (!on && !glide) return;
  clock += delta;
  const k = 1 - Math.exp(-delta * 2.2);
  mouse.sx += (mouse.x - mouse.sx) * k;
  mouse.sy += (mouse.y - mouse.sy) * k;
}

/** Buka penutup layar judul setelah Mika siap & beberapa frame lancar; koneksi lambat: buka tanpa Mika. */
function revealScene(delta) {
  waiting += delta;
  if (!window.__assetsLoaded && waiting < 9) return;
  if (++settled < 6) return;
  sceneShown = true;
  document.body.classList.add('scene-ready');
}
/** Pose kamera sudut aktif: goyangan sangat pelan + sedikit mengikuti mouse. */
function computeGoal() {
  if (!on) { goal.pos.copy(saved.pos); goal.quat.copy(saved.quat); goal.fov = saved.fov; return; }
  const aspect = camera.aspect;
  // Layar lebih sempit dari 16:10: lebarkan FOV supaya isi adegan tidak keluar di sisi
  const h = Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2) * Math.max(1, Math.min(1.6 / aspect, 1.9));
  goal.fov = THREE.MathUtils.radToDeg(Math.atan(h)) * 2;
  const s = still() ? 0 : shot.sway;
  _side.subVectors(shot.look, shot.pos).setY(0).normalize();
  _side.set(-_side.z, 0, _side.x); // kanan kamera
  goal.pos.copy(shot.pos)
    .addScaledVector(_side, (Math.sin(clock * 0.16) + mouse.sx * 0.7) * s);
  goal.pos.y += (Math.sin(clock * 0.11 + 1) * 0.35 - mouse.sy * 0.4) * s;
  _look.copy(shot.look);
  if (shot.tall) _look.lerp(shot.tall, THREE.MathUtils.clamp((1.15 - aspect) / 0.4, 0, 1));
  _m.lookAt(goal.pos, _look, THREE.Object3D.DEFAULT_UP);
  goal.quat.setFromRotationMatrix(_m);
}

const hidden = [];
function hide(o) { if (o && o.visible) { o.visible = false; hidden.push(o); } }

/** Gambar satu frame — dengan kamera pembuka bila sedang di layar pembuka. */
export function drawOpening(delta, draw) {
  if (!on && !glide) { draw(delta); return; }
  saved.pos.copy(camera.position); saved.quat.copy(camera.quaternion); saved.fov = camera.fov;
  computeGoal();
  if (glide) {
    // Waktu sungguhan (bukan delta yang dibatasi): tetap seirama teks cutscene saat FPS rendah
    const x = Math.min(1, (performance.now() - glide.from) / glide.dur), e = x * x * x * (x * (x * 6 - 15) + 10);
    cur.pos.lerpVectors(glide.pos, goal.pos, e);
    cur.quat.slerpQuaternions(glide.quat, goal.quat, e);
    cur.fov = THREE.MathUtils.lerp(glide.fov, goal.fov, e);
    if (x >= 1) glide = null;
  } else { cur.pos.copy(goal.pos); cur.quat.copy(goal.quat); cur.fov = goal.fov; }

  // Tubuh & tangan Cuking menempel pada kamera pemain: jangan ikut terfoto
  hide(getCukingScene());
  for (const c of camera.children) hide(c);
  if (on && mikaVrm && (cast === 'tidak' || (cast === 'jendela' && !mikaAtWindow))) hide(mikaVrm.scene);
  if (shotName === 'judul' && (getTrueEnd() === 'lepas' || session.freeRoam)) hide(noteGroup); // suratnya sudah sampai
  camera.position.copy(cur.pos); camera.quaternion.copy(cur.quat); camera.fov = cur.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  draw(delta);
  camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.fov = saved.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  while (hidden.length) hidden.pop().visible = true;
}

/** Mode dev: status & penyetelan sudut dari konsol/tes. */
export const _openingDebug = {
  get state() {
    return { on, shot: shotName, gliding: !!glide, mikaAtWindow, cam: cur.pos.toArray().map(v => +v.toFixed(3)), fov: +cur.fov.toFixed(2) };
  },
  shots: SHOTS, notePos: NOTE_POS,
};
