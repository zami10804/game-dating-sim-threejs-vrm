// src/perf.js — Grafis adaptif
// ─────────────────────────────────────────────────────────────────────────────
// Bila FPS di bawah 30 selama 5 detik berturut-turut (saat bermain, bukan di
// menu), kualitas diturunkan satu langkah dan pemain diberi tahu lewat toast:
//   Tinggi → Sedang → resolusi render 85% → 70% → Rendah
// Setelah setiap langkah ada jeda 8 detik (compile shader & stabilisasi) sebelum
// FPS diukur lagi. Bisa dimatikan di Pengaturan → "Grafis adaptif".
// Selama aset dimuat di latar (model siswa: unduh, dekode, compile shader) FPS juga
// tidak diukur — event window 'game:perf-hold' (detail = detik) memperpanjang jeda.
import { getSettings, setSetting } from './save.js';
import { getGraphicsLevel, RENDER_SCALES } from './scene.js';
import { showToast } from './ui.js';
import { L } from './i18n.js';

const LOW_FPS     = 30;
const LOW_SECONDS = 5;
const COOLDOWN    = 8;

let _acc = 0, _frames = 0;
let _low = 0;          // detik berturut-turut dengan FPS rendah
let _cool = 4;         // jangan mengukur di detik-detik awal (loading, compile)
let _fps = 60;
let _sim = null;       // simulasi FPS (hook debug)
const _steps = [];
window.addEventListener('game:perf-hold', e => { _cool = Math.max(_cool, +e.detail || 2); });

/**
 * Dipanggil tiap frame dari main.js.
 * @param {number} rawDelta detik sejak frame sebelumnya (belum dibatasi)
 * @param {boolean} active pemain sedang bermain (bukan layar judul / menu / ending)
 */
export function updatePerf(rawDelta, active) {
  if (_sim !== null) rawDelta = 1 / _sim;
  // Tab di latar belakang / jeda panjang (mis. compile) bukan ukuran FPS yang adil
  if (!active || document.hidden || rawDelta > 0.5) { _acc = 0; _frames = 0; return; }
  if (_cool > 0) { _cool -= rawDelta; _acc = 0; _frames = 0; return; }
  _acc += rawDelta;
  _frames++;
  if (_acc < 1) return;
  _fps = _frames / _acc;
  _acc = 0; _frames = 0;
  _low = _fps < LOW_FPS ? _low + 1 : 0;
  if (_low >= LOW_SECONDS && getSettings().autoGraphics) {
    _low = 0;
    stepDown();
  }
}

function stepDown() {
  const level = getGraphicsLevel();
  const scale = RENDER_SCALES.includes(getSettings().renderScale) ? getSettings().renderScale : 1;
  const nextScale = RENDER_SCALES.find(s => s < scale - 1e-6);
  let msg = null, step = null;
  if (level === 'tinggi') {
    setSetting('graphics', 'sedang');
    step = 'graphics:sedang';
    msg = L('Grafis diturunkan ke Sedang supaya tetap lancar', 'Graphics lowered to Medium to keep things smooth');
  } else if (nextScale) {
    setSetting('renderScale', nextScale);
    step = `scale:${nextScale}`;
    msg = L(`Resolusi render diturunkan ke ${Math.round(nextScale * 100)}%`, `Render resolution lowered to ${Math.round(nextScale * 100)}%`);
  } else if (level === 'sedang') {
    setSetting('graphics', 'rendah');
    step = 'graphics:rendah';
    msg = L('Grafis diturunkan ke Rendah supaya tetap lancar', 'Graphics lowered to Low to keep things smooth');
  }
  if (!msg) return; // sudah paling ringan
  _steps.push(step);
  _cool = COOLDOWN;
  showToast(`⚙ ${msg} — ${L('bisa diubah di Pengaturan', 'you can change this in Settings')}`, 5200);
}

/** Hook debug: paksa FPS terukur (null = normal). */
export function simulateFps(fps) {
  _sim = fps;
  _cool = 0; _low = 0; _acc = 0; _frames = 0;
}

export function getPerfState() {
  return {
    fps: Math.round(_fps), lowSeconds: _low, cooldown: +Math.max(0, _cool).toFixed(2),
    steps: [..._steps], simulated: _sim, auto: !!getSettings().autoGraphics,
    level: getGraphicsLevel(), renderScale: getSettings().renderScale,
  };
}
