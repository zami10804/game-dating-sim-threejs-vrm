// src/scene.js — Setup Scene, Kamera, Renderer, Lighting & Kualitas Grafis
import * as THREE from 'three';
import { getSettings, setSetting, onSettingsChange } from './save.js';
import { IS_COARSE } from './device.js';

// ======================================================
// SCENE & FOG
// ======================================================
export const scene = new THREE.Scene();
const bgColor = 0x1a1a24;
scene.background = new THREE.Color(bgColor);

// Menambahkan efek kabut tipis agar ujung koridor menyatu dengan background secara halus
scene.fog = new THREE.FogExp2(bgColor, 0.025);

// ======================================================
// CAMERA
// ======================================================
export const camera = new THREE.PerspectiveCamera(
  60, 
  window.innerWidth / window.innerHeight, 
  0.1, 
  100
);

// ======================================================
// RENDERER Settings (Color Space & Shadows)
// ======================================================
export const renderer = new THREE.WebGLRenderer({ 
  antialias: true,
  powerPreference: "high-performance" // Meminta browser mengutamakan GPU diskrit jika ada
});

renderer.setSize(window.innerWidth, window.innerHeight);

// Driver grafis bisa mati sesaat (laptop ganti GPU, bangun dari sleep): jelaskan ke pemain.
// Three.js memulihkan sumber daya GPU sendiri setelah 'webglcontextrestored'.
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (window.__gfxError) window.__gfxError('lost'); });
renderer.domElement.addEventListener('webglcontextrestored', () => { if (window.__gfxError) window.__gfxError(null); });

// Pengaturan warna modern Three.js agar tekstur GLTF/VRM terlihat cerah & realistis
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

// Pengaturan Bayangan
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Memasukkan ke DOM secara aman
const appContainer = document.getElementById('app');
if (appContainer) {
  appContainer.appendChild(renderer.domElement);
} else {
  console.error("Elemen dengan ID 'app' tidak ditemukan di HTML!");
}

// ======================================================
// LIGHTING
// ======================================================
// HemisphereLight: Memberikan warna langit dan pantulan lantai yang natural
export const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
scene.add(hemiLight);

// AmbientLight: Diturunkan sedikit intensitasnya agar area bayangan tidak terlalu terang/flat
export const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

// DirectionalLight: Sumber cahaya utama penentu bayangan objek
export const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
export const DIR_LIGHT_OFFSET = new THREE.Vector3(5, 12, 8);
dirLight.position.copy(DIR_LIGHT_OFFSET);
dirLight.castShadow = true;

// Optimasi Kualitas Bayangan agar tidak nge-blur atau pecah kotak-kotak
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;

// Mengatur batas kamera bayangan agar pas dengan skala koridor
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 25;
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;

// Menghilangkan bug garis-garis hitam pada permukaan mesh (Shadow Acne)
dirLight.shadow.bias = -0.0005; 

scene.add(dirLight);
// Target ikut ditambahkan ke scene supaya bisa digeser mengikuti pemain
// (area bayangan ±10 m sebelumnya terkunci di sekitar kelas → lorong z>10
// sama sekali tidak punya bayangan). Lihat updateSunFollow() di main.js.
scene.add(dirLight.target);

// ======================================================
// KUALITAS GRAFIS (Pengaturan → Grafis)
// ======================================================
//   rendah  — resolusi 1×, tanpa bayangan            (laptop lama / ponsel)
//   sedang  — resolusi ≤1.25×, bayangan 1024 (PCF)   (default ponsel/tablet)
//   tinggi  — resolusi ≤2×, bayangan 2048 halus      (default komputer)
export const GRAPHICS_LEVELS = {
  rendah: { pixelRatio: 1,    shadows: false, shadowSize: 512,  soft: false },
  sedang: { pixelRatio: 1.25, shadows: true,  shadowSize: 1024, soft: false },
  tinggi: { pixelRatio: 2,    shadows: true,  shadowSize: 2048, soft: true },
};
let _gfx = null;

// Resolusi render (Pengaturan → Resolusi render): pengali rasio piksel.
// Diturunkan otomatis oleh perf.js bila FPS terus rendah.
export const RENDER_SCALES = [1, 0.85, 0.7];
function pixelRatioFor(level) {
  const g = GRAPHICS_LEVELS[level] || GRAPHICS_LEVELS.tinggi;
  const s = getSettings().renderScale;
  const scale = RENDER_SCALES.includes(s) ? s : 1;
  return Math.max(0.5, Math.min(window.devicePixelRatio, g.pixelRatio) * scale);
}

/** Terapkan tingkat grafis. Mengubah bayangan = compile ulang shader sekali (jeda singkat). */
export function applyGraphics(level) {
  const g = GRAPHICS_LEVELS[level] || GRAPHICS_LEVELS.tinggi;
  renderer.setPixelRatio(pixelRatioFor(level));
  const type = g.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  const programChange = _gfx !== null && (renderer.shadowMap.enabled !== g.shadows || renderer.shadowMap.type !== type);
  renderer.shadowMap.enabled = g.shadows;
  renderer.shadowMap.type = type;
  if (dirLight.shadow.mapSize.x !== g.shadowSize) {
    dirLight.shadow.mapSize.set(g.shadowSize, g.shadowSize);
    if (dirLight.shadow.map) { dirLight.shadow.map.dispose(); dirLight.shadow.map = null; }
  }
  if (programChange) {
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
  }
  _gfx = level;
}
export function getGraphicsLevel() { return _gfx; }

// Pertama kali main: pilih otomatis sesuai perangkat
if (!GRAPHICS_LEVELS[getSettings().graphics]) setSetting('graphics', IS_COARSE ? 'sedang' : 'tinggi');
applyGraphics(getSettings().graphics);
onSettingsChange((key, value) => {
  if (key === 'graphics') applyGraphics(value);
  else if (key === 'renderScale') renderer.setPixelRatio(pixelRatioFor(_gfx));
});

// ======================================================
// RESIZE HANDLER
// ======================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(pixelRatioFor(_gfx));
});