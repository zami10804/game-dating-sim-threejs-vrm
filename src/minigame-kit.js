// src/minigame-kit.js — Bagian bersama keempat minigame
// ─────────────────────────────────────────────────────────────────────────────
//  • Poin afeksi: MENANG +10, KALAH +5 ("kalah pun romantis" — Mika senang kamu
//    mencoba). Diberikan sekali per minigame per permainan.
//  • Tingkat kesulitan (Pengaturan → Permainan): Cerita / Normal / Tantangan.
//    "Minta bantuan Mika" setelah kalah = main lagi dengan aturan Cerita + bantuan.
//  • Panel hasil: menang → Lanjut; kalah → Coba lagi · Minta bantuan Mika · Lewati.
//  • Gaya tampilan bersama (overlay, tombol, panel) & hook tes (window.__mg, dev).
import { gameState } from './state.js';
import { updateHUD, showAffectionGain } from './ui.js';
import { getSettings } from './save.js';
import { L } from './i18n.js';
import { logEvent } from './playlog.js';

export const MINIGAME_AP = { win: 10, lose: 5 };
export const DIFFICULTIES = ['cerita', 'normal', 'tantangan'];

/** Tingkat kesulitan aktif ('cerita' bila pemain meminta bantuan Mika). */
export function getDifficulty(opts = {}) {
  if (opts.helped) return 'cerita';
  const d = getSettings().difficulty;
  return DIFFICULTIES.includes(d) ? d : 'normal';
}
/** Ambil parameter sesuai tingkat kesulitan dari tabel { cerita, normal, tantangan }. */
export function byDifficulty(table, opts = {}) { return table[getDifficulty(opts)]; }

/**
 * Catat hasil minigame cerita & beri poin (sekali per minigame).
 * @returns {number} poin yang diberikan
 */
export function awardMinigame(id, won, opts = {}) {
  logEvent('minigame', { id, menang: !!won, bantuan: !!opts.helped, latihan: !!opts.practice, kesulitan: getDifficulty(opts) });
  if (opts.practice) return 0;
  gameState.minigameResults = gameState.minigameResults || {};
  if (gameState.minigameResults[id]) return 0;
  const ap = won ? MINIGAME_AP.win : MINIGAME_AP.lose;
  gameState.minigameResults[id] = { won: !!won, helped: !!opts.helped, ap };
  gameState.affectionPoints += ap;
  updateHUD(true);
  showAffectionGain(ap);
  return ap;
}

// ── Gaya bersama ─────────────────────────────────────────────────────────
const css = document.createElement('style');
css.textContent = `
  .mg-ov {
    position: fixed; inset: 0; z-index: 200; display: flex; flex-direction: column; align-items: center; justify-content: center;
    background: rgba(8,8,18,.9); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    color: #eeeaf7; font-family: 'Segoe UI', system-ui, sans-serif; user-select: none; -webkit-user-select: none;
    padding: 14px; box-sizing: border-box; overflow-y: auto; gap: 10px;
  }
  .mg-ov h2 { margin: 0; font-size: 1.55rem; color: #ff79c6; letter-spacing: .6px; text-align: center; }
  .mg-ov .mg-sub { margin: 0; color: #a9a6c4; font-size: .88rem; text-align: center; max-width: 560px; line-height: 1.5; }
  .mg-diff { display: inline-block; margin-left: 8px; padding: 2px 9px; border-radius: 99px; font-size: .68rem; font-weight: 700;
    letter-spacing: 1.2px; text-transform: uppercase; vertical-align: middle; border: 1px solid currentColor; }
  .mg-diff.cerita { color: #50fa7b; } .mg-diff.normal { color: #8be9fd; } .mg-diff.tantangan { color: #ffb86c; }
  .mg-btn {
    font: inherit; font-size: .9rem; font-weight: 700; letter-spacing: .3px; cursor: pointer; padding: 11px 22px; border-radius: 99px;
    border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.05); color: #e8e6f3;
    transition: transform .15s, background .15s, border-color .15s; touch-action: manipulation;
  }
  .mg-btn:hover { border-color: #ff79c6; color: #ff9ad5; }
  .mg-btn.primary { background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #170b1b; border: 0; box-shadow: 0 6px 18px rgba(255,121,198,.25); }
  .mg-btn.primary:hover { color: #170b1b; transform: translateY(-1px); filter: brightness(1.06); }
  .mg-btn:disabled { opacity: .4; cursor: default; transform: none; }
  .mg-quit { position: fixed; top: 16px; right: 20px; z-index: 1; padding: 8px 16px; font-size: .82rem; background: rgba(12,11,22,.7); }
  .mg-quit kbd { margin-left: 8px; padding: 1px 6px; border-radius: 5px; font: 600 .68rem ui-monospace, Consolas, monospace; background: rgba(255,255,255,.12); color: #cfcce2; }
  html.touch .mg-quit kbd { display: none; }
  .mg-panel {
    position: fixed; inset: 0; z-index: 260; display: flex; align-items: center; justify-content: center;
    background: rgba(5,5,12,.55); animation: mgIn .25s ease;
  }
  @keyframes mgIn { from { opacity: 0; } to { opacity: 1; } }
  .mg-panel .box {
    width: min(460px, calc(100vw - 28px)); padding: 24px 26px 20px; border-radius: 18px; text-align: center;
    background: linear-gradient(180deg, rgba(28,24,44,.98), rgba(14,12,24,.98)); border: 1px solid rgba(255,255,255,.1);
    box-shadow: 0 24px 70px rgba(0,0,0,.6);
  }
  .mg-panel .ic { font-size: 2.3rem; }
  .mg-panel h3 { margin: 6px 0 6px; font-size: 1.25rem; color: #f3f0fb; }
  .mg-panel p { margin: 0 0 6px; color: #b5b2cc; font-size: .9rem; line-height: 1.55; }
  .mg-panel .ap { color: #ff9ad5; font-weight: 700; font-size: .85rem; }
  .mg-panel .btns { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
  .mg-panel .btns .mg-btn { width: 100%; }
  .mg-panel .btns small { display: block; font-weight: 500; font-size: .72rem; opacity: .75; margin-top: 2px; }
  .mg-mika {
    display: flex; align-items: center; gap: 12px; padding: 8px 14px 8px 8px; border-radius: 16px;
    background: rgba(255,121,198,.08); border: 1px solid rgba(255,121,198,.25); max-width: 520px; min-height: 52px;
  }
  .mg-mika .face { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 1.6rem;
    background: linear-gradient(135deg, #ff79c6, #bd93f9); box-shadow: 0 0 0 2px rgba(255,255,255,.15); transition: transform .2s; }
  .mg-mika .face.pop { transform: scale(1.15); }
  .mg-mika .say { font-size: .9rem; color: #f2e9f7; line-height: 1.45; }
  .mg-mika .say b { color: #ff9ad5; }
`;
document.head.appendChild(css);

export function diffBadge(opts = {}) {
  const d = getDifficulty(opts);
  const label = { cerita: L('Cerita', 'Story'), normal: 'Normal', tantangan: L('Tantangan', 'Challenge') }[d];
  return `<span class="mg-diff ${d}">${opts.helped ? '🤝 ' : ''}${label}</span>`;
}

/** Wajah & ucapan Mika di dalam layar minigame. */
const FACES = { senyum: '😊', senang: '😄', malu: '😳', kesal: '😤', kaget: '😮', sedih: '🥺', netral: '🙂', mikir: '🤔' };
export function mikaBox() {
  const el = document.createElement('div');
  el.className = 'mg-mika';
  el.innerHTML = '<div class="face">😊</div><div class="say"></div>';
  const face = el.querySelector('.face'), say = el.querySelector('.say');
  return {
    el,
    say(text, expr = 'senyum') {
      face.textContent = FACES[expr] || FACES.senyum;
      face.classList.remove('pop'); void face.offsetWidth; face.classList.add('pop');
      say.innerHTML = `<b>Mika:</b> ${text}`;
    },
  };
}

/**
 * Panel hasil minigame.
 * @param {{won:boolean, title:string, detail?:string, practice?:boolean, helped?:boolean,
 *          onRetry:Function, onHelp?:Function, onContinue:(won:boolean)=>void}} o
 */
export function showOutcome(o) {
  const panel = document.createElement('div');
  panel.className = 'mg-panel';
  panel.setAttribute('role', 'dialog');
  const apLine = o.practice ? '' : o.won
    ? `<div class="ap">+${MINIGAME_AP.win} ❤ ${L('poin afeksi', 'affection')}</div>`
    : `<div class="ap">${L(`Lewati tetap dapat +${MINIGAME_AP.lose} ❤ — Mika senang kamu mencoba`, `Skipping still earns +${MINIGAME_AP.lose} ❤ — Mika is glad you tried`)}</div>`;
  let btns;
  if (o.won) {
    btns = `<button class="mg-btn primary" data-o="continue">${o.practice ? L('Selesai', 'Done') : L('Lanjut ▶', 'Continue ▶')}</button>`;
  } else if (o.practice) {
    btns = `<button class="mg-btn primary" data-o="retry">↻ ${L('Coba lagi', 'Try again')}</button>
            <button class="mg-btn" data-o="continue">${L('Keluar', 'Quit')}</button>`;
  } else {
    btns = `<button class="mg-btn primary" data-o="retry">↻ ${L('Coba lagi', 'Try again')}</button>
            ${o.onHelp && !o.helped ? `<button class="mg-btn" data-o="help">🤝 ${L('Minta bantuan Mika', 'Ask Mika for help')}<small>${L('aturan lebih longgar + bantuan', 'easier rules + a helping hand')}</small></button>` : ''}
            <button class="mg-btn" data-o="continue">${L('Lewati ▶', 'Skip ▶')}<small>${L('lanjutkan cerita', 'continue the story')}</small></button>`;
  }
  panel.innerHTML = `<div class="box">
      <div class="ic">${o.won ? '🎉' : '💭'}</div>
      <h3>${o.title}</h3>
      ${o.detail ? `<p>${o.detail}</p>` : ''}
      ${apLine}
      <div class="btns">${btns}</div>
    </div>`;
  document.body.appendChild(panel);
  const close = () => { if (panel.parentNode) panel.parentNode.removeChild(panel); };
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-o]');
    if (!b) return;
    close();
    if (b.dataset.o === 'retry') o.onRetry();
    else if (b.dataset.o === 'help') o.onHelp();
    else o.onContinue(o.won);
  });
  setMgHook({ outcome: o.won ? 'won' : 'lost', choose(k) { const b = panel.querySelector(`[data-o="${k}"]`); if (b) b.click(); return !!b; } }, true);
  return panel;
}

/**
 * Mode Minigame (latihan): tombol "✕ Keluar" + ESC / tombol B gamepad, di posisi yang sama
 * di semua minigame. Saat panel hasil tampil, ESC = tombol Keluar/Selesai di panel itu.
 * Di dalam cerita tidak dipasang — di sana jalan keluarnya "Lewati" setelah mencoba.
 * @returns {() => void} pelepas (panggil di cleanup minigame)
 */
export function addQuitButton(ui, onQuit) {
  const b = document.createElement('button');
  b.className = 'mg-btn mg-quit';
  b.dataset.gp = '';
  b.innerHTML = `✕ ${L('Keluar', 'Quit')}<kbd>ESC</kbd>`;
  const off = () => document.removeEventListener('keydown', onKey, true);
  const quit = () => { off(); onQuit(); };
  function onKey(e) {
    if (e.code !== 'Escape' || !ui.isConnected) return;
    e.preventDefault(); e.stopImmediatePropagation(); // jangan sampai ikut menutup menu yang baru dibuka lagi
    const done = document.querySelector('.mg-panel [data-o="continue"]');
    if (done) done.click(); else quit();
  }
  b.addEventListener('click', quit);
  document.addEventListener('keydown', onKey, true);
  ui.appendChild(b);
  return off;
}

// ── Hook tes (hanya dev) ────────────────────────────────────────────────
/** Daftarkan kontrol minigame aktif ke window.__mg (dipakai tes end-to-end). */
export function setMgHook(api, merge = false) {
  if (!import.meta.env.DEV) return;
  window.__mg = merge && window.__mg ? Object.assign(window.__mg, api) : api;
}
export function clearMgHook() { if (import.meta.env.DEV) window.__mg = null; }

/** Acak deterministik (untuk tata letak tetap dalam cerita). */
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
