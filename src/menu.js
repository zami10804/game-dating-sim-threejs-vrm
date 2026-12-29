// src/menu.js — Menu jeda, Pengaturan, Galeri (ending & pencapaian), Mode Minigame,
//               konfirmasi, dan tombol layar judul
// ─────────────────────────────────────────────────────────────────────────────
import { gameState } from './state.js';
import { openBacklog } from './dialog.js';
import { setGuideVisible, updateHUD } from './ui.js';
import { setMusicVolume, setSfxVolume, sfxDialog } from './audio.js';
import {
  getSettings, setSetting, onSettingsChange, resetSettings, wipeAll, flushSave,
  getCheckpoint, clearCheckpoint, getEndings, getPlayCount, ENDING_IDS,
  getAchievements, getMinigameStats, recordMinigame, getPhotos, deletePhoto, MAX_PHOTOS, getAlbum,
  getFragments, hasAllFragments, getTrueEnd, getChapterSaves, useChapterSave, getLetterReply,
} from './save.js';
import { openDiary } from './diary.js';
import { openMap, canOpenMap } from './denah.js';
import { startPhotoMode } from './photo.js';
import { ALBUM_SPOTS, canWalkWithMika } from './album.js';
import { ENDING_INFO, MEMORY_IDS, FRAGMENTS, FRAGMENT_ORDER, TRUE_END_INFO } from './story.js';
import { setPauseUi, requestLock } from './player.js';
import { setMenuKeyHandler } from './input.js';
import { session } from './session.js';
import { L, isEN } from './i18n.js';
import { TOUCH } from './device.js';
import { CAN_FULLSCREEN, NEEDS_MANUAL_INSTALL, isFullscreen, toggleFullscreen, canInstall, promptInstall } from './fullscreen.js';
import { ACHIEVEMENTS, achievementCount, unlock } from './achievements.js';
import { startEngklekMinigame } from './minigame-engklek.js';
import { startSosMinigame } from './minigame-sos.js';
import { startGembokMinigame } from './minigame-gembok.js';
import { startLabirinMinigame } from './minigame-labirin.js';
import { startCongklakMinigame } from './minigame-congklak.js';
import { CHAPTERS } from './flow.js';
import { playlogCount, playlogSessions, downloadPlaylog, clearPlaylog } from './playlog.js';
import { openLetterReply, closeLetterReply, letterReplyOpen } from './letter-reply.js';
import { previewTrack, stopPreview, getPreview } from './audio.js';

// ═══════════════════════════════════════════════════════════════
// GAYA
// ═══════════════════════════════════════════════════════════════
const css = document.createElement('style');
css.textContent = `
  .mn-modal {
    position: fixed; inset: 0; z-index: 650; display: none; align-items: center; justify-content: center;
    background: rgba(5,5,12,.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #e8e6f3;
  }
  .mn-modal.show { display: flex; animation: mnIn .22s ease; }
  @keyframes mnIn { from { opacity: 0; } to { opacity: 1; } }
  .mn-box {
    width: min(620px, calc(100vw - 32px)); max-height: calc(100vh - 40px); overflow: auto;
    background: linear-gradient(180deg, rgba(24,22,38,.98), rgba(14,13,24,.98));
    border: 1px solid rgba(255,255,255,.08); border-radius: 18px;
    box-shadow: 0 24px 70px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.05);
    padding: 26px 30px 22px;
  }
  .mn-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 18px; gap: 12px; }
  .mn-head h3 { font-size: 1.15rem; font-weight: 600; letter-spacing: 1.5px; color: #ff79c6; }
  .mn-head small { color: #9a97b6; font-size: .75rem; letter-spacing: 1px; }
  .mn-section { font-size: .68rem; letter-spacing: 2.5px; text-transform: uppercase; color: #9a97b6; margin: 16px 0 8px; }
  .mn-row {
    display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 16px;
    padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,.05);
  }
  .mn-row:last-child { border-bottom: 0; }
  .mn-label { font-size: .92rem; color: #d8d6e8; }
  .mn-label span { display: block; font-size: .74rem; color: #a5a2c0; margin-top: 2px; }
  .mn-ctrl { display: flex; align-items: center; gap: 10px; }
  .mn-ctrl output { min-width: 44px; text-align: right; font: 600 .8rem ui-monospace, Consolas, monospace; color: #ff9ad5; }
  .mn-modal input[type=range] { width: 190px; accent-color: #ff79c6; cursor: pointer; }
  .mn-seg { display: inline-flex; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); border-radius: 10px; padding: 3px; }
  .mn-seg button {
    font: inherit; font-size: .78rem; color: #a9a7c4; background: none; border: 0; border-radius: 7px;
    padding: 5px 10px; cursor: pointer; transition: background .15s, color .15s;
  }
  .mn-seg button:hover { color: #fff; }
  .mn-seg button.on { background: #ff79c6; color: #1a0d18; font-weight: 700; }
  .mn-seg .mn-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; vertical-align: -1px;
    box-shadow: 0 0 0 1px rgba(255,255,255,.35); }
  .mn-seg.wrap { flex-wrap: wrap; justify-content: flex-end; max-width: 330px; }
  .mn-switch { position: relative; width: 44px; height: 24px; border-radius: 99px; border: 0; cursor: pointer;
    background: #2c2a40; transition: background .2s; }
  .mn-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
    background: #cfcde3; transition: transform .2s, background .2s; }
  .mn-switch.on { background: #ff79c6; }
  .mn-switch.on::after { transform: translateX(20px); background: #fff; }
  .mn-foot { display: flex; gap: 10px; justify-content: space-between; align-items: center; margin-top: 22px; flex-wrap: wrap; }
  .mn-foot .grow { flex: 1; }
  .mn-btn {
    font: inherit; font-size: .85rem; font-weight: 600; letter-spacing: .4px; cursor: pointer;
    padding: 9px 18px; border-radius: 99px; border: 1px solid rgba(255,255,255,.12);
    background: rgba(255,255,255,.04); color: #d8d6e8; transition: border-color .15s, color .15s, background .15s;
  }
  .mn-btn:hover { border-color: #ff79c6; color: #ff9ad5; }
  .mn-btn.primary { background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #140a18; border: 0; }
  .mn-btn.primary:hover { filter: brightness(1.08); color: #140a18; }
  .mn-btn.danger:hover { border-color: #ff5577; color: #ff7a93; }

  .mn-tabs { display: inline-flex; gap: 4px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 3px; }
  .mn-tabs button {
    font: inherit; font-size: .82rem; font-weight: 600; color: #a9a7c4; background: none; border: 0;
    border-radius: 9px; padding: 6px 14px; cursor: pointer;
  }
  .mn-tabs button.on { background: #ff79c6; color: #1a0d18; }
  .mn-album { margin-bottom: 16px; padding: 12px; border-radius: 12px; background: rgba(214,195,160,.08); border: 1px solid rgba(214,195,160,.22); }
  .mn-album h4 { margin: 0 0 8px; font-size: .9rem; color: #e6d6b8; letter-spacing: .5px; }
  .mn-album .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
  .mn-album figure { margin: 0; border-radius: 8px; overflow: hidden; background: #2a2636; border: 1px solid rgba(255,255,255,.08); }
  .mn-album figure img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
  .mn-album figure .ph-empty { aspect-ratio: 16 / 9; display: grid; place-items: center; color: #6f6a85; font-size: 1.4rem; }
  .mn-album figcaption { padding: 4px 8px; font-size: .72rem; color: #c9c6dd; }
  .mn-photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
  .mn-photos .ph { margin: 0; border-radius: 10px; overflow: hidden; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); }
  .mn-photos img { display: block; width: 100%; height: auto; }
  .mn-photos figcaption { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 6px 8px; font-size: .74rem; color: #c9c6dd; }
  .mn-photos figcaption small { color: #8d8aa6; }
  .mn-photos .mn-btn { padding: 4px 8px; font-size: .8rem; }
  .mn-empty { color: #9c99b6; font-size: .88rem; text-align: center; padding: 26px 10px; }
  .mn-gallery { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .mn-card {
    position: relative; border-radius: 14px; padding: 16px 16px 14px; min-height: 128px;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.07); overflow: hidden;
  }
  .mn-card::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 0 0, var(--c, #444) 0, transparent 60%); opacity: .16; pointer-events: none; }
  .mn-card .ic { font-size: 1.6rem; }
  .mn-card .tt { font-weight: 700; letter-spacing: 1px; margin: 6px 0 4px; color: var(--c); }
  .mn-card .ds { font-size: .8rem; color: #b5b3cc; line-height: 1.5; }
  .mn-card .dt { position: absolute; top: 14px; right: 14px; font-size: .68rem; color: #9a97b6; letter-spacing: .5px; }
  .mn-card.locked { --c: #55536c; }
  .mn-card.locked .ic { filter: grayscale(1); opacity: .35; }
  .mn-card.locked .tt { color: #9a97b6; }
  .mn-card.locked .ds { color: #a5a2c0; font-style: italic; }
  .mn-card.wide { grid-column: 1 / -1; min-height: 0; }
  .mn-frags {
    margin-top: 14px; padding: 14px 18px; border-radius: 12px;
    background: linear-gradient(160deg, #3a3125, #2c251c); border: 1px solid #6b5a3e;
    color: #e3d6ba; font-family: Georgia, serif; font-size: .86rem; line-height: 1.65;
  }
  .mn-frags h4 { margin: 0 0 8px; font: 600 .7rem 'Segoe UI', sans-serif; letter-spacing: 2px; text-transform: uppercase; color: #c9a86a; }
  .mn-frags p { margin: 0 0 6px; font-style: italic; }
  .mn-frags p.lk { color: #7d6f57; font-style: normal; letter-spacing: 3px; }
  .mn-ach { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .mn-ach .a {
    display: flex; gap: 12px; align-items: center; padding: 10px 12px; border-radius: 12px;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.07);
  }
  .mn-ach .a .i { font-size: 1.4rem; width: 32px; text-align: center; flex: none; }
  .mn-ach .a b { display: block; font-size: .85rem; color: #ffd76a; letter-spacing: .4px; }
  .mn-ach .a span { display: block; font-size: .74rem; color: #a9a7c4; line-height: 1.45; margin-top: 2px; }
  .mn-ach .a.locked .i { filter: grayscale(1); opacity: .3; }
  .mn-ach .a.locked b { color: #9a97b6; }
  .mn-stats { display: flex; gap: 18px; margin-top: 16px; font-size: .8rem; color: #8b89a6; flex-wrap: wrap; }
  .mn-stats b { color: #ff9ad5; }

  .mg-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .mg-card { position: relative; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 6px;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.07); }
  .mg-card.just { border-color: #ff79c6; box-shadow: 0 0 0 1px #ff79c6 inset; }
  .mg-card .ic { font-size: 1.7rem; }
  .mg-card .tt { font-weight: 700; color: #ff9ad5; letter-spacing: .6px; }
  .mg-card .ds { font-size: .78rem; color: #a9a7c4; line-height: 1.5; flex: 1; }
  .mg-card .st { font-size: .74rem; color: #a5a2c0; }
  .mg-card .st b { color: #e8e6f3; }
  .mg-card .res { font-size: .78rem; font-weight: 700; min-height: 1em; }
  .mg-card .res.win { color: #50fa7b; } .mg-card .res.lose { color: #ffb86c; }
  .mg-card .won { position: absolute; top: 12px; right: 14px; font-size: .68rem; color: #50fa7b; letter-spacing: 1px; }
  .mg-card .mn-btn { align-self: flex-start; margin-top: 4px; }

  /* Galeri → Alur cerita */
  .fl-map { display: flex; flex-direction: column; gap: 8px; }
  .fl-row { display: grid; grid-template-columns: minmax(170px, 230px) 1fr; gap: 12px; align-items: center; position: relative; }
  .fl-node { position: relative; padding: 10px 14px; border-radius: 12px; font-size: .84rem; font-weight: 700; letter-spacing: .3px;
    background: rgba(255,121,198,.12); border: 1px solid rgba(255,121,198,.45); color: #ffd1ea; }
  .fl-node small { display: block; font-weight: 500; font-size: .7rem; color: #a9a7c4; margin-top: 2px; }
  .fl-node.off { background: rgba(255,255,255,.03); border-color: rgba(255,255,255,.08); color: #9a97b6; }
  .fl-row + .fl-row .fl-node::before { content: ''; position: absolute; left: 22px; top: -9px; width: 2px; height: 8px; background: rgba(255,121,198,.45); }
  .fl-side { display: flex; flex-wrap: wrap; gap: 6px; }
  .fl-chip { font-size: .72rem; padding: 4px 9px; border-radius: 99px; background: rgba(255,255,255,.05); border: 1px dashed rgba(255,255,255,.14); color: #8b89a6; }
  .fl-chip.on { border-style: solid; border-color: rgba(80,250,123,.45); color: #c9f7d6; background: rgba(80,250,123,.08); }
  .fl-ends { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 6px; }
  .fl-end { text-align: center; padding: 10px 6px; border-radius: 12px; font-size: .78rem; font-weight: 700; border: 1px solid var(--c); color: var(--c); background: color-mix(in srgb, var(--c) 10%, transparent); }
  .fl-end.off { border-color: rgba(255,255,255,.08); color: #9a97b6; background: rgba(255,255,255,.03); }
  .fl-end .i { font-size: 1.3rem; display: block; }
  .fl-true { margin-top: 8px; text-align: center; }
  /* Galeri → Musik */
  .jb-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .jb-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; cursor: pointer; text-align: left; font: inherit; color: #e8e6f3;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.07); }
  .jb-item:hover, .jb-item:focus-visible { border-color: rgba(255,121,198,.5); outline: none; }
  .jb-item.on { border-color: #ff79c6; background: rgba(255,121,198,.12); }
  .jb-item .i { font-size: 1.3rem; width: 28px; text-align: center; }
  .jb-item b { display: block; font-size: .84rem; }
  .jb-item span { display: block; font-size: .72rem; color: #a9a7c4; }
  /* Pilih Babak */
  #mn-chapters .ch-list { display: flex; flex-direction: column; gap: 8px; }
  #mn-chapters .ch-item { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; text-align: left; font: inherit; cursor: pointer; color: #e8e6f3;
    background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.08); }
  #mn-chapters .ch-item:hover:not(:disabled), #mn-chapters .ch-item:focus-visible { border-color: #ff79c6; outline: none; }
  #mn-chapters .ch-item:disabled { cursor: default; opacity: .45; }
  #mn-chapters .ch-item .n { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 800;
    background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #170b1b; }
  #mn-chapters .ch-item b { display: block; font-size: .9rem; }
  #mn-chapters .ch-item span { display: block; font-size: .74rem; color: #a9a7c4; margin-top: 2px; }
  @media (max-width: 560px) { .fl-row { grid-template-columns: 1fr; } .fl-ends, .jb-list { grid-template-columns: repeat(2, 1fr); } }

  #mn-confirm { z-index: 720; }
  #mn-confirm .mn-box { width: min(420px, calc(100vw - 32px)); text-align: center; }
  #mn-confirm h3 { color: #f1eff9; font-weight: 600; font-size: 1.1rem; margin-bottom: 10px; }
  #mn-confirm p { color: #a9a7c4; font-size: .9rem; line-height: 1.6; }
  #mn-confirm .mn-foot { justify-content: center; }
  @media (max-width: 560px) {
    .mn-gallery, .mn-ach, .mg-grid { grid-template-columns: 1fr; }
    .mn-row { grid-template-columns: 1fr; }
  }
  @media (max-height: 520px) { .mn-box { padding: 16px 18px 14px; max-height: calc(100vh - 16px); } }
`;
document.head.appendChild(css);

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ═══════════════════════════════════════════════════════════════
// KONFIRMASI
// ═══════════════════════════════════════════════════════════════
const confirmEl = el(`
  <div class="mn-modal" id="mn-confirm" role="dialog" aria-modal="true">
    <div class="mn-box">
      <h3></h3><p></p>
      <div class="mn-foot">
        <button class="mn-btn" data-c="no">${L('Batal', 'Cancel')}</button>
        <button class="mn-btn primary" data-c="yes">${L('Ya', 'Yes')}</button>
      </div>
    </div>
  </div>`);
document.body.appendChild(confirmEl);
let _confirmResolve = null;

/** Dialog konfirmasi bergaya game (pengganti window.confirm). */
export function confirmDialog(title, message, yesLabel = L('Ya', 'Yes')) {
  confirmEl.querySelector('h3').textContent = title;
  confirmEl.querySelector('p').textContent = message;
  confirmEl.querySelector('[data-c="yes"]').textContent = yesLabel;
  confirmEl.classList.add('show');
  return new Promise(resolve => { _confirmResolve = resolve; });
}
function closeConfirm(result) {
  confirmEl.classList.remove('show');
  const r = _confirmResolve; _confirmResolve = null;
  if (r) r(result);
}
confirmEl.addEventListener('click', e => {
  const c = e.target.closest('[data-c]');
  if (c) closeConfirm(c.dataset.c === 'yes');
  else if (e.target === confirmEl) closeConfirm(false);
});

// ═══════════════════════════════════════════════════════════════
// PENGATURAN
// ═══════════════════════════════════════════════════════════════
const TEXT_SPEEDS = [L('Lambat', 'Slowest'), L('Pelan', 'Slow'), 'Normal', L('Cepat', 'Fast'), L('Instan', 'Instant')];
const AUTO_DELAYS = [L('Cepat', 'Short'), 'Normal', L('Lambat', 'Long')];
const GRAPHICS = [['rendah', L('Rendah', 'Low')], ['sedang', L('Sedang', 'Medium')], ['tinggi', L('Tinggi', 'High')]];
const TOUCH_MODES = [['auto', L('Otomatis', 'Auto')], ['on', L('Aktif', 'On')], ['off', L('Mati', 'Off')]];
const LANGS = [['id', 'Indonesia'], ['en', 'English']];
const VIEWS = [['fp', L('Orang pertama', 'First person')], ['tp', L('Orang ketiga', 'Third person')]];
const TEXT_SIZES = [['normal', 'Normal'], ['besar', L('Besar', 'Large')], ['sangat', L('Sangat besar', 'Extra large')]];
const RENDER_SCALE_OPTS = [[1, '100%'], [0.85, '85%'], [0.7, '70%']];
const DIFFICULTIES = [['cerita', L('Cerita', 'Story')], ['normal', 'Normal'], ['tantangan', L('Tantangan', 'Challenge')]];
const dot = c => `<i class="mn-dot" style="background:${c}"></i>`;
const JACKETS = [
  ['hitam', dot('#1b1b20') + L('Hitam', 'Black')], ['navy', dot('#2e4280') + 'Navy'],
  ['marun', dot('#802230') + L('Marun', 'Maroon')], ['hijau', dot('#3e5838') + L('Hijau', 'Green')],
  ['abu', dot('#767880') + L('Abu', 'Grey')],
];
const HAIRS = [
  ['asli', dot('#3e3432') + L('Asli', 'Original')], ['hitam', dot('#18161a') + L('Hitam', 'Black')],
  ['cokelat', dot('#805230') + L('Cokelat', 'Brown')], ['abu', dot('#9e9ea6') + L('Abu', 'Ash')],
];

const seg = (key, items, str = false) =>
  `<div class="mn-seg" data-seg="${key}"${str ? ' data-str="1"' : ''}>${items.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>`;

const settingsEl = el(`
  <div class="mn-modal" id="mn-settings" role="dialog" aria-modal="true" aria-label="${L('Pengaturan', 'Settings')}">
    <div class="mn-box">
      <div class="mn-head"><h3>⚙ ${L('Pengaturan', 'Settings')}</h3><small>${L('tersimpan otomatis', 'saved automatically')}</small></div>

      <div class="mn-section">${L('Suara', 'Sound')}</div>
      <div class="mn-row"><div class="mn-label">${L('Musik', 'Music')}</div>
        <div class="mn-ctrl"><input type="range" min="0" max="100" data-s="musicVol"><output></output></div></div>
      <div class="mn-row"><div class="mn-label">${L('Efek suara & suasana', 'Sound effects & ambience')}</div>
        <div class="mn-ctrl"><input type="range" min="0" max="100" data-s="sfxVol"><output></output></div></div>

      <div class="mn-section">${L('Kontrol', 'Controls')}</div>
      <div class="mn-row"><div class="mn-label">${TOUCH ? L('Sensitivitas geser layar', 'Touch look sensitivity') : L('Sensitivitas mouse', 'Mouse sensitivity')}</div>
        <div class="mn-ctrl"><input type="range" min="30" max="200" step="5" data-s="mouseSens"><output></output></div></div>
      <div class="mn-row"><div class="mn-label">${L('Kontrol layar sentuh', 'Touch controls')}<span>${L('joystick & tombol di layar — berlaku setelah dimuat ulang', 'on-screen joystick & buttons — applies after reloading')}</span></div>
        ${seg('touch', TOUCH_MODES, true)}</div>
      <div class="mn-row"><div class="mn-label">🎮 Gamepad<span>${L('terdeteksi otomatis — stik kiri jalan, stik kanan melihat, A interaksi, Start jeda', 'detected automatically — left stick moves, right stick looks, A interacts, Start pauses')}</span></div>
        <div class="mn-ctrl"><output class="mn-gp-status"></output></div></div>

      <div class="mn-section">${L('Permainan', 'Gameplay')}</div>
      <div class="mn-row"><div class="mn-label">${L('Tingkat kesulitan minigame', 'Minigame difficulty')}<span>${L('Cerita: waktu longgar & bantuan · Tantangan: lebih cepat, lawan lebih pintar', 'Story: relaxed timers & help · Challenge: faster, smarter opponent')}</span></div>
        ${seg('difficulty', DIFFICULTIES, true)}</div>

      <div class="mn-section">${L('Dialog', 'Dialogue')}</div>
      <div class="mn-row"><div class="mn-label">${L('Kecepatan teks', 'Text speed')}</div>
        ${seg('textSpeed', TEXT_SPEEDS.map((t, i) => [i + 1, t]))}</div>
      <div class="mn-row"><div class="mn-label">${L('Jeda mode Auto', 'Auto mode delay')}<span>${L('waktu tunggu sebelum baris berikutnya', 'wait before the next line')}</span></div>
        ${seg('autoDelay', AUTO_DELAYS.map((t, i) => [i + 1, t]))}</div>
      <div class="mn-row"><div class="mn-label">${L('Skip juga teks yang belum pernah dibaca', 'Skip unread text too')}<span>${L('bila mati, Skip berhenti di teks baru', 'when off, Skip stops at new text')}</span></div>
        <button class="mn-switch" data-t="skipUnread" aria-label="${L('Skip teks baru', 'Skip unread text')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Ukuran teks', 'Text size')}<span>${L('dialog, riwayat & balon ucapan', 'dialogue, log & speech bubbles')}</span></div>
        ${seg('textSize', TEXT_SIZES, true)}</div>
      <div class="mn-row"><div class="mn-label">${L('Kontras tinggi', 'High contrast')}<span>${L('kotak dialog hitam pekat, teks putih tegas', 'solid black dialogue box with crisp white text')}</span></div>
        <button class="mn-switch" data-t="highContrast" aria-label="${L('Kontras tinggi', 'High contrast')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Suara bicara tokoh', 'Character voices')}<span>${L('gumaman bersuku kata (bukan kata sungguhan) — nada & warna suara berbeda untuk Mika, Cuking & Rara, ikut ekspresi', 'syllable babble (not real words) — pitch & timbre differ for Mika, Cuking & Rara and follow their mood')}</span></div>
        <button class="mn-switch" data-t="typeBlips" aria-label="${L('Suara bicara tokoh', 'Character voices')}"></button></div>

      <div class="mn-section">${L('Tampilan', 'Display')}</div>
      <div class="mn-row"><div class="mn-label">${L('Kualitas grafis', 'Graphics quality')}<span>${L('Tinggi: + bloom, warna per lokasi, rumput & daun penuh · Rendah: tanpa bayangan & efek, cocok untuk ponsel', 'High: + bloom, per-area colour, full grass & leaves · Low: no shadows or effects, best for phones')}</span></div>
        ${seg('graphics', GRAPHICS, true)}</div>
      <div class="mn-row"><div class="mn-label">${L('Grafis adaptif', 'Adaptive graphics')}<span>${L('bila FPS di bawah 30 selama 5 detik, kualitas diturunkan otomatis', 'if FPS stays below 30 for 5 seconds, quality is lowered automatically')}</span></div>
        <button class="mn-switch" data-t="autoGraphics" aria-label="${L('Grafis adaptif', 'Adaptive graphics')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Resolusi render', 'Render resolution')}<span>${L('lebih kecil = lebih ringan, sedikit lebih buram', 'lower = lighter, slightly softer image')}</span></div>
        ${seg('renderScale', RENDER_SCALE_OPTS)}</div>
      <div class="mn-row"><div class="mn-label">${L('Sudut kamera', 'Camera view')}<span>${TOUCH ? L('tombol 🎥 saat menjelajah', 'the 🎥 button while exploring') : L('tekan V saat menjelajah', 'press V while exploring')}</span></div>
        ${seg('view', VIEWS, true)}</div>
      <div class="mn-row"><div class="mn-label">${L('Kompas & penanda tujuan', 'Compass & objective markers')}<span>${L('matikan untuk menjelajah tanpa panduan', 'turn off to explore without guidance')}</span></div>
        <button class="mn-switch" data-t="showGuide" aria-label="${L('Panduan', 'Guide')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Efek gerak kamera', 'Camera motion effects')}<span>${L('kamera bergoyang saat berjalan & melebar saat lari', 'head bob while walking & wider view while running')}</span></div>
        <button class="mn-switch" data-t="headBob" aria-label="${L('Efek gerak kamera', 'Camera motion effects')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Tampilkan FPS', 'Show FPS')}<span>${L('untuk uji di HP/laptop: FPS, frame terlambat (ms), draw call & tingkat grafis', 'for device testing: FPS, slowest frame (ms), draw calls & graphics level')}</span></div>
        <button class="mn-switch" data-t="showFps" aria-label="FPS"></button></div>
      ${CAN_FULLSCREEN ? `<div class="mn-row"><div class="mn-label">${L('Layar penuh', 'Fullscreen')}${TOUCH ? `<span>${L('menyala sendiri saat layar disentuh', 'turns on by itself when you touch the screen')}</span>` : ''}</div>
        <button class="mn-switch" data-t="fullscreen" aria-label="${L('Layar penuh', 'Fullscreen')}"></button></div>` : ''}

      <div class="mn-section">${L('Penampilan Cuking', "Cuking's look")}</div>
      <div class="mn-row"><div class="mn-label">${L('Warna jaket', 'Jacket colour')}<span>${L('terlihat di kamera orang ketiga, bayangan & lengan', 'visible in third person, shadows & sleeves')}</span></div>
        <div class="mn-seg wrap" data-seg="jacketColor" data-str="1">${JACKETS.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div></div>
      <div class="mn-row"><div class="mn-label">${L('Warna rambut', 'Hair colour')}</div>
        <div class="mn-seg wrap" data-seg="hairColor" data-str="1">${HAIRS.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div></div>
      <div class="mn-row"><div class="mn-label">${L('Pakaian Mika', "Mika's outfit")}<span>${L('Kamis = hari batik; saat hujan Mika memakai kardigan', 'Thursday = batik day; when it rains Mika wears a cardigan')}</span></div>
        <div class="mn-seg wrap" data-seg="mikaOutfit" data-str="1"><button data-v="kamis">${L('Seragam Kamis', 'Thursday uniform')}</button><button data-v="asli">${L('Pakaian asli model', 'Original outfit')}</button></div></div>

      <div class="mn-section">${L('Playtest', 'Playtest')}</div>
      <div class="mn-row"><div class="mn-label">${L('Log playtest lokal', 'Local playtest log')}<span>${L('mencatat babak, pilihan, minigame, ending & FPS — hanya di perangkat ini, tidak dikirim ke mana pun', 'records chapters, choices, minigames, endings & FPS — only on this device, never sent anywhere')}</span></div>
        <button class="mn-switch" data-t="playlog" aria-label="${L('Log playtest', 'Playtest log')}"></button></div>
      <div class="mn-row"><div class="mn-label">${L('Data log', 'Log data')}<span class="mn-log-count"></span></div>
        <div class="mn-seg wrap"><button data-a="log-csv">⬇ CSV</button><button data-a="log-json">⬇ JSON</button><button data-a="log-clear">🗑 ${L('Hapus', 'Clear')}</button></div></div>

      <div class="mn-section">${L('Bahasa', 'Language')}</div>
      <div class="mn-row"><div class="mn-label">${L('Bahasa permainan', 'Game language')}<span>${L('halaman akan dimuat ulang', 'the page will reload')}</span></div>
        ${seg('lang', LANGS, true)}</div>

      <div class="mn-foot">
        <button class="mn-btn" data-a="reset">${L('Kembalikan default', 'Restore defaults')}</button>
        <button class="mn-btn danger" data-a="wipe">${L('Hapus semua data', 'Erase all data')}</button>
        <span class="grow"></span>
        <button class="mn-btn primary" data-a="close">${L('Selesai', 'Done')}</button>
      </div>
    </div>
  </div>`);
document.body.appendChild(settingsEl);

function fmtSetting(key, v) {
  if (key === 'mouseSens') return v.toFixed(2).replace(/0$/, '') + '×';
  return Math.round(v * 100) + '%';
}

function renderSettings() {
  const s = getSettings();
  settingsEl.querySelectorAll('input[type=range]').forEach(inp => {
    const k = inp.dataset.s;
    inp.value = Math.round(s[k] * 100);
    inp.nextElementSibling.textContent = fmtSetting(k, s[k]);
  });
  settingsEl.querySelectorAll('.mn-seg').forEach(sg => {
    const v = String(s[sg.dataset.seg]);
    sg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  settingsEl.querySelectorAll('.mn-switch').forEach(sw => {
    const k = sw.dataset.t;
    const on = k === 'fullscreen' ? isFullscreen() : !!s[k];
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-pressed', on);
  });
  const lc = settingsEl.querySelector('.mn-log-count');
  if (lc) lc.textContent = L(`${playlogCount()} catatan · ${playlogSessions()} sesi — lampirkan ke lembar observasi (docs/playtest.md)`,
    `${playlogCount()} entries · ${playlogSessions()} sessions — attach to the observation sheet (docs/playtest.md)`);
  const gp = settingsEl.querySelector('.mn-gp-status');
  if (gp) {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(p => p && p.connected) : [];
    gp.textContent = pads.length ? L('terhubung', 'connected') : L('tidak ada', 'none');
    gp.style.color = pads.length ? '#50fa7b' : '#a5a2c0';
  }
}
// Grafis/resolusi bisa diturunkan otomatis (perf.js) saat Pengaturan terbuka
onSettingsChange(() => { if (settingsEl.classList.contains('show')) renderSettings(); });

/** Pengaturan yang butuh muat ulang halaman (bahasa, mode sentuh). */
async function changeWithReload(key, value) {
  if (getSettings()[key] === value) return;
  const inGame = gameState.current !== 'START' || session.introDone;
  const ok = await confirmDialog(
    key === 'lang' ? L('Ganti bahasa?', 'Change language?') : L('Ubah kontrol layar sentuh?', 'Change touch controls?'),
    L('Halaman akan dimuat ulang.', 'The page will reload.')
      + (inGame ? ' ' + L('Progres sejak checkpoint terakhir tidak ikut tersimpan.', 'Progress since the last checkpoint will not be kept.') : ''),
    L('Muat ulang', 'Reload'));
  if (!ok) { renderSettings(); return; }
  setSetting(key, value);
  flushSave();
  const url = new URL(window.location.href);
  url.searchParams.delete(key === 'lang' ? 'lang' : 'touch'); // URL tidak boleh mengalahkan pilihan baru
  window.location.replace(url.toString());
}

settingsEl.addEventListener('input', e => {
  const inp = e.target.closest('input[type=range]');
  if (!inp) return;
  const k = inp.dataset.s;
  const v = Number(inp.value) / 100;
  setSetting(k, v);
  inp.nextElementSibling.textContent = fmtSetting(k, v);
});
settingsEl.addEventListener('change', e => {
  if (e.target.matches('input[data-s="sfxVol"]')) sfxDialog(); // contoh suara
});
settingsEl.addEventListener('click', async e => {
  if (e.target === settingsEl) { closeSettings(); return; }
  const segBtn = e.target.closest('.mn-seg button:not([data-a])');
  if (segBtn) {
    const sg = segBtn.parentElement;
    const key = sg.dataset.seg;
    const value = sg.dataset.str ? segBtn.dataset.v : Number(segBtn.dataset.v);
    if (key === 'lang' || key === 'touch') { await changeWithReload(key, value); return; }
    setSetting(key, value);
    renderSettings();
    return;
  }
  const sw = e.target.closest('.mn-switch');
  if (sw) {
    const k = sw.dataset.t;
    if (k === 'fullscreen') {
      await toggleFullscreen();
    } else {
      setSetting(k, !getSettings()[k]);
    }
    renderSettings();
    return;
  }
  const a = e.target.closest('[data-a]');
  if (!a) return;
  if (a.dataset.a === 'close') closeSettings();
  else if (a.dataset.a === 'log-csv' || a.dataset.a === 'log-json') {
    if (!playlogCount()) { a.textContent = L('kosong', 'empty'); setTimeout(renderSettingsLogButtons, 1200); return; }
    downloadPlaylog(a.dataset.a === 'log-json' ? 'json' : 'csv');
  } else if (a.dataset.a === 'log-clear') {
    const ok = await confirmDialog(L('Hapus log playtest?', 'Clear the playtest log?'),
      L(`${playlogCount()} catatan di perangkat ini akan dihapus.`, `${playlogCount()} entries on this device will be deleted.`), L('Hapus', 'Clear'));
    if (ok) { clearPlaylog(); renderSettings(); }
  }
  else if (a.dataset.a === 'reset') { resetSettings(); renderSettings(); }
  else if (a.dataset.a === 'wipe') {
    const ok = await confirmDialog(L('Hapus semua data?', 'Erase all data?'),
      L('Pengaturan, galeri ending, pencapaian, rekor minigame, checkpoint & Pilih Babak, balasan surat, log playtest, dan catatan teks yang sudah dibaca akan dihapus. Tindakan ini tidak bisa dibatalkan.',
        'Settings, the ending gallery, achievements, minigame records, the checkpoint & chapter select, your letter reply, the playtest log and read-text history will be erased. This cannot be undone.'),
      L('Hapus', 'Erase'));
    if (ok) { wipeAll(); clearPlaylog(); window.location.reload(); }
  }
});
document.addEventListener('fullscreenchange', () => { if (settingsEl.classList.contains('show')) renderSettings(); });
function renderSettingsLogButtons() {
  const b = settingsEl.querySelectorAll('[data-a^="log-"]');
  if (b.length === 3) { b[0].textContent = '⬇ CSV'; b[1].textContent = '⬇ JSON'; b[2].textContent = `🗑 ${L('Hapus', 'Clear')}`; }
}

export function openSettings() { renderSettings(); settingsEl.classList.add('show'); }
export function closeSettings() { settingsEl.classList.remove('show'); }

// Terapkan pengaturan saat dimuat & setiap berubah
function applySettings(s) {
  setMusicVolume(s.musicVol);
  setSfxVolume(s.sfxVol);
  setGuideVisible(s.showGuide);
}
applySettings(getSettings());
onSettingsChange((k, v, s) => applySettings(s));

// ═══════════════════════════════════════════════════════════════
// GALERI: ENDING & PENCAPAIAN
// ═══════════════════════════════════════════════════════════════
const galleryEl = el(`
  <div class="mn-modal" id="mn-gallery" role="dialog" aria-modal="true" aria-label="${L('Galeri', 'Gallery')}">
    <div class="mn-box">
      <div class="mn-head">
        <div class="mn-tabs" role="tablist">
          <button data-tab="endings" role="tab">🏆 Ending</button>
          <button data-tab="ach" role="tab">🎖 ${L('Pencapaian', 'Achievements')}</button>
          <button data-tab="photos" role="tab">📷 ${L('Foto', 'Photos')}</button>
          <button data-tab="flow" role="tab">🗺 ${L('Alur', 'Story Map')}</button>
          <button data-tab="music" role="tab">🎵 ${L('Musik', 'Music')}</button>
        </div>
        <small class="gl-count"></small>
      </div>
      <div class="gl-body"></div>
      <div class="mn-stats"></div>
      <div class="mn-foot"><span class="grow"></span><button class="mn-btn primary" data-a="close">${L('Tutup', 'Close')}</button></div>
    </div>
  </div>`);
document.body.appendChild(galleryEl);
let galleryTab = 'endings';

function fmtDate(ts) {
  try { return new Date(ts).toLocaleDateString(isEN ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch (e) { return ''; }
}

function renderGallery() {
  galleryEl.querySelectorAll('.mn-tabs button').forEach(b => {
    const on = b.dataset.tab === galleryTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  const body = galleryEl.querySelector('.gl-body');
  const stats = galleryEl.querySelector('.mn-stats');
  if (galleryTab === 'endings') {
    const got = getEndings();
    const n = ENDING_IDS.filter(k => got[k]).length;
    galleryEl.querySelector('.gl-count').textContent = L(`${n} / ${ENDING_IDS.length} terbuka`, `${n} / ${ENDING_IDS.length} unlocked`);
    body.innerHTML = `<div class="mn-gallery">${ENDING_IDS.map(id => {
      const info = ENDING_INFO[id];
      const open = !!got[id];
      return `
        <div class="mn-card ${open ? '' : 'locked'}" style="--c:${info.color}">
          ${open ? `<div class="dt">${fmtDate(got[id])}</div>` : ''}
          <div class="ic">${open ? info.icon : '🔒'}</div>
          <div class="tt">${open ? info.title : '???'}</div>
          <div class="ds">${open ? info.blurb : L('Petunjuk: ', 'Hint: ') + info.hint}</div>
        </div>`;
    }).join('')}${trueEndCard()}</div>${fragmentsHtml()}`;
    const plays = getPlayCount();
    stats.innerHTML = plays
      ? `<span>${L(`Sudah tamat <b>${plays}×</b>`, `Finished <b>${plays}×</b>`)}</span><span>${L('✦ New Game+ aktif — beberapa dialog berubah', '✦ New Game+ active — some dialogue changes')}</span>`
      : `<span>${L('Belum pernah tamat. Selesaikan cerita untuk membuka ending pertama.', 'Not finished yet. Complete the story to unlock your first ending.')}</span>`;
  } else if (galleryTab === 'flow') {
    renderFlowTab(body, stats);
  } else if (galleryTab === 'music') {
    renderMusicTab(body, stats);
  } else if (galleryTab === 'photos') {
    const photos = getPhotos();
    galleryEl.querySelector('.gl-count').textContent = `${photos.length} / ${MAX_PHOTOS}`;
    const album = getAlbum();
    const albumOn = canWalkWithMika() || Object.keys(album).length > 0;
    const albumHtml = albumOn ? `<div class="mn-album"><h4>📒 ${L('Album Kenaikan Kelas', 'Year-End Album')} — ${ALBUM_SPOTS.filter(s => album[s.id]).length}/${ALBUM_SPOTS.length}</h4>
      <div class="grid">${ALBUM_SPOTS.map(s => `<figure>${album[s.id] ? `<img src="${album[s.id].img}" alt="${esc(s.name)}" loading="lazy">` : '<div class="ph-empty">📷</div>'}
        <figcaption>${esc(s.name)}</figcaption></figure>`).join('')}</div></div>` : '';
    body.innerHTML = albumHtml + (photos.length
      ? `<div class="mn-photos">${photos.map(p => `
          <figure class="ph">
            <img src="${p.img}" alt="${esc(p.place || 'Foto')}" loading="lazy">
            <figcaption><span>${esc(p.place || '')}<br><small>${fmtDate(p.t)}</small></span>
              <button class="mn-btn" data-del-photo="${p.t}" title="${L('Hapus', 'Delete')}">🗑</button></figcaption>
          </figure>`).join('')}</div>`
      : `<p class="mn-empty">${TOUCH
        ? L('Belum ada foto. Pilih 📷 Mode Foto di menu jeda untuk memotret.', 'No photos yet. Choose 📷 Photo Mode in the pause menu to take one.')
        : L('Belum ada foto. Tekan [P] saat menjelajah (atau 📷 Mode Foto di menu jeda) untuk memotret.', 'No photos yet. Press [P] while exploring (or 📷 Photo Mode in the pause menu) to take one.')}</p>`);
    stats.innerHTML = `<span>${L(`Foto ukuran penuh langsung diunduh. Galeri menyimpan ${MAX_PHOTOS} foto terakhir.`, `Full-size photos are downloaded. The gallery keeps the last ${MAX_PHOTOS}.`)}</span>`;
  } else {
    const got = getAchievements();
    const { got: n, total } = achievementCount();
    galleryEl.querySelector('.gl-count').textContent = L(`${n} / ${total} terbuka`, `${n} / ${total} unlocked`);
    body.innerHTML = `<div class="mn-ach">${ACHIEVEMENTS.map(a => {
      const open = !!got[a.id];
      return `<div class="a ${open ? '' : 'locked'}" title="${open ? esc(fmtDate(got[a.id])) : ''}">
        <div class="i">${a.icon}</div>
        <div><b>${esc(a.title)}</b><span>${esc(a.desc)}</span></div>
      </div>`;
    }).join('')}</div>`;
    stats.innerHTML = `<span>${L('Pencapaian tersimpan lintas permainan.', 'Achievements carry over between playthroughs.')}</span>`;
  }
}

/** Kartu True End (di luar hitungan 4 ending). */
function trueEndCard() {
  const te = getTrueEnd();
  if (te) {
    const info = TRUE_END_INFO[te];
    const rep = getLetterReply();
    return `<div class="mn-card wide" style="--c:${info.color}"><div class="ic">${info.icon}</div>
      <div class="tt">${info.title}</div><div class="ds">${info.blurb}</div>
      ${rep ? `<div class="ds" style="margin-top:8px;font-style:italic">✉ ${L('Balasanmu', 'Your reply')}: "${esc(rep.text.length > 140 ? rep.text.slice(0, 140) + '…' : rep.text)}"</div>` : ''}
      <button class="mn-btn" data-a="reply" style="margin-top:10px">✉ ${rep ? L('Baca / ubah balasan', 'Read / edit your reply') : L('Tulis balasan untuk M', 'Write a reply to M')}</button></div>`;
  }
  return `<div class="mn-card wide locked"><div class="ic">📜</div><div class="tt">True End</div>
    <div class="ds">${hasAllFragments()
      ? L('Surat sudah utuh. Temui Mika di bangku taman sekali lagi...', 'The letter is whole. Meet Mika on the garden bench once more...')
      : L('Petunjuk: setiap ending menyimpan satu potong surat. Kumpulkan keempatnya.', 'Hint: every ending holds one piece of the letter. Collect all four.')}</div></div>`;
}

/** Potongan surat yang sudah terkumpul, urut sesuai isi surat. */
function fragmentsHtml() {
  const got = getFragments();
  return `<div class="mn-frags"><h4>📜 ${L('Fragmen surat', 'Letter fragments')} ${got.length}/${FRAGMENT_ORDER.length}</h4>
    ${FRAGMENT_ORDER.map(k => (got.includes(k) ? `<p>"${esc(FRAGMENTS[k].text)}"</p>` : '<p class="lk">· · · · · ·</p>')).join('')}</div>`;
}

export function openGallery(tab) {
  if (tab) galleryTab = tab;
  renderGallery();
  galleryEl.classList.add('show');
}
function closeGallery() { stopPreview(); galleryEl.classList.remove('show'); }
window.addEventListener('game:letter-reply', () => { if (galleryEl.classList.contains('show')) renderGallery(); });
galleryEl.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { if (t.dataset.tab !== 'music') stopPreview(); galleryTab = t.dataset.tab; renderGallery(); return; }
  const tr = e.target.closest('[data-track]');
  if (tr) { if (getPreview() === tr.dataset.track) stopPreview(); else previewTrack(tr.dataset.track); renderGallery(); return; }
  const rp = e.target.closest('[data-a="reply"]');
  if (rp) { openLetterReply(); return; }
  const del = e.target.closest('[data-del-photo]');
  if (del) {
    confirmDialog(L('Hapus foto ini?', 'Delete this photo?'), L('Foto yang dihapus tidak bisa dikembalikan.', 'A deleted photo cannot be restored.'), L('Hapus', 'Delete'))
      .then(yes => { if (yes) { deletePhoto(+del.dataset.delPhoto); renderGallery(); } });
    return;
  }
  if (e.target === galleryEl || e.target.closest('[data-a="close"]')) closeGallery();
});

// ── Galeri → Alur cerita ───────────────────────────────────────
// Babak & cabang yang sudah pernah dilalui. Babak tercatat lewat Pilih Babak
// (checkpoint tiap babak); cabang samping dibaca dari pencapaian.
const FLOW = [
  { id: 'B1', sub: L('catatan di meja · piket · Engklek', 'note on the desk · duty · Hopscotch'),
    side: [['piket', '🧹', L('Piket bersama Mika', 'Duty with Mika')], ['engklek', '🦶', L('Menang Engklek', 'Won Hopscotch')]] },
  { id: 'B2', sub: L('lorong · kelas-kelas lain · SOS', 'hallway · other classes · SOS'),
    side: [['kantin', '🍞', L('Kantin & Rara', 'Canteen & Rara')], ['congklak', '🌰', L('Congklak lawan Rara', 'Congklak vs Rara')],
      ['kucing', '🐈', L('Oyen si kucing', 'Oyen the cat')], ['detektif', '🔎', L('4 petunjuk gembok', '4 padlock clues')], ['sos', '🃏', L('Menang SOS', 'Won SOS')]] },
  { id: 'B3', sub: L('ujung lorong · kenangan · petak umpet', 'hallway end · memories · hide-and-seek'),
    side: [['surat', '💌', L('Surat bersegel', 'Sealed letter')], ['kenangan', '✦', L('Semua kenangan', 'All memories')], ['petakumpet', '🙈', L('Petak umpet', 'Hide-and-seek')]] },
  { id: 'B4', sub: L('gembok kode 4 digit', '4-digit padlock'), side: [['gembok', '🔓', L('Tanpa Riwayat Dialog', 'Without the log')]] },
  { id: 'B5', sub: L('labirin menuju taman', 'maze to the garden'), side: [['labirin', '🌀', L('Keluar tepat waktu', 'Out in time')]] },
  { id: 'EP', sub: L('bangku taman · pertanyaan terakhir', 'garden bench · the last question'), side: [['hangat', '💗', L('Selalu hangat', 'Always warm')], ['tepat', '🕒', L('Tak pernah terlambat', 'Never late')]] },
];
function renderFlowTab(body, stats) {
  const saves = getChapterSaves(), ach = getAchievements(), ends = getEndings();
  const anyEnd = ENDING_IDS.some(k => ends[k]) || !!getTrueEnd();
  const reached = id => anyEnd || id === 'B1' && (getPlayCount() > 0 || Object.keys(saves).length > 0) || !!saves[id];
  const n = FLOW.filter(c => reached(c.id)).length;
  galleryEl.querySelector('.gl-count').textContent = L(`${n} / ${FLOW.length} babak`, `${n} / ${FLOW.length} chapters`);
  const rows = FLOW.map(c => `
    <div class="fl-row">
      <div class="fl-node ${reached(c.id) ? '' : 'off'}">${reached(c.id) ? esc(CHAPTERS[c.id]) : `🔒 ${esc(CHAPTERS[c.id].split('·')[0])}`}<small>${reached(c.id) ? c.sub : '???'}</small></div>
      <div class="fl-side">${c.side.map(([a, ic, t]) => `<span class="fl-chip ${ach[a] ? 'on' : ''}">${ach[a] ? ic : '·'} ${ach[a] ? t : '???'}</span>`).join('')}</div>
    </div>`).join('');
  const endsHtml = ENDING_IDS.map(id => {
    const info = ENDING_INFO[id], open = !!ends[id];
    return `<div class="fl-end ${open ? '' : 'off'}" style="--c:${info.color}"><span class="i">${open ? info.icon : '🔒'}</span>${open ? info.title : '???'}</div>`;
  }).join('');
  const te = getTrueEnd();
  body.innerHTML = `<div class="fl-map">${rows}</div>
    <div class="fl-ends">${endsHtml}</div>
    <div class="fl-true"><span class="fl-chip ${te ? 'on' : ''}">${te ? `${TRUE_END_INFO[te].icon} ${TRUE_END_INFO[te].title}` : `📜 True End — ${L('kumpulkan 4 fragmen surat', 'collect all 4 letter fragments')}`}</span></div>`;
  stats.innerHTML = `<span>${L('Babak yang sudah dicapai bisa dimainkan ulang lewat 📖 Pilih Babak di layar judul.', 'Reached chapters can be replayed from 📖 Chapter Select on the title screen.')}</span>`;
}

// ── Galeri → Musik (jukebox) ───────────────────────────────────
const TRACKS = [
  ['sekolah', '🏫', L('Tema Sekolah', 'School Theme'), L('siang di sekolah · pentatonik C', 'afternoon at school · C pentatonic')],
  ['sekolah-mika', '🎀', L('Tema Sekolah + Mika', 'School Theme + Mika'), L('lapisan kotak musik saat dekat Mika', 'the music-box layer near Mika')],
  ['epilog', '🌇', L('Tema Senja', 'Dusk Theme'), L('taman belakang · F mayor', 'the back garden · F major')],
  ['epilog-mika', '💗', L('Tema Senja + Mika', 'Dusk Theme + Mika'), L('di bangku taman bersama Mika', 'on the garden bench with Mika')],
  ['kelas', '🕰', L('Suasana Kelas', 'Classroom'), L('detak jam dinding & dengung ruangan', 'wall clock ticking & room hum')],
  ['lorong', '🚪', L('Suasana Lorong', 'Hallway'), L('dengung & gema', 'hum & echo')],
  ['kantin', '🧃', L('Suasana Kantin', 'Canteen'), L('kulkas minuman & jam', 'drinks fridge & clock')],
  ['taman', '🌿', L('Suasana Taman', 'Garden'), L('angin & kicau burung', 'wind & birdsong')],
  ['hujan', '🌧', L('Sore Hujan', 'Rainy Afternoon'), L('hujan di luar ruangan', 'rain outdoors')],
  ['bel', '🔔', L('Bel Sekolah', 'School Bell'), L('bel pulang', 'the home-time bell')],
];
function renderMusicTab(body, stats) {
  const cur = getPreview();
  galleryEl.querySelector('.gl-count').textContent = cur ? `▶ ${TRACKS.find(t => t[0] === cur)?.[2] || ''}` : `${TRACKS.length} ${L('trek', 'tracks')}`;
  body.innerHTML = `<div class="jb-list">${TRACKS.map(([id, ic, t, d]) => `
    <button class="jb-item ${cur === id ? 'on' : ''}" data-track="${id}" data-gp aria-pressed="${cur === id}">
      <span class="i">${cur === id ? '⏸' : ic}</span><span><b>${t}</b><span>${d}</span></span></button>`).join('')}</div>`;
  stats.innerHTML = `<span>${L('Semua musik & suara dibuat langsung oleh kode (Web Audio), bukan rekaman. Klik lagi untuk berhenti.', 'All music & sound is generated in code (Web Audio), not recorded. Click again to stop.')}</span>`;
}

// ═══════════════════════════════════════════════════════════════
// PILIH BABAK (layar judul)
// ═══════════════════════════════════════════════════════════════
const btnChapters = document.getElementById('btn-chapters');
const chaptersEl = el(`
  <div class="mn-modal" id="mn-chapters" role="dialog" aria-modal="true" aria-label="${L('Pilih Babak', 'Chapter Select')}">
    <div class="mn-box">
      <div class="mn-head"><h3>📖 ${L('Pilih Babak', 'Chapter Select')}</h3><small>${L('mulai dari awal babak yang pernah dicapai', 'start from the beginning of a chapter you reached')}</small></div>
      <div class="ch-list"></div>
      <div class="mn-stats"><span>${L('Poin afeksi, petunjuk & kenangan dipulihkan seperti saat babak itu terakhir kali dimulai.', 'Affection, clues & memories are restored as they were when that chapter last began.')}</span></div>
      <div class="mn-foot"><span class="grow"></span><button class="mn-btn primary" data-a="close">${L('Tutup', 'Close')}</button></div>
    </div>
  </div>`);
document.body.appendChild(chaptersEl);
function renderChapters() {
  const saves = getChapterSaves();
  chaptersEl.querySelector('.ch-list').innerHTML = Object.keys(CHAPTERS).map((id, k) => {
    const cp = saves[id];
    const ok = id === 'B1' || !!cp;
    const [num, name] = CHAPTERS[id].split('·').map(x => x.trim());
    const detail = id === 'B1' ? L('cerita baru dari awal', 'a new story from the start')
      : cp ? `❤ ${cp.state?.affectionPoints ?? 0} · ✦ ${(cp.state?.memories || []).length} · ${fmtDate(cp.savedAt)}` : L('belum dicapai', 'not reached yet');
    return `<button class="ch-item" data-ch="${id}" data-gp ${ok ? '' : 'disabled'}>
      <span class="n">${id === 'EP' ? '✿' : k + 1}</span><span><b>${ok ? esc(name || num) : '🔒 ' + esc(num)}</b><span>${detail}</span></span></button>`;
  }).join('');
}
function refreshChapterButton() {
  if (btnChapters) btnChapters.style.display = Object.keys(getChapterSaves()).length ? '' : 'none';
}
refreshChapterButton();
function openChapters() { renderChapters(); chaptersEl.classList.add('show'); }
function closeChapters() { chaptersEl.classList.remove('show'); }
btnChapters?.addEventListener('click', openChapters);
chaptersEl.addEventListener('click', async e => {
  const b = e.target.closest('[data-ch]');
  if (b && !b.disabled) {
    const id = b.dataset.ch;
    if (id === 'B1') { closeChapters(); document.getElementById('btn-start')?.click(); return; }
    const cur = getCheckpoint();
    if (cur && cur.id !== id) {
      const ok = await confirmDialog(L('Mulai dari babak ini?', 'Start from this chapter?'),
        L(`Checkpoint "${cur.label}" akan diganti dengan awal ${CHAPTERS[id]}.`, `Checkpoint "${cur.label}" will be replaced by the start of ${CHAPTERS[id]}.`),
        L('Mulai', 'Start'));
      if (!ok) return;
    }
    if (useChapterSave(id) && window.__beginGame) { closeChapters(); window.__beginGame(true); }
    return;
  }
  if (e.target === chaptersEl || e.target.closest('[data-a="close"]')) closeChapters();
});

// ═══════════════════════════════════════════════════════════════
// MODE MINIGAME (dari layar judul)
// ═══════════════════════════════════════════════════════════════
// Memainkan ulang keempat minigame tanpa cerita: tanpa poin afeksi, rekor
// tersimpan. Minigame dijalankan dengan "controls" & "switchState" tiruan —
// saat minigame memanggil switchState, hasilnya dicatat dan layar judul kembali.
const secs = v => L(`${v} dtk`, `${v} s`);
const MINIGAMES = {
  engklek: {
    start: startEngklekMinigame, icon: '🦶', lower: false, fmt: v => `${v}/3`,
    title: L('Engklek', 'Hopscotch'),
    desc: L('Lempar gacuk pas sasaran, lompat mengikuti irama, ambil gacuk sambil menjaga keseimbangan — lalu giliran Mika.',
      'Toss the stone on target, hop to the beat, pick it up while keeping your balance — then it\'s Mika\'s turn.'),
  },
  sos: {
    start: startSosMinigame, icon: '🃏', lower: false, fmt: v => (v > 0 ? '+' : '') + v,
    title: 'SOS',
    desc: L('Papan 5×5 melawan Mika. Setiap S-O-S memberi giliran tambahan.', '5×5 board against Mika. Every S-O-S earns an extra turn.'),
  },
  gembok: {
    start: startGembokMinigame, icon: '🔒', lower: true, fmt: v => L(`${v} percobaan`, `${v} attempts`),
    title: L('Gembok', 'Padlock'),
    desc: L('Tebak kode acak 4 digit — jumlah percobaan mengikuti tingkat kesulitan.', 'Crack a random 4-digit code — attempts depend on the difficulty.'),
  },
  labirin: {
    start: startLabirinMinigame, icon: '🌀', lower: true, fmt: secs,
    title: L('Labirin', 'Maze'),
    desc: L('Peta acak setiap main. Temukan pintu keluar sebelum waktu habis.', 'A random map every time. Find the exit before time runs out.'),
  },
  congklak: {
    start: startCongklakMinigame, icon: '🌰', lower: false, fmt: v => (v > 0 ? '+' : '') + v,
    title: L('Congklak', 'Congklak'),
    desc: L('Permainan papan tradisional melawan Rara. Sebar biji searah jarum jam, isi lumbungmu sebanyak mungkin.',
      'A traditional board game against Rara. Sow seeds clockwise and fill your store with as many as you can.'),
  },
};
const MINIGAME_IDS = Object.keys(MINIGAMES);
// Pencapaian "Juara Latihan" tetap untuk empat minigame cerita (congklak punya pencapaian sendiri)
const LATIHAN_IDS = ['engklek', 'sos', 'gembok', 'labirin'];

const minigameEl = el(`
  <div class="mn-modal" id="mn-minigame" role="dialog" aria-modal="true" aria-label="${L('Mode Minigame', 'Minigame Mode')}">
    <div class="mn-box">
      <div class="mn-head"><h3>🎯 ${L('Mode Minigame', 'Minigame Mode')}</h3><small>${L('latihan · tanpa poin afeksi', 'practice · no affection points')}</small></div>
      <div class="mg-grid"></div>
      <div class="mn-foot"><span class="grow"></span><button class="mn-btn primary" data-a="close">${L('Tutup', 'Close')}</button></div>
    </div>
  </div>`);
document.body.appendChild(minigameEl);
let lastPlayed = null; // { id, result, newBest }

function renderMinigames() {
  const stats = getMinigameStats();
  minigameEl.querySelector('.mg-grid').innerHTML = MINIGAME_IDS.map(id => {
    const m = MINIGAMES[id];
    const st = stats[id] || { played: 0, won: 0, best: null };
    const just = lastPlayed && lastPlayed.id === id;
    let res = '';
    if (just) {
      const r = lastPlayed.result || {};
      res = r.won
        ? `<div class="res win">✓ ${L('Menang', 'Won')}${typeof r.score === 'number' ? ` · ${m.fmt(r.score)}` : ''}${lastPlayed.newBest ? ` · ${L('rekor baru!', 'new record!')}` : ''}</div>`
        : `<div class="res lose">✕ ${L('Belum berhasil — coba lagi!', 'Not this time — try again!')}</div>`;
    }
    return `
      <div class="mg-card ${just ? 'just' : ''}" data-mg="${id}">
        ${st.won ? `<div class="won">✓ ${L('PERNAH MENANG', 'WON')}</div>` : ''}
        <div class="ic">${m.icon}</div>
        <div class="tt">${m.title}</div>
        <div class="ds">${m.desc}</div>
        <div class="st">${L('Dimainkan', 'Played')} <b>${st.played}×</b> · ${L('menang', 'won')} <b>${st.won}×</b>${st.best !== null && st.best !== undefined ? ` · ${L('rekor', 'best')} <b>${m.fmt(st.best)}</b>` : ''}</div>
        ${res}
        <button class="mn-btn primary" data-play="${id}">▶ ${L('Main', 'Play')}</button>
      </div>`;
  }).join('');
}

export function openMinigameMenu() { renderMinigames(); minigameEl.classList.add('show'); }
function closeMinigameMenu() { minigameEl.classList.remove('show'); lastPlayed = null; }

function playMinigame(id) {
  const m = MINIGAMES[id];
  if (!m || session.minigameMode) return;
  minigameEl.classList.remove('show');
  const title = document.getElementById('title-screen');
  if (title) title.style.display = 'none';
  session.minigameMode = true;
  document.body.classList.add('mg-mode');

  let result = null;
  const fakeControls = { unlock() {}, lock() {}, isLocked: false };
  /** Kembali ke daftar minigame. */
  const backToMenu = () => {
    gameState.reset();
    updateHUD();
    session.minigameMode = false;
    document.body.classList.remove('mg-mode');
    if (title) title.style.display = '';
    renderMinigames();
    minigameEl.classList.add('show');
  };
  // Keluar di tengah permainan: tidak dihitung sebagai "main" / kalah
  const quit = () => { if (session.minigameMode) backToMenu(); };
  const finish = (_, info) => {
    if (!session.minigameMode) return;
    if (info && info.quit) { quit(); return; }
    const prev = (getMinigameStats()[id] || {}).best;
    const st = recordMinigame(id, { won: !!(result && result.won), score: result && result.score, lowerIsBetter: m.lower, rev: 2 });
    const newBest = !!(result && result.won && st.best !== null && st.best !== prev && prev !== null && prev !== undefined);
    const all = getMinigameStats();
    if (LATIHAN_IDS.every(k => all[k] && all[k].won > 0)) unlock('latihan');
    if (id === 'congklak' && result && result.won) unlock('congklak');
    lastPlayed = { id, result, newBest };
    backToMenu();
  };
  m.start(fakeControls, finish, { practice: true, onResult: r => { result = r; }, onQuit: quit });
}

minigameEl.addEventListener('click', e => {
  const p = e.target.closest('[data-play]');
  if (p) { playMinigame(p.dataset.play); return; }
  if (e.target === minigameEl || e.target.closest('[data-a="close"]')) closeMinigameMenu();
});

// ═══════════════════════════════════════════════════════════════
// STATUS MENU & TOMBOL ESC
// ═══════════════════════════════════════════════════════════════
const controlsModal = document.getElementById('controls-modal');

function isMenuOpen() {
  return confirmEl.classList.contains('show') || settingsEl.classList.contains('show')
      || galleryEl.classList.contains('show') || minigameEl.classList.contains('show')
      || chaptersEl.classList.contains('show') || letterReplyOpen()
      || !!(controlsModal && controlsModal.classList.contains('show'));
}
session.isMenuOpen = isMenuOpen;

setMenuKeyHandler(e => {
  if (e.code !== 'Escape') return;
  e.preventDefault();
  if (confirmEl.classList.contains('show')) closeConfirm(false);
  else if (settingsEl.classList.contains('show')) closeSettings();
  else if (galleryEl.classList.contains('show')) closeGallery();
  else if (minigameEl.classList.contains('show')) closeMinigameMenu();
  else if (chaptersEl.classList.contains('show')) closeChapters();
  else if (letterReplyOpen()) closeLetterReply();
  else if (controlsModal) controlsModal.classList.remove('show');
});

// ═══════════════════════════════════════════════════════════════
// MENU JEDA (#overlay di index.html)
// ═══════════════════════════════════════════════════════════════
const overlay = document.getElementById('overlay');
if (overlay) {
  const title = overlay.querySelector('#ov-title');
  const sub   = overlay.querySelector('#ov-sub');
  const fmtClock = () => {
    const t = document.getElementById('clk-time');
    return t ? t.textContent : '';
  };

  setPauseUi({
    show(mode) {
      overlay.classList.toggle('start', mode === 'start');
      if (mode === 'start') {
        title.textContent = TOUCH ? L('Ketuk untuk mulai', 'Tap to start') : L('Klik untuk mulai', 'Click to start');
        sub.textContent = TOUCH
          ? L('Joystick kiri untuk berjalan, 🏃 untuk lari, geser layar untuk melihat. ⏸ untuk jeda.', 'Left joystick to walk, 🏃 to run, drag the screen to look. ⏸ to pause.')
          : L('Mouse akan dikunci untuk melihat sekitar — tekan ESC kapan saja untuk jeda.', 'The mouse will be locked to look around — press ESC any time to pause.');
      } else {
        title.textContent = L('Jeda', 'Paused');
        const parts = [session.chapterLabel, fmtClock() && `🕒 ${fmtClock()}`];
        if (!session.freeRoam) parts.push(`❤ ${gameState.affectionPoints}`);
        if (gameState.memories.length && !session.freeRoam) parts.push(`✦ ${gameState.memories.length}/${MEMORY_IDS.length}`);
        sub.textContent = parts.filter(Boolean).join('   ·   ');
      }
      // Denah hanya ada artinya saat menjelajah di dalam gedung
      const mapBtn = overlay.querySelector('[data-ov="map"]');
      if (mapBtn) mapBtn.style.display = canOpenMap({ fromPause: true }) ? '' : 'none';
      overlay.classList.remove('hidden');
    },
    hide() { overlay.classList.add('hidden'); },
  });

  overlay.addEventListener('click', async e => {
    if (session.isMenuOpen()) return;
    const b = e.target.closest('[data-ov]');
    if (!b) {
      if (e.target === overlay) requestLock(); // klik di luar panel = lanjut
      return;
    }
    switch (b.dataset.ov) {
      case 'resume':   requestLock(); break;
      case 'log':      openBacklog(); break;
      case 'diary':    openDiary({ fromPause: true }); break;
      case 'map':      openMap({ fromPause: true }); break;
      case 'photo':    startPhotoMode(); break;
      case 'settings': openSettings(); break;
      case 'gallery':  openGallery(); break;
      case 'controls': if (controlsModal) controlsModal.classList.add('show'); break;
      case 'title': {
        const cp = getCheckpoint();
        const ok = await confirmDialog(L('Kembali ke layar judul?', 'Return to the title screen?'),
          session.freeRoam ? L('Jalan-jalan Sore tidak mengubah progres ceritamu.', 'The Afternoon Stroll does not change your story progress.')
          : cp ? L(`Progres terakhir tersimpan di checkpoint "${cp.label}".`, `Your latest progress is saved at checkpoint "${cp.label}".`)
             : L('Progres babak ini belum tersimpan — checkpoint pertama dibuat di awal Babak 2.', 'Progress in this chapter is not saved yet — the first checkpoint is made at the start of Chapter 2.'),
          L('Ke Judul', 'To Title'));
        if (ok) window.location.reload();
        break;
      }
    }
  });
}

// ═══════════════════════════════════════════════════════════════
// LAYAR JUDUL
// ═══════════════════════════════════════════════════════════════
const btnContinue = document.getElementById('btn-continue');
const btnStart    = document.getElementById('btn-start');
const ngNote      = document.getElementById('ngplus-note');

function refreshTitle() {
  const cp = getCheckpoint();
  if (btnContinue) {
    btnContinue.style.display = cp ? '' : 'none';
    const lbl = btnContinue.querySelector('small');
    if (lbl && cp) lbl.textContent = cp.label;
  }
  if (btnStart) { // satu tombol utama saja: "Lanjutkan" bila ada checkpoint, selain itu "Mulai Petualangan"
    btnStart.querySelector('.lbl').textContent = cp ? L('Mulai Baru', 'New Game') : L('Mulai Petualangan', 'Start Adventure');
    btnStart.querySelector('use').setAttribute('href', cp ? '#i-new' : '#i-play');
    btnStart.querySelector('.ts-ico').classList.toggle('solid', !cp);
    for (const c of ['cta', 'primary']) btnStart.classList.toggle(c, !cp);
    btnStart.classList.toggle('item', !!cp);
  }
  const plays = getPlayCount();
  const te = getTrueEnd();
  if (ngNote) {
    const n = ENDING_IDS.filter(k => getEndings()[k]).length;
    ngNote.style.display = plays ? '' : 'none';
    ngNote.textContent = te === 'lepas'
      ? L('✦ Bel sudah berdentang sampai habis. Besok akhirnya datang.', '✦ The bell has rung to its end. Tomorrow has finally come.')
      : te === 'tetap'
        ? L('✦ Jam-jam masih berhenti di pukul tiga. Mika masih menunggu di bangku taman.', '✦ The clocks are still stopped at three. Mika is still waiting on the garden bench.')
        : L(`✦ New Game+ · tamat ${plays}× · ending ${n}/${ENDING_IDS.length} · fragmen surat ${getFragments().length}/${ENDING_IDS.length} — Mika sepertinya mengingat sesuatu...`,
          `✦ New Game+ · finished ${plays}× · endings ${n}/${ENDING_IDS.length} · letter fragments ${getFragments().length}/${ENDING_IDS.length} — Mika seems to remember something...`);
  }
  // Layar judul berubah setelah True End
  document.body.classList.toggle('title-released', te === 'lepas');
  document.body.classList.toggle('title-stay', te === 'tetap');
  const sub = document.querySelector('#title-screen .subtitle');
  if (sub && te) sub.textContent = te === 'lepas'
    ? L('"Terima kasih sudah melepaskanku." — M', '"Thank you for letting me go." — M')
    : L('"Aku masih menunggu di bangku taman." — M', '"I\'m still waiting on the garden bench." — M');
}
refreshTitle();

if (btnContinue) btnContinue.addEventListener('click', () => {
  if (window.__beginGame) window.__beginGame(true);
});
// Jalan-jalan Sore: terbuka setelah tamat sekali — tanpa cutscene, tanpa menyentuh checkpoint
const btnFreeRoam = document.getElementById('btn-freeroam');
if (btnFreeRoam) {
  btnFreeRoam.style.display = getPlayCount() > 0 ? '' : 'none';
  btnFreeRoam.title = L('Jelajahi sekolah & halamannya tanpa cerita. Checkpoint ceritamu tidak berubah.',
    'Explore the school and its grounds with no story. Your story checkpoint is untouched.');
  btnFreeRoam.addEventListener('click', () => {
    if (!window.__beginGame) return;
    window.__freeRoam = true;
    window.__beginGame(true);
  });
}
document.getElementById('btn-gallery')?.addEventListener('click', () => openGallery());
document.getElementById('btn-settings')?.addEventListener('click', openSettings);
document.getElementById('btn-minigame')?.addEventListener('click', openMinigameMenu);

// Ponsel: pasang di layar utama → berikutnya gim langsung layar penuh sejak dibuka
const installBtn = document.getElementById('btn-install');
const showInstall = () => { if (installBtn) installBtn.style.display = canInstall() ? '' : 'none'; };
installBtn?.addEventListener('click', async () => {
  if (NEEDS_MANUAL_INSTALL) {
    await confirmDialog(L('Pasang gim', 'Install the game'),
      L('Ketuk tombol Bagikan di Safari, pilih "Tambah ke Layar Utama", lalu buka gim dari ikonnya. Gim akan tampil layar penuh tanpa bilah alamat.',
        'Tap the Share button in Safari, choose "Add to Home Screen", then open the game from its icon. It will run fullscreen without the address bar.'),
      L('Mengerti', 'Got it'));
    return;
  }
  await promptInstall();
  showInstall();
});
window.addEventListener('installable', showInstall);
window.addEventListener('appinstalled', () => { window.__installPrompt = null; showInstall(); });
showInstall();

// Tombol "Mulai" ditangani skrip inline di index.html; bila ada checkpoint,
// minta konfirmasi dulu karena mulai baru akan menimpanya.
window.__titleHooks = {
  async onStart() {
    if (getCheckpoint()) {
      const ok = await confirmDialog(L('Mulai cerita baru?', 'Start a new story?'),
        L(`Checkpoint "${getCheckpoint().label}" akan dihapus.`, `Checkpoint "${getCheckpoint().label}" will be deleted.`),
        L('Mulai Baru', 'New Game'));
      if (!ok) return false;
      clearCheckpoint();
    }
    return true;
  },
};
