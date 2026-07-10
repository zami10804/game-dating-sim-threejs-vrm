// src/minigame-gembok.js — Minigame 4: Gembok (Number Padlock)
// Tebak kode 4 digit, petunjuk posisi & angka benar
// Jawaban: 4-1-8-2
import { sfxSuccess, sfxFail, sfxDialTick } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { updateHUD } from './ui.js';

export function startGembokMinigame(controls, switchState) {
  // Lepas kunci mouse agar bisa berinteraksi dengan UI minigame
  controls.unlock();

  const SECRET = [4, 1, 8, 2];
  let dials = [0, 0, 0, 0];
  let attempts = 6;
  let isProcessing = false; // Mencegah double click / spam input saat transisi keluar

  const ui = document.createElement('div');
  ui.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(10, 10, 20, 0.93);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 200;
    color: white;
    font-family: 'Segoe UI', sans-serif;
    gap: 16px;
    box-sizing: border-box;
    padding: 20px;
  `;

  function dialHTML(i) {
    return `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
      <button data-i="${i}" data-d="up" class="dial-btn" style="padding: 10px 20px; border-radius: 8px; background: #22223b; color: white; border: 1px solid #4a4a6a; font-size: 1.1rem; cursor: pointer; transition: all 0.2s;">▲</button>
      <div id="d${i}" style="width: 64px; height: 64px; background: #0c0c16; border: 3px solid #ff79c6; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 2.2rem; font-weight: bold; color: #ff79c6; box-shadow: 0 0 15px rgba(255, 121, 198, 0.2); font-family: monospace;">0</div>
      <button data-i="${i}" data-d="down" class="dial-btn" style="padding: 10px 20px; border-radius: 8px; background: #22223b; color: white; border: 1px solid #4a4a6a; font-size: 1.1rem; cursor: pointer; transition: all 0.2s;">▼</button>
    </div>`;
  }

  ui.innerHTML = `
    <div style="text-align: center; margin-bottom: 10px;">
      <h2 style="font-size: 1.8rem; color: #ff79c6; margin: 0 0 8px 0; letter-spacing: 1px;">🔒 Gembok Misterius</h2>
      <p style="color: #a4a4c1; font-size: .9rem; text-align: center; max-width: 400px; line-height: 1.5; margin: 0 auto;">
        Petunjuk Mika: <br><i style="color: #ffb86c;">"Bulan kita kenal, minggu kita main, hari kita ngobrol, jam kita ketemu"</i>
      </p>
    </div>
    
    <div style="display: flex; gap: 16px; margin: 10px 0;">
      ${[0, 1, 2, 3].map(dialHTML).join('')}
    </div>
    
    <button id="gem-check" style="margin-top: 12px; padding: 14px 40px; border-radius: 25px; background: #ff79c6; color: #0a0a0f; border: none; font-size: 1.05rem; font-weight: 700; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s; box-shadow: 0 5px 15px rgba(255,121,198,0.3);">Coba Buka</button>
    
    <div id="gem-msg" style="font-size: .98rem; min-height: 24px; text-align: center; font-weight: 600; letter-spacing: 0.5px;"></div>
    
    <div style="font-size: .9rem; color: #6272a4; font-weight: 600;">
      Sisa percobaan: <span id="gem-att" style="color: #ffb86c; font-size: 1.1rem; font-family: monospace;">${attempts}</span>
    </div>
  `;
  document.body.appendChild(ui);

  // Mengatur interaksi hover tombol secara dinamis
  ui.querySelectorAll('.dial-btn').forEach(btn => {
    btn.addEventListener('mouseenter', () => { if(!isProcessing) btn.style.background = '#3a3a5e'; });
    btn.addEventListener('mouseleave', () => { btn.style.background = '#22223b'; });
  });

  const checkBtn = ui.querySelector('#gem-check');
  checkBtn.addEventListener('mouseenter', () => { if(!isProcessing) checkBtn.style.transform = 'scale(1.05)'; });
  checkBtn.addEventListener('mouseleave', () => { checkBtn.style.transform = 'scale(1)'; });

  function renderDials() {
    for (let i = 0; i < 4; i++) {
      document.getElementById(`d${i}`).textContent = dials[i];
    }
  }
  renderDials();

  // Event listener tombol dial angka (naik/turun)
  ui.querySelectorAll('button[data-i]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (isProcessing) return;
      const i = parseInt(btn.dataset.i);
      dials[i] = btn.dataset.d === 'up' ? (dials[i] + 1) % 10 : (dials[i] + 9) % 10;
      sfxDialTick();
      renderDials();
    });
  });

  // Event listener cek kombinasi gembok
  checkBtn.addEventListener('click', () => {
    if (isProcessing) return;

    const msgEl = document.getElementById('gem-msg');
    const attEl = document.getElementById('gem-att');

    // Algoritma Mastermind yang akurat (Pengecekan posisi benar vs salah posisi)
    let posOk = 0; // Angka benar & posisi benar (Bulls)
    let numOk = 0; // Angka benar tapi salah posisi (Cows)

    let secretUsed = [false, false, false, false];
    let dialUsed = [false, false, false, false];

    // Tahap 1: Cek kecocokan posisi tepat
    for (let i = 0; i < 4; i++) {
      if (dials[i] === SECRET[i]) {
        posOk++;
        secretUsed[i] = true;
        dialUsed[i] = true;
      }
    }

    // Tahap 2: Cek keberadaan angka di posisi lain
    for (let i = 0; i < 4; i++) {
      if (!dialUsed[i]) {
        for (let j = 0; j < 4; j++) {
          if (!secretUsed[j] && dials[i] === SECRET[j]) {
            numOk++;
            secretUsed[j] = true;
            break;
          }
        }
      }
    }

    // Evaluasi Jawaban
    if (posOk === 4) {
      isProcessing = true;
      sfxSuccess();
      msgEl.innerHTML = '<span style="color: #50fa7b; text-shadow: 0 0 10px rgba(80,250,123,0.3)">🔓 Terbuka! Mika berteriak kegirangan!</span>';
      
      setTimeout(() => {
        document.body.removeChild(ui);
        gameState.affectionPoints += 20;
        gameState.gembokWon = true;   // Flag WIN → dialog labirin versi kemenangan
        updateHUD();
        switchState(GAME_STATES.MINIGAME_5_LABIRIN);
        // controls.lock() DIHAPUS — switchState memicu startDialogSequence yang
        // sengaja unlock controls. Memanggil lock() di sini langsung menimpa unlock tsb.
      }, 2000);

    } else {
      attempts--;
      attEl.textContent = attempts;

      if (attempts <= 0) {
        isProcessing = true;
        sfxFail();
        msgEl.innerHTML = `<span style="color: #ff5555;">😔 Habis! Jawabannya adalah 4-1-8-2. Mika membantumu membukanya!</span>`;
        
        setTimeout(() => {
          document.body.removeChild(ui);
          gameState.gembokWon = false;  // Flag FAIL → dialog labirin versi Mika bantu buka
          switchState(GAME_STATES.MINIGAME_5_LABIRIN);
          // controls.lock() DIHAPUS — alasan sama seperti win path di atas.
        }, 3000);

      } else {
        sfxFail();
        msgEl.innerHTML = `<span style="color: #ffb86c;">🔍 ${posOk} posisi benar, ${numOk} angka benar (salah posisi)</span>`;
        
        // Efek getar kecil pada teks saat tebakan salah
        msgEl.style.animation = 'none';
        setTimeout(() => { msgEl.style.animation = 'blink 0.1s 2'; }, 10);
      }
    }
  });
}