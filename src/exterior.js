// src/exterior.js — Halaman sekolah di sekeliling gedung (yang terlihat dari jendela)
// ─────────────────────────────────────────────────────────────────────────────
// Jendela luar adalah lubang sungguhan, jadi yang terlihat di baliknya harus
// dunia yang benar-benar ada di tempat itu. Gedung kini SATU PERSEGI PANJANG
// (floorplan.js: BUILDING) beratap pelana tunggal dengan bubungan tepat di atas
// lorong; halaman mengelilinginya sesuai zona SITE:
//   • lapangan    — timur: lapangan upacara/basket, tiang bendera, gedung kelas X
//                   (terlihat dari jendela XI-B lewat teras, dan dari XI-C)
//   • taman timur — rumput & pepohonan di depan XI-E dan kantin
//   • kebun       — barat: bedeng sayur & pohon mangga (jendela XI-D)
//   • parkiran    — barat: atap parkir sepeda & mobil guru (jendela XI-A)
//   • depan       — selatan: gerbang, jalan paving, kamboja
//   • belakang    — utara: tandon air
// Plus teras beratap di sisi jendela XI-B (lantai, tiang, balok, plafon), cangkang
// ruang pelengkap (ruang guru & toilet — jendela bertirai, tidak bisa dimasuki),
// pagar keliling, lampu taman (menyala saat mendung/sore — emissive saja, jumlah
// lampu scene tetap) dan kubah langit yang mengikuti kamera: matahari, awan &
// gunung berada di ARAH DUNIA yang tetap. Semua mesh statis digabung per material.
import * as THREE from 'three';
import { windowUniforms } from './scenery.js';
import { BLOCKS, SITE, BUILDING, TERAS, blockAt, behind } from './floorplan.js';
import { mergeStaticMeshes, CORRIDOR, EXIT_DOOR_GAP } from './environment.js';
import { CANTEEN, CANTEEN_WINDOW_Z } from './locations.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, rng, grassTexture, pavingTexture } from './textures.js';

const EAVE = 3.2;       // tinggi puncak dinding gedung
const PITCH = 0.47;     // tan 25° — kemiringan atap genteng (gedung kelas X)
const MAIN_PITCH = 0.32; // atap gedung kita lebih landai (bentang 24.6 m)

// ═══════════════════════════════════════════════════════════════
// MATERIAL HALAMAN — kabut jarak sendiri (kabut lorong yang gelap tidak dipakai)
// ═══════════════════════════════════════════════════════════════
const hazeUniforms = { uOutHaze: windowUniforms.uHaze, uOutHazeD: { value: 0.0095 } };
function outdoor(mat) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutHaze = hazeUniforms.uOutHaze;
    sh.uniforms.uOutHazeD = hazeUniforms.uOutHazeD;
    sh.fragmentShader = 'uniform vec3 uOutHaze;\nuniform float uOutHazeD;\n' + sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      { float hd = length(vViewPosition) * uOutHazeD; gl_FragColor.rgb = mix(gl_FragColor.rgb, uOutHaze, (1.0 - exp(-hd * hd)) * 0.9); }`,
    );
  };
  mat.customProgramCacheKey = () => 'outdoor-haze';
  return mat;
}
const std = (o) => outdoor(new THREE.MeshStandardMaterial(o));

const tex = (key, w, h, draw, repeat) => canvasTexture(key, w, h, draw, repeat ? { repeat } : {});

const grassTex = grassTexture();
const pavingTex = pavingTexture();
const tileTex = tex('ext-roof', 256, 256, (c, w, h) => {
  const r = rng(9);
  c.fillStyle = '#8f3d24'; c.fillRect(0, 0, w, h);
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y = (i / rows) * h;
    for (let x = 0; x < w; x += 32) {
      const v = r() * 25 | 0;
      const grad = c.createLinearGradient(0, y, 0, y + h / rows);
      grad.addColorStop(0, `rgb(${168 + v},${78 + v / 2},${48})`);
      grad.addColorStop(1, `rgb(${112 + v},${44},${28})`);
      c.fillStyle = grad;
      c.fillRect(x + ((i % 2) * 16) + 1, y + 1, 30, h / rows - 2);
    }
  }
}, [1, 1]);
const courtTex = tex('ext-court', 512, 576, (c, w, h) => {
  // 16 × 18 m → 32 px/m. Lapangan semen hijau + garis basket & barisan upacara
  const m = 32;
  c.fillStyle = '#7d9181'; c.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.06})`; c.fillRect(r() * w, r() * h, 3, 3); }
  c.strokeStyle = '#f2f2ec'; c.lineWidth = 3;
  c.strokeRect(0.5 * m, 0.5 * m, w - m, h - m);
  c.beginPath(); c.moveTo(0.5 * m, h / 2); c.lineTo(w - 0.5 * m, h / 2); c.stroke();
  c.beginPath(); c.arc(w / 2, h / 2, 1.8 * m, 0, Math.PI * 2); c.stroke();
  for (const end of [0, 1]) {
    const y0 = end ? h - 0.5 * m : 0.5 * m, dir = end ? -1 : 1;
    c.strokeRect(w / 2 - 2.45 * m, Math.min(y0, y0 + dir * 5.8 * m), 4.9 * m, 5.8 * m);
    c.beginPath(); c.arc(w / 2, y0 + dir * 5.8 * m, 1.8 * m, end ? Math.PI : 0, end ? 0 : Math.PI, false); c.stroke();
    c.beginPath(); c.arc(w / 2, y0 + dir * 1.2 * m, 6.75 * m, end ? Math.PI * 1.08 : Math.PI * 0.08, end ? Math.PI * 1.92 : Math.PI * 0.92); c.stroke();
  }
});
const facadeTex = tex('ext-facade', 256, 474, (c, w, h) => {
  // Satu "bentang" gedung dua lantai: 4 m × 7.4 m (64 px/m)
  const m = 64, Y = (y) => h - y * m;
  c.fillStyle = '#e6d9bd'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8c877d'; c.fillRect(0, Y(0.5), w, 0.5 * m);
  c.fillStyle = '#d1c3a4'; c.fillRect(0, Y(3.85), w, 0.35 * m);
  c.fillStyle = '#c9bb9c'; c.fillRect(0, Y(7.4), w, 0.25 * m);
  for (const fy of [0, 3.7]) for (const x of [0.5, 2.3]) {
    const x0 = x * m, y0 = Y(fy + 2.55), ww = 1.2 * m, hh = 1.35 * m;
    c.fillStyle = '#f1ece1'; c.fillRect(x0 - 4, y0 - 4, ww + 8, hh + 8);
    const g = c.createLinearGradient(0, y0, 0, y0 + hh);
    g.addColorStop(0, '#5b7088'); g.addColorStop(1, '#27313c');
    c.fillStyle = g; c.fillRect(x0, y0, ww, hh);
    c.fillStyle = '#f1ece1'; c.fillRect(x0 + ww / 2 - 2, y0, 4, hh); c.fillRect(x0, y0 + hh * 0.3, ww, 3);
  }
}, [8, 1]);
// Muka samping gedung kelas X (8 m = 2 bentang)
const facadeEndTex = facadeTex.clone();
facadeEndTex.wrapS = facadeEndTex.wrapT = THREE.RepeatWrapping;
facadeEndTex.repeat.set(2, 1);
facadeEndTex.needsUpdate = true;
// Muka luar ruang pelengkap: satu bentang 3.5 m × 3.2 m (64 px/m) — jendela bertirai + roster
function shellFacade(key, kind) {
  return tex(key, 224, 205, (c, w, h) => {
    const m = 64, Y = (y) => h - y * m;
    c.fillStyle = '#e3dac9'; c.fillRect(0, 0, w, h);
    const r = rng(kind === 'nako' ? 61 : 17);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(90,70,40,${r() * 0.05})`; c.fillRect(r() * w, r() * h, 2, 2); }
    if (kind === 'nako') {
      // Toilet/gudang: jendela nako tinggi & sempit (kaca buram berlapis)
      for (const x of [0.55, 2.15]) {
        const x0 = x * m, y0 = Y(2.75), ww = 0.8 * m, hh = 0.6 * m;
        c.fillStyle = '#f4f1ea'; c.fillRect(x0 - 3, y0 - 3, ww + 6, hh + 6);
        for (let k = 0; k < 5; k++) {
          const g = c.createLinearGradient(0, y0 + k * hh / 5, 0, y0 + (k + 1) * hh / 5);
          g.addColorStop(0, '#b9c6cc'); g.addColorStop(1, '#7e8d95');
          c.fillStyle = g; c.fillRect(x0, y0 + k * hh / 5 + 1, ww, hh / 5 - 2);
        }
      }
      return;
    }
    // Ruang guru: jendela 1.5 × 1.2 m bertirai krem, roster di atasnya
    const x0 = 1.0 * m, y0 = Y(2.2), ww = 1.5 * m, hh = 1.2 * m;
    c.fillStyle = '#f4f1ea'; c.fillRect(x0 - 4, y0 - 4, ww + 8, hh + 8);
    const g = c.createLinearGradient(0, y0, 0, y0 + hh);
    g.addColorStop(0, '#4f6276'); g.addColorStop(1, '#232b33');
    c.fillStyle = g; c.fillRect(x0, y0, ww, hh);
    const open = 0.18 + r() * 0.1;
    for (const side of [0, 1]) {
      const cw = ww * (0.5 - open / 2);
      const cx = side ? x0 + ww - cw : x0;
      c.fillStyle = '#e8d6b0'; c.fillRect(cx, y0, cw, hh);
      c.strokeStyle = 'rgba(150,120,80,0.45)'; c.lineWidth = 1;
      for (let k = 4; k < cw; k += 7) { c.beginPath(); c.moveTo(cx + k, y0); c.lineTo(cx + k + (side ? -2 : 2), y0 + hh); c.stroke(); }
    }
    c.fillStyle = '#f4f1ea'; c.fillRect(x0 + ww / 2 - 2, y0, 4, hh);
    c.fillStyle = '#d8ceb8'; c.fillRect(x0 - 8, Y(1.0) - 2, ww + 16, 6); // ambang
    for (let k = 0; k < 6; k++) {
      c.fillStyle = '#cfc4ad'; c.fillRect(x0 + k * ww / 6 + 3, Y(2.72), ww / 6 - 6, 0.3 * m);
      c.fillStyle = '#3c3a36'; c.beginPath(); c.arc(x0 + (k + 0.5) * ww / 6, Y(2.57), 5, 0, Math.PI * 2); c.fill();
    }
  }, [1, 1]); // berulang per bentang (buildShells mengalikan uv dengan jumlah bentang)
}
const shellTex = shellFacade('ext-shell', 'guru');
const nakoTex = shellFacade('ext-nako', 'nako');
const terasTex = tex('ext-teras', 128, 128, (c, w, h) => {
  // Ubin teraso terakota 40 cm (0.8 m per tekstur) — warna bata yang sudah pudar,
  // nat semen terang (merah bata jenuh dulu terlalu menyala di bawah matahari sore)
  const r = rng(33);
  c.fillStyle = '#9d9284'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    const v = r() * 14 | 0;
    c.fillStyle = `rgb(${142 + v},${104 + v * 0.6 | 0},${88 + v * 0.4 | 0})`;
    c.fillRect(x * 64 + 1.5, y * 64 + 1.5, 61, 61);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '245,235,220' : '70,50,40'},${r() * 0.18})`; c.fillRect(x * 64 + 2 + r() * 59, y * 64 + 2 + r() * 59, 1.5, 1.5); }
  }
}, [1, 1]); // berulang: flat() memberi uv sepanjang lantai / 0.8 m
// Roster beton di segitiga pelana (ventilasi loteng): blok 20 cm, lubang bunga
const rosterTex = tex('ext-roster', 256, 32, (c, w, h) => {
  c.fillStyle = '#d9cfbb'; c.fillRect(0, 0, w, h);
  const s = 16;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    c.fillStyle = '#cbbfa8'; c.fillRect(x + 1, y + 1, s - 2, s - 2);
    c.fillStyle = '#2e2b27';
    c.beginPath(); c.arc(x + s / 2, y + s / 2, 4.2, 0, Math.PI * 2); c.fill();
    for (const [dx, dy] of [[2.5, 2.5], [s - 2.5, 2.5], [2.5, s - 2.5], [s - 2.5, s - 2.5]]) {
      c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx + (dx < s / 2 ? 3 : -3), y + dy); c.lineTo(x + dx, y + dy + (dy < s / 2 ? 3 : -3)); c.fill();
    }
  }
}, [1, 1]); // berulang (pita roster lebih lebar dari satu tekstur)
const gateSignTex = tex('ext-gate-sign', 256, 48, (c, w, h) => {
  c.fillStyle = '#1f3a5c'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#e8d9a8'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6);
  c.fillStyle = '#f4ecd2'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('SELAMAT DATANG', w / 2, h / 2 + 1);
});
// Papan nama sekolah di dinding depan XI-B (ujung jalan masuk dari gerbang; dinding itu
// di dalam kelas adalah dinding papan tulis, jadi di luarnya tidak berjendela)
const schoolSignTex = tex('ext-school-sign', 512, 96, (c, w, h) => {
  c.fillStyle = '#1f3a5c'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#e8d9a8'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
  c.fillStyle = '#f4ecd2'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 40px sans-serif'; c.fillText('SMA CAHAYA BANGSA', w / 2, h / 2 - 9);
  c.fillStyle = '#c9bf9a'; c.font = '17px sans-serif'; c.fillText('GEDUNG KELAS XI', w / 2, h / 2 + 26);
});
const flagTex = tex('ext-flag', 64, 42, (c, w, h) => {
  c.fillStyle = '#ce1126'; c.fillRect(0, 0, w, h / 2);
  c.fillStyle = '#f4f4f4'; c.fillRect(0, h / 2, w, h / 2);
});

const M = {
  grass:   std({ map: grassTex, vertexColors: true, roughness: 1 }),
  paving:  std({ map: pavingTex, roughness: 0.9 }),
  court:   std({ map: courtTex, roughness: 0.85 }),
  soil:    std({ color: 0x5a4030, roughness: 1 }),
  wall:    std({ color: 0xe3dac9, roughness: 0.9 }),            // cat dinding luar (sama dengan dalam)
  soffit:  std({ color: 0xf0ece4, roughness: 0.9, side: THREE.DoubleSide }),
  fascia:  std({ color: 0xf4f1ea, roughness: 0.7 }),
  roof:    std({ map: tileTex, roughness: 0.8, side: THREE.DoubleSide }),
  ridge:   std({ color: 0x6e2c1a, roughness: 0.8 }),
  concrete: std({ color: 0xa9a59c, roughness: 0.95 }),
  cap:     std({ color: 0x8e8a82, roughness: 0.9 }),
  metal:   std({ color: 0x6f7780, roughness: 0.45, metalness: 0.6 }),
  zinc:    std({ color: 0x5f8f7a, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }),
  wood:    std({ color: 0x8a5a33, roughness: 0.7 }),
  white:   std({ color: 0xf2f2f2, roughness: 0.5 }),
  orange:  std({ color: 0xe0662a, roughness: 0.5 }),
  tank:    std({ color: 0x3f6fa8, roughness: 0.5 }),
  green:   std({ color: 0x4f7f34, roughness: 0.9 }),
  bike:    std({ color: 0x2b2f38, roughness: 0.5, metalness: 0.4 }),
  bikeRed: std({ color: 0xb8323a, roughness: 0.5, metalness: 0.3 }),
  trunk:   std({ color: 0x5a3e2b, roughness: 0.9 }),
  leaves:  std({ color: 0xffffff, roughness: 0.85 }),
  facade:  std({ map: facadeTex, roughness: 0.9 }),
  facadeEnd: std({ map: facadeEndTex, roughness: 0.9 }),
  flag:    std({ map: flagTex, roughness: 0.8, side: THREE.DoubleSide }),
  shell:   std({ map: shellTex, roughness: 0.9 }),
  nako:    std({ map: nakoTex, roughness: 0.9 }),
  teras:   std({ map: terasTex, roughness: 0.75 }),
  roster:  std({ map: rosterTex, roughness: 0.9 }),
  pipe:    std({ color: 0x9aa1a6, roughness: 0.55 }),             // talang & pipa PVC abu-abu
  column:  std({ color: 0xf1ede4, roughness: 0.7 }),
  gate:    std({ color: 0x2d3440, roughness: 0.5, metalness: 0.6 }),
  gateSign: std({ map: gateSignTex, roughness: 0.6 }),
  schoolSign: std({ map: schoolSignTex, roughness: 0.6 }),
  car:     std({ color: 0xb9bec4, roughness: 0.35, metalness: 0.5 }),
  carBlue: std({ color: 0x3b5d8a, roughness: 0.35, metalness: 0.5 }),
  carGlass: std({ color: 0x1e2830, roughness: 0.15, metalness: 0.6 }),
  tyre:    std({ color: 0x1a1a1c, roughness: 0.9 }),
  // Kepala lampu taman — emissive diatur updateExterior() (tanpa PointLight baru)
  lampHead: std({ color: 0xfff4dc, emissive: 0xffe2a8, emissiveIntensity: 0.05, roughness: 0.4 }),
};
M.lampHead.userData.keep = true;
// Bendera berkibar (geser verteks di shader — tanpa update geometri per frame)
{
  const base = M.flag.onBeforeCompile;
  M.flag.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uTime = windowUniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = (0.75 - position.x) / 1.5;
      transformed.z += sin(position.x * 4.0 + uTime * 4.2) * 0.09 * k + sin(position.y * 3.0 + uTime * 2.7) * 0.03 * k;`);
  };
  M.flag.customProgramCacheKey = () => 'outdoor-flag';
}

function box(g, mat, w, h, d, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  g.add(m);
  return m;
}
function cyl(g, mat, r0, r1, h, x, y, z, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function flat(g, mat, w, d, x, y, z, rep) {
  const geo = new THREE.PlaneGeometry(w, d);
  if (rep) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]); }
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

// ═══════════════════════════════════════════════════════════════
// TANAH
// ═══════════════════════════════════════════════════════════════
// Semua permukaan halaman sedikit DI BAWAH y = 0: lantai gedung (y ≥ 0) selalu
// menutupinya, jadi tidak ada rumput/paving yang tembus ke dalam ruangan.
function buildGround(g) {
  const cx = (SITE.bounds.x0 + SITE.bounds.x1) / 2, cz = (SITE.bounds.z0 + SITE.bounds.z1) / 2;
  const size = 190, seg = 38;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 3, uv.getY(i) * size / 3);
  // Petak warna rumput besar (tidak seragam) lewat warna verteks
  const r = rng(21), col = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const k = 0.82 + r() * 0.3;
    col.push(k * (0.95 + r() * 0.1), k, k * (0.85 + r() * 0.15));
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, M.grass);
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, -0.012, cz);
  m.userData.noMerge = true;
  g.add(m);

  // Selasar, jalan masuk, jalur ke lapangan & lantai parkir — dari daftar yang sama
  // dengan groundAt() (bunyi langkah), jadi bunyi selalu cocok dengan permukaannya
  for (const p of PAVED) {
    const w = p.x1 - p.x0, d = p.z1 - p.z0;
    flat(g, p.mat === 'concrete' ? M.concrete : M.paving, w, d, (p.x0 + p.x1) / 2, p.y, (p.z0 + p.z1) / 2, p.rep || [w / 4, d / 4]);
  }
}

// Tata letak halaman (dipakai banyak fungsi di bawah)
export const COURT = { x0: 12, x1: 28, z0: -9, z1: 9 };
export const FLAG_POLE = { x: 30.5, z: 0 };
export const BUILDING_X = { x0: 35, x1: 43, z0: 8, z1: 34, h: 7.4 };
/** Gerbang sekolah di pagar depan. */
export const GATE = { x: -1.0, w: 5.0 };

// Permukaan keras di halaman: [x0, x1, z0, z1] (+ material). Dipakai buildGround & groundAt.
const _B = BUILDING, _A = 1.4;
const PAVED = [
  // Selasar paving keliling gedung (1.4 m) — kecuali sisi teras (teras punya lantai sendiri)
  { x0: _B.x0 - _A, x1: _B.x1 + _A, z0: _B.z0 - _A, z1: _B.z0, y: -0.005 },
  { x0: _B.x0 - _A, x1: _B.x1 + _A, z0: _B.z1, z1: _B.z1 + _A, y: -0.005 },
  { x0: _B.x0 - _A, x1: _B.x0, z0: _B.z0, z1: _B.z1, y: -0.005 },
  { x0: _B.x1, x1: _B.x1 + _A, z0: TERAS.z1, z1: _B.z1, y: -0.005 },
  // Jalan masuk: gerbang depan → gedung
  { x0: GATE.x - 1.6, x1: GATE.x + 1.6, z0: SITE.bounds.z0, z1: _B.z0 - _A, y: -0.005 },
  // Jalur teras → lapangan, dan lapangan → tiang bendera
  { x0: TERAS.x1, x1: COURT.x0, z0: -1.2, z1: 1.2, y: -0.005 },
  { x0: COURT.x1, x1: FLAG_POLE.x + 1.3, z0: -1.2, z1: 1.2, y: -0.005, rep: [1, 0.6] },
  // Lantai parkir (semen)
  { x0: -25.25, x1: -17.65, z0: -12, z1: 18, y: -0.006, mat: 'concrete', rep: [1, 1] },
];
/**
 * Permukaan tanah di (x, z) untuk bunyi langkah (Jalan-jalan Sore):
 * 'keramik' (lantai teras), 'paving' (selasar, jalan, lapangan, parkir), 'rumput'.
 */
export function groundAt(x, z) {
  if (x > TERAS.x0 && x < TERAS.x1 && z > TERAS.z0 && z < TERAS.z1) return 'keramik';
  if (x > COURT.x0 && x < COURT.x1 && z > COURT.z0 && z < COURT.z1) return 'paving';
  if (Math.abs(x - FLAG_POLE.x) < 1.3 && Math.abs(z - FLAG_POLE.z) < 1.3) return 'paving';
  for (const p of PAVED) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return 'paving';
  return 'rumput';
}

// ═══════════════════════════════════════════════════════════════
// LAPANGAN UPACARA & BASKET + GEDUNG KELAS X
// ═══════════════════════════════════════════════════════════════
// (COURT, FLAG_POLE, BUILDING_X, GATE dideklarasikan di atas — dipakai juga oleh PAVED)

function buildCourt(g) {
  const c = COURT;
  flat(g, M.court, c.x1 - c.x0, c.z1 - c.z0, (c.x0 + c.x1) / 2, -0.004, (c.z0 + c.z1) / 2);
  // Ring basket di kedua ujung (papan menghadap ke tengah lapangan)
  const cx = (c.x0 + c.x1) / 2;
  for (const end of [-1, 1]) {
    const zp = end * (c.z1 + 0.9), zb = end * (c.z1 - 0.3);
    cyl(g, M.metal, 0.07, 0.08, 3.6, cx, 1.8, zp, 8);
    box(g, M.metal, 0.08, 0.08, Math.abs(zp - zb), cx, 3.5, (zp + zb) / 2);
    box(g, M.white, 1.8, 1.05, 0.05, cx, 3.45, zb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 6, 16), M.orange);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 3.05, zb - end * 0.28);
    g.add(ring);
  }
  // Tiang bendera di podium beton, Merah Putih berkibar ke arah +Z
  box(g, M.concrete, 2.6, 0.35, 2.6, FLAG_POLE.x, 0.175, FLAG_POLE.z);
  box(g, M.concrete, 1.6, 0.25, 1.6, FLAG_POLE.x, 0.47, FLAG_POLE.z);
  cyl(g, M.white, 0.045, 0.07, 9.6, FLAG_POLE.x, 0.6 + 4.8, FLAG_POLE.z, 8);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0, 12, 6), M.flag);
  flag.rotation.y = Math.PI / 2; // lebar bendera membentang sepanjang Z
  flag.position.set(FLAG_POLE.x, 9.3, FLAG_POLE.z + 0.8);
  flag.userData.noMerge = true;
  g.add(flag);

  // Gedung kelas X (dua lantai) di seberang lapangan — muka depan menghadap gedung kita
  const b = BUILDING_X;
  const geo = new THREE.BoxGeometry(b.x1 - b.x0, b.h, b.z1 - b.z0);
  // Urutan muka BoxGeometry: +x, -x, +y, -y, +z, -z → semua sisi berjendela
  const bm = new THREE.Mesh(geo, [M.facade, M.facade, M.wall, M.wall, M.facadeEnd, M.facadeEnd]);
  bm.position.set((b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2);
  g.add(bm);
  g.add(gableRoof({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, 'z', 0.8, 0.8, b.h));
}

// ═══════════════════════════════════════════════════════════════
// ATAP PELANA
// ═══════════════════════════════════════════════════════════════
function pushTri(arr, uvArr, a, b, c, want, uvs) {
  const ab = new THREE.Vector3().subVectors(b, a), ac = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(ab, ac);
  if (n.dot(want) < 0) { [b, c] = [c, b]; if (uvs) uvs = [uvs[0], uvs[2], uvs[1]]; }
  arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  uvArr.push(...(uvs ? uvs.flat() : [0, 0, 0, 0, 0, 0]));
}
function geoFrom(pos, uv) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Atap pelana di atas tapak persegi (koordinat dunia).
 * ridge = arah bubungan ('x' | 'z'); o0 / o1 = teritis di sisi talang min / max
 * (0 bila sisi itu menempel bangunan lain); eave = tinggi puncak dinding.
 * Rongga atap tertutup rapat: dua bidang genteng, segitiga pelana di kedua ujung,
 * plafon teritis (soffit) + lisplang di sisi bertiris.
 */
function gableRoof(b, ridge, o0, o1, eave = EAVE, pitch = PITCH, ro = 0) {
  const PITCH_ = pitch;
  const g = new THREE.Group();
  // ro = teritis di ujung pelana: genteng menjorok melewati dinding segitiga
  const [w0, w1, v0, v1] = ridge === 'x' ? [b.x0, b.x1, b.z0, b.z1] : [b.z0, b.z1, b.x0, b.x1];
  const u0 = w0 - ro, u1 = w1 + ro;
  const P = (u, y, v) => (ridge === 'x' ? new THREE.Vector3(u, y, v) : new THREE.Vector3(v, y, u));
  const vc = (v0 + v1) / 2, half = (v1 - v0) / 2;
  const yR = eave + half * PITCH_;
  const ve0 = v0 - o0, ve1 = v1 + o1;
  const ye0 = yR - (vc - ve0) * PITCH_, ye1 = yR - (ve1 - vc) * PITCH_;
  const up = new THREE.Vector3(0, 1, 0);
  const vDir = ridge === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const uDir = ridge === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);

  // Bidang genteng (uv: sepanjang bubungan / 1.6 m, sepanjang kemiringan / 1.6 m)
  const rp = [], ru = [];
  const L = (u1 - u0) / 1.6;
  for (const [ve, ye, side] of [[ve0, ye0, -1], [ve1, ye1, 1]]) {
    const s = Math.hypot(ve - vc, yR - ye) / 1.6;
    const a = P(u0, ye, ve), bq = P(u1, ye, ve), c = P(u1, yR, vc), d = P(u0, yR, vc);
    const want = up.clone().addScaledVector(vDir, side * 0.5);
    pushTri(rp, ru, a, bq, c, want, [[0, 0], [L, 0], [L, s]]);
    pushTri(rp, ru, a, c, d, want, [[0, 0], [L, s], [0, s]]);
  }
  g.add(new THREE.Mesh(geoFrom(rp, ru), M.roof));

  // Segitiga pelana (menutup rongga atap di kedua ujung, termasuk di atas teritis)
  const wp = [], wu = [];
  for (const [u, side] of [[w0, -1], [w1, 1]]) {
    const want = uDir.clone().multiplyScalar(side);
    // Alas segitiga utama di puncak dinding (di bawahnya sudah ada dinding ujung)
    pushTri(wp, wu, P(u, eave, v0), P(u, eave, v1), P(u, yR, vc), want);
    if (o0 > 0) pushTri(wp, wu, P(u, ye0, ve0), P(u, ye0, v0), P(u, eave, v0), want);
    if (o1 > 0) pushTri(wp, wu, P(u, ye1, ve1), P(u, ye1, v1), P(u, eave, v1), want);
  }
  g.add(new THREE.Mesh(geoFrom(wp, wu), M.wall));

  // Plafon teritis + lisplang di sisi bertiris
  for (const [o, ve, ye, vw] of [[o0, ve0, ye0, v0], [o1, ve1, ye1, v1]]) {
    if (o <= 0) continue;
    const sp = [], su = [];
    const a = P(u0, ye, ve), bq = P(u1, ye, ve), c = P(u1, ye, vw), d = P(u0, ye, vw);
    const down = new THREE.Vector3(0, -1, 0);
    pushTri(sp, su, a, bq, c, down); pushTri(sp, su, a, c, d, down);
    g.add(new THREE.Mesh(geoFrom(sp, su), M.soffit));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(ridge === 'x' ? u1 - u0 : 0.035, 0.22, ridge === 'x' ? 0.035 : u1 - u0), M.fascia);
    const fp = P((u0 + u1) / 2, ye - 0.06, ve);
    fl.position.copy(fp);
    g.add(fl);
  }
  // Lisplang miring di tepi teritis pelana (menegaskan garis atap dilihat dari ujung gedung)
  if (ro > 0) {
    for (const u of [u0, u1]) {
      for (const [ve, ye, side] of [[ve0, ye0, -1], [ve1, ye1, 1]]) {
        const len = Math.hypot(vc - ve, yR - ye) + 0.06;
        const bb = new THREE.Mesh(new THREE.BoxGeometry(ridge === 'z' ? len : 0.04, 0.24, ridge === 'z' ? 0.04 : len), M.fascia);
        bb.position.copy(P(u, (ye + yR) / 2 - 0.07, (ve + vc) / 2));
        if (ridge === 'z') bb.rotation.z = -side * Math.atan(PITCH_);
        else bb.rotation.x = side * Math.atan(PITCH_);
        g.add(bb);
      }
    }
  }
  // Bubungan
  const rc = new THREE.Mesh(new THREE.BoxGeometry(ridge === 'x' ? u1 - u0 + 0.1 : 0.32, 0.14, ridge === 'x' ? 0.32 : u1 - u0 + 0.1), M.ridge);
  rc.position.copy(P((u0 + u1) / 2, yR + 0.03, vc));
  g.add(rc);
  return g;
}

const roofInfo = [];
const RAKE = 0.45; // teritis genteng di kedua ujung pelana gedung kita

/**
 * Ujung pelana depan & belakang gedung: list beton setinggi puncak dinding, roster
 * ventilasi loteng di segitiga, talang + pipa turun di sudut, dan — di belakang —
 * kanopi beton + lampu dinding di atas pintu ujung lorong. Dinding ujung lorong,
 * kantin, dan XI-B (material dalam, catnya berbeda-beda) diberi muka luar
 * bermaterial halaman agar cat luar gedung satu warna.
 */
const DOWNPIPES = []; // [x, z] pipa turun (juga dipakai yardObstacles)
function buildGableDetails(g, OH) {
  const B = BUILDING, ridgeX = (B.x0 + B.x1) / 2;
  for (const [z, n] of [[B.z0, -1], [B.z1, 1]]) {
    // List horizontal memisahkan dinding dan segitiga pelana
    box(g, M.fascia, B.x1 - B.x0 + 0.1, 0.14, 0.09, ridgeX, EAVE + 0.02, z + n * 0.045);
    // Roster: dua baris (40 cm) × 4.8 m, dan satu baris pendek di atasnya
    for (const [w, y] of [[4.8, EAVE + 1.25], [2.4, EAVE + 2.05]]) {
      const geo = new THREE.PlaneGeometry(w, y > EAVE + 2 ? 0.2 : 0.4);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3.2, uv.getY(i) * (y > EAVE + 2 ? 0.5 : 1));
      const face = new THREE.Mesh(geo, M.roster);
      face.position.set(ridgeX, y, z + n * 0.006);
      face.rotation.y = n > 0 ? 0 : Math.PI;
      g.add(face);
      box(g, M.fascia, w + 0.12, 0.05, 0.05, ridgeX, y - (y > EAVE + 2 ? 0.125 : 0.225), z + n * 0.025); // ambang roster
    }
  }

  // Talang di kedua sisi bertiris, pipa turun di tiga sudut (sudut depan-timur = tiang teras)
  const ye = EAVE - OH * MAIN_PITCH;
  for (const xg of [B.x0 - OH - 0.06, B.x1 + OH + 0.06]) box(g, M.pipe, 0.12, 0.1, B.z1 - B.z0 + 2 * RAKE, xg, ye - 0.2, (B.z0 + B.z1) / 2);
  for (const [side, zc] of [[-1, B.z1 - 0.3], [1, B.z1 - 0.3], [-1, B.z0 + 0.3]]) {
    const xw = side < 0 ? B.x0 - 0.07 : B.x1 + 0.07, xg = side < 0 ? B.x0 - OH - 0.06 : B.x1 + OH + 0.06;
    cyl(g, M.pipe, 0.045, 0.045, 0.2, xg, ye - 0.33, zc, 8);                          // corong talang
    box(g, M.pipe, Math.abs(xg - xw) + 0.08, 0.08, 0.08, (xw + xg) / 2, ye - 0.42, zc);  // leher dari talang ke dinding
    cyl(g, M.pipe, 0.045, 0.045, ye - 0.42, xw, (ye - 0.42) / 2, zc, 8);             // pipa turun
    for (const y of [0.9, 2.1]) box(g, M.metal, 0.03, 0.05, 0.12, xw - side * 0.05, y, zc); // klem
    box(g, M.concrete, 0.26, 0.05, 0.36, xw + side * 0.08, 0.02, zc);                 // bak percik
    DOWNPIPES.push([xw, zc]);
  }

  // Muka luar dinding ujung lorong & kantin (bukaan pintu dibiarkan), dan dinding depan XI-B
  const xa = CORRIDOR.centerX - CORRIDOR.halfWidth - 0.08, xb = CORRIDOR.centerX + CORRIDOR.halfWidth + 0.08;
  const dl = CORRIDOR.centerX - EXIT_DOOR_GAP.width / 2, dr = CORRIDOR.centerX + EXIT_DOOR_GAP.width / 2, dh = EXIT_DOOR_GAP.height;
  const skin = (len, y0, y1, x, z, ry) => {
    if (len < 0.001 || y1 - y0 < 0.001) return;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(len, y1 - y0), M.wall);
    f.position.set(x, (y0 + y1) / 2, z);
    f.rotation.y = ry;
    g.add(f);
  };
  for (const [x0, x1, y0] of [[xa, dl, 0], [dr, xb, 0], [dl, dr, dh], [xb, B.x1, 0]]) skin(x1 - x0, y0, EAVE, (x0 + x1) / 2, B.z1 + 0.004, 0);
  const front = BLOCKS.find(b => b.id === 'XI-B');
  skin(front.x1 - front.x0, 0, EAVE, (front.x0 + front.x1) / 2, front.z0 - 0.004, Math.PI);
  // Dinding timur kantin: lubang jendela sama dengan dinding dalamnya (locations.js)
  {
    const xf = B.x1 + 0.004, WW = 1.8, y0 = 1.85 - 0.65, y1 = 1.85 + 0.65;
    let cur = CANTEEN.zMin - 0.075;
    const seg = (a, b, lo, hi) => skin(b - a, lo, hi, xf, (a + b) / 2, Math.PI / 2);
    for (const wz of CANTEEN_WINDOW_Z) {
      seg(cur, wz - WW / 2, 0, EAVE);
      seg(wz - WW / 2, wz + WW / 2, 0, y0);
      seg(wz - WW / 2, wz + WW / 2, y1, EAVE);
      cur = wz + WW / 2;
    }
    seg(cur, B.z1, 0, EAVE);
  }
  // Kanopi beton miring di atas pintu ujung lorong + dua penyangga
  const cz = B.z1 + 0.45;
  const slab = box(g, M.column, 2.1, 0.1, 0.9, CORRIDOR.centerX, dh + 0.42, cz);
  slab.rotation.x = 0.07; // ujung luar sedikit lebih rendah (air hujan menetes ke depan)
  box(g, M.fascia, 2.12, 0.16, 0.04, CORRIDOR.centerX, dh + 0.37, cz + 0.45);
  for (const dx of [-0.95, 0.95]) {
    const st = box(g, M.column, 0.06, 0.06, 0.62, CORRIDOR.centerX + dx, dh + 0.17, B.z1 + 0.27);
    st.rotation.x = -0.62;
  }
  // Lampu dinding di samping pintu (menyala bersama lampu taman)
  box(g, M.metal, 0.17, 0.27, 0.03, dr + 0.42, 2.05, B.z1 + 0.02);
  box(g, M.lampHead, 0.12, 0.2, 0.1, dr + 0.42, 2.05, B.z1 + 0.08);
}
/** Satu atap pelana untuk seluruh gedung — bubungan memanjang (utara–selatan) tepat di atas lorong. */
function buildRoofs(g) {
  const OH = 0.6;
  const ridge = (BUILDING.x1 - BUILDING.x0) >= (BUILDING.z1 - BUILDING.z0) ? 'x' : 'z';
  g.add(gableRoof(BUILDING, ridge, OH, OH, EAVE, MAIN_PITCH, RAKE));
  buildGableDetails(g, OH);
  const ridgeAt = ridge === 'z' ? (BUILDING.x0 + BUILDING.x1) / 2 : (BUILDING.z0 + BUILDING.z1) / 2;
  roofInfo.push({ id: 'gedung', ridge, overhang: [OH, OH], ridgeAt: +ridgeAt.toFixed(3), peak: +(EAVE + (ridge === 'z' ? BUILDING.x1 - BUILDING.x0 : BUILDING.z1 - BUILDING.z0) / 2 * MAIN_PITCH).toFixed(2) });
}

// ═══════════════════════════════════════════════════════════════
// TERAS BERATAP (sisi jendela XI-B) & CANGKANG RUANG PELENGKAP
// ═══════════════════════════════════════════════════════════════
export const TERAS_COLUMNS = [];
/** Bangku kayu panjang di teras XI-B, tanpa sandaran, memanjang sepanjang z. */
export const TERAS_BENCHES = [-3.6, 2.4].map(z => ({ x: TERAS.x0 + 1.6, z, len: 1.8 }));
function buildTeras(g) {
  const T = TERAS, w = T.x1 - T.x0, d = T.z1 - T.z0;
  const cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2;
  // Lantai teras (sedikit di atas tanah, tepinya berlis semen)
  const floor = box(g, M.concrete, w, 0.16, d, cx, -0.09, cz);
  floor.userData.terasFloor = true;
  flat(g, M.teras, w - 0.02, d - 0.02, cx, -0.003, cz, [w / 0.8, d / 0.8]);
  // Plafon teras setinggi plafon kelas (menutup rongga atap dari bawah)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.soffit);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, EAVE - 0.001, cz);
  g.add(ceil);
  // Tiang & balok tepi
  const colX = T.x1 - 0.2;
  const n = 5;
  for (let i = 0; i < n; i++) {
    const z = T.z0 + 0.2 + (d - 0.4) * i / (n - 1);
    box(g, M.column, 0.24, EAVE, 0.24, colX, EAVE / 2, z);
    box(g, M.cap, 0.32, 0.12, 0.32, colX, 0.06, z);
    TERAS_COLUMNS.push({ x: colX, z: +z.toFixed(3) });
  }
  box(g, M.column, 0.26, 0.3, d, colX, EAVE - 0.15, cz);
  // Perabot teras: bangku kayu panjang tanpa sandaran (Oyen si kucing suka tidur di
  // atasnya — terlihat dari jendela XI-B), pot tanaman, tempat sampah
  for (const b of TERAS_BENCHES) {
    box(g, M.wood, 0.45, 0.06, b.len, b.x, 0.45, b.z);
    for (const dz of [-0.8, 0.8]) box(g, M.metal, 0.45, 0.45, 0.06, b.x, 0.22, b.z + dz);
  }
  for (const pz of [-6.4, -0.6, 5.4]) {
    cyl(g, M.concrete, 0.3, 0.24, 0.5, T.x1 - 0.75, 0.25, pz, 12);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), M.green);
    bush.position.set(T.x1 - 0.75, 0.82, pz);
    bush.scale.set(1, 1.15, 1);
    g.add(bush);
  }
  cyl(g, M.green, 0.24, 0.2, 0.75, T.x0 + 0.55, 0.375, 6.3, 10);
}

/** Dinding luar ruang pelengkap (hanya sisi yang menghadap ke luar gedung). */
function buildShells(g) {
  for (const b of BLOCKS) {
    if (b.kind !== 'pelengkap') continue;
    const mat = b.id === 'toilet' ? M.nako : M.shell;
    const sides = [
      { n: [0, -1], len: b.x1 - b.x0, c: [(b.x0 + b.x1) / 2, b.z0] }, { n: [0, 1], len: b.x1 - b.x0, c: [(b.x0 + b.x1) / 2, b.z1] },
      { n: [-1, 0], len: b.z1 - b.z0, c: [b.x0, (b.z0 + b.z1) / 2] }, { n: [1, 0], len: b.z1 - b.z0, c: [b.x1, (b.z0 + b.z1) / 2] },
    ];
    for (const sd of sides) {
      const [nx, nz] = sd.n;
      const probe = [sd.c[0] + nx * 0.03, sd.c[1] + nz * 0.03];
      if (blockAt(probe[0], probe[1], b.id) || behind(probe[0], probe[1], nx, nz, { exclude: b.id, maxDist: 0.3 })) continue;
      const WTk = 0.15;
      const along = nz !== 0;
      // Dinding pejal (bagian dalam blok) + muka bertekstur jendela di luarnya
      box(g, M.wall, along ? sd.len : WTk, EAVE, along ? WTk : sd.len, sd.c[0] - nx * WTk / 2, EAVE / 2, sd.c[1] - nz * WTk / 2);
      const geo = new THREE.PlaneGeometry(sd.len, EAVE);
      const uv = geo.attributes.uv;
      const bays = Math.max(1, Math.round(sd.len / 3.5));
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * bays);
      const face = new THREE.Mesh(geo, mat);
      face.position.set(sd.c[0] + nx * 0.004, EAVE / 2, sd.c[1] + nz * 0.004);
      face.rotation.y = Math.atan2(nx, nz);
      g.add(face);
    }
    // Penutup atas (di bawah atap) — rongga ruang tertutup rapat
    const top = new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0), M.soffit);
    top.rotation.x = Math.PI / 2;
    top.position.set((b.x0 + b.x1) / 2, EAVE - 0.002, (b.z0 + b.z1) / 2);
    g.add(top);
  }
}

// ═══════════════════════════════════════════════════════════════
// PLINT (kaki dinding abu-abu) di muka luar gedung
// ═══════════════════════════════════════════════════════════════
// Hanya di bagian dinding yang benar-benar menghadap ke luar (tidak menempel
// bangunan lain) dan tidak memotong pintu luar (pintu ujung lorong).
const OUTER_DOORS = [{ z: CORRIDOR.endZ + 0.075, x0: CORRIDOR.centerX - EXIT_DOOR_GAP.width / 2 - 0.1, x1: CORRIDOR.centerX + EXIT_DOOR_GAP.width / 2 + 0.1 }];
function buildPlinths(g) {
  const H = 0.45, T = 0.03, STEP = 0.25;
  for (const b of BLOCKS) {
    const sides = [
      { axis: 'x', at: b.z0, n: [0, -1], from: b.x0, to: b.x1 }, { axis: 'x', at: b.z1, n: [0, 1], from: b.x0, to: b.x1 },
      { axis: 'z', at: b.x0, n: [-1, 0], from: b.z0, to: b.z1 }, { axis: 'z', at: b.x1, n: [1, 0], from: b.z0, to: b.z1 },
    ];
    for (const sd of sides) {
      let runStart = null, prevDoor = null;
      const flush = (end) => {
        if (runStart === null) return;
        const len = end - runStart;
        if (len > 0.3) {
          const mid = (runStart + end) / 2;
          if (sd.axis === 'x') box(g, M.cap, len, H, T, mid, H / 2, sd.at + sd.n[1] * T / 2);
          else box(g, M.cap, T, H, len, sd.at + sd.n[0] * T / 2, H / 2, mid);
        }
        runStart = null;
      };
      for (let u = sd.from; u < sd.to - 1e-3; u += STEP) {
        const c = Math.min(u + STEP / 2, sd.to);
        const x = sd.axis === 'x' ? c : sd.at + sd.n[0] * 0.02, z = sd.axis === 'x' ? sd.at + sd.n[1] * 0.02 : c;
        const door = OUTER_DOORS.find(d => sd.axis === 'x' && Math.abs(d.z - sd.at) < 0.1 && x > d.x0 && x < d.x1);
        const free = !door && !blockAt(x, z, b.id) && !behind(x, z, sd.n[0], sd.n[1], { exclude: b.id, maxDist: 0.3 });
        // Di pintu, plint dipotong tepat di tepi kusen (bukan di kelipatan STEP)
        if (free && runStart === null) runStart = prevDoor ? prevDoor.x1 : u;
        if (!free) flush(door ? door.x0 : u);
        prevDoor = door;
      }
      flush(sd.to);
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// POHON (instanced) — posisi tetap di dunia, tidak boleh menembus gedung
// ═══════════════════════════════════════════════════════════════
const TREES = [
  // lapangan: barisan selatan & di dekat gedung kelas X
  [12, -15.5, 2.4, 2.4], [18, -16, 2.7, 2.6], [24, -15.5, 2.3, 2.3], [30, -16, 2.8, 2.6],
  [37.5, -12, 3.0, 2.8], [43, -4, 2.6, 2.5], [40, -20.5, 2.6, 2.5],
  [16, 13.6, 2.4, 2.3], [23, 14.2, 2.7, 2.5],
  // taman timur (depan XI-E & kantin)
  [15, 25, 2.6, 2.4], [21.5, 31, 3.0, 2.7], [14.5, 39, 2.4, 2.3], [28.5, 24.5, 2.8, 2.6],
  [27.5, 38.5, 2.7, 2.5], [38, 40.5, 3.0, 2.7],
  // belakang
  [-1, 53, 2.6, 2.5], [-12, 54.5, 2.8, 2.6], [22, 51, 3.0, 2.7], [31, 55, 2.4, 2.3], [-24, 53, 3.0, 2.8],
  // kebun: pohon mangga di antara bedeng
  [-27, 24.5, 2.6, 2.4], [-27.5, 37, 3.0, 2.7], [-20.5, 41.5, 2.7, 2.5],
  // parkiran: peneduh di barat atap parkir
  [-27, 12, 2.6, 2.5], [-27, -6, 2.8, 2.6], [-21, -18.5, 2.6, 2.5],
  // depan: kiri-kanan jalan masuk
  [-12.5, -19, 2.5, 2.4], [-7.5, -14.5, 2.2, 2.2], [6.5, -19.5, 2.6, 2.5],
  // kamboja rendah melebar di pot bundar dekat jalan masuk
  [4, -14.5, 1.5, 1.6],
];
let treeCount = 0;
let _trees = [];
function buildTrees(g) {
  const r = rng(404);
  const ok = TREES.filter(([x, z, cr]) => {
    for (let a = 0; a < 8; a++) {
      const px = x + Math.cos(a * Math.PI / 4) * (cr * 0.9 + 0.3), pz = z + Math.sin(a * Math.PI / 4) * (cr * 0.9 + 0.3);
      if (blockAt(px, pz)) return false;
    }
    if (x - cr < BUILDING_X.x1 && x + cr > BUILDING_X.x0 && z - cr < BUILDING_X.z1 && z + cr > BUILDING_X.z0) return false;
    if (x + cr > BUILDING.x0 - 1 && x - cr < BUILDING.x1 + 1 && z + cr > BUILDING.z0 - 1 && z - cr < BUILDING.z1 + 1) return false; // teras & teritis
    if (x + cr * 0.6 > COURT.x0 && x - cr * 0.6 < COURT.x1 && z + cr * 0.6 > COURT.z0 && z - cr * 0.6 < COURT.z1) return false;
    return true;
  });
  treeCount = ok.length;
  _trees = ok;
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.2, 1, 7).translate(0, 0.5, 0);
  // Tajuk: bola bergelombang halus (verteks digabung → bayangan lembut), alas agak rata
  let crownGeo = new THREE.IcosahedronGeometry(1, 3);
  crownGeo.deleteAttribute('normal');
  crownGeo.deleteAttribute('uv');
  crownGeo = mergeVertices(crownGeo);
  {
    const p = crownGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const lump = 1 + 0.13 * Math.sin(3.1 * v.x + 1.7) * Math.sin(2.7 * v.y + 0.4) * Math.sin(3.3 * v.z + 2.1)
        + 0.06 * Math.sin(7.3 * v.x + 5.1 * v.z) * Math.cos(6.1 * v.y);
      v.multiplyScalar(lump);
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.45;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    crownGeo.computeVertexNormals();
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, M.trunk, ok.length);
  const crowns = new THREE.InstancedMesh(crownGeo, M.leaves, ok.length * 3);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let ci = 0;
  ok.forEach(([x, z, cr, th], i) => {
    mtx.compose(p.set(x, 0, z), q.identity(), s.set(1 + cr * 0.15, th + cr * 0.5, 1 + cr * 0.15));
    trunks.setMatrixAt(i, mtx);
    const blobs = [[0, th + cr * 0.62, 0, 1], [cr * 0.45, th + cr * 0.4, cr * 0.2, 0.68], [-cr * 0.35, th + cr * 0.5, -cr * 0.3, 0.72]];
    for (const [ox, oy, oz, k] of blobs) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
      mtx.compose(p.set(x + ox, oy, z + oz), q, s.set(cr * k, cr * k * 0.78, cr * k));
      crowns.setMatrixAt(ci, mtx);
      col.setHSL(0.26 + r() * 0.06, 0.45 + r() * 0.15, 0.2 + r() * 0.08);
      crowns.setColorAt(ci, col);
      ci++;
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.userData.noMerge = crowns.userData.noMerge = true;
  trunks.frustumCulled = crowns.frustumCulled = false; // instans tersebar di seluruh halaman
  g.add(trunks, crowns);
}

// ═══════════════════════════════════════════════════════════════
// PERABOT HALAMAN
// ═══════════════════════════════════════════════════════════════
function car(g, x, z, rotY, mat) {
  const c = new THREE.Group();
  box(c, mat, 1.75, 0.62, 4.1, 0, 0.55, 0);
  box(c, mat, 1.6, 0.5, 2.1, 0, 1.1, -0.25);
  box(c, M.carGlass, 1.62, 0.36, 1.9, 0, 1.12, -0.25);
  for (const [dx, dz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), M.tyre);
    w.rotation.z = Math.PI / 2;
    w.position.set(dx, 0.32, dz);
    c.add(w);
  }
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  g.add(c);
}

export const LAMP_POSTS = [[GATE.x - 2.2, -20], [GATE.x + 2.2, -14], [GATE.x - 2.2, -9.5], [10.2, -3.5], [10.2, 3.5], [10.2, 22], [10.2, 34], [-18, 0], [-18, 35.5]];
function buildLamps(g) {
  for (const [x, z] of LAMP_POSTS) {
    cyl(g, M.metal, 0.05, 0.07, 3.4, x, 1.7, z, 8);
    box(g, M.metal, 0.5, 0.04, 0.05, x + 0.2, 3.38, z);
    box(g, M.lampHead, 0.34, 0.1, 0.18, x + 0.38, 3.32, z);
  }
}

function buildProps(g) {
  // Depan: pot bundar kamboja di samping jalan masuk
  cyl(g, M.concrete, 1.15, 1.2, 0.42, GATE.x + 5, 0.21, -14.5, 16);
  cyl(g, M.soil, 1.02, 1.02, 0.02, GATE.x + 5, 0.43, -14.5, 16);

  // Kebun: bedeng sayur (tanah + baris tanaman) di depan jendela XI-D
  for (const [x, z, w] of [[-21, 25.6, 5], [-21, 27.8, 5], [-21, 30.6, 5], [-21, 32.8, 5], [-24.5, 43.5, 4]]) {
    box(g, M.wood, w + 0.2, 0.3, 1.4, x, 0.15, z);
    box(g, M.soil, w, 0.04, 1.2, x, 0.31, z);
    for (let k = 0; k < Math.floor(w / 0.6); k++) {
      const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), M.green);
      t.position.set(x - w / 2 + 0.35 + k * 0.6, 0.42, z + ((k % 2) ? 0.25 : -0.25));
      t.scale.set(1, 0.75 + (k % 3) * 0.12, 1);
      g.add(t);
    }
  }
  // Komposter & keran kebun
  box(g, M.green, 1.0, 0.9, 1.0, -18.4, 0.45, 38.5);
  cyl(g, M.metal, 0.04, 0.04, 0.9, -18.2, 0.45, 23.6, 6);

  // Parkiran sepeda beratap seng di depan jendela XI-A (memanjang utara–selatan)
  const sx = -21.5, sz0 = 8, sz1 = 18.5;
  for (const z of [sz0, (sz0 + sz1) / 2, sz1]) for (const dx of [-1.1, 1.1]) box(g, M.metal, 0.09, 2.4, 0.09, sx + dx, 1.2, z);
  const roofShed = box(g, M.zinc, 2.9, 0.04, sz1 - sz0 + 0.6, sx, 2.45, (sz0 + sz1) / 2);
  roofShed.rotation.z = -0.12;
  for (let i = 0; i < 7; i++) {
    const bz = sz0 + 0.8 + i * 1.4, mat = i % 3 === 1 ? M.bikeRed : M.bike;
    for (const dx of [-0.5, 0.5]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.025, 6, 16), M.bike);
      w.position.set(sx + dx, 0.33, bz);
      w.rotation.y = 0;
      g.add(w);
    }
    box(g, mat, 1.0, 0.05, 0.05, sx, 0.62, bz);
    box(g, mat, 0.05, 0.4, 0.05, sx - 0.3, 0.6, bz);
    box(g, mat, 0.04, 0.04, 0.5, sx + 0.42, 0.98, bz);
  }
  // Parkir mobil guru (di depan jendela ruang guru)
  car(g, -21.5, -3.5, Math.PI / 2 + 0.04, M.car);
  car(g, -21.3, 1.4, Math.PI / 2 - 0.03, M.carBlue);
  for (const z of [-6, -1, 4]) box(g, M.white, 5, 0.01, 0.08, -21.5, 0.0, z);

  // Halaman belakang: tandon air di menara besi
  const tx = 12, tz = 53;
  for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) box(g, M.metal, 0.12, 6, 0.12, tx + dx, 3, tz + dz);
  for (const y of [2, 4]) { box(g, M.metal, 1.9, 0.06, 0.06, tx, y, tz - 0.9); box(g, M.metal, 1.9, 0.06, 0.06, tx, y, tz + 0.9); }
  box(g, M.metal, 2.3, 0.12, 2.3, tx, 6.05, tz);
  cyl(g, M.tank, 1.0, 1.0, 1.7, tx, 6.95, tz, 18);
  cyl(g, M.tank, 0.25, 1.0, 0.3, tx, 7.95, tz, 18);

  // Papan nama sekolah di muka depan XI-B, tepat di ujung jalan masuk
  box(g, M.wood, 4.9, 1.0, 0.06, GATE.x, 2.3, BUILDING.z0 - 0.03);
  const schoolSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), M.schoolSign);
  schoolSign.position.set(GATE.x, 2.3, BUILDING.z0 - 0.065);
  schoolSign.rotation.y = Math.PI; // menghadap gerbang
  g.add(schoolSign);

  // Pagar tembok keliling sekolah (dengan bukaan gerbang di sisi selatan)
  const B = SITE.bounds, H = 2.2, T = 0.22;
  const gx0 = GATE.x - GATE.w / 2, gx1 = GATE.x + GATE.w / 2;
  const walls = [
    [gx0 - B.x0, (B.x0 + gx0) / 2, B.z0, 'x'], [B.x1 - gx1, (gx1 + B.x1) / 2, B.z0, 'x'],
    [B.x1 - B.x0, B.x0 + (B.x1 - B.x0) / 2, B.z1, 'x'],
    [B.z1 - B.z0, B.z0 + (B.z1 - B.z0) / 2, B.x0, 'z'], [B.z1 - B.z0, B.z0 + (B.z1 - B.z0) / 2, B.x1, 'z'],
  ];
  for (const [len, mid, at, ax] of walls) {
    if (ax === 'x') { box(g, M.concrete, len, H, T, mid, H / 2, at); box(g, M.cap, len + 0.1, 0.1, T + 0.12, mid, H + 0.05, at); }
    else { box(g, M.concrete, T, H, len, at, H / 2, mid); box(g, M.cap, T + 0.12, 0.1, len + 0.1, at, H + 0.05, mid); }
  }
  // Gerbang: dua pilar, papan "SELAMAT DATANG", daun pagar besi setengah terbuka
  for (const x of [gx0 - 0.25, gx1 + 0.25]) {
    box(g, M.concrete, 0.6, 2.9, 0.6, x, 1.45, B.z0);
    box(g, M.cap, 0.72, 0.14, 0.72, x, 2.97, B.z0);
  }
  box(g, M.gate, GATE.w + 1.1, 0.12, 0.12, GATE.x, 3.4, B.z0);
  for (const x of [gx0 - 0.25, gx1 + 0.25]) box(g, M.gate, 0.08, 0.5, 0.08, x, 3.15, B.z0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.52), M.gateSign);
  sign.position.set(GATE.x, 3.75, B.z0 - 0.02);
  sign.rotation.y = Math.PI; // dibaca dari luar (selatan)
  g.add(sign);
  const sign2 = sign.clone(); sign2.rotation.y = 0; sign2.position.z = B.z0 + 0.02; g.add(sign2);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    const lw = GATE.w / 2 - 0.05;
    box(leaf, M.gate, lw, 0.06, 0.05, side * -lw / 2, 1.75, 0);
    box(leaf, M.gate, lw, 0.06, 0.05, side * -lw / 2, 0.15, 0);
    for (let k = 0; k <= 10; k++) box(leaf, M.gate, 0.03, 1.6, 0.03, side * -(k / 10) * lw, 0.95, 0);
    leaf.position.set(side < 0 ? gx0 : gx1, 0, B.z0);
    leaf.rotation.y = side * 1.1;  // terbuka ke dalam (utara)
    g.add(leaf);
  }
}

// ═══════════════════════════════════════════════════════════════
// KUBAH LANGIT (mengikuti kamera — arah dunia tetap)
// ═══════════════════════════════════════════════════════════════
const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  }
`;
const SKY_FRAG = /* glsl */`
  uniform float uTime, uRain;
  uniform vec3 uSunDir, uSkyTop, uSkyHor, uSun, uCloud, uHaze, uLight;
  varying vec3 vDir;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n21(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n21(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
  void main() {
    vec3 V = normalize(vDir);
    float el = V.y;
    vec2 az = normalize(V.xz + vec2(1e-5));   // arah mendatar (periodik, tanpa sambungan)
    float sunAmt = max(dot(V, normalize(uSunDir)), 0.0);
    vec3 col = mix(uSkyHor, uSkyTop, smoothstep(-0.02, 0.5, el));
    col += uSun * (pow(sunAmt, 6.0) * 0.25 + pow(sunAmt, 500.0) * 2.4) * (1.0 - uRain * 0.95);
    if (el > 0.0) {
      float t = 600.0 / max(el, 0.02);
      vec2 cp = (cameraPosition.xz + V.xz * t) * 0.0016 + vec2(uTime * 0.006, uTime * 0.0022);
      float c = smoothstep(0.5 - uRain * 0.42, 0.8 - uRain * 0.2, fbm(cp));
      vec3 cloudCol = mix(uCloud, uSun, pow(sunAmt, 4.0) * 0.5);
      col = mix(col, cloudCol, c * smoothstep(0.0, 0.16, el) * 0.85);
    }
    // Pegunungan jauh — siluet biru berkabut di arah dunia yang tetap
    float mh = 0.045 + 0.09 * (n21(az * 2.2 + 3.0) * 0.65 + n21(az * 5.3 + 9.0) * 0.25 + n21(az * 13.0) * 0.1);
    if (el < mh) col = mix(uHaze * 0.72, uSkyHor, 0.3 + 0.35 * smoothstep(0.0, mh, el));
    // Pucuk pepohonan & atap rumah warga di balik pagar sekolah
    float th = 0.022 + 0.03 * n21(az * 34.0) + 0.012 * n21(az * 95.0 + 4.0);
    if (el < th) col = mix(vec3(0.05, 0.11, 0.045) * (uLight + uSun * 0.15), uHaze, 0.42 + 0.2 * smoothstep(0.0, th, el));
    // Di bawah cakrawala: tanah berkabut (di dekat gedung tertutup tanah sungguhan)
    if (el < 0.0) col = mix(vec3(0.1, 0.17, 0.06) * uLight, uHaze, 0.55);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function buildSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(92, 32, 16), new THREE.ShaderMaterial({
    uniforms: windowUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 1; // setelah semua benda padat → piksel yang tertutup dinding dibuang lebih awal
  sky.userData.noMerge = true;
  sky.name = 'langit-halaman';
  return sky;
}

// ═══════════════════════════════════════════════════════════════
// RAKIT
// ═══════════════════════════════════════════════════════════════
let _group = null;
export function createExterior() {
  const g = new THREE.Group();
  g.name = 'halaman-sekolah';
  buildGround(g);
  buildCourt(g);
  buildRoofs(g);
  buildTeras(g);
  buildShells(g);
  buildPlinths(g);
  buildProps(g);
  buildLamps(g);
  mergeStaticMeshes(g);
  buildTrees(g);
  g.add(buildSky());
  g.traverse(o => { if (o.isMesh) { o.receiveShadow = false; o.castShadow = false; } });
  _group = g;
  return g;
}

// ═══════════════════════════════════════════════════════════════
// BAYANGAN HALAMAN — hanya Jalan-jalan Sore
// ═══════════════════════════════════════════════════════════════
// Selama cerita halaman cuma terlihat lewat jendela → tanpa bayangan (hemat).
// Saat halaman bisa dikunjungi, tanah, lantai semen & dinding luar menerima bayangan (dinding
// gedung, pemain, kucing sudah melemparkannya), dan pohon + perabot halaman ikut
// melempar — tetapi hanya selama pemain di luar gedung: atap tidak melempar
// bayangan, jadi dari dalam bayangan pohon bisa jatuh menembus ke lantai kelas.
const YARD_RECEIVERS = [M.grass, M.paving, M.court, M.soil, M.concrete, M.wall];
// (Talang tidak: tanpa bayangan atap, bayangannya jadi pita melayang di dinding.)
const YARD_CASTERS = [M.trunk, M.leaves, M.metal, M.wood, M.white, M.orange, M.zinc, M.tank, M.gate,
  M.bike, M.bikeRed, M.car, M.carBlue, M.carGlass, M.tyre, M.column];
const _yardShadow = { receive: false, cast: false };
/** receive: tanah menerima bayangan; cast: pohon & perabot halaman melempar bayangan. */
export function setYardShadows({ receive = _yardShadow.receive, cast = _yardShadow.cast } = {}) {
  if (!_group || (receive === _yardShadow.receive && cast === _yardShadow.cast)) return;
  _yardShadow.receive = receive; _yardShadow.cast = cast;
  _group.traverse(o => {
    if (!o.isMesh) return;
    if (YARD_RECEIVERS.includes(o.material)) o.receiveShadow = receive;
    if (YARD_CASTERS.includes(o.material)) o.castShadow = cast;
  });
}

// ═══════════════════════════════════════════════════════════════
// LAMPU TAMAN — menyala saat mendung atau menjelang pulang (emissive saja)
// ═══════════════════════════════════════════════════════════════
let _lampsOn = 0;
/** Tiap frame dari main.js: jam cerita (menit), tingkat hujan 0..1, waktu frame (dtk). */
export function updateExterior(storyMin, rain, delta) {
  const target = Math.max(THREE.MathUtils.smoothstep(rain, 0.25, 0.6), THREE.MathUtils.smoothstep(storyMin, 880, 898) * 0.6);
  _lampsOn = THREE.MathUtils.damp(_lampsOn, target, 3, delta);
  M.lampHead.emissiveIntensity = 0.05 + _lampsOn * 1.6;
}

// ═══════════════════════════════════════════════════════════════
// RINTANGAN HALAMAN — hanya dipakai Jalan-jalan Sore (halaman bisa dikunjungi)
// ═══════════════════════════════════════════════════════════════
// Diturunkan dari konstanta yang SAMA dengan yang dipakai membangun benda di atas,
// jadi kotak tabrakannya tidak bisa bergeser dari modelnya.
// @returns {[number, number, number, number, boolean][]} [xMin, xMax, zMin, zMax, tinggi]
export function yardObstacles() {
  const out = [];
  const rect = (x, z, hx, hz, tall = false) => out.push([x - hx, x + hx, z - hz, z + hz, tall]);
  // Pipa turun di sudut gedung (buildGableDetails)
  for (const [x, z] of DOWNPIPES) rect(x, z, 0.08, 0.08);
  // Ruang pelengkap (tidak bisa dimasuki) — dinding luarnya pejal
  for (const b of BLOCKS) if (b.kind === 'pelengkap') out.push([b.x0, b.x1, b.z0, b.z1, true]);
  // Gedung kelas X di seberang lapangan
  out.push([BUILDING_X.x0, BUILDING_X.x1, BUILDING_X.z0, BUILDING_X.z1, true]);
  // Batang pohon
  for (const [x, z, cr] of _trees) { const r = 0.14 + cr * 0.05; rect(x, z, r, r, true); }
  // Tiang lampu taman, ring basket, podium bendera
  for (const [x, z] of LAMP_POSTS) rect(x, z, 0.09, 0.09, true);
  const ccx = (COURT.x0 + COURT.x1) / 2;
  for (const end of [-1, 1]) rect(ccx, end * (COURT.z1 + 0.9), 0.1, 0.1, true);
  rect(FLAG_POLE.x, FLAG_POLE.z, 1.3, 1.3);
  // Teras: tiang, bangku, pot, tempat sampah
  const T = TERAS;
  for (const c of TERAS_COLUMNS) rect(c.x, c.z, 0.17, 0.17, true);
  for (const b of TERAS_BENCHES) rect(b.x, b.z, 0.23, b.len / 2);
  for (const pz of [-6.4, -0.6, 5.4]) rect(T.x1 - 0.75, pz, 0.3, 0.3);
  rect(T.x0 + 0.55, 6.3, 0.25, 0.25);
  // Depan: pot kamboja bundar
  rect(GATE.x + 5, -14.5, 1.15, 1.15);
  // Daun gerbang yang setengah terbuka ke dalam
  out.push([GATE.x - GATE.w / 2, GATE.x - GATE.w / 2 + 1.15, SITE.bounds.z0, SITE.bounds.z0 + 2.2, true]);
  out.push([GATE.x + GATE.w / 2 - 1.15, GATE.x + GATE.w / 2, SITE.bounds.z0, SITE.bounds.z0 + 2.2, true]);
  // Kebun: bedeng, komposter, keran
  // Bedeng setinggi lutut: kotaknya sedikit lebih sempit dari kayu (0.62 dari 0.7) agar jalan
  // setapak 0.8 m di antara dua bedeng tetap bisa dilewati tanpa tersangkut
  for (const [x, z, w] of [[-21, 25.6, 5], [-21, 27.8, 5], [-21, 30.6, 5], [-21, 32.8, 5], [-24.5, 43.5, 4]]) rect(x, z, (w + 0.2) / 2, 0.62);
  rect(-18.4, 38.5, 0.5, 0.5);
  rect(-18.2, 23.6, 0.06, 0.06);
  // Parkiran: deret sepeda & tiang atap seng; dua mobil guru (diputar ±90°)
  const sx = -21.5;
  rect(sx, 13, 0.85, 4.55);
  for (const z of [8, 13.25, 18.5]) for (const dx of [-1.1, 1.1]) rect(sx + dx, z, 0.06, 0.06, true);
  rect(-21.5, -3.5, 2.1, 0.92, true);
  rect(-21.3, 1.4, 2.1, 0.92, true);
  // Halaman belakang: empat kaki menara tandon air (bisa lewat di bawahnya)
  for (const dx of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) rect(12 + dx, 53 + dz, 0.08, 0.08, true);
  return out;
}

/** Status untuk tes / debug. */
export function getExteriorState() {
  return {
    visible: !!(_group && _group.visible), trees: treeCount, shadows: { ..._yardShadow }, roofs: roofInfo.map(r => ({ ...r })),
    zones: SITE.zones.map(z => z.id), court: { ...COURT }, flagPole: { ...FLAG_POLE }, buildingX: { ...BUILDING_X },
    building: { ...BUILDING }, teras: { ...TERAS, columns: TERAS_COLUMNS.length }, gate: { ...GATE },
    lampPosts: LAMP_POSTS.length, lampsOn: +_lampsOn.toFixed(2),
  };
}
