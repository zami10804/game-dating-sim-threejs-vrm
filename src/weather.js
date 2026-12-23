// src/weather.js — Varian "sore hujan": gerimis di luar ruangan (labirin & taman)
// ─────────────────────────────────────────────────────────────────────────────
// Satu LineSegments dengan shader: setiap garis hujan jatuh & "membungkus" di
// dalam kotak 26 m yang selalu mengikuti kamera — tanpa update buffer per frame.
// Di dalam gedung hujan cukup terlihat lewat kaca jendela (scenery.js).
import * as THREE from 'three';
import { scene, camera } from './scene.js';

const COUNT = 1800;          // jumlah garis (grafis tinggi)
const BOX = 26, HEIGHT = 12;

const pos = new Float32Array(COUNT * 2 * 3);
const end = new Float32Array(COUNT * 2);
for (let i = 0; i < COUNT; i++) {
  const x = Math.random() * BOX, y = Math.random() * HEIGHT, z = Math.random() * BOX;
  for (let k = 0; k < 2; k++) {
    pos.set([x, y, z], (i * 2 + k) * 3);
    end[i * 2 + k] = k;
  }
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));

const uniforms = {
  uTime:    { value: 0 },
  uCenter:  { value: new THREE.Vector3() },
  uOpacity: { value: 0 },
  uColor:   { value: new THREE.Color(0xc4ccd8) },
};
const mat = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */`
    attribute float aEnd;
    uniform float uTime;
    uniform vec3 uCenter;
    varying float vA;
    void main() {
      vec3 p = position;
      p.x = uCenter.x + mod(p.x - uCenter.x, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
      p.z = uCenter.z + mod(p.z - uCenter.z, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
      p.y = mod(p.y - uTime * 7.5, ${HEIGHT.toFixed(1)}) + uCenter.y - 4.0;
      p += vec3(0.07, 1.0, 0.03) * aEnd * 0.34;
      float r = distance(p.xz, uCenter.xz);
      vA = (1.0 - smoothstep(${(BOX * 0.28).toFixed(1)}, ${(BOX * 0.5).toFixed(1)}, r)) * (0.35 + 0.65 * aEnd);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uOpacity;
    varying float vA;
    void main() { gl_FragColor = vec4(uColor, uOpacity * vA); }
  `,
});
const lines = new THREE.LineSegments(geo, mat);
lines.frustumCulled = false;
lines.visible = false;
lines.renderOrder = 2;
scene.add(lines);

/** Grafis rendah/sedang: lebih sedikit garis. */
export function setWeatherQuality(level) {
  const n = level === 'rendah' ? 600 : level === 'sedang' ? 1100 : COUNT;
  geo.setDrawRange(0, n * 2);
}

/**
 * @param {number} dt
 * @param {number} time     waktu nyata (dtk)
 * @param {number} rain     0…1
 * @param {boolean} outdoor pemain sedang di luar gedung
 */
export function updateWeather(dt, time, rain, outdoor) {
  const target = outdoor ? rain * 0.42 : 0;
  uniforms.uOpacity.value += (target - uniforms.uOpacity.value) * Math.min(1, dt * 3);
  lines.visible = uniforms.uOpacity.value > 0.01;
  if (!lines.visible) return;
  uniforms.uTime.value = time;
  uniforms.uCenter.value.copy(camera.position);
}

export function getWeatherState() {
  return { drizzle: lines.visible, opacity: +uniforms.uOpacity.value.toFixed(2), count: geo.drawRange.count === Infinity ? COUNT : geo.drawRange.count / 2 };
}

/** Untuk precompile shader saat loading. */
export const weatherGroup = lines;
