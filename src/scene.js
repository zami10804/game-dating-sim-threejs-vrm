// src/scene.js — Setup Scene, Kamera, Renderer & Lighting
import * as THREE from 'three';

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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Batasi di max 2 agar performa tetap terjaga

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
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
scene.add(hemiLight);

// AmbientLight: Diturunkan sedikit intensitasnya agar area bayangan tidak terlalu terang/flat
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

// DirectionalLight: Sumber cahaya utama penentu bayangan objek
const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(5, 12, 8);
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

// ======================================================
// RESIZE HANDLER
// ======================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});