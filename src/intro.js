// src/intro.js — Layar intro "Surat dari M" (setelah cutscene / saat Lanjutkan)
// ─────────────────────────────────────────────────────────────────────────────
import { requestLock } from './player.js';
import { getCheckpoint, getPlayCount } from './save.js';
import { session } from './session.js';
import { L } from './i18n.js';
import { TOUCH } from './device.js';
import { canWalkWithMika } from './album.js';

if (!document.getElementById('intro-styles')) {
  const s = document.createElement('style');
  s.id = 'intro-styles';
  s.textContent = `
    @keyframes introFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
    @keyframes titleGlow {
      0%, 100% { text-shadow: 0 0 20px rgba(255,121,198,0.2); }
      50% { text-shadow: 0 0 35px rgba(255,121,198,0.6), 0 0 10px rgba(255,121,198,0.3); }
    }
    .kbd-custom {
      background: #141424; padding: 4px 10px; border-radius: 6px; border: 1px solid #282a36;
      font-family: monospace; color: #ff79c6; box-shadow: 0 2px 0 #000;
    }
    #intro-btn { transition: transform .3s cubic-bezier(0.175, 0.885, 0.32, 1.275), box-shadow .3s; }
    #intro-btn:hover { transform: scale(1.05) translateY(-2px); box-shadow: 0 12px 38px rgba(255,121,198,.5) !important; }
    #intro-screen { overflow-y: auto; }
    @media (max-height: 560px) {
      #intro-screen { padding: 16px !important; justify-content: flex-start !important; }
      #intro-screen h1 { font-size: 2.1rem !important; }
      #intro-screen p, #intro-screen div { margin-bottom: 12px !important; line-height: 1.6 !important; }
      #intro-btn { padding: 12px 40px !important; }
    }
  `;
  document.head.appendChild(s);
}

/**
 * Tampilkan layar intro. Klik tombolnya meminta pointer lock — event 'lock'
 * (main.js) lalu memulai Babak 1 atau memulihkan checkpoint.
 */
export function showIntroScreen() {
  const free = session.freeRoam; // Jalan-jalan Sore
  const withMika = free && canWalkWithMika();
  const cont = !free && session.continueRun && getCheckpoint();
  const plays = free ? 0 : getPlayCount();
  const intro = document.createElement('div');
  intro.id = 'intro-screen';
  intro.style.cssText = [
    'position:fixed;inset:0;',
    'background: radial-gradient(circle at center, #10101a 0%, #050508 100%);',
    'display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'z-index:500;color:white;font-family:"Segoe UI",-apple-system,sans-serif;',
    'text-align:center;padding:40px;box-sizing:border-box;opacity:0;',
    'transition:opacity .8s cubic-bezier(0.4, 0, 0.2, 1);',
  ].join('');

  const story = free
    ? L(`Sore ini sekolah sudah sepi. Pintu-pintu kelas dibiarkan terbuka, angin sore masuk lewat jendela,
       dan <b style="color:#ffb86c; font-weight:600;">Oyen</b> tidur di bangku teras.<br>
       <span style="display:block; margin-top:10px; color:#8b8ba7; font-size:.85rem;">
         Tidak ada surat, tidak ada jam yang mengejar — jalan-jalan saja.
       </span>`, `The school is empty this afternoon. The classroom doors are left open, the breeze drifts in through the windows,
       and <b style="color:#ffb86c; font-weight:600;">Oyen</b> is napping on the veranda bench.<br>
       <span style="display:block; margin-top:10px; color:#8b8ba7; font-size:.85rem;">
         No letter, no clock chasing you — just take a walk.
       </span>`)
    : cont
    ? `${L('Kamu kembali ke hari terakhir itu.', 'You return to that last day.')}<br>
       <span style="display:block;margin-top:12px;color:#ff9ad5;font-weight:600;letter-spacing:1px;">↻ ${cont.label}</span>`
    : L(`Di mejamu tergeletak sebuah catatan, ditandatangani satu huruf:
       <b style="color:#ff79c6; font-weight:600;">M</b>.<br>
       Kamu, <b style="color:#fff; font-weight:600;">Cuking</b>, punya waktu sampai bel terakhir pukul 15.00
       untuk mencari tahu siapa dia —<br>dan apa yang ingin ia tunjukkan.
       <span style="display:block; margin-top:10px; color:#8b8ba7; font-size:.85rem;">
         Setiap jawabanmu akan menentukan akhir cerita.
       </span>`, `On your desk lies a note, signed with a single letter:
       <b style="color:#ff79c6; font-weight:600;">M</b>.<br>
       You, <b style="color:#fff; font-weight:600;">Cuking</b>, have until the final bell at 3 PM
       to find out who they are —<br>and what they want to show you.
       <span style="display:block; margin-top:10px; color:#8b8ba7; font-size:.85rem;">
         Every answer you give shapes the ending.
       </span>`);

  const keys = TOUCH ? `
        <span>🕹️ ${L('Joystick kiri: jalan — dorong ke tepi untuk lari', 'Left joystick: walk — push to the edge to run')}</span>
        <span>👆 ${L('Geser layar kanan: melihat', 'Drag the right side: look')}</span>
        <span>✋ ${L('Interaksi', 'Interact')}</span>
        <span>☰ ${L('Riwayat', 'Log')}</span>
        <span>🎥 ${L('Kamera', 'Camera')}</span>
        <span>⏸ ${L('Jeda', 'Pause')}</span>` : `
        <span><kbd class="kbd-custom">W A S D</kbd> ${L('Jalan', 'Walk')}</span>
        <span><kbd class="kbd-custom">Shift</kbd> ${L('Lari (tahan)', 'Run (hold)')}</span>
        <span><kbd class="kbd-custom">E</kbd> ${L('Interaksi / Lanjut', 'Interact / Next')}</span>
        <span><kbd class="kbd-custom">V</kbd> ${L('Kamera', 'Camera')}</span>
        <span><kbd class="kbd-custom">Q</kbd> ${L('Kembali', 'Back')}</span>
        <span><kbd class="kbd-custom">L</kbd> ${L('Riwayat', 'Log')}</span>
        <span><kbd class="kbd-custom">A</kbd>/<kbd class="kbd-custom">S</kbd> Auto/Skip</span>
        <span><kbd class="kbd-custom">ESC</kbd> ${L('Jeda', 'Pause')}</span>`;

  intro.innerHTML = `
    <div style="max-width:680px; animation: introFloat 5s ease-in-out infinite;">
      <p style="color:#6272a4; font-size:.75rem; letter-spacing:5px; margin-bottom:24px; text-transform:uppercase; font-weight:600;">
        ${L('S.M.A. Cahaya Bangsa — Kelas XI-B', 'Cahaya Bangsa High School — Class XI-B')}
      </p>
      <h1 style="font-size:3.2rem; font-weight:300; letter-spacing:4px; margin:0 0 8px; animation: titleGlow 4s ease-in-out infinite;">
        ${L('Surat dari', 'Letter from')} <span style="color:#ff79c6; font-weight:700;">M</span>
      </h1>
      <p style="color:#6272a4; font-size:.85rem; letter-spacing:1px; margin-bottom:${plays && !cont ? 14 : 40}px; font-style: italic;">
        ${L('hari terakhir sebelum kenaikan kelas', 'the last day before the school year ends')}
      </p>
      ${plays && !cont ? `
      <p style="color:#bd93f9; font-size:.8rem; letter-spacing:1px; margin-bottom:34px;">
        ✦ ${L(`Hari ke-${plays + 1}. Entah kenapa, semuanya terasa familier...`, `Day ${plays + 1}. Somehow, everything feels familiar...`)}
      </p>` : ''}
      <div style="width:60px; height:1px; background:rgba(255,121,198,0.3); margin:0 auto 32px;"></div>
      <p style="color:#b9b9d6; font-size:.95rem; line-height:2; margin-bottom:40px; letter-spacing:0.3px;">${story}</p>

      <div style="display:flex; gap:18px; justify-content:center; margin-bottom:40px; font-size:.8rem; color:#6272a4; flex-wrap:wrap;">
        ${keys}
      </div>

      <button id="intro-btn" style="
        padding:16px 58px; border-radius:30px; background:#ff79c6; color:#06060a;
        border:none; font-size:1.05rem; font-weight:700; cursor:pointer; letter-spacing:1.5px;
        box-shadow:0 8px 32px rgba(255,121,198,.25); text-transform: uppercase;">
        ${free ? L('Mulai Jalan-jalan', 'Start Walking') : cont ? L('Lanjutkan Cerita', 'Continue Story') : L('Mulai Cerita', 'Start Story')}
      </button>
      ${withMika ? `<div style="margin-top:14px;">
        <button id="intro-btn-mika" style="padding:11px 30px; border-radius:30px; background:transparent; color:#ff9ad5;
          border:1.5px solid rgba(255,121,198,.6); font-size:.92rem; font-weight:700; cursor:pointer; letter-spacing:1px;">
          💗 ${L('Jalan-jalan bersama Mika', 'Walk with Mika')}
        </button>
        <p style="margin:10px 0 0; color:#8b8ba7; font-size:.78rem;">📒 ${L('Potret Mika di enam tempat untuk Album Kenaikan Kelas.', 'Photograph Mika at six places for the Year-End Album.')}</p>
      </div>` : ''}
      <p style="margin-top:24px; color:#44475a; font-size:.75rem; letter-spacing:0.5px;">
        🎧 ${L('Gunakan headphone untuk pengalaman terbaik', 'Use headphones for the best experience')}
      </p>
    </div>
  `;
  document.body.appendChild(intro);
  requestAnimationFrame(() => { intro.style.opacity = '1'; });

  const btn = intro.querySelector('#intro-btn');
  const btnMika = intro.querySelector('#intro-btn-mika');
  const go = mika => {
    if (session.introDone) return;
    session.introDone = true;
    session.walkWithMika = !!mika;
    btn.disabled = true;
    if (btnMika) btnMika.disabled = true;
    // Pointer lock HARUS diminta langsung di dalam handler klik (butuh user activation)
    requestLock();
    intro.style.opacity = '0';
    intro.style.pointerEvents = 'none';
    setTimeout(() => intro.remove(), 800);
  };
  btn.addEventListener('click', () => go(false), { once: true });
  if (btnMika) btnMika.addEventListener('click', () => go(true), { once: true });
}
