// src/denah.js — Denah sekolah (tombol M / menu jeda)
// ─────────────────────────────────────────────────────────────────────────────
// Peta 2D gedung yang digambar langsung dari floorplan.js (sumber yang sama dengan
// dinding & jendela 3D), jadi selalu cocok dengan dunia. Arah peta mengikuti
// pandangan pemain saat berjalan menjauhi XI-B: ujung lorong di atas, XI-A/XI-D
// di kanan, XI-C/XI-E di kiri. Menampilkan posisi & arah pandang pemain, Mika,
// tujuan saat ini, pintu yang sudah dibuka, dan petunjuk gembok yang ditemukan.
import * as THREE from 'three';
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { BLOCKS, BUILDING, TERAS, LOCKED_DOORS, osisFlipchartWorld, YARD_NAMES, zoneAt as yardZoneAt } from './floorplan.js';
import { CORRIDOR, CORRIDOR_DOOR_SLOTS, CLASSROOM_SIZE, CLASS_NAMES } from './environment.js';
import { corridorDoors, doors } from './world.js';
import { getMikaPosition } from './npc.js';
import { camera } from './scene.js';
import { playerGroup, controls, isPointerLocked, maybeResumeLock } from './player.js';
import { sfxPaper } from './audio.js';
import { L } from './i18n.js';
import { keyText } from './device.js';
import { currentObjective } from './flow.js';
import { getSettings } from './save.js';

// Denah hanya dibuka saat menjelajah di dalam gedung
const INDOOR = [GAME_STATES.EKSPLORASI_1, GAME_STATES.EKSPLORASI_2, GAME_STATES.EKSPLORASI_3, GAME_STATES.JALAN_JALAN];

// Letak petunjuk gembok di dunia (dunia x, z)
const HD = CLASSROOM_SIZE.depth / 2, HW = CLASSROOM_SIZE.width / 2;
const LEFT_FACE = CORRIDOR.centerX - CORRIDOR.halfWidth;
const RIGHT_FACE = CORRIDOR.centerX + CORRIDOR.halfWidth;
const FC = osisFlipchartWorld();
const CLUE_SPOTS = {
  bulan:  [{ x: LEFT_FACE + 0.3, z: 14.0 }, { x: FC.x, z: FC.z }],
  minggu: [{ x: -HW + 0.3, z: -HD + 2.4 }],
  hari:   [{ x: -HW + 0.3, z: -HD + 2.4 }],
  jam:    [{ x: RIGHT_FACE - 0.3, z: 9.6 }],
};

const css = document.createElement('style');
css.textContent = `
  #denah { position: fixed; inset: 0; z-index: 186; display: flex; align-items: center; justify-content: center;
    background: rgba(6,6,14,.62); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); }
  #denah.hidden { display: none; }
  #denah .dn-box { display: flex; gap: 18px; align-items: stretch; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px);
    background: linear-gradient(180deg, rgba(26,22,40,.98), rgba(14,12,24,.98)); border: 1px solid rgba(255,255,255,.1);
    border-radius: 16px; padding: 16px 18px; color: #ece8f6; font-family: 'Segoe UI', system-ui, sans-serif; box-shadow: 0 24px 70px rgba(0,0,0,.6); }
  #denah canvas { display: block; height: min(640px, calc(100vh - 60px)); width: auto; aspect-ratio: 360 / 700; border-radius: 10px; background: #1b2a1d; }
  #denah .dn-side { width: 230px; display: flex; flex-direction: column; gap: 10px; font-size: .86rem; line-height: 1.5; }
  #denah h3 { margin: 0; color: #ff9ad5; font-size: 1.15rem; }
  #denah .dn-legend div { display: flex; gap: 8px; align-items: center; }
  #denah .dn-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; flex: none; }
  #denah .dn-note { color: #a9a6c4; font-size: .78rem; }
  #denah .dn-close { margin-top: auto; font: inherit; font-weight: 700; cursor: pointer; padding: 9px 20px; border-radius: 99px; border: 0;
    background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #170b1b; }
  @media (max-width: 640px) { #denah .dn-box { flex-direction: column; } #denah .dn-side { width: auto; } #denah canvas { height: min(60vh, 520px); } }
  body.hi-contrast #denah .dn-box { background: #000; border: 2px solid #fff; }
`;
document.head.appendChild(css);

const el = document.createElement('div');
el.id = 'denah';
el.className = 'hidden';
el.setAttribute('role', 'dialog');
el.setAttribute('aria-label', L('Denah sekolah', 'School map'));
el.innerHTML = `<div class="dn-box">
  <canvas width="360" height="700"></canvas>
  <div class="dn-side">
    <h3>🗺 ${L('Denah Sekolah', 'School Map')}</h3>
    <div class="dn-where"></div>
    <div class="dn-legend">
      <div><i style="background:#8be9fd"></i>${L('Kamu (panah = arah pandang)', 'You (arrow = view direction)')}</div>
      <div><i style="background:#ff79c6"></i>Mika</div>
      <div><i style="background:#ffd76a;border-radius:2px;transform:rotate(45deg)"></i>${L('Tujuan saat ini', 'Current objective')}</div>
      <div><i style="background:#50fa7b;border-radius:2px"></i>${L('Pintu terbuka', 'Open door')}</div>
      <div><span>🔎</span>${L('Petunjuk gembok yang ditemukan', 'Padlock clues found')}</div>
    </div>
    <div class="dn-note"></div>
    <button class="dn-close" data-gp>${keyText(L('Tutup [M]', 'Close [M]'))}</button>
  </div></div>`;
document.body.appendChild(el);
const cv = el.querySelector('canvas'), c = cv.getContext('2d');

const PAD = 14;
const S = Math.min((cv.width - PAD * 2) / (BUILDING.x1 - BUILDING.x0), (cv.height - PAD * 2 - 40) / (BUILDING.z1 - BUILDING.z0));
const OX = (cv.width - (BUILDING.x1 - BUILDING.x0) * S) / 2;
const OY = 30;
// Cermin X: kanan peta = sisi -X (kanan pemain saat menghadap utara)
const sx = x => OX + (BUILDING.x1 - x) * S;
const sy = z => OY + (BUILDING.z1 - z) * S;

const NAMES = {
  'XI-B': L('XI-B (kelasmu)', 'XI-B (your class)'), lorong: L('Lorong', 'Hallway'), kantin: L('Kantin', 'Canteen'),
  'ruang-guru': L('Ruang Guru 🔒', 'Staff Room 🔒'), toilet: L('Toilet · Gudang 🔒', 'Restroom · Storage 🔒'),
};
const FILL = { kelas: '#e9dfc8', lorong: '#b9b4aa', kantin: '#cfe3c4', pelengkap: '#8d8a84' };

function rect(b, fill, stroke = '#3b3428') {
  const x0 = sx(b.x1), x1 = sx(b.x0), y0 = sy(b.z1), y1 = sy(b.z0);
  c.fillStyle = fill; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.strokeStyle = stroke; c.lineWidth = 1.5; c.strokeRect(x0 + 0.75, y0 + 0.75, x1 - x0 - 1.5, y1 - y0 - 1.5);
  return { x0, x1, y0, y1 };
}
function label(text, x, y, size = 12, color = '#2b2438', rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = color; c.font = `700 ${size}px 'Segoe UI', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 0, 0); c.restore();
}

function draw() {
  c.clearRect(0, 0, cv.width, cv.height);
  // Halaman
  c.fillStyle = '#26402a'; c.fillRect(0, 0, cv.width, cv.height);
  const walk = gameState.current === GAME_STATES.JALAN_JALAN;
  label(walk ? L('▲ pintu ke halaman belakang (terbuka)', '▲ door to the back yard (open)')
    : doors.endOpen ? L('▲ pintu taman (terbuka)', '▲ garden door (open)') : L('▲ pintu taman 🔒', '▲ garden door 🔒'), cv.width / 2, 14, 11, '#cfe8c8');
  // Teras
  const t = rect(TERAS, '#c9b9a0', '#6b5a44');
  label(L('Teras', 'Veranda'), (t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, 10, '#4a3b2a', -Math.PI / 2);
  // Blok bangunan
  for (const b of BLOCKS) {
    const r = rect(b, FILL[b.kind] || '#ccc');
    const name = NAMES[b.id] || b.id;
    const vertical = b.id === 'lorong';
    // Nama ruang di bagian atas blok supaya tidak tertutup penanda pemain/tujuan
    const ly = vertical ? (r.y0 + r.y1) / 2 : r.y0 + 16;
    label(name, (r.x0 + r.x1) / 2, ly, b.kind === 'pelengkap' ? 10 : 12, b.kind === 'pelengkap' ? '#2a2a2a' : '#2b2438', vertical ? -Math.PI / 2 : 0);
  }
  // Pintu kelas cabang & kantin (di dinding lorong)
  CORRIDOR_DOOR_SLOTS.forEach((slot, i) => {
    const d = corridorDoors[i];
    const open = d && d.isOpen;
    c.fillStyle = open ? '#50fa7b' : '#6b4a2e';
    c.fillRect(sx(slot.x) - 3, sy(slot.z + 0.6), 6, 1.2 * S);
  });
  for (const d of LOCKED_DOORS) { c.fillStyle = '#5b4a3a'; c.fillRect(sx(d.x) - 3, sy(d.z + 0.45), 6, 0.9 * S); }
  // Pintu belakang XI-B & pintu ujung lorong
  c.fillStyle = doors.backOpen ? '#50fa7b' : '#6b4a2e';
  c.fillRect(sx(CORRIDOR.centerX + 0.5), sy(CORRIDOR.startZ) - 3, 1.0 * S, 6);
  c.fillStyle = doors.endOpen ? '#50fa7b' : '#b23a2a';
  c.fillRect(sx(CORRIDOR.centerX + 0.6), sy(CORRIDOR.endZ) - 3, 1.2 * S, 6);
  // Petunjuk yang sudah ditemukan
  const seen = new Set();
  for (const id of gameState.clues || []) for (const p of CLUE_SPOTS[id] || []) {
    const k = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    if (seen.has(k)) continue; seen.add(k);
    c.font = '13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('🔎', sx(p.x), sy(p.z));
  }
  // Tujuan
  const obj = getSettings().showGuide !== false ? currentObjective() : null;
  if (obj && INDOOR.includes(gameState.current)) {
    const x = sx(obj.x), y = sy(obj.z);
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
    c.fillStyle = '#ffd76a'; c.strokeStyle = '#3a2a05'; c.lineWidth = 1.5;
    c.fillRect(-5, -5, 10, 10); c.strokeRect(-5, -5, 10, 10); c.restore();
  }
  // Mika
  const mp = getMikaPosition();
  if (mp && inBuilding(mp.x, mp.z)) {
    c.fillStyle = '#ff79c6'; c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.arc(sx(mp.x), sy(mp.z), 5.5, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  // Pemain + arah pandang
  const p = playerGroup.position;
  const dir = camera.getWorldDirection(new THREE.Vector3());
  // Layar: x dicerminkan, y terbalik → arah layar (-dx, -dz); panah digambar menghadap atas
  const ang = Math.atan2(-dir.x, dir.z);
  // Di halaman (Jalan-jalan Sore): panah ditahan di tepi kertas, agak pudar
  const inside = inBuilding(p.x, p.z);
  const px = Math.min(cv.width - 12, Math.max(12, sx(p.x))), py = Math.min(cv.height - 24, Math.max(24, sy(p.z)));
  c.save(); c.translate(px, py); c.rotate(ang);
  if (!inside) c.globalAlpha = 0.6;
  c.fillStyle = '#8be9fd'; c.strokeStyle = '#0b2530'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke();
  c.restore();
  label(L('▼ teras & lapangan di sisi XI-B', '▼ veranda & court beside XI-B'), cv.width / 2, cv.height - 12, 10, '#cfe8c8');
}

const inBuilding = (x, z) => x > BUILDING.x0 && x < BUILDING.x1 && z > BUILDING.z0 && z < BUILDING.z1;

function whereText() {
  const p = playerGroup.position;
  for (const b of BLOCKS) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) return NAMES[b.id] || b.id;
  const zone = yardZoneAt(p.x, p.z);
  return YARD_NAMES[zone] ? `${L('halaman', 'grounds')} — ${YARD_NAMES[zone]}` : L('di luar gedung', 'outside the building');
}

let _openedAt = 0, _fromPause = false, _raf = 0;
function loop() { draw(); _raf = requestAnimationFrame(loop); }

function onKey(e) {
  if (e.repeat) return;
  if (['KeyM', 'Escape', 'KeyE', 'KeyQ'].includes(e.code)) {
    e.preventDefault();
    if (performance.now() - _openedAt > 200) closeMap();
  }
}
el.addEventListener('click', e => { if (e.target === el || e.target.closest('.dn-close')) closeMap(); });

/** Denah hanya bermakna di dalam gedung sekolah. */
export function canOpenMap({ fromPause = false } = {}) {
  return (fromPause || !session.panel) && INDOOR.includes(gameState.current) && !session.ended && !session.minigameMode;
}

export function openMap({ fromPause = false } = {}) {
  if (session.panel || !canOpenMap({ fromPause })) return false;
  _fromPause = fromPause;
  _openedAt = performance.now();
  session.panel = { id: 'denah', onKey };
  if (isPointerLocked()) controls.unlock();
  el.querySelector('.dn-where').innerHTML = `${L('Kamu di', 'You are in')}: <b>${whereText()}</b>`;
  const opened = corridorDoors.filter(d => d.isOpen).length;
  el.querySelector('.dn-note').textContent = gameState.current === GAME_STATES.JALAN_JALAN ? L(
    'Peta digambar seperti saat kamu menghadap ujung lorong. Jalan-jalan Sore: semua pintu lorong terbuka; pintu ujung lorong menuju halaman belakang, lalu bisa memutar ke teras, lapangan, kebun, parkiran & gerbang.',
    'Drawn as if you face the end of the hallway. Afternoon Stroll: every hallway door is open; the door at the end leads to the back yard, and from there around to the veranda, court, garden, parking & gate.') : L(
    `Peta digambar seperti saat kamu menghadap ujung lorong: XI-C & XI-E di kiri, XI-A & XI-D di kanan. ${opened}/${corridorDoors.length} pintu lorong sudah dibuka · ${(gameState.clues || []).length}/4 petunjuk gembok · Ruang guru, toilet & gudang terkunci.`,
    `Drawn as if you face the end of the hallway: XI-C & XI-E on the left, XI-A & XI-D on the right. ${opened}/${corridorDoors.length} hallway doors opened · ${(gameState.clues || []).length}/4 padlock clues · The staff room, restroom & storage are locked.`);
  el.classList.remove('hidden');
  sfxPaper();
  loop();
  return true;
}

export function closeMap() {
  if (el.classList.contains('hidden')) return;
  cancelAnimationFrame(_raf);
  el.classList.add('hidden');
  session.panel = null;
  if (!_fromPause) maybeResumeLock();
}
export function isMapOpen() { return !el.classList.contains('hidden'); }
export function _mapDebug() { return { open: isMapOpen(), names: CLASS_NAMES.slice(), scale: +S.toFixed(2) }; }
