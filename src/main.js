// src/main.js — Titik masuk: menyambungkan modul & main loop
// ─────────────────────────────────────────────────────────────────────────────
// Struktur modul:
//   scene.js        renderer, kamera, lampu, kualitas grafis
//   environment.js  geometri kelas & lorong      locations.js  taman, kantin, langit
//   world.js        dunia 3D + properti cerita (pintu, catatan, surat, kenangan)
//   player.js       pointer lock, jalan/lari, collision, kamera sinematik
//   flow.js         alur cerita: state machine, interaksi, jam, checkpoint, ending
//   input.js        keyboard        touch.js  kontrol layar sentuh
//   menu.js         menu jeda, pengaturan, galeri, pencapaian, Mode Minigame
//   intro.js        layar judul     dialog.js kotak dialog, riwayat, auto/skip
//   story.js        naskah          npc.js    Mika (VRM): animasi, ekspresi, jalan
//   cuking.js       tubuh Cuking (VRM) & kamera   hands.js  tangan orang pertama
//   animator.js     animasi berbasis kode (Mika & Cuking)
//   chatter.js      celetukan Mika  fx.js     efek layar ending
//   achievements.js pencapaian      i18n.js   bahasa (Indonesia / English)
//   audio.js        musik & suara   save.js   localStorage (pengaturan, checkpoint)
//   minigame-*.js   Engklek, SOS, Gembok, Labirin, Congklak (kantin)
//   denah.js        peta sekolah (M)   kucing.js  Oyen, kucing sekolah
//   soundscape.js   suara mengikuti ruangan   playlog.js  log playtest lokal
//   letter-reply.js balasan surat M setelah True End
import * as THREE from 'three';

import { GAME_STATES, gameState } from './state.js';
import { scene, camera, renderer, dirLight, getGraphicsLevel } from './scene.js';
import * as world from './world.js';
import {
  playerGroup, player, controls, updatePlayer, getPlayerSpeed, isRunning, onPointerLock, teleport,
  moveState, WALK_SPEED, RUN_SPEED, EYE_HEIGHT, getMoveYaw, getCameraMode, getViewMode,
} from './player.js';
import {
  switchState, restoreCheckpoint, updateFlow, currentObjective, _flowDebug, getStoryTime, getChapter,
} from './flow.js';
import {
  updateScenery, setMainBoard, setSceneryQuality, getDaylightState, getMainBoardState, setClocksStopped, getRain,
} from './scenery.js';
import { weatherGroup, setWeatherQuality, getWeatherState } from './weather.js';
import { setPostEnabled, withPipelineTarget, setPostZone, renderFrame, getPostState } from './post.js';
import { setAtmosphereQuality, updateAtmosphere, getAtmosphereState } from './atmosphere.js';
import { updatePerf, simulateFps, getPerfState } from './perf.js';
import { updateGamepad, simulateGamepad, getGamepadState } from './gamepad.js';
import { getStepStats, getStepSurface, getRainSound, getMikaLayer, getRoomBlend, getPreview } from './audio.js';
import { updateCat, catState, _skipCatFollow } from './kucing.js';
import { updateSoundscape, getSoundscape } from './soundscape.js';
import { logEvent, sampleFrame, playlogCount } from './playlog.js';
import { isMapOpen, _mapDebug } from './denah.js';
import { spotsSpoken } from './chatter.js';
import { mazeGroup, _mazeDebug } from './maze3d.js';
import { _inspectDebug } from './inspect.js';
import { _seatsDebug } from './duduk.js';
import { windowsDebug, auditWindows, floorplanDebug } from './floorplan.js';
import { getExteriorState, updateExterior } from './exterior.js';
import { photoAfterRender, _photoDebug } from './photo.js';
import { isDiaryOpen, setMGuess } from './diary.js';
import { phoneDebug, openPhone, closePhone } from './phone.js';
import { albumDebug, noteAlbumPhoto, mikaInFrame } from './album.js';
import { _piketDebug } from './piket.js';
import { loadRara, _raraDebug } from './rara.js';
import './input.js';
import './touch.js';
import './menu.js';
import { showIntroScreen } from './intro.js';
import { updateOpening, drawOpening, openingStoryMin, openingGaze, _openingDebug } from './title-scene.js';
import { updateMarkerAnimation, updateCompass, updateFps, setFpsVisible, showToast } from './ui.js';
import { isDialogActive, _debugDialogState, dialogTop } from './dialog.js';
import { startBGM, setClockTicking } from './audio.js';
import {
  mikaVrm, mikaPose, charactersReady, updateNPCs, getMikaExpression, getMikaAnimState, getMikaIdleState, mikaIdleMove, setMikaFrozen,
} from './npc.js';
import { loadCuking, updateCuking, getCukingState, getOutfitState } from './cuking.js';
import { updateViewmodel, viewmodelState, getSleeveColor } from './hands.js';
import { handHoldState, CLASP } from './handhold.js';
import {
  getCheckpoint, getSettings, setSetting, onSettingsChange, getAchievements, getMinigameStats, getPlayCount, getTrueEnd,
} from './save.js';
import { checkCollision } from './collision.js';
import { session } from './session.js';
import { bubbleText } from './chatter.js';
import { TOUCH } from './device.js';
import { LANG, L } from './i18n.js';
import { studentsDebug, enableStudentLoading, setStudentsFrozen } from './students.js';
import { announceDebug, _forceAnnouncement } from './announce.js';
import { getVoiceStats } from './audio.js';
import { getMikaUniform } from './uniform.js';
import { setFansFrozen } from './environment.js';

// ═══════════════════════════════════════════════════════════════
// MULAI PERMAINAN
// ═══════════════════════════════════════════════════════════════
// Pointer lock pertama (klik tombol di layar intro) memulai Babak 1 —
// atau memulihkan checkpoint bila pemain memilih "Lanjutkan" di layar judul.
onPointerLock(() => {
  if (session.minigameMode) return;
  startBGM();
  if (gameState.current === GAME_STATES.START) {
    const cp = session.continueRun && !session.freeRoam ? getCheckpoint() : null;
    logEvent('sesi', {
      mulai: session.freeRoam ? 'jalan-jalan' : cp ? (cp.fromChapterSelect ? `pilih-babak ${cp.id}` : `lanjut ${cp.id}`) : 'baru',
      ngPlus: getPlayCount(), bahasa: LANG, perangkat: TOUCH ? 'sentuh' : 'mouse', grafis: getSettings().graphics,
      kesulitan: getSettings().difficulty, kamera: getSettings().view, layar: `${window.innerWidth}x${window.innerHeight}`,
    });
    if (session.freeRoam) switchState(GAME_STATES.JALAN_JALAN);
    else if (session.continueRun && getCheckpoint()) restoreCheckpoint();
    else switchState(GAME_STATES.EKSPLORASI_1);
  }
});

// Layar intro tampil SETELAH cutscene di index.html selesai (atau dilewati saat Lanjutkan)
let _introShown = false;
function onCutsceneDone() {
  if (_introShown) return;
  _introShown = true;
  session.continueRun = !!window.__continueRun;
  session.freeRoam = !!window.__freeRoam;
  showIntroScreen();
}
window.addEventListener('game:cutscene-done', onCutsceneDone);
if (window.__cutsceneDone) onCutsceneDone();

// Beri tahu layar loading kapan model karakter selesai dimuat. Objek yang
// disembunyikan (taman, kantin, langit, surat, kenangan) ikut di-compile sekarang
// supaya tidak ada patah-patah saat pertama kali muncul.
function precompileAll() {
  const hidden = [...world.hiddenForPrecompile(), mazeGroup, weatherGroup];
  const prev = hidden.map(o => o.visible);
  for (const o of hidden) o.visible = true;
  try { withPipelineTarget(() => renderer.compile(scene, camera)); } catch (e) { /* abaikan */ }
  hidden.forEach((o, i) => { o.visible = prev[i]; });
}
charactersReady.then(() => {
  precompileAll();
  window.__assetsLoaded = true;
  window.dispatchEvent(new Event('game:assets-ready'));
  // Model Cuking dimuat SETELAH Mika (layar loading tidak bertambah lama)
  // Siswa (14 avatar VRoid) dimuat bertahap setelahnya, hanya untuk kelas yang berkegiatan
  loadCuking(EYE_HEIGHT).then(() => { loadRara(); enableStudentLoading(); });
});

// Kualitas efek suasana mengikuti Pengaturan → Grafis:
//   berkas cahaya & debu, rumput/daun taman, bloom + color grading (tinggi saja)
function applyEffectsLevel(level) {
  setSceneryQuality(level);
  setWeatherQuality(level);
  setAtmosphereQuality(level);
  setPostEnabled(level === 'tinggi');
}
applyEffectsLevel(getGraphicsLevel());
// New Game+: semua jam dinding berhenti di 15.00 — kecuali setelah True End
// "Lepaskan" (hari terakhir akhirnya selesai, jam kembali berdetak)
const clocksStopped = getPlayCount() > 0 && getTrueEnd() !== 'lepas';
setClocksStopped(clocksStopped);
setClockTicking(!clocksStopped);
onSettingsChange((key, value) => {
  if (key !== 'graphics') return;
  applyEffectsLevel(value);
  // Pipeline berubah → varian shader berbeda; compile sekarang (sekali jeda singkat)
  if (window.__assetsLoaded) precompileAll();
});
const _board = { chapter: 'B1', ngPlus: false };
const _overlayEl = document.getElementById('overlay');
/** Sedang benar-benar bermain (bukan layar judul / menu / jeda / ending) — untuk grafis adaptif. */
function isPlaying() {
  return gameState.current !== GAME_STATES.START && !session.ended && !session.minigameMode
    && !session.isMenuOpen() && !session.panel && !!_overlayEl && _overlayEl.classList.contains('hidden');
}

// Penyimpanan browser diblokir/penuh → beri tahu sekali (progres tidak akan bertahan)
window.addEventListener('game:save-failed', () => showToast(
  L('⚠ Browser menolak menyimpan data — progres tidak akan tersimpan.', '⚠ Your browser refused to save data — progress will not be kept.'), 7000));

// Penghitung FPS (Pengaturan → Tampilkan FPS)
setFpsVisible(getSettings().showFps);
onSettingsChange((key, value) => { if (key === 'showFps') setFpsVisible(value); });

// ═══════════════════════════════════════════════════════════════
// MAIN LOOP
// ═══════════════════════════════════════════════════════════════
const clock = new THREE.Clock();
const _camDir = new THREE.Vector3();
const _viewer = new THREE.Vector3();
const _frameInfo = { calls: 0, triangles: 0 }, _gfxInfo = { level: '', scale: 1 };
const _cukingInput = { x: 0, z: 0, camYaw: 0, camPitch: 0, speed: 0, moveYaw: null, mode: 'fp' };
const _fpsContext = () => ({ babak: getChapter(), zona: world.zoneAt(playerGroup.position.x, playerGroup.position.z), grafis: getGraphicsLevel() });

// Kamera bayangan mengikuti pemain. Digeser halus, tiap texel peta bayangan jatuh di tempat
// berbeda tiap frame → tepi bayangan bergetar saat berjalan. Karena itu titik pusatnya
// dibulatkan ke kelipatan satu texel pada bidang tegak lurus arah matahari.
const _sunZ = new THREE.Vector3(), _sunX = new THREE.Vector3(), _sunY = new THREE.Vector3();
function followSun(p) {
  const sun = world.sunOffset, k = world.sunReach.k, sh = dirLight.shadow;
  _sunZ.copy(sun).normalize();
  _sunX.crossVectors(THREE.Object3D.DEFAULT_UP, _sunZ).normalize();
  _sunY.crossVectors(_sunZ, _sunX);
  const texel = (sh.camera.right - sh.camera.left) / sh.mapSize.x;
  const a = p.x * _sunX.x + p.z * _sunX.z, b = p.x * _sunY.x + p.z * _sunY.z;
  const t = dirLight.target.position.set(p.x, 0, p.z)
    .addScaledVector(_sunX, Math.round(a / texel) * texel - a)
    .addScaledVector(_sunY, Math.round(b / texel) * texel - b);
  dirLight.position.copy(t).addScaledVector(sun, k);
}

function animate() {
  requestAnimationFrame(animate);
  // Batasi delta: setelah tab kembali dari background, delta bisa beberapa
  // detik → satu langkah gerak sepanjang beberapa meter = tembus dinding.
  const rawDelta = clock.getDelta();
  const delta = Math.min(rawDelta, 0.05);
  const time  = clock.elapsedTime;

  updateGamepad(delta);
  updatePlayer(delta);
  updateOpening(delta);

  // Cahaya matahari mengikuti pemain (bayangan tetap tajam di sekitar pemain)
  const p = playerGroup.position;
  followSun(p);

  world.updateWorld(delta, time, gameState.secretItemCollected);
  updateFlow(delta);
  updateCat(delta);
  updateSoundscape(delta, p);

  // Langit, cahaya, jam dinding & papan tulis mengikuti jam cerita / babak
  // (layar judul menampilkan jamnya sendiri: menjelang bel terakhir)
  const storyMin = openingStoryMin() ?? getStoryTime();
  updateScenery(time, storyMin);
  // Kelas lain & lampu taman ikut jam cerita dan cuaca (emissive saja — jumlah lampu tetap).
  // Jadwal kelas selalu memakai jam cerita: jam layar judul akan mengunduh siswa ekskul terlalu dini.
  world.updateRoomActivity(getStoryTime(), getRain());
  updateExterior(storyMin, getRain(), delta);
  _board.chapter = session.freeRoam ? null : getChapter(); // tanpa pesan "ditunggu di lorong" saat jalan-jalan
  _board.ngPlus = getPlayCount();
  _board.erased = gameState.piket.includes('papan');
  setMainBoard(_board);

  // Tubuh Cuking mengikuti pemain (kamera sudah diperbarui di updatePlayer)
  camera.getWorldDirection(_camDir);
  _cukingInput.x = p.x; _cukingInput.z = p.z;
  _cukingInput.camYaw = Math.atan2(-_camDir.x, -_camDir.z);
  _cukingInput.camPitch = Math.asin(THREE.MathUtils.clamp(_camDir.y, -1, 1));
  _cukingInput.speed = getPlayerSpeed();
  _cukingInput.moveYaw = getMoveYaw();
  _cukingInput.mode = getCameraMode();
  updateCuking(delta, _cukingInput);

  // Mika menoleh ke kepala Cuking (bukan ke kamera orang ketiga)
  _viewer.set(p.x, player.eyeHeight, p.z);
  updateNPCs(delta, time, openingGaze() || _viewer, _camDir);
  updateViewmodel(getPlayerSpeed(), delta);
  updateAtmosphere(delta, time, world.isGardenVisible());
  updateMarkerAnimation(time);
  updateCompass(playerGroup, controls, currentObjective());
  updateFps(rawDelta, _frameInfo, _gfxInfo);
  const playing = isPlaying();
  updatePerf(rawDelta, playing);
  if (playing) sampleFrame(rawDelta, _fpsContext);

  setPostZone(world.zoneAt(p.x, p.z));
  // Statistik satu frame penuh (bayangan + adegan + pasca-proses): direset manual
  renderer.info.reset();
  drawOpening(delta, renderFrame);
  _frameInfo.calls = renderer.info.render.calls;
  _frameInfo.triangles = renderer.info.render.triangles;
  _gfxInfo.level = getGraphicsLevel();
  _gfxInfo.scale = getSettings().renderScale || 1;
  photoAfterRender();
}
renderer.info.autoReset = false;
animate();

// ── Hook debug (HANYA mode dev `npm run dev`, tidak ikut ke build produksi) ──
if (import.meta.env.DEV) {
  window.__game = {
    get state() { return gameState.current; },
    get ap() { return gameState.affectionPoints; },
    get interaction() { return _flowDebug.interaction; },
    get dialogActive() { return isDialogActive(); },
    get dialog() { return _debugDialogState(); },
    get locked() { return controls.isLocked; },
    get pending() { return session.pendingTransition; },
    get player() { return { x: playerGroup.position.x, z: playerGroup.position.z }; },
    get speed() { return getPlayerSpeed(); },
    get running() { return isRunning(); },
    speeds: { walk: WALK_SPEED, run: RUN_SPEED },
    get mika() {
      return mikaVrm ? {
        x: mikaVrm.scene.position.x, y: mikaVrm.scene.position.y, z: mikaVrm.scene.position.z,
        rotY: mikaVrm.scene.rotation.y, visible: mikaVrm.scene.visible, pose: mikaPose,
        walking: _flowDebug.mikaWalking, standingUp: _flowDebug.mikaStandingUp,
        expr: getMikaExpression(), ...getMikaAnimState(),
      } : null;
    },
    get mouth() { // total bukaan mulut (lip sync)
      const em = mikaVrm && mikaVrm.expressionManager;
      return em ? ['aa', 'oh', 'ih'].reduce((s, k) => s + (em.getValue(k) || 0), 0) : 0;
    },
    get opening() { return _openingDebug.state; },
    openingShots: _openingDebug.shots,
    get clock() { return _flowDebug.clock; },
    get clockCap() { return _flowDebug.clockCap; },
    get chapter() { return _flowDebug.chapter; },
    get memories() { return [...gameState.memories]; },
    get checkpoint() { return getCheckpoint(); },
    get settings() { return getSettings(); },
    get achievements() { return { ...getAchievements() }; },
    get minigameStats() { return JSON.parse(JSON.stringify(getMinigameStats())); },
    get bubble() { return bubbleText(); },
    get graphics() {
      return { level: getGraphicsLevel(), pixelRatio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled, shadowSize: dirLight.shadow.mapSize.x };
    },
    get touch() { return TOUCH; },
    get cuking() { return getCukingState(); },
    /** Genggaman Best End: jarak kedua tangan (m) & letaknya di layar (0…1, kiri atas). */
    get handHold() {
      const v = CLASP.clone().project(camera);
      return { ...handHoldState(), screen: { x: +((v.x + 1) / 2).toFixed(3), y: +((1 - v.y) / 2).toFixed(3) }, dist: +camera.position.distanceTo(CLASP).toFixed(3), dialogTop: +dialogTop().toFixed(3) };
    },
    get noteOnDesk() { return world.noteGroup.visible; },
    get view() { return { setting: getViewMode(), mode: getCameraMode(), cam: camera.position.toArray().map(v => +v.toFixed(3)) }; },
    get hands() { return viewmodelState(); },
    get daylight() { return getDaylightState(); },
    get post() { return getPostState(); },
    get atmosphere() { return getAtmosphereState(); },
    get board() { return getMainBoardState(); },
    get perf() { return getPerfState(); },
    simulateFps(v) { simulateFps(v); },
    get gamepad() { return getGamepadState(); },
    simulateGamepad(st) { simulateGamepad(st); },
    get steps() { return { ...getStepStats(), surface: getStepSurface() }; },
    get spots() { return spotsSpoken(); },
    get outfit() { return { ...getOutfitState(), sleeve: getSleeveColor() }; },
    get pixelRatio() { return renderer.getPixelRatio(); },
    maze: _mazeDebug,
    photo: _photoDebug,
    piket: _piketDebug,
    rara: _raraDebug,
    get hideSeek() { return _flowDebug.hideSeek; },
    hideSeekEnd(found) { _flowDebug.endHideSeek(found); },
    get weather() {
      return {
        ...getWeatherState(), level: +_flowDebug.rainLevel.toFixed(2), windowRain: getDaylightState().rain,
        sound: getRainSound(), umbrella: world.isUmbrellaVisible(),
      };
    },
    get mikaLayer() { return getMikaLayer(); },
    get cat() { return catState(); },
    skipCatFollow() { _skipCatFollow(); },
    get soundscape() { return { ...getSoundscape(), audio: getRoomBlend(), rain: getRainSound() }; },
    get jukebox() { return getPreview(); },
    get playlogCount() { return playlogCount(); },
    get map() { return { ..._mapDebug(), open: isMapOpen() }; },
    get freeRoam() {
      const f = _flowDebug.freeRoam;
      return f && { ...f, bounds: { ...player.bounds }, ambience: world.zoneAt(playerGroup.position.x, playerGroup.position.z), far: camera.far, yard: world.isYardOpen() };
    },
    // Denah & jendela: daftar jendela (dunia), audit konsistensi, halaman sekolah
    get windows() { return windowsDebug(); },
    get windowAudit() { return auditWindows(); },
    get exterior() { return getExteriorState(); },
    get roomCull() { return world.roomCullingDebug(); },
    get floorplan() { return floorplanDebug(); },
    get rooms() { return world.getRoomActivity(); },
    get students() { return studentsDebug(); },
    get mikaIdle() { return getMikaIdleState(); },
    get mikaUniform() { return getMikaUniform(); },
    get phone() { return phoneDebug(); },
    get album() { return { ...albumDebug(), inFrame: mikaInFrame() }; },
    noteAlbumPhoto(img) { return noteAlbumPhoto(img || 'data:image/jpeg;base64,'); },
    openPhone() { return openPhone(); },
    closePhone() { closePhone(); },
    setMGuess(k) { return setMGuess(k); },
    mikaIdleMove(n) { mikaIdleMove(n); },
    /** Uji regresi visual: bekukan Mika pada pose baku (true) / lepaskan (false). */
    freezeMika(on) { setMikaFrozen(on); },
    /** Uji regresi visual: baling-baling kipas diam di sudut 0. */
    freezeFans(on) { setFansFrozen(on); },
    freezeStudents(on) { setStudentsFrozen(on); },
    get announce() { return announceDebug(); },
    forceAnnouncement: _forceAnnouncement,
    get voice() { return getVoiceStats(); },
    /** Draw call & segitiga satu frame penuh (semua pass, termasuk bayangan & pasca-proses). */
    measureRender() {
      // Statistik frame dicatat di animate() (info direset tiap frame) — baca setelah 2 frame
      return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res({ ..._frameInfo }))));
    },
    get frameInfo() { return { ..._frameInfo, ..._gfxInfo }; },
    get fpsText() { return document.getElementById('hud-fps').textContent; },
    /** Benda padat pertama yang tertembak sinar (kaca, langit & efek transparan dilewati). */
    rayProbe(o, d, far = 80) {
      const rc = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize(), 0.01, far);
      rc.camera = camera; // dibutuhkan Sprite.raycast
      const visible = (x) => { for (let q = x; q; q = q.parent) if (!q.visible) return false; return true; };
      const hits = rc.intersectObjects(scene.children, true).filter(h => {
        const ob = h.object;
        if (!ob.isMesh || ob.isSkinnedMesh || ob.userData.glass || ob.name === 'langit-halaman') return false;
        const mat = Array.isArray(ob.material) ? ob.material[0] : ob.material;
        if (!mat || mat.transparent || mat.depthWrite === false) return false;
        return visible(ob);
      });
      if (!hits.length) return { dist: null, owner: 'langit' };
      const h = hits[0];
      let owner = '';
      for (let q = h.object; q && !owner; q = q.parent) owner = q.name || '';
      return { dist: +h.distance.toFixed(2), owner: owner || '?', point: h.point.toArray().map(v => +v.toFixed(2)) };
    },
    get diaryOpen() { return isDiaryOpen(); },
    inspect: _inspectDebug,
    seats: _seatsDebug,
    get seated() { return player.seat && { ...player.seat }; },
    get lang() { return LANG; },
    get summary() { return window.__lastSummary || null; },
    get doors() {
      return {
        back: world.doors.backOpen, end: world.doors.endOpen,
        corridor: world.corridorDoors.map(d => d.isOpen), canteen: !!(world.canteenDoor && world.canteenDoor.isOpen),
      };
    },
    gameState, session, switchState, restoreCheckpoint, controls, camera, checkCollision, moveState, setSetting,
    saveCheckpoint: _flowDebug.saveCheckpointNow,
    setClock: _flowDebug.setClock,
    secretItemPos: world.SECRET_ITEM_POS, notePos: world.NOTE_POS, bench: world.MIKA_BENCH,
    memoryItems: world.memoryItems.map(m => ({ id: m.id, x: m.pos.x, z: m.pos.z, slot: m.slot })),
    corridorDoorPos: world.corridorDoors.map(d => ({ x: d.slotX, z: d.slotZ })),
    sunPos: world.GARDEN_SUN_POS,
    teleport(x, z) { teleport(x, z); },
    lookAt(x, y, z) { camera.lookAt(x, y, z); },
  };
}
