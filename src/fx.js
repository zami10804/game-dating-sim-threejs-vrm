// src/fx.js — Efek layar sinematik untuk ending
// ─────────────────────────────────────────────────────────────────────────────
//  glitch()   Secret End — layar "rusak" sesaat: game ini menyadari dirinya game
//  crtOff()   Secret End — layar mati seperti TV tabung sebelum layar ending
//  golden()   Best End   — cahaya senja keemasan saat kamera menoleh ke matahari
//  dusk()     Bittersweet— vinyet & warna meredup perlahan
// Semua efek berbasis CSS di atas kanvas (tanpa post-processing WebGL).
import { sfxGlitch, sfxCrtOff } from './audio.js';

const css = document.createElement('style');
css.textContent = `
  body.fx-glitch #app canvas { animation: fxJitter .11s steps(2, end) infinite; }
  body.fx-glitch #dlg .dlg-panel { animation: fxJitter .16s steps(2, end) infinite; }
  @keyframes fxJitter {
    0%   { transform: translate(0, 0); filter: none; }
    25%  { transform: translate(-7px, 2px) skewX(4deg); filter: hue-rotate(90deg) saturate(2.2); }
    50%  { transform: translate(6px, -3px); filter: invert(.18) hue-rotate(-70deg); }
    75%  { transform: translate(-3px, 4px) skewX(-3deg); filter: contrast(1.8) brightness(1.2); }
    100% { transform: translate(2px, -1px); filter: saturate(0); }
  }
  #fx-glitch {
    position: fixed; inset: 0; pointer-events: none; z-index: 470; overflow: hidden;
    background: repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 3px);
  }
  #fx-glitch i { position: absolute; left: 0; right: 0; mix-blend-mode: screen; }
  #fx-glitch b {
    position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%);
    font: 700 clamp(1rem, 3vw, 1.6rem) ui-monospace, Consolas, monospace; letter-spacing: 3px;
    color: #f8f8f2; text-shadow: -3px 0 #ff2d7a, 3px 0 #2de2ff; white-space: nowrap;
  }

  body.fx-crt { background: #000 !important; }
  body.fx-crt #app { animation: fxCrt .9s cubic-bezier(.6,0,.9,.4) forwards; transform-origin: 50% 50%; }
  @keyframes fxCrt {
    0%   { transform: scale(1, 1); filter: brightness(1); }
    55%  { transform: scale(1, .006); filter: brightness(4); }
    100% { transform: scale(0, .006); filter: brightness(8); }
  }

  #fx-golden {
    position: fixed; inset: 0; pointer-events: none; z-index: 6; opacity: 0; transition: opacity 3s ease;
    background: radial-gradient(ellipse at 30% 35%, rgba(255,200,120,.55) 0%, rgba(255,150,90,.22) 35%, rgba(80,30,60,.0) 70%);
    mix-blend-mode: screen;
  }
  #fx-dusk {
    position: fixed; inset: 0; pointer-events: none; z-index: 6; opacity: 0; transition: opacity 5s ease;
    background: radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(20,10,30,.75) 100%);
  }
  body.fx-dusk-on #app canvas { filter: saturate(.65) brightness(.85); transition: filter 5s ease; }
`;
document.head.appendChild(css);

/** Layar rusak sesaat. @param {string} [msg] teks samar yang berkedip di tengah */
export function glitch(duration = 1300, msg = '') {
  const layer = document.createElement('div');
  layer.id = 'fx-glitch';
  if (msg) {
    const b = document.createElement('b');
    b.textContent = msg;
    layer.appendChild(b);
  }
  document.body.appendChild(layer);
  document.body.classList.add('fx-glitch');
  sfxGlitch(duration / 1000);
  // Pita warna acak yang berpindah-pindah
  const bars = setInterval(() => {
    for (const el of layer.querySelectorAll('i')) el.remove();
    for (let k = 0; k < 4; k++) {
      const i = document.createElement('i');
      const h = 2 + Math.random() * 14;
      i.style.cssText = `top:${Math.random() * 100}%;height:${h}px;`
        + `background:${['#ff2d7a55', '#2de2ff55', '#ffffff33', '#bd93f955'][k]};`
        + `transform:translateX(${(Math.random() - 0.5) * 60}px);`;
      layer.appendChild(i);
    }
  }, 60);
  setTimeout(() => {
    clearInterval(bars);
    layer.remove();
    document.body.classList.remove('fx-glitch');
  }, duration);
}

/** Layar dimatikan seperti TV tabung, lalu panggil cb. */
export function crtOff(cb) {
  sfxCrtOff();
  document.body.classList.add('fx-crt');
  setTimeout(() => {
    if (cb) cb();
    // Layar ending sudah menutupi; kembalikan kanvas seperti semula
    setTimeout(() => document.body.classList.remove('fx-crt'), 900);
  }, 950);
}

function overlay(id) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
  return el;
}

/** Cahaya senja keemasan (Best End). */
export function golden(on = true) {
  const el = overlay('fx-golden');
  requestAnimationFrame(() => { el.style.opacity = on ? '1' : '0'; });
}

/** Vinyet senja yang meredup (Bittersweet End). */
export function dusk(on = true) {
  const el = overlay('fx-dusk');
  document.body.classList.toggle('fx-dusk-on', on);
  requestAnimationFrame(() => { el.style.opacity = on ? '1' : '0'; });
}

/** Matikan semua efek (mis. sebelum layar ending). */
export function clearFx() {
  golden(false);
  dusk(false);
  document.body.classList.remove('fx-glitch');
}
