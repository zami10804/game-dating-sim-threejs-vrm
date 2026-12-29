// src/piket.js — Piket Kamis bersama Mika (opsional, memakan waktu cerita)
// ─────────────────────────────────────────────────────────────────────────────
//   Babak 1 (kelas)  : hapus papan tulis (±3 menit) · rapikan 3 kursi miring (±1 menit/kursi)
//   Babak 2–3 (lorong): pilah sampah di tempat sampah dekat bangku (±3 menit)
// Tiap tugas selesai: +2 poin afeksi & komentar Mika. Ketiganya → pencapaian.
import * as THREE from 'three';

import { camera } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { mainRoom, PIKET_CHAIRS } from './world.js';
import { CLASSROOM_SIZE, CORRIDOR, WALL_THICKNESS } from './environment.js';
import { dist2D, controls, isPointerLocked, maybeResumeLock } from './player.js';
import { handAction } from './hands.js';
import { sayBubble } from './chatter.js';
import { showToast, updateHUD, showAffectionGain } from './ui.js';
import { sfxCollect, sfxChoice, sfxFail } from './audio.js';
import { unlock } from './achievements.js';
import { PIKET_TASKS } from './diary.js';
import { L } from './i18n.js';

const HALF_D = CLASSROOM_SIZE.depth / 2;
const LEFT_FACE = CORRIDOR.centerX - CORRIDOR.halfWidth + WALL_THICKNESS / 2;
const BOARD_POS = new THREE.Vector3(0, 1.85, -HALF_D + 0.12);
const BIN_POS = { x: LEFT_FACE + 0.26, z: 37.5 };
const BIN_LOOK = new THREE.Vector3(BIN_POS.x, 0.5, BIN_POS.z);
const PIKET_AP = 2;

// ── Kursi miring (dipilih jauh dari bangku Mika & meja Cuking) ──
const MESSY = PIKET_CHAIRS;
const chairs = [];
mainRoom.traverse(o => {
  const sc = o.userData && o.userData.studentChair;
  if (!sc) return;
  const i = MESSY.findIndex(([x, z]) => Math.abs(sc.x - x) < 0.01 && Math.abs(sc.z - z) < 0.01);
  if (i < 0) return;
  const home = { x: o.position.x, z: o.position.z, ry: o.rotation.y };
  const tilt = [0.55, -0.62, 0.48][i];
  o.position.x += [0.16, -0.14, 0.12][i];
  o.position.z += 0.2;
  o.rotation.y = tilt;
  chairs.push({ obj: o, home, done: false, anim: 0 });
});

const _dir = new THREE.Vector3();
const _to = new THREE.Vector3();
const _chairLook = new THREE.Vector3();
function looking(target, min) {
  camera.getWorldDirection(_dir);
  _to.copy(target).sub(camera.position).normalize();
  return _to.dot(_dir) >= min;
}

function award(id, line) {
  if (gameState.piket.includes(id)) return;
  gameState.piket.push(id);
  gameState.affectionPoints += PIKET_AP;
  updateHUD(true);
  showAffectionGain(PIKET_AP);
  sfxCollect();
  if (line) sayBubble(line, 4200);
  showToast(L(`🧹 Piket: ${PIKET_TASKS[id]} ✓`, `🧹 Duty: ${PIKET_TASKS[id]} ✓`), 3200);
  if (Object.keys(PIKET_TASKS).every(k => gameState.piket.includes(k))) unlock('piket');
}

/** Interaksi piket yang tersedia saat ini (atau null). */
export function findPiket() {
  const s = gameState.current;
  if (s === GAME_STATES.EKSPLORASI_1) {
    if (!gameState.piket.includes('papan') && dist2D(0, -HALF_D + 0.9) < 1.9 && looking(BOARD_POS, 0.45)) {
      return { id: 'piket', task: 'papan', look: BOARD_POS, label: L('Hapus papan tulis (±3 menit)', 'Wipe the whiteboard (±3 min)') };
    }
    if (!gameState.piket.includes('kursi')) {
      for (const ch of chairs) {
        if (ch.done) continue;
        // Harus ditatap juga — agar tidak merebut prompt jendela/kalender di dekatnya
        if (dist2D(ch.obj.position.x, ch.obj.position.z) < 1.25
            && looking(_chairLook.set(ch.obj.position.x, 0.45, ch.obj.position.z), 0.45)) {
          return { id: 'piket', task: 'kursi', chair: ch, look: _chairLook, label: L('Rapikan kursi (±1 menit)', 'Straighten the chair (±1 min)') };
        }
      }
    }
  }
  if ((s === GAME_STATES.EKSPLORASI_2 || s === GAME_STATES.EKSPLORASI_3) && !gameState.piket.includes('sampah')
      && dist2D(BIN_POS.x + 0.6, BIN_POS.z) < 1.4) {
    return { id: 'piket', task: 'sampah', look: BIN_LOOK, label: L('Pilah sampah (±3 menit)', 'Sort the rubbish (±3 min)') };
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════
// PANEL "SEDANG BEKERJA" & PILAH SAMPAH
// ═══════════════════════════════════════════════════════════════
const css = document.createElement('style');
css.textContent = `
  #piket-ui { position: fixed; inset: 0; z-index: 175; display: flex; align-items: center; justify-content: center; pointer-events: none; }
  #piket-ui.hidden { display: none; }
  #piket-ui .pk-work { pointer-events: none; padding: 14px 22px; border-radius: 14px; background: rgba(10,10,20,.78); color: #f1eef8;
    font: 600 1rem 'Segoe UI', sans-serif; border: 1px solid rgba(255,255,255,.14); text-align: center; min-width: 260px; }
  #piket-ui .pk-bar { margin-top: 10px; height: 8px; border-radius: 99px; background: rgba(255,255,255,.12); overflow: hidden; }
  #piket-ui .pk-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ff79c6, #bd93f9); }
  #piket-ui .pk-sort { pointer-events: auto; width: min(560px, calc(100vw - 24px)); padding: 20px 22px; border-radius: 16px;
    background: linear-gradient(180deg, rgba(28,24,44,.98), rgba(14,12,24,.98)); border: 1px solid rgba(255,255,255,.1);
    color: #eeeaf7; font-family: 'Segoe UI', sans-serif; text-align: center; box-shadow: 0 24px 70px rgba(0,0,0,.6); }
  #piket-ui h3 { margin: 0 0 4px; color: #ff9ad5; }
  #piket-ui .pk-sub { margin: 0 0 14px; color: #a9a6c4; font-size: .85rem; }
  #piket-ui .pk-item { font-size: 2.6rem; margin: 6px 0 2px; }
  #piket-ui .pk-name { font-weight: 700; margin-bottom: 14px; }
  #piket-ui .pk-bins { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  #piket-ui .pk-bins button { font: inherit; font-weight: 700; cursor: pointer; padding: 12px 14px; border-radius: 12px; min-width: 140px;
    border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.05); color: #f1eef8; }
  #piket-ui .pk-bins button:hover { border-color: #ff79c6; }
  #piket-ui .pk-bins small { display: block; font-weight: 500; opacity: .6; font-size: .72rem; }
  #piket-ui .pk-fb { min-height: 1.4em; margin-top: 10px; font-size: .88rem; }
  #piket-ui .pk-fb.ok { color: #50fa7b; } #piket-ui .pk-fb.no { color: #ffb86c; }
`;
document.head.appendChild(css);
const ui = document.createElement('div');
ui.id = 'piket-ui';
ui.className = 'hidden';
document.body.appendChild(ui);

/** Animasi "sedang bekerja" (gerak & input ditahan), lalu onDone. spots = titik yang diraih tangan bergantian. */
function work(text, secs, spots, onDone) {
  session.panel = { id: 'piket', onKey: e => e.preventDefault() };
  ui.innerHTML = `<div class="pk-work">${text}<div class="pk-bar"><i></i></div></div>`;
  ui.classList.remove('hidden');
  const bar = ui.querySelector('i');
  const t0 = performance.now();
  spots.forEach((at, i) => setTimeout(() => { if (session.panel && session.panel.id === 'piket') handAction('reach', { at }); }, i * 700));
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
    bar.style.width = `${k * 100}%`;
    if (k < 1) { requestAnimationFrame(tick); return; }
    ui.classList.add('hidden');
    session.panel = null;
    onDone();
  };
  requestAnimationFrame(tick);
}

const TRASH = [
  { icon: '🍌', name: L('Kulit pisang', 'Banana peel'), bin: 0 },
  { icon: '🧴', name: L('Botol plastik', 'Plastic bottle'), bin: 1 },
  { icon: '📄', name: L('Kertas coretan', 'Scrap paper'), bin: 2 },
  { icon: '🍂', name: L('Daun kering', 'Dry leaves'), bin: 0 },
  { icon: '🥫', name: L('Kaleng minuman', 'Drink can'), bin: 1 },
  { icon: '📦', name: L('Kardus susu', 'Milk carton'), bin: 2 },
];
const BINS = [
  { icon: '🟢', name: L('Organik', 'Organic'), sub: L('sisa makanan, daun', 'food scraps, leaves') },
  { icon: '🟡', name: L('Anorganik', 'Inorganic'), sub: L('plastik, kaleng', 'plastic, cans') },
  { icon: '🔵', name: L('Kertas', 'Paper'), sub: L('kertas, kardus', 'paper, cardboard') },
];

function sortGame(onDone) {
  let idx = 0, right = 0, busy = false;
  const order = [...TRASH].sort(() => Math.random() - 0.5);
  const render = (fb = '', ok = true) => {
    const it = order[idx];
    ui.innerHTML = `<div class="pk-sort">
      <h3>🗑 ${L('Pilah Sampah', 'Sort the Rubbish')}</h3>
      <p class="pk-sub">${L('Masukkan ke tempat sampah yang benar — tombol 1 / 2 / 3', 'Put each item in the right bin — keys 1 / 2 / 3')} · ${idx + 1}/${order.length}</p>
      <div class="pk-item">${it.icon}</div><div class="pk-name">${it.name}</div>
      <div class="pk-bins">${BINS.map((b, i) => `<button data-bin="${i}" data-gp>${b.icon} ${i + 1}. ${b.name}<small>${b.sub}</small></button>`).join('')}</div>
      <div class="pk-fb ${ok ? 'ok' : 'no'}">${fb}</div></div>`;
  };
  const pick = i => {
    if (busy) return;
    const it = order[idx];
    const ok = it.bin === i;
    if (ok) { right++; sfxChoice(); } else sfxFail();
    busy = true;
    render(ok ? L('✓ Tepat!', '✓ Correct!') : L(`✗ Harusnya ${BINS[it.bin].name}`, `✗ That goes in ${BINS[it.bin].name}`), ok);
    setTimeout(() => {
      busy = false;
      idx++;
      if (idx >= order.length) { finish(); return; }
      render();
    }, 650);
  };
  const finish = () => {
    ui.classList.add('hidden');
    ui.onclick = null;
    session.panel = null;
    onDone(right, order.length);
  };
  ui.onclick = e => { const b = e.target.closest('[data-bin]'); if (b) pick(+b.dataset.bin); };
  session.panel = {
    id: 'piket-sort',
    onKey(e) {
      if (e.repeat) return;
      const m = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
      if (m) { e.preventDefault(); pick(+m[1] - 1); }
    },
  };
  render();
  ui.classList.remove('hidden');
  if (import.meta.env.DEV) window.__piketSort = { pick, get item() { return order[idx] && order[idx].bin; } };
}

/**
 * Jalankan tugas piket.
 * @param {{task:string, chair?:object}} it
 * @param {{spendTime:(min:number)=>void}} opts
 */
export function performPiket(it, opts = {}) {
  const spend = opts.spendTime || (() => {});
  if (it.task === 'papan') {
    work(L('🧽 Menghapus papan tulis...', '🧽 Wiping the whiteboard...'), 2.2, [-0.45, 0.45, 0].map((dx, i) => BOARD_POS.clone().add(new THREE.Vector3(dx, 0.05 - i * 0.18, 0))), () => {
      spend(3);
      award('papan', L('Eh, kamu hapus papannya? Makasih~ hari ini kan jadwal piket kita.', "Oh, you wiped the board? Thanks~ it's our duty day, after all."));
      maybeResumeLock();
    });
  } else if (it.task === 'kursi') {
    const ch = it.chair;
    work(L('🪑 Merapikan kursi...', '🪑 Straightening the chair...'), 0.9, [new THREE.Vector3(ch.obj.position.x, 0.84, ch.obj.position.z)], () => {
      ch.done = true;
      ch.anim = 1;
      spend(1);
      const left = chairs.filter(c => !c.done).length;
      if (left === 0) award('kursi', L('Kursinya rapi semua! Kamu teliti juga, ya.', "All the chairs are neat! You're thorough."));
      else showToast(L(`🪑 Kursi dirapikan — ${left} lagi`, `🪑 Chair straightened — ${left} to go`), 2200);
      maybeResumeLock();
    });
  } else if (it.task === 'sampah') {
    if (isPointerLocked()) controls.unlock();
    sortGame((right, total) => {
      spend(3);
      award('sampah', right === total
        ? L('Semua tepat! Kamu jago pilah sampah.', 'All correct! You\'re great at sorting.')
        : L(`${right} dari ${total} tepat — lumayan! Makasih sudah bantu.`, `${right} of ${total} right — not bad! Thanks for helping.`));
      showToast(L(`🗑 Pilah sampah: ${right}/${total} tepat`, `🗑 Sorting: ${right}/${total} correct`), 3200);
      maybeResumeLock();
    });
  }
}

/** Per frame: kursi yang dirapikan bergeser pelan ke posisi semula. */
export function updatePiket(delta) {
  for (const ch of chairs) {
    if (!ch.anim) continue;
    const k = 1 - Math.exp(-8 * delta);
    ch.obj.position.x += (ch.home.x - ch.obj.position.x) * k;
    ch.obj.position.z += (ch.home.z - ch.obj.position.z) * k;
    ch.obj.rotation.y += (ch.home.ry - ch.obj.rotation.y) * k;
    if (Math.abs(ch.obj.rotation.y - ch.home.ry) < 0.002) { ch.obj.rotation.y = ch.home.ry; ch.anim = 0; }
  }
}

/** Pulihkan dari checkpoint: kursi sudah rapi bila tugasnya selesai. */
export function syncPiket() {
  if (!gameState.piket.includes('kursi')) return;
  for (const ch of chairs) { ch.done = true; ch.anim = 1; }
}

export const _piketDebug = {
  get chairs() { return chairs.map(c => ({ x: +c.obj.position.x.toFixed(2), z: +c.obj.position.z.toFixed(2), done: c.done })); },
};
