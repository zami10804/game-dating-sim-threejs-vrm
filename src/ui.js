// src/ui.js — UI: Prompt, Dialog, HUD, Toast, Compass & Marker 3D (Optimized)
import * as THREE from 'three';
import { GAME_STATES, gameState } from './state.js';
import { scene, camera } from './scene.js';

// ── Variabel Internal untuk Typewriter Engine ──────────────────
export let isTypewriterDone = true;
let _twTimer = null;
let _currentFullText = ''; // Menyimpan salinan teks utuh untuk fitur skip dialog

// ── Interact Prompt ──────────────────────────────────────────
const interactPrompt = document.createElement('div');
interactPrompt.style.cssText = `
  position: absolute;
  top: 58%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: none;
  pointer-events: none;
  z-index: 15;
`;
interactPrompt.innerHTML = `
  <div id="ip-inner" style="background: rgba(10, 10, 15, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 10px 22px; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: white; font-family: 'Segoe UI', sans-serif; font-size: 15px; font-weight: bold; display: flex; align-items: center; box-shadow: 0 8px 24px rgba(0,0,0,0.5);">
    <span style="background: #fff; color: #000; padding: 3px 9px; border-radius: 4px; margin-right: 12px; font-size: 13px; box-shadow: inset 0 -2px 0 #ccc; font-family: monospace;">E</span>
    <span id="ip-label" style="letter-spacing: 0.5px;">Aksi</span>
  </div>`;
document.body.appendChild(interactPrompt);

export function showPrompt(label) {
  document.getElementById('ip-label').textContent = label;
  interactPrompt.style.display = 'block';
}
export function hidePrompt() { 
  interactPrompt.style.display = 'none'; 
}

// ── Dialog Box ───────────────────────────────────────────────
export const dialogBox = document.createElement('div');
dialogBox.style.cssText = `
  position: absolute;
  bottom: 8%;
  left: 50%;
  transform: translateX(-50%);
  width: 85%;
  max-width: 760px;
  background: rgba(12, 12, 22, 0.95);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 121, 198, 0.25);
  border-radius: 14px;
  padding: 22px 28px 18px 28px;
  color: #fff;
  font-family: 'Segoe UI', -apple-system, sans-serif;
  display: none;
  box-shadow: 0 16px 48px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,121,198,0.05);
  z-index: 20;
  box-sizing: border-box;
`;
dialogBox.innerHTML = `
  <div id="dialog-name" style="font-weight:700;font-size:17px;color:#ff79c6;
    margin-bottom:10px;letter-spacing:0.5px;display:flex;align-items:center;gap:8px;"></div>
  <div id="dialog-text" style="font-size:15px;line-height:1.85;min-height:56px;
    color:#dde0ee;letter-spacing:0.2px;"></div>
  <div id="dialog-lanjut" style="text-align:right;margin-top:12px;font-size:11px;
    color:#6272a4;font-weight:600;letter-spacing:1.5px;opacity:0;
    transition:opacity .4s ease;animation:blink 1.2s infinite;">[ E ] LANJUT ▶</div>`;
document.body.appendChild(dialogBox);

const styleEl = document.createElement('style');
styleEl.innerHTML = `
  @keyframes blink    { 0%,100%{opacity:1} 50%{opacity:.25} }
  @keyframes hudPulse { 0%{transform:scale(1)} 40%{transform:scale(1.18)} 100%{transform:scale(1)} }
  @keyframes hudGlow  { 0%,100%{text-shadow:none} 50%{text-shadow:0 0 12px #ff5555aa} }
`;
document.head.appendChild(styleEl);

// ── Typewriter Engine ─────────────────────────────────────────
export function runTypewriter(fullText, onDone) {
  isTypewriterDone = false;
  _currentFullText = fullText; // Simpan teks utuh untuk kebutuhan interupsi (skip)
  
  if (_twTimer) { clearInterval(_twTimer); _twTimer = null; }

  const textEl   = document.getElementById('dialog-text');
  const lanjutEl = document.getElementById('dialog-lanjut');
  if (lanjutEl) lanjutEl.style.opacity = '0';

  let i = 0;
  textEl.textContent = '';

  _twTimer = setInterval(() => {
    if (i < fullText.length) {
      textEl.textContent += fullText[i++];
    } else {
      clearInterval(_twTimer); _twTimer = null;
      isTypewriterDone = true;
      if (lanjutEl) lanjutEl.style.opacity = '1';
      if (onDone) onDone();
    }
  }, 26); // Kecepatan ketik ideal
}

export function skipTypewriter() {
  if (!isTypewriterDone && _twTimer) {
    clearInterval(_twTimer); _twTimer = null;
    isTypewriterDone = true;
    
    // FIX: Tembakkan langsung seluruh teks utuh agar tidak menggantung di layar
    const textEl = document.getElementById('dialog-text');
    if (textEl) textEl.textContent = _currentFullText;
    
    const lanjutEl = document.getElementById('dialog-lanjut');
    if (lanjutEl) lanjutEl.style.opacity = '1';
  }
}

// ── HUD ──────────────────────────────────────────────────────
const hudEl = document.createElement('div');
hudEl.style.cssText = `
  position: absolute;
  top: 20px;
  right: 24px;
  color: white;
  font-family: 'Segoe UI', sans-serif;
  font-size: 15px;
  text-align: right;
  pointer-events: none;
  z-index: 10;
  text-shadow: 0 2px 4px rgba(0,0,0,0.8);
`;
hudEl.innerHTML = `
  <div id="hud-heart" style="font-weight: bold; font-size: 16px; color: #ff5555;">❤️ 0 poin afeksi</div>
  <div id="hud-hint" style="margin-top: 6px; font-size: 13px; color: #a4a4c1; max-width: 260px; font-style: italic; line-height: 1.4;"></div>`;
document.body.appendChild(hudEl);

export function updateHUD(withPulse = false) {
  const el = document.getElementById('hud-heart');
  if (!el) return;
  el.textContent = `❤️ ${gameState.affectionPoints} poin afeksi`;
  if (withPulse) {
    el.style.animation = 'none';
    void el.offsetWidth; // Force reflow
    el.style.animation = 'hudPulse .45s ease, hudGlow .45s ease';
    setTimeout(() => { el.style.animation = ''; }, 480);
  }
}
export function setHint(text) {
  document.getElementById('hud-hint').textContent = text;
}

// ── Toast ─────────────────────────────────────────────────────
const toastEl = document.createElement('div');
toastEl.style.cssText = `
  position: absolute;
  bottom: 22%;
  left: 50%;
  transform: translateX(-50%) translateY(16px);
  background: rgba(24, 24, 37, 0.9);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border: 1px solid #ff79c6;
  border-radius: 30px;
  padding: 10px 26px;
  font-size: 0.95rem;
  color: #ff79c6;
  font-family: 'Segoe UI', sans-serif;
  font-weight: 600;
  opacity: 0;
  transition: opacity 0.3s ease, transform 0.3s ease;
  pointer-events: none;
  z-index: 30;
  box-shadow: 0 4px 20px rgba(255, 121, 198, 0.2);
`;
document.body.appendChild(toastEl);
let toastTimer = null;

export function showToast(msg, duration = 3000) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';
  toastEl.style.transform = 'translateX(-50%) translateY(0)';
  toastTimer = setTimeout(() => {
    toastEl.style.opacity = '0';
    toastEl.style.transform = 'translateX(-50%) translateY(16px)';
  }, duration);
}

// ── Chapter Title Card ────────────────────────────────────────
export function showChapterCard(chapter, title, callback, duration = 2400) {
  const card = document.createElement('div');
  card.style.cssText = [
    'position:fixed;inset:0;background:rgba(6,6,10,.9);',
    'display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'z-index:350;pointer-events:none;opacity:0;transition:opacity .55s ease;',
    'font-family:"Segoe UI",sans-serif;color:white;text-align:center;gap:8px;',
  ].join('');
  card.innerHTML = `
    <p style="color:#44475a;font-size:.62rem;letter-spacing:5px;text-transform:uppercase;">
      Surat untuk M
    </p>
    <p style="color:#6272a4;font-size:.7rem;letter-spacing:3px;margin-top:4px;">
      B A B A K &nbsp; ${chapter}
    </p>
    <h2 style="font-size:1.75rem;font-weight:300;letter-spacing:2px;color:#e2e2ee;margin:6px 0 0;">
      ${title}
    </h2>
    <div style="width:48px;height:1px;background:rgba(255,121,198,.3);margin-top:14px;"></div>
  `;
  document.body.appendChild(card);
  requestAnimationFrame(() => { card.style.opacity = '1'; });
  setTimeout(() => {
    card.style.opacity = '0';
    setTimeout(() => {
      card.parentNode && card.parentNode.removeChild(card);
      if (callback) callback();
    }, 560);
  }, duration);
}

// ── Fade Transition ───────────────────────────────────────────
export function fadeTransition(halfDuration = 400, callback) {
  const el = document.createElement('div');
  el.style.cssText = [
    'position:fixed;inset:0;background:#000;z-index:450;',
    'opacity:0;pointer-events:none;',
    `transition:opacity ${halfDuration}ms ease;`,
  ].join('');
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; });
  setTimeout(() => {
    if (callback) callback();
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => { el.parentNode && el.parentNode.removeChild(el); }, halfDuration);
    }, 80);
  }, halfDuration);
}

// ── Ending Screen ─────────────────────────────────────────────
export function showEndingScreen(title, msg, color, controls) {
  controls.unlock();
  document.body.style.cursor = 'auto';

  const existingEnding = document.getElementById('game-ending-screen');
  if (existingEnding) existingEnding.remove();

  const ap = gameState.affectionPoints;
  const grade = ap >= 65 ? { label: 'S', desc: 'Perfect Bond' }
              : ap >= 50 ? { label: 'A', desc: 'Close Friends' }
              : ap >= 35 ? { label: 'B', desc: 'Getting There' }
              : ap >= 20 ? { label: 'C', desc: 'Acquaintance' }
              :             { label: 'D', desc: 'Strangers' };

  const div = document.createElement('div');
  div.id = 'game-ending-screen';
  div.style.cssText = [
    'position:fixed;inset:0;background:#06060a;',
    'display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'color:white;font-family:"Segoe UI",sans-serif;z-index:999;',
    'padding:40px;box-sizing:border-box;opacity:0;transition:opacity .8s ease;',
  ].join('');

  div.innerHTML = `
    <p style="color:#44475a;font-size:.72rem;letter-spacing:4px;text-transform:uppercase;margin-bottom:28px;">
      S.M.A. Cahaya Bangsa — Hari Terakhir
    </p>
    <h1 style="font-size:clamp(1.8rem,6vw,3rem);color:${color};letter-spacing:3px;
               margin-bottom:20px;text-align:center;text-shadow:0 0 30px ${color}55;">
      ${title}
    </h1>
    <p style="font-size:1rem;color:#d1d1db;text-align:center;max-width:520px;
              white-space:pre-line;line-height:2;margin-bottom:28px;">${msg}</p>

    <div style="display:flex;gap:32px;align-items:center;margin-bottom:32px;
                background:#0d0d18;border:1px solid #282a36;border-radius:16px;padding:18px 36px;">
      <div style="text-align:center;">
        <div style="font-size:2.6rem;font-weight:900;color:${color};font-family:monospace;
                    text-shadow:0 0 20px ${color}88;">${grade.label}</div>
        <div style="font-size:.7rem;color:#6272a4;letter-spacing:2px;margin-top:2px;">${grade.desc}</div>
      </div>
      <div style="width:1px;height:48px;background:#282a36;"></div>
      <div style="text-align:center;">
        <div style="font-size:1.8rem;font-weight:700;color:#ff79c6;font-family:monospace;">${ap}</div>
        <div style="font-size:.7rem;color:#6272a4;letter-spacing:2px;margin-top:2px;">POIN AFEKSI</div>
      </div>
      <div style="width:1px;height:48px;background:#282a36;"></div>
      <div style="text-align:center;">
        <div style="font-size:1.8rem;font-weight:700;color:${gameState.secretItemFound ? '#bd93f9' : '#44475a'};
                    font-family:monospace;">${gameState.secretItemFound ? '✓' : '✗'}</div>
        <div style="font-size:.7rem;color:#6272a4;letter-spacing:2px;margin-top:2px;">SURAT RAHASIA</div>
      </div>
    </div>

    <button id="btn-restart" style="
      padding:13px 44px;border-radius:30px;background:${color};color:#0a0a0f;
      border:none;font-size:.95rem;font-weight:700;cursor:pointer;letter-spacing:1px;
      box-shadow:0 6px 24px ${color}44;transition:transform .2s,box-shadow .2s;
    ">↩ Main Lagi</button>
  `;
  document.body.appendChild(div);
  requestAnimationFrame(() => { div.style.opacity = '1'; });

  const btn = div.querySelector('#btn-restart');
  btn.addEventListener('mouseenter', () => { btn.style.transform = 'scale(1.07)'; btn.style.boxShadow = `0 10px 32px ${color}66`; });
  btn.addEventListener('mouseleave', () => { btn.style.transform = 'scale(1)';    btn.style.boxShadow = `0 6px 24px ${color}44`;  });
  btn.addEventListener('click', () => window.location.reload());
}

// ── Compass & Marker 3D ───────────────────────────────────────
const compassEl = document.createElement('div');
compassEl.style.cssText = `
  position: fixed;
  bottom: 26px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  pointer-events: none;
  z-index: 20;
`;
compassEl.innerHTML = `
  <svg id="compass-svg" width="42" height="42" viewBox="-19 -19 38 38"
    style="filter: drop-shadow(0 0 8px #ff79c6bb); transition: opacity .3s;">
    <circle r="17" fill="none" stroke="#2a2a44" stroke-width="2"/>
    <polygon id="compass-arrow" points="0,-13 4,5 0,2 -4,5" fill="#ff79c6" style="transform-origin: 0px 0px; transition: transform 0.1s ease-out;"/>
    <circle r="2.5" fill="#1a1a2e"/>
  </svg>
  <div id="compass-dist" style="font-size: 11px; color: #ff79c6; font-family: monospace; font-weight: bold; letter-spacing: .5px;"></div>
`;
document.body.appendChild(compassEl);

const _markerMat = new THREE.MeshStandardMaterial({
  color: 0xff79c6, 
  emissive: 0xff79c6, 
  emissiveIntensity: 1.2, 
  side: THREE.DoubleSide,
});

export let _objectiveMarker = null;
export let _markerBaseY = 2.2;

function disposeMarkerMemory(markerGroup) {
  if (!markerGroup) return;
  markerGroup.traverse(obj => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
    }
  });
}

export function setObjectiveMarker(x, y, z) {
  if (_objectiveMarker) { 
    disposeMarkerMemory(_objectiveMarker);
    scene.remove(_objectiveMarker); 
    _objectiveMarker = null; 
  }
  
  _markerBaseY = y;
  const g = new THREE.Group();

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), _markerMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 8), _markerMat);
  stem.position.y = 0.45;
  g.add(stem);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 8), _markerMat);
  tip.rotation.z = Math.PI;
  tip.position.y = 0.2;
  g.add(tip);

  g.position.set(x, y, z);
  scene.add(g);
  _objectiveMarker = g;
}

export function clearObjectiveMarker() {
  if (_objectiveMarker) { 
    disposeMarkerMemory(_objectiveMarker);
    scene.remove(_objectiveMarker); 
    _objectiveMarker = null; 
  }
}

export function updateMarkerAnimation(time) {
  if (!_objectiveMarker) return;
  _objectiveMarker.position.y = _markerBaseY + Math.sin(time * 3.5) * 0.12;
  _objectiveMarker.rotation.y = time * 1.5;
}

const OBJECTIVE_POSITIONS = {
  [GAME_STATES.EKSPLORASI_1]: { x: -1,    z: -3.2, label: 'Ngobrol' },
  [GAME_STATES.EKSPLORASI_2]: { x: -3.8,  z: 20,   label: 'Meja SOS' },
  [GAME_STATES.EKSPLORASI_3]: { x: -3.8,  z: 43.5, label: 'Ujung Lorong' },
};

export function updateCompass(playerGroup, controls) {
  const target = OBJECTIVE_POSITIONS[gameState.current];
  const svg    = document.getElementById('compass-svg');
  const distEl = document.getElementById('compass-dist');
  if (!svg) return;

  if (!target || !controls.isLocked) {
    svg.style.opacity = '0.2';
    if (distEl) distEl.textContent = '';
    return;
  }
  svg.style.opacity = '1';

  const dx = target.x - playerGroup.position.x;
  const dz = target.z - playerGroup.position.z;
  const dist = Math.sqrt(dx * dx + dz * dz);

  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const camAngle    = Math.atan2(camDir.x, camDir.z);
  const targetAngle = Math.atan2(dx, dz);
  
  const relDeg = ((targetAngle - camAngle) * 180 / Math.PI + 360) % 360;

  const arrow = document.getElementById('compass-arrow');
  if (arrow) arrow.style.transform = `rotate(${relDeg}deg)`;
  if (distEl) distEl.textContent = dist < 1.6 ? '✓ TARGET' : `${dist.toFixed(1)} m`;
}