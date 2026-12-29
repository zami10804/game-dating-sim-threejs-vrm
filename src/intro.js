// src/intro.js — Layar intro "Surat dari M" (setelah cutscene / saat Lanjutkan)
// ─────────────────────────────────────────────────────────────────────────────
// Latarnya adegan 3D (src/title-scene.js): surat di meja untuk cerita baru, ruang
// kelas untuk "Lanjutkan", jendela sore untuk Jalan-jalan. Warna, huruf & tombol
// utama (.cta) memakai gaya pembuka yang sama di index.html.
import { requestLock } from './player.js';
import { getCheckpoint, getPlayCount } from './save.js';
import { session } from './session.js';
import { L } from './i18n.js';
import { TOUCH } from './device.js';
import { canWalkWithMika } from './album.js';
import { setOpeningShot } from './title-scene.js';

if (!document.getElementById('intro-styles')) {
  const s = document.createElement('style');
  s.id = 'intro-styles';
  s.textContent = `
    #intro-screen {
      position: fixed; inset: 0; z-index: 500; overflow-y: auto; opacity: 0; transition: opacity .8s ease;
      font-family: 'Segoe UI', system-ui, sans-serif; color: var(--cream);
    }
    #intro-screen.show { opacity: 1; }
    #intro-screen .in-shade {
      position: fixed; inset: 0; pointer-events: none; transition: background-color .28s ease;
      background-image:
        linear-gradient(90deg, rgba(var(--night),.95) 0%, rgba(var(--night),.88) 30%, rgba(var(--night),.5) 52%, rgba(var(--night),.06) 74%),
        linear-gradient(0deg, rgba(var(--night),.5) 0%, rgba(var(--night),0) 30%);
    }
    /* Pemain mulai di tempat lain: tutup dulu, baru buka ke permainan */
    #intro-screen.close .in-shade { background-color: rgb(var(--night)); }
    /* Teksnya menyingkir lebih dulu supaya tidak menumpuk dengan kartu babak */
    #intro-screen .in-col { transition: opacity .2s ease; }
    #intro-screen.going .in-col { opacity: 0; }
    #intro-screen .in-col {
      position: relative; min-height: 100%; width: min(540px, calc(100vw - 56px)); margin-left: clamp(28px, 6.4vw, 136px);
      display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 32px 0;
    }
    #intro-screen .in-col > * { animation: tsIn .8s cubic-bezier(.2,.75,.25,1) both; }
    #intro-screen .in-col > :nth-child(2) { animation-delay: .08s; }
    #intro-screen .in-col > :nth-child(n+3) { animation-delay: .16s; }
    #intro-screen .in-col > :nth-child(n+5) { animation-delay: .26s; }
    #intro-screen .in-school { font-size: .92rem; font-weight: 600; color: rgba(255,243,230,.78); }
    #intro-screen h1 { font: 400 clamp(2.9rem, min(6.4vw, 11vh), 5.6rem)/1.02 var(--display); margin: 10px 0 8px -.03em; text-shadow: 0 4px 30px rgba(0,0,0,.35); }
    #intro-screen h1 b { font-weight: 400; color: #ff9ad5; }
    #intro-screen .in-when { font: italic 400 1.16rem/1.4 var(--letter); color: var(--gold); }
    #intro-screen .in-ng { margin-top: 10px; font-size: .9rem; line-height: 1.5; color: #d9bdfb; }
    #intro-screen .in-story { margin-top: clamp(14px, 3vh, 28px); font-size: 1.04rem; line-height: 1.75; color: rgba(255,247,240,.92); }
    #intro-screen .in-story b { font-weight: 600; color: #ff9ad5; }
    #intro-screen .in-story b.cat { color: #ffc27a; }
    #intro-screen .in-story b.you { color: #fff; }
    #intro-screen .in-story em { display: block; margin-top: 8px; font-style: normal; font-size: .92rem; color: rgba(255,243,230,.74); }
    #intro-screen .in-story em.cp { font-size: 1.02rem; font-weight: 600; color: #ffb3dd; }
    #intro-screen .in-cta { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 14px; margin-top: clamp(16px, 3.6vh, 34px); }
    #intro-btn { min-width: 220px; }
    #intro-btn-mika {
      min-height: 54px; padding: 10px 24px; border-radius: 14px; cursor: pointer; font: 600 1rem/1.2 'Segoe UI', system-ui, sans-serif;
      color: #ffc2e4; background: rgba(var(--night),.4); border: 1.5px solid rgba(255,121,198,.6); transition: background .16s ease, color .16s ease, border-color .16s ease;
    }
    #intro-btn-mika:hover { color: #fff; border-color: var(--pink); background: rgba(255,121,198,.2); }
    #intro-screen .in-note { margin-top: 10px; font-size: .88rem; line-height: 1.5; color: rgba(255,243,230,.74); }
    #intro-screen .in-keys {
      display: flex; flex-wrap: wrap; gap: 10px 20px; margin-top: clamp(18px, 4vh, 38px); padding-top: clamp(12px, 2.4vh, 20px);
      border-top: 1px solid rgba(255,243,230,.16); font-size: .86rem; line-height: 1.4; color: rgba(255,243,230,.84);
    }
    #intro-screen .in-keys span { display: inline-flex; align-items: center; gap: 8px; }
    #intro-screen kbd {
      display: inline-block; min-width: 26px; padding: 3px 8px; border-radius: 6px; text-align: center;
      font: 700 .8rem/1.4 ui-monospace, Consolas, monospace; color: #1b0c1e; background: #fff3e6; box-shadow: inset 0 -2px 0 #d9c3b4;
    }
    #intro-screen .in-phones { margin-top: 14px; font-size: .82rem; color: rgba(255,243,230,.68); }
    @media (min-width: 1500px) and (min-height: 860px) {
      #intro-screen .in-col { width: 680px; }
      #intro-screen .in-school { font-size: 1.12rem; }
      #intro-screen .in-when { font-size: 1.5rem; }
      #intro-screen .in-ng { font-size: 1.1rem; }
      #intro-screen .in-story { font-size: 1.3rem; }
      #intro-screen .in-story em, #intro-screen .in-note { font-size: 1.12rem; }
      #intro-btn, #intro-btn-mika { min-height: 66px; padding: 12px 34px; font-size: 1.26rem; border-radius: 16px; }
      #intro-screen .in-keys { gap: 14px 24px; font-size: 1.04rem; }
      #intro-screen kbd { font-size: .94rem; }
      #intro-screen .in-phones { font-size: 1rem; }
    }
    @media (max-height: 560px) {
      #intro-screen .in-col { width: min(500px, 66vw); margin-left: max(26px, env(safe-area-inset-left)); padding: 10px 0; }
      #intro-screen .in-school { font-size: .74rem; }
      #intro-screen h1 { margin: 4px 0 2px; font-size: clamp(1.9rem, 10.5vh, 3rem); }
      #intro-screen .in-when { font-size: .92rem; }
      #intro-screen .in-ng, #intro-screen .in-note { margin-top: 4px; font-size: .76rem; }
      #intro-screen .in-story { margin-top: 7px; font-size: .86rem; line-height: 1.5; }
      #intro-screen .in-story em { margin-top: 3px; font-size: .78rem; }
      #intro-screen .in-cta { margin-top: 10px; }
      #intro-btn, #intro-btn-mika { min-height: 44px; }
      #intro-screen .in-keys { gap: 4px 14px; margin-top: 10px; padding-top: 8px; font-size: .74rem; }
      #intro-screen .in-phones { margin-top: 6px; font-size: .72rem; }
    }
    @media (max-height: 380px) { #intro-screen .in-phones { display: none; } }
    @media (max-aspect-ratio: 4/5) {
      #intro-screen .in-shade { background-image: linear-gradient(0deg, rgba(var(--night),.97) 0%, rgba(var(--night),.92) 52%, rgba(var(--night),.4) 76%, rgba(var(--night),.1) 100%); }
      #intro-screen .in-col { margin-left: 28px; justify-content: flex-end; }
    }
    @media (prefers-reduced-motion: reduce) { #intro-screen .in-col > * { animation: none; } }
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
  if (free) setOpeningShot('judul', 0, withMika ? 'jendela' : 'tidak');
  else if (cont) setOpeningShot('kelas', 0);
  else setOpeningShot('surat', 0); // sudah di sini bila cutscene diputar

  const story = free
    ? L(`Sore ini sekolah sudah sepi. Pintu-pintu kelas dibiarkan terbuka, angin sore masuk lewat jendela,
       dan <b class="cat">Oyen</b> tidur di bangku teras.
       <em>Tidak ada surat, tidak ada jam yang mengejar — jalan-jalan saja.</em>`,
      `The school is empty this afternoon. The classroom doors are left open, the breeze drifts in through the windows,
       and <b class="cat">Oyen</b> is napping on the veranda bench.
       <em>No letter, no clock chasing you — just take a walk.</em>`)
    : cont
    ? `${L('Kamu kembali ke hari terakhir itu.', 'You return to that last day.')}<em class="cp">${cont.label}</em>`
    : L(`Di mejamu tergeletak sebuah catatan, ditandatangani satu huruf: <b>M</b>.
       Kamu, <b class="you">Cuking</b>, punya waktu sampai bel terakhir pukul 15.00
       untuk mencari tahu siapa dia — dan apa yang ingin ia tunjukkan.
       <em>Setiap jawabanmu akan menentukan akhir cerita.</em>`,
      `On your desk lies a note, signed with a single letter: <b>M</b>.
       You, <b class="you">Cuking</b>, have until the final bell at 3 PM
       to find out who they are — and what they want to show you.
       <em>Every answer you give shapes the ending.</em>`);

  const key = (k, id, en) => `<span>${k.split('+').map(x => `<kbd>${x}</kbd>`).join('')} ${L(id, en)}</span>`;
  const keys = TOUCH ? `
        <span>🕹️ ${L('Joystick kiri: jalan', 'Left joystick: walk')}</span>
        <span>🏃 ${L('Lari (ketuk / tahan)', 'Run (tap / hold)')}</span>
        <span>👆 ${L('Geser layar: melihat', 'Drag the screen: look')}</span>
        <span>✋ ${L('Interaksi', 'Interact')}</span>
        <span>☰ ${L('Riwayat', 'Log')}</span>
        <span>🎥 ${L('Kamera', 'Camera')}</span>
        <span>⏸ ${L('Jeda', 'Pause')}</span>`
    : key('W A S D', 'Jalan', 'Walk') + key('Shift', 'Lari (tahan)', 'Run (hold)') + key('E', 'Interaksi / Lanjut', 'Interact / Next')
      + key('V', 'Kamera', 'Camera') + key('Q', 'Kembali', 'Back') + key('L', 'Riwayat', 'Log') + key('A+S', 'Auto / Skip', 'Auto / Skip') + key('ESC', 'Jeda', 'Pause');

  const intro = document.createElement('div');
  intro.id = 'intro-screen';
  intro.innerHTML = `
    <div class="in-shade"></div>
    <div class="in-col">
      <p class="in-school">${L('S.M.A. Cahaya Bangsa — Kelas XI-B', 'Cahaya Bangsa High School — Class XI-B')}</p>
      <h1>${L('Surat dari', 'Letter from')} <b>M</b></h1>
      <p class="in-when">${L('hari terakhir sebelum kenaikan kelas', 'the last day before the school year ends')}</p>
      ${plays && !cont ? `<p class="in-ng">${L(`Hari ke-${plays + 1}. Entah kenapa, semuanya terasa familier...`, `Day ${plays + 1}. Somehow, everything feels familiar...`)}</p>` : ''}
      <p class="in-story">${story}</p>
      <div class="in-cta">
        <button id="intro-btn" class="cta">${free ? L('Mulai Jalan-jalan', 'Start Walking') : cont ? L('Lanjutkan Cerita', 'Continue Story') : L('Mulai Cerita', 'Start Story')}</button>
        ${withMika ? `<button id="intro-btn-mika">${L('Jalan-jalan bersama Mika', 'Walk with Mika')}</button>` : ''}
      </div>
      ${withMika ? `<p class="in-note">${L('Potret Mika di enam tempat untuk Album Kenaikan Kelas.', 'Photograph Mika at six places for the Year-End Album.')}</p>` : ''}
      <div class="in-keys">${keys}</div>
      <p class="in-phones">🎧 ${L('Gunakan headphone untuk pengalaman terbaik', 'Use headphones for the best experience')}</p>
    </div>
  `;
  document.body.appendChild(intro);
  void intro.offsetWidth; // mulai transisi dari keadaan tersembunyi
  intro.classList.add('show');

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
    intro.style.pointerEvents = 'none';
    intro.classList.add('going');
    const wait = free || cont ? 380 : 0;
    if (wait) intro.classList.add('close');
    setTimeout(() => intro.classList.remove('show'), wait);
    setTimeout(() => intro.remove(), wait + 800);
  };
  btn.addEventListener('click', () => go(false), { once: true });
  if (btnMika) btnMika.addEventListener('click', () => go(true), { once: true });
}
