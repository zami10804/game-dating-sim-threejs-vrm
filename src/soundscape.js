// src/soundscape.js — Suara mengikuti ruangan
// ─────────────────────────────────────────────────────────────────────────────
// Dihitung dari denah (floorplan.js), sama seperti jendela 3D:
//   • dekat jendela LUAR → suara halaman sesuai pemandangannya (bola di lapangan,
//     bel sepeda di parkiran, kicau burung di kebun/taman) + hujan lebih jelas
//   • dekat jendela/pintu kelas yang masih ada kegiatannya (rapat OSIS di XI-C,
//     piket XI-A, ekskul XI-E) → gumaman orang berbicara
// Hanya di dalam gedung; di labirin/taman lapisan ini diam.
import { GAME_STATES, gameState } from './state.js';
import { WINDOWS, isOutdoor, zoneAt as yardZoneAt } from './floorplan.js';
import { CORRIDOR_DOOR_SLOTS, CLASS_NAMES } from './environment.js';
import { getRoomActivity, corridorDoors } from './world.js';
import { setRoomBlend, setRainWindow } from './audio.js';
import { session } from './session.js';

const INSIDE = new Set([
  GAME_STATES.EKSPLORASI_1, GAME_STATES.MINIGAME_2_ENGKLEK, GAME_STATES.EKSPLORASI_2,
  GAME_STATES.MINIGAME_3_SOS, GAME_STATES.EKSPLORASI_3, GAME_STATES.MINIGAME_4_GEMBOK,
  GAME_STATES.JALAN_JALAN,
]);
// Jalan-jalan Sore, di halaman: suara sudut halaman tempat pemain berdiri (teras = lapangan)
const YARD_VIEW = { lapangan: 'lapangan', luar: 'lapangan', parkir: 'parkir', kebun: 'kebun', 'taman-timur': 'taman-timur' };
const EXTERIOR = WINDOWS.filter(w => w.kind === 'exterior');
// Sumber gumaman per kelas: jendela dalam lorong yang menghadap kelas itu + pintunya
const MURMUR = {};
for (const w of WINDOWS) {
  if (w.kind !== 'interior' || w.room !== 'lorong') continue;
  (MURMUR[w.sees] = MURMUR[w.sees] || []).push({ x: w.c.x, z: w.c.z, door: null });
}
CORRIDOR_DOOR_SLOTS.forEach((s, i) => {
  if (s.kind === 'kantin') return;
  (MURMUR[CLASS_NAMES[i]] = MURMUR[CLASS_NAMES[i]] || []).push({ x: s.x, z: s.z, door: i });
});

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
let _acc = 0;
const _state = { outside: 0, view: null, murmur: 0 };

/** Dipanggil tiap frame dari main.js (dihitung ±8× per detik). */
export function updateSoundscape(delta, pos) {
  _acc += delta;
  if (_acc < 0.12) return;
  _acc = 0;
  if (!INSIDE.has(gameState.current) || session.ended || session.minigameMode) {
    _state.outside = 0; _state.murmur = 0; _state.view = null;
    setRoomBlend(0, null, 0); setRainWindow(0);
    return;
  }
  if (gameState.current === GAME_STATES.JALAN_JALAN && isOutdoor(pos.x, pos.z)) {
    const view = YARD_VIEW[yardZoneAt(pos.x, pos.z)] || null;
    _state.outside = 0.6; _state.view = view; _state.murmur = 0;
    setRoomBlend(0.6, view, 0); setRainWindow(0);
    return;
  }
  // Jendela luar terdekat (di ruangan yang sama — dinding memisahkan ruangan lain ≥ 2 m)
  let best = null, bestD = Infinity;
  for (const w of EXTERIOR) {
    const d = Math.hypot(pos.x - w.c.x, pos.z - w.c.z);
    if (d < bestD) { bestD = d; best = w; }
  }
  const outside = best ? clamp01(1 - (bestD - 0.6) / 3.6) : 0;
  // Gumaman dari kelas yang masih aktif
  const rooms = getRoomActivity();
  let murmur = 0;
  for (const name in MURMUR) {
    if (!rooms[name]) continue;
    for (const src of MURMUR[name]) {
      const open = src.door !== null && corridorDoors[src.door] && corridorDoors[src.door].isOpen;
      const d = Math.hypot(pos.x - src.x, pos.z - src.z);
      murmur = Math.max(murmur, clamp01(1 - d / (open ? 6 : 4.2)) * (open ? 1 : 0.65));
    }
  }
  _state.outside = outside; _state.view = outside > 0 ? best.sees : null; _state.murmur = murmur;
  setRoomBlend(outside, _state.view, murmur);
  setRainWindow(outside);
}
export function getSoundscape() {
  return { outside: +_state.outside.toFixed(2), view: _state.view, murmur: +_state.murmur.toFixed(2) };
}
