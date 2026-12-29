// src/flow.js — Alur cerita: state machine, interaksi, jam, checkpoint, ending
// ─────────────────────────────────────────────────────────────────────────────
// Alur "Surat dari M":
//   Babak 1  Kelas    — baca catatan → temui Mika (pilihan 1) → Engklek
//   Babak 2  Lorong   — dialog Engklek (pilihan 2) → Mika berdiri dari bangkunya,
//                       berjalan ke meja SOS (membuka pintu belakang) → SOS
//   Babak 3  Lorong   — dialog SOS (pilihan 3) → [Bad End: Mika pergi] /
//                       Mika berjalan ke ujung lorong
//            opsional — surat bersegel (pintu berpendar pink) + 4 kenangan
//                       di kelas-kelas kosong & kantin
//   Babak 4  Pintu    — gembok 4 digit (petunjuk tersebar di dialog, ada Riwayat)
//   Babak 5  Labirin  — Mika keluar lewat pintu → labirin pagar tanaman 3D (maze3d.js)
//                       → gerbang taman
//   Epilog   Taman    — duduk di samping Mika (pilihan 4) → bel terakhir → ending
//
// Checkpoint disimpan di awal Babak 2, 3, 4, 5 dan Epilog (tombol "Lanjutkan").
// Jam cerita berjalan saat menjelajah; bila mentok di batas babak, pemain
// "terlambat" — Mika menegur ringan (tanpa pengurangan poin).
import * as THREE from 'three';

import { GAME_STATES, gameState, RULES } from './state.js';
import { camera, scene } from './scene.js';
import {
  CX, SOS_Z, EXIT_Z, END_Z, BACK_WALL_Z, NOTE_POS, MIKA_BENCH, MIKA_BENCH_SEAT, PLAYER_BENCH_SEAT,
  GARDEN_BOUNDS, GARDEN_SPAWN, GARDEN_SUN_POS, P_BACK_DOOR, P_SOS, P_EXIT, SECRET_ITEM_POS, OUTSIDE_LIGHT_Z,
  noteGroup, secretItem, secretDoor, corridorDoors, memoryItems, doors, canteenDoor, sideRoomToWorld, sideRoomTransform,
  openBackDoor, openEndDoor, hideExitProp, openCorridorDoor, takeSecretItem, takeMemory, corridorDoorHandle, backDoorHandle, BACK_DOOR_SWING,
  applyGardenAtmosphere, zoneAt, setGardenRain, getRoomActivity, openSchoolForWalk, setOutdoorSun, updateRoomCulling,
} from './world.js';
import { SITE, isOutdoor, zoneAt as yardZoneAt, YARD_NAMES } from './floorplan.js';
import { CLASS_LAYOUT, classChair } from './environment.js';
import {
  playerGroup, player, controls, requestLock, maybeResumeLock, isPointerLocked, canPlayerAct,
  resetMoveState, teleport, dist2D, isMoving, isRunning, EYE_HEIGHT, SEATED_EYE_HEIGHT, setFovOverride, stepBackFromDoor,
  sitDown, standUp, isSeated, isSettled,
} from './player.js';
import {
  showPrompt, hidePrompt, updateHUD, showAffectionGain, setHint, showToast, showEndingScreen,
  fadeTransition, showChapterCard, setObjectiveMarker, clearObjectiveMarker,
  setMemoryCount, setClockDisplay, showClock,
} from './ui.js';
import { startDialog, logChapter, setDialogHooks, getBacklog, setBacklog, dialogTop } from './dialog.js';
import * as story from './story.js';
import { sfxDoor, sfxCollect, sfxItemNear, sfxPaper, sfxBell, setBGMTheme, setAmbience, setMikaLayer, setRainSound, setStepSurface, speakText, sfxMeow, sfxPurr } from './audio.js';
import { groundAt } from './exterior.js';
import { setRain } from './scenery.js';
import { updateWeather } from './weather.js';
import {
  NPC_SEAT_POS, MIKA_WALK_SPEED, mikaPose, placeMikaSitting, placeMikaStanding, hideMika, faceRotation,
  setMikaExpression, setMikaTalking, walkMikaTo, isMikaWalking, finishMikaWalk,
  setMikaWalkSpeed, getMikaPosition, getMikaHeadPosition,
  mikaStandUp, isMikaStandingUp, mikaWave, setMikaHoldHand,
  setMikaIdleContext, mikaVrm, stopMikaWalk,
} from './npc.js';
import { checkCollision } from './collision.js';
import { setViewmodelReach, handAction } from './hands.js';
import { CLASP } from './handhold.js';
import { cukingSit, cukingStand, setCukingHoldHand } from './cuking.js';
import { isDialogActive } from './dialog.js';
import { startEngklekMinigame } from './minigame-engklek.js';
import { startSosMinigame }     from './minigame-sos.js';
import { startGembokMinigame }  from './minigame-gembok.js';
import {
  saveCheckpoint, getCheckpoint, recordEnding, getEndings, getSettings, getPlayCount, ENDING_IDS,
  getFragments, hasAllFragments, getTrueEnd, recordTrueEnd,
} from './save.js';
import { unlock, unlockedThisSession, achievementInfo } from './achievements.js';
import { glitch, crtOff, golden, dusk, clearFx } from './fx.js';
import { updateChatter, chatterEvent, chatterSpot, hideBubble, isBubbleVisible } from './chatter.js';
import { DECOR_SPOTS } from './decor.js';
import { findInspectable, openInspect } from './inspect.js';
import { findSeat, isSeatTaken, aimAt } from './duduk.js';
import { findPiket, performPiket, updatePiket, syncPiket } from './piket.js';
import {
  findRara, raraScript, updateRara, setRaraTalking, getRaraHead, RARA_POS, congklakIntroScript, congklakResultScript,
} from './rara.js';
import { findCongklak, CONGKLAK_POS } from './congklak-prop.js';
import { startCongklakMinigame } from './minigame-congklak.js';
import {
  buildMaze, startMaze, runMaze, updateMaze, stopMaze, resetMazeTimer, enablePetals,
  MAZE_SPAWN, MAZE_BOUNDS, MAZE_EXIT_POS,
} from './maze3d.js';
import { awardMinigame, getDifficulty, showOutcome } from './minigame-kit.js';
import { dynamicCircles } from './collision.js';
import { session } from './session.js';
import { L, LANG } from './i18n.js';
import { openLetterReply } from './letter-reply.js';
import { logEvent } from './playlog.js';
import { updateAnnouncements } from './announce.js';
import { updatePhone, findFavorInteraction, performFavor, syncPhone } from './phone.js';
import { findOyenInteraction, giveFish, resetCatMission, isOyenFollowing, CAT_SPOTS } from './kucing.js';
import { updateStudents, studentCircles, findStudent, greetLine } from './students.js';
import { TOUCH } from './device.js';
import { setMikaWeatherOutfit } from './uniform.js';

// ═══════════════════════════════════════════════════════════════
// BABAK & JAM CERITA
// ═══════════════════════════════════════════════════════════════
export const CHAPTERS = {
  B1: L('Babak 1 · Di Dalam Kelas', 'Chapter 1 · In the Classroom'),
  B2: L('Babak 2 · Di Lorong Utama', 'Chapter 2 · The Main Hallway'),
  B3: L('Babak 3 · Menuju Ujung Lorong', 'Chapter 3 · To the End of the Hallway'),
  B4: L('Babak 4 · Pintu Terkunci', 'Chapter 4 · The Locked Door'),
  B5: L('Babak 5 · Labirin Menuju Taman', 'Chapter 5 · The Maze to the Garden'),
  EP: L('Epilog · Taman Belakang', 'Epilogue · The Back Garden'),
};
const CARD = {
  B1: L('Di Dalam Kelas', 'In the Classroom'),
  B2: L('Di Lorong Utama', 'The Main Hallway'),
  B3: L('Menuju Ujung Lorong', 'To the End of the Hallway'),
  B4: L('Pintu Terkunci', 'The Locked Door'),
  B5: L('Labirin Menuju Taman', 'The Maze to the Garden'),
  EP: L('Taman Belakang', 'The Back Garden'),
  EP_KICKER: L('Epilog', 'Epilogue'),
};
// Rentang jam (menit sejak 00:00) per babak; 900 = 15.00 = bel terakhir
const CHAPTER_CLOCK = {
  B1: [810, 830], B2: [835, 855], B3: [860, 875], B4: [880, 884], B5: [885, 895], EP: [896, 899],
};
// Pemain berjalan sepelan Mika, jadi 1 menit cerita ≈ 10 detik menjelajah
const REAL_SECONDS_PER_MINUTE = 10;
// Babak yang bisa "terlambat" (babak penjelajahan)
const LATE_CHAPTERS = new Set(['B1', 'B2', 'B3', 'EP']);

let clockMin = 810;
let clockCap = 830;
let clockAcc = 0;
let currentChapter = 'B1';

function setClock(m) {
  clockMin = m;
  clockCap = Math.max(clockCap, m);
  setClockDisplay(clockMin);
}
function enterChapter(id) {
  if (currentChapter !== id) logEvent('babak', { babak: id, jam: clockMin, ap: gameState.affectionPoints });
  currentChapter = id;
  session.chapterLabel = CHAPTERS[id];
  const [start, end] = CHAPTER_CLOCK[id];
  clockCap = end;
  setClock(Math.max(clockMin, start));
  showClock(true);
}
const isLate = (id = currentChapter) => gameState.lateChapters.includes(id);

/** Aktivitas opsional memakan waktu cerita (mentok di batas babak → terlambat). */
export function spendTime(min) {
  if (!min) return;
  if (clockMin >= clockCap) return; // sudah mentok — jangan memundurkan jam
  setClock(Math.min(clockMin + min, clockCap));
  clockAcc = 0;
}

/** Jam cerita dalam menit (berpecahan) — untuk langit, jam dinding, berkas cahaya. */
export function getStoryTime() { return clockMin + Math.min(clockAcc / REAL_SECONDS_PER_MINUTE, 0.999); }
/** Babak yang sedang berjalan ('B1' … 'EP'). */
export function getChapter() { return currentChapter; }

// ═══════════════════════════════════════════════════════════════
// DIALOG
// ═══════════════════════════════════════════════════════════════
// Selama dialog, kunci mouse DILEPAS supaya pemain bisa mengklik tombol
// Kembali / Riwayat / Auto / Skip / Lanjut dan pilihan jawaban. Setelah dialog
// selesai mouse dikunci lagi — permintaannya terjadi di dalam event klik/tombol
// terakhir, jadi tidak ditolak browser.

/**
 * @param {Array|Function} script  naskah (lihat dialog.js) atau fungsi pembuatnya
 * @param {Function} [onComplete]
 * @param {{lookAtMika?: boolean}} [opts]  kamera menoleh ke Mika selama dialog
 */
export function runDialog(script, onComplete, opts = {}) {
  resetMoveState();
  activeInteraction = null;
  setPromptLabel(null);
  hideBubble();
  if (opts.lookAtMika) session.cinematicLookTarget = getMikaHeadPosition() || session.cinematicLookTarget;
  startDialog(typeof script === 'function' ? script() : script, () => {
    endChoiceCine();
    session.cinematicLookTarget = null;
    session.cinematicSpeed = 3;
    endHandsShot();
    setMikaTalking(false);
    if (onComplete) onComplete();
    maybeResumeLock();
  });
  if (isPointerLocked()) controls.unlock();
}

function addAffection(ap) {
  if (!ap) return;
  gameState.affectionPoints += ap;
  updateHUD(true);
  showAffectionGain(ap);
}

// Titik pandang kamera untuk baris dengan field `look`
// Genggaman tangan: kamera mencondong dari mata Cuking ke atas genggaman lalu kembali
// (dari matanya sendiri, bahu & lengannya tepat menutupi tangan). `fp` = tetap tanpa kepala.
const HANDS_FOV = 33;
const _handsAim = new THREE.Vector3();
const HANDS_SHOT = {
  pos: CLASP.clone().add(new THREE.Vector3(0.08, 0.34, -0.27)), target: _handsAim,
  speed: 0.95, lookSpeed: 5, safe: true, fp: true,
};
let _aimHands = false;

function endHandsShot() {
  if (!_aimHands) return;
  _aimHands = false;
  if (session.cinematicShot === HANDS_SHOT) session.cinematicShot = null;
  setFovOverride(null);
}

/** Bidik sedikit di bawah genggaman, sehingga tangan tampil di tengah area di ATAS kotak dialog. */
function aimAtHands() {
  const ndc = THREE.MathUtils.clamp(1 - dialogTop(), 0.1, 0.6); // titik tengah 0…tepi kotak dalam koordinat layar (-1…1)
  const drop = Math.atan(ndc * Math.tan(THREE.MathUtils.degToRad(HANDS_FOV / 2)));
  _handsAim.subVectors(CLASP, camera.position);
  _handsAim.x += 0.03; // pusat genggaman = tengah kedua tangan, bukan titik sentuhnya
  const flat = Math.hypot(_handsAim.x, _handsAim.z) || 1e-6;
  const pitch = Math.max(-1.45, Math.atan2(_handsAim.y, flat) - drop);
  const len = _handsAim.length();
  _handsAim.set(_handsAim.x / flat * Math.cos(pitch), Math.sin(pitch), _handsAim.z / flat * Math.cos(pitch))
    .multiplyScalar(len).add(camera.position);
}

function applyLook(look) {
  if (look !== 'hands') endHandsShot();
  if (look === 'mika') {
    session.cinematicSpeed = 2.2;
    session.cinematicLookTarget = getMikaHeadPosition() || session.cinematicLookTarget;
  } else if (look === 'hands') {
    _aimHands = true;
    aimAtHands();
    setFovOverride(HANDS_FOV);
    session.cinematicShot = HANDS_SHOT;
  } else if (look === 'oyen') {
    session.cinematicSpeed = 1.6;
    session.cinematicLookTarget = new THREE.Vector3(CAT_SPOTS.taman.x, 0.32, CAT_SPOTS.taman.z); // sedikit di atasnya: Oyen tampil di atas kotak dialog
  } else if (look === 'sun') {
    // Tubuh keduanya tetap bergandengan di bawah bingkai layar; hanya tangan
    // sederhana di kamera (tanpa model Cuking) yang turun agar tidak menutupi matahari
    setViewmodelReach(false);
    session.cinematicSpeed = 0.7; // menoleh pelan ke matahari senja
    session.cinematicLookTarget = GARDEN_SUN_POS;
  }
}

function applyFx(fx) {
  if (fx === 'glitch') glitch(1300, L('— hari terakhir, lagi —', '— the last day, again —'));
  else if (fx === 'sunset') golden(true);
  else if (fx === 'dusk') dusk(true);
  else if (fx === 'rainStop') _rainStop = true;
}

function applyAnim(anim) {
  if (anim === 'wave') mikaWave();
  else if (anim === 'holdHand') { setMikaHoldHand(true); setViewmodelReach(true); setCukingHoldHand(true); }
  else if (anim === 'holdHandOff') { setMikaHoldHand(false); setViewmodelReach(false); setCukingHoldHand(false); }
}

/**
 * Tangan meraih benda di `at`, lalu memegangnya selama dialog dibaca. `take` menghilangkan
 * benda dari mejanya tepat saat tangan mengambilnya (bukan sebelum tangan sampai).
 * @param {'paper'|'item'} hold cara memegang  @param {object} opts opsi handAction-nya
 */
function reachAndHold(at, take, hold, opts) {
  handAction('reach', { at });
  setTimeout(() => {
    take();
    if (isDialogActive()) handAction(hold, opts);
  }, 430);
}
/** Tangan memegang gagang dulu, baru pintunya berayun (dan berbunyi); terlalu rapat → mundur selangkah. */
const HANDLE_WAIT = 0.28;
function reachForHandle(at, swing) {
  handAction('reach', { at });
  stepBackFromDoor(swing);
  setTimeout(sfxDoor, HANDLE_WAIT * 1000);
}

// ── Sorotan kamera ending: tubuh Cuking & Mika terlihat berdua ─────
const SEAT_MID = new THREE.Vector3((MIKA_BENCH_SEAT.x + PLAYER_BENCH_SEAT.x) / 2, 0.95, MIKA_BENCH.z);
/** Best End: kamera mundur ke belakang bangku — siluet berdua menghadap matahari senja. */
function duoSunsetShot() {
  const pos = new THREE.Vector3(MIKA_BENCH.x + 1.25, 1.55, MIKA_BENCH.z + 3.1);
  const toPair = SEAT_MID.clone().sub(pos).normalize();
  const toSun = GARDEN_SUN_POS.clone().sub(pos).normalize();
  const target = pos.clone().addScaledVector(toPair.add(toSun).normalize(), 10);
  return { pos, target, speed: 0.42, lookSpeed: 1.1, safe: true };
}
/** Bittersweet End: dari depan-samping bangku — duduk berdua, diam, langit meredup. */
function duoDuskShot() {
  const pos = new THREE.Vector3(MIKA_BENCH.x + 2.5, 1.3, MIKA_BENCH.z - 3.3);
  return { pos, target: SEAT_MID.clone().setY(0.85), speed: 0.35, lookSpeed: 1.2, safe: true };
}
/** Bad End: kamera naik ke belakang bahu Cuking yang hanya bisa melihat Mika pergi. */
function overShoulderShot() {
  const dir = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const right = new THREE.Vector3(-dir.z, 0, dir.x);
  const pos = new THREE.Vector3(playerGroup.position.x, EYE_HEIGHT + 0.25, playerGroup.position.z)
    .addScaledVector(dir, -1.7).addScaledVector(right, 0.55);
  return { pos, target: 'mika', speed: 0.55, lookSpeed: 2 };
}

// ── Pilihan penting: kamera mendekat ke wajah Mika + bilah sinematik ──
let _choiceCine = null; // { timer }
const CHOICE_CINE_FOV = 46;
function startChoiceCine() {
  if (_choiceCine && _choiceCine.timer) clearTimeout(_choiceCine.timer);
  _choiceCine = { timer: null, keys: (_choiceCine ? _choiceCine.keys : 0) + 1, zoom: false };
  document.body.classList.add('cine-bars');
  // Mendekat ke wajah Mika hanya bila ia menghadap kamera (bukan membelakangi)
  const head = getMikaHeadPosition();
  if (!head || !mikaVrm) return;
  const yaw = mikaVrm.scene.rotation.y; // VRM 0.x menghadap -Z lokal
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const tx = camera.position.x - head.x, tz = camera.position.z - head.z, tl = Math.hypot(tx, tz) || 1;
  if ((fx * tx + fz * tz) / tl < 0.15) return;
  _choiceCine.zoom = true;
  session.cinematicSpeed = 1.6;
  session.cinematicLookTarget = head.clone();
  setFovOverride(CHOICE_CINE_FOV);
}
export function endChoiceCine() {
  if (!_choiceCine) return;
  if (_choiceCine.timer) clearTimeout(_choiceCine.timer);
  _choiceCine = null;
  setFovOverride(null);
  document.body.classList.remove('cine-bars');
}

setDialogHooks({
  onChoiceShow(entry) {
    if (entry.key) startChoiceCine();
  },
  onChoice(opt) {
    // Bilah sinematik bertahan sebentar selama balasan pertama
    if (_choiceCine && !_choiceCine.timer) _choiceCine.timer = setTimeout(endChoiceCine, 1700);
    addAffection(opt.ap);
    // tone 'react' (reaksi setelah minigame) tidak dihitung dingin & tidak masuk statistik nada
    if (opt.tone === 'cold') gameState.coldChoices++;
    if (opt.tone && gameState.choiceTones[opt.tone] !== undefined) gameState.choiceTones[opt.tone]++;
    if (opt.react) gameState.reactions[opt.react] = opt.level;
    if (opt.quiz) gameState.quizScore = (gameState.quizScore || 0) + (opt.correct ? 1 : 0);
    if (opt.flag) gameState[opt.flag] = true;
    logEvent('pilihan', { babak: currentChapter, nada: opt.tone || '-', ap: opt.ap || 0, teks: String(opt.text || '').slice(0, 80) });
  },
  // Dipanggil SEKALI saat baris tampil pertama kali (bukan saat ditinjau ulang)
  onLine(entry) {
    const src = entry.src || {};
    if (src.expr) setMikaExpression(src.expr);
    if (src.sfx === 'paper') sfxPaper();
    else if (src.sfx === 'bell') sfxBell();
    if (src.ap) addAffection(src.ap);
    if (src.clock) setClock(src.clock);
    if (src.anim) applyAnim(src.anim);
    if (src.look) applyLook(src.look);
    if (src.fx) applyFx(src.fx);
  },
  onTyping(on, entry) {
    setMikaTalking(on && !!entry && entry.who === 'mika');
    setRaraTalking(on && !!entry && entry.who === 'rara');
  },
  onLogOpen() {
    resetMoveState();
    setPromptLabel(null);
    if (gameState.current === GAME_STATES.MINIGAME_4_GEMBOK) gameState.gembokUsedLog = true;
    if (isPointerLocked()) controls.unlock();
  },
  onLogClose() {
    maybeResumeLock();
  },
});

// ═══════════════════════════════════════════════════════════════
// MIKA BERJALAN
// ═══════════════════════════════════════════════════════════════
const WALK_SPEED  = MIKA_WALK_SPEED; // 1.35 — sama dengan kecepatan jalan pemain
const HURRY_SPEED = 3.0;             // menyusul bila pemain sudah jauh di depan (pemain berlari 4.0)

const MIKA_SOS = { x: CX + 0.1,  z: SOS_Z + 0.78 };   // di balik meja SOS
const MIKA_END = { x: CX + 1.05, z: EXIT_Z - 0.4 };   // di samping lingkaran pink

let mikaTrip = null; // { dest, hurry, id, hurried }
let _tripId = 0;

/** Jalan dengan tujuan akhir; hurry = boleh mempercepat bila pemain di depan. */
function walkMika(points, { faceAt, onArrive, hurry = true, speed = WALK_SPEED, sad = false } = {}) {
  const last = points[points.length - 1];
  mikaTrip = { dest: { x: last.x, z: last.z }, hurry, id: ++_tripId, hurried: false };
  walkMikaTo(points, {
    speed, faceAt, sad,
    onArrive: () => { mikaTrip = null; if (onArrive) onArrive(); },
  });
}

/** Mika sudah (hampir) sampai tujuan. */
function mikaArrived(maxDist = 3) {
  if (!isMikaWalking() || !mikaTrip) return true;
  const mp = getMikaPosition();
  return !mp || Math.hypot(mp.x - mikaTrip.dest.x, mp.z - mikaTrip.dest.z) < maxDist;
}

function mikaOpensBackDoor() {
  if (doors.backOpen) return;
  openBackDoor();
  sfxDoor();
}

// ═══════════════════════════════════════════════════════════════
// CHECKPOINT
// ═══════════════════════════════════════════════════════════════
function snapshotState() {
  // gameState.reset adalah fungsi → otomatis dibuang oleh JSON
  return JSON.parse(JSON.stringify(gameState));
}

function saveCheckpointNow(id, worldOverride = {}) {
  saveCheckpoint({
    id,
    label: CHAPTERS[id],
    state: snapshotState(),
    world: {
      // Sejak Babak 2 lorong wajib dilalui → pintu belakang selalu dipulihkan terbuka
      // (mencegah pemain terkunci di kelas bila checkpoint dibuat sebelum Mika membukanya)
      backDoorOpen: doors.backOpen || !!worldOverride.backDoorOpen || id !== 'B1',
      openedDoors: corridorDoors.filter(d => d.isOpen).map(d => d.index),
    },
    backlog: getBacklog(),
    clock: clockMin,
    lang: LANG,
  });
}

const RESTORE_TARGET = {
  B2: GAME_STATES.EKSPLORASI_2,
  B3: GAME_STATES.EKSPLORASI_3,
  B4: GAME_STATES.MINIGAME_4_GEMBOK,
  B5: GAME_STATES.MINIGAME_5_LABIRIN,
  EP: GAME_STATES.EPILOG_TAMAN,
};

/** Lanjutkan dari checkpoint terakhir (atau mulai baru bila tidak ada). */
export function restoreCheckpoint() {
  const cp = getCheckpoint();
  if (!cp || !RESTORE_TARGET[cp.id]) { switchState(GAME_STATES.EKSPLORASI_1); return; }

  gameState.restoreFrom(cp.state);

  // Dunia: catatan sudah diambil, pintu yang sudah dibuka, barang yang sudah diambil
  noteGroup.visible = false;
  if (cp.world.backDoorOpen) openBackDoor(true);
  for (const i of cp.world.openedDoors || []) {
    if (corridorDoors[i]) {
      openCorridorDoor(corridorDoors[i], {
        instant: true, secretCollected: gameState.secretItemCollected, memoriesCollected: gameState.memories,
      });
    }
  }
  if (gameState.secretItemCollected) takeSecretItem();
  syncPiket();
  syncPhone();
  resetCatMission();
  for (const m of memoryItems) if (gameState.memories.includes(m.id)) takeMemory(m);
  setMemoryCount(gameState.memories.length, story.MEMORY_IDS.length);

  // Riwayat dialog hanya dipulihkan bila bahasanya sama dengan bahasa sekarang
  setBacklog(!cp.lang || cp.lang === LANG ? cp.backlog : []);
  logChapter(L('↻ Dilanjutkan dari checkpoint', '↻ Continued from checkpoint'));
  clockMin = cp.clock || CHAPTER_CLOCK[cp.id][0];
  session.corridorHints = true;
  updateHUD();
  switchState(RESTORE_TARGET[cp.id], { restore: true });
}

// ═══════════════════════════════════════════════════════════════
// STATE MACHINE
// ═══════════════════════════════════════════════════════════════
export function switchState(next, opts = {}) {
  gameState.current = next;
  session.pendingTransition = false;
  clearObjectiveMarker();
  setPromptLabel(null);
  // Kertas / kenangan yang masih dipegang tidak terbawa ke babak lain (mis. Pilih Babak di tengah dialog)
  for (const k of ['paperOff', 'itemOff', 'petOff']) handAction(k);
  console.debug('[State →]', next, '| AP:', gameState.affectionPoints, '| dingin:', gameState.coldChoices);

  switch (next) {

    // ── Babak 1: Di Dalam Kelas ─────────────────────────────────
    case GAME_STATES.EKSPLORASI_1:
      // Varian "sore hujan": acak di awal cerita (lebih sering di New Game+)
      gameState.rainy = window.__forceRain !== undefined ? !!window.__forceRain
        : Math.random() < (getPlayCount() > 0 ? 0.4 : 0.15);
      enterChapter('B1');
      logChapter(CHAPTERS.B1);
      showChapterCard(1, CARD.B1, () => {
        if (gameState.rainy) setTimeout(() => showToast(L('🌧 Sore ini mendung — gerimis mulai turun di luar jendela.', '🌧 It\'s overcast this afternoon — a drizzle is starting outside.'), 4200), 9800);
        setHint(L('Ada catatan terlipat di mejamu — dekati dan tekan [E]', 'There\'s a folded note on your desk — walk up and press [E]'));
        setObjectiveMarker(NOTE_POS.x, 1.35, NOTE_POS.z);
        updateHUD();
        setTimeout(() => showToast(L('📝 Sepertinya ada sesuatu di atas mejamu...', '📝 Looks like there\'s something on your desk...'), 4000), 300);
        setTimeout(() => showToast(TOUCH
          ? L('👣 Joystick kiri untuk berjalan — ketuk 🏃 untuk berlari', '👣 Left joystick to walk — tap 🏃 to run')
          : L('👣 Kamu berjalan sepelan Mika — tahan Shift untuk berlari', '👣 You walk at Mika\'s pace — hold Shift to run'), 4200), 4800);
      });
      break;

    case GAME_STATES.MINIGAME_2_ENGKLEK:
      setHint('');
      startEngklekMinigame(controls, switchState);
      break;

    // ── Babak 2: Di Lorong — Mika berdiri, lalu berjalan ke meja SOS ──
    case GAME_STATES.EKSPLORASI_2:
      if (gameState.engklekWon) unlock('engklek');
      if (opts.restore) { restoreBabak2(); break; }
      runDialog(story.engklekScript(gameState.engklekWon), beginBabak2, { lookAtMika: true });
      break;

    case GAME_STATES.MINIGAME_3_SOS:
      setHint('');
      startSosMinigame(controls, switchState);
      break;

    // ── Babak 3: Menuju Ujung Lorong (atau Bad End) ─────────────
    case GAME_STATES.EKSPLORASI_3:
      if (gameState.sosWon) unlock('sos');
      if (opts.restore) { restoreBabak3(); break; }
      // Pilihan ke-3 ada di percakapan ini; cabang Bad End menyambung otomatis
      runDialog(story.sosScript(gameState.sosWon), () => {
        if (story.isBadEndRoute()) badEndWalkAway();
        else beginBabak3();
      }, { lookAtMika: true });
      break;

    // ── Babak 4: Pintu Terkunci (gembok) ────────────────────────
    case GAME_STATES.MINIGAME_4_GEMBOK:
      setHint('');
      if (opts.restore) {
        teleport(CX - 0.3, EXIT_Z - 1.1, { x: CX + 0.4, y: 1.35, z: END_Z });
        placeMikaStanding(MIKA_END.x, MIKA_END.z, faceRotation(MIKA_END.x, MIKA_END.z, CX - 0.3, EXIT_Z - 1.1));
      }
      enterChapter('B4');
      logChapter(CHAPTERS.B4);
      gameState.gembokUsedLog = false;
      runDialog(story.gembokScript, () => {
        showChapterCard(4, CARD.B4, () => startGembokMinigame(controls, switchState));
      }, { lookAtMika: true });
      break;

    // ── Babak 5: Pintu terbuka → Mika keluar → Labirin ──────────
    case GAME_STATES.MINIGAME_5_LABIRIN:
      if (gameState.gembokWon && !gameState.gembokUsedLog) unlock('gembok');
      saveCheckpointNow('B5');
      enterChapter('B5');
      logChapter(CHAPTERS.B5);
      setupDoorCinematic();
      openEndDoor();
      sfxDoor();
      // Pintu sempat terlihat berayun dulu, baru Mika bicara
      setTimeout(() => {
        const script = gameState.gembokWon ? story.labirinWinScript : story.labirinLoseScript;
        runDialog(script, mikaLeavesThroughDoor, { lookAtMika: true });
      }, 1600);
      break;

    // ── Babak 5: Labirin pagar tanaman 3D ───────────────────────
    case GAME_STATES.LABIRIN_3D:
      enterMaze();
      break;

    // ── Epilog: Taman Belakang ──────────────────────────────────
    case GAME_STATES.EPILOG_TAMAN: {
      if (gameState.labirinWon) unlock('labirin');
      if (gameState.engklekWon && gameState.sosWon && gameState.gembokWon && gameState.labirinWon) unlock('sempurna');
      stopMaze();
      saveCheckpointNow('EP');
      enterChapter('EP');
      session.pendingTransition = true;
      const begin = () => {
        logChapter(CHAPTERS.EP);
        showChapterCard(CARD.EP_KICKER, CARD.EP, () => {
          session.pendingTransition = false;
          setHint(L('Mika menunggumu di bangku taman — dekati dan tekan [E]', 'Mika is waiting on the garden bench — walk up and press [E]'));
          setObjectiveMarker(MIKA_BENCH.x, 2.1, MIKA_BENCH.z);
          maybeResumeLock();
        });
      };
      // Dari labirin: pemain berjalan sendiri melewati gerbang — tanpa layar gelap
      if (opts.fromMaze) { enterGarden({ keepPosition: true }); begin(); }
      else fadeTransition(600, () => { enterGarden(); begin(); });
      break;
    }

    // ── Jalan-jalan Sore (mode bebas setelah tamat) ─────────────
    case GAME_STATES.JALAN_JALAN:
      beginFreeRoam();
      break;

    // ── Routing ending ───────────────────────────────────────────
    case GAME_STATES.ENDING_C:
      if ((hasAllFragments() && !getTrueEnd()) || window.__forceTrueEnd) {
        switchState(GAME_STATES.ENDING_T);
      } else if (gameState.secretRoute) {
        switchState(GAME_STATES.ENDING_S);
      } else if (gameState.finalWarm && gameState.affectionPoints >= RULES.BEST_END_MIN_AP) {
        switchState(GAME_STATES.ENDING_BEST);
      } else {
        switchState(GAME_STATES.ENDING_A);
      }
      break;

    case GAME_STATES.ENDING_BEST:
      // Mika menggenggam tangan → kamera menoleh pelan ke matahari senja →
      // kamera mundur memperlihatkan Cuking & Mika duduk berdua menghadap senja
      runDialog(story.bestEndScript, () => {
        session.pendingTransition = true;
        session.cinematicShot = duoSunsetShot();
        setTimeout(() => fadeTransition(900, () => showEnding('BEST')), 4300);
      }, { lookAtMika: true });
      break;

    case GAME_STATES.ENDING_A:
      runDialog(story.bittersweetEndScript, () => {
        session.pendingTransition = true;
        session.cinematicShot = duoDuskShot();
        setTimeout(() => fadeTransition(900, () => showEnding('A')), 3400);
      }, { lookAtMika: true });
      break;

    case GAME_STATES.ENDING_T:
      // True End: surat utuh → pilihan terakhir (tetap / lepaskan)
      runDialog(story.trueEndScript, () => {
        session.pendingTransition = true;
        session.cinematicShot = gameState.trueRelease ? duoSunsetShot() : duoDuskShot();
        setTimeout(() => fadeTransition(1200, () => showEnding('T')), 3800);
      }, { lookAtMika: true });
      break;

    case GAME_STATES.ENDING_S:
      // Layar "rusak" di tengah percakapan, lalu mati seperti TV tabung
      runDialog(story.secretEndScript, () => crtOff(() => showEnding('S')), { lookAtMika: true });
      break;

    case GAME_STATES.ENDING_B:
      // Bad End: Mika sudah berjalan pergi (badEndScript di akhir dialog SOS)
      setHint('');
      session.pendingTransition = true;
      fadeTransition(600, () => { hideMika(); showEnding('B'); });
      break;
  }
}

// ── Babak 2 ──────────────────────────────────────────────────────
// Lorong antar-kolom meja di sisi kiri bangku Mika (tengah antara kolom ke-1 & ke-2)
const AISLE_B2_X = (CLASS_LAYOUT.pairs[0] + CLASS_LAYOUT.pairs[1]) / 2;
const MIKA_STAND_B2 = { x: AISLE_B2_X, z: NPC_SEAT_POS.z + 0.3 }; // bergeser dari kursi kirinya ke lorong
const PATH_B2 = [
  { x: AISLE_B2_X, z: NPC_SEAT_POS.z + 0.6 },
  { x: AISLE_B2_X, z: 4.4 },                     // lorong antar-meja → belakang kelas
  { x: -3.8,  z: 5.9, onReach: mikaOpensBackDoor },
  { x: -3.8,  z: 8.2 },                          // lewat pintu belakang
  { x: -2.75, z: 18.6 },
  { x: -2.75, z: 21.0 },                         // memutar ke balik meja SOS
  MIKA_SOS,
];

function beginBabak2() {
  session.pendingTransition = true; // input ditahan selama kartu babak
  saveCheckpointNow('B2', { backDoorOpen: true }); // Mika selalu membuka pintu belakang
  enterChapter('B2');
  logChapter(CHAPTERS.B2);
  session.corridorHints = true;
  setMikaExpression('senyum');
  showChapterCard(2, CARD.B2, () => {
    session.pendingTransition = false;
    // Mika bangkit dari bangkunya, bergeser ke lorong antar-bangku, lalu berjalan
    mikaStandUp(MIKA_STAND_B2, {
      faceTo: PATH_B2[0],
      onDone: () => {
        if (gameState.current !== GAME_STATES.EKSPLORASI_2) return;
        walkMika(PATH_B2, { faceAt: { x: CX, z: 10 }, onArrive: onMikaAtSos });
        chatterEvent('walkStart', 'b2');
      },
    });
    setHint(L('Ikuti Mika ke lorong — ia akan menunggumu di meja kuning', 'Follow Mika into the hallway — she\'ll wait for you at the yellow table'));
    setObjectiveMarker(CX, 2.0, SOS_Z);
    updateHUD();
    requestLock();
  });
}

function onMikaAtSos() {
  if (gameState.current !== GAME_STATES.EKSPLORASI_2) return;
  mikaWave();
  setHint(L('Mika menunggumu di meja kuning — dekati dan tekan [E] untuk main SOS', 'Mika is waiting at the yellow table — walk up and press [E] to play SOS'));
  showToast(L('💬 "Sini, sini! Kita main SOS!" — Mika', '💬 "Over here! Let\'s play SOS!" — Mika'), 3500);
}

function restoreBabak2() {
  enterChapter('B2');
  logChapter(CHAPTERS.B2);
  teleport(-3.8, 4.6, { x: -3.8, y: 1.4, z: 14 });
  placeMikaStanding(MIKA_SOS.x, MIKA_SOS.z, faceRotation(MIKA_SOS.x, MIKA_SOS.z, CX, 10));
  setMikaExpression('senyum');
  session.pendingTransition = true;
  showChapterCard(2, CARD.B2, () => {
    session.pendingTransition = false;
    setHint(L('Mika menunggumu di meja kuning — dekati dan tekan [E] untuk main SOS', 'Mika is waiting at the yellow table — walk up and press [E] to play SOS'));
    setObjectiveMarker(CX, 2.0, SOS_Z);
    maybeResumeLock();
  });
}

// ── Babak 3 ──────────────────────────────────────────────────────
const PATH_B3 = [
  { x: -2.75, z: 21.2 },
  { x: -2.75, z: 42.7 },
  MIKA_END,
];
const HINT_B3_WAIT = L('Mika menunggumu di ujung lorong — dekati lingkaran pink dan tekan [E]',
  'Mika is waiting at the end of the hallway — walk up to the pink circle and press [E]');

function beginBabak3() {
  session.pendingTransition = true;
  saveCheckpointNow('B3');
  enterChapter('B3');
  logChapter(CHAPTERS.B3);
  showChapterCard(3, CARD.B3, () => {
    session.pendingTransition = false;
    if (gameState.wantHideSeek) { startHideSeek(); return; }
    walkMika(PATH_B3, {
      faceAt: { x: CX, z: SOS_Z },
      onArrive: () => {
        if (gameState.current === GAME_STATES.EKSPLORASI_3) {
          mikaWave();
          setHint(HINT_B3_WAIT);
        }
      },
    });
    chatterEvent('walkStart', 'b3');
    setHint(L('Ikuti Mika ke ujung lorong', 'Follow Mika to the end of the hallway'));
    setObjectiveMarker(CX, 2.4, EXIT_Z);
    updateHUD();
    requestLock();
    setTimeout(() => showToast(L('🔒 Pintu di ujung lorong digembok. Mika berjalan ke sana.', '🔒 The door at the end of the hallway is padlocked. Mika walks toward it.'), 4500), 800);
  });
}

function restoreBabak3() {
  enterChapter('B3');
  logChapter(CHAPTERS.B3);
  teleport(-3.0, 18.8, { x: -3.0, y: 1.4, z: 30 });
  placeMikaStanding(MIKA_END.x, MIKA_END.z, faceRotation(MIKA_END.x, MIKA_END.z, CX, SOS_Z));
  setMikaExpression('senyum');
  session.pendingTransition = true;
  showChapterCard(3, CARD.B3, () => {
    session.pendingTransition = false;
    setHint(HINT_B3_WAIT);
    setObjectiveMarker(CX, 2.4, EXIT_Z);
    maybeResumeLock();
  });
}

// ── Petak umpet (opsional) ────────────────────────────────────────
const HIDE_SEEK_TIME = 75;
let hideSeek = null; // { spot, timeLeft, nextGiggle }

function hideSpots() {
  const room = i => {
    const slot = corridorDoors[i].slot;
    const c = i === 0 ? classChair(0, 1, 3) : classChair(3, -1, 3); // kursi dalam baris paling belakang
    return { id: `kelas${i}`, door: corridorDoors[i], seat: sideRoomToWorld(slot, c.x, -0.32, c.z - 0.1), rotY: sideRoomTransform(slot).rotY };
  };
  return [
    { id: 'kantin', door: canteenDoor, seat: new THREE.Vector3(7.22, -0.31, 38.6), rotY: Math.PI / 2 },
    room(0), room(3),
  ];
}

/** Mika bersembunyi (duduk di salah satu ruangan); pemain mencarinya. */
function startHideSeek() {
  session.pendingTransition = true;
  setHint('');
  fadeTransition(600, () => {
    const spots = hideSpots();
    const spot = spots[window.__forceHideSpot != null ? window.__forceHideSpot : Math.floor(Math.random() * spots.length)];
    if (!spot.door.isOpen) {
      openCorridorDoor(spot.door, { instant: true, secretCollected: gameState.secretItemCollected, memoriesCollected: gameState.memories });
    }
    placeMikaSitting(spot.seat, spot.rotY);
    setMikaExpression('senang');
    hideSeek = { spot, timeLeft: HIDE_SEEK_TIME, nextGiggle: 9 };
    session.pendingTransition = false;
    clearObjectiveMarker();
    setHint(L('Petak umpet! Temukan Mika — dengarkan cekikikannya', 'Hide-and-seek! Find Mika — listen for her giggles'));
    showToast(L('🙈 ...8, 9, 10! Siap atau tidak, aku datang!', "🙈 ...8, 9, 10! Ready or not, here I come!"), 3500);
    requestLock();
  });
}

function updateHideSeek(delta, acting) {
  if (!hideSeek || !acting) return;
  hideSeek.timeLeft -= delta;
  hideSeek.nextGiggle -= delta;
  if (hideSeek.nextGiggle <= 0) {
    hideSeek.nextGiggle = 11;
    const s = hideSeek.spot.seat;
    const d = dist2D(s.x, s.z);
    sfxItemNear();
    showToast(d < 6 ? L('🤭 (Cekikikan pelan... dekat sekali!)', '🤭 (A soft giggle... very close!)')
      : d < 14 ? L('🤭 (Terdengar cekikikan... tidak terlalu jauh.)', '🤭 (A giggle... not too far away.)')
      : L('🤭 (Cekikikan samar dari kejauhan...)', '🤭 (A faint giggle in the distance...)'), 2600);
  }
  if (hideSeek.timeLeft <= 0) endHideSeek(false);
}

function endHideSeek(found) {
  if (!hideSeek) return;
  hideSeek = null;
  gameState.hideSeekFound = found;
  if (found) unlock('petakumpet');
  const toEnd = () => {
    session.pendingTransition = true;
    fadeTransition(500, () => {
      placeMikaStanding(MIKA_END.x, MIKA_END.z, faceRotation(MIKA_END.x, MIKA_END.z, CX, SOS_Z));
      setMikaExpression('senyum');
      session.pendingTransition = false;
      setHint(HINT_B3_WAIT);
      setObjectiveMarker(CX, 2.4, EXIT_Z);
      maybeResumeLock();
    });
  };
  if (found) { runDialog(story.hideSeekFoundScript, toEnd, { lookAtMika: true }); return; }
  // Waktu habis: Mika keluar dari persembunyian & menghampiri pemain di dekat meja SOS
  session.pendingTransition = true;
  fadeTransition(500, () => {
    teleport(CX - 0.4, SOS_Z - 1.6, { x: CX + 0.8, y: 1.4, z: SOS_Z - 0.4 });
    placeMikaStanding(CX + 0.8, SOS_Z - 0.4, faceRotation(CX + 0.8, SOS_Z - 0.4, CX - 0.4, SOS_Z - 1.6));
    session.pendingTransition = false;
    runDialog(story.hideSeekTimeoutScript, toEnd, { lookAtMika: true });
  });
}

/** Bad End: Mika berbalik dan berjalan menjauh (langkah lesu), kamera mengikutinya. */
function badEndWalkAway() {
  session.pendingTransition = true;
  setHint('');
  setMikaExpression('sedih');
  walkMika([{ x: -2.75, z: 21.4 }, { x: -2.75, z: 36 }], { hurry: false, speed: 1.05, sad: true });
  session.cinematicTrackMika = true;
  setTimeout(() => {
    if (gameState.current === GAME_STATES.EKSPLORASI_3) session.cinematicShot = overShoulderShot();
  }, 1300);
  setTimeout(() => {
    session.cinematicTrackMika = false;
    switchState(GAME_STATES.ENDING_B);
  }, 3800);
}

// ── Babak 5 ──────────────────────────────────────────────────────
/** Pemain & Mika di depan pintu akhir lorong; kamera menoleh ke pintu. */
function setupDoorCinematic() {
  setHint('');
  hideExitProp(); // tiang & bolanya menghalangi pandangan ke pintu
  const px = CX - 0.3, pz = EXIT_Z - 1.1;
  teleport(px, pz);
  const mx = CX + 0.55, mz = END_Z - 1.4;
  placeMikaStanding(mx, mz, faceRotation(mx, mz, px, pz));
  session.cinematicLookTarget = new THREE.Vector3(CX + 0.25, 1.35, END_Z - 0.6);
}

/** Mika berjalan keluar lewat pintu (sambil melambai), "hilang" ke dalam cahaya sore → labirin. */
function mikaLeavesThroughDoor() {
  session.pendingTransition = true;
  session.cinematicTrackMika = true;
  setMikaExpression('senang');
  walkMika([{ x: CX + 0.2, z: END_Z - 0.3, onReach: mikaWave }, { x: CX, z: OUTSIDE_LIGHT_Z + 0.4 }], {
    hurry: false,
    onArrive: () => {
      session.cinematicTrackMika = false;
      hideMika();
      fadeTransition(700, () => switchState(GAME_STATES.LABIRIN_3D));
    },
  });
}

// ── Labirin pagar tanaman 3D ─────────────────────────────────────
const mazeSeed = () => 4182 + getPlayCount() * 7919;
let _mazeHelped = false;

/** Pemain muncul di pintu belakang gedung, di depan labirin; Mika menunggu di taman. */
function enterMaze() {
  session.pendingTransition = true;
  buildMaze(mazeSeed());
  applyGardenAtmosphere(camera);
  setAmbience('taman');
  player.bounds = MAZE_BOUNDS;
  player.eyeHeight = EYE_HEIGHT;
  cukingStand();
  session.cinematicLookTarget = null;
  teleport(MAZE_SPAWN.x, MAZE_SPAWN.z, { x: 0, y: 1.5, z: MAZE_SPAWN.z + 6 });
  placeMikaSitting(MIKA_BENCH_SEAT, 0); // Mika sudah duduk di bangku taman
  setMikaExpression('senyum');
  _mazeHelped = false;
  startMaze({
    difficulty: getDifficulty(),
    onTimeout: onMazeTimeout,
    onExit: () => {
      gameState.labirinWon = true;
      awardMinigame('labirin', true, { helped: _mazeHelped });
      switchState(GAME_STATES.EPILOG_TAMAN, { fromMaze: true });
    },
  });
  showChapterCard(5, CARD.B5, () => {
    session.pendingTransition = false;
    setHint(L('Temukan jalan menembus labirin menuju gerbang taman — dengarkan suara Mika', 'Find your way through the maze to the garden gate — listen for Mika\'s voice'));
    setObjectiveMarker(MAZE_EXIT_POS.x, 2.4, MAZE_EXIT_POS.z);
    runMaze();
    requestLock();
  });
}

/** Waktu habis → Coba lagi · Minta bantuan Mika (jejak kelopak) · Lewati. */
function onMazeTimeout() {
  resetMoveState();
  session.panel = { id: 'maze-outcome', onKey: () => {} };
  if (isPointerLocked()) controls.unlock();
  const done = () => { session.panel = null; maybeResumeLock(); };
  showOutcome({
    won: false,
    title: L('Waktunya habis...', "Time's up..."),
    detail: L('Dari balik pagar tanaman terdengar suara Mika: "Cuking~? Kamu masih di sana?"', 'From beyond the hedges you hear Mika: "Cuking~? Are you still there?"'),
    onRetry: () => { teleport(MAZE_SPAWN.x, MAZE_SPAWN.z, { x: 0, y: 1.5, z: MAZE_SPAWN.z + 6 }); resetMazeTimer(); done(); },
    onHelp: () => { _mazeHelped = true; enablePetals(); resetMazeTimer(60); done(); },
    onContinue: () => {
      session.panel = null;
      gameState.labirinWon = false;
      awardMinigame('labirin', false);
      switchState(GAME_STATES.EPILOG_TAMAN);
    },
  });
}

// ── Epilog ───────────────────────────────────────────────────────
let _gardenWaved = false;

/** Pindah ke taman belakang: langit senja, cahaya hangat, batas dunia baru. */
function enterGarden({ keepPosition = false } = {}) {
  buildMaze(mazeSeed()); // labirin tetap terlihat di balik pagar (mis. setelah melanjutkan checkpoint)
  applyGardenAtmosphere(camera);
  setBGMTheme('epilog');
  setAmbience('taman');
  player.bounds    = GARDEN_BOUNDS;
  player.eyeHeight = EYE_HEIGHT;
  cukingStand();
  session.cinematicLookTarget = null;
  if (!keepPosition) teleport(GARDEN_SPAWN.x, GARDEN_SPAWN.z, { x: MIKA_BENCH.x, y: 1.0, z: MIKA_BENCH.z });
  placeMikaSitting(MIKA_BENCH_SEAT, 0);
  setMikaExpression('senyum');
  _gardenWaved = false;
}

/** Duduk di samping Mika → percakapan terakhir → ending. */
function sitWithMika() {
  session.pendingTransition = true;
  clearObjectiveMarker();
  setHint('');
  hideBubble();
  fadeTransition(350, () => {
    player.eyeHeight = SEATED_EYE_HEIGHT;
    // Pandangan ke depan (taman & langit senja) dengan Mika di sisi kiri
    teleport(PLAYER_BENCH_SEAT.x, PLAYER_BENCH_SEAT.z, { x: MIKA_BENCH.x - 1.6, y: 1.0, z: MIKA_BENCH.z - 4 });
    cukingSit(PLAYER_BENCH_SEAT, 0); // bangku menghadap -Z
    session.pendingTransition = false;
    runDialog(story.finalScript, () => switchState(GAME_STATES.ENDING_C), { lookAtMika: true });
  });
}

// ── Ending ───────────────────────────────────────────────────────
function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Ringkasan teks untuk disalin (bahan catatan playtest). */
function buildSummary(id, info) {
  const t = gameState.choiceTones;
  const yes = v => (v ? '✓' : '✗');
  const lines = [
    L('Surat dari M — ringkasan permainan', 'Letter from M — playthrough summary'),
    `${L('Ending', 'Ending')}: ${info.title}`,
    `${L('Poin afeksi', 'Affection points')}: ${gameState.affectionPoints}`,
    `${L('Waktu bermain', 'Play time')}: ${fmtTime(gameState.playTime)}`,
    `${L('Pilihan', 'Choices')}: ${L('hangat', 'warm')} ${t.warm} · ${L('netral', 'neutral')} ${t.neutral} · ${L('dingin', 'cold')} ${t.cold}`,
    `Minigame: Engklek ${yes(gameState.engklekWon)} · SOS ${yes(gameState.sosWon)} · ${L('Gembok', 'Padlock')} ${yes(gameState.gembokWon)} · ${L('Labirin', 'Maze')} ${yes(gameState.labirinWon)}`,
    `${L('Kenangan', 'Memories')}: ${gameState.memories.length}/${story.MEMORY_IDS.length} · ${L('Surat rahasia', 'Secret letter')}: ${yes(gameState.secretItemFound)}`,
    `${L('Terlambat di', 'Late in')}: ${gameState.lateChapters.length ? gameState.lateChapters.join(', ') : '-'}`,
    `${L('Cuaca', 'Weather')}: ${gameState.rainy ? L('gerimis', 'drizzle') : L('cerah', 'clear')} · ${L('Fragmen surat', 'Letter fragments')}: ${getFragments().length}/${ENDING_IDS.length}`,
    `${L('Pencapaian baru', 'New achievements')}: ${unlockedThisSession.length ? unlockedThisSession.map(a => achievementInfo(a).title).join(', ') : '-'}`,
    `${L('Perangkat', 'Device')}: ${TOUCH ? L('layar sentuh', 'touch') : 'mouse/keyboard'} · ${L('Grafis', 'Graphics')}: ${getSettings().graphics} · ${L('Bahasa', 'Language')}: ${LANG}`,
    `${L('Tanggal', 'Date')}: ${new Date().toLocaleString(LANG === 'en' ? 'en-GB' : 'id-ID')}`,
  ];
  return lines.join('\n');
}

function showEnding(id) {
  const isTrue = id === 'T';
  const trueChoice = gameState.trueRelease ? 'lepas' : 'tetap';
  const info = isTrue ? story.TRUE_END_INFO[trueChoice] : story.ENDING_INFO[id];
  const isNew = isTrue ? getTrueEnd() !== trueChoice : !getEndings()[id];
  const fragNew = !isTrue && !getFragments().includes(id);
  if (isTrue) { recordTrueEnd(trueChoice); unlock('sejati'); }
  else recordEnding(id); // + hapus checkpoint, tambah hitungan New Game+
  session.ended = true;
  logEvent('ending', { ending: isTrue ? `T-${trueChoice}` : id, ap: gameState.affectionPoints, detikMain: Math.round(gameState.playTime || 0),
    kenangan: gameState.memories.length, petunjuk: (gameState.clues || []).length, terlambat: gameState.lateChapters.join(' ') || '-' });
  setAmbience(null);
  setRainSound(0);
  setMikaLayer(0);
  showClock(false);
  hideBubble();
  clearFx();
  setMikaHoldHand(false);
  setViewmodelReach(false);
  setCukingHoldHand(false);
  handAction('paperOff');
  session.cinematicShot = null;
  session.cinematicTrackMika = false;

  // Pencapaian akhir cerita
  const t = gameState.choiceTones;
  const reachedGarden = id !== 'B';
  if (reachedGarden && t.warm >= 4 && t.cold === 0 && t.neutral === 0) unlock('hangat');
  if (reachedGarden && gameState.lateChapters.length === 0) unlock('tepat');
  if (reachedGarden && !gameState.guideUsed) unlock('mandiri');
  if (ENDING_IDS.every(k => getEndings()[k])) unlock('semua');

  const unlocked = ENDING_IDS.filter(k => getEndings()[k]).length;
  showEndingScreen(`${info.icon} ${info.title}`, info.msg, info.color, controls, {
    memories: gameState.memories.length,
    memoriesTotal: story.MEMORY_IDS.length,
    endingsUnlocked: unlocked,
    endingsTotal: ENDING_IDS.length,
    isNew,
    playTime: fmtTime(gameState.playTime),
    tones: { ...t },
    lateCount: gameState.lateChapters.length,
    newAchievements: unlockedThisSession.map(a => achievementInfo(a)),
    summary: buildSummary(id, info),
    onReply: isTrue ? () => openLetterReply() : null,
    fragment: isTrue
      ? { whole: true, lines: story.FRAGMENT_ORDER.map(k => story.FRAGMENTS[k].text) }
      : { n: story.FRAGMENTS[id].n, text: story.FRAGMENTS[id].text, got: getFragments().length, total: ENDING_IDS.length, isNew: fragNew },
  });
}

// ═══════════════════════════════════════════════════════════════
// INTERAKSI
// ═══════════════════════════════════════════════════════════════
const INTERACT_DIST_DOOR   = 1.5; // pintu belakang, pintu kelas lorong, meja SOS
const INTERACT_DIST_NOTE   = 1.5; // catatan di meja
const INTERACT_DIST_ITEM   = 1.6; // surat bersegel di meja guru
const INTERACT_DIST_MEMORY = 1.4; // kenangan di atas meja siswa
const INTERACT_DIST_EXIT   = 2.0; // prop trigger akhir lorong
const INTERACT_DIST_NPC    = 2.5; // ngobrol dengan Mika di kelas
const INTERACT_DIST_BENCH  = 2.0; // duduk di bangku taman
const SECRET_HINT_DIST     = 3.0; // jarak hint "cahaya pink" dari pintu kelas rahasia

const LBL = {
  bench:      L('Duduk di samping Mika', 'Sit next to Mika'),
  note:       L('Baca Catatan', 'Read the Note'),
  npc:        L('Ngobrol dengan Mika', 'Talk to Mika'),
  npcEarly:   L('Sapa', 'Say hi'),
  backDoor:   L('Buka Pintu Belakang', 'Open the Back Door'),
  classDoor:  L('Masuk kelas kosong (±2 menit)', 'Enter the empty classroom (±2 min)'),
  canteen:    L('Masuk kantin (±5 menit)', 'Enter the canteen (±5 min)'),
  secret:     L('Ambil Surat Bersegel', 'Take the Sealed Letter'),
  take:       L('Ambil', 'Take'),
  sos:        L('Main SOS bareng Mika', 'Play SOS with Mika'),
  exit:       L('Bicara dengan Mika', 'Talk to Mika'),
  stand:      L('Berdiri', 'Stand Up'),
};

/** Tentukan SATU interaksi yang tersedia saat ini. */
function evaluateInteraction() {
  if (!canPlayerAct()) return null;
  if (isSeated()) return isSettled() ? { id: 'stand', label: LBL.stand } : null;
  const main = mainInteraction(), seat = findSeat();
  if (!main || !seat) return main || seat;
  // Kegiatan yang punya titik tatap (mengobrol, memeriksa benda, piket) menjangkau cukup jauh:
  // kursi di dekatnya tetap bisa diduduki selama kursinyalah yang lebih ditatap pemain.
  return main.look && seat.aim > aimAt(main.look) + 0.05 ? seat : main;
}

/** Interaksi cerita & benda (urutan = prioritas). look = titik tatapnya, lihat evaluateInteraction(). */
function mainInteraction() {
  const s = gameState.current;

  if (s === GAME_STATES.EPILOG_TAMAN) {
    return dist2D(MIKA_BENCH.x, MIKA_BENCH.z) <= INTERACT_DIST_BENCH
      ? { id: 'bench', label: LBL.bench } : null;
  }

  if (s === GAME_STATES.EKSPLORASI_1) {
    if (!gameState.noteRead && dist2D(NOTE_POS.x, NOTE_POS.z) <= INTERACT_DIST_NOTE) {
      return { id: 'note', label: LBL.note };
    }
    // Posisi bangku tetap (bukan posisi model VRM) — game tetap jalan walau model gagal dimuat
    if (dist2D(NPC_SEAT_POS.x, NPC_SEAT_POS.z) < INTERACT_DIST_NPC) {
      const look = getMikaHeadPosition() || new THREE.Vector3(NPC_SEAT_POS.x, 1.1, NPC_SEAT_POS.z);
      return gameState.noteRead ? { id: 'npc', label: LBL.npc, look } : { id: 'npcEarly', label: LBL.npcEarly, look };
    }
    return findPiket() || findInspectable();
  }

  if (!doors.backOpen && dist2D(P_BACK_DOOR.x, P_BACK_DOOR.z) <= INTERACT_DIST_DOOR) {
    return { id: 'backDoor', label: LBL.backDoor };
  }
  // Meja SOS berdiri di depan pintu XI-C: bila keduanya terjangkau, yang lebih dekat menang
  const sosDist = s === GAME_STATES.EKSPLORASI_2 ? dist2D(P_SOS.x, P_SOS.z) : Infinity;
  for (const d of corridorDoors) {
    const dd = dist2D(d.slotX, d.slotZ);
    if (!d.isOpen && dd <= INTERACT_DIST_DOOR && !(sosDist <= INTERACT_DIST_DOOR && sosDist < dd)) {
      return { id: 'corridorDoor', label: d.isCanteen ? LBL.canteen : LBL.classDoor, door: d };
    }
  }
  if (secretItem.visible && !gameState.secretItemCollected
      && dist2D(SECRET_ITEM_POS.x, SECRET_ITEM_POS.z) <= INTERACT_DIST_ITEM) {
    return { id: 'secret', label: LBL.secret };
  }
  for (const m of memoryItems) {
    if (m.mesh.visible && dist2D(m.pos.x, m.pos.z) <= INTERACT_DIST_MEMORY) {
      return { id: 'memory', label: `${LBL.take} ${m.name}`, item: m };
    }
  }
  if (s === GAME_STATES.EKSPLORASI_2 && dist2D(P_SOS.x, P_SOS.z) <= INTERACT_DIST_DOOR) {
    return { id: 'sos', label: LBL.sos };
  }
  if (s === GAME_STATES.EKSPLORASI_3 && hideSeek) {
    const h = getMikaHeadPosition();
    if (h && dist2D(h.x, h.z) < 2.4) {
      const dir = camera.getWorldDirection(new THREE.Vector3());
      if (h.clone().sub(camera.position).normalize().dot(dir) > 0.35) return { id: 'found', label: L('Ketemu kamu, Mika!', 'Found you, Mika!') };
    }
  }
  // Rara & papan congklak berdekatan: pilih yang lebih dekat dengan pemain
  const rara = findRara(), ck = findCongklak();
  if (rara) rara.look = getRaraHead();
  if (ck) ck.look = new THREE.Vector3(CONGKLAK_POS.x, CONGKLAK_POS.y, CONGKLAK_POS.z);
  if (rara && ck) return dist2D(RARA_POS.x, RARA_POS.z) <= dist2D(CONGKLAK_POS.x, CONGKLAK_POS.z) ? rara : ck;
  if (rara || ck) return rara || ck;
  if (s === GAME_STATES.EKSPLORASI_3 && !hideSeek && dist2D(P_EXIT.x, P_EXIT.z) <= INTERACT_DIST_EXIT && mikaArrived()) {
    return { id: 'exit', label: LBL.exit };
  }
  const fav = findFavorInteraction(); // titipan teman (HP)
  if (fav) return fav;
  const oy = findOyenInteraction();   // misi Oyen
  if (oy) return oy;
  const st = findStudent(playerGroup.position.x, playerGroup.position.z, camera.getWorldDirection(_camDir));
  if (st && st.d < 1.5) return { id: 'student', label: L('Sapa', 'Say Hi'), student: st, look: new THREE.Vector3(st.x, st.y, st.z) };
  return findPiket() || findInspectable();
}
const _camDir = new THREE.Vector3();

let activeInteraction = null;
let _promptLabel = null;
function setPromptLabel(label) {
  if (label === _promptLabel) return; // hindari tulis DOM tiap frame
  _promptLabel = label;
  if (label) showPrompt(label); else hidePrompt();
}

/** Tombol E ditekan saat menjelajah. */
export function interact() {
  if (activeInteraction && canPlayerAct()) performInteraction(activeInteraction);
}
/** Ada interaksi yang bisa dilakukan sekarang (tombol aksi layar sentuh menyala). */
export function hasInteraction() { return !!activeInteraction; }

function performInteraction(it) {
  activeInteraction = null;
  setPromptLabel(null);

  switch (it.id) {
    case 'note':
      gameState.noteRead = true;
      sfxCollect();
      clearObjectiveMarker();
      reachAndHold(NOTE_POS, () => { noteGroup.visible = false; }, 'paper', { paper: 'note' });
      runDialog(story.noteScript, () => {
        handAction('paperOff');
        setHint(L('Temui Mika di bangkunya — dua baris di depan mejamu', 'Find Mika at her seat — two rows in front of your desk'));
        setObjectiveMarker(NPC_SEAT_POS.x, 2.4, NPC_SEAT_POS.z);
        setTimeout(() => showToast(TOUCH
          ? L('📜 Tekan ☰ kapan saja untuk membaca ulang dialog.', '📜 Tap ☰ any time to reread the dialogue.')
          : L('📜 Tekan [L] kapan saja untuk membaca ulang dialog.', '📜 Press [L] any time to reread the dialogue.'), 4500), 600);
      }, { lookAtMika: true });
      break;

    case 'npcEarly':
      runDialog(story.mikaEarlyScript, null, { lookAtMika: true });
      break;

    case 'npc':
      clearObjectiveMarker();
      runDialog(story.mikaIntroScript, () => {
        // Kunci input selama fade agar dialog tidak terpicu dua kali
        session.pendingTransition = true;
        fadeTransition(350, () => switchState(GAME_STATES.MINIGAME_2_ENGKLEK));
      }, { lookAtMika: true });
      break;

    case 'backDoor':
      reachForHandle(backDoorHandle(), BACK_DOOR_SWING);
      openBackDoor(false, HANDLE_WAIT);
      break;

    case 'corridorDoor': {
      const d = it.door;
      reachForHandle(corridorDoorHandle(d, playerGroup.position), d.swing);
      openCorridorDoor(d, { wait: HANDLE_WAIT, secretCollected: gameState.secretItemCollected, memoriesCollected: gameState.memories });
      spendTime(d.isCanteen ? 5 : 2);
      if (d.isCanteen) {
        setTimeout(() => showToast(L('🍞 Kantin sekolah — sepi, tapi aroma gorengan masih tercium.', '🍞 The school canteen — empty, but it still smells of fried snacks.'), 4200), 500);
      } else if (d.isSecret && !gameState.secretItemCollected) {
        setTimeout(() => showToast(L('✨ Ada amplop bersegel di meja guru...', '✨ There\'s a sealed envelope on the teacher\'s desk...'), 4000), 500);
      } else if (d.memory && d.memory.mesh.visible) {
        setTimeout(() => showToast(L('✦ Ada sesuatu yang berkilau di atas salah satu meja...', '✦ Something is sparkling on one of the desks...'), 4000), 500);
      }
      break;
    }

    case 'secret':
      gameState.secretItemCollected = true;
      gameState.secretItemFound     = true;
      sfxCollect();
      unlock('surat');
      reachAndHold(SECRET_ITEM_POS, takeSecretItem, 'paper', { paper: 'letter' });
      runDialog(story.secretLetterScript, () => {
        handAction('paperOff');
        showToast(L('📜 Surat bersegel disimpan. Mungkin berguna nanti...', '📜 You keep the sealed letter. It might matter later...'), 3500);
      });
      break;

    case 'memory': {
      const m = it.item;
      reachAndHold(m.pos, () => takeMemory(m), 'item', { item: m.item });
      if (!gameState.memories.includes(m.id)) gameState.memories.push(m.id);
      sfxCollect();
      const n = gameState.memories.length, total = story.MEMORY_IDS.length;
      setMemoryCount(n, total);
      if (n >= total) unlock('kenangan');
      runDialog(story.memoryScript(m.id), () => {
        handAction('itemOff');
        showToast(n >= total
          ? L(`✦ Kenangan ${n}/${total} — semuanya sudah kamu temukan!`, `✦ Memory ${n}/${total} — you found them all!`)
          : L(`✦ Kenangan ${n}/${total} — Mika pasti senang melihatnya`, `✦ Memory ${n}/${total} — Mika will be happy to see it`), 3800);
      });
      break;
    }

    case 'sos': {
      finishMikaWalk(); // bila pemain tiba duluan (tertutup layar minigame)
      const late = story.lateLine('B2');
      if (late) runDialog([late], () => switchState(GAME_STATES.MINIGAME_3_SOS), { lookAtMika: true });
      else switchState(GAME_STATES.MINIGAME_3_SOS);
      break;
    }

    case 'exit': {
      finishMikaWalk();
      saveCheckpointNow('B4');
      const late = story.lateLine('B3');
      if (late) runDialog([late], () => switchState(GAME_STATES.MINIGAME_4_GEMBOK), { lookAtMika: true });
      else switchState(GAME_STATES.MINIGAME_4_GEMBOK);
      break;
    }

    case 'bench':
      sitWithMika();
      break;

    case 'seat':
      sitDown(it.seat);
      if (it.seat.minutes) spendTime(it.seat.minutes);
      if (it.seat.thought) showToast(it.seat.thought, 6500);
      break;

    case 'stand':
      standUp();
      break;

    case 'inspect':
      resetMoveState();
      openInspect(it.item);
      break;

    case 'piket':
      resetMoveState();
      performPiket(it, { spendTime });
      break;

    case 'found':
      endHideSeek(true);
      break;

    case 'student': {
      const line = greetLine(it.student.name);
      if (!line) break;
      showToast(`💬 ${line}`, 3600);
      const quote = (line.match(/"([^"]+)"/) || [])[1] || line; // hanya kalimat yang diucapkan
      if (getSettings().typeBlips !== false) speakText(it.student.girl ? 'siswaP' : 'siswaL', quote, { mood: 'senang', gain: 0.8 });
      break;
    }

    case 'favor':
      performFavor(it.favor);
      break;

    case 'oyen':
      if (it.act === 'fish') {
        runDialog([
          { who: 'narasi', text: L('Bu Sri membungkus sepotong ikan pindang sisa makan siang dengan kertas minyak.', 'Mrs. Sri wraps a piece of leftover braised fish in wax paper.'), sfx: 'paper' },
          { who: 'narasi', name: 'Bu Sri', text: L('"Buat Oyen, to? Kasihan, dari pagi belum makan. Kasih pelan-pelan, ya."', '"For Oyen, is it? Poor thing, he hasn\'t eaten since this morning. Feed him slowly, okay?"') },
          { who: 'cuking', text: L('(Oyen biasanya tidur di lorong, dekat pintu kantin.)', '(Oyen usually naps in the hallway, near the canteen door.)') },
        ], () => { gameState.oyenFish = true; });
      } else if (giveFish()) {
        handAction('reach', { at: new THREE.Vector3(CAT_SPOTS.lorong.x, 0.15, CAT_SPOTS.lorong.z) });
        sfxMeow();
        setTimeout(() => sfxPurr(2.4), 500);
      }
      break;

    case 'rara':
      runDialog(raraScript, null);
      session.cinematicSpeed = 2.4;
      session.cinematicLookTarget = getRaraHead();
      break;

    case 'congklak':
      runDialog(congklakIntroScript, playCongklak);
      session.cinematicSpeed = 2.4;
      session.cinematicLookTarget = getRaraHead();
      break;
  }
}

/** Congklak lawan Rara di kantin (opsional; tanpa poin afeksi — hadiahnya bocoran petunjuk). */
function playCongklak() {
  resetMoveState();
  session.panel = { id: 'congklak', onKey() {} }; // gerak & tombol permainan ditahan selama minigame
  setRaraTalking(false);
  startCongklakMinigame(controls, (won, { quit } = {}) => {
    session.panel = null;
    const first = gameState.congklak === null;
    if (!quit && gameState.congklak !== 'menang') gameState.congklak = won ? 'menang' : 'kalah';
    if (won) unlock('congklak');
    logEvent('minigame', { id: 'congklak', menang: !!won, berhenti: !!quit, latihan: false, kesulitan: getDifficulty() });
    if (first && !quit) spendTime(5);
    runDialog(() => congklakResultScript(won, quit), null);
    session.cinematicSpeed = 2.4;
    session.cinematicLookTarget = getRaraHead();
  }, { practice: false });
}

// ── Target kompas ────────────────────────────────────────────────
const OBJ_NOTE  = { x: NOTE_POS.x, z: NOTE_POS.z };
const OBJ_SEAT  = { x: NPC_SEAT_POS.x, z: NPC_SEAT_POS.z };
const OBJ_BENCH = { x: MIKA_BENCH.x, z: MIKA_BENCH.z };

export function currentObjective() {
  switch (gameState.current) {
    case GAME_STATES.EKSPLORASI_1:
      return gameState.noteRead ? OBJ_SEAT : OBJ_NOTE;
    case GAME_STATES.EKSPLORASI_2:
      // Selama masih di dalam kelas, arahkan ke pintu belakang dulu
      return playerGroup.position.z < BACK_WALL_Z - 0.2 ? P_BACK_DOOR : P_SOS;
    case GAME_STATES.EKSPLORASI_3:
      return hideSeek ? null : P_EXIT;
    case GAME_STATES.LABIRIN_3D:
      return MAZE_EXIT_POS;
    case GAME_STATES.EPILOG_TAMAN:
      return OBJ_BENCH;
    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════════════════
// UPDATE PER FRAME
// ═══════════════════════════════════════════════════════════════
const mikaCircle = { x: 0, z: 0, r: 0.28 }; // collision Mika saat berdiri
let _secretHintShown = false;
let _memoryHintShown = false;
let _zoneTimer = 0;
let _sideTime = 0;       // detik berjalan di samping Mika (pencapaian "Berjalan Beriringan")
const overlayEl = document.getElementById('overlay');

/** Konteks celetukan Mika saat ini. */
function chatterContext(acting) {
  const mp = getMikaPosition();
  const ctx = { mode: null, near: false, late: isLate(), allowed: acting && !!mp };
  if (!mp) return ctx;
  const idle = !isMikaWalking() && !isMikaStandingUp();
  const d = dist2D(mp.x, mp.z);
  switch (gameState.current) {
    case GAME_STATES.EKSPLORASI_1:
      if (mikaPose === 'sitting') { ctx.mode = 'class'; ctx.near = d < 3.2; }
      break;
    case GAME_STATES.EKSPLORASI_2:
      if (idle && mikaPose === 'standing' && Math.hypot(mp.x - MIKA_SOS.x, mp.z - MIKA_SOS.z) < 1) { ctx.mode = 'sos'; ctx.near = d < 4.5; }
      break;
    case GAME_STATES.EKSPLORASI_3:
      if (idle && Math.hypot(mp.x - MIKA_END.x, mp.z - MIKA_END.z) < 1) { ctx.mode = 'end'; ctx.near = d < 4.5; }
      break;
    case GAME_STATES.EPILOG_TAMAN:
      if (player.eyeHeight === EYE_HEIGHT) { ctx.mode = 'bench'; ctx.near = d < 4; }
      break;
  }
  return ctx;
}

/** Mika berkomentar saat pemain melewati mading / lemari piala / berlari dekat poster. */
function checkSpotChatter() {
  const s = gameState.current;
  if (s !== GAME_STATES.EKSPLORASI_2 && s !== GAME_STATES.EKSPLORASI_3) return;
  if (hideSeek) return;
  const mp = getMikaPosition();
  if (!mp) return;
  const dMika = dist2D(mp.x, mp.z);
  for (const id in DECOR_SPOTS) {
    const p = DECOR_SPOTS[id];
    if (id === 'lari') {
      if (isRunning() && dMika < 9 && dist2D(p.x, p.z) < 3.2 && chatterSpot(id)) return;
    } else if (dMika < 5 && dist2D(p.x, p.z) < 1.9 && chatterSpot(id)) return;
  }
  // Mika menanggapi sekitar: hujan deras, lampu kelas lain padam / menyala (sekali per permainan)
  if (dMika > 5 || isBubbleVisible() || playerGroup.position.z < BACK_WALL_Z) return;
  if (gameState.rainy && _rainLevel > 0.45) { chatterEvent('rain'); return; }
  const rooms = getRoomActivity();
  if (rooms['XI-A'] === false && clockMin >= 855) { chatterEvent(gameState.favors.sinta === 'done' ? 'lightsOffSinta' : 'lightsOff', 'lightsOff'); return; }
  if (rooms['XI-E'] === true) chatterEvent('lightsOn');
}

/** Mika menanggapi pengumuman bila pemain di dekatnya. */
function onAnnouncement(id) {
  const mp = getMikaPosition();
  if (!mp || dist2D(mp.x, mp.z) > 6 || isDialogActive() || hideSeek) return;
  if (id === 'gerbang' || id === 'sampah' || id === 'sore') chatterEvent('announce', `announce-${id}`);
}

// ── Cuaca (sore hujan) & lapisan musik dekat Mika ───────────────
let _rainLevel = 0, _rainStop = false, _weatherTime = 0, _outfitRain = null;
function updateAmbientLayers(delta) {
  _weatherTime += delta;
  // Seragam Kamis Mika: kardigan saat sore hujan, kemeja batik saat cerah
  if (gameState.rainy !== _outfitRain) { _outfitRain = gameState.rainy; setMikaWeatherOutfit(_outfitRain); }
  const target = gameState.rainy && !_rainStop && !session.ended ? 1 : 0;
  _rainLevel += (target - _rainLevel) * Math.min(1, delta * (target ? 0.8 : 0.3));
  if (Math.abs(_rainLevel - target) < 0.004) _rainLevel = target;
  setRain(_rainLevel);
  setGardenRain(_rainLevel);
  const s = gameState.current;
  const outdoor = s === GAME_STATES.LABIRIN_3D || s === GAME_STATES.EPILOG_TAMAN || s.startsWith('ENDING')
    || zoneAt(playerGroup.position.x, playerGroup.position.z) === 'taman';
  updateWeather(delta, _weatherTime, _rainLevel, outdoor);
  if (!session.ended) setRainSound(_rainLevel, outdoor);
  // Musik berlapis: makin dekat Mika, makin jelas lapisan "kotak musik"-nya
  // (saat petak umpet, ini juga jadi petunjuk "panas-dingin")
  const mp = getMikaPosition();
  let p = 0;
  if (mp && !session.ended && s !== GAME_STATES.START && !session.minigameMode) {
    p = THREE.MathUtils.clamp((9 - dist2D(mp.x, mp.z)) / 6.5, 0, 1);
  }
  setMikaLayer(p);
}

export function updateFlow(delta) {
  const acting = canPlayerAct();
  if (_aimHands) aimAtHands();
  updateAmbientLayers(delta);

  // ── Statistik: waktu bermain & pemakaian panduan ─────────────
  if (gameState.current !== GAME_STATES.START && !session.ended && !session.isMenuOpen()
      && (!overlayEl || overlayEl.classList.contains('hidden'))) {
    gameState.playTime += delta;
  }
  if (acting && getSettings().showGuide) gameState.guideUsed = true;

  // ── Jam cerita berjalan selama pemain menjelajah ─────────────
  if (acting && clockMin < clockCap) {
    clockAcc += delta;
    if (clockAcc >= REAL_SECONDS_PER_MINUTE) { clockAcc = 0; setClock(clockMin + 1); }
  }
  // Jam mentok di batas babak → terlambat (sekali per babak)
  if (acting && clockMin >= clockCap && LATE_CHAPTERS.has(currentChapter) && !isLate()) {
    gameState.lateChapters.push(currentChapter);
    logEvent('terlambat', { babak: currentChapter });
    showToast(L('🕒 Waktu terus berjalan... Mika mungkin sudah menunggu lama.', '🕒 Time keeps ticking... Mika may have been waiting a while.'), 4200);
  }

  // Mika boleh bergerak sendiri (HP, rambut, tatapan) hanya saat pemain bebas
  setMikaIdleContext(acting && !hideSeek && !isDialogActive(), gameState.affectionPoints);

  // ── Pengumuman pengeras suara (Pak Darto) & pesan HP ──────────
  updateAnnouncements(delta, { acting, clock: clockMin, onSpoken: onAnnouncement });
  updatePhone(delta, { acting: acting && !isDialogActive(), clock: clockMin });
  if (acting && isOyenFollowing()) {
    const mp = getMikaPosition();
    if (mp && dist2D(mp.x, mp.z) < 4) chatterEvent('oyen');
  }

  // ── Suasana per lokasi (kelas / lorong bergema / kantin / taman) ──
  _zoneTimer += delta;
  if (_zoneTimer > 0.4) {
    _zoneTimer = 0;
    if (gameState.current !== GAME_STATES.START && !session.ended) {
      const zone = zoneAt(playerGroup.position.x, playerGroup.position.z);
      setAmbience(zone);
      if (zone === 'kantin' && acting) unlock('kantin');
      if (zone === 'lorong' && session.corridorHints && !_memoryHintShown && acting
          && gameState.memories.length < story.MEMORY_IDS.length) {
        _memoryHintShown = true;
        setTimeout(() => showToast(L('🚪 Pintu-pintu di lorong bisa dibuka — mungkin ada kenangan yang tertinggal.', '🚪 The hallway doors can be opened — maybe some memories were left behind.'), 5000), 1200);
      }
    }
  }

  // ── Mika menyusul bila pemain sudah jauh di depan ────────────
  if (mikaTrip && mikaTrip.hurry && isMikaWalking()) {
    const mp = getMikaPosition();
    if (mp) {
      const dM = Math.hypot(mp.x - mikaTrip.dest.x, mp.z - mikaTrip.dest.z);
      const dP = dist2D(mikaTrip.dest.x, mikaTrip.dest.z);
      const hurry = dP < dM - 2;
      setMikaWalkSpeed(hurry ? HURRY_SPEED : WALK_SPEED);
      if (hurry && !mikaTrip.hurried) { mikaTrip.hurried = true; chatterEvent('hurry', `hurry-${mikaTrip.id}`); }
    }
  }

  // ── Berjalan berdampingan dengan Mika ────────────────────────
  if (acting && isMikaWalking() && isMoving()) {
    const mp = getMikaPosition();
    if (mp && dist2D(mp.x, mp.z) < 2.2) {
      _sideTime += delta;
      if (_sideTime > 3) chatterEvent('side', 'side');
      if (_sideTime >= 10) unlock('beriringan');
    }
  }

  // ── Taman: Mika melambai saat pemain mendekat ────────────────
  if (gameState.current === GAME_STATES.EPILOG_TAMAN && !_gardenWaved && acting
      && dist2D(MIKA_BENCH.x, MIKA_BENCH.z) < 8) {
    _gardenWaved = true;
    mikaWave();
  }

  // ── Hint pintu kelas rahasia (sekali) saat pemain lewat di dekatnya ──
  if (session.corridorHints && !_secretHintShown && !secretDoor.isOpen && acting
      && dist2D(secretDoor.slotX, secretDoor.slotZ) <= SECRET_HINT_DIST) {
    _secretHintShown = true;
    showToast(L('✨ Ada cahaya merah muda dari celah bawah pintu kelas ini...', '✨ A soft pink light leaks from under this classroom door...'), 4500);
    sfxItemNear();
  }

  if (gameState.current === GAME_STATES.JALAN_JALAN) updateFreeRoam(acting);
  updateStudents(delta, playerGroup.position);
  updatePiket(delta);
  updateRara(delta);
  if (gameState.current === GAME_STATES.EKSPLORASI_3) updateHideSeek(delta, acting);

  // ── Labirin 3D ───────────────────────────────────────────────
  if (gameState.current === GAME_STATES.LABIRIN_3D) updateMaze(delta, acting);

  // ── Celetukan Mika ───────────────────────────────────────────
  updateChatter(delta, chatterContext(acting));
  if (acting) checkSpotChatter();

  // ── Interaksi ────────────────────────────────────────────────
  // Kegiatan kelas dimulai dan kursi ini milik salah satu siswanya → Cuking berdiri
  if (acting && player.seat && isSeatTaken(player.seat.x, player.seat.z)) standUp();
  activeInteraction = evaluateInteraction();
  setPromptLabel(activeInteraction ? activeInteraction.label : null);

  // ── Collision Mika (saat berdiri) ────────────────────────────
  const mp = getMikaPosition();
  dynamicCircles.length = 0;
  if (mp && mikaPose === 'standing' && !isMikaWalking() && !isMikaStandingUp()) {
    mikaCircle.x = mp.x;
    mikaCircle.z = mp.z;
    dynamicCircles.push(mikaCircle);
  }
  studentCircles(dynamicCircles); // siswa yang berdiri di kelas yang berkegiatan
}

// ═══════════════════════════════════════════════════════════════
// JALAN-JALAN SORE — mode bebas: sekolah sudah sepi, semua pintu terbuka,
// halaman bisa dikelilingi. Tanpa Mika, tanpa jam berjalan, tanpa checkpoint.
// ═══════════════════════════════════════════════════════════════
const YARD_ZONES = SITE.zones.map(z => z.id);           // 6 sudut halaman
const FREE_SPAWN = { x: 7.2, z: -1.72 };                 // teras XI-B di antara dua tiang, menghadap lapangan
export const FREE_ROAM_BOUNDS = {
  xMin: SITE.bounds.x0 + 0.5, xMax: SITE.bounds.x1 - 0.5, zMin: SITE.bounds.z0 + 0.5, zMax: SITE.bounds.z1 - 0.5, yard: true,
};
const FREE_CLOCK = 885;                                  // 14.45 — matahari sore, bel belum berbunyi
const freeRoam = { visited: new Set(), zone: null };

function beginFreeRoam() {
  session.freeRoam = true;
  session.chapterLabel = L('Jalan-jalan Sore', 'Afternoon Stroll');
  currentChapter = 'JJ';                                 // bukan babak cerita → tidak pernah "terlambat"
  clockCap = FREE_CLOCK;
  setClock(FREE_CLOCK);
  clockAcc = 0;
  showClock(true);
  gameState.rainy = false;
  noteGroup.visible = false;
  hideMika();
  openSchoolForWalk();
  companion.placed = false;                               // bersama Mika: ditempatkan di update pertama
  player.bounds = FREE_ROAM_BOUNDS;
  player.eyeHeight = EYE_HEIGHT;
  camera.far = 160;                                      // halaman ±80 m — langit berjari-jari 92 m
  camera.updateProjectionMatrix();
  scene.fog.density = 0.006;                             // kabut gelap lorong menipis (halaman punya kabut jaraknya sendiri)
  teleport(FREE_SPAWN.x, FREE_SPAWN.z, { x: 20, y: 1.5, z: 0 });
  setBGMTheme('sekolah');
  logChapter(L('🌳 Jalan-jalan Sore', '🌳 Afternoon Stroll'));
  logEvent('babak', { babak: 'JJ', jam: FREE_CLOCK, ap: 0 });
  updateHUD();
  setHint(L('Jelajahi halaman sekolah — pintu ujung lorong terbuka ke halaman belakang.',
    'Explore the school grounds — the door at the end of the hallway opens onto the back yard.') + (TOUCH ? '' : L(' [M] denah', ' [M] map')));
  setTimeout(() => showToast(session.walkWithMika
    ? L('💗 Sore ini Mika menemanimu jalan-jalan. ', '💗 Mika is walking with you this afternoon. ') + (TOUCH
      ? L('Buka 📷 Mode Foto di menu jeda untuk memotret kalian berdua.', 'Open 📷 Photo Mode in the pause menu to take photos together.')
      : L('Tekan [P] untuk memotret kalian berdua.', 'Press [P] to take photos together.'))
    : L('🌳 Sekolah sudah sepi. Tidak ada yang menunggumu sore ini — jalan-jalan saja.',
      "🌳 The school is empty now. Nobody is waiting for you this afternoon — just take a walk."), 4800), 600);
}

// ── Teman jalan: Mika mengikuti jejak pemain (Jalan-jalan Sore bersama Mika) ──
// Mika berjalan di atas jejak langkah pemain (bukan garis lurus) sehingga tidak
// menembus dinding; berhenti ±1,5 m di belakang, menyusul bila tertinggal.
const companion = { trail: [], placed: false, lostT: 0 };
const COMPANION_GAP = 1.5;
function placeCompanion() {
  const p = playerGroup.position;
  camera.getWorldDirection(_camDir);
  const fx = _camDir.x, fz = _camDir.z, fl = Math.hypot(fx, fz) || 1;
  const ax = fx / fl, az = fz / fl, rx = -az, rz = ax;          // maju & kanan pemain
  for (const [f, r] of [[1.4, 0.6], [1.4, -0.6], [1.7, 0], [1.0, 1.0], [1.0, -1.0], [-1.2, 0.8]]) {
    const x = p.x + ax * f + rx * r, z = p.z + az * f + rz * r;
    if (!checkCollision(x, z, true)) { placeMikaStanding(x, z, faceRotation(x, z, p.x, p.z)); break; }
  }
  if (!getMikaPosition()) placeMikaStanding(p.x + ax * 1.4, p.z + az * 1.4, faceRotation(p.x + ax * 1.4, p.z + az * 1.4, p.x, p.z));
  setMikaExpression('senyum');
  companion.trail.length = 0;
  companion.placed = true;
}
/** Titik kosong di belakang pemain (arah kamera), atau null. */
function behindPlayer(dist) {
  const p = playerGroup.position;
  camera.getWorldDirection(_camDir);
  const fl = Math.hypot(_camDir.x, _camDir.z) || 1, ax = _camDir.x / fl, az = _camDir.z / fl;
  for (const [f, r] of [[-dist, 0], [-dist, 0.8], [-dist, -0.8], [0, dist * 0.6], [0, -dist * 0.6]]) {
    const x = p.x + ax * f - az * r, z = p.z + az * f + ax * r;
    if (!checkCollision(x, z, true)) return { x, z };
  }
  return null;
}
function updateCompanion() {
  if (!mikaVrm) return;                                   // model belum dimuat
  if (!companion.placed) { placeCompanion(); return; }
  const mp = getMikaPosition();
  if (!mp) return;
  const p = playerGroup.position;
  const tr = companion.trail;
  const last = tr[tr.length - 1];
  if (!isSeated() && (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.35)) tr.push({ x: p.x, z: p.z }); // jejak duduk menembus perabot
  const d = Math.hypot(p.x - mp.x, p.z - mp.z);
  if (d > 14) {                                           // tertinggal jauh: muncul ±2,5 m di belakang pemain
    const back = [...tr].reverse().find(q => { const dq = Math.hypot(q.x - p.x, q.z - p.z); return dq > 2 && dq < 6; })
      || behindPlayer(2.3) || { x: p.x + 1.2, z: p.z };
    stopMikaWalk();
    placeMikaStanding(back.x, back.z, faceRotation(back.x, back.z, p.x, p.z));
    tr.length = 0;
    chatterEvent('jjCatchUp', 'jjCatchUp-' + Math.floor(performance.now() / 60000));
    return;
  }
  if (isMikaWalking()) {
    if (d < COMPANION_GAP) { stopMikaWalk(); tr.length = 0; }
    else setMikaWalkSpeed(d > 4.5 ? HURRY_SPEED : d > 2.8 ? 1.9 : WALK_SPEED);
  } else if (d > 2.4 && tr.length) {
    let best = 0, bd = Infinity;                           // mulai dari titik jejak terdekat dengan Mika
    tr.forEach((q, i) => { const dd = Math.hypot(q.x - mp.x, q.z - mp.z); if (dd < bd) { bd = dd; best = i; } });
    if (best > 0) tr.splice(0, best);
    walkMikaTo(tr, { speed: WALK_SPEED });                 // jejak dibaca langsung — titik baru terus ditambahkan
  } else if (tr.length > 300) tr.splice(0, tr.length - 300);
}

const _camPos = new THREE.Vector3();
function updateFreeRoam(acting) {
  if (session.walkWithMika) updateCompanion();
  else if (getMikaPosition()) hideMika();                // model yang baru selesai dimuat tetap tersembunyi
  // Dicek tiap frame (±50 perbandingan kotak): tidak bergantung pada delta yang dibatasi saat FPS rendah
  const p = playerGroup.position;
  const outdoor = isOutdoor(p.x, p.z);
  setStepSurface(outdoor ? groundAt(p.x, p.z) : null);   // langkah di paving/teras/rumput
  setOutdoorSun(outdoor);                                  // bayangan halaman lebih luas di luar
  camera.getWorldPosition(_camPos);                        // isi ruangan di balik dinding tidak digambar
  updateRoomCulling(outdoor && isOutdoor(_camPos.x, _camPos.z, 0), _camPos);
  if (!acting) return;
  const zone = outdoor ? yardZoneAt(p.x, p.z) : null;
  if (zone === freeRoam.zone) return;
  freeRoam.zone = zone;
  if (!zone) return;
  const first = YARD_ZONES.includes(zone) && !freeRoam.visited.has(zone);
  if (first) freeRoam.visited.add(zone);
  const count = YARD_ZONES.includes(zone) ? `  (${freeRoam.visited.size}/${YARD_ZONES.length})` : '';
  showToast(`🌳 ${YARD_NAMES[zone] || zone}${first ? count : ''}`, 2600);
  if (session.walkWithMika) setTimeout(() => chatterEvent('jj-' + zone), 1800);
  if (first) logEvent('halaman', { zona: zone, ke: freeRoam.visited.size });
  if (first && freeRoam.visited.size === YARD_ZONES.length) {
    setTimeout(() => {
      showToast(L('🗺 Semua sudut halaman sudah kamu datangi.', '🗺 You have visited every corner of the grounds.'), 4200);
      unlock('penjelajah');
    }, 2800);
  }
}

// ── Untuk hook debug (main.js, hanya mode dev) ───────────────────
export const _flowDebug = {
  get freeRoam() {
    return session.freeRoam ? { visited: [...freeRoam.visited], zone: freeRoam.zone, total: YARD_ZONES.length, withMika: session.walkWithMika, trail: companion.trail.length } : null;
  },
  get interaction() { return activeInteraction ? activeInteraction.id : null; },
  get clock() { return clockMin; },
  get clockCap() { return clockCap; },
  get chapter() { return currentChapter; },
  get hideSeek() { return hideSeek ? { spot: hideSeek.spot.id, timeLeft: +hideSeek.timeLeft.toFixed(1), seat: hideSeek.spot.seat } : null; },
  get rainLevel() { return _rainLevel; },
  endHideSeek,
  get mikaWalking() { return isMikaWalking(); },
  get mikaStandingUp() { return isMikaStandingUp(); },
  setClock(m) { setClock(m); clockAcc = 0; },   // tepat di awal menit (cahaya bisa diulang persis)
  saveCheckpointNow,
};
