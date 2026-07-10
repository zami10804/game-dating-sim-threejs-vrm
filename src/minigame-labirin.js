// src/minigame-labirin.js — Minigame 5: Labirin (Maze Navigation) Optimized
import { sfxSuccess, sfxFail, sfxWallHit, sfxMazeStep } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { updateHUD } from './ui.js';

export function startLabirinMinigame(controls, switchState) {
  controls.unlock();

  const MAZE = [
    [1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,1,0,1],
    [1,0,1,0,1,0,1,0,1,0,1],
    [1,0,1,0,0,0,1,0,0,0,1],
    [1,0,1,1,1,0,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,0,1,1,1,0,1,1,1],
    [1,0,0,0,1,0,0,0,1,0,1],
    [1,0,1,1,1,0,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,2,1],
    [1,1,1,1,1,1,1,1,1,1,1],
  ];
  
  const ROWS = MAZE.length, COLS = MAZE[0].length, CS = 44;
  let pr = 1, pc = 1, timeLeft = 90, done = false;

  const ui = document.createElement('div');
  ui.style.cssText =
    'position:fixed;inset:0;background:rgba(8,8,16,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:200;color:white;font-family:sans-serif;user-select:none;';
  ui.innerHTML = `
    <h2 style="font-size:1.5rem;color:#ff79c6;margin-bottom:4px;">🌀 Labirin Sekolah</h2>
    <p style="color:#888;font-size:.85rem;margin-bottom:8px;">Gunakan <b>Arrow Keys</b> atau <b>WASD</b> untuk bergerak. Temukan pintu keluar!</p>
    <div style="color:#ffdd44;font-size:1rem;margin-bottom:10px;">⏱ <span id="mz-timer">90</span> detik</div>
    <canvas id="mz-canvas" width="${COLS*CS}" height="${ROWS*CS}" style="border:3px solid #3a3a5a;border-radius:8px;box-shadow: 0 0 20px rgba(255,121,198,0.1);"></canvas>
    <div id="mz-msg" style="margin-top:12px;font-size:.95rem;min-height:24px;font-weight:bold;text-align:center;"></div>
    <p style="color:#555;font-size:.75rem;margin-top:8px;">🩷 = kamu &nbsp;·&nbsp; 🚪 = keluar</p>
  `;
  document.body.appendChild(ui);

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
          // Dinding dengan aksen grid list border semu
          ctx.fillStyle = '#111122';
          ctx.fillRect(c*CS, r*CS, CS, CS);
          ctx.strokeStyle = '#282a36';
          ctx.lineWidth = 1;
          ctx.strokeRect(c*CS, r*CS, CS, CS);
        } else {
          // Jalanan kosong / area finish
          ctx.fillStyle = v === 2 ? '#112244' : '#1e1e30';
          ctx.fillRect(c*CS, r*CS, CS, CS);
        }

        if (v === 2) {
          ctx.fillStyle = '#4488ff';
          ctx.fillRect(c*CS+4, r*CS+4, CS-8, CS-8);
          ctx.fillStyle    = 'white';
          ctx.font         = `bold ${CS*0.38}px sans-serif`;
          ctx.textAlign    = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🚪', c*CS+CS/2, r*CS+CS/2);
        }
      }
    }
    
    // Render Karakter Player (Lingkaran Pink + Emoji)
    ctx.fillStyle    = '#ff79c6';
    ctx.beginPath();
    ctx.arc(pc*CS+CS/2, pr*CS+CS/2, CS/2-5, 0, Math.PI*2);
    ctx.fill();
    ctx.font         = `${CS*0.45}px sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🙂', pc*CS+CS/2, pr*CS+CS/2+1);
  }

  const ticker = setInterval(() => {
    if (done) return;
    timeLeft--;
    timerEl.textContent = timeLeft;

    // Urgency: warna & ukuran berubah saat waktu kritis
    if (timeLeft <= 15) {
      timerEl.style.color      = timeLeft <= 8 ? '#ff3333' : '#ff8800';
      timerEl.style.fontWeight = 'bold';
      timerEl.style.fontSize   = timeLeft <= 8 ? '1.3rem' : '1.1rem';
    }

    if (timeLeft <= 0) finish(false);
  }, 1000);

  function tryMove(dr, dc) {
    if (done) return;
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
    clearInterval(ticker); // Langsung amankan interval agar tidak bocor ke state selanjutnya
    document.removeEventListener('keydown', onKey);
    
    if (win) {
      msgEl.innerHTML = '<span style="color:#44ff88">🎉 Berhasil keluar! Mika melompat kegirangan!</span>';
      sfxSuccess();
      setTimeout(() => {
        if (ui.parentNode) document.body.removeChild(ui);
        gameState.affectionPoints += 20;
        updateHUD();
        switchState(GAME_STATES.ENDING_C);
      }, 2200);
    } else {
      msgEl.innerHTML = '<span style="color:#ff9944">⌛ Waktu habis! Tapi Mika tetap menunggumu di luar...</span>';
      sfxFail();
      setTimeout(() => {
        if (ui.parentNode) document.body.removeChild(ui);
        switchState(GAME_STATES.ENDING_C);
      }, 2400);
    }
  }

  function onKey(e) {
    if (done) return;
    let isMovementKey = true;

    switch (e.code) {
      case 'ArrowUp':    case 'KeyW': tryMove(-1,  0); break;
      case 'ArrowDown':  case 'KeyS': tryMove( 1,  0); break;
      case 'ArrowLeft':  case 'KeyA': tryMove( 0, -1); break;
      case 'ArrowRight': case 'KeyD': tryMove( 0,  1); break;
      default:
        isMovementKey = false; // Tombol f5, f12, dll aman tidak ter-intercept browser
        break;
    }
    
    if (isMovementKey) {
      e.preventDefault();
    }
  }
  
  document.addEventListener('keydown', onKey);
  draw();
}