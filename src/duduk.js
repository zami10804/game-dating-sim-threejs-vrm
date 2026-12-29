// src/duduk.js — Semua tempat duduk yang bisa diduduki Cuking
// ─────────────────────────────────────────────────────────────────────────────
// Daftarnya diturunkan dari tata letak yang sama dengan perabotnya (environment.js,
// locations.js, floorplan.js), jadi kursi baru otomatis bisa diduduki:
//   • kursi siswa & kursi guru di kelima kelas
//   • bangku kantin, bangku lorong, bangku teras, dan bangku taman (Epilog)
// Bangku panjang diduduki di titik yang terdekat dengan pemain. Kursi yang sedang
// dipakai Mika / siswa, dan bagian bangku tempat Oyen tidur, tidak ditawarkan.
// Gerak duduk & berdirinya ada di player.js (sitDown / standUp).
import * as THREE from 'three';
import { camera } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import {
  CLASSROOM_SIZE, CLASS_LAYOUT, CORRIDOR, CORRIDOR_DOOR_SLOTS, CLASS_NAMES, MAIN_TEACHER_SIDE, WALL_THICKNESS, classroomSeats,
} from './environment.js';
import { sideRoomTransform, sideRoomToWorld } from './floorplan.js';
import { CANTEEN_BENCHES, FIELD_BENCHES, MIKA_BENCH } from './locations.js';
import { TERAS_BENCHES } from './exterior.js';
import { mainRoom } from './world.js';
import { playerGroup } from './player.js';
import { getMikaPosition, mikaPose } from './npc.js';
import { isStudentSeat } from './students.js';
import { catState, CAT_SPOTS } from './kucing.js';
import { L } from './i18n.js';

const PI = Math.PI;
const FACE_E = -PI / 2, FACE_W = PI / 2; // arah hadap (rotasi Y model VRM0): +X, −X
const REACH = 1.15;      // jarak pemain ke dudukan (m)
const FACING = 0.8;      // harus menghadap dudukannya (±37°) → tidak muncul saat sekadar lewat
const CHAIR_FWD = 0.08;  // pinggul sedikit di depan pusat kursi, sama dengan siswa & Mika
const CAT_ROOM = 0.5;    // jarak duduk dari Oyen (m)
const STATES = [GAME_STATES.EKSPLORASI_1, GAME_STATES.EKSPLORASI_2, GAME_STATES.EKSPLORASI_3, GAME_STATES.JALAN_JALAN, GAME_STATES.EPILOG_TAMAN];

// kursi  : { id, x, z, rotY, top, obj? }            obj = kursi yang bisa bergeser (piket)
// bangku : { id, x, z, rotY, top, along, half }     along = sumbu panjang, half = jauh duduk dari tengah
//          rotY null = tanpa sandaran → menghadap ke sisi tempat pemain datang
const seats = [];

function addRoomSeats(name, toWorld, rotY, teacherSide) {
  const put = (id, lx, lz, turn) => {
    const w = toWorld(lx, lz);
    seats.push({ id: `${name}-${id}`, x: w.x, z: w.z, rotY: rotY + turn, top: 0.47 });
  };
  classroomSeats().forEach((c, i) => put(i + 1, c.x, c.z, 0));                                            // menghadap papan
  put('guru', teacherSide * CLASS_LAYOUT.teacherX, -CLASSROOM_SIZE.depth / 2 + CLASS_LAYOUT.teacherChairZ, PI); // menghadap murid
}
addRoomSeats('XI-B', (x, z) => ({ x, z }), 0, MAIN_TEACHER_SIDE);
CORRIDOR_DOOR_SLOTS.forEach((slot, i) => {
  if (slot.kind === 'kantin') return;
  addRoomSeats(CLASS_NAMES[i], (x, z) => sideRoomToWorld(slot, x, 0, z), sideRoomTransform(slot).rotY, -1);
});
// Kursi piket yang miring: duduknya mengikuti letak kursi yang sebenarnya
mainRoom.traverse(o => {
  const c = o.userData && o.userData.studentChair;
  if (!c) return;
  const s = seats.find(q => Math.abs(q.x - c.x) < 0.01 && Math.abs(q.z - c.z) < 0.01);
  if (s) s.obj = o;
});

CANTEEN_BENCHES.forEach((b, i) => seats.push({ id: `kantin-${i + 1}`, x: b.x, z: b.z, rotY: b.side < 0 ? FACE_E : FACE_W, top: 0.465, along: 'z', half: b.len / 2 - 0.28 }));
TERAS_BENCHES.forEach((b, i) => seats.push({ id: `teras-${i + 1}`, x: b.x, z: b.z, rotY: null, top: 0.48, along: 'z', half: b.len / 2 - 0.28 }));
seats.push({
  id: 'lorong', x: CORRIDOR.centerX - CORRIDOR.halfWidth + WALL_THICKNESS / 2 + 0.3, z: 35.9, rotY: FACE_E, top: 0.475, along: 'z', half: 0.6,
  label: L('Duduk Sebentar', 'Sit for a While'), minutes: 2,
  thought: L('(Bangku ini... Mika sering duduk di sini menungguku selesai piket. Lorongnya sepi sekali sore ini.)',
    '(This bench... Mika often sat here waiting for me to finish cleaning duty. The hallway is so quiet this afternoon.)'),
});
// Bangku Mika punya interaksinya sendiri (flow.js); yang lain tetap bisa diduduki
FIELD_BENCHES.filter(b => b !== MIKA_BENCH).forEach((b, i) => seats.push({ id: `taman-${i + 1}`, x: b.x, z: b.z + 0.02, rotY: 0, top: 0.45, along: 'x', half: 0.5 }));

const clamp = THREE.MathUtils.clamp;
/** Tempat duduk persisnya untuk pemain di (px, pz), atau null bila sedang ditempati. */
function spotOn(s, px, pz) {
  let { x, z, rotY } = s;
  if (s.obj) { x = s.obj.position.x; z = s.obj.position.z; rotY = s.obj.rotation.y; }
  if (s.along === 'z') z = clamp(pz, s.z - s.half, s.z + s.half);
  else if (s.along === 'x') x = clamp(px, s.x - s.half, s.x + s.half);
  else { x -= Math.sin(rotY) * CHAIR_FWD; z -= Math.cos(rotY) * CHAIR_FWD; }
  if (rotY === null) rotY = px > s.x ? FACE_E : FACE_W;
  // Oyen tidur di bangku → duduk di sebelahnya
  const cat = CAT_SPOTS.teras;
  if (s.along === 'z' && catState().spot === 'teras' && Math.abs(cat.x - s.x) < 0.4 && Math.abs(z - cat.z) < CAT_ROOM) {
    const side = Math.sign(s.z - cat.z) || 1; // sisi bangku yang lebih lapang
    z = cat.z + side * CAT_ROOM;
    if (Math.abs(z - s.z) > s.half) return null;
  }
  return { id: s.id, x, z, rotY, top: s.top, minutes: s.minutes, thought: s.thought };
}
/** Kursi ini sedang dipakai Mika atau siswa. */
export function isSeatTaken(x, z) {
  const m = mikaPose === 'sitting' && getMikaPosition();
  return !!(m && Math.hypot(m.x - x, m.z - z) < 0.4) || isStudentSeat(x, z);
}

const _dir = new THREE.Vector3(), _to = new THREE.Vector3();
/** Seberapa tepat sebuah titik ditatap: 1 = persis di tengah pandangan. */
export function aimAt(v) {
  camera.getWorldDirection(_dir);
  return _to.copy(v).sub(camera.position).normalize().dot(_dir);
}

const _seatPos = new THREE.Vector3();
/** Tempat duduk kosong yang dekat & dihadapi pemain: { id:'seat', label, seat, aim } atau null. */
export function findSeat() {
  if (!STATES.includes(gameState.current)) return null;
  const p = playerGroup.position;
  camera.getWorldDirection(_dir);
  const len = Math.hypot(_dir.x, _dir.z) || 1, fx = _dir.x / len, fz = _dir.z / len;
  let best = null, bestScore = -Infinity;
  for (const s of seats) {
    const pad = REACH + (s.half || 0) + 0.3;
    if (Math.abs(s.x - p.x) > pad || Math.abs(s.z - p.z) > pad) continue;
    const at = spotOn(s, p.x, p.z);
    if (!at) continue;
    const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
    if (d > REACH) continue;
    const face = d < 0.05 ? 1 : (dx * fx + dz * fz) / d;
    if (face < FACING) continue;
    const score = face - d * 0.4;
    if (score <= bestScore || isSeatTaken(at.x, at.z)) continue;
    bestScore = score; best = at; best.label = s.label;
  }
  if (!best) return null;
  return { id: 'seat', label: best.label || L('Duduk', 'Sit Down'), seat: best, aim: aimAt(_seatPos.set(best.x, 0.55, best.z)) };
}

/** Untuk tes (dev). */
export const _seatsDebug = {
  get list() { return seats.map(s => ({ id: s.id, x: +s.x.toFixed(3), z: +s.z.toFixed(3), rotY: s.rotY, along: s.along || null, half: s.half || 0, taken: isSeatTaken(s.x, s.z) })); },
  reach: REACH,
};
