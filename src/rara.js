// src/rara.js — Rara, teman sekelas XI-B di kantin (Babak 2–3)
// ─────────────────────────────────────────────────────────────────────────────
// Model: AvatarSample_A (VRoid Project — boleh dipakai, diubah & disebarkan ulang;
// lihat model-source/). Animasi berbasis kode (animator.js), sama seperti Mika.
//
// Peran: memberi arah ke petunjuk gembok (mading, kalender, jam lorong) dan
// menjadi "pengalih" — pemain boleh menduga Rara-lah si "M" (bukan!).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

import { scene, camera, renderer } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { addWorldObstacle, setObstacleActive } from './collision.js';
import { Animator } from './animator.js';
import { withPipelineTarget } from './post.js';
import { dist2D, playerGroup } from './player.js';
import { raraFavorScript } from './phone.js';
import { L } from './i18n.js';

const MODEL_URL = './models/rara.vrm';
export const RARA_POS = { x: 6.9, z: 43.75 };   // di depan konter kantin, menunggu es teh
const RARA_HEIGHT = 1.55;
const TALK_DIST = 1.9;

let vrm = null, anim = null;
let talking = false, mouthT = 0, blinkT = 0, nextBlink = 2.5;
let targetYaw = Math.PI * 0.8;   // awalnya menghadap konter / jendela
const _v = new THREE.Vector3();

const raraObstacle = addWorldObstacle(RARA_POS.x - 0.25, RARA_POS.x + 0.25, RARA_POS.z - 0.25, RARA_POS.z + 0.25);

/** Muat model Rara (dipanggil setelah Mika & Cuking siap — tidak memperlambat loading). */
export function loadRara() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder); // geometri VRM dikompres meshopt (model-source/meshopt-vrm.mjs)
  loader.register(parser => new VRMLoaderPlugin(parser));
  loader.load(MODEL_URL, gltf => {
    const v = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    v.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(v.scene);
    const h = box.max.y - box.min.y || 1.6;
    v.scene.scale.setScalar(RARA_HEIGHT / h);
    v.scene.position.set(RARA_POS.x, 0, RARA_POS.z);
    v.scene.rotation.y = targetYaw;
    v.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    v.scene.visible = false;
    scene.add(v.scene);
    vrm = v;
    anim = new Animator(v, 'idleStand');
    anim.update(0);
    v.update(0);
    try { withPipelineTarget(() => renderer.compileAsync(v.scene, camera, scene)).catch(() => {}); } catch (e) { /* abaikan */ }
  }, undefined, err => console.warn('Model Rara gagal dimuat (Rara tetap bisa diajak bicara):', err));
}

/** Rara hanya ada di kantin selama Babak 2–3. */
function present() {
  const s = gameState.current;
  return s === GAME_STATES.EKSPLORASI_2 || s === GAME_STATES.MINIGAME_3_SOS || s === GAME_STATES.EKSPLORASI_3;
}

export function setRaraTalking(on) { talking = !!on; }

/** Per frame. */
export function updateRara(dt) {
  const show = !!vrm && present();
  setObstacleActive(raraObstacle, show, playerGroup.position.x, playerGroup.position.z); // tak ada Rara = tak ada penghalang
  if (!vrm) return;
  vrm.scene.visible = show;
  if (!show) return;
  // Menoleh ke pemain bila dekat
  const near = dist2D(RARA_POS.x, RARA_POS.z) < 4.5;
  if (near) targetYaw = Math.atan2(-(playerGroup.position.x - RARA_POS.x), -(playerGroup.position.z - RARA_POS.z));
  let d = targetYaw - vrm.scene.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  vrm.scene.rotation.y += d * (1 - Math.exp(-5 * dt));
  anim.update(dt);
  const em = vrm.expressionManager;
  if (em) {
    mouthT += dt;
    em.setValue('aa', talking ? (Math.sin(mouthT * 17) * 0.5 + 0.5) * 0.55 : 0);
    em.setValue('happy', near ? 0.35 : 0);
    blinkT += dt;
    if (blinkT > nextBlink) { blinkT = 0; nextBlink = 2 + Math.random() * 2.5; em.setValue('blink', 1); setTimeout(() => em && em.setValue('blink', 0), 120); }
  }
  vrm.update(dt);
}

/** Interaksi "Ngobrol dengan Rara" (atau null). */
export function findRara() {
  if (!present() || gameState.current === GAME_STATES.MINIGAME_3_SOS) return null;
  if (dist2D(RARA_POS.x, RARA_POS.z) > TALK_DIST) return null;
  return { id: 'rara', label: L('Ngobrol dengan Rara', 'Talk to Rara') };
}

export function getRaraHead() {
  if (!vrm) return new THREE.Vector3(RARA_POS.x, 1.45, RARA_POS.z);
  const head = vrm.humanoid.getNormalizedBoneNode('head');
  return head ? head.getWorldPosition(_v).clone() : new THREE.Vector3(RARA_POS.x, 1.45, RARA_POS.z);
}

// ═══════════════════════════════════════════════════════════════
// NASKAH
// ═══════════════════════════════════════════════════════════════
const R = (text, extra = {}) => ({ who: 'rara', text, ...extra });
export const MISSING_HINT = {
  bulan:  L('Kamu sudah lihat mading lorong? Ada foto kemah yang ditempel Mika — lihat tanggalnya.', 'Have you checked the hallway board? Mika pinned a camp photo there — look at the date.'),
  minggu: L('Kalender kelas kita dibalik Mika ke bulan lain, lho. Aku lihat sendiri dia mencoret-coretnya.', 'Mika flipped our class calendar to another month. I saw her scribbling on it.'),
  hari:   L('Kalender kelas kita dibalik Mika ke bulan lain, lho. Aku lihat sendiri dia mencoret-coretnya.', 'Mika flipped our class calendar to another month. I saw her scribbling on it.'),
  jam:    L('Tadi pagi Mika jinjit-jinjit di bawah jam dinding lorong. Nempel kertas kuning, kayaknya.', 'This morning Mika was on tiptoe under the hallway clock. Sticking up a yellow note, I think.'),
};

export function raraScript() {
  const n = gameState.raraTalks;
  gameState.raraTalks = n + 1;
  if (n === 0) {
    return [
      R(L('Eh, Cuking! Belum pulang? Aku lagi nunggu es teh dari Bu Sri.', "Oh, Cuking! Not home yet? I'm waiting for my iced tea from Mrs. Sri.")),
      R(L('Kamu nyariin Mika, ya? Hihi, kelihatan dari mukamu.', "You're looking for Mika, right? Hehe, it's written all over your face.")),
      { choice: [
        { text: L('Rara... kamu yang nulis surat "M" di mejaku?', 'Rara... did you write the "M" note on my desk?'), flag: 'suspectRara', reply: [
          R(L('Hah? Aku? Namaku Rara, Cuking. R-A-R-A. Nggak ada M-nya!', "Huh? Me? My name is Rara, Cuking. R-A-R-A. There's no M in it!")),
          R(L('...Tapi aku tahu siapa yang suka tanda tangan pakai huruf M dan hati kecil. Hihi.', '...But I know who likes to sign with an M and a tiny heart. Hehe.')),
          { who: 'cuking', text: L('(Huruf M dan hati kecil... Mika.)', '(An M and a tiny heart... Mika.)') },
        ] },
        { text: L('Kamu lihat Mika tadi?', 'Have you seen Mika?'), reply: [
          R(L('Tadi pagi dia pinjam spidol pink-ku. Katanya buat "misi rahasia".', 'This morning she borrowed my pink marker. Said it was for a "secret mission".')),
        ] },
      ] },
      R(L('Pokoknya, kalau kamu butuh petunjuk, lihat-lihat sekitar sekolah: mading, kalender kelas, jam dinding lorong. Mika itu detail banget orangnya.',
        'Anyway, if you need clues, look around the school: the notice board, the class calendar, the hallway clock. Mika is super detail-oriented.')),
      R(L('Udah sana, jangan bikin dia nunggu!', "Now go, don't keep her waiting!")),
    ];
  }
  // Obrolan ke-2: Rara minta tolong menitipkan surat untuk Bagas (titipan HP)
  const fav = gameState.favors.rara;
  if (n === 1 && fav === null) return raraFavorScript(false);
  const missing = ['bulan', 'minggu', 'jam'].filter(id => !gameState.clues.includes(id) && !(id === 'minggu' && gameState.clues.includes('hari')));
  return [
    R(L('Masih di sini? Mika nungguin kamu, lho.', "Still here? Mika's waiting for you, you know.")),
    ...(fav === 'active' ? [R(L('Suratnya jangan sampai lecek, ya! Meja Bagas: XI-E, paling belakang, dekat jendela.', "Don't crumple the letter! Bagas's desk: XI-E, very back, by the window."))] : []),
    ...(fav === 'done' ? [R(L('Hihi, makasih soal surat tadi. Aku deg-degan nunggu balasannya.', "Hehe, thanks for the letter earlier. My heart's pounding waiting for his reply."))] : []),
    missing.length
      ? R(MISSING_HINT[missing[0]])
      : R(L('Kamu sudah menemukan semua petunjuknya? Wah, Mika pasti senang banget.', 'You found all the clues? Wow, Mika will be so happy.')),
    ...(gameState.suspectRara ? [R(L('Dan bukan, aku tetap bukan "M". Hihi.', 'And no, I\'m still not "M". Hehe.'))] : []),
    ...(fav === 'declined' ? raraFavorScript(true) : []),
  ];
}

// ── Congklak di kantin (Babak 2–3, opsional) ──────────────────────
/** Petunjuk gembok pertama yang belum ditemukan (urutan mading → kalender → jam). */
export function missingClue() {
  return ['bulan', 'minggu', 'jam'].find(id => !gameState.clues.includes(id) && !(id === 'minggu' && gameState.clues.includes('hari'))) || null;
}
/** Rara menantang main congklak (sebelum minigame). */
export function congklakIntroScript() {
  const again = gameState.congklak !== null;
  return again ? [
    R(L('Mau tanding ulang? Boleh. Es tehku juga belum datang, kok.', "Rematch? Sure. My iced tea still hasn't come anyway.")),
  ] : [
    R(L('Eh, papan congklak Bu Sri nganggur. Main satu ronde, yuk, sambil nunggu es teh?', "Hey, Mrs. Sri's congklak board is free. One round while we wait for the iced tea?")),
    R(L('Kalau kamu menang, kukasih bocoran soal "misi rahasia" Mika. Kalau kalah... traktir aku gorengan, ya!', 'If you win, I\'ll spill something about Mika\'s "secret mission". If you lose... you buy me fried snacks!')),
  ];
}
/** Setelah minigame. */
export function congklakResultScript(won, quit = false) {
  if (quit) return [
    R(L('Lho, udahan? Ya sudah, lain kali kita lanjutkan. Papannya nggak ke mana-mana, kok.', "Huh, done already? Fine, we'll finish some other time. The board isn't going anywhere.")),
  ];
  if (!won) return [
    R(L('Hihi, lumbungku lebih penuh! Gorengannya kutagih nanti, ya.', "Hehe, my store's fuller! I'll collect those fried snacks later.")),
    R(L('Sudah, sana cari Mika. Dia lebih penting daripada congklak.', 'Now go find Mika. She matters more than congklak.')),
  ];
  const miss = missingClue();
  return [
    R(L('Yah, kalah... Oke, janji tetap janji.', 'Aw, I lost... Okay, a promise is a promise.')),
    miss
      ? R(MISSING_HINT[miss])
      : R(L('Kamu sudah nemu semua petunjuknya? Ya ampun. Bocoran terakhir: Mika latihan ngomong di depan cermin wastafel lorong tadi pagi. Serius banget mukanya.',
        'You found every clue already? Oh wow. Last scoop: this morning Mika was rehearsing something in front of the hallway washbasin mirror. Dead serious face.')),
    { who: 'cuking', text: L('(Rara ternyata jago main congklak... untung aku menang.)', '(Rara is actually good at congklak... lucky I won.)') },
  ];
}

export const _raraDebug = {
  get loaded() { return !!vrm; },
  get visible() { return !!(vrm && vrm.scene.visible); },
  pos: RARA_POS,
};
