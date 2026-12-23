// src/post.js — Efek layar (hanya Grafis TINGGI): bloom lembut + color grading per zona
// ─────────────────────────────────────────────────────────────────────────────
// RenderPass → UnrealBloomPass (lampu, matahari, jendela berpendar)
//            → OutputPass (tone mapping ACES + sRGB)
//            → GradePass (tint, saturasi, kontras, vinyet — dilerp per zona)
// Lorong terasa sejuk, kantin & taman hangat. Grafis sedang/rendah merender
// langsung ke layar seperti sebelumnya (tanpa biaya tambahan).
//
// Catatan compile: merender ke render target memakai varian shader berbeda
// (tanpa tone mapping di material). withPipelineTarget() dipakai saat
// pre-compile supaya varian yang benar sudah siap sebelum objek terlihat.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { scene, camera, renderer } from './scene.js';
import { onSettingsChange } from './save.js';

const GRADES = {
  kelas:  { tint: [1.02, 1.0, 0.97],  sat: 1.05, contrast: 1.03, vignette: 0.22, bloom: 0.32 },
  lorong: { tint: [0.95, 0.99, 1.05], sat: 0.92, contrast: 1.06, vignette: 0.34, bloom: 0.3 },
  kantin: { tint: [1.05, 1.0, 0.93],  sat: 1.08, contrast: 1.03, vignette: 0.24, bloom: 0.34 },
  taman:  { tint: [1.05, 0.99, 0.93], sat: 1.12, contrast: 1.05, vignette: 0.3,  bloom: 0.42 },
};

const GradeShader = {
  uniforms: {
    tDiffuse:  { value: null },
    uTint:     { value: new THREE.Vector3(1, 1, 1) },
    uSat:      { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.2 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform float uSat, uContrast, uVignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uTint;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      vec2 q = (vUv - 0.5) * vec2(1.15, 1.0);
      col *= 1.0 - uVignette * smoothstep(0.32, 0.8, length(q));
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }
  `,
};

let composer = null, bloom = null, grade = null;
let _enabled = false;
let _zone = 'kelas';
const cur = { tint: new THREE.Vector3(1.02, 1, 0.97), sat: 1.05, contrast: 1.03, vignette: 0.22, bloom: 0.32 };

function build() {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  // MSAA di render target: tanpa ini tepi objek bergerigi (antialias kanvas tidak berlaku)
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), cur.bloom, 0.45, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
}

/** Nyalakan/matikan efek layar (dipanggil saat tingkat grafis berubah). */
export function setPostEnabled(on) {
  _enabled = !!on;
  if (_enabled && !composer) build();
  if (_enabled) resizePost();
}
export function isPostEnabled() { return _enabled; }

export function resizePost() {
  if (!composer) return;
  const size = renderer.getSize(new THREE.Vector2());
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(size.x, size.y);
}
window.addEventListener('resize', () => { if (_enabled) resizePost(); });
// Resolusi render berubah (scene.js sudah memperbarui rasio piksel lebih dulu)
onSettingsChange(key => { if (key === 'renderScale' && _enabled) resizePost(); });

/**
 * Jalankan fn dengan render target pipeline aktif terpasang — untuk
 * renderer.compile/compileAsync agar varian shader yang dipakai saat render
 * nyata sudah di-compile.
 */
export function withPipelineTarget(fn) {
  if (!_enabled || !composer) return fn();
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.readBuffer);
  try { return fn(); } finally { renderer.setRenderTarget(prev); }
}

/** Zona suasana (kelas / lorong / kantin / taman) — grading dilerp perlahan. */
export function setPostZone(zone) { if (GRADES[zone]) _zone = zone; }

export function renderFrame(delta) {
  if (!_enabled) { renderer.render(scene, camera); return; }
  const g = GRADES[_zone];
  const k = 1 - Math.exp(-delta * 1.5);
  cur.tint.x += (g.tint[0] - cur.tint.x) * k;
  cur.tint.y += (g.tint[1] - cur.tint.y) * k;
  cur.tint.z += (g.tint[2] - cur.tint.z) * k;
  cur.sat += (g.sat - cur.sat) * k;
  cur.contrast += (g.contrast - cur.contrast) * k;
  cur.vignette += (g.vignette - cur.vignette) * k;
  cur.bloom += (g.bloom - cur.bloom) * k;
  const u = grade.uniforms;
  u.uTint.value.copy(cur.tint);
  u.uSat.value = cur.sat;
  u.uContrast.value = cur.contrast;
  u.uVignette.value = cur.vignette;
  bloom.strength = cur.bloom;
  composer.render(delta);
}

export function getPostState() {
  return {
    enabled: _enabled, zone: _zone,
    bloom: +cur.bloom.toFixed(3), sat: +cur.sat.toFixed(3), vignette: +cur.vignette.toFixed(3),
    tint: cur.tint.toArray().map(v => +v.toFixed(3)),
  };
}
