// src/dialog.js — Sistem Dialog: kotak dialog, pilihan jawaban, kembali, & riwayat
// ─────────────────────────────────────────────────────────────────────────────
// Format skrip (array):
//   { who: 'mika' | 'cuking' | 'narasi' | 'surat', text: '...', name?: 'Judul' }
//   { choice: [ { text, ap?, tone?: 'warm'|'neutral'|'cold', flag?, secret?,
//                 when?: () => boolean, reply?: [baris...] } ], key?: true }
//     key: pilihan penting → hook onChoiceShow (flow: kamera sinematik)
//   () => [baris...]   — item dinamis, dievaluasi saat dicapai (untuk cabang)
//
// Navigasi dalam satu percakapan:
//   Lanjut  — E / Spasi / Enter / → / klik teks
//   Kembali — Q / Backspace / ←      (meninjau baris sebelumnya, read-only)
//   Riwayat — L / Tab                (semua dialog sejak awal permainan)
//   Pilihan — 1 / 2 / 3 atau klik
//   Auto    — A  (lanjut sendiri setelah jeda)
//   Skip    — S  (lewati teks yang sudah pernah dibaca; berhenti di pilihan)
//
// Field tambahan per baris diteruskan ke hook onLine (dipakai main/flow.js):
//   expr: ekspresi Mika, sfx: efek suara, ap: poin afeksi, clock: jam cerita
import { sfxDialog, sfxChoice, sfxBlip, sfxVoiceChar } from './audio.js';
import { getSettings, onSettingsChange, lineKey, isSeen, markSeen } from './save.js';
import { L } from './i18n.js';

const SPEAKERS = {
  mika:   { name: 'Mika',   accent: '#ff79c6', avatar: 'linear-gradient(135deg,#ff79c6,#bd93f9)', initial: 'M' },
  cuking: { name: 'Cuking', accent: '#8be9fd', avatar: 'linear-gradient(135deg,#8be9fd,#6272a4)', initial: 'C' },
  rara:   { name: 'Rara',   accent: '#ffb86c', avatar: 'linear-gradient(135deg,#ffb86c,#ff6e6e)', initial: 'R' },
  surat:  { name: L('Surat', 'Letter'), accent: '#f1c27d', avatar: 'linear-gradient(135deg,#f1c27d,#c58b4a)', initial: '✉' },
  narasi: { name: '',       accent: '#9a97b3', avatar: 'none', initial: '' },
};

// Kecepatan ketik per huruf untuk pengaturan 1 (lambat) … 5 (instan)
const TYPE_SPEEDS = [45, 32, 22, 12, 0];
const AUTO_DELAYS = [700, 1300, 2100];
const BLIP_VOICE = { surat: 'm' };                                   // surat: bunyi ketik lembut
const SPEAK_VOICE = { mika: 'mika', cuking: 'cuking', rara: 'rara', penjaga: 'penjaga' }; // gumaman bersuara
function typeSpeed() { return TYPE_SPEEDS[(getSettings().textSpeed || 3) - 1] ?? 22; }

// ═══════════════════════════════════════════════════════════════
// STYLE
// ═══════════════════════════════════════════════════════════════
const style = document.createElement('style');
style.textContent = `
  @keyframes dlgIn { from { opacity: 0; transform: translate(-50%, 14px); } to { opacity: 1; transform: translate(-50%, 0); } }
  @keyframes dlgCaret { 0%,100% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes dlgShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  @keyframes logIn { from { opacity: 0; transform: scale(.98); } to { opacity: 1; transform: scale(1); } }

  #dlg {
    --accent: #ff79c6; --avatar: linear-gradient(135deg,#ff79c6,#bd93f9);
    position: fixed; left: 50%; bottom: 30px; transform: translateX(-50%);
    width: min(880px, calc(100vw - 48px)); z-index: 220; display: none;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #e8e6f3;
    user-select: none;
  }
  #dlg.show { display: block; animation: dlgIn .28s cubic-bezier(.2,.8,.2,1); }
  #dlg .dlg-panel {
    position: relative; padding: 30px 30px 12px 34px;
    background: linear-gradient(180deg, rgba(24,22,40,.95), rgba(13,12,24,.97));
    border: 1px solid rgba(255,255,255,.08); border-radius: 16px;
    box-shadow: 0 24px 64px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  }
  #dlg .dlg-accent {
    position: absolute; left: 0; top: 18px; bottom: 18px; width: 3px;
    border-radius: 0 3px 3px 0; background: var(--accent); opacity: .85;
  }
  #dlg .dlg-plate {
    position: absolute; top: -17px; left: 26px; display: flex; align-items: center; gap: 10px;
    padding: 5px 16px 5px 5px; border-radius: 999px;
    background: #191730; border: 1px solid rgba(255,255,255,.1);
    box-shadow: 0 8px 20px rgba(0,0,0,.45);
  }
  #dlg .dlg-avatar {
    width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
    font-weight: 800; font-size: 12px; color: #120f1f; background: var(--avatar);
  }
  #dlg .dlg-name { font-weight: 700; font-size: 14px; letter-spacing: .5px; color: var(--accent); }
  #dlg .dlg-review {
    display: none; margin-left: 4px; padding: 2px 9px; border-radius: 999px;
    font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase;
    color: #ffb86c; background: rgba(255,184,108,.12); border: 1px solid rgba(255,184,108,.35);
  }
  #dlg.reviewing .dlg-review { display: inline-block; }
  #dlg.no-plate .dlg-plate { display: none; }
  #dlg .dlg-context {
    display: none; margin: 0 0 10px; font-size: 13.5px; line-height: 1.6; color: #8f8ca8; font-style: italic;
  }
  #dlg .dlg-text {
    min-height: 60px; margin: 2px 0 14px; font-size: 17px; line-height: 1.75; letter-spacing: .15px;
    cursor: pointer; white-space: pre-line;
  }
  #dlg .dlg-text .rest { visibility: hidden; } /* sisa teks memesan tempat: kata tidak meloncat baris, kotak tidak membesar */
  #dlg .dlg-text.typing .tw::after {
    content: '▍'; position: absolute; margin-left: 2px; color: var(--accent); animation: dlgCaret .8s steps(1) infinite;
  }
  #dlg.who-narasi .dlg-text { font-style: italic; color: #b9b6cf; text-align: center; }
  #dlg.who-surat .dlg-text { font-family: Georgia, 'Times New Roman', serif; font-style: italic; color: #f3e3c3; font-size: 17.5px; }
  #dlg.is-choice .dlg-text { display: none; }
  #dlg.is-choice .dlg-context { display: block; }

  #dlg .dlg-choices { display: none; flex-direction: column; gap: 8px; margin: 0 0 14px; }
  #dlg.is-choice .dlg-choices { display: flex; }
  #dlg .dlg-choices.shake { animation: dlgShake .25s ease 2; }
  #dlg .dlg-choice {
    display: flex; align-items: center; gap: 12px; width: 100%; text-align: left;
    padding: 11px 14px; border-radius: 10px; font: inherit; font-size: 15px; color: #e8e6f3;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.08);
    cursor: pointer; transition: background .15s, border-color .15s, transform .15s;
  }
  #dlg .dlg-choice:hover:not(:disabled) {
    background: rgba(255,121,198,.12); border-color: rgba(255,121,198,.55); transform: translateX(4px);
  }
  #dlg .dlg-choice .num {
    flex: none; width: 24px; height: 24px; border-radius: 6px; display: grid; place-items: center;
    font: 700 12px ui-monospace, Consolas, monospace; color: #ff79c6; background: rgba(255,255,255,.07);
  }
  #dlg .dlg-choice.secret { border-color: rgba(189,147,249,.45); }
  #dlg .dlg-choice.secret .num { color: #bd93f9; }
  #dlg .dlg-choice.secret .tag {
    margin-left: auto; font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #bd93f9;
  }
  #dlg .dlg-choice.picked { background: rgba(255,121,198,.16); border-color: #ff79c6; }
  #dlg .dlg-choice:disabled { cursor: default; }
  #dlg .dlg-choice:disabled:not(.picked) { opacity: .38; }

  #dlg .dlg-footer {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding-top: 10px; border-top: 1px solid rgba(255,255,255,.06);
  }
  #dlg .dlg-group { display: flex; gap: 4px; align-items: center; }
  #dlg .dlg-btn {
    display: inline-flex; align-items: center; gap: 8px; padding: 7px 13px; border-radius: 8px;
    font: inherit; font-size: 13px; font-weight: 600; color: #a9a6c4;
    background: transparent; border: 1px solid transparent; cursor: pointer;
    transition: background .15s, color .15s, opacity .15s;
  }
  #dlg .dlg-btn:hover:not(:disabled) { background: rgba(255,255,255,.07); color: #fff; }
  #dlg .dlg-btn:disabled { opacity: .3; cursor: default; }
  #dlg .dlg-btn.primary {
    color: #120f1f; padding: 7px 16px;
    background: linear-gradient(135deg, #ff79c6, #bd93f9); box-shadow: 0 4px 14px rgba(255,121,198,.25);
  }
  #dlg .dlg-btn.primary:hover:not(:disabled) { color: #120f1f; filter: brightness(1.08); }
  /* Layar sentuh / layar pendek (ponsel mendatar): panel lebih ringkas */
  html.touch #dlg kbd, html.touch #dlg-log .log-foot span:last-child { display: none; }
  @media (max-height: 520px) {
    #dlg { bottom: 10px; width: calc(100vw - 24px); }
    #dlg .dlg-panel { padding: 22px 18px 8px 22px; }
    #dlg .dlg-text { min-height: 44px; margin-bottom: 8px; font-size: 15px; line-height: 1.55; }
    #dlg .dlg-choice { padding: 8px 12px; font-size: 14px; }
    #dlg .dlg-btn { padding: 8px 10px; }
  }
  #dlg kbd, #dlg-log kbd {
    font: 700 10px/1 ui-monospace, Consolas, monospace; padding: 3px 6px; border-radius: 4px;
    color: inherit; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14);
  }
  #dlg .dlg-btn.primary kbd { background: rgba(0,0,0,.14); border-color: rgba(0,0,0,.2); }
  #dlg .dlg-count { font-size: 11px; color: #6f6c8a; letter-spacing: 1px; margin-left: 8px; }
  #dlg .dlg-sep { width: 1px; height: 18px; background: rgba(255,255,255,.08); margin: 0 6px; }
  #dlg .dlg-btn.toggle.on { color: #120f1f; background: #8be9fd; }
  #dlg .dlg-btn.toggle.on kbd { background: rgba(0,0,0,.14); border-color: rgba(0,0,0,.2); }
  #dlg .dlg-btn.toggle.on:hover { background: #a5efff; color: #120f1f; }
  #dlg .dlg-mode {
    position: absolute; top: -13px; right: 22px; padding: 3px 10px; border-radius: 999px; display: none;
    font-size: 10px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;
    color: #120f1f; background: #8be9fd; box-shadow: 0 6px 16px rgba(0,0,0,.4);
  }
  #dlg.auto .dlg-mode, #dlg.skip .dlg-mode { display: block; }
  #dlg.skip .dlg-mode { background: #ffb86c; }

  #dlg-log {
    position: fixed; inset: 0; z-index: 400; display: none; align-items: center; justify-content: center;
    background: rgba(6,5,12,.74); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #e8e6f3;
  }
  #dlg-log.show { display: flex; }
  #dlg-log .log-panel {
    width: min(760px, calc(100vw - 48px)); max-height: 80vh; display: flex; flex-direction: column;
    background: #13121f; border: 1px solid rgba(255,255,255,.08); border-radius: 16px;
    box-shadow: 0 30px 80px rgba(0,0,0,.6); animation: logIn .2s ease;
  }
  #dlg-log .log-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 18px 22px; border-bottom: 1px solid rgba(255,255,255,.06);
  }
  #dlg-log .log-head h3 { margin: 0; font-size: 14px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  #dlg-log .log-head p { margin: 4px 0 0; font-size: 12px; color: #6f6c8a; }
  #dlg-log .log-close {
    width: 34px; height: 34px; border-radius: 8px; border: 1px solid rgba(255,255,255,.1);
    background: transparent; color: #a9a6c4; font-size: 16px; cursor: pointer;
  }
  #dlg-log .log-close:hover { background: rgba(255,255,255,.07); color: #fff; }
  #dlg-log .log-body { overflow-y: auto; padding: 6px 22px 20px; scrollbar-width: thin; scrollbar-color: #3a3858 transparent; }
  #dlg-log .log-empty { padding: 40px 0; text-align: center; color: #6f6c8a; font-size: 14px; }
  #dlg-log .log-chapter {
    display: flex; align-items: center; gap: 12px; margin: 20px 0 6px;
    font-size: 10px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; color: #a9b6e3;
  }
  #dlg-log .log-chapter::after { content: ''; flex: 1; height: 1px; background: rgba(255,255,255,.07); }
  #dlg-log .log-line { display: grid; grid-template-columns: 150px 1fr; gap: 16px; padding: 6px 0; font-size: 14.5px; line-height: 1.6; }
  #dlg-log .log-line .who { text-align: right; font-weight: 700; color: var(--accent); line-height: 1.35; padding-top: 2px; }

  /* Selama dialog/riwayat: sembunyikan HUD gameplay agar layar bersih */
  #crosshair, #controls-hint, #compass { transition: opacity .25s ease; }
  body.dlg-open #crosshair, body.dlg-open #controls-hint, body.dlg-open #compass { opacity: 0 !important; }
  /* Pilihan penting: bilah sinematik atas-bawah (di bawah kotak dialog) */
  body::before, body::after {
    content: ''; position: fixed; left: 0; right: 0; height: 0; background: #050409;
    z-index: 150; pointer-events: none; transition: height .6s cubic-bezier(.2,.7,.2,1);
  }
  body::before { top: 0; }
  body::after { bottom: 0; }
  body.cine-bars::before, body.cine-bars::after { height: 8.5vh; }
  @media (prefers-reduced-motion: reduce) { body::before, body::after { transition: none; } }
  #dlg-log .log-line .txt { color: #d6d3e6; white-space: pre-line; }
  #dlg-log .log-line.narasi .txt { font-style: italic; color: #9a97b3; }
  #dlg-log .log-line.surat .txt { font-family: Georgia, 'Times New Roman', serif; font-style: italic; color: #f3e3c3; }
  #dlg-log .log-line.chosen .txt { color: #bfefff; }
  #dlg-log .log-line.chosen .txt::before { content: '▸ '; color: #8be9fd; }
  #dlg-log .log-foot {
    display: flex; justify-content: space-between; gap: 12px; padding: 12px 22px;
    border-top: 1px solid rgba(255,255,255,.06); font-size: 12px; color: #6f6c8a;
  }
`;
document.head.appendChild(style);

// ── Aksesibilitas: ukuran teks & kontras tinggi (Pengaturan → Dialog) ──
const a11y = document.createElement('style');
a11y.textContent = `
  body.txt-besar #dlg .dlg-text { font-size: 20px; line-height: 1.7; }
  body.txt-besar #dlg.who-surat .dlg-text { font-size: 20.5px; }
  body.txt-besar #dlg .dlg-context { font-size: 15.5px; }
  body.txt-besar #dlg .dlg-choice { font-size: 17.5px; }
  body.txt-besar #dlg .dlg-name { font-size: 16px; }
  body.txt-besar #dlg-log .log-line { font-size: 16.5px; }
  body.txt-besar #mika-bubble { font-size: 16px; max-width: 300px; }
  body.txt-besar #hud-hint { font-size: 15px !important; }
  body.txt-sangat #dlg .dlg-text { font-size: 23px; line-height: 1.65; }
  body.txt-sangat #dlg.who-surat .dlg-text { font-size: 23.5px; }
  body.txt-sangat #dlg .dlg-context { font-size: 17px; }
  body.txt-sangat #dlg .dlg-choice { font-size: 19.5px; padding: 13px 16px; }
  body.txt-sangat #dlg .dlg-name { font-size: 17.5px; }
  body.txt-sangat #dlg-log .log-line { font-size: 18.5px; }
  body.txt-sangat #mika-bubble { font-size: 18px; max-width: 340px; }
  body.txt-sangat #hud-hint { font-size: 16.5px !important; max-width: 320px !important; }

  body.hi-contrast #dlg .dlg-panel { background: #050409; border: 2px solid #f2f2f2; backdrop-filter: none; -webkit-backdrop-filter: none; }
  body.hi-contrast #dlg .dlg-text, body.hi-contrast #dlg.who-narasi .dlg-text,
  body.hi-contrast #dlg.who-surat .dlg-text, body.hi-contrast #dlg .dlg-context { color: #fff; }
  body.hi-contrast #dlg .dlg-plate { background: #000; border: 2px solid #fff; }
  body.hi-contrast #dlg .dlg-choice { color: #fff; background: #000; border: 2px solid #9a9a9a; }
  body.hi-contrast #dlg .dlg-choice:hover:not(:disabled), body.hi-contrast #dlg .dlg-choice.gp-focus { border-color: #ffe14d; background: #1c1c1c; }
  body.hi-contrast #dlg .dlg-btn { color: #fff; }
  body.hi-contrast #dlg .dlg-footer { border-top-color: rgba(255,255,255,.5); }
  body.hi-contrast #dlg-log .log-panel { background: #050409; border: 2px solid #fff; }
  body.hi-contrast #dlg-log .log-line .txt, body.hi-contrast #dlg-log .log-line.narasi .txt { color: #fff; }
  body.hi-contrast #mika-bubble { background: #fff; color: #000; border: 2px solid #000; }
  body.hi-contrast #mika-bubble.narr { background: #000; color: #fff; border-color: #fff; }
  body.hi-contrast #hud-hint { color: #fff !important; text-shadow: 0 1px 3px #000, 0 0 2px #000; font-style: normal !important; }
`;
document.head.appendChild(a11y);
function applyTextPrefs(s) {
  const b = document.body;
  b.classList.toggle('txt-besar', s.textSize === 'besar');
  b.classList.toggle('txt-sangat', s.textSize === 'sangat');
  b.classList.toggle('hi-contrast', !!s.highContrast);
}
applyTextPrefs(getSettings());
onSettingsChange((key, v, s) => { if (key === 'textSize' || key === 'highContrast') applyTextPrefs(s); });

// ═══════════════════════════════════════════════════════════════
// DOM — KOTAK DIALOG
// ═══════════════════════════════════════════════════════════════
/** Tepi atas kotak dialog sebagai bagian tinggi layar (0 atas … 1 bawah; 1 = tidak tampil). */
export function dialogTop() {
  const r = root.getBoundingClientRect();
  return r.height > 0 ? Math.min(1, Math.max(0, r.top / window.innerHeight)) : 1;
}

const root = document.createElement('div');
root.id = 'dlg';
root.innerHTML = `
  <div class="dlg-panel">
    <div class="dlg-mode"></div>
    <div class="dlg-accent"></div>
    <div class="dlg-plate">
      <div class="dlg-avatar"></div>
      <span class="dlg-name"></span>
      <span class="dlg-review">${L('Meninjau', 'Reviewing')}</span>
    </div>
    <p class="dlg-context"></p>
    <div class="dlg-text"></div>
    <div class="dlg-choices"></div>
    <div class="dlg-footer">
      <div class="dlg-group">
        <button class="dlg-btn" data-act="back" title="${L('Lihat baris sebelumnya', 'See the previous line')}">◀ ${L('Kembali', 'Back')} <kbd>Q</kbd></button>
        <button class="dlg-btn" data-act="log" title="${L('Riwayat seluruh dialog', 'Full dialogue log')}">☰ ${L('Riwayat', 'Log')} <kbd>L</kbd></button>
        <span class="dlg-sep"></span>
        <button class="dlg-btn toggle" data-act="auto" title="${L('Lanjut otomatis', 'Advance automatically')}">⟳ Auto <kbd>A</kbd></button>
        <button class="dlg-btn toggle" data-act="skip" title="${L('Lewati teks yang sudah pernah dibaca', 'Skip text you have already read')}">⏩ Skip <kbd>S</kbd></button>
        <span class="dlg-count"></span>
      </div>
      <button class="dlg-btn primary" data-act="next"><span class="lbl">${L('Lanjut', 'Next')}</span> ▶ <kbd>E</kbd></button>
    </div>
  </div>`;
document.body.appendChild(root);

const elAvatar  = root.querySelector('.dlg-avatar');
const elName    = root.querySelector('.dlg-name');
const elContext = root.querySelector('.dlg-context');
const elText    = root.querySelector('.dlg-text');
const elChoices = root.querySelector('.dlg-choices');
const elCount   = root.querySelector('.dlg-count');
const btnBack   = root.querySelector('[data-act="back"]');
const btnLog    = root.querySelector('[data-act="log"]');
const btnNext   = root.querySelector('[data-act="next"]');
const btnNextLbl= btnNext.querySelector('.lbl');
const btnAuto   = root.querySelector('[data-act="auto"]');
const btnSkip   = root.querySelector('[data-act="skip"]');
const elMode    = root.querySelector('.dlg-mode');

// ═══════════════════════════════════════════════════════════════
// DOM — PANEL RIWAYAT
// ═══════════════════════════════════════════════════════════════
const logRoot = document.createElement('div');
logRoot.id = 'dlg-log';
logRoot.innerHTML = `
  <div class="log-panel" role="dialog" aria-label="${L('Riwayat dialog', 'Dialogue log')}">
    <div class="log-head">
      <div>
        <h3>${L('Riwayat Dialog', 'Dialogue Log')}</h3>
        <p>${L('Semua percakapan sejak awal permainan', 'Every conversation since the start of the game')}</p>
      </div>
      <button class="log-close" title="${L('Tutup', 'Close')}">✕</button>
    </div>
    <div class="log-body"></div>
    <div class="log-foot">
      <span>${L('Gulir untuk membaca percakapan sebelumnya', 'Scroll to read earlier conversations')}</span>
      <span>${L('<kbd>L</kbd> / <kbd>Esc</kbd> untuk menutup', '<kbd>L</kbd> / <kbd>Esc</kbd> to close')}</span>
    </div>
  </div>`;
document.body.appendChild(logRoot);
const logBody = logRoot.querySelector('.log-body');

// ═══════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════
let active    = false;
let queue     = [];    // item skrip yang belum ditampilkan
let entries   = [];    // item yang sudah tampil di percakapan ini (untuk Kembali)
let cursor    = -1;    // indeks entry yang sedang ditampilkan
let onDone    = null;
let lastLine  = null;  // baris terakhir sebelum pilihan (konteks pertanyaan)
let typing    = false;
let _spoken   = 0;     // suku kata gumaman yang dibunyikan (debug/tes)
let typeTimer = null;
let lastInputAt = 0;
let logOpen   = false;

let autoMode  = false;
let skipMode  = false;
let autoTimer = null;

const backlog = [];    // { kind: 'chapter'|'line', who, name, text, chosen }
const hooks   = { onChoice: null, onChoiceShow: null, onLogOpen: null, onLogClose: null, onLine: null, onTyping: null };

export function setDialogHooks(h) { Object.assign(hooks, h); }

function syncBodyClass() {
  document.body.classList.toggle('dlg-open', active || logOpen);
}
export function isDialogActive() { return active; }
export function isBacklogOpen()  { return logOpen; }

/** Tambahkan pemisah babak di riwayat dialog. */
export function logChapter(title) {
  backlog.push({ kind: 'chapter', text: title });
}

/** Salinan riwayat (untuk checkpoint) & pemulihannya. */
export function getBacklog() { return backlog.map(b => ({ ...b })); }
export function setBacklog(list) {
  backlog.length = 0;
  if (Array.isArray(list)) for (const b of list) backlog.push({ ...b });
}

// ── Auto & Skip ────────────────────────────────────────────────
export function isAutoMode() { return autoMode; }
export function isSkipMode() { return skipMode; }

function updateModeUi() {
  btnAuto.classList.toggle('on', autoMode);
  btnSkip.classList.toggle('on', skipMode);
  root.classList.toggle('auto', autoMode && !skipMode);
  root.classList.toggle('skip', skipMode);
  elMode.textContent = skipMode ? '⏩ Skip' : (autoMode ? '⟳ Auto' : '');
}
export function setAutoMode(on) {
  autoMode = !!on;
  updateModeUi();
  if (autoMode) scheduleAuto(); else if (!skipMode) clearAuto();
}
export function setSkipMode(on) {
  skipMode = !!on;
  updateModeUi();
  if (skipMode) {
    if (typing && canSkip(entries[cursor])) completeTyping();
    scheduleAuto();
  } else if (!autoMode) clearAuto();
}

function clearAuto() { if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; } }
function canSkip(e) { return !!e && e.kind === 'line' && (e.seenBefore || getSettings().skipUnread); }

/** Jadwalkan "lanjut" otomatis sesuai mode Auto/Skip. */
function scheduleAuto() {
  clearAuto();
  if (!active || logOpen || typing) return;
  const e = entries[cursor];
  if (!e || cursor !== entries.length - 1) return;  // sedang meninjau → jeda
  if (e.kind === 'choice') {                         // berhenti di pilihan
    if (skipMode) setSkipMode(false);
    return;
  }
  if (skipMode) {
    if (canSkip(e)) { autoTimer = setTimeout(() => { autoTimer = null; advance(); }, 70); return; }
    setSkipMode(false);                              // teks baru → berhenti
  }
  if (autoMode) {
    const delay = AUTO_DELAYS[(getSettings().autoDelay || 2) - 1] + e.text.length * 38;
    autoTimer = setTimeout(() => { autoTimer = null; advance(); }, delay);
  }
}

// ═══════════════════════════════════════════════════════════════
// ALUR PERCAKAPAN
// ═══════════════════════════════════════════════════════════════
export function startDialog(script, onComplete) {
  stopTyping();
  queue    = script.slice();
  entries  = [];
  cursor   = -1;
  onDone   = onComplete || null;
  lastLine = null;
  active   = true;
  syncBodyClass();
  root.classList.remove('show'); void root.offsetWidth; // ulangi animasi masuk
  root.classList.add('show');
  nextLive();
}

function finish() {
  stopTyping();
  clearAuto();
  if (skipMode) setSkipMode(false);
  active = false;
  syncBodyClass();
  root.classList.remove('show');
  const cb = onDone;
  onDone = null;
  if (cb) cb();
}

/** Ambil item berikutnya dari skrip dan tampilkan secara "live". */
function nextLive() {
  if (queue.length === 0) { finish(); return; }
  const item = queue.shift();

  // Item dinamis: fungsi yang mengembalikan baris lanjutan, dievaluasi saat
  // dicapai (mis. cabang yang bergantung pada pilihan sebelumnya).
  if (typeof item === 'function') {
    queue.unshift(...(item() || []));
    nextLive();
    return;
  }

  if (item.choice) {
    const options = item.choice.filter(o => !o.when || o.when());
    const entry = { kind: 'choice', options, picked: null, context: lastLine, key: !!item.key };
    entries.push(entry);
    if (hooks.onChoiceShow) hooks.onChoiceShow(entry);
  } else {
    const entry = { kind: 'line', who: item.who || 'narasi', name: item.name, text: item.text, chosen: !!item.chosen, typed: false, src: item };
    entry.key = lineKey(entry.who, entry.text);
    entry.seenBefore = isSeen(entry.key);
    markSeen(entry.key);
    entries.push(entry);
    lastLine = entry;
    backlog.push({ kind: 'line', who: entry.who, name: entry.name, text: entry.text, chosen: entry.chosen });
    cursor = entries.length - 1;
    if (hooks.onLine) hooks.onLine(entry);
    render(true);
    return;
  }
  cursor = entries.length - 1;
  render(true);
}

/** Lanjut: selesaikan ketikan → maju dalam peninjauan → baris berikutnya. */
function advance() {
  if (!active || logOpen) return;
  clearAuto();
  if (typing) { completeTyping(); return; }

  const e = entries[cursor];
  if (e.kind === 'choice' && e.picked === null) {
    elChoices.classList.remove('shake'); void elChoices.offsetWidth; elChoices.classList.add('shake');
    return;
  }
  if (cursor < entries.length - 1) { cursor++; render(false); return; }
  nextLive();
}

/** Kembali: tinjau baris sebelumnya dalam percakapan ini (read-only). */
function back() {
  if (!active || logOpen || cursor <= 0) return;
  clearAuto();
  if (skipMode) setSkipMode(false);
  if (typing) completeTyping();
  cursor--;
  render(false);
}

function choose(index) {
  if (!active || logOpen || typing) return;
  const e = entries[cursor];
  if (!e || e.kind !== 'choice' || e.picked !== null || cursor !== entries.length - 1) return;
  const opt = e.options[index];
  if (!opt) return;
  e.picked = index;
  sfxChoice();
  if (hooks.onChoice) hooks.onChoice(opt);
  // Jawaban yang dipilih diucapkan Cuking, lalu balasan Mika
  queue.unshift({ who: 'cuking', text: opt.text, chosen: true }, ...(opt.reply || []));
  nextLive();
}

// ═══════════════════════════════════════════════════════════════
// RENDER
// ═══════════════════════════════════════════════════════════════
function applySpeaker(who, nameOverride) {
  const sp = SPEAKERS[who] || SPEAKERS.narasi;
  root.style.setProperty('--accent', sp.accent);
  root.style.setProperty('--avatar', sp.avatar);
  elAvatar.textContent = sp.initial;
  elName.textContent   = nameOverride || sp.name;
  root.classList.toggle('no-plate', !(nameOverride || sp.name));
  root.classList.remove('who-mika', 'who-cuking', 'who-surat', 'who-narasi', 'who-rara');
  root.classList.add('who-' + who);
}

function render(live) {
  const e = entries[cursor];
  const reviewing = cursor < entries.length - 1;
  root.classList.toggle('reviewing', reviewing);
  root.classList.toggle('is-choice', e.kind === 'choice');

  if (e.kind === 'choice') {
    stopTyping();
    applySpeaker('cuking', L('Jawabanmu', 'Your answer'));
    root.classList.remove('no-plate');
    const ctx = e.context;
    elContext.textContent = ctx ? `${(SPEAKERS[ctx.who] || {}).name || ''}${ctx.who === 'narasi' ? '' : ': '}“${ctx.text}”` : '';
    renderChoices(e);
  } else {
    applySpeaker(e.who, e.name);
    elChoices.innerHTML = '';
    if (live && !e.typed) {
      e.typed = true;
      if (skipMode && canSkip(e)) {
        stopTyping();
        elText.textContent = e.text;
      } else {
        sfxDialog();
        typeText(e.text);
      }
    } else {
      stopTyping();
      elText.textContent = e.text;
    }
  }
  updateFooter();
  scheduleAuto();
}

function renderChoices(e) {
  elChoices.innerHTML = '';
  e.options.forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'dlg-choice' + (opt.secret ? ' secret' : '') + (e.picked === i ? ' picked' : '');
    b.disabled = e.picked !== null;
    b.innerHTML = `<span class="num">${i + 1}</span><span class="t"></span>${opt.secret ? `<span class="tag">✦ ${L('Rahasia', 'Secret')}</span>` : ''}`;
    b.querySelector('.t').textContent = opt.text;
    b.addEventListener('click', ev => { ev.stopPropagation(); choose(i); });
    elChoices.appendChild(b);
  });
}

function updateFooter() {
  const e = entries[cursor];
  btnBack.disabled = cursor <= 0;
  const awaitingChoice = e.kind === 'choice' && e.picked === null;
  btnNext.disabled = awaitingChoice;
  const isLast = cursor === entries.length - 1 && queue.length === 0 && !awaitingChoice;
  btnNextLbl.textContent = awaitingChoice ? L('Pilih jawaban', 'Choose an answer') : (isLast ? L('Selesai', 'Done') : L('Lanjut', 'Next'));
  elCount.textContent = cursor < entries.length - 1 ? `${cursor + 1} / ${entries.length}` : '';
}

// ── Typewriter ──────────────────────────────────────────────────
function typeText(text) {
  stopTyping();
  const speed = typeSpeed();
  if (speed <= 0) { elText.textContent = text; return; } // instan
  typing = true;
  setTypingHook(true);
  const shown = document.createElement('span'), rest = document.createElement('span');
  shown.className = 'tw'; rest.className = 'rest';
  rest.textContent = text;
  elText.replaceChildren(shown, rest);
  elText.classList.add('typing');
  // Suara bicara per tokoh (Pengaturan → Dialog): gumaman bersuku kata mengikuti
  // vokal teks & ekspresi. Narasi dan isi hati (teks dalam kurung) tanpa suara.
  const cur = entries[cursor];
  const on = getSettings().typeBlips !== false && cur;
  const thought = /^\s*\(/.test(text);
  const speak = on && !thought ? SPEAK_VOICE[cur.who] : null;
  const blip = on && !speak ? BLIP_VOICE[cur.who] : null;
  const src = (cur && cur.src) || {}; // expr / mood ditulis di naskah
  const mood = (cur && cur.who === 'mika' ? src.expr : src.mood) || 'netral';
  const qAt = /\?\s*$/.test(text) ? text.length - 6 : Infinity; // nada naik di ujung pertanyaan
  let i = 0;
  typeTimer = setInterval(() => {
    i = Math.min(text.length, i + 1);
    shown.textContent = text.slice(0, i);
    rest.textContent = text.slice(i);
    if (speak) { if (sfxVoiceChar(speak, text[i - 1], text[i - 2], { mood, rise: i >= qAt ? 0.25 : 0 })) _spoken++; }
    else if (blip && /[\p{L}\p{N}]/u.test(text[i - 1])) sfxBlip(blip);
    if (i >= text.length) { stopTyping(); updateFooter(); scheduleAuto(); }
  }, speed);
}
function completeTyping() {
  const e = entries[cursor];
  stopTyping();
  if (e && e.kind === 'line') elText.textContent = e.text;
  updateFooter();
  scheduleAuto();
}
function stopTyping() {
  if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
  if (typing) setTypingHook(false);
  typing = false;
  elText.classList.remove('typing');
}
function setTypingHook(on) {
  if (hooks.onTyping) hooks.onTyping(on, entries[cursor]);
}

// ═══════════════════════════════════════════════════════════════
// RIWAYAT (BACKLOG)
// ═══════════════════════════════════════════════════════════════
function renderBacklog() {
  logBody.innerHTML = '';
  const hasLines = backlog.some(b => b.kind === 'line');
  if (!hasLines) {
    logBody.innerHTML = `<div class="log-empty">${L('Belum ada percakapan.', 'No conversations yet.')}</div>`;
    return;
  }
  const frag = document.createDocumentFragment();
  for (const b of backlog) {
    if (b.kind === 'chapter') {
      const d = document.createElement('div');
      d.className = 'log-chapter';
      d.textContent = b.text;
      frag.appendChild(d);
      continue;
    }
    const sp = SPEAKERS[b.who] || SPEAKERS.narasi;
    const row = document.createElement('div');
    row.className = `log-line ${b.who}${b.chosen ? ' chosen' : ''}`;
    row.style.setProperty('--accent', sp.accent);
    const who = document.createElement('div');
    who.className = 'who';
    who.textContent = b.name || sp.name;
    const txt = document.createElement('div');
    txt.className = 'txt';
    txt.textContent = b.text;
    row.append(who, txt);
    frag.appendChild(row);
  }
  logBody.appendChild(frag);
}

export function openBacklog() {
  if (logOpen) return;
  logOpen = true;
  clearAuto();
  syncBodyClass();
  renderBacklog();
  logRoot.classList.add('show');
  requestAnimationFrame(() => { logBody.scrollTop = logBody.scrollHeight; });
  if (hooks.onLogOpen) hooks.onLogOpen();
}

export function closeBacklog() {
  if (!logOpen) return;
  logOpen = false;
  syncBodyClass();
  logRoot.classList.remove('show');
  if (hooks.onLogClose) hooks.onLogClose();
  scheduleAuto();
}

logRoot.querySelector('.log-close').addEventListener('click', closeBacklog);
logRoot.addEventListener('click', e => { if (e.target === logRoot) closeBacklog(); });

// ═══════════════════════════════════════════════════════════════
// INPUT
// ═══════════════════════════════════════════════════════════════
function throttled() {
  const now = performance.now();
  if (now - lastInputAt < 140) return true;
  lastInputAt = now;
  return false;
}

btnNext.addEventListener('click', e => { e.stopPropagation(); if (!throttled()) advance(); });
btnBack.addEventListener('click', e => { e.stopPropagation(); if (!throttled()) back(); });
btnLog.addEventListener('click',  e => { e.stopPropagation(); openBacklog(); });
btnAuto.addEventListener('click', e => { e.stopPropagation(); setAutoMode(!autoMode); });
btnSkip.addEventListener('click', e => { e.stopPropagation(); setSkipMode(!skipMode); });
elText.addEventListener('click',  e => { e.stopPropagation(); if (!throttled()) advance(); });

/**
 * Tangani tombol keyboard untuk dialog & riwayat.
 * @returns {boolean} true jika tombol dipakai (jangan diteruskan ke game)
 */
export function handleDialogKey(e) {
  if (logOpen) {
    if (e.code === 'Escape' || e.code === 'KeyL' || e.code === 'Tab' || e.code === 'Backspace') {
      e.preventDefault();
      closeBacklog();
    }
    return true; // selama riwayat terbuka, semua input game ditahan
  }
  if (!active) return false;

  const code = e.code;
  if (code === 'KeyE' || code === 'Space' || code === 'Enter' || code === 'ArrowRight' || code === 'NumpadEnter') {
    e.preventDefault();
    if (!e.repeat && !throttled()) advance();
    return true;
  }
  if (code === 'KeyQ' || code === 'Backspace' || code === 'ArrowLeft') {
    e.preventDefault();
    if (!e.repeat && !throttled()) back();
    return true;
  }
  if (code === 'KeyL' || code === 'Tab') {
    e.preventDefault();
    if (!e.repeat) openBacklog();
    return true;
  }
  if (code === 'KeyA') { if (!e.repeat) setAutoMode(!autoMode); return true; }
  if (code === 'KeyS') { if (!e.repeat) setSkipMode(!skipMode); return true; }
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  if (m) {
    e.preventDefault();
    if (!e.repeat) choose(Number(m[1]) - 1);
    return true;
  }
  // Selama dialog aktif, tombol lain (WASD dsb.) tidak diteruskan ke game
  return true;
}

// Untuk pengujian/debug
export function _debugDialogState() {
  const e = entries[cursor];
  return { active, logOpen, typing, cursor, total: entries.length, kind: e && e.kind, who: e && e.who, text: e && e.text, queue: queue.length, auto: autoMode, skip: skipMode, spoken: _spoken };
}
