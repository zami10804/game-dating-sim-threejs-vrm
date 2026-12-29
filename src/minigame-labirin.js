// src/minigame-labirin.js — Labirin 2D (Mode Minigame)
// ─────────────────────────────────────────────────────────────────────────────
// Di cerita, labirin dimainkan dalam 3D (maze3d.js — pagar tanaman sebelum taman).
// Versi 2D ini dipakai Mode Minigame: PETA ACAK setiap kali main (DFS), waktu
// mengikuti tingkat kesulitan. Keyboard (panah / WASD) atau tombol panah di layar.
import { sfxSuccess, sfxFail, sfxWallHit, sfxMazeStep } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { L } from './i18n.js';
import { awardMinigame, byDifficulty, diffBadge, showOutcome, setMgHook, clearMgHook, addQuitButton } from './minigame-kit.js';

const TIME = { cerita: 24, normal: 16, tantangan: 11 };
const SIZE = { cerita: 5, normal: 5, tantangan: 6 }; // jumlah sel per sisi

/** Labirin sempurna acak (DFS). @returns {number[][]} 1 = dinding, 0 = lorong, 2 = pintu keluar */
export function randomMaze(cells, rnd = Math.random) {
  const n = cells * 2 + 1;
  const m = Array.from({ length: n }, () => Array(n).fill(1));
  const seen = Array.from({ length: cells }, () => Array(cells).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  m[1][1] = 0;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const nb = [[0, 1], [1, 0], [0, -1], [-1, 0]]
      .map(([dr, dc]) => [r + dr, c + dc, dr, dc])
      .filter(([rr, cc]) => rr >= 0 && rr < cells && cc >= 0 && cc < cells && !seen[rr][cc]);
    if (!nb.length) { stack.pop(); continue; }
    const [rr, cc, dr, dc] = nb[Math.floor(rnd() * nb.length)];
    seen[rr][cc] = true;
    m[r * 2 + 1 + dr][c * 2 + 1 + dc] = 0;
    m[rr * 2 + 1][cc * 2 + 1] = 0;
    stack.push([rr, cc]);
  }
  m[n - 2][n - 2] = 2;
  return m;
}

/**
 * @param {object} opts  practice: Mode Minigame (tanpa poin afeksi);
 *                       onResult({won, score}) — score = detik yang dipakai (makin kecil makin baik)
 */
export function startLabirinMinigame(controls, switchState, opts = {}) {
  controls.unlock();
  let helped = !!opts.helped;
  const TIME_LIMIT = byDifficulty(TIME, { helped });
  const MAZE = opts.maze || randomMaze(byDifficulty(SIZE, { helped }));

  const ROWS = MAZE.length, COLS = MAZE[0].length, CS = Math.round(484 / COLS);
  let pr = 1, pc = 1, timeLeft = TIME_LIMIT, done = false, t0 = 0;

  const ui = document.createElement('div');
  ui.id = 'labirin-ui';
  ui.dataset.gpKeys = 'repeat';
  ui.style.cssText =
    'position:fixed;inset:0;background:rgba(8,8,16,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:200;color:white;font-family:sans-serif;user-select:none;-webkit-user-select:none;padding:10px;box-sizing:border-box;';
  const padBtn = (dir, label, area) =>
    `<button class="mz-pad" data-dir="${dir}" aria-label="${dir}" style="grid-area:${area};">${label}</button>`;
  ui.innerHTML = `
    <style>
      #labirin-ui .mz-wrap { display: flex; align-items: center; gap: 22px; flex-wrap: wrap; justify-content: center; }
      #labirin-ui canvas { width: min(484px, 58vh, 86vw); height: auto; aspect-ratio: 1; }
      #labirin-ui .mz-dpad { display: grid; grid-template-areas: ". up ." "left . right" ". down ."; grid-template-columns: repeat(3, 58px); grid-template-rows: repeat(3, 58px); gap: 6px; }
      #labirin-ui .mz-pad {
        border-radius: 14px; border: 2px solid #3a3a5a; background: #1a1a2e; color: #ff79c6;
        font-size: 1.4rem; font-weight: 700; cursor: pointer; touch-action: manipulation; padding: 0;
        -webkit-tap-highlight-color: transparent; transition: background .1s, transform .1s;
      }
      #labirin-ui .mz-pad:hover { border-color: #ff79c6; }
      #labirin-ui .mz-pad:active, #labirin-ui .mz-pad.hit { background: #ff79c6; color: #1a0d18; transform: scale(.94); }
      @media (max-height: 520px) { #labirin-ui h2 { font-size: 1.15rem !important; margin: 0 !important; } #labirin-ui .mz-sub { display: none; } }
    </style>
    <h2 style="font-size:1.5rem;color:#ff79c6;margin-bottom:4px;">🌀 ${L('Labirin Sekolah', 'School Maze')} ${diffBadge({ helped })}</h2>
    <p class="mz-sub" style="color:#a9a6c4;font-size:.85rem;margin-bottom:8px;text-align:center;">${L(
      'Gunakan <b>tombol panah</b> di layar, atau <b>Arrow Keys</b> / <b>WASD</b>. Temukan pintu keluar!',
      'Use the on-screen <b>arrow buttons</b>, or the <b>Arrow Keys</b> / <b>WASD</b>. Find the exit!')}</p>
    <div style="color:#ffdd44;font-size:1rem;margin-bottom:8px;">⏱ <span id="mz-timer">${TIME_LIMIT}</span> ${L('detik', 'seconds')}</div>
    <div class="mz-wrap">
      <canvas id="mz-canvas" width="${COLS * CS}" height="${ROWS * CS}" style="border:3px solid #3a3a5a;border-radius:8px;box-shadow: 0 0 20px rgba(255,121,198,0.1);"></canvas>
      <div class="mz-dpad">
        ${padBtn('up', '▲', 'up')}${padBtn('left', '◀', 'left')}${padBtn('right', '▶', 'right')}${padBtn('down', '▼', 'down')}
      </div>
    </div>
    <div id="mz-msg" style="margin-top:10px;font-size:.95rem;min-height:24px;font-weight:bold;text-align:center;color:#9fb0dd;">⏱ ${L(
      'Waktu mulai berjalan saat kamu melangkah pertama kali', 'The timer starts with your first step')}</div>
    <p style="color:#a09dba;font-size:.78rem;margin-top:6px;">🩷 = ${L('kamu', 'you')} &nbsp;·&nbsp; 🚪 = ${L('keluar', 'exit')}</p>
  `;
  document.body.appendChild(ui);

  const offQuit = opts.practice ? addQuitButton(ui, () => { done = true; cleanup(); if (opts.onQuit) opts.onQuit(); }) : null;

  const canvas  = document.getElementById('mz-canvas');
  const ctx     = canvas.getContext('2d');
  const timerEl = document.getElementById('mz-timer');
  const msgEl   = document.getElementById('mz-msg');

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = MAZE[r][c];

        if (v === 1) {
          ctx.fillStyle = '#111122';
          ctx.fillRect(c * CS, r * CS, CS, CS);
          ctx.strokeStyle = '#282a36';
          ctx.lineWidth = 1;
          ctx.strokeRect(c * CS, r * CS, CS, CS);
        } else {
          ctx.fillStyle = v === 2 ? '#112244' : '#1e1e30';
          ctx.fillRect(c * CS, r * CS, CS, CS);
        }

        if (v === 2) {
          ctx.fillStyle = '#4488ff';
          ctx.fillRect(c * CS + 4, r * CS + 4, CS - 8, CS - 8);
          ctx.fillStyle    = 'white';
          ctx.font         = `bold ${CS * 0.38}px sans-serif`;
          ctx.textAlign    = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🚪', c * CS + CS / 2, r * CS + CS / 2);
        }
      }
    }

    // Pemain (lingkaran pink + emoji)
    ctx.fillStyle = '#ff79c6';
    ctx.beginPath();
    ctx.arc(pc * CS + CS / 2, pr * CS + CS / 2, CS / 2 - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font         = `${CS * 0.45}px sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🙂', pc * CS + CS / 2, pr * CS + CS / 2 + 1);
  }

  // Timer baru berjalan pada langkah pertama — dengan batas 10 detik, timer yang
  // langsung jalan saat layar muncul membuat waktu habis selagi pemain membaca.
  let ticker = null;
  function startTimer() {
    if (ticker || done) return;
    msgEl.textContent = '';
    t0 = performance.now();
    ticker = setInterval(tick, 1000);
  }

  function tick() {
    if (done) return;
    timeLeft--;
    timerEl.textContent = timeLeft;

    // Urgensi: warna & ukuran berubah saat waktu kritis
    if (timeLeft <= 4) {
      timerEl.style.color      = timeLeft <= 2 ? '#ff3333' : '#ff8800';
      timerEl.style.fontWeight = 'bold';
      timerEl.style.fontSize   = timeLeft <= 2 ? '1.3rem' : '1.1rem';
    }

    if (timeLeft <= 0) finish(false);
  }

  function tryMove(dr, dc) {
    if (done) return;
    startTimer();
    const nr = pr + dr, nc = pc + dc;
    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) { sfxWallHit(); return; }
    if (MAZE[nr][nc] === 1) { sfxWallHit(); return; }

    pr = nr; pc = nc;
    sfxMazeStep();
    draw();

    if (MAZE[pr][pc] === 2) finish(true);
  }

  function finish(win) {
    if (done) return;
    done = true;
    if (ticker) clearInterval(ticker); // amankan interval agar tidak bocor ke state berikutnya
    document.removeEventListener('keydown', onKey);
    const secs = Math.round((performance.now() - t0) / 100) / 10;

    if (win) {
      msgEl.innerHTML = `<span style="color:#44ff88">🎉 ${L(`Berhasil keluar dalam ${secs} detik!`, `Escaped in ${secs} seconds!`)}</span>`;
      sfxSuccess();
    } else {
      msgEl.innerHTML = `<span style="color:#ff9944">⌛ ${L('Waktu habis!', "Time's up!")}</span>`;
      sfxFail();
    }
    delete ui.dataset.gpKeys;
    setTimeout(() => ui.isConnected && showOutcome({
      won: win, practice: !!opts.practice, helped,
      title: win ? L(`Keluar dalam ${secs} detik!`, `Out in ${secs} seconds!`) : L('Waktu habis!', "Time's up!"),
      detail: win ? '' : L('Peta baru menunggu setiap kali kamu mencoba lagi.', 'A new map awaits every time you retry.'),
      onRetry: () => { cleanup(); startLabirinMinigame(controls, switchState, { ...opts, maze: null, helped }); },
      onHelp: () => { cleanup(); startLabirinMinigame(controls, switchState, { ...opts, maze: null, helped: true }); },
      onContinue: w => {
        cleanup();
        gameState.labirinWon = w;
        awardMinigame('labirin', w, { practice: !!opts.practice, helped });
        if (opts.onResult) opts.onResult({ won: w, score: w ? secs : undefined, helped });
        switchState(GAME_STATES.EPILOG_TAMAN);
      },
    }), 700);
  }
  function cleanup() {
    if (ticker) clearInterval(ticker);
    if (offQuit) offQuit();
    document.removeEventListener('keydown', onKey);
    if (ui.parentNode) ui.parentNode.removeChild(ui);
    clearMgHook();
  }

  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  const padEls = {};
  ui.querySelectorAll('.mz-pad').forEach(b => {
    padEls[b.dataset.dir] = b;
    // pointerdown: responsif di layar sentuh (tanpa jeda klik 300 ms)
    b.addEventListener('pointerdown', e => { e.preventDefault(); tryMove(...DIRS[b.dataset.dir]); });
  });
  function flashPad(dir) {
    const b = padEls[dir];
    if (!b) return;
    b.classList.add('hit');
    setTimeout(() => b.classList.remove('hit'), 110);
  }

  function onKey(e) {
    if (done) return;
    let dir = null;
    switch (e.code) {
      case 'ArrowUp':    case 'KeyW': dir = 'up'; break;
      case 'ArrowDown':  case 'KeyS': dir = 'down'; break;
      case 'ArrowLeft':  case 'KeyA': dir = 'left'; break;
      case 'ArrowRight': case 'KeyD': dir = 'right'; break;
      default: return; // F5, F12, dll. tidak dicegat
    }
    e.preventDefault();
    tryMove(...DIRS[dir]);
    flashPad(dir);
  }

  document.addEventListener('keydown', onKey);
  draw();
  setMgHook({
    id: 'labirin',
    get maze() { return MAZE.map(r => r.join('')); },
    get pos() { return [pr, pc]; },
    get timeLeft() { return timeLeft; },
    move(dir) { tryMove(...DIRS[dir]); },
    /** Jalur terpendek ke pintu keluar (BFS) — untuk tes. */
    solve() {
      const key = (r, c) => r * COLS + c;
      const prev = new Map([[key(pr, pc), null]]);
      const q = [[pr, pc]];
      while (q.length) {
        const [r, c] = q.shift();
        if (MAZE[r][c] === 2) {
          const path = [];
          let k = key(r, c);
          while (prev.get(k)) { const [d, pk] = prev.get(k); path.unshift(d); k = pk; }
          return path;
        }
        for (const d in DIRS) {
          const [dr, dc] = DIRS[d], nr = r + dr, nc = c + dc;
          if (MAZE[nr] && MAZE[nr][nc] !== 1 && MAZE[nr][nc] !== undefined && !prev.has(key(nr, nc))) {
            prev.set(key(nr, nc), [d, key(r, c)]);
            q.push([nr, nc]);
          }
        }
      }
      return [];
    },
  });
}
