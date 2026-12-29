// src/phone.js — HP Cuking: pesan dari teman & tiga titipan kecil (opsional)
// ─────────────────────────────────────────────────────────────────────────────
// Tombol H (atau ketuk ikon 📱 di kiri atas) membuka HP. Pesan masuk sesuai jam
// cerita; tiap pesan membawa satu titipan yang bisa dikerjakan sambil menjelajah:
//   • Kak Nadia (OSIS)  — Babak 2: potret papan pengumuman OSIS di lorong (Mode Foto)
//   • Sinta (XI-A)      — setelah piket: matikan lampu XI-A lewat saklar di samping pintu
//   • Rara (XI-B)       — minta tolong langsung di kantin: selipkan suratnya ke meja Bagas (XI-E)
// Ketiganya selesai → pencapaian "Bisa Diandalkan". Tidak memengaruhi ending.
import * as THREE from 'three';
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { camera } from './scene.js';
import { controls, isPointerLocked, maybeResumeLock, isExplorationState, playerGroup } from './player.js';
import { CORRIDOR, WALL_THICKNESS, classDesk } from './environment.js';
import { setLightsForgotten, roomSwitchWorld, roomLocalToWorld, addToRoom } from './world.js';
import { showToast } from './ui.js';
import { sfxPhone, sfxPaper, sfxSuccess } from './audio.js';
import { unlock } from './achievements.js';
import { TOUCH } from './device.js';
import { L } from './i18n.js';

const RIGHT_FACE = CORRIDOR.centerX + CORRIDOR.halfWidth - WALL_THICKNESS / 2;
/** Papan pengumuman OSIS di dinding kanan lorong (decor.js). */
export const OSIS_BOARD = new THREE.Vector3(RIGHT_FACE - 0.02, 1.6, 17.3);
/** Meja Bagas: XI-E, baris paling belakang, sisi jendela (koordinat lokal kelas). */
const BAGAS_DESK = classDesk(0, 3);
export const BAGAS_DESK_LOCAL = [BAGAS_DESK.x, 0.78, BAGAS_DESK.z];
const NADIA_CLOCK = 838;   // 13.58 — rapat OSIS sedang berjalan
const SINTA_CLOCK = 856;   // 14.16 — piket XI-A baru selesai (855)

export const CONTACTS = {
  nadia: { name: 'Kak Nadia', role: L('Ketua OSIS · XII', 'Council president · Yr XII'), color: '#7aa2d6', initial: 'N' },
  sinta: { name: 'Sinta', role: 'XI-A', color: '#8fc79a', initial: 'S' },
  rara:  { name: 'Rara', role: 'XI-B', color: '#e7a36a', initial: 'R' },
};
export const FAVOR_TEXT = {
  nadia: L('Potret papan pengumuman OSIS di lorong (Mode Foto, tombol P)', 'Photograph the council notice board in the hallway (Photo Mode, P)'),
  sinta: L('Matikan lampu kelas XI-A (saklar di samping pintu, sebelah dalam)', 'Switch off the XI-A lights (switch beside the door, inside)'),
  rara:  L('Selipkan surat Rara ke meja Bagas — XI-E, baris belakang dekat jendela', "Slip Rara's letter onto Bagas's desk — XI-E, back row by the window"),
};

const MSG = {
  nadia: [
    L('Cuking, ini Kak Nadia (OSIS). Boleh minta tolong sebentar? 🙏', "Cuking, it's Nadia from the council. Can I ask a quick favour? 🙏"),
    L('Fotoin papan pengumuman OSIS di lorong, ya — yang di dinding dekat loker. Buat laporan rapat; kamera HP-ku retak 😅',
      "Could you take a photo of the council notice board in the hallway — the one on the wall by the lockers? It's for the meeting report; my phone camera is cracked 😅"),
  ],
  nadiaDone: [L('Fotonya masuk! Makasih banyak, Cuking — namamu kusebut di laporan 😆', "Got the photo! Thanks so much, Cuking — I'll credit you in the report 😆")],
  sinta: [
    L('Cukiiing 😭 aku lupa matiin lampu kelas XI-A habis piket', "Cukiiing 😭 I forgot to switch off the XI-A lights after cleaning duty"),
    L('Udah keburu naik angkot... tolong matiin, ya? Saklarnya di dinding samping pintu, sebelah dalam.', "I'm already on the bus... could you switch them off? The switch is on the wall beside the door, on the inside."),
  ],
  sintaDone: [L('Penyelamat!! Besok kubawain gorengan buat kamu 🙏', "Lifesaver!! I'll bring you fried snacks tomorrow 🙏")],
  raraDone: [
    L('Udah ditaruh? AAA makasih, Cuking!! 🙈', "Did you leave it? AAA thank you, Cuking!! 🙈"),
    L('Kalau dia balas, kamu orang pertama yang kukasih tahu.', "If he writes back, you'll be the first to know."),
  ],
  raraReply: [
    L('CUKING. Bagas balas suratku!!! 😭💖', 'CUKING. Bagas wrote back!!! 😭💖'),
    L('Katanya besok mau ke kantin bareng. Makasih ya, kurir surat terbaik se-SMA!', "He says we'll go to the canteen together tomorrow. Thanks, best letter courier in the whole school!"),
  ],
};

// ═══════════════════════════════════════════════════════════════
// TAMPILAN
// ═══════════════════════════════════════════════════════════════
const css = document.createElement('style');
css.textContent = `
  #phone-btn { position: fixed; top: 64px; left: 20px; z-index: 12; display: none; width: 40px; height: 40px; border-radius: 12px;
    border: 1px solid rgba(255,255,255,.18); background: rgba(20,18,30,.62); color: #ece8f5; font-size: 19px; cursor: pointer;
    align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
  #phone-btn.show { display: flex; }
  html.touch #phone-btn { z-index: 16; } /* di atas lapisan sentuh (touch.js), supaya bisa diketuk */
  #phone-btn .badge { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; border-radius: 9px; padding: 0 4px;
    background: #e0587f; color: #fff; font: 700 11px/18px 'Segoe UI', sans-serif; text-align: center; display: none; }
  #phone-btn.unread .badge { display: block; }
  #phone-btn.unread { animation: phoneBuzz 1.6s ease-in-out infinite; }
  @keyframes phoneBuzz { 0%, 86%, 100% { transform: none; } 89% { transform: rotate(-10deg); } 93% { transform: rotate(10deg); } 96% { transform: rotate(-6deg); } }
  body.dlg-open #phone-btn, body.view-photo #phone-btn { opacity: 0; pointer-events: none; }
  #phone { position: fixed; inset: 0; z-index: 186; display: flex; align-items: center; justify-content: center;
    background: rgba(6,6,14,.55); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
  #phone.hidden { display: none; }
  #phone .ph-body { width: min(360px, calc(100vw - 24px)); height: min(640px, calc(100vh - 28px)); border-radius: 36px; padding: 14px 12px;
    background: #15131c; box-shadow: 0 30px 80px rgba(0,0,0,.6), inset 0 0 0 2px #2c2838; display: flex; flex-direction: column; }
  #phone .ph-top { display: flex; justify-content: space-between; padding: 4px 18px 8px; font: 600 12px 'Segoe UI', sans-serif; color: #b9b3cc; }
  #phone .ph-screen { flex: 1; overflow-y: auto; border-radius: 24px; background: #24212f; padding: 10px 12px 14px; font-family: 'Segoe UI', system-ui, sans-serif; }
  #phone h4 { margin: 4px 4px 10px; font-size: 1.05rem; color: #ece8f5; }
  #phone .th { margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,.07); }
  #phone .th-h { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
  #phone .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font: 700 15px 'Segoe UI', sans-serif; color: #1b1824; flex: none; }
  #phone .nm { color: #ece8f5; font-weight: 700; font-size: .92rem; }
  #phone .rl { color: #8f89a6; font-size: .72rem; }
  #phone .bb { max-width: 84%; margin: 5px 0; padding: 7px 11px; border-radius: 14px 14px 14px 4px; background: #3a3550; color: #ece8f5; font-size: .86rem; line-height: 1.4; }
  #phone .bb.me { margin-left: auto; border-radius: 14px 14px 4px 14px; background: #5b4a7a; }
  #phone .task { margin-top: 7px; font-size: .76rem; color: #c9c2dd; background: rgba(255,255,255,.05); border-radius: 10px; padding: 6px 9px; }
  #phone .task.ok { color: #9fd8ab; }
  #phone .empty { color: #8f89a6; font-size: .85rem; padding: 18px 6px; text-align: center; }
  #phone .ph-foot { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px 2px; font-size: .74rem; color: #8f89a6; font-family: 'Segoe UI', sans-serif; }
  #phone .ph-close { font: 700 .82rem 'Segoe UI', sans-serif; cursor: pointer; padding: 7px 16px; border-radius: 99px; border: 0; background: #5b4a7a; color: #fff; }
  body.txt-besar #phone .bb { font-size: 1rem; } body.txt-sangat #phone .bb { font-size: 1.15rem; }
  body.hi-contrast #phone .ph-screen { background: #000; } body.hi-contrast #phone .bb { background: #222; border: 1px solid #fff; }
`;
document.head.appendChild(css);

const btn = document.createElement('button');
btn.id = 'phone-btn';
btn.type = 'button';
btn.setAttribute('aria-label', L('HP — pesan masuk', 'Phone — messages'));
btn.innerHTML = '📱<span class="badge"></span>';
document.body.appendChild(btn);

const el = document.createElement('div');
el.id = 'phone';
el.className = 'hidden';
el.setAttribute('role', 'dialog');
el.setAttribute('aria-label', L('HP Cuking', "Cuking's phone"));
document.body.appendChild(el);

let _openedAt = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function render() {
  const clock = (document.getElementById('clk-time') || {}).textContent || '';
  const by = {};
  for (const m of gameState.phone) (by[m.from] = by[m.from] || []).push(m);
  const order = Object.keys(CONTACTS).filter(id => by[id]);
  const threads = order.map(id => {
    const c = CONTACTS[id];
    const st = gameState.favors[id];
    const task = st === 'active' || st === 'done'
      ? `<div class="task ${st === 'done' ? 'ok' : ''}">${st === 'done' ? '✓' : '⏳'} ${L('Titipan', 'Favour')}: ${esc(FAVOR_TEXT[id])}</div>` : '';
    return `<div class="th"><div class="th-h"><div class="av" style="background:${c.color}">${c.initial}</div>
      <div><div class="nm">${esc(c.name)}</div><div class="rl">${esc(c.role)}</div></div></div>
      ${by[id].map(m => `<div class="bb ${m.me ? 'me' : ''}">${esc(m.text)}</div>`).join('')}${task}</div>`;
  }).join('');
  el.innerHTML = `<div class="ph-body">
    <div class="ph-top"><span>${esc(clock)}</span><span>📶 🔋</span></div>
    <div class="ph-screen"><h4>💬 ${L('Pesan', 'Messages')}</h4>${threads || `<div class="empty">${L('Belum ada pesan.', 'No messages yet.')}</div>`}</div>
    <div class="ph-foot"><span>${TOUCH ? '' : L('[H] / [Esc] tutup', '[H] / [Esc] close')}</span><button class="ph-close" data-gp>${L('Tutup', 'Close')}</button></div>
  </div>`;
}

function updateBadge() {
  const unread = gameState.phone.filter(m => !m.read && !m.me).length;
  const show = gameState.phone.length > 0 && gameState.current !== GAME_STATES.START && !session.ended;
  btn.classList.toggle('show', show);
  btn.classList.toggle('unread', unread > 0);
  btn.querySelector('.badge').textContent = unread ? String(unread) : '';
}

function onKey(e) {
  if (e.repeat) return;
  if (['KeyH', 'Escape', 'KeyE', 'KeyQ'].includes(e.code)) {
    e.preventDefault();
    if (performance.now() - _openedAt > 200) closePhone();
  }
}
el.addEventListener('click', e => { if (e.target === el || e.target.closest('.ph-close')) closePhone(); });
btn.addEventListener('click', e => { e.stopPropagation(); if (canOpenPhone()) openPhone(); });

export function canOpenPhone() {
  return gameState.phone.length > 0 && gameState.current !== GAME_STATES.START && !session.ended && !session.panel
    && !session.minigameMode && isExplorationState();
}
export function openPhone() {
  if (session.panel || !gameState.phone.length) return false;
  _openedAt = performance.now();
  session.panel = { id: 'phone', onKey };
  if (isPointerLocked()) controls.unlock();
  for (const m of gameState.phone) m.read = true;
  render();
  el.classList.remove('hidden');
  updateBadge();
  return true;
}
export function closePhone() {
  if (el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  session.panel = null;
  maybeResumeLock();
}
export function isPhoneOpen() { return !el.classList.contains('hidden'); }

// ═══════════════════════════════════════════════════════════════
// PESAN & TITIPAN
// ═══════════════════════════════════════════════════════════════
/** Kirim pesan dari seorang teman (+ getar & notifikasi). */
export function receive(from, lines, { quiet = false } = {}) {
  for (const text of lines) gameState.phone.push({ from, text, read: false });
  updateBadge();
  if (quiet) return;
  sfxPhone();
  showToast(TOUCH
    ? L(`📱 Pesan dari ${CONTACTS[from].name} — ketuk ikon HP`, `📱 Message from ${CONTACTS[from].name} — tap the phone icon`)
    : L(`📱 Pesan dari ${CONTACTS[from].name} — tekan H untuk membaca`, `📱 Message from ${CONTACTS[from].name} — press H to read`), 4200);
}
function reply(from, text) { gameState.phone.push({ from, text, me: true, read: true }); }

/** Mulai titipan (Rara: dari dialog di kantin). */
export function startFavor(id) {
  if (gameState.favors[id] === 'done') return;
  gameState.favors[id] = 'active';
  if (id === 'rara') {
    reply('rara', L('(Surat Rara untuk Bagas kusimpan di saku.)', "(Rara's letter for Bagas is in my pocket.)"));
    updateBadge();
  }
}
export function declineFavor(id) { if (!gameState.favors[id]) gameState.favors[id] = 'declined'; }

function completeFavor(id) {
  if (gameState.favors[id] !== 'active') return;
  gameState.favors[id] = 'done';
  sfxSuccess();
  if (id === 'nadia') { reply('nadia', L('[foto papan OSIS]', '[photo of the council board]')); receive('nadia', MSG.nadiaDone); }
  if (id === 'sinta') { reply('sinta', L('Udah kumatikan 👍', 'Switched off 👍')); receive('sinta', MSG.sintaDone); }
  if (id === 'rara') receive('rara', MSG.raraDone);
  if (['nadia', 'sinta', 'rara'].every(k => gameState.favors[k] === 'done')) unlock('diandalkan');
}

/** Mode Foto memanggil ini setiap kali memotret (posisi & arah kamera). */
export function notePhoto() {
  if (gameState.favors.nadia !== 'active') return false;
  const to = OSIS_BOARD.clone().sub(camera.position);
  const d = to.length();
  const dir = camera.getWorldDirection(new THREE.Vector3());
  if (d > 6 || to.normalize().dot(dir) < 0.88) return false;
  gameState.favors.nadia = 'sent';               // terkirim; balasan datang setelah notifikasi foto
  setTimeout(() => { gameState.favors.nadia = 'active'; completeFavor('nadia'); }, 1600);
  return true;
}

// ── Interaksi di dunia (dicek flow.evaluateInteraction) ─────────
let _envelope = null;
function bagasDesk() { return roomLocalToWorld('XI-E', ...BAGAS_DESK_LOCAL); }
/** {id:'favor', favor, label} atau null. */
export function findFavorInteraction() {
  const p = playerGroup.position;
  if (gameState.favors.sinta === 'active') {
    const sw = roomSwitchWorld('XI-A');
    if (sw && Math.hypot(sw.x - p.x, sw.z - p.z) < 1.35) return { id: 'favor', favor: 'sinta', label: L('Matikan lampu XI-A', 'Switch off the XI-A lights') };
  }
  if (gameState.favors.rara === 'active') {
    const dk = bagasDesk();
    if (dk && Math.hypot(dk.x - p.x, dk.z - p.z) < 1.25) return { id: 'favor', favor: 'rara', label: L('Selipkan surat Rara', "Slip in Rara's letter") };
  }
  return null;
}
export function performFavor(id) {
  if (id === 'sinta') {
    setLightsForgotten('XI-A', false);
    completeFavor('sinta');
    showToast(L('💡 Klik. Lampu XI-A padam.', '💡 Click. The XI-A lights go out.'), 2600);
  } else if (id === 'rara') {
    sfxPaper();
    placeEnvelope();
    completeFavor('rara');
    showToast(L('✉ Surat Rara terselip rapi di meja Bagas.', "✉ Rara's letter is tucked neatly on Bagas's desk."), 2800);
  }
}
function placeEnvelope() {
  if (_envelope) return;
  const c = document.createElement('canvas'); c.width = 64; c.height = 44;
  const g = c.getContext('2d');
  g.fillStyle = '#e8c9cf'; g.fillRect(0, 0, 64, 44);
  g.strokeStyle = '#b88b95'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 2); g.lineTo(32, 26); g.lineTo(62, 2); g.stroke();
  g.fillStyle = '#c94f6d'; g.font = '16px sans-serif'; g.fillText('♥', 26, 38);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  _envelope = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.135), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  _envelope.rotation.x = -Math.PI / 2;
  _envelope.rotation.z = 0.3;
  _envelope.position.set(BAGAS_DESK_LOCAL[0] + 0.25, BAGAS_DESK_LOCAL[1] + 0.003, BAGAS_DESK_LOCAL[2] + 0.05);
  addToRoom('XI-E', _envelope);
}

// ── Pemicu per frame (dipanggil flow.updateFlow) ─────────────────
let _raraReplyAt = 0;
export function updatePhone(delta, { acting, clock }) {
  const s = gameState.current;
  if (acting) {
    if (gameState.favors.nadia === null && s === GAME_STATES.EKSPLORASI_2 && clock >= NADIA_CLOCK) {
      gameState.favors.nadia = 'active';
      receive('nadia', MSG.nadia);
    }
    if (gameState.favors.sinta === null && (s === GAME_STATES.EKSPLORASI_2 || s === GAME_STATES.EKSPLORASI_3) && clock >= SINTA_CLOCK) {
      gameState.favors.sinta = 'active';
      setLightsForgotten('XI-A', true);
      receive('sinta', MSG.sinta);
    }
    // Balasan Bagas — tiba beberapa detik setelah pemain sampai di taman
    if (s === GAME_STATES.EPILOG_TAMAN && gameState.favors.rara === 'done' && !gameState.phone.some(m => m.from === 'rara' && m.text === MSG.raraReply[0])) {
      _raraReplyAt += delta;
      if (_raraReplyAt > 6) receive('rara', MSG.raraReply);
    }
  }
  // Lampu yang "terlupa" mengikuti status titipan (mis. setelah memuat checkpoint)
  if (gameState.favors.sinta === 'active') setLightsForgotten('XI-A', true);
  if (_btnTick++ % 20 === 0) updateBadge();
}
let _btnTick = 0;

/** Setelah memuat checkpoint / ganti sesi. */
export function syncPhone() {
  _raraReplyAt = 0;
  if (gameState.favors.nadia === 'sent') gameState.favors.nadia = 'active';
  setLightsForgotten('XI-A', gameState.favors.sinta === 'active');
  if (gameState.favors.rara === 'done') placeEnvelope();
  else if (_envelope) { _envelope.removeFromParent(); _envelope = null; }
  updateBadge();
  if (isPhoneOpen()) closePhone();
}

export function phoneDebug() {
  return {
    msgs: gameState.phone.length, unread: gameState.phone.filter(m => !m.read && !m.me).length,
    favors: { ...gameState.favors }, open: isPhoneOpen(), button: btn.classList.contains('show'), envelope: !!_envelope,
  };
}

// ── Naskah Rara (dipanggil rara.js) ─────────────────────────────
const R = text => ({ who: 'rara', text });
export function raraFavorScript(again = false) {
  const yes = L('Oke, sini suratnya.', "Okay, hand me the letter.");
  const no = again ? L('Belum bisa sekarang.', "Can't right now.") : L('Maaf, aku lagi dicari Mika.', "Sorry, Mika's waiting for me.");
  return [
    ...(again ? [R(L('Soal surat buat Bagas... kamu berubah pikiran?', 'About the letter for Bagas... changed your mind?'))] : [
      R(L('Eh, Cuking... boleh minta tolong satu hal? Tapi jangan ketawa, ya.', "Hey, Cuking... can I ask you a favour? Just don't laugh.")),
      R(L('Aku nulis surat buat Bagas, anak XI-E yang suka main gitar. Aku nggak berani ngasih langsung...', "I wrote a letter for Bagas, the XI-E guy who plays guitar. I'm too scared to give it to him myself...")),
      R(L('Tolong selipkan di mejanya, ya — baris paling belakang, dekat jendela.', 'Could you slip it onto his desk — the very back row, by the window.')),
    ]),
    { choice: [
      { text: yes, reply: [
        R(L('Makasih!! Jangan sampai ketahuan, ya. Hihi.', "Thank you!! Don't get caught, okay? Hehe.")),
        () => { startFavor('rara'); return []; },
      ] },
      { text: no, reply: [
        R(L('Iya, iya — Mika lebih penting. Hihi, nggak apa-apa.', "Sure, sure — Mika comes first. Hehe, it's fine.")),
        () => { declineFavor('rara'); return []; },
      ] },
    ] },
  ];
}
