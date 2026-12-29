// src/minigame-gembok.js — Minigame Babak 4: Gembok angka 4 digit
// ─────────────────────────────────────────────────────────────────────────────
// Tebak kode (gaya Mastermind): 🟢 angka & posisi benar, 🟡 angka benar posisi salah.
// Jawaban cerita 4-1-8-2. Petunjuknya tersebar di dialog DAN di dunia:
//   bulan  → foto kemah di mading lorong ("April")
//   minggu → kalender kelas XI-B (minggu ke-1 dilingkari "engklek!")
//   hari   → kalender kelas XI-B (tanggal 8 dilingkari "SOS sampai sore")
//   jam    → catatan tempel di jam dinding lorong ("jam 2 ♡")
// Petunjuk yang sudah diperiksa pemain (tombol E) tampil di layar gembok.
// Jumlah percobaan mengikuti tingkat kesulitan; "Minta bantuan Mika" membuka
// digit pertama. Mode Minigame: kode acak.
import { sfxSuccess, sfxFail, sfxDialTick } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { openBacklog } from './dialog.js';
import { L } from './i18n.js';
import {
  awardMinigame, byDifficulty, diffBadge, mikaBox, showOutcome, setMgHook, clearMgHook,
  addQuitButton,
} from './minigame-kit.js';
import { setMikaExpression } from './npc.js';

const STORY_CODE = [4, 1, 8, 2];
const ATTEMPTS = {
  story:    { cerita: 10, normal: 6, tantangan: 4 },
  practice: { cerita: 10, normal: 8, tantangan: 6 },
};
/** Petunjuk dunia (id → teks). Dipakai juga oleh jurnal (diary.js). */
export const CLUE_TEXT = {
  bulan:  L('📷 Foto kemah di mading lorong (juga flipchart rapat OSIS di XI-C): "Kemah XI · April" — bulan ke-4.', '📷 Camp photo on the hallway board (also the council flip chart in XI-C): "Year XI Camp · April" — month 4.'),
  minggu: L('📅 Kalender kelas: minggu ke-1 April dilingkari — "engklek!"', '📅 Class calendar: week 1 of April circled — "hopscotch!"'),
  hari:   L('📅 Kalender kelas: tanggal 8 dilingkari — "SOS sampai sore".', '📅 Class calendar: the 8th circled — "SOS till evening".'),
  jam:    L('🕑 Catatan tempel di jam dinding lorong: "jam 2 ♡".', '🕑 Sticky note on the hallway clock: "2 o\'clock ♡".'),
};
export const CLUE_ORDER = ['bulan', 'minggu', 'hari', 'jam'];

/**
 * @param {object} opts  practice: Mode Minigame (kode acak, tanpa poin afeksi);
 *                       onResult({won, score}) — score = jumlah percobaan (makin kecil makin baik)
 */
export function startGembokMinigame(controls, switchState, opts = {}) {
  controls.unlock();
  const practice = !!opts.practice;
  let helped = !!opts.helped;
  const SECRET = practice ? Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)) : STORY_CODE;
  const maxAttempts = () => byDifficulty(practice ? ATTEMPTS.practice : ATTEMPTS.story, { helped });
  let dials = [0, 0, 0, 0];
  let attempts = maxAttempts();
  let locked = [false, false, false, false];
  let busy = false;

  const found = (gameState.clues || []).filter(id => CLUE_TEXT[id]);
  const clueHTML = practice
    ? `<p class="mg-sub">${L('Tebak kode 4 digit acak. 🟢 = angka & posisi benar · 🟡 = angka benar, posisi salah',
      'Guess the random 4-digit code. 🟢 = right digit, right place · 🟡 = right digit, wrong place')}</p>`
    : `<p class="mg-sub">${L('Petunjuk Mika', "Mika's clue")}: <i style="color:#ffb86c">"${L(
      'Bulan kita kenal, minggu kita main, hari kita ngobrol, jam kamu menemuiku',
      'The month we met, the week we played, the day we talked, the hour you came to see me')}"</i></p>
      <div class="gm-clues">${found.length
        ? `<b>${L('Petunjuk yang kamu temukan', 'Clues you found')}:</b>${CLUE_ORDER.filter(id => found.includes(id)).map(id => `<div>${CLUE_TEXT[id]}</div>`).join('')}`
        : `<span>${L('Belum ada petunjuk dari sekitar sekolah — tapi Riwayat Dialog menyimpan semua ucapan Mika.', 'No clues from around the school yet — but the Dialogue Log keeps everything Mika said.')}</span>`}</div>`;

  const ui = document.createElement('div');
  ui.className = 'mg-ov';
  ui.id = 'gembok-ui';
  ui.innerHTML = `
    <style>
      #gembok-ui .gm-dials { display: flex; gap: 16px; }
      #gembok-ui .gm-dial { display: flex; flex-direction: column; align-items: center; gap: 8px; }
      #gembok-ui .gm-dial .mg-btn { padding: 9px 20px; }
      #gembok-ui .gm-num { width: 64px; height: 64px; background: #0c0c16; border: 3px solid #ff79c6; border-radius: 12px; display: grid; place-items: center;
        font: 800 2.2rem ui-monospace, Consolas, monospace; color: #ff79c6; box-shadow: 0 0 15px rgba(255,121,198,.2); }
      #gembok-ui .gm-num.lock { border-color: #50fa7b; color: #50fa7b; box-shadow: 0 0 15px rgba(80,250,123,.3); }
      #gembok-ui .gm-clues { max-width: 520px; font-size: .82rem; color: #cfcbe6; line-height: 1.6; background: rgba(255,255,255,.04);
        border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 8px 14px; }
      #gembok-ui .gm-clues b { color: #ffd76a; font-size: .78rem; letter-spacing: .5px; }
      #gembok-ui .gm-clues span { color: #8f8ca8; font-style: italic; }
      #gem-hist { display: flex; flex-wrap: wrap; gap: 6px 14px; justify-content: center; max-width: 460px; font: 600 .85rem ui-monospace, Consolas, monospace; color: #a4a4c1; }
      #gem-msg { min-height: 1.3em; font-weight: 700; text-align: center; }
    </style>
    <h2>🔒 ${practice ? L('Latihan Gembok', 'Padlock Practice') : L('Gembok Pintu Taman', 'The Garden Door Padlock')} ${diffBadge({ helped })}</h2>
    ${clueHTML}
    <div class="gm-dials">${[0, 1, 2, 3].map(i => `
      <div class="gm-dial">
        <button class="mg-btn" data-i="${i}" data-d="up" data-gp aria-label="${L('naik', 'up')}">▲</button>
        <div class="gm-num" id="d${i}">0</div>
        <button class="mg-btn" data-i="${i}" data-d="down" data-gp aria-label="${L('turun', 'down')}">▼</button>
      </div>`).join('')}</div>
    <button id="gem-check" class="mg-btn primary" data-gp>${L('Coba Buka', 'Try to Open')}</button>
    <div id="gem-msg"></div>
    <div style="font-size:.9rem;color:#a9a6c4;font-weight:600">${L('Sisa percobaan', 'Attempts left')}: <span id="gem-att" style="color:#ffb86c;font-family:monospace;font-size:1.1rem">${attempts}</span></div>
    <div id="gem-hist"></div>
    ${practice ? '' : `<button id="gem-log" class="mg-btn" data-gp title="${L('Baca ulang semua dialog (L)', 'Re-read every conversation (L)')}">☰ ${L('Lupa petunjuknya? Buka Riwayat Dialog', 'Forgot the clue? Open the Dialogue Log')} <kbd class="only-mouse" style="font-family:monospace;font-size:.75rem;padding:1px 6px;border-radius:4px;background:#22223b;border:1px solid #44475a;color:#ff79c6">L</kbd></button>`}`;
  const mika = mikaBox();
  if (!practice) ui.appendChild(mika.el);
  document.body.appendChild(ui);
  const offQuit = practice ? addQuitButton(ui, () => { close(); if (opts.onQuit) opts.onQuit(); }) : null;
  function close() {
    if (offQuit) offQuit();
    if (ui.parentNode) ui.parentNode.removeChild(ui);
    clearMgHook();
  }
  const say = (t, e) => { mika.say(t, e); if (!practice) setMikaExpression(e === 'mikir' ? 'netral' : e); };

  const histEl = ui.querySelector('#gem-hist'), msgEl = ui.querySelector('#gem-msg'), attEl = ui.querySelector('#gem-att');
  function renderDials() {
    for (let i = 0; i < 4; i++) {
      const d = ui.querySelector(`#d${i}`);
      d.textContent = dials[i];
      d.classList.toggle('lock', locked[i]);
    }
  }
  ui.querySelectorAll('button[data-i]').forEach(btn => btn.addEventListener('click', () => {
    const i = +btn.dataset.i;
    if (busy || locked[i]) return;
    dials[i] = btn.dataset.d === 'up' ? (dials[i] + 1) % 10 : (dials[i] + 9) % 10;
    sfxDialTick();
    renderDials();
  }));
  const logBtn = ui.querySelector('#gem-log');
  if (logBtn) logBtn.addEventListener('click', () => openBacklog());

  function check() {
    if (busy) return;
    let posOk = 0, numOk = 0;
    const sUsed = [false, false, false, false], dUsed = [false, false, false, false];
    for (let i = 0; i < 4; i++) if (dials[i] === SECRET[i]) { posOk++; sUsed[i] = dUsed[i] = true; }
    for (let i = 0; i < 4; i++) {
      if (dUsed[i]) continue;
      for (let j = 0; j < 4; j++) if (!sUsed[j] && dials[i] === SECRET[j]) { numOk++; sUsed[j] = true; break; }
    }
    const h = document.createElement('span');
    h.textContent = `${dials.join('')} ${'🟢'.repeat(posOk)}${'🟡'.repeat(numOk)}${posOk + numOk === 0 ? '✕' : ''}`;
    histEl.appendChild(h);
    const used = maxAttempts() - attempts + 1;
    if (posOk === 4) {
      busy = true;
      sfxSuccess();
      msgEl.innerHTML = `<span style="color:#50fa7b">🔓 ${L(`Terbuka dalam ${used} percobaan!`, `Opened in ${used} attempts!`)}</span>`;
      if (!practice) say(L('Klik! Kamu benar-benar ingat semuanya…', 'Click! You really remembered everything…'), 'senang');
      setTimeout(() => finish(true, used), 900);
      return;
    }
    attempts--;
    attEl.textContent = attempts;
    sfxFail();
    if (attempts <= 0) {
      busy = true;
      msgEl.innerHTML = `<span style="color:#ff5555">😔 ${L('Percobaan habis.', 'Out of attempts.')}</span>`;
      if (!practice) say(L('Hmm… susah, ya? Pelan-pelan saja.', 'Hmm… tricky, huh? Take it slow.'), 'mikir');
      setTimeout(() => finish(false), 900);
      return;
    }
    msgEl.innerHTML = `<span style="color:#ffb86c">🔍 ${L(`${posOk} posisi benar, ${numOk} angka benar (salah posisi)`, `${posOk} in the right place, ${numOk} right digit (wrong place)`)}</span>`;
    if (!practice && posOk >= 2) say(L('Sudah dekat! Ingat-ingat lagi…', "You're close! Think back…"), 'senyum');
  }
  ui.querySelector('#gem-check').addEventListener('click', check);

  function finish(won, used) {
    if (!ui.isConnected) return; // sudah keluar sebelum jeda hasil habis
    showOutcome({
      won, practice, helped,
      title: won ? L('Gembok terbuka!', 'The padlock opens!') : L('Gemboknya masih terkunci', 'The padlock is still locked'),
      detail: won ? L('Pintu menuju taman berderit pelan.', 'The door to the garden creaks open.')
        : practice ? L(`Kodenya ${SECRET.join('-')}.`, `The code was ${SECRET.join('-')}.`)
          : L('Kalau dilewati, Mika akan membukakannya untukmu.', "If you skip, Mika will open it for you."),
      onRetry: () => restart(helped),
      onHelp: () => restart(true),
      onContinue: w => exit(w, used),
    });
  }
  function restart(withHelp) {
    helped = withHelp;
    attempts = maxAttempts();
    attEl.textContent = attempts;
    histEl.innerHTML = '';
    msgEl.textContent = '';
    busy = false;
    dials = [0, 0, 0, 0];
    locked = [false, false, false, false];
    if (helped) {
      // Bantuan Mika: digit pertama dibukakan
      dials[0] = SECRET[0]; locked[0] = true;
      if (!practice) say(L(`Aku bantu satu, ya: angka pertamanya ${SECRET[0]} — bulan kita kenal, April!`, `I'll give you one: the first digit is ${SECRET[0]} — the month we met, April!`), 'senyum');
    }
    ui.querySelector('h2').innerHTML = `🔒 ${practice ? L('Latihan Gembok', 'Padlock Practice') : L('Gembok Pintu Taman', 'The Garden Door Padlock')} ${diffBadge({ helped })}`;
    renderDials();
    registerHook();
  }
  function exit(won, used) {
    close();
    gameState.gembokWon = won;
    awardMinigame('gembok', won, { practice, helped });
    if (opts.onResult) opts.onResult({ won, score: won ? used : undefined, helped });
    switchState(GAME_STATES.MINIGAME_5_LABIRIN);
  }
  function registerHook() {
    setMgHook({
      id: 'gembok',
      get attempts() { return attempts; },
      get dials() { return [...dials]; },
      get locked() { return [...locked]; },
      setDials(v) { dials = (typeof v === 'string' ? v.split('') : v).slice(0, 4).map(Number); renderDials(); },
      check,
      get code() { return import.meta.env.DEV ? SECRET.join('') : null; },
    });
  }
  renderDials();
  registerHook();
  if (!practice) say(found.length >= 3 ? L('Kamu sudah memperhatikan sekitar, ya? Aku yakin kamu bisa.', "You've been looking around, haven't you? I know you can do it.")
    : L('Aku percaya kamu ingat, Cuking.', 'I believe you remember, Cuking.'), 'senyum');
}
