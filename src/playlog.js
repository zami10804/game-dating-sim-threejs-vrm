// src/playlog.js — Log playtest lokal (untuk sesi uji coba bersama pemain)
// ─────────────────────────────────────────────────────────────────────────────
// Mencatat peristiwa penting permainan ke localStorage PERANGKAT INI SAJA (tidak
// dikirim ke mana pun): mulai sesi, babak, pilihan dialog, hasil minigame,
// terlambat, ending, dan rata-rata FPS tiap 30 detik. Bisa diunduh sebagai CSV
// atau JSON dari Pengaturan, lalu dilampirkan ke lembar observasi playtest.
import { getSettings } from './save.js';

const KEY = 'surat-dari-m.playlog.v1';
const MAX = 3000;
let entries = [];
try { entries = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(entries)) entries = []; }
catch (e) { entries = []; }

const SESSION = Date.now().toString(36);
const t0 = performance.now();
let dirty = false, timer = null;

function persist() {
  dirty = false;
  try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch (e) { /* penyimpanan penuh — abaikan */ }
}
function schedule() {
  dirty = true;
  if (!timer) timer = setTimeout(() => { timer = null; if (dirty) persist(); }, 1500);
}
window.addEventListener('pagehide', () => { if (dirty) persist(); });

export function isLogging() { return getSettings().playlog !== false; }

/**
 * Catat satu peristiwa. type: 'sesi' | 'babak' | 'pilihan' | 'minigame' | 'terlambat' |
 * 'ending' | 'fps' | 'periksa' | 'pintu' | 'kenangan' | 'congklak' | ...
 */
export function logEvent(type, data = {}) {
  if (!isLogging()) return;
  entries.push({ t: new Date().toISOString(), sesi: SESSION, detik: Math.round((performance.now() - t0) / 1000), type, ...data });
  if (entries.length > MAX) entries.splice(0, entries.length - MAX);
  schedule();
}

export function getPlaylog() { return entries.slice(); }
export function playlogCount() { return entries.length; }
export function playlogSessions() { return new Set(entries.map(e => e.sesi)).size; }
export function clearPlaylog() { entries = []; persist(); }

function download(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

/** CSV: kolom tetap + kolom "data" berisi sisa isian (JSON). */
export function playlogCSV() {
  const head = ['waktu', 'sesi', 'detik', 'jenis', 'data'];
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = entries.map(e => {
    const { t, sesi, detik, type, ...rest } = e;
    return [t, sesi, detik, type, JSON.stringify(rest)].map(q).join(',');
  });
  return '\uFEFF' + [head.join(','), ...rows].join('\r\n'); // BOM → Excel membaca UTF-8
}
export function downloadPlaylog(format = 'csv') {
  if (format === 'json') download(`playtest-surat-dari-m-${stamp()}.json`, JSON.stringify(entries, null, 1), 'application/json');
  else download(`playtest-surat-dari-m-${stamp()}.csv`, playlogCSV(), 'text/csv;charset=utf-8');
}

// ── Sampel FPS (rata-rata per 30 detik saat permainan berjalan) ──
let frames = 0, acc = 0, minFps = 999;
/** Dipanggil tiap frame dari main.js (hanya saat tidak dijeda). */
export function sampleFrame(dt, context) {
  if (!isLogging() || dt <= 0) return;
  frames++; acc += dt;
  const f = 1 / dt;
  if (f < minFps) minFps = f;
  if (acc >= 30) {
    logEvent('fps', { rata: Math.round(frames / acc), min: Math.round(minFps), ...(context ? context() : {}) });
    frames = 0; acc = 0; minFps = 999;
  }
}
