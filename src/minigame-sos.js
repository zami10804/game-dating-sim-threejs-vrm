// src/minigame-sos.js — Minigame 3: SOS (Board Game) Optimized
import { sfxSosMatch, sfxAiSos } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { updateHUD } from './ui.js';

export function startSosMinigame(controls, switchState) {
  controls.unlock();

  const ROWS = 4, COLS = 4;
  const board = Array.from({ length: ROWS }, () => Array(COLS).fill(''));
  let playerScore = 0, aiScore = 0;
  let selectedLetter = 'S';
  let playerTurn = true;
  let gameDone   = false;

  const ui = document.createElement('div');
  ui.style.cssText =
    'position:fixed;inset:0;background:rgba(10,10,20,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:200;color:white;font-family:sans-serif;user-select:none;';
  ui.innerHTML = `
    <h2 style="font-size:1.5rem;color:#ff79c6;margin-bottom:2px;">🃏 Permainan SOS</h2>
    <p style="color:#888;font-size:.85rem;margin-bottom:12px;">Buat barisan S-O-S terbanyak di papan 4×4</p>
    
    <div style="display:flex;gap:40px;margin-bottom:14px;background:#141424;padding:8px 24px;border-radius:20px;border:1px solid #282a36;">
      <span style="font-size:1rem;">👤 Kamu: <b id="sos-ps" style="color:#ff79c6;font-size:1.2rem;">0</b></span>
      <span style="font-size:1rem;">🤖 Mika: <b id="sos-as" style="color:#79c6ff;font-size:1.2rem;">0</b></span>
    </div>
    
    <div style="margin-bottom:14px;font-size:.9rem;color:#aaa;display:flex;align-items:center;gap:8px;">
      Pilih huruf:
      <button id="sos-s" style="padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#ff79c6;color:#000;border:none;transition:all .2s;">S</button>
      <button id="sos-o" style="padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#1e1e30;color:#79c6ff;border:2px solid #79c6ff;transition:all .2s;">O</button>
    </div>
    
    <div id="sos-turn" style="color:#ffdd44;font-size:.9rem;margin-bottom:12px;font-weight:bold;min-height:20px;">Giliran kamu</div>
    <div id="sos-grid" style="display:grid;grid-template-columns:repeat(4,68px);gap:8px;background:#141424;padding:10px;border-radius:12px;border:2px solid #282a36;"></div>
    <div id="sos-msg" style="margin-top:16px;font-size:1rem;min-height:24px;font-weight:bold;text-align:center;"></div>
  `;
  document.body.appendChild(ui);

  const psEl   = document.getElementById('sos-ps');
  const asEl   = document.getElementById('sos-as');
  const turnEl = document.getElementById('sos-turn');
  const gridEl = document.getElementById('sos-grid');
  const msgEl  = document.getElementById('sos-msg');
  const btnS   = document.getElementById('sos-s');
  const btnO   = document.getElementById('sos-o');

  btnS.addEventListener('click', () => {
    if (!playerTurn || gameDone) return;
    selectedLetter = 'S';
    btnS.style.cssText = 'padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#ff79c6;color:#000;border:none;';
    btnO.style.cssText = 'padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#1e1e30;color:#79c6ff;border:2px solid #79c6ff;';
  });

  btnO.addEventListener('click', () => {
    if (!playerTurn || gameDone) return;
    selectedLetter = 'O';
    btnO.style.cssText = 'padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#79c6ff;color:#000;border:none;';
    btnS.style.cssText = 'padding:6px 18px;border-radius:8px;font-size:1rem;font-weight:bold;cursor:pointer;background:#1e1e30;color:#ff79c6;border:2px solid #ff79c6;';
  });

  function countSOS(b, r, c) {
    let count = 0;
    const dirs = [[0,1], [1,0], [1,1], [1,-1]];
    for (const [dr, dc] of dirs) {
      for (let s = -2; s <= 0; s++) {
        const cells = [
          [r+s*dr,     c+s*dc],
          [r+(s+1)*dr, c+(s+1)*dc],
          [r+(s+2)*dr, c+(s+2)*dc],
        ];
        if (cells.some(([rr,cc]) => rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS)) continue;
        if (b[cells[0][0]][cells[0][1]] === 'S' &&
            b[cells[1][0]][cells[1][1]] === 'O' &&
            b[cells[2][0]][cells[2][1]] === 'S') {
          count++;
        }
      }
    }
    return count;
  }

  function isFull() { 
    return board.every(row => row.every(c => c !== '')); 
  }

  function renderGrid() {
    gridEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        const val  = board[r][c];
        
        cell.style.cssText = `
          width:68px;height:68px;border:2px solid #3a3a5a;border-radius:8px;
          display:flex;align-items:center;justify-content:center;
          font-size:24px;font-weight:bold;
          cursor:${val || !playerTurn || gameDone ? 'default' : 'pointer'};
          background:#1e1e30;
          color:${val === 'S' ? '#ff79c6' : val === 'O' ? '#79c6ff' : '#44475a'};
          transition: transform 0.1s, background-color 0.15s;
        `;
        
        cell.textContent = val || '·';
        
        if (!val && playerTurn && !gameDone) {
          cell.addEventListener('mouseenter', () => { cell.style.background = '#282a36'; });
          cell.addEventListener('mouseleave', () => { cell.style.background = '#1e1e30'; });
          cell.addEventListener('click', () => {
            cell.style.transform = 'scale(0.9)';
            playerMove(r, c);
          });
        }
        gridEl.appendChild(cell);
      }
    }
  }

  function playerMove(r, c) {
    if (!playerTurn || board[r][c] || gameDone) return;
    
    board[r][c] = selectedLetter;
    const gained = countSOS(board, r, c);
    playerScore += gained;
    psEl.textContent = playerScore;
    
    if (gained > 0) sfxSosMatch();
    if (isFull()) { endGame(); return; }
    
    playerTurn = false;
    turnEl.textContent = '🤖 Mika berpikir...';
    turnEl.style.color = '#79c6ff';
    renderGrid();
    
    setTimeout(aiMove, 600);
  }

  function aiMove() {
    if (gameDone) return;
    
    let maxScore = -1;
    let bestMoves = [];

    // Evaluasi seluruh papan untuk mencari langkah terbaik
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) continue;
        for (const L of ['S', 'O']) {
          board[r][c] = L;
          const sc = countSOS(board, r, c);
          board[r][c] = '';

          if (sc > maxScore) {
            maxScore = sc;
            bestMoves = [{ r, c, L }];
          } else if (sc === maxScore) {
            bestMoves.push({ r, c, L });
          }
        }
      }
    }

    // Jika ada kandidat langkah, pilih secara acak dari kumpulan nilai terbaiknya
    if (bestMoves.length > 0) {
      const pick = bestMoves[Math.floor(Math.random() * bestMoves.length)];
      board[pick.r][pick.c] = pick.L;
      
      const aiGained = countSOS(board, pick.r, pick.c);
      aiScore += aiGained;
      asEl.textContent = aiScore;
      
      if (aiGained > 0) sfxAiSos();
    }

    if (isFull()) { endGame(); return; }
    
    playerTurn = true;
    turnEl.textContent = '👤 Giliran kamu';
    turnEl.style.color = '#ffdd44';
    renderGrid();
  }

  function endGame() {
    if (gameDone) return;
    gameDone = true;
    playerTurn = false;
    
    turnEl.textContent = 'Permainan Selesai';
    turnEl.style.color = '#888';
    renderGrid();

    const win = playerScore >= aiScore;
    if (win) {
      msgEl.innerHTML = `<span style="color:#44ff88">🎉 Kamu menang ${playerScore}-${aiScore}! Mika kagum dengan kemampuanmu!</span>`;
    } else {
      msgEl.innerHTML = `<span style="color:#ff9944">😄 Mika menang ${aiScore}-${playerScore}! "Hehe, mainmu bagus kok!"</span>`;
    }
    
    setTimeout(() => {
      if (ui.parentNode) document.body.removeChild(ui);
      if (win) gameState.affectionPoints += 20;
      else gameState.affectionPoints += 5;
      gameState.sosWon = win; // Rekam hasil SOS untuk dialog kontekstual di EKSPLORASI_3

      updateHUD();
      switchState(GAME_STATES.EKSPLORASI_3);
    }, 2500);
  }

  renderGrid();
}