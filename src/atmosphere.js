// src/atmosphere.js — Suasana taman epilog: rumput bergoyang, daun gugur,
//                     serbuk bunga melayang, pegunungan & gedung sekolah di kejauhan
// ─────────────────────────────────────────────────────────────────────────────
// Semua dibuat sekali (jumlah maksimum) lalu jumlah yang digambar diatur sesuai
// Pengaturan → Grafis: tinggi = penuh, sedang = sebagian, rendah = tanpa efek.
// Mengubah .count / drawRange tidak memicu compile ulang shader.
import * as THREE from 'three';
import { FIELD, FIELD_BENCHES, FIELD_TREES, OYEN_GARDEN_SPOT } from './locations.js';
import { dustMat } from './scenery.js';
import { rng, canvasTexture } from './textures.js';

const GRASS_MAX = 22000;
const LEAF_MAX  = 90;
const MOTE_MAX  = 180;
const COUNTS = {
  tinggi: { grass: GRASS_MAX, leaves: LEAF_MAX, motes: MOTE_MAX },
  sedang: { grass: 8000, leaves: 40, motes: 0 },
  rendah: { grass: 0, leaves: 0, motes: 0 },
};

export const windUniforms = { uTime: { value: 0 }, uWind: { value: 0.09 } };

// ═══════════════════════════════════════════════════════════════
// RUMPUT — InstancedMesh, goyangan angin di vertex shader
// ═══════════════════════════════════════════════════════════════
function bladeGeometry() {
  // Helai meruncing setinggi 1 (tinggi sebenarnya dari skala instance)
  const w = 0.5;
  const pos = [-w, 0, 0, w, 0, 0, -w * 0.65, 0.5, 0, w * 0.65, 0.5, 0, 0, 1, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Normal condong ke atas: helai tersinari merata dari dua sisi
  const n = new THREE.Vector3(0, 0.85, 0.5).normalize();
  g.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
  const base = [0.05, 0.11, 0.025], mid = [0.11, 0.22, 0.045], tip = [0.24, 0.38, 0.08];
  g.setAttribute('color', new THREE.Float32BufferAttribute([...base, ...base, ...mid, ...mid, ...tip], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  return g;
}

function createGrass() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float kH = clamp( position.y, 0.0, 1.0 );
        float ph = uTime * 1.5 + mvPosition.x * 0.33 + mvPosition.z * 0.21;
        float gust = 0.65 + 0.35 * sin( uTime * 0.37 + mvPosition.x * 0.05 );
        vec2 sway = vec2( sin( ph ) * 0.8 + sin( ph * 2.7 + 1.3 ) * 0.2, cos( ph * 0.8 + 0.5 ) * 0.35 );
        mvPosition.xz += sway * uWind * gust * kH * kH * 4.0;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
      `);
    // DoubleSide membalik normal di muka belakang → separuh helai menghadap tanah & tampak hitam.
    // Normal condong ke atas dipakai apa adanya di kedua sisi.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );\n  nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => 'grass-wind-v2';

  const mesh = new THREE.InstancedMesh(bladeGeometry(), mat, GRASS_MAX);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const r = rng(4242);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), sc = new THREE.Vector3();
  const col = new THREE.Color();
  const hw = FIELD.width / 2 - 0.25, hd = FIELD.depth / 2 - 0.25;
  const blocked = (x, z) => {
    if (Math.abs(x - FIELD.centerX) < 1.3) return true; // jalur batu
    for (const b of FIELD_BENCHES) if (Math.abs(x - b.x) < 0.95 && Math.abs(z - b.z) < 0.4) return true;
    for (const [tx, tz] of FIELD_TREES) if (Math.hypot(x - tx, z - tz) < 0.35) return true;
    return nearSpot(x, z) < 0.24;
  };
  // Di depan bangku Mika rumputnya pendek (sering diinjak) — di sanalah Oyen tidur
  const nearSpot = (x, z) => Math.hypot(x - OYEN_GARDEN_SPOT.x, z - OYEN_GARDEN_SPOT.z);
  let i = 0;
  // Urutan acak sudah merata → mengurangi .count tetap menyisakan rumput tersebar rata
  while (i < GRASS_MAX) {
    const cx = FIELD.centerX + (r() * 2 - 1) * hw, cz = FIELD.centerZ + (r() * 2 - 1) * hd;
    if (blocked(cx, cz)) continue;
    const x = cx + (r() - 0.5) * 0.25, z = cz + (r() - 0.5) * 0.25;
    if (blocked(x, z)) continue;
    const h = (0.16 + r() * 0.26) * (0.35 + 0.65 * THREE.MathUtils.smoothstep(nearSpot(x, z), 0.35, 1.3));
    e.set((r() - 0.5) * 0.35, r() * Math.PI * 2, (r() - 0.5) * 0.35);
    q.setFromEuler(e);
    p.set(x, 0, z);
    sc.set(0.05 + r() * 0.035, h, 1);
    m4.compose(p, q, sc);
    mesh.setMatrixAt(i, m4);
    const v = 0.8 + r() * 0.4;
    col.setRGB(v * (0.95 + r() * 0.15), v, v * (0.85 + r() * 0.2));
    mesh.setColorAt(i, col);
    i++;
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// ═══════════════════════════════════════════════════════════════
// DAUN GUGUR — dihitung di CPU (90 daun = murah)
// ═══════════════════════════════════════════════════════════════
const LEAF_AREA = { x: FIELD_BENCHES[0].x + 2, z: FIELD_BENCHES[0].z - 1, r: 9, top: 5 };
function createLeaves() {
  const tex = canvasTexture('leaf', 64, 64, (c, w) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(w * 0.5, 2);
    c.quadraticCurveTo(w - 4, w * 0.45, w * 0.5, w - 2);
    c.quadraticCurveTo(4, w * 0.45, w * 0.5, 2);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(w * 0.5, 4); c.lineTo(w * 0.5, w - 4); c.stroke();
  });
  // Sedikit emissive: daun yang membelakangi matahari tidak tampak seperti bintik hitam
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x7a4414, emissiveIntensity: 0.55 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.1), mat, LEAF_MAX);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  const r = rng(77);
  const palette = [0xd9822b, 0xe8b23a, 0xc0562a, 0x8fa83a, 0xf0c35a].map(h => new THREE.Color(h));
  const leaves = [];
  for (let i = 0; i < LEAF_MAX; i++) {
    const l = { x: 0, y: 0, z: 0, vy: 0, ph: r() * 6.28, f: 0.8 + r() * 1.2, rx: r() * 6, ry: r() * 6, rz: r() * 6, spin: 0.8 + r() * 2.2, rest: 0 };
    respawn(l, r, true);
    leaves.push(l);
    mesh.setColorAt(i, palette[i % palette.length]);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.userData = { leaves, r };
  return mesh;
}
function respawn(l, r, anywhere = false) {
  const a = r() * Math.PI * 2, d = Math.sqrt(r()) * LEAF_AREA.r;
  l.x = LEAF_AREA.x + Math.cos(a) * d;
  l.z = LEAF_AREA.z + Math.sin(a) * d;
  l.y = anywhere ? r() * LEAF_AREA.top : LEAF_AREA.top - r() * 1.2;
  l.vy = 0.35 + r() * 0.35;
  l.rest = 0;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function updateLeaves(mesh, dt, time) {
  const { leaves, r } = mesh.userData;
  const n = mesh.count;
  for (let i = 0; i < n; i++) {
    const l = leaves[i];
    if (l.y <= 0.012) {
      l.y = 0.012;
      l.rest += dt;
      if (l.rest > 4 + (i % 5)) respawn(l, r);
    } else {
      l.y -= l.vy * dt;
      l.x += (Math.sin(time * l.f + l.ph) * 0.55 + 0.25) * dt;
      l.z += Math.cos(time * l.f * 0.8 + l.ph) * 0.35 * dt;
      l.rx += l.spin * dt; l.rz += l.spin * 0.7 * dt;
    }
    const flat = l.y <= 0.012;
    _e.set(flat ? -Math.PI / 2 : l.rx, l.ry, flat ? 0 : l.rz);
    _q.setFromEuler(_e);
    _p.set(l.x, l.y, l.z);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ═══════════════════════════════════════════════════════════════
// SERBUK BUNGA / DEBU KEEMASAN melayang di sekitar bangku
// ═══════════════════════════════════════════════════════════════
function createMotes() {
  const r = rng(91);
  const pos = new Float32Array(MOTE_MAX * 3), seed = new Float32Array(MOTE_MAX);
  for (let i = 0; i < MOTE_MAX; i++) {
    pos[i * 3] = LEAF_AREA.x + (r() - 0.5) * 16;
    pos[i * 3 + 1] = 0.3 + r() * 2.8;
    pos[i * 3 + 2] = LEAF_AREA.z + (r() - 0.5) * 14;
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pts = new THREE.Points(g, dustMat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}

// ═══════════════════════════════════════════════════════════════
// LATAR JAUH — dua lapis pegunungan + gedung sekolah
// ═══════════════════════════════════════════════════════════════
function ridge(x, seed) {
  const n = (v) => {
    const i = Math.floor(v), f = v - i, s = f * f * (3 - 2 * f);
    const h = k => { const t = Math.sin((k + seed * 13.7) * 127.1) * 43758.5453; return t - Math.floor(t); };
    return h(i) * (1 - s) + h(i + 1) * s;
  };
  return n(x) * 0.6 + n(x * 2.7 + 3.1) * 0.3 + n(x * 6.3 + 7.7) * 0.1;
}
function mountainRing(radius, minH, maxH, color, seed) {
  const SEG = 160;
  const pos = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    // Profil dibuat periodik (sambungan ujung-awal mulus)
    const u = (i % SEG) / SEG * 24;
    const h = minH + (maxH - minH) * ridge(u, seed);
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    pos.push(x, -2, z, x, h, z);
    if (i < SEG) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.position.set(FIELD.centerX, 0, FIELD.centerZ);
  return m;
}
function schoolBuilding() {
  const g = new THREE.Group();
  const W = 34, H = 10.5, D = 8, z = FIELD.centerZ - FIELD.depth / 2 - 33;
  const tex = canvasTexture('school_far', 512, 160, (c, w, h) => {
    c.fillStyle = '#d9cbb0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b9a88a';
    for (let f = 0; f < 3; f++) c.fillRect(0, f * h / 3 + h / 3 - 4, w, 4); // lis per lantai
    for (let f = 0; f < 3; f++) for (let k = 0; k < 24; k++) {
      c.fillStyle = (k * 7 + f * 3) % 11 === 0 ? '#6b7c8c' : '#3a4654';
      c.fillRect(6 + k * 21, f * h / 3 + 12, 12, h / 3 - 26);
    }
  });
  const wall = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall);
  body.position.set(FIELD.centerX, H / 2, z);
  g.add(body);
  // Atap perisai: limas segi empat yang diregangkan sepanjang gedung
  const roofGeo = new THREE.CylinderGeometry(0.01, D * 0.62, 2.6, 4, 1).rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x8a3322, roughness: 0.8 }));
  roof.scale.set(W / (D * 0.88), 1, 1);
  roof.position.set(FIELD.centerX, H + 1.3, z);
  g.add(roof);
  return g;
}

// ═══════════════════════════════════════════════════════════════
// API
// ═══════════════════════════════════════════════════════════════
let grass = null, leaves = null, motes = null;
let _level = 'tinggi';

/** Bangun semua efek taman (dipanggil world.js, ditambahkan ke grup taman). */
export function createGardenAtmosphere() {
  const g = new THREE.Group();
  g.add(mountainRing(84, 7, 15, 0x9a7f9c, 1));
  g.add(mountainRing(72, 3, 9, 0x6f6a7e, 2));
  g.add(schoolBuilding());
  grass = createGrass();
  leaves = createLeaves();
  motes = createMotes();
  g.add(grass, leaves, motes);
  setAtmosphereQuality(_level);
  return g;
}

export function setAtmosphereQuality(level) {
  _level = COUNTS[level] ? level : 'tinggi';
  const c = COUNTS[_level];
  if (grass) { grass.count = c.grass; grass.visible = c.grass > 0; }
  if (leaves) { leaves.count = c.leaves; leaves.visible = c.leaves > 0; }
  if (motes) { motes.geometry.setDrawRange(0, c.motes); motes.visible = c.motes > 0; }
}

/** Per frame — hanya bekerja saat taman terlihat. */
export function updateAtmosphere(dt, time, gardenVisible) {
  windUniforms.uTime.value = time;
  if (!gardenVisible || !leaves || !leaves.visible) return;
  updateLeaves(leaves, dt, time);
}

export function getAtmosphereState() {
  return {
    level: _level,
    grass: grass ? (grass.visible ? grass.count : 0) : null,
    leaves: leaves ? (leaves.visible ? leaves.count : 0) : null,
    motes: motes ? (motes.visible ? motes.geometry.drawRange.count : 0) : null,
  };
}
