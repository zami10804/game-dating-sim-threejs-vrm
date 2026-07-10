// src/minigame-engklek.js — Minigame 2: Engklek (Hopscotch) Optimized
// Klik kotak 1→8 berurutan dengan batas waktu ketat 15 detik
import { sfxSuccess, sfxFail } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { updateHUD } from './ui.js';

export function startEngklekMinigame(controls, switchState) {
  controls.unlock();

  // 1. Injeksi Animasi CSS khusus Engklek ke Head Dokumen
  const styleEl = document.createElement('style');
  styleEl.id = 'engklek-styles';
  styleEl.textContent = `
    @keyframes engBlink {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(1.08); }
    }
    @keyframes engPop {
      0% { transform: scale(1); }
      50% { transform: scale(1.06); }
      100% { transform: scale(1); }
    }
    .eng-cell-active:hover {
      background: #2a2a44 !important;
      border-color: #ff79c6 !important;
      color: #ff79c6 !important;
      box-shadow: 0 0 12px rgba(255, 121, 198, 0.3);
    }
    .eng-disabled-btn {
      pointer-events: none !important;
      opacity: 0.5 !important;
    }
  `;
  document.head.appendChild(styleEl);

  const ui = document.createElement('div');
  ui.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(8, 8, 16, 0.96);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 200;
    color: white;
    font-family: 'Segoe UI', system-ui, sans-serif;
    user-select: none;
    box-sizing: border-box;
  `;

  const layout = [
    [1, 2],
    [3],
    [4, 5],
    [6],
    [7, 8],
  ];

  // Mengubah durasi awal menjadi 15 detik
  let next = 1, timeLeft = 15, done = false;
  let cellEls = {};
  let failCount = 0; 

  function buildGrid() {
    const grid = document.createElement('div');
    grid.style.cssText = 'display: flex; flex-direction: column-reverse; gap: 8px; align-items: center;'; // Membalik urutan agar tampak seperti engklek fisik dari bawah ke atas
    
    layout.forEach(row => {
      const rowDiv = document.createElement('div');
      rowDiv.style.cssText = 'display: flex; gap: 8px;';
      
      row.forEach(n => {
        const cell = document.createElement('div');
        const isWide = row.length === 1;
        cell.dataset.n = n;
        cell.className = 'eng-cell-active';
        cell.style.cssText = `
          width: ${isWide ? '144px' : '68px'};
          height: 68px;
          background: #141424;
          border: 3px solid #44475a;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
          font-weight: bold;
          color: #6272a4;
          cursor: pointer;
          transition: all 0.15s ease;
          font-family: monospace;
        `;
        cell.textContent = n;
        cell.addEventListener('click', () => onCellClick(n, cell));
        cellEls[n] = cell;
        rowDiv.appendChild(cell);
      });
      grid.appendChild(rowDiv);
    });
    return grid;
  }

  function onCellClick(n, cell) {
    if (done) return;
    
    if (n === next) {
      // Efek visual klik kotak yang benar
      cell.className = ''; // Matikan kelas hover
      cell.style.background = '#1a5a1a';
      cell.style.borderColor = '#50fa7b';
      cell.style.color = '#50fa7b';
      cell.style.cursor = 'default';
      cell.style.boxShadow = '0 0 15px rgba(80, 250, 123, 0.2)';
      cell.style.animation = 'engPop 0.15s ease-out';
      
      next++;
      msgEl.textContent = '';
      
      if (next > 8) {
        finish(true);
      } else {
        nextEl.textContent = next;
      }
    } else {
      // Efek visual kesalahan urutan klik
      msgEl.innerHTML = `<span style="color: #ff5555; font-weight: bold;">❌ Salah langkah! Harusnya kotak ${next}! Mengulang...</span>`;
      sfxFail();
      
      // Kunci sementara semua input grid agar tidak spamming saat animasi reset
      done = true; 
      
      setTimeout(() => {
        if (timeLeft <= 0) return; // Jika waktu keburu habis, biarkan fungsi tick mengambil alih
        done = false;
        next = 1;
        nextEl.textContent = 1;
        msgEl.textContent = '';
        resetCells();
      }, 850);
    }
  }

  function resetCells() {
    Object.values(cellEls).forEach(c => {
      c.className = 'eng-cell-active';
      c.style.background = '#141424';
      c.style.borderColor = '#44475a';
      c.style.color = '#6272a4';
      c.style.cursor = 'pointer';
      c.style.boxShadow = 'none';
      c.style.animation = 'none';
    });
  }

  function finish(win) {
    done = true;
    clearInterval(ticker);

    if (win) {
      msgEl.innerHTML = '<span style="color: #50fa7b; font-weight: bold; text-shadow: 0 0 10px rgba(80,250,123,0.2)">🎉 Selesai! Mika melompat kegirangan karena kamu lincah!</span>';
      sfxSuccess();
      
      // Bekukan grid
      Object.values(cellEls).forEach(c => c.className = '');

      setTimeout(() => {
        cleanupAndExit();
        gameState.affectionPoints += 20;
        gameState.engklekWon = true;
        updateHUD(true);
        switchState(GAME_STATES.EKSPLORASI_2);
      }, 2200);

    } else {
      failCount++;
      sfxFail();

      // Nonaktifkan interaktivitas hover grid saat kalah
      Object.values(cellEls).forEach(c => c.className = '');

      if (failCount >= 3) {
        msgEl.innerHTML = `
          <div style="text-align: center; margin-top: 10px;">
            <p style="color: #ffb86c; margin-bottom: 14px; font-weight: bold;">⌛ Waktu habis! Kaki kamu kram ya? Mau lanjut atau ulangi?</p>
            <button id="eng-skip" style="padding: 12px 28px; border-radius: 20px; background: #212230; color: #6272a4; border: 1px solid #44475a; font-size: .88rem; font-weight: 600; cursor: pointer; margin-right: 12px; transition: all 0.2s;">Lewati (Tanpa Poin)</button>
            <button id="eng-retry" style="padding: 12px 28px; border-radius: 20px; background: #ff79c6; color: #0a0a0f; border: none; font-size: .88rem; font-weight: 700; cursor: pointer; transition: transform 0.2s; box-shadow: 0 4px 12px rgba(255,121,198,0.2);">Coba Lagi!</button>
          </div>`;

        const skipBtn = document.getElementById('eng-skip');
        const retryBtn = document.getElementById('eng-retry');

        skipBtn.addEventListener('mouseenter', () => { skipBtn.style.background = '#282a36'; skipBtn.style.color = '#fff'; });
        skipBtn.addEventListener('mouseleave', () => { skipBtn.style.background = '#212230'; skipBtn.style.color = '#6272a4'; });
        retryBtn.addEventListener('mouseenter', () => { retryBtn.style.transform = 'scale(1.05)'; });
        retryBtn.addEventListener('mouseleave', () => { retryBtn.style.transform = 'scale(1)'; });

        skipBtn.addEventListener('click', () => {
          cleanupAndExit();
          gameState.engklekWon = false;
          switchState(GAME_STATES.EKSPLORASI_2);
        });

        retryBtn.addEventListener('click', () => {
          failCount = 0;
          restartGameEngine();
        });

      } else {
        const remaining = 3 - failCount;
        msgEl.innerHTML = `<span style="color: #ffb86c; font-weight: bold;">⌛ Waktu habis! Yuk coba lagi! <span style="color: #6272a4; font-size: .85rem;">(Sisa ${remaining}× kesempatan)</span></span>`;
        
        setTimeout(() => {
          restartGameEngine();
        }, 2200);
      }
    }
  }

  function restartGameEngine() {
    clearInterval(ticker);
    done = false;
    next = 1;
    timeLeft = 15; // Set ulang kembali ke 15 detik
    timerEl.textContent = timeLeft;
    timerEl.style.color = '#ffdd44';
    timerEl.style.animation = 'none';
    nextEl.textContent = 1;
    msgEl.textContent = '';
    resetCells();
    ticker = setInterval(tick, 1000);
  }

  function tick() {
    if (done) return;
    timeLeft--;
    timerEl.textContent = timeLeft;
    
    // Indikator visual perubahan urgensi warna detak timer
    if (timeLeft <= 5) {
      timerEl.style.color = '#ff5555';
      timerEl.style.animation = 'none';
      void timerEl.offsetWidth; // Trigger reflow untuk me-restart animasi CSS
      timerEl.style.animation = 'engBlink 0.5s infinite';
    } else if (timeLeft <= 10) {
      timerEl.style.color = '#ffb86c';
      timerEl.style.animation = 'none';
    } else {
      timerEl.style.color = '#ffdd44';
      timerEl.style.animation = 'none';
    }
    
    if (timeLeft <= 0) finish(false);
  }

  function cleanupAndExit() {
    if (ui.parentNode) document.body.removeChild(ui);
    const injectedStyle = document.getElementById('engklek-styles');
    if (injectedStyle) injectedStyle.parentNode.removeChild(injectedStyle);
  }

  // Render Struktur Dasar UI Game
  ui.innerHTML = `
    <h2 style="font-size: 1.8rem; color: #ff79c6; margin: 0 0 6px 0; letter-spacing: 1px;">🎮 Arena Engklek</h2>
    <p style="color: #a4a4c1; margin: 0 0 12px 0; font-size: .9rem;">Injak kotak angka secara berurutan: <b style="color: #ff79c6">1 ──> 8</b></p>
    
    <div style="background: #111122; border: 1px solid #282a36; border-radius: 12px; padding: 10px 30px; display: flex; gap: 24px; margin-bottom: 16px; font-weight: 600;">
      <div style="color: #ffdd44; font-size: 0.95rem;">Waktu: <span id="eng-timer" style="font-family: monospace; font-size: 1.1rem;">15</span>s</div>
      <div style="color: #8be9fd; font-size: 0.95rem;">Target Kotak: <span id="eng-next" style="color: #ff79c6; font-family: monospace; font-size: 1.15rem;">1</span></div>
    </div>
    
    <div id="eng-grid" style="padding: 10px;"></div>
    <div id="eng-msg" style="margin-top: 10px; font-size: .95rem; min-height: 24px; text-align: center;"></div>
  `;
  document.body.appendChild(ui);

  const timerEl = document.getElementById('eng-timer');
  const nextEl = document.getElementById('eng-next');
  const msgEl = document.getElementById('eng-msg');
  document.getElementById('eng-grid').appendChild(buildGrid());

  let ticker = setInterval(tick, 1000);
}