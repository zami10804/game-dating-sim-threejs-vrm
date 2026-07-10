// src/main.js — Entry Point (Disempurnakan)
// ─────────────────────────────────────────
// Modul:  state.js | scene.js | environment.js | collision.js
//         ui.js | audio.js | npc.js | minigame-*.js

import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

import { GAME_STATES, gameState }   from './state.js';
import { scene, camera, renderer }  from './scene.js';
import { createClassroom, createCorridor, CLASSROOM_SIZE, CORRIDOR, CORRIDOR_DOOR_SLOTS } from './environment.js';
import { obstacles, registerRoomObstacles, initCollisionDoorState, checkCollision } from './collision.js';
import {
  showPrompt, hidePrompt, dialogBox, updateHUD, setHint,
  showToast, showEndingScreen, fadeTransition, showChapterCard,
  setObjectiveMarker, clearObjectiveMarker, updateCompass, updateMarkerAnimation,
  isTypewriterDone, runTypewriter, skipTypewriter,
} from './ui.js';
import { getAudioCtx, startBGM, sfxDoor, sfxStep, sfxCollect, sfxDialog, sfxItemNear } from './audio.js';
import { npcVrm, mikaVrm, updateNPCs, updateViewmodel } from './npc.js';
import { startEngklekMinigame }  from './minigame-engklek.js';
import { startSosMinigame }      from './minigame-sos.js';
import { startGembokMinigame }   from './minigame-gembok.js';
import { startLabirinMinigame }  from './minigame-labirin.js';

// ═══════════════════════════════════════════════════════════════
// 1. KONSTANTA POSISI DUNIA
// ═══════════════════════════════════════════════════════════════
const BACK_WALL_Z = CLASSROOM_SIZE.depth / 2;  // z = 7
const HALF_W      = CLASSROOM_SIZE.width  / 2;  // x = 5
const sosPropZ    = 20;    // Meja SOS di lorong
const EXIT_DOOR_Z = 43.5;  // Prop trigger akhir lorong (CORRIDOR.endZ = 46)

// ═══════════════════════════════════════════════════════════════
// 2. GEOMETRI DUNIA: KELAS + LORONG
// ═══════════════════════════════════════════════════════════════
scene.add(createClassroom(true)); // true = ada bukaan di dinding belakang
scene.add(createCorridor());

// ── Pintu Belakang Kelas ─────────────────────────────────────
// Satu-satunya pintu interaktif di kelas utama. Pintu kiri/kanan dihapus
// karena dinding kelas di sisi tsb tidak punya bukaan (dead code sebelumnya).
let backDoorPivot;
let isBackDoorOpen = false, isNearBackDoorTrigger = false;

{
  const _dMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  backDoorPivot = new THREE.Group();
  backDoorPivot.position.set(-4.3, 0, BACK_WALL_Z);
  scene.add(backDoorPivot);
  const _bdm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), _dMat);
  _bdm.position.set(0.5, 1.05, 0);
  _bdm.castShadow = true;
  backDoorPivot.add(_bdm);

  // Kusen pintu untuk memperjelas bukaan di dinding
  const _fMat = new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 });
  const _frames = [
    { w:1.15, h:0.12, d:0.16, x:-3.8,  y:2.16,  z:BACK_WALL_Z }, // atas
    { w:0.12, h:2.22, d:0.16, x:-4.37, y:1.11,  z:BACK_WALL_Z }, // kiri
    { w:0.12, h:2.22, d:0.16, x:-3.23, y:1.11,  z:BACK_WALL_Z }, // kanan
  ];
  for (const f of _frames) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h, f.d), _fMat);
    m.position.set(f.x, f.y, f.z);
    scene.add(m);
  }
}

// Doorstate proxy ke collision.js
const doorState = {
  get isBackDoorOpen()  { return isBackDoorOpen;  },
  get isLeftDoorOpen()  { return false; }, // Pintu kiri dihapus — selalu false
  get isRightDoorOpen() { return false; }, // Pintu kanan dihapus — selalu false
};

// ═══════════════════════════════════════════════════════════════
// 3. PROP LORONG
// ═══════════════════════════════════════════════════════════════

// Meja SOS (kuning berpendar di atas meja hijau)
const sosTableMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.8, 0.05, 0.8),
  new THREE.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.7 })
);
sosTableMesh.position.set(CORRIDOR.centerX, 0.75, sosPropZ);
sosTableMesh.castShadow = true;
scene.add(sosTableMesh);

const sosGlowMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.04, 0.5),
  new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xffdd44, emissiveIntensity: 0.9 })
);
sosGlowMesh.position.set(CORRIDOR.centerX, 0.82, sosPropZ);
scene.add(sosGlowMesh);
// Cahaya di atas meja SOS
const sosLight = new THREE.PointLight(0xffdd44, 1.5, 4, 2);
sosLight.position.set(CORRIDOR.centerX, 2.4, sosPropZ);
scene.add(sosLight);

// Surat Rahasia "M" (mengambang & berputar, ada cahaya pink supaya mudah ditemukan)
let secretItemMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.13, 0.17, 0.03),
  new THREE.MeshStandardMaterial({ color: 0xff79c6, emissive: 0xff79c6, emissiveIntensity: 0.7 })
);
secretItemMesh.position.set(CORRIDOR.centerX + 1.2, 0.65, 24);
scene.add(secretItemMesh);
let secretLight = new THREE.PointLight(0xff79c6, 1.2, 3, 2);
secretLight.position.copy(secretItemMesh.position).setY(1.8);
scene.add(secretLight);

// Prop trigger akhir lorong (lingkaran lantai + tiang + cahaya pink)
let exitPropGroup = new THREE.Group();
{
  const _pMat = new THREE.MeshStandardMaterial({ color: 0xff79c6, emissive: 0xff79c6, emissiveIntensity: 0.6 });
  const _bMat = new THREE.MeshStandardMaterial({ color: 0x1e1e30, roughness: 0.6 });

  const _disc = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 28), _pMat);
  _disc.position.set(0, 0.02, 0);
  exitPropGroup.add(_disc);

  const _pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.2, 12), _bMat);
  _pillar.position.set(0, 0.62, 0);
  _pillar.castShadow = true;
  exitPropGroup.add(_pillar);

  // Bola kecil di atas tiang sebagai tanda interaktif
  const _orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), _pMat);
  _orb.position.set(0, 1.28, 0);
  exitPropGroup.add(_orb);

  exitPropGroup.position.set(CORRIDOR.centerX, 0, EXIT_DOOR_Z);
  scene.add(exitPropGroup);

  const _light = new THREE.PointLight(0xff79c6, 2.2, 6, 2);
  _light.position.set(CORRIDOR.centerX, 2.8, EXIT_DOOR_Z);
  scene.add(_light);
}

let isNearSosProp = false, isNearSecretItem = false, isNearExitDoor = false;

// ── Pintu Akhir Lorong (berayun, pivot di tepi kiri bukaan) ──
let endDoorPivot   = null;
let isEndDoorOpen  = false;
{
  const _dW   = 1.2;   // lebar pintu — harus sinkron dengan bukaan di createCorridor()
  const _dH   = 2.4;   // tinggi pintu
  const _pivX = CORRIDOR.centerX - _dW / 2; // x tepi kiri bukaan = -4.4

  const _dMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  endDoorPivot = new THREE.Group();
  endDoorPivot.position.set(_pivX, 0, CORRIDOR.endZ);
  scene.add(endDoorPivot);

  const _dm = new THREE.Mesh(new THREE.BoxGeometry(_dW, _dH, 0.08), _dMat);
  _dm.position.set(_dW / 2, _dH / 2, 0); // pivot di tepi kiri, panel ke kanan
  _dm.castShadow = true;
  endDoorPivot.add(_dm);
}
// Fix #4: Secret item proximity hint — aktif mulai EKSPLORASI_3
let _secretHintEnabled = false;
let _secretHintShown   = false;

// ═══════════════════════════════════════════════════════════════
// 4. PINTU KELAS DI LORONG
// ═══════════════════════════════════════════════════════════════
const corridorClassroomDoors = [];

(function buildCorridorClassroomDoors() {
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7, side: THREE.DoubleSide });
  const frameMat= new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 });

  for (const slot of CORRIDOR_DOOR_SLOTS) {
    const isLeft = slot.side === 'left';
    const pivot  = new THREE.Group();
    pivot.position.set(slot.x, 0, slot.z - 0.45);
    scene.add(pivot);

    const dm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.9), doorMat);
    dm.position.set(0, 1.0, 0.45);
    dm.castShadow = true;
    pivot.add(dm);

    // Kusen pintu lorong agar lubang di dinding tampak proper
    const fxSign = isLeft ? 1 : -1;
    const fxBase = slot.x + fxSign * 0.076;
    const frameTop  = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.96), frameMat);
    frameTop.position.set(fxBase, 2.05, slot.z);
    scene.add(frameTop);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 0.1), frameMat);
    frameL.position.set(fxBase, 1.0, slot.z - 0.43);
    scene.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 0.1), frameMat);
    frameR.position.set(fxBase, 1.0, slot.z + 0.43);
    scene.add(frameR);

    corridorClassroomDoors.push({
      pivot, slotX: slot.x, slotZ: slot.z, isLeft,
      // +PI/2 kiri = berayun ke +X (visible di lorong)
      // -PI/2 kanan = berayun ke -X (visible di lorong)
      openAngle: isLeft ? Math.PI / 2 : -Math.PI / 2,
      isOpen: false, isNearTrigger: false, classroomBuilt: false,
      buildClassroom() {
        const rg = createClassroom();
        if (this.isLeft) {
          rg.position.set(this.slotX - 7, 0, this.slotZ - 3.8);
          rg.rotation.y = Math.PI / 2;
        } else {
          rg.position.set(this.slotX + 7, 0, this.slotZ + 3.8);
          rg.rotation.y = -Math.PI / 2;
        }
        scene.add(rg);
        registerRoomObstacles(rg);
      },
    });
  }
})();

initCollisionDoorState(doorState, corridorClassroomDoors);

// ═══════════════════════════════════════════════════════════════
// 5. PLAYER & CONTROLS
// ═══════════════════════════════════════════════════════════════
const playerGroup = new THREE.Group();
playerGroup.position.set(0, 0, 1.0); // Mulai di tengah-depan kelas, bukan dekat pintu belakang
scene.add(playerGroup);

const controls = new PointerLockControls(camera, document.body);
const overlay  = document.getElementById('overlay');

document.body.style.cursor = 'auto';

if (overlay) {
  overlay.classList.add('hidden');
  overlay.addEventListener('click', () => { if (!isDialogActive) controls.lock(); });
}

controls.addEventListener('lock', () => {
  if (overlay) overlay.classList.add('hidden');
  document.body.style.cursor = 'none';
  const ctx = getAudioCtx();
  if (ctx && ctx.state === 'suspended') ctx.resume();
  startBGM();
  if (gameState.current === GAME_STATES.START) switchState(GAME_STATES.EKSPLORASI_1);
});

controls.addEventListener('unlock', () => {
  document.body.style.cursor = 'auto';
  if (isDialogActive) return;
  if (overlay) overlay.classList.remove('hidden');
  if (gameState.current !== GAME_STATES.START) showToast('🖱️ Klik layar untuk melanjutkan...', 3500);
});

// ── Injeksi Animasi CSS khusus Intro ───────────────────────────
if (!document.getElementById('intro-styles')) {
  const introStyle = document.createElement('style');
  introStyle.id = 'intro-styles';
  introStyle.innerHTML = `
    @keyframes introFloat {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-6px); }
    }
    @keyframes titleGlow {
      0%, 100% { text-shadow: 0 0 20px rgba(255,121,198,0.2); }
      50% { text-shadow: 0 0 35px rgba(255,121,198,0.6), 0 0 10px rgba(255,121,198,0.3); }
    }
    .kbd-custom {
      background: #141424;
      padding: 4px 10px;
      border-radius: 6px;
      border: 1px solid #282a36;
      font-family: monospace;
      color: #ff79c6;
      box-shadow: 0 2px 0 #000;
    }
  `;
  document.head.appendChild(introStyle);
}

// ── Layar Intro Sinematik ───────────────────────────────────────
function showIntroScreen() {
  const intro = document.createElement('div');
  intro.id = 'intro-screen';
  intro.style.cssText = [
    'position:fixed;inset:0;',
    'background: radial-gradient(circle at center, #10101a 0%, #050508 100%);',
    'display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'z-index:500;color:white;font-family:"Segoe UI",-apple-system,sans-serif;',
    'text-align:center;padding:40px;box-sizing:border-box;opacity:0;',
    'transition:opacity 1.2s cubic-bezier(0.4, 0, 0.2, 1);',
  ].join('');

  intro.innerHTML = `
    <div style="max-width:580px; animation: introFloat 5s ease-in-out infinite;">
      <p style="color:#6272a4; font-size:.75rem; letter-spacing:5px; margin-bottom:24px; text-transform:uppercase; font-weight:600;">
        S.M.A. Cahaya Bangsa — Kelas XI-A
      </p>
      
      <h1 style="font-size:3.2rem; font-weight:300; letter-spacing:4px; margin:0 0 8px; animation: titleGlow 4s ease-in-out infinite;">
        Surat untuk <span style="color:#ff79c6; font-weight:700;">M</span>
      </h1>
      
      <p style="color:#44475a; font-size:.85rem; letter-spacing:1px; margin-bottom:40px; font-style: italic;">
        hari terakhir sebelum kenaikan kelas
      </p>
      
      <div style="width:60px; height:1px; background:rgba(255,121,198,0.3); margin:0 auto 32px;"></div>
      
      <p style="color:#b9b9d6; font-size:.95rem; line-height:2; margin-bottom:44px; letter-spacing:0.3px;">
        Seorang siswi bernama <b style="color:#ff79c6; font-weight:600;">Mika</b> meninggalkan
        sebuah catatan di mejamu.<br>
        Entah kenapa kamu, <b style="color:#fff; font-weight:600;">Cuking</b>, merasa harus
        menemukannya<br>sebelum bel terakhir sekolah berbunyi.
      </p>
      
      <div style="display:flex; gap:24px; justify-content:center; margin-bottom:44px; font-size:.8rem; color:#6272a4; flex-wrap:wrap;">
        <span><kbd class="kbd-custom">W A S D</kbd> Bergerak</span>
        <span><kbd class="kbd-custom">Mouse</kbd> Lihat Sekitar</span>
        <span><kbd class="kbd-custom">E</kbd> Interaksi</span>
      </div>
      
      <button id="intro-btn" style="
        padding:16px 58px; border-radius:30px; background:#ff79c6; color:#06060a;
        border:none; font-size:1.05rem; font-weight:700; cursor:pointer; letter-spacing:1.5px;
        box-shadow:0 8px 32px rgba(255,121,198,.25); transition:all .3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        text-transform: uppercase;">
        Mulai Cerita
      </button>
      
      <p style="margin-top:24px; color:#282a36; font-size:.75rem; letter-spacing:0.5px;">
        🎧 Gunakan headphone untuk pengalaman terbaik
      </p>
    </div>
  `;
  document.body.appendChild(intro);
  
  // Fade in halus saat loading selesai
  requestAnimationFrame(() => { intro.style.opacity = '1'; });

  const btn = intro.querySelector('#intro-btn');
  btn.addEventListener('mouseenter', () => { 
    btn.style.transform = 'scale(1.05) translateY(-2px)'; 
    btn.style.boxShadow = '0 12px 38px rgba(255,121,198,.5)'; 
  });
  btn.addEventListener('mouseleave', () => { 
    btn.style.transform = 'scale(1) translateY(0)';    
    btn.style.boxShadow = '0 8px 32px rgba(255,121,198,.25)'; 
  });
  
  btn.addEventListener('click', () => {
    intro.style.opacity = '0';
    // Transisi transparan yang halus sebelum dihapus dari DOM
    setTimeout(() => { 
      if (intro.parentNode) intro.parentNode.removeChild(intro); 
      controls.lock(); 
    }, 1200);
  });
}

showIntroScreen();

// ═══════════════════════════════════════════════════════════════
// 6. SISTEM DIALOG
// ═══════════════════════════════════════════════════════════════
// Fix #7: Engklek kini merupakan tantangan yang sengaja dirancang Mika
const dialogSequence = [
  { name: '💬 Mika', text: 'Eh, Cuking? Tumben banget kamu nyamperin mejaku...' },
  { name: '💬 Mika', text: 'Sebenarnya... aku sengaja nungguin kamu ke sini hari ini.' },
  { name: '💬 Mika', text: 'Tapi sebelum itu — aku mau minta satu hal dulu. Main engklek bareng aku, ya?' },
  { name: '💬 Mika', text: 'Aku janji ini bukan buang-buang waktu. Kamu bakal ngerti nanti kenapa.' },
];

const engklekDoneDialog = [
  { name: '💬 Mika', text: 'Fiuh~ akhirnya selesai juga! Kamu lebih jago dari yang aku kira, lho.' },
  { name: '💬 Mika', text: 'Sebenarnya ini cuma alasan aku aja sih... biar ada waktu lebih lama sama kamu.' },
  { name: '💬 Mika', text: 'Ups, keceplosan. Ya sudah, ayo — aku duluan ke lorong ya. Susul aku!' },
];

// Fix #1 (KRITIS): Clue gembok 4-1-8-2 ditanam secara natural — player HARUS mengingat ini
const sosWinDialog = [
  { name: '💬 Mika', text: 'Wah! Kamu jago juga — hampir saja aku kalah.' },
  { name: '💬 Mika', text: 'Eh ngomong-ngomong... kamu masih ingat kapan kita pertama ketemu?' },
  { name: '💬 Mika', text: 'Kita kenal sudah 4 bulan. Minggu ke-1 kita main bareng. Hari ke-8 ngobrol panjang untuk pertama kalinya.' },
  { name: '💬 Mika', text: 'Dan kamu datang ke kelasku jam 2 siang waktu itu. 4, 1, 8, 2 — aku selalu ingat angka-angka itu.' },
  { name: '💬 Mika', text: 'Anyway, ikut aku ke ujung lorong ya. Ada yang ingin kutunjukkan.' },
];

const sosLoseDialog = [
  { name: '💬 Mika', text: 'Hehe, menang lagi! Tapi mainmu makin bagus kok, Cuking.' },
  { name: '💬 Mika', text: 'Oh ya — sambil jalan, aku mau cerita sesuatu.' },
  { name: '💬 Mika', text: 'Kita kenal 4 bulan lalu. Minggu ke-1 main bareng. Hari ke-8 ngobrol panjang sampai sore.' },
  { name: '💬 Mika', text: 'Dan jam 2 siang — itu pertama kalinya kamu menemuiku. Ingat angkanya: 4, 1, 8, 2.' },
  { name: '💬 Mika', text: 'Yuk ikut aku ke ujung lorong — sudah dari tadi ingin kutunjukkan sesuatu.' },
];

// Fix #6: Mika menunjukkan sisi emosionalnya
const gembokDialog = [
  { name: '💬 Mika', text: 'Ini dia... tempat rahasiaku di sekolah ini.' },
  { name: '💬 Mika', text: 'Aku sering ke sini kalau ingin sendiri. Tapi hari ini — aku sengaja mengajakmu.' },
  { name: '💬 Mika', text: 'Gemboknya perlu kode empat digit. Kamu masih ingat angka yang tadi aku ceritakan?' },
  { name: '💬 Mika', text: '*Mika tersenyum pelan* "Aku percaya kamu ingat, Cuking."' },
];

const labirinWinDialog = [
  { name: '💬 Mika', text: 'Kamu berhasil membukanya sendiri! Hebat.' },
  { name: '💬 Mika', text: 'Di balik pintu ini ada labirin kecil. Aku sering lewat sini untuk ke taman belakang.' },
  { name: '💬 Mika', text: 'Aku tunggu di ujung ya — jangan sampai nyasar!' },
];
const labirinLoseDialog = [
  { name: '💬 Mika', text: 'Hehe, susah ya kodenya? Tenang, aku bantu.' },
  { name: '💬 Mika', text: '...Klik. Terbuka! Di baliknya ada labirin menuju taman belakang.' },
  { name: '💬 Mika', text: 'Kali ini kamu harus bisa sendiri ya — aku tunggu di ujung!' },
];

// Fix #5: Epilog sebelum setiap ending — closure yang terasa earned
const bestEndEpilog = [
  { name: '💬 Mika', text: 'Kamu... benar-benar datang sampai sini.' },
  { name: '💬 Mika', text: 'Sejujurnya aku tidak yakin kamu mau menyusulku sejauh ini.' },
  { name: '💬 Cuking', text: '...' },
  { name: '💬 Mika', text: 'Makasih ya. Untuk hari ini. Untuk tidak menyerah.' },
  { name: '💬 Mika', text: '*Mika menggenggam tanganmu* "Pulang bareng yuk."' },
];

const bittersweetEpilog = [
  { name: '💬 Mika', text: 'Kamu sampai juga...' },
  { name: '💬 Mika', text: 'Banyak hal yang ingin aku katakan. Tapi... entahlah. Sulit.' },
  { name: '💬 Mika', text: 'Setidaknya hari ini kita punya kenangan baru. Itu sudah cukup.' },
];

const secretEndEpilog = [
  { name: '💬 Mika', text: 'Kamu menemukan suratnya...' },
  { name: '💬 Mika', text: 'Berarti kamu sudah tahu. Tentang kita. Tentang sebelumnya.' },
  { name: '💬 Mika', text: 'Aku tidak tahu cara menjelaskannya dengan kata-kata biasa.' },
  { name: '💬 Mika', text: 'Yang penting... kamu ada di sini. Lagi. Dan itu sudah lebih dari cukup.' },
];

const secretItemDialog = [
  { name: '📜 Sepucuk Surat', text: '"Cuking... kita pernah bertemu sebelumnya."' },
  { name: '📜 Sepucuk Surat', text: '"Di tempat yang tidak mungkin kamu ingat."' },
  { name: '📜 Sepucuk Surat', text: '"Tapi aku ingat. Dan aku selalu menunggumu kembali."' },
  { name: '📜 Sepucuk Surat', text: '"— M"' },
];

let isDialogActive      = false;
let currentDialogIndex  = 0;
let activeDialogLines   = dialogSequence;
let activeDialogOnComplete = null;
let canTriggerInteract  = true;
let isNearNPC           = false;

let _currentLineText = ''; // Simpan teks saat ini untuk skip typewriter

function renderCurrentDialog() {
  const line = activeDialogLines[currentDialogIndex];
  document.getElementById('dialog-name').textContent = line.name;
  _currentLineText = line.text;
  sfxDialog();
  runTypewriter(line.text);
}

function startDialogSequence(lines, onComplete) {
  activeDialogLines      = lines;
  activeDialogOnComplete = onComplete;
  currentDialogIndex     = 0;
  isDialogActive         = true;
  controls.unlock();
  hidePrompt();
  dialogBox.style.display = 'block';
  renderCurrentDialog();
}

function advanceDialog() {
  // E pertama saat animasi berjalan → skip ke teks penuh, tunggu E berikutnya
  if (!isTypewriterDone) {
    const textEl = document.getElementById('dialog-text');
    if (textEl) textEl.textContent = _currentLineText;
    skipTypewriter(); // set isTypewriterDone=true, tampilkan LANJUT hint
    return;
  }

  currentDialogIndex++;
  if (currentDialogIndex < activeDialogLines.length) {
    renderCurrentDialog();
  } else {
    isDialogActive          = false;
    dialogBox.style.display = 'none';
    const cb = activeDialogOnComplete;
    activeDialogOnComplete  = null;
    if (cb) cb();
  }
}

function triggerNpcDialog() {
  if (!isDialogActive) {
    startDialogSequence(dialogSequence, () => {
      gameState.affectionPoints += 10;
      updateHUD(true); // pulse — AP naik setelah dialog selesai
      fadeTransition(350, () => switchState(GAME_STATES.MINIGAME_2_ENGKLEK));
    });
  } else {
    advanceDialog();
  }
}

// ═══════════════════════════════════════════════════════════════
// 7. STATE MACHINE
// ═══════════════════════════════════════════════════════════════
function switchState(next) {
  gameState.current = next;
  clearObjectiveMarker();
  console.debug('[State →]', next, '| AP:', gameState.affectionPoints);

  switch (next) {

    // ── Babak 1: Di Dalam Kelas ─────────────────────────────────
    case GAME_STATES.EKSPLORASI_1:
      // Fix #3: Chapter title card Babak 1
      showChapterCard(1, 'Di Dalam Kelas', () => {
        setHint('Temui siswi sekelas — tekan [E] untuk ngobrol');
        setObjectiveMarker(-1, 2.4, -3.2);
        updateHUD();
        setTimeout(() => showToast('📍 Ada siswi yang tampaknya ingin bicara denganmu...', 4000), 300);
      });
      break;

    case GAME_STATES.MINIGAME_2_ENGKLEK:
      startEngklekMinigame(controls, switchState);
      break;

    // ── Babak 2: Di Lorong — Temui Mika di Meja SOS ─────────────
    case GAME_STATES.EKSPLORASI_2:
      // Sembunyikan NPC kelas (model sama dengan Mika — cegah duplikasi visual)
      if (npcVrm) npcVrm.scene.visible = false;
      // Posisikan Mika di lorong dekat meja SOS
      if (mikaVrm) {
        mikaVrm.scene.position.set(CORRIDOR.centerX + 0.4, 0, sosPropZ - 0.8);
        mikaVrm.scene.rotation.y = Math.PI;
        mikaVrm.scene.visible    = true;
      }
      setHint('Masuk lorong → temui Mika di meja kuning');
      setObjectiveMarker(CORRIDOR.centerX, 2.0, sosPropZ);
      updateHUD(true);
      controls.lock();
      // Fix #3: Chapter card Babak 2
      setTimeout(() => showChapterCard(2, 'Di Lorong Utama', () => {
        showToast('💬 "Ayo main SOS bareng! Aku nunggu di lorong." — Mika', 4000);
      }), 400);
      break;

    case GAME_STATES.MINIGAME_3_SOS:
      if (mikaVrm) mikaVrm.scene.visible = false;
      startSosMinigame(controls, switchState);
      break;

    // ── Babak 3: Menuju Ujung Lorong ────────────────────────────
    case GAME_STATES.EKSPLORASI_3: {
      // Fix #2: Bad End menggunakan engklekWon flag, bukan AP threshold.
      // AP threshold (< 30) sebelumnya tidak pernah terpicu karena minimum AP
      // yang bisa masuk EKSPLORASI_3 adalah 35 (dialog+engklekWin+sosFail).
      // Sekarang: Bad End terpicu jika player SKIP engklek (engklekWon=false)
      // DAN kalah SOS (AP = 10+0+5 = 15 < 30).
      if (!gameState.engklekWon && gameState.affectionPoints < 30) {
        switchState(GAME_STATES.ENDING_B);
        return;
      }
      // Fix #3: Chapter card Babak 3 sebelum dialog dimulai
      if (mikaVrm) {
        mikaVrm.scene.position.set(CORRIDOR.centerX + 0.3, 0, EXIT_DOOR_Z - 1.8);
        mikaVrm.scene.rotation.y = Math.PI;
        mikaVrm.scene.visible    = true;
      }
      const _sosSeq = gameState.sosWon ? sosWinDialog : sosLoseDialog;
      startDialogSequence(_sosSeq, () => {
        showChapterCard(3, 'Menuju Ujung Lorong', () => {
          setHint('Ikuti Mika ke ujung lorong → dekati lingkaran pink dan tekan [E]');
          setObjectiveMarker(CORRIDOR.centerX, 2.4, EXIT_DOOR_Z);
          updateHUD();
          controls.lock();
          _secretHintEnabled = true;
          // Beri tahu player bahwa pintu terkunci — akan terbuka setelah tantangan selesai
          setTimeout(() => showToast(
            '🔒 Pintu di ujung lorong masih terkunci — selesaikan semua tantangan untuk membukanya.',
            5000
          ), 800);
        });
      });
      break;
    }

    // ── Babak 4: Gembok ─────────────────────────────────────────
    case GAME_STATES.MINIGAME_4_GEMBOK:
      startDialogSequence(gembokDialog, () => {
        if (mikaVrm) mikaVrm.scene.visible = false;
        startGembokMinigame(controls, switchState);
      });
      break;

    // ── Babak 5: Labirin ─────────────────────────────────────────
    case GAME_STATES.MINIGAME_5_LABIRIN: {
      const _lSeq = gameState.gembokWon ? labirinWinDialog : labirinLoseDialog;
      // Fix #3: Chapter card Babak 4 setelah dialog labirin
      startDialogSequence(_lSeq, () => {
        showChapterCard(4, 'Taman Labirin', () => {
          startLabirinMinigame(controls, switchState);
        });
      });
      break;
    }

    // ── Endings ──────────────────────────────────────────────────
    case GAME_STATES.ENDING_B:
      // Bad End: Mika sudah pergi — tidak ada epilog, langsung ke ending screen
      fadeTransition(500, () => showEndingScreen(
        '😔 Bad End',
        'Kamu tidak cukup berani untuk mengikuti Mika sampai akhir.\nDia pergi tanpa tahu kamu sudah sedekat itu.\n\n"Mungkin... di lain waktu."',
        '#ff5555', controls
      ));
      break;

    case GAME_STATES.ENDING_A:
      // Fix #5: Epilog bittersweet sebelum ending screen
      startDialogSequence(bittersweetEpilog, () => {
        fadeTransition(500, () => showEndingScreen(
          '🌅 Bittersweet End',
          'Kalian menghabiskan hari terakhir bersama,\ntidak banyak yang terucap — tapi ada kehangatan yang tersisa.\n\n"Setidaknya... ada kenangan yang tak akan terlupakan."',
          '#ffaa44', controls
        ));
      });
      break;

    case GAME_STATES.ENDING_C:
      // ── Pintu akhir lorong terbuka sebagai reward sinematik ───────────────
      // Terjadi setelah labirin selesai (menang/kalah) → 3D world kembali terlihat
      // → pemain melihat pintu berayun pelan → baru dialog epilog muncul.
      isEndDoorOpen = true;
      sfxDoor();
      setTimeout(() => {
        if (gameState.secretItemFound) {
          switchState(GAME_STATES.ENDING_S);
        } else if (gameState.affectionPoints >= 60) {
          startDialogSequence(bestEndEpilog, () => {
            fadeTransition(500, () => showEndingScreen(
              '💖 Best End',
              'Kalian berhasil melewati semua rintangan bersama.\nDi penghujung hari itu, Mika menggenggam tanganmu.\n\n"Aku senang kamu ada di sini, Cuking.\nJangan pernah pergi jauh ya."',
              '#ff79c6', controls
            ));
          });
        } else {
          switchState(GAME_STATES.ENDING_A);
        }
      }, 1400); // 1.4 dtk — pintu sempat terlihat berayun sebelum dialog muncul
      break;

    case GAME_STATES.ENDING_S:
      // ENDING_S bisa dipanggil dari ENDING_C (pintu sudah terbuka) ATAU langsung.
      // Jika pintu belum terbuka (edge case), buka sekarang.
      if (!isEndDoorOpen) { isEndDoorOpen = true; sfxDoor(); }
      startDialogSequence(secretEndEpilog, () => {
        fadeTransition(500, () => showEndingScreen(
          '✨ Secret End',
          'Surat itu bukan sekadar pesan biasa...\nMika dan kamu sudah pernah bertemu,\ndi kehidupan yang tak mungkin kamu ingat.\n\n"Aku selalu tahu kamu akan kembali, Cuking."',
          '#bd93f9', controls
        ));
      });
      break;
  }
}

// ═══════════════════════════════════════════════════════════════
// 8. INPUT HANDLER
// ═══════════════════════════════════════════════════════════════
function anyTriggerActive(exclude) {
  if (exclude !== 'back'   && isNearBackDoorTrigger)  return true;
  if (exclude !== 'npc'    && isNearNPC)              return true;
  if (exclude !== 'sos'    && isNearSosProp)          return true;
  if (exclude !== 'secret' && isNearSecretItem)       return true;
  if (exclude !== 'exit'   && isNearExitDoor)         return true;
  if (exclude !== 'cd'     && corridorClassroomDoors.some(d => d.isNearTrigger)) return true;
  return false;
}

const moveState = { forward: false, back: false, left: false, right: false };

document.addEventListener('keydown', e => {
  if (e.code === 'KeyE') {
    if (!canTriggerInteract) return;
    canTriggerInteract = false;
    setTimeout(() => { canTriggerInteract = true; }, 250);

    // Dialog aktif: E selalu = lanjut — apapun sumber dialognya
    if (isDialogActive) { advanceDialog(); return; }

    if (isNearBackDoorTrigger) {
      isBackDoorOpen = true; isNearBackDoorTrigger = false;
      hidePrompt(); sfxDoor(); return;
    }

    const cd = corridorClassroomDoors.find(d => d.isNearTrigger);
    if (cd) {
      cd.isOpen = true; cd.isNearTrigger = false;
      if (!cd.classroomBuilt) { cd.buildClassroom(); cd.classroomBuilt = true; }
      sfxDoor(); hidePrompt(); return;
    }

    // Surat rahasia — pakai dialog system yang proper
    if (isNearSecretItem && !gameState.secretItemCollected) {
      gameState.secretItemCollected = true;
      gameState.secretItemFound     = true;
      sfxCollect();
      if (secretItemMesh) { scene.remove(secretItemMesh); secretItemMesh = null; }
      if (secretLight)    { scene.remove(secretLight); secretLight = null; }
      isNearSecretItem = false;
      hidePrompt();
      startDialogSequence(secretItemDialog, () => { controls.lock(); });
      return;
    }

    if (isNearSosProp && gameState.current === GAME_STATES.EKSPLORASI_2) {
      isNearSosProp = false; hidePrompt();
      switchState(GAME_STATES.MINIGAME_3_SOS); return;
    }

    if (isNearExitDoor && gameState.current === GAME_STATES.EKSPLORASI_3) {
      isNearExitDoor = false; hidePrompt();
      // Pintu TIDAK terbuka di sini — terbuka sebagai reward setelah labirin selesai (di ENDING_C).
      // Player langsung masuk ke alur gembok → labirin, pintu masih tertutup.
      switchState(GAME_STATES.MINIGAME_4_GEMBOK);
      return;
    }

    if (isNearNPC && gameState.current === GAME_STATES.EKSPLORASI_1) {
      triggerNpcDialog(); return;
    }
  }

  if (isDialogActive) return;
  switch (e.code) {
    case 'KeyW': moveState.forward = true;  break;
    case 'KeyS': moveState.back    = true;  break;
    case 'KeyA': moveState.left    = true;  break;
    case 'KeyD': moveState.right   = true;  break;
  }
});

document.addEventListener('keyup', e => {
  switch (e.code) {
    case 'KeyW': moveState.forward = false; break;
    case 'KeyS': moveState.back    = false; break;
    case 'KeyA': moveState.left    = false; break;
    case 'KeyD': moveState.right   = false; break;
  }
});

// ═══════════════════════════════════════════════════════════════
// 9. MAIN LOOP — PRE-ALLOCATED VECTORS (tidak buat new Vector3 setiap frame)
// ═══════════════════════════════════════════════════════════════
const clock    = new THREE.Clock();
const moveSpeed= 4.0;
let _stepAccum = 0;

// Vektor yang dialokasikan sekali di luar loop untuk efisiensi GC
const _v_dir    = new THREE.Vector3();
const _v_side   = new THREE.Vector3();
const _v_vel    = new THREE.Vector3();
const _v_tmp    = new THREE.Vector3();
const _v_npcLoc = new THREE.Vector3();

// Posisi untuk trigger check (reuse, di-update tiap frame)
const _p_backDoor = new THREE.Vector3(-3.8, 0, BACK_WALL_Z);
const _p_sosProp  = new THREE.Vector3(CORRIDOR.centerX, 0, sosPropZ);
const _p_exitDoor = new THREE.Vector3(CORRIDOR.centerX, 0, EXIT_DOOR_Z);

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const time  = clock.elapsedTime;

  // ── Pergerakan Player ────────────────────────────────────────
  if (controls.isLocked && !isDialogActive) {
    camera.getWorldDirection(_v_dir); _v_dir.y = 0; _v_dir.normalize();
    _v_side.crossVectors(camera.up, _v_dir).normalize();
    _v_vel.set(0, 0, 0);
    if (moveState.forward) _v_vel.add(_v_dir);
    if (moveState.back)    _v_vel.sub(_v_dir);
    if (moveState.left)    _v_vel.add(_v_side);
    if (moveState.right)   _v_vel.sub(_v_side);

    if (_v_vel.lengthSq() > 0) {
      _v_vel.normalize().multiplyScalar(moveSpeed * delta);
      _stepAccum += delta;
      if (_stepAccum > 0.44) { sfxStep(); _stepAccum = 0; }
      const ox = playerGroup.position.x, oz = playerGroup.position.z;
      playerGroup.position.x += _v_vel.x;
      if (checkCollision(playerGroup.position.x, playerGroup.position.z)) playerGroup.position.x = ox;
      playerGroup.position.z += _v_vel.z;
      if (checkCollision(playerGroup.position.x, playerGroup.position.z)) playerGroup.position.z = oz;
    }
    playerGroup.position.x = THREE.MathUtils.clamp(playerGroup.position.x, -15, 15);
    playerGroup.position.z = THREE.MathUtils.clamp(playerGroup.position.z, -(CLASSROOM_SIZE.depth/2)-1, CORRIDOR.endZ + 0.5);
  }

  camera.position.set(playerGroup.position.x, 1.5, playerGroup.position.z);

  // ── Animasi Pintu (lerp smooth) ──────────────────────────────
  if (backDoorPivot)
    backDoorPivot.rotation.y = THREE.MathUtils.lerp(backDoorPivot.rotation.y, isBackDoorOpen ? Math.PI/2 : 0, 0.08);
  for (const d of corridorClassroomDoors)
    d.pivot.rotation.y = THREE.MathUtils.lerp(d.pivot.rotation.y, d.isOpen ? d.openAngle : 0, 0.08);
  // Pintu akhir lorong: berayun ke dalam (-PI/2) saat dibuka
  if (endDoorPivot)
    endDoorPivot.rotation.y = THREE.MathUtils.lerp(endDoorPivot.rotation.y, isEndDoorOpen ? -Math.PI / 2 : 0, 0.09);

  // ── Animasi Prop Lorong ──────────────────────────────────────
  if (secretItemMesh) {
    secretItemMesh.rotation.y += delta * 1.8;
    secretItemMesh.position.y = 0.65 + Math.sin(time * 2.2) * 0.06;
  }
  // Exit prop: orb berdenyut
  if (exitPropGroup) {
    const orbScale = 1 + Math.sin(time * 3) * 0.08;
    if (exitPropGroup.children[2]) exitPropGroup.children[2].scale.setScalar(orbScale);
  }

  // Fix #4: Secret item proximity hint — aktif setelah EKSPLORASI_3 dimulai
  if (_secretHintEnabled && secretItemMesh && !gameState.secretItemCollected && !_secretHintShown) {
    const _dHint = playerGroup.position.distanceTo(secretItemMesh.position);
    if (_dHint <= 5.5 && _dHint > 1.3) {
      _secretHintShown = true;
      showToast('✨ Ada sesuatu yang berkilau di lorong ini...', 4500);
      sfxItemNear();
    }
  }

  // ── Trigger Checks ───────────────────────────────────────────
  // Pintu belakang: hanya tersedia setelah EKSPLORASI_1 selesai
  _p_backDoor.y = playerGroup.position.y;
  const _canBack = gameState.current !== GAME_STATES.EKSPLORASI_1 && gameState.current !== GAME_STATES.START;
  const dBD = playerGroup.position.distanceTo(_p_backDoor);
  if (dBD <= 1.5 && !isBackDoorOpen && _canBack) { isNearBackDoorTrigger = true; showPrompt('Buka Pintu Belakang'); }
  else if (isNearBackDoorTrigger && (dBD > 1.5 || isBackDoorOpen || !_canBack)) {
    isNearBackDoorTrigger = false; if (!anyTriggerActive('back')) hidePrompt();
  }

  // Pintu kelas di lorong
  for (const d of corridorClassroomDoors) {
    _v_tmp.set(d.slotX, playerGroup.position.y, d.slotZ);
    const dist = playerGroup.position.distanceTo(_v_tmp);
    if (dist <= 1.5 && !d.isOpen) { d.isNearTrigger = true; showPrompt('Buka Pintu Kelas'); }
    else if (d.isNearTrigger && (dist > 1.5 || d.isOpen)) {
      d.isNearTrigger = false; if (!anyTriggerActive('cd')) hidePrompt();
    }
  }

  // Meja SOS
  if (gameState.current === GAME_STATES.EKSPLORASI_2) {
    _p_sosProp.y = playerGroup.position.y;
    const dSOS = playerGroup.position.distanceTo(_p_sosProp);
    if (dSOS <= 1.5) { isNearSosProp = true; showPrompt('Main SOS bareng Mika'); }
    else if (isNearSosProp && dSOS > 1.5) { isNearSosProp = false; if (!anyTriggerActive('sos')) hidePrompt(); }
  } else if (isNearSosProp) { isNearSosProp = false; if (!anyTriggerActive('sos')) hidePrompt(); }

  // Surat rahasia
  if (secretItemMesh && !gameState.secretItemCollected) {
    const dSI = playerGroup.position.distanceTo(secretItemMesh.position);
    if (dSI <= 1.3) { isNearSecretItem = true; showPrompt('Ambil Surat Misterius'); }
    else if (isNearSecretItem && dSI > 1.3) { isNearSecretItem = false; if (!anyTriggerActive('secret')) hidePrompt(); }
  }

  // Prop trigger akhir lorong
  if (gameState.current === GAME_STATES.EKSPLORASI_3) {
    _p_exitDoor.y = playerGroup.position.y;
    const dEX = playerGroup.position.distanceTo(_p_exitDoor);
    if (dEX <= 2.0) { isNearExitDoor = true; showPrompt('Mulai Tantangan Terakhir'); }
    else if (isNearExitDoor && dEX > 2.0) { isNearExitDoor = false; if (!anyTriggerActive('exit')) hidePrompt(); }
  } else if (isNearExitDoor) { isNearExitDoor = false; if (!anyTriggerActive('exit')) hidePrompt(); }

  // ── NPC: head tracking (siswi sekelas) ───────────────────────
  if (npcVrm && npcVrm.scene.visible) {
    const dNPC = playerGroup.position.distanceTo(npcVrm.scene.position);
    const head = npcVrm.humanoid?.getNormalizedBoneNode('head');
    if (dNPC >= 2.5) {
      if (isNearNPC) {
        isNearNPC = false;
        if (!anyTriggerActive('npc')) hidePrompt();
        if (isDialogActive) { isDialogActive = false; dialogBox.style.display = 'none'; }
      }
      if (head) {
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, 0.1);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, 0.1);
      }
    } else {
      isNearNPC = true;
      if (!isDialogActive && gameState.current === GAME_STATES.EKSPLORASI_1) showPrompt('Ngobrol');
      if (head) {
        npcVrm.scene.worldToLocal(_v_npcLoc.copy(camera.position));
        const ty = THREE.MathUtils.clamp(Math.atan2(-_v_npcLoc.x, -_v_npcLoc.z), -1.2, 1.2);
        const tp = THREE.MathUtils.clamp(Math.atan2(_v_npcLoc.y - 0.75, Math.hypot(_v_npcLoc.x, _v_npcLoc.z)) + 0.02, -0.2, 0.4);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, ty, 0.1);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, tp, 0.1);
      }
    }
  }

  // ── Mika: head tracking (hanya saat visible & dekat) ─────────
  if (mikaVrm && mikaVrm.scene.visible) {
    const dMika = playerGroup.position.distanceTo(mikaVrm.scene.position);
    if (dMika < 5) {
      const mHead = mikaVrm.humanoid?.getNormalizedBoneNode('head');
      if (mHead) {
        mikaVrm.scene.worldToLocal(_v_npcLoc.copy(camera.position));
        const mty = THREE.MathUtils.clamp(Math.atan2(-_v_npcLoc.x, -_v_npcLoc.z), -1.2, 1.2);
        mHead.rotation.y = THREE.MathUtils.lerp(mHead.rotation.y, mty, 0.07);
      }
    }
  }

  // ── Update NPC + Viewmodel + Marker + Kompas ─────────────────
  updateNPCs(delta);          // blink, idle, VRM update untuk SEMUA karakter
  updateViewmodel(moveState.forward || moveState.back || moveState.left || moveState.right ? moveSpeed : 0);
  updateMarkerAnimation(time);
  updateCompass(playerGroup, controls);

  renderer.render(scene, camera);
}

animate();