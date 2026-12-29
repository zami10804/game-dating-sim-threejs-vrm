// src/minigame-sos.js — Minigame Babak 2: SOS 5×5 melawan Mika
// ─────────────────────────────────────────────────────────────────────────────
// Aturan klasik: isi satu kotak dengan S atau O; membentuk S-O-S (mendatar,
// menurun, diagonal) = 1 poin DAN giliran lagi. Papan penuh → skor terbanyak menang
// (seri dihitung menang untukmu). Taruhannya: yang kalah traktir es teh di kantin.
// Mika bereaksi (wajah & ucapan) setiap ada SOS. Kecerdasan Mika mengikuti
// tingkat kesulitan: Cerita = santai, Normal = ambil poin, Tantangan = juga
// menghindari memberi peluang.
import { sfxSosMatch, sfxAiSos, sfxSuccess, sfxFail, sfxDialTick } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { L } from './i18n.js';
import {
  awardMinigame, byDifficulty, diffBadge, mikaBox, showOutcome, setMgHook, clearMgHook,
  addQuitButton,
} from './minigame-kit.js';
import { setMikaExpression } from './npc.js';

const N = 5;
const AI = {
  cerita:    { takeScore: 0.5, avoidSetup: 0 },
  normal:    { takeScore: 1,   avoidSetup: 0.6 },
  tantangan: { takeScore: 1,   avoidSetup: 1 },
};
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

/** Semua garis S-O-S yang terbentuk oleh kotak (r, c). @returns {Array<Array<[number,number]>>} */
function linesAt(b, r, c) {
  const out = [];
  for (const [dr, dc] of DIRS) {
    for (let s = -2; s <= 0; s++) {
      const cells = [0, 1, 2].map(k => [r + (s + k) * dr, c + (s + k) * dc]);
      if (cells.some(([rr, cc]) => rr < 0 || rr >= N || cc < 0 || cc >= N)) continue;
      if (b[cells[0][0]][cells[0][1]] === 'S' && b[cells[1][0]][cells[1][1]] === 'O' && b[cells[2][0]][cells[2][1]] === 'S') out.push(cells);
    }
  }
  return out;
}
function emptyCells(b) {
  const e = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!b[r][c]) e.push([r, c]);
  return e;
}
/** Lawan punya langkah yang langsung mencetak poin? */
function hasScoringMove(b) {
  for (const [r, c] of emptyCells(b)) {
    for (const ch of ['S', 'O']) {
      b[r][c] = ch;
      const n = linesAt(b, r, c).length;
      b[r][c] = '';
      if (n) return true;
    }
  }
  return false;
}

/**
 * @param {object} opts  practice: Mode Minigame (tanpa poin afeksi);
 *                       onResult({won, score}) — score = selisih skor
 */
export function startSosMinigame(controls, switchState, opts = {}) {
  controls.unlock();
  const practice = !!opts.practice;
  let helped = !!opts.helped;
  let ai = byDifficulty(AI, { helped });

  const ui = document.createElement('div');
  ui.className = 'mg-ov';
  ui.id = 'sos-ui';
  ui.style.background = 'rgba(8,8,18,.8)';
  ui.innerHTML = `
    <style>
      #sos-ui .sb { display: flex; gap: 30px; padding: 8px 22px; border-radius: 20px; background: #141424; border: 1px solid #282a36; font-weight: 700; }
      #sos-ui .sb b { color: #ff79c6; font-size: 1.2rem; } #sos-ui .sb i { font-style: normal; color: #79c6ff; font-size: 1.2rem; }
      #sos-ui .pick { display: flex; gap: 8px; align-items: center; color: #aaa; font-size: .9rem; }
      #sos-ui .pick .mg-btn { padding: 7px 18px; font-size: 1.05rem; }
      #sos-ui .pick .mg-btn.on { background: #ff79c6; color: #170b1b; border-color: #ff79c6; }
      #sos-ui .turn { color: #ffdd44; font-weight: 700; font-size: .92rem; min-height: 1.2em; }
      #sos-grid { display: grid; grid-template-columns: repeat(${N}, 58px); gap: 6px; background: #141424; padding: 10px; border-radius: 12px; border: 2px solid #282a36; }
      #sos-grid button { width: 58px; height: 58px; border-radius: 8px; border: 2px solid #3a3a5a; background: #1e1e30;
        font: 800 24px 'Segoe UI', sans-serif; color: #44475a; cursor: pointer; padding: 0; transition: background .15s, transform .1s; }
      #sos-grid button:hover:not(:disabled) { background: #2a2a40; border-color: #ff79c6; }
      #sos-grid button:disabled { cursor: default; }
      #sos-grid button.S { color: #ff79c6; } #sos-grid button.O { color: #79c6ff; }
      #sos-grid button.last { box-shadow: 0 0 0 2px #ffdd44 inset; }
      #sos-grid button.lp { background: rgba(255,121,198,.18); } #sos-grid button.lm { background: rgba(121,198,255,.18); }
      #sos-grid button.lp.lm { background: linear-gradient(135deg, rgba(255,121,198,.2), rgba(121,198,255,.2)); }
      #sos-grid button.flash { transform: scale(1.1); }
      #sos-ui .rule { color: #a5a2c2; font-size: .78rem; }
      @media (max-height: 600px) { #sos-grid { grid-template-columns: repeat(${N}, 46px); } #sos-grid button { width: 46px; height: 46px; font-size: 19px; } }
    </style>
    <h2>🃏 ${L('SOS Melawan Mika', 'SOS vs. Mika')} ${diffBadge({ helped })}</h2>
    <p class="mg-sub">${L('Bentuk S-O-S mendatar, menurun, atau diagonal. Dapat SOS = poin + giliran lagi. Taruhannya: yang kalah traktir es teh!',
      'Make S-O-S across, down or diagonally. Scoring an SOS = a point + another turn. The bet: the loser buys iced tea!')}</p>
    <div class="sb"><span>👤 ${L('Kamu', 'You')}: <b class="ps">0</b></span><span>Mika: <i class="ms">0</i> 🩷</span></div>
    <div class="pick">${L('Huruf', 'Letter')}: <button class="mg-btn on" data-l="S" data-gp>S</button><button class="mg-btn" data-l="O" data-gp>O</button>
      <span class="rule">${L('(tombol S / O)', '(keys S / O)')}</span></div>
    <div class="turn"></div>
    <div id="sos-grid"></div>`;
  const mika = mikaBox();
  ui.appendChild(mika.el);
  document.body.appendChild(ui);

  const $ = s => ui.querySelector(s);
  const gridEl = $('#sos-grid'), turnEl = $('.turn'), psEl = $('.ps'), msEl = $('.ms');
  const btns = [];
  for (let r = 0; r < N; r++) {
    btns.push([]);
    for (let c = 0; c < N; c++) {
      const b = document.createElement('button');
      b.dataset.r = r; b.dataset.c = c; b.dataset.gp = '';
      b.textContent = '·';
      b.addEventListener('click', () => playerMove(r, c));
      gridEl.appendChild(b);
      btns[r].push(b);
    }
  }

  let board, ps, ms, letter, playerTurn, done, aiTimer, streak;
  const offQuit = practice ? addQuitButton(ui, () => { done = true; cleanup(); if (opts.onQuit) opts.onQuit(); }) : null;
  function say(text, expr) { mika.say(text, expr); if (!practice) setMikaExpression(expr === 'mikir' ? 'netral' : expr); }
  function setLetter(l) {
    letter = l;
    ui.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === l));
  }
  ui.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => setLetter(b.dataset.l)));

  function reset() {
    board = Array.from({ length: N }, () => Array(N).fill(''));
    ps = 0; ms = 0; playerTurn = true; done = false; streak = 0;
    clearTimeout(aiTimer);
    for (const row of btns) for (const b of row) { b.className = ''; b.textContent = '·'; b.disabled = false; }
    setLetter('S');
    render();
  }
  function render() {
    psEl.textContent = ps; msEl.textContent = ms;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const b = btns[r][c], v = board[r][c];
      b.disabled = !!v || !playerTurn || done;
      if (v) { b.textContent = v; b.classList.add(v); }
    }
    turnEl.textContent = done ? L('Permainan selesai', 'Game over')
      : playerTurn ? L('👤 Giliranmu', '👤 Your turn') : L('🩷 Mika berpikir…', '🩷 Mika is thinking…');
    turnEl.style.color = playerTurn ? '#ffdd44' : '#79c6ff';
  }
  function mark(lines, cls) {
    for (const line of lines) for (const [r, c] of line) {
      const b = btns[r][c];
      b.classList.add(cls, 'flash');
      setTimeout(() => b.classList.remove('flash'), 220);
    }
  }
  function lastMove(r, c) {
    ui.querySelectorAll('#sos-grid .last').forEach(b => b.classList.remove('last'));
    btns[r][c].classList.add('last');
  }

  function playerMove(r, c) {
    if (!playerTurn || done || board[r][c]) return;
    board[r][c] = letter;
    lastMove(r, c);
    const lines = linesAt(board, r, c);
    if (lines.length) {
      ps += lines.length;
      mark(lines, 'lp');
      sfxSosMatch();
      streak++;
      say(lines.length > 1 ? L('Dua sekaligus?! Kamu curang, ya! Hehe.', 'Two at once?! Are you cheating? Hehe.')
        : streak > 1 ? L('Eh, eh, giliranmu terus! Sisakan buatku~', "Hey, it's always your turn! Leave some for me~")
          : L('Wah, jeli juga matamu.', 'Ooh, sharp eyes.'), lines.length > 1 ? 'kaget' : 'malu');
    } else {
      sfxDialTick();
      playerTurn = false;
      streak = 0;
    }
    render();
    if (!emptyCells(board).length) return endGame();
    if (!playerTurn) aiTimer = setTimeout(aiMove, 650);
  }

  function chooseAiMove() {
    const empty = emptyCells(board);
    const scoring = [], safe = [], rest = [];
    for (const [r, c] of empty) {
      for (const ch of ['S', 'O']) {
        board[r][c] = ch;
        const n = linesAt(board, r, c).length;
        const gives = n ? false : hasScoringMove(board);
        board[r][c] = '';
        const mv = { r, c, ch, n };
        if (n) scoring.push(mv); else if (!gives) safe.push(mv); else rest.push(mv);
      }
    }
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    if (scoring.length && Math.random() < ai.takeScore) {
      scoring.sort((a, b) => b.n - a.n);
      return scoring[0];
    }
    if (safe.length && Math.random() < ai.avoidSetup) return pick(safe);
    return pick([...safe, ...rest, ...(ai.takeScore < 1 ? [] : scoring)]) || pick(scoring);
  }
  function aiMove() {
    if (done) return;
    const mv = chooseAiMove();
    if (!mv) return endGame();
    board[mv.r][mv.c] = mv.ch;
    lastMove(mv.r, mv.c);
    const lines = linesAt(board, mv.r, mv.c);
    if (lines.length) {
      ms += lines.length;
      mark(lines, 'lm');
      sfxAiSos();
      say(ms > ps ? L('Hehe, satu buatku! Es tehnya kamu yang bayar, ya~', "Hehe, one for me! You're buying the iced tea~")
        : L('Dapat! Aku belum menyerah, lho.', "Got one! I'm not giving up yet."), 'senang');
    } else if (Math.random() < 0.3) {
      say(ps > ms ? L('Hmm… kamu unggul. Aku harus serius.', "Hmm… you're ahead. I'd better get serious.") : L('Giliranmu~', 'Your turn~'), ps > ms ? 'mikir' : 'senyum');
    }
    render();
    if (!emptyCells(board).length) return endGame();
    if (lines.length) aiTimer = setTimeout(aiMove, 700); // dapat SOS → giliran lagi
    else { playerTurn = true; render(); }
  }

  function endGame() {
    if (done) return;
    done = true;
    playerTurn = false;
    clearTimeout(aiTimer);
    render();
    const won = ps >= ms;
    gameState.esTehBet = ps > ms ? 'mika' : ps < ms ? 'cuking' : 'seri';
    if (won) {
      sfxSuccess();
      say(ps === ms ? L('Seri! Ya sudah, es tehnya kita bayar sendiri-sendiri. Hehe.', "A tie! Fine, we'll each pay for our own iced tea. Hehe.")
        : L('Oke, oke… aku kalah. Aku yang traktir es teh, deh!', "Okay, okay… I lost. The iced tea's on me!"), ps === ms ? 'senyum' : 'malu');
    } else {
      sfxFail();
      say(L('Aku menang! Kamu yang traktir es teh, ya~ Hehe.', "I win! You're buying the iced tea~ Hehe."), 'senang');
    }
    showOutcome({
      won, practice, helped,
      title: ps === ms ? L(`Seri ${ps}–${ms}!`, `Tie ${ps}–${ms}!`) : won ? L(`Kamu menang ${ps}–${ms}!`, `You win ${ps}–${ms}!`) : L(`Mika menang ${ms}–${ps}`, `Mika wins ${ms}–${ps}`),
      detail: won ? L('Mika harus mentraktirmu es teh.', 'Mika owes you an iced tea.') : L('Kamu harus mentraktir Mika es teh.', 'You owe Mika an iced tea.'),
      onRetry: () => restart(helped),
      onHelp: () => restart(true),
      onContinue: w => exit(w),
    });
  }
  function restart(withHelp) {
    helped = withHelp;
    ai = byDifficulty(AI, { helped });
    ui.querySelector('h2').innerHTML = `🃏 ${L('SOS Melawan Mika', 'SOS vs. Mika')} ${diffBadge({ helped })}`;
    reset();
    say(helped ? L('Oke, aku main santai. Tapi jangan bilang siapa-siapa, ya.', "Okay, I'll go easy. But don't tell anyone.") : L('Revans! Kali ini aku nggak akan kalah.', "Rematch! I won't lose this time."), 'senyum');
    registerHook();
  }
  function exit(won) {
    cleanup();
    gameState.sosWon = won;
    awardMinigame('sos', won, { practice, helped });
    if (opts.onResult) opts.onResult({ won, score: ps - ms, helped });
    switchState(GAME_STATES.EKSPLORASI_3);
  }
  function cleanup() {
    clearTimeout(aiTimer);
    if (offQuit) offQuit();
    document.removeEventListener('keydown', onKey, true);
    if (ui.parentNode) ui.parentNode.removeChild(ui);
    clearMgHook();
  }
  function onKey(e) {
    if (!ui.isConnected || document.querySelector('.mg-panel')) return;
    if (e.code === 'KeyS' || e.code === 'KeyO') {
      e.preventDefault(); e.stopImmediatePropagation();
      setLetter(e.code === 'KeyS' ? 'S' : 'O');
    }
  }
  document.addEventListener('keydown', onKey, true);

  function registerHook() {
    setMgHook({
      id: 'sos',
      get board() { return board.map(r => r.map(c => c || '.').join('')); },
      get score() { return { ps, ms, playerTurn, done }; },
      play(r, c, l) { if (l) setLetter(l); playerMove(r, c); },
      finishNow(win) {
        clearTimeout(aiTimer);
        ps = win ? 5 : 1; ms = win ? 2 : 6;
        for (const [r, c] of emptyCells(board)) board[r][c] = 'O';
        endGame();
      },
    });
  }

  reset();
  registerHook();
  say(L('Taruhan, ya: yang kalah traktir es teh di kantin! Kamu duluan.', "Let's bet: the loser buys iced tea at the canteen! You go first."), 'senang');
}
