// src/diary.js — Buku Harian Cuking (tombol J / menu jeda)
// ─────────────────────────────────────────────────────────────────────────────
// Ringkasan semua yang sudah diketahui pemain: petunjuk gembok (dari dunia &
// dari obrolan), kenangan, tugas piket, dan catatan kecil hari ini.
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { CLUE_TEXT, CLUE_ORDER } from './minigame-gembok.js';
import { MEMORIES, MEMORY_IDS } from './story.js';
import { controls, isPointerLocked, maybeResumeLock, isExplorationState } from './player.js';
import { sfxPaper, sfxChoice } from './audio.js';
import { FAVOR_TEXT, CONTACTS } from './phone.js';
import { L } from './i18n.js';
import { TOUCH } from './device.js';

// Urutan state cerita → "sudah sampai mana"
const ORDER = [
  GAME_STATES.START, GAME_STATES.EKSPLORASI_1, GAME_STATES.MINIGAME_2_ENGKLEK, GAME_STATES.EKSPLORASI_2,
  GAME_STATES.MINIGAME_3_SOS, GAME_STATES.EKSPLORASI_3, GAME_STATES.MINIGAME_4_GEMBOK,
  GAME_STATES.MINIGAME_5_LABIRIN, GAME_STATES.LABIRIN_3D, GAME_STATES.EPILOG_TAMAN,
];
const reached = s => ORDER.indexOf(gameState.current) >= ORDER.indexOf(s);

// Petunjuk yang sudah diucapkan Mika (selalu bisa dibaca ulang di Riwayat Dialog)
const SAID = {
  bulan:  { when: GAME_STATES.MINIGAME_2_ENGKLEK, text: L('💬 Mika: "Kita pertama kenal bulan April — bulan ke-4."', '💬 Mika: "We first met in April — the 4th month."') },
  minggu: { when: GAME_STATES.EKSPLORASI_2, text: L('💬 Mika: "Minggu ke-1 kita kenal, kita main engklek."', '💬 Mika: "In week 1 after we met, we played hopscotch."') },
  hari:   { when: GAME_STATES.EKSPLORASI_3, text: L('💬 Mika: "Hari ke-8, kita main SOS sampai sore."', '💬 Mika: "On day 8, we played SOS until evening."') },
  jam:    { when: GAME_STATES.EKSPLORASI_3, text: L('💬 Mika: "Jam 2 siang kamu pertama menemuiku."', '💬 Mika: "You first came to see me at 2 in the afternoon."') },
};
const WHERE = {
  bulan:  L('mungkin ada foto lama di mading lorong... atau intip rapat OSIS di XI-C?', 'maybe an old photo on the hallway board... or peek at the council meeting in XI-C?'),
  minggu: L('kalender kelas XI-B kelihatan aneh...', 'the XI-B class calendar looks odd...'),
  hari:   L('kalender kelas XI-B kelihatan aneh...', 'the XI-B class calendar looks odd...'),
  jam:    L('ada kertas kuning di dekat jam dinding lorong?', 'a yellow note near the hallway clock?'),
};

// ── Papan "Siapa M?" — bukti yang sudah dilihat pemain ──
export const M_EVIDENCE = [
  { id: 'catatan', when: () => gameState.noteRead,
    text: () => L('Catatan di mejaku: "Aku duduk dua baris di depanmu. — M"', 'The note on my desk: "I sit two rows in front of you. — M"') },
  { id: 'rara', when: () => gameState.raraTalks > 0,
    text: () => gameState.suspectRara
      ? L('Rara: "Aku tahu siapa yang suka tanda tangan pakai huruf M dan hati kecil."', 'Rara: "I know who likes to sign with an M and a tiny heart."')
      : L('Rara: Mika meminjam spidol pink-nya untuk "misi rahasia".', 'Rara: Mika borrowed her pink marker for a "secret mission".') },
  { id: 'jam', when: () => gameState.clues.includes('jam'),
    text: () => L('Kertas kuning di jam lorong: "jam 2 ♡" — hati kecil yang sama.', 'Yellow note on the hallway clock: "2 o\'clock ♡" — the same tiny heart.') },
  { id: 'kalender', when: () => gameState.clues.includes('minggu') || gameState.clues.includes('hari'),
    text: () => L('Kalender XI-B dilingkari spidol pink.', 'The XI-B calendar is circled in pink marker.') },
  { id: 'mading', when: () => gameState.clues.includes('bulan'),
    text: () => L('Foto kemah di mading: "Kemah XI · April".', 'Camp photo on the notice board: "Year XI Camp · April".') },
  { id: 'surat', when: () => gameState.secretItemFound,
    text: () => L('Surat bersegel: "kita pernah bertemu sebelumnya..." — ditandatangani M.', 'Sealed letter: "we\'ve met before..." — signed M.') },
];
export const M_GUESS_MIN = 3;
const GUESS_LABEL = { mika: 'Mika', rara: 'Rara', ragu: L('Belum yakin', 'Not sure yet') };
function guessOpen() { return reached(GAME_STATES.EKSPLORASI_1) && !reached(GAME_STATES.EPILOG_TAMAN); }

export const PIKET_TASKS = {
  papan:  L('Menghapus papan tulis', 'Wipe the whiteboard'),
  kursi:  L('Merapikan kursi kelas', 'Straighten the chairs'),
  sampah: L('Memilah sampah di lorong', 'Sort the hallway rubbish'),
};

const css = document.createElement('style');
css.textContent = `
  #diary { position: fixed; inset: 0; z-index: 185; display: flex; align-items: center; justify-content: center;
    background: rgba(6,6,14,.6); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); }
  #diary.hidden { display: none; }
  #diary .dy-book { width: min(760px, calc(100vw - 24px)); max-height: calc(100vh - 32px); overflow-y: auto; border-radius: 14px;
    background: #e6dcc6; color: #2b2438; box-shadow: 0 30px 80px rgba(0,0,0,.6), inset 0 0 60px rgba(120,90,50,.25);
    font-family: 'Segoe UI', system-ui, sans-serif; padding: 22px 26px 18px; position: relative; }
  #diary .dy-book::before { content: ''; position: absolute; left: 18px; top: 0; bottom: 0; width: 2px; background: rgba(200,60,90,.35); }
  #diary h3 { margin: 0 0 2px 14px; font: 700 1.35rem 'Segoe Print', 'Comic Sans MS', cursive; color: #7a2b52; }
  #diary .dy-meta { margin: 0 0 12px 14px; font-size: .8rem; color: #6b5f74; }
  #diary .dy-sec { margin: 12px 0 4px 14px; font-weight: 800; font-size: .78rem; letter-spacing: 1.4px; text-transform: uppercase; color: #3d4f78; }
  #diary .dy-row { margin-left: 14px; padding: 5px 0; border-bottom: 1px dashed rgba(60,50,80,.18); font-size: .9rem; line-height: 1.45; display: flex; gap: 8px; }
  #diary .dy-row .k { flex: none; width: 92px; font-weight: 700; color: #4b3d5e; }
  #diary .dy-row .v { flex: 1; }
  #diary .dy-row .v div + div { margin-top: 2px; }
  #diary .dy-row .q { color: #8a7f93; font-style: italic; }
  #diary .dy-row.ok .k::before { content: '✓ '; color: #2f8f4e; }
  #diary .dy-foot { display: flex; justify-content: space-between; align-items: center; margin: 14px 0 0 14px; font-size: .75rem; color: #7b708a; }
  #diary .dy-guess { margin: 8px 0 2px 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: .85rem; font-weight: 700; color: #4b3d5e; }
  #diary .dy-guess button { font: inherit; font-weight: 700; font-size: .82rem; cursor: pointer; padding: 6px 14px; border-radius: 99px;
    border: 1.5px solid #7a2b52; background: transparent; color: #7a2b52; }
  #diary .dy-guess button.on { background: #7a2b52; color: #fff; }
  #diary .dy-close { font: inherit; font-weight: 700; font-size: .85rem; cursor: pointer; padding: 8px 18px; border-radius: 99px; border: 0;
    background: #7a2b52; color: #fff; }
  body.txt-besar #diary .dy-row { font-size: 1.05rem; } body.txt-sangat #diary .dy-row { font-size: 1.2rem; }
  body.hi-contrast #diary .dy-book { background: #fff; color: #000; }
`;
document.head.appendChild(css);

const el = document.createElement('div');
el.id = 'diary';
el.className = 'hidden';
el.setAttribute('role', 'dialog');
el.setAttribute('aria-label', L('Buku Harian', 'Diary'));
document.body.appendChild(el);

let _fromPause = false;
let _openedAt = 0;

function row(k, v, ok = false) {
  return `<div class="dy-row ${ok ? 'ok' : ''}"><div class="k">${k}</div><div class="v">${v}</div></div>`;
}

function render() {
  const clockEl = document.getElementById('clk-time');
  const clues = CLUE_ORDER.map(id => {
    const world = gameState.clues.includes(id);
    const said = reached(SAID[id].when);
    const lines = [];
    if (world) lines.push(`<div>${CLUE_TEXT[id]}</div>`);
    if (said) lines.push(`<div>${SAID[id].text}</div>`);
    if (!lines.length) lines.push(`<div class="q">??? — ${WHERE[id]}</div>`);
    const name = { bulan: L('Bulan', 'Month'), minggu: L('Minggu', 'Week'), hari: L('Hari', 'Day'), jam: L('Jam', 'Hour') }[id];
    return row(name, lines.join(''), world || said);
  }).join('');
  const mem = MEMORY_IDS.map(id => row(gameState.memories.includes(id) ? MEMORIES[id].name : '???',
    gameState.memories.includes(id) ? L('Disimpan untuk dikembalikan ke Mika.', 'Kept to give back to Mika.') : `<span class="q">${L('belum ditemukan — coba buka pintu-pintu lorong', 'not found yet — try the hallway doors')}</span>`,
    gameState.memories.includes(id))).join('');
  const piket = Object.keys(PIKET_TASKS).map(id => row('🧹', `${PIKET_TASKS[id]}${gameState.piket.includes(id) ? '' : ` <span class="q">(${L('belum', 'not yet')})</span>`}`, gameState.piket.includes(id))).join('');

  const notes = [];
  if (gameState.esTehBet) notes.push(row('🧋', {
    mika: L('Mika kalah taruhan SOS — dia yang traktir es teh.', 'Mika lost the SOS bet — the iced tea is on her.'),
    cuking: L('Aku kalah taruhan SOS — aku yang traktir es teh.', 'I lost the SOS bet — the iced tea is on me.'),
    seri: L('SOS seri — es tehnya patungan.', 'SOS was a tie — we split the iced tea.'),
  }[gameState.esTehBet], true));
  if (gameState.raraTalks) notes.push(row('👧', gameState.suspectRara
    ? L('Sempat curiga Rara yang menulis surat itu... katanya bukan dia.', 'I suspected Rara wrote the letter... she says it wasn\'t her.')
    : L('Rara (XI-B) bilang Mika sedang menjalankan "misi rahasia".', 'Rara (XI-B) says Mika is on a "secret mission".'), true));
  if (gameState.congklak) notes.push(row('🌰', gameState.congklak === 'menang'
    ? L('Menang congklak lawan Rara — dapat bocoran soal Mika.', 'Beat Rara at congklak — got a tip about Mika.')
    : L('Kalah congklak lawan Rara. Hutang gorengan satu.', 'Lost to Rara at congklak. I owe her fried snacks.'), true));
  if (gameState.hideSeekFound !== null) notes.push(row('🙈', gameState.hideSeekFound
    ? L('Petak umpet: Mika ketemu!', 'Hide-and-seek: found Mika!') : L('Petak umpet: Mika menang, hehe.', 'Hide-and-seek: Mika won, hehe.'), true));
  if (gameState.mazeBonus) notes.push(row('🌸', L('Bunga dari jalan buntu labirin — untuk Mika.', 'A flower from a dead end in the maze — for Mika.'), true));
  if (gameState.secretItemFound) notes.push(row('✉', L('Surat bersegel: "kita pernah bertemu sebelumnya..."', 'Sealed letter: "we\'ve met before..."'), true));
  if (gameState.oyenFish && !gameState.oyenFed) notes.push(row('🐟', L('Ikan pindang dari Bu Sri — untuk Oyen yang tidur di lorong.', 'Braised fish from Mrs. Sri — for Oyen, asleep in the hallway.')));
  if (gameState.oyenFed) notes.push(row('🐈', L('Oyen makan ikannya, lalu mengikutiku ke mana-mana.', 'Oyen ate the fish, then followed me everywhere.'), true));
  if (!notes.length) notes.push(row('…', `<span class="q">${L('Belum ada catatan lain hari ini.', 'Nothing else noted today.')}</span>`));

  // Titipan teman lewat HP
  const favIds = Object.keys(FAVOR_TEXT).filter(id => gameState.favors[id] === 'active' || gameState.favors[id] === 'done' || gameState.favors[id] === 'sent');
  const favors = favIds.map(id => row(CONTACTS[id].name, `${FAVOR_TEXT[id]}${gameState.favors[id] === 'done' ? '' : ` <span class="q">(${L('belum', 'not yet')})</span>`}`, gameState.favors[id] === 'done')).join('');

  // Siapa M?
  const ev = M_EVIDENCE.filter(e => e.when());
  const evRows = ev.length ? ev.map(e => row('•', e.text(), true)).join('') : row('…', `<span class="q">${L('Belum ada bukti. Perhatikan tanda "M" di sekitar sekolah.', 'No evidence yet. Look for "M" signs around the school.')}</span>`);
  let guess = '';
  if (gameState.mGuess) guess = row(L('Tebakanku', 'My guess'), `<b>${GUESS_LABEL[gameState.mGuess]}</b>${guessOpen() ? ` <span class="q">— ${L('masih bisa diubah sampai taman', 'can change until the garden')}</span>` : ''}`, true);
  if (guessOpen() && ev.length >= M_GUESS_MIN) {
    guess += `<div class="dy-guess"><span>${L('Siapa M?', 'Who is M?')}</span>${Object.keys(GUESS_LABEL).map(k =>
      `<button data-guess="${k}" data-gp class="${gameState.mGuess === k ? 'on' : ''}">${GUESS_LABEL[k]}</button>`).join('')}</div>`;
  } else if (guessOpen()) {
    guess += row('?', `<span class="q">${L(`Kumpulkan ${M_GUESS_MIN} bukti untuk menebak (${ev.length}/${M_GUESS_MIN}).`, `Collect ${M_GUESS_MIN} pieces of evidence to guess (${ev.length}/${M_GUESS_MIN}).`)}</span>`);
  }

  el.innerHTML = `<div class="dy-book">
    <h3>📔 ${L('Buku Harian Cuking', "Cuking's Diary")}</h3>
    <p class="dy-meta">${[session.chapterLabel, clockEl && clockEl.textContent ? `🕒 ${clockEl.textContent}` : '', `❤ ${gameState.affectionPoints}`].filter(Boolean).join('  ·  ')}</p>
    <div class="dy-sec">🔒 ${L('Kode gembok — "bulan, minggu, hari, jam"', 'Padlock code — "month, week, day, hour"')}</div>${clues}
    <div class="dy-sec">✦ ${L('Kenangan', 'Memories')} (${gameState.memories.length}/${MEMORY_IDS.length})</div>${mem}
    <div class="dy-sec">🧹 ${L('Piket Kamis — Cuking & Mika', 'Thursday duty — Cuking & Mika')}</div>${piket}
    ${favors ? `<div class="dy-sec">📱 ${L('Titipan teman', 'Favours for friends')}</div>${favors}` : ''}
    <div class="dy-sec">🔎 ${L('Siapa M?', 'Who is M?')}</div>${evRows}${guess}
    <div class="dy-sec">📝 ${L('Catatan hari ini', "Today's notes")}</div>${notes.join('')}
    <div class="dy-foot"><span>${TOUCH ? '' : L('[J] / [Esc] tutup', '[J] / [Esc] close')}</span><button class="dy-close" data-gp>${L('Tutup', 'Close')}</button></div>
  </div>`;
}

function onKey(e) {
  if (e.repeat) return;
  if (['KeyJ', 'Escape', 'KeyE', 'KeyQ'].includes(e.code)) {
    e.preventDefault();
    if (performance.now() - _openedAt > 200) closeDiary();
  }
}
el.addEventListener('click', e => {
  const g = e.target.closest('[data-guess]');
  if (g) { setMGuess(g.dataset.guess); return; }
  if (e.target === el || e.target.closest('.dy-close')) closeDiary();
});
/** Tebakan "Siapa M?" (berlaku sampai taman; memengaruhi satu baris di epilog). */
export function setMGuess(k) {
  if (!GUESS_LABEL[k] || !guessOpen() || M_EVIDENCE.filter(e => e.when()).length < M_GUESS_MIN) return false;
  gameState.mGuess = k;
  sfxChoice();
  if (!el.classList.contains('hidden')) { const sc = el.querySelector('.dy-book').scrollTop; render(); el.querySelector('.dy-book').scrollTop = sc; }
  return true;
}

/** Diary boleh dibuka saat menjelajah (atau dari menu jeda). */
export function canOpenDiary() {
  return gameState.current !== GAME_STATES.START && !session.ended && !session.panel && !session.minigameMode
    && isExplorationState();
}

export function openDiary({ fromPause = false } = {}) {
  if (session.panel || gameState.current === GAME_STATES.START) return false;
  _fromPause = fromPause;
  _openedAt = performance.now();
  session.panel = { id: 'diary', onKey };
  if (isPointerLocked()) controls.unlock();
  render();
  el.classList.remove('hidden');
  sfxPaper();
  return true;
}

export function closeDiary() {
  if (el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  session.panel = null;
  if (!_fromPause) maybeResumeLock();
}

export function isDiaryOpen() { return !el.classList.contains('hidden'); }
