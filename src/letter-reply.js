// src/letter-reply.js — Membalas surat M (terbuka setelah True End)
// ─────────────────────────────────────────────────────────────────────────────
// Setelah surat M utuh, pemain bisa menulis balasan. Balasan disimpan di save
// (localStorage, hanya di perangkat ini), bisa diunduh sebagai .txt, dan
// tampil di kartu True End di Galeri. Dibuka dari layar True End & Galeri.
import { getTrueEnd, getLetterReply, saveLetterReply } from './save.js';
import { FRAGMENTS, FRAGMENT_ORDER } from './story.js';
import { unlock } from './achievements.js';
import { sfxPaper } from './audio.js';
import { L } from './i18n.js';

const MAX = 1200;
const css = document.createElement('style');
css.textContent = `
  #letter-reply { position: fixed; inset: 0; z-index: 1001; display: none; align-items: center; justify-content: center;
    background: rgba(8,6,4,.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); padding: 12px; box-sizing: border-box; }
  #letter-reply.show { display: flex; }
  /* Kertas sengaja redup (tidak putih terang) — sama seperti kertas lain di game */
  #letter-reply .lr-box { width: min(620px, 100%); max-height: calc(100vh - 24px); overflow: auto; box-sizing: border-box; padding: 22px 24px 18px;
    border-radius: 12px; background: linear-gradient(170deg, #cdbd99, #b9a47d); color: #33281c; box-shadow: 0 24px 60px rgba(0,0,0,.55);
    font-family: Georgia, 'Times New Roman', serif; }
  #letter-reply h3 { margin: 0 0 4px; font-size: 1.2rem; color: #6b3f2a; }
  #letter-reply .lr-sub { margin: 0 0 12px; font: .8rem 'Segoe UI', sans-serif; color: #5c4d38; }
  #letter-reply details { margin-bottom: 12px; font-size: .86rem; color: #5a4a36; }
  #letter-reply details p { margin: 6px 0; font-style: italic; line-height: 1.6; }
  #letter-reply summary { cursor: pointer; font: 600 .8rem 'Segoe UI', sans-serif; color: #8a5a3a; }
  #letter-reply textarea { width: 100%; min-height: 200px; box-sizing: border-box; resize: vertical; padding: 12px 14px; border-radius: 8px;
    border: 1px solid #9c8662; background: repeating-linear-gradient(#d6c8a6 0 27px, #bfae88 27px 28px); line-height: 28px;
    font: 1rem/28px Georgia, serif; color: #2e241a; }
  #letter-reply textarea:focus { outline: 2px solid #c97b5a; }
  #letter-reply .lr-foot { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 12px; font-family: 'Segoe UI', sans-serif; }
  #letter-reply .lr-count { font-size: .76rem; color: #5c4d38; margin-right: auto; }
  #letter-reply button { font: 600 .86rem 'Segoe UI', sans-serif; cursor: pointer; padding: 9px 16px; border-radius: 99px; border: 1px solid #8a6c48; background: transparent; color: #4a3320; }
  #letter-reply button:disabled { opacity: .45; cursor: default; }
  #letter-reply button.primary { background: #a8553a; border-color: #a8553a; color: #fff6ea; }
  #letter-reply .lr-note { font: .74rem 'Segoe UI', sans-serif; color: #5c4d38; margin-top: 8px; }
`;
document.head.appendChild(css);

const el = document.createElement('div');
el.id = 'letter-reply';
el.setAttribute('role', 'dialog');
el.setAttribute('aria-modal', 'true');
el.setAttribute('aria-label', L('Balas surat M', 'Reply to M'));
document.body.appendChild(el);

// Tulisan yang belum disimpan: menutup (ESC / klik di luar kertas) tidak membuangnya
let draft = null;

function render() {
  const prev = getLetterReply();
  el.innerHTML = `<div class="lr-box">
    <h3>✉ ${L('Untuk M', 'To M')}</h3>
    <p class="lr-sub">${getTrueEnd() === 'lepas'
      ? L('Kamu sudah melepaskannya. Apa yang ingin kamu sampaikan untuk terakhir kali?', 'You let her go. What would you like to tell her one last time?')
      : L('Dia masih menunggu di bangku taman. Apa yang ingin kamu tuliskan untuknya?', 'She is still waiting on the garden bench. What would you like to write to her?')}</p>
    <details><summary>${L('Baca lagi surat dari M', 'Read M\'s letter again')}</summary>
      ${FRAGMENT_ORDER.map(k => `<p>${FRAGMENTS[k].text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</p>`).join('')}</details>
    <textarea maxlength="${MAX}" placeholder="${L('Mika, ...', 'Mika, ...')}" aria-label="${L('Isi balasan', 'Your reply')}"></textarea>
    <div class="lr-foot">
      <span class="lr-count"></span>
      <button data-a="close">${L('Tutup', 'Close')}</button>
      <button data-a="download">⬇ ${L('Unduh .txt', 'Download .txt')}</button>
      <button class="primary" data-a="save">${L('Simpan balasan', 'Save reply')}</button>
    </div>
    <div class="lr-note">${L('Balasan hanya disimpan di perangkat ini (tidak dikirim ke mana pun).', 'The reply is only stored on this device (it is not sent anywhere).')}</div>
  </div>`;
  const ta = el.querySelector('textarea');
  ta.value = draft !== null ? draft : prev ? prev.text : '';
  const count = el.querySelector('.lr-count');
  const dl = el.querySelector('[data-a="download"]');
  const upd = () => { count.textContent = `${ta.value.length} / ${MAX}`; dl.disabled = !ta.value.trim(); };
  ta.addEventListener('input', () => { draft = ta.value; upd(); });
  upd();
  setTimeout(() => ta.focus({ preventScroll: true }), 60);
}

el.addEventListener('click', e => {
  const a = e.target.closest('[data-a]');
  if (!a) { if (e.target === el) closeLetterReply(); return; }
  const text = el.querySelector('textarea').value.trim();
  if (a.dataset.a === 'close') closeLetterReply();
  else if (a.dataset.a === 'save') {
    saveLetterReply(text);
    draft = null;
    closeLetterReply();
    if (text) unlock('balasan');
    window.dispatchEvent(new Event('game:letter-reply'));
  } else if (a.dataset.a === 'download') {
    if (!text) return;
    const blob = new Blob([`${L('Untuk M', 'To M')},\n\n${text}\n\n— Cuking\n`], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'balasan-untuk-M.txt';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
});
// Tombol di dalam kotak teks tidak boleh bocor ke kontrol permainan
el.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') closeLetterReply();
});

export function openLetterReply() {
  if (!getTrueEnd()) return false;
  render();
  el.classList.add('show');
  sfxPaper();
  return true;
}
export function closeLetterReply() { el.classList.remove('show'); }
export function letterReplyOpen() { return el.classList.contains('show'); }
