// src/scenery.js — Suasana mengikuti jam cerita: jendela, jam dinding,
//                  papan tulis, berkas cahaya matahari, warna cahaya
// ─────────────────────────────────────────────────────────────────────────────
//  • Jendela    — kaca bening di lubang dinding sungguhan; pemandangan di
//                 baliknya adalah dunia 3D (exterior.js) atau kelas sebelah.
//                 Palet langit di sini juga dipakai kubah langit & kabut halaman.
//  • Jam cerita — 13.30 siang terang → 15.00 keemasan: warna langit, arah &
//                 warna matahari, cahaya ruangan, berkas cahaya dari jendela.
//                 Hanya warna/intensitas/arah yang berubah → tanpa compile ulang.
//  • Jam dinding — jarum mengikuti jam cerita, jarum detik mengikuti waktu nyata.
//  • Papan tulis — tulisan berganti per babak (kelas utama) / per kelas.
import * as THREE from 'three';
import { L } from './i18n.js';
import { canvasTexture } from './textures.js';

export const DAY_START = 810; // 13.30
export const DAY_END   = 900; // 15.00 — bel terakhir

// ═══════════════════════════════════════════════════════════════
// PALET WAKTU (sRGB hex) — t = 0 (13.30), 0.55, 1 (15.00)
// ═══════════════════════════════════════════════════════════════
const PALETTE = [
  { t: 0,    elev: 52, sun: 0xfff4e4, sunI: 1.5,  hemi: 0xffffff, hemiI: 0.8,  amb: 0xffffff, ambI: 0.4,
    skyTop: 0x3f7fd0, skyHor: 0x9cc4e8, cloud: 0xf4f6fa, haze: 0x9ab4cc, light: 0xffffff, beam: 0.14 },
  { t: 0.55, elev: 42, sun: 0xffdcb0, sunI: 1.45, hemi: 0xfff0dc, hemiI: 0.78, amb: 0xfff3e6, ambI: 0.38,
    skyTop: 0x4b78c4, skyHor: 0xd6c9b4, cloud: 0xfbe9d2, haze: 0xb4a898, light: 0xfff0dc, beam: 0.22 },
  { t: 1,    elev: 31, sun: 0xffb877, sunI: 1.38, hemi: 0xffdcb8, hemiI: 0.74, amb: 0xffe6d0, ambI: 0.36,
    skyTop: 0x5a6cb8, skyHor: 0xf2b27c, cloud: 0xffd2a8, haze: 0xc49a7c, light: 0xffd4a6, beam: 0.3 },
];
const COLOR_KEYS = ['sun', 'hemi', 'amb', 'skyTop', 'skyHor', 'cloud', 'haze', 'light'];
const PAL = PALETTE.map(p => {
  const o = { ...p };
  for (const k of COLOR_KEYS) o[k] = new THREE.Color(p[k]);
  return o;
});
// Azimut matahari: dari arah +X (sedikit +Z) — sinar sore masuk lewat jendela
// kanan kelas XI-B dan jendela kantin. Azimut bergeser pelan mengikuti jam cerita
// (±12° dari 13.30 ke 15.00), jadi berkas cahaya & bayangan ikut berputar.
const SUN_AZ = new THREE.Vector2(8, 5).normalize();
const SUN_AZ_BASE = Math.atan2(SUN_AZ.y, SUN_AZ.x);
const SUN_SWEEP = THREE.MathUtils.degToRad(24);
const SUN_DIST = 15;

const cur = {
  t: 0, min: DAY_START,
  sun: new THREE.Color(), hemi: new THREE.Color(), amb: new THREE.Color(),
  skyTop: new THREE.Color(), skyHor: new THREE.Color(), cloud: new THREE.Color(),
  haze: new THREE.Color(), light: new THREE.Color(),
  sunI: 1.5, hemiI: 0.8, ambI: 0.4, elev: 52, beam: 0.16, az: SUN_AZ_BASE,
  sunDir: new THREE.Vector3(),
};

// Cuaca: 0 = cerah, 1 = mendung + gerimis (varian "sore hujan")
let _rain = 0;
const OVERCAST = {
  sun: new THREE.Color(0xc9d1dc), hemi: new THREE.Color(0xdde3ea), amb: new THREE.Color(0xe4e8ee),
  skyTop: new THREE.Color(0x5f6874), skyHor: new THREE.Color(0x98a0aa), cloud: new THREE.Color(0xa3aab3),
  haze: new THREE.Color(0x868e98), light: new THREE.Color(0xa9b0ba),
};

function samplePalette(t) {
  let a = PAL[0], b = PAL[PAL.length - 1];
  for (let i = 0; i < PAL.length - 1; i++) {
    if (t >= PAL[i].t && t <= PAL[i + 1].t) { a = PAL[i]; b = PAL[i + 1]; break; }
  }
  const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  for (const key of COLOR_KEYS) cur[key].copy(a[key]).lerp(b[key], k);
  for (const key of ['sunI', 'hemiI', 'ambI', 'elev', 'beam']) cur[key] = a[key] + (b[key] - a[key]) * k;
  if (_rain > 0) {
    for (const key of COLOR_KEYS) cur[key].lerp(OVERCAST[key], _rain * 0.85);
    cur.sunI *= 1 - 0.62 * _rain;
    cur.hemiI *= 1 - 0.06 * _rain;
    cur.ambI *= 1 + 0.18 * _rain;
    cur.beam *= 1 - 0.92 * _rain;
  }
  const e = THREE.MathUtils.degToRad(cur.elev);
  cur.az = SUN_AZ_BASE + (t - 0.5) * SUN_SWEEP;
  cur.sunDir.set(Math.cos(cur.az) * Math.cos(e), Math.sin(e), Math.sin(cur.az) * Math.cos(e)).normalize();
}
samplePalette(0);

// ═══════════════════════════════════════════════════════════════
// JENDELA — kaca bening di lubang dinding sungguhan
// ═══════════════════════════════════════════════════════════════
// Pemandangan TIDAK digambar di kaca. Tiap jendela adalah lubang nyata di
// dinding (floorplan.js menentukan dinding mana yang boleh berjendela) dan yang
// terlihat di baliknya adalah geometri dunia: halaman, lapangan, pepohonan,
// gedung lain, langit (exterior.js) atau isi kelas sebelah. Karena itu tiap
// jendela otomatis menampilkan perspektif yang sesuai posisi, arah hadap dan
// sudut pandang pemain. Kaca hanya memberi kilau tipis + butir hujan.
/** Palet langit/cahaya bersama (kaca, kubah langit, kabut halaman) — diatur jam cerita & cuaca. */
export const windowUniforms = {
  uTime:    { value: 0 },
  uSunDir:  { value: cur.sunDir },
  uSkyTop:  { value: cur.skyTop },
  uSkyHor:  { value: cur.skyHor },
  uSun:     { value: cur.sun },
  uCloud:   { value: cur.cloud },
  uHaze:    { value: cur.haze },
  uLight:   { value: cur.light },
  uRain:    { value: 0 },
};

const GLASS_VERT = /* glsl */`
  varying vec3 vWorldPos;
  varying vec3 vT;
  varying vec3 vN;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vT = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
    vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const GLASS_FRAG = /* glsl */`
  uniform float uTime, uRain;
  uniform vec3 uSkyHor, uLight, uSun, uSunDir;
  varying vec3 vWorldPos;
  varying vec3 vT;
  varying vec3 vN;

  float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n21(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 V = normalize(vWorldPos - cameraPosition);
    float d = abs(dot(V, normalize(vN)));
    float fres = pow(1.0 - d, 4.0);
    // Pantulan samar langit (lebih kuat saat dilihat miring) + noda tipis di kaca
    vec2 gp = vec2(dot(vWorldPos, normalize(vT)), vWorldPos.y);
    float smudge = n21(gp * 2.3) * n21(gp * 6.1 + 4.0);
    vec3 col = mix(uSkyHor, vec3(0.95), 0.45) + uSun * pow(max(dot(reflect(V, normalize(vN)), normalize(uSunDir)), 0.0), 60.0) * 0.6;
    float a = 0.035 + 0.42 * fres + smudge * 0.05;
    // Hujan: kaca berembun tipis, garis air & butir air meluncur
    if (uRain > 0.001) {
      a += 0.1 * uRain;
      float sx = gp.x * 70.0 + gp.y * 6.0;
      float ci = floor(sx);
      float yy = fract(gp.y * 0.9 + uTime * (2.2 + h11(ci) * 1.4) + h11(ci * 1.7));
      float streak = step(0.86, h11(ci * 3.1)) * smoothstep(0.0, 0.04, yy) * (1.0 - smoothstep(0.04, 0.3, yy))
                   * (1.0 - abs(fract(sx) - 0.5) * 2.0);
      vec2 sc = gp * vec2(13.0, 8.0);
      vec2 cell = floor(sc), f = fract(sc);
      float rnd = h21(cell);
      float slide = fract(uTime * (0.03 + rnd * 0.08) + rnd * 7.0);
      vec2 dc = vec2(0.5 + (h21(cell + 3.0) - 0.5) * 0.6, 1.0 - slide);
      float drop = smoothstep(0.13, 0.05, length((f - dc) * vec2(1.0, 1.5))) * step(0.5, rnd);
      float trail = step(0.5, rnd) * smoothstep(0.05, 0.0, abs(f.x - dc.x)) * step(dc.y, f.y) * (1.0 - f.y) * 0.5;
      float wet = (streak * 0.5 + drop * 0.75 + trail * 0.35) * uRain;
      col = mix(col, uLight * 0.9 + vec3(0.08), clamp(wet * 1.4, 0.0, 1.0));
      a = max(a, wet * 0.7);
    }
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
/** Satu material kaca untuk semua jendela (tembus pandang, dua sisi). */
export const glassMaterial = new THREE.ShaderMaterial({
  uniforms: windowUniforms,
  vertexShader: GLASS_VERT,
  fragmentShader: GLASS_FRAG,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});

const frameMat = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.55, metalness: 0.1 });
const sillMat  = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.6 });
const outerSillMat = new THREE.MeshStandardMaterial({ color: 0xb9b3a8, roughness: 0.85 });
const _geo = new Map();
function boxGeo(w, h, d) {
  const k = `${w}_${h}_${d}`;
  if (!_geo.has(k)) _geo.set(k, new THREE.BoxGeometry(w, h, d));
  return _geo.get(k);
}
const FACING = { '+x': Math.PI / 2, '-x': -Math.PI / 2, '+z': 0, '-z': Math.PI };

/**
 * Jendela berbingkai untuk lubang dinding.
 * @param {{x:number,y:number,z:number,w:number,h:number,facing:'+x'|'-x'|'+z'|'-z',mullions?:number,
 *          glass?:boolean, outer?:number}} o
 *   (x,y,z) = pusat kaca (di muka dalam dinding); facing = arah hadap ke DALAM ruangan.
 *   glass   = pasang kaca (false untuk sisi kedua jendela dalam — kaca cukup satu).
 *   outer   = tebal dinding bila jendela menghadap ke luar gedung → bingkai & ambang luar.
 */
export function createWindow(o) {
  const g = new THREE.Group();
  if (o.glass !== false) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), glassMaterial);
    pane.userData.glass = true;
    pane.renderOrder = 1;
    g.add(pane);
  }
  const ft = 0.06, fd = 0.05;
  const parts = [
    [o.w + ft * 2, ft, fd, 0, o.h / 2 + ft / 2],
    [o.w + ft * 2, ft, fd, 0, -o.h / 2 - ft / 2],
    [ft, o.h, fd, -o.w / 2 - ft / 2, 0],
    [ft, o.h, fd, o.w / 2 + ft / 2, 0],
    [o.w, 0.035, 0.03, 0, o.h * 0.18],              // palang mendatar
  ];
  const nm = o.mullions ?? 1;
  for (let i = 1; i <= nm; i++) parts.push([0.035, o.h, 0.03, -o.w / 2 + (o.w * i) / (nm + 1), 0]);
  for (const [w, h, d, x, y] of parts) {
    const m = new THREE.Mesh(boxGeo(w, h, d), frameMat);
    m.position.set(x, y, d / 2 - 0.005);
    g.add(m);
  }
  const sill = new THREE.Mesh(boxGeo(o.w + 0.2, 0.04, 0.16), sillMat);
  sill.position.set(0, -o.h / 2 - ft - 0.02, 0.07);
  sill.receiveShadow = true;
  g.add(sill);
  if (o.outer) {
    // Muka luar dinding ada di z lokal = -(tebal + 0.005): kusen tipis + ambang beton menjorok keluar
    const zo = -(o.outer + 0.005);
    const fw = 0.05;
    const outerParts = [
      [o.w + fw * 2, fw, 0, o.h / 2 + fw / 2], [fw, o.h, -o.w / 2 - fw / 2, 0], [fw, o.h, o.w / 2 + fw / 2, 0],
    ];
    for (const [w, h, x, y] of outerParts) {
      const m = new THREE.Mesh(boxGeo(w, h, 0.03), frameMat);
      m.position.set(x, y, zo - 0.012);
      g.add(m);
    }
    const os = new THREE.Mesh(boxGeo(o.w + 0.22, 0.06, 0.14), outerSillMat);
    os.position.set(0, -o.h / 2 - 0.03, zo - 0.06);
    os.castShadow = true;
    g.add(os);
  }
  g.position.set(o.x, o.y, o.z);
  g.rotation.y = FACING[o.facing] || 0;
  return g;
}

// ═══════════════════════════════════════════════════════════════
// JAM DINDING
// ═══════════════════════════════════════════════════════════════
const clocks = [];
const clockFace = () => canvasTexture('clockface', 256, 256, (c, w) => {
  const r = w / 2;
  c.fillStyle = '#fbfaf6'; c.beginPath(); c.arc(r, r, r - 2, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    c.save(); c.translate(r, r); c.rotate(a);
    c.fillRect(-(big ? 3 : 1), -r + 10, big ? 6 : 2, big ? 20 : 9);
    c.restore();
  }
  c.font = 'bold 30px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.fillText(String(i), r + Math.sin(a) * (r - 52), r - Math.cos(a) * (r - 52));
  }
  c.font = '15px "Segoe UI", sans-serif'; c.fillStyle = '#888';
  c.fillText('QUARTZ', r, r + 46);
});
const rimMat  = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.4, metalness: 0.4 });
const handMat = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.5 });
const secMat  = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.5 });
let faceMat = null;

/** Jam dinding (menghadap +Z lokal). Jarum mengikuti jam cerita. */
export function createWallClock(radius = 0.2) {
  if (!faceMat) faceMat = new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.6 });
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), faceMat);
  g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.08, 8, 40), rimMat);
  g.add(rim);
  const hand = (len, wid, mat, z) => {
    const pivot = new THREE.Group();
    const m = new THREE.Mesh(boxGeo(wid, len, 0.006), mat);
    m.position.set(0, len / 2 - len * 0.15, 0);
    pivot.add(m);
    pivot.position.z = z;
    g.add(pivot);
    return pivot;
  };
  const hour = hand(radius * 0.55, radius * 0.07, handMat, 0.008);
  const minute = hand(radius * 0.82, radius * 0.045, handMat, 0.014);
  const second = hand(radius * 0.86, radius * 0.018, secMat, 0.02);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.06, radius * 0.06, 0.02, 12), secMat);
  cap.rotation.x = Math.PI / 2; cap.position.z = 0.022;
  g.add(cap);
  clocks.push({ hour, minute, second });
  setClockHands(clocks[clocks.length - 1], cur.min);
  return g;
}
function setClockHands(c, storyMin) {
  const h = (storyMin / 60) % 12, m = storyMin % 60;
  c.hour.rotation.z = -(h / 12) * Math.PI * 2;
  c.minute.rotation.z = -(m / 60) * Math.PI * 2;
}

// ═══════════════════════════════════════════════════════════════
// PAPAN TULIS
// ═══════════════════════════════════════════════════════════════
const HAND = '"Segoe Print", "Comic Sans MS", cursive';
function boardBase(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fdfdfb'); g.addColorStop(1, '#eef0f0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // Bekas hapusan samar
  c.fillStyle = 'rgba(120,130,150,.05)';
  for (let i = 0; i < 6; i++) c.fillRect(80 + i * 150, 40 + (i % 3) * 90, 220, 70);
}
const BOARDS = {
  /** Kelas XI-B (kelas Cuking & Mika). opts: { chapter, ngPlus } */
  main(c, w, h, o = {}) {
    boardBase(c, w, h);
    c.fillStyle = '#1d3b8f'; c.font = `30px ${HAND}`; c.textAlign = 'left';
    c.fillText(L('Kamis, 18 Juni 2026', 'Thursday, June 18, 2026'), 40, 56);
    c.textAlign = 'center'; c.fillStyle = '#c62828'; c.font = `bold 62px ${HAND}`;
    c.fillText(L('Selamat Libur', 'Happy Summer'), w / 2, 150);
    c.fillText(L('Kenaikan Kelas! 🎉', 'Break! 🎉'), w / 2, 222);
    c.fillStyle = '#1d3b8f'; c.font = `28px ${HAND}`; c.textAlign = 'left';
    c.fillText(L('PR: — (tidak ada!)', 'Homework: — (none!)'), 40, 320);
    c.textAlign = 'right';
    c.fillText(L('Piket: Cuking, Mika', 'On duty: Cuking, Mika'), w - 40, 56);
    if (o.chapter && o.chapter !== 'B1') {
      c.save(); c.translate(w - 210, 318); c.rotate(-0.06);
      c.fillStyle = '#e0559b'; c.font = `bold 30px ${HAND}`; c.textAlign = 'center';
      c.fillText(L('Ditunggu di lorong ya! — M ♡', 'Waiting in the hallway! — M ♡'), 0, 0);
      c.restore();
    }
    // New Game+: jejak putaran sebelumnya — makin sering tamat, makin jelas tulisannya
    const ng = o.ngPlus === true ? 1 : (o.ngPlus || 0);
    if (ng) {
      const a = Math.min(0.85, 0.3 + (ng - 1) * 0.2);
      c.fillStyle = `rgba(90,90,110,${a})`; c.font = `italic 22px ${HAND}`; c.textAlign = 'right';
      c.fillText(L('...rasanya aku pernah menulis ini', '...I feel like I wrote this before'), w - 40, 96);
      if (ng >= 2) {
        c.fillStyle = `rgba(150,60,110,${Math.min(0.8, 0.25 + (ng - 2) * 0.22)})`; c.textAlign = 'left';
        c.font = `italic 24px ${HAND}`;
        c.fillText(ng >= 3 ? L('jangan lupa aku, Cuking — M', "don't forget me, Cuking — M") : L('jangan lu...', "don't for..."), 40, 270);
      }
    }
  },
  /** Papan XI-B setelah dihapus saat piket — tulisan baru Mika & jejak NG+ tetap muncul. */
  mainErased(c, w, h, o = {}) {
    boardBase(c, w, h);
    c.fillStyle = 'rgba(120,130,150,.10)';
    for (let i = 0; i < 7; i++) c.fillRect(120 + i * 110, 110 + (i % 3) * 40, 180, 60);
    c.fillStyle = '#1d3b8f'; c.font = `30px ${HAND}`; c.textAlign = 'left';
    c.fillText(L('Kamis, 18 Juni 2026', 'Thursday, June 18, 2026'), 40, 56);
    c.textAlign = 'right';
    c.fillText(L('Piket: Cuking, Mika ✓', 'On duty: Cuking, Mika ✓'), w - 40, 56);
    if (o.chapter && o.chapter !== 'B1') {
      c.save(); c.translate(w - 210, 318); c.rotate(-0.06);
      c.fillStyle = '#e0559b'; c.font = `bold 30px ${HAND}`; c.textAlign = 'center';
      c.fillText(L('Ditunggu di lorong ya! — M ♡', 'Waiting in the hallway! — M ♡'), 0, 0);
      c.restore();
    }
    c.fillStyle = 'rgba(224,85,155,.75)'; c.font = `bold 34px ${HAND}`; c.textAlign = 'center';
    c.fillText(L('makasih sudah bantu piket :)', 'thanks for helping with duty :)'), w / 2, h / 2 + 6);
    const ng = o.ngPlus === true ? 1 : (o.ngPlus || 0);
    if (ng >= 2) {
      c.fillStyle = `rgba(150,60,110,${Math.min(0.8, 0.25 + (ng - 2) * 0.22)})`; c.textAlign = 'left'; c.font = `italic 24px ${HAND}`;
      c.fillText(ng >= 3 ? L('jangan lupa aku, Cuking — M', "don't forget me, Cuking — M") : L('jangan lu...', "don't for..."), 40, 270);
    }
  },
  'XI-A'(c, w, h) {
    boardBase(c, w, h);
    c.fillStyle = '#1d3b8f'; c.font = `bold 40px ${HAND}`; c.textAlign = 'left';
    c.fillText(L('Matematika — Limit Fungsi', 'Math — Limits'), 40, 70);
    c.font = `36px ${HAND}`;
    c.fillText('lim  (x² − 4) / (x − 2)  =  4', 60, 160);
    c.font = `22px ${HAND}`; c.fillText('x→2', 70, 192);
    c.fillStyle = '#c62828'; c.font = `28px ${HAND}`;
    c.fillText(L('Remedial: Senin, 07.00', 'Retake: Monday, 7 AM'), 40, 300);
  },
  // Rapat OSIS sore ini (lampu XI-C menyala) — petunjuk BULAN bisa dibaca dari jendela lorong
  'XI-C'(c, w, h) {
    boardBase(c, w, h);
    c.fillStyle = '#1d3b8f'; c.textAlign = 'center'; c.font = `bold 46px ${HAND}`;
    c.fillText(L('RAPAT OSIS', 'STUDENT COUNCIL MEETING'), w / 2, 70);
    c.fillStyle = '#c62828'; c.font = `bold 58px ${HAND}`;
    c.fillText(L('Evaluasi KEMAH XI — APRIL', 'Review: YEAR XI CAMP — APRIL'), w / 2, 160);
    c.fillStyle = '#1d3b8f'; c.font = `28px ${HAND}`;
    c.fillText(L('Class meeting: Futsal • Voli • Tarik tambang', 'Class games: Futsal • Volleyball • Tug of war'), w / 2, 240);
    c.fillStyle = '#2e7d32'; c.font = `bold 34px ${HAND}`;
    c.fillText(L('Juara 1: XI-C 🏆', 'Champions: XI-C 🏆'), w / 2, 318);
  },
  'XI-D'(c, w, h) {
    boardBase(c, w, h);
    // Hampir terhapus semua — tersisa satu kalimat samar
    c.fillStyle = 'rgba(120,130,150,.12)';
    for (let i = 0; i < 9; i++) c.fillRect(40 + i * 105, 60 + (i % 4) * 60, 160, 40);
    c.fillStyle = 'rgba(224,85,155,.55)'; c.font = `italic 34px ${HAND}`; c.textAlign = 'center';
    c.fillText(L('untukmu... yang selalu kembali', 'for you... who always comes back'), w / 2, h / 2 + 10);
  },
  'XI-E'(c, w, h) {
    boardBase(c, w, h);
    c.fillStyle = '#1d3b8f'; c.font = `bold 40px ${HAND}`; c.textAlign = 'left';
    c.fillText('English — Simple Past Tense', 40, 70);
    c.font = `32px ${HAND}`;
    c.fillText('I walk → I walked', 60, 150);
    c.fillText('"I walked home with her yesterday."', 60, 214);
    c.fillStyle = '#c62828'; c.font = `26px ${HAND}`;
    c.fillText(L('Tugas: tulis 5 kalimat tentang liburanmu', 'Task: write 5 sentences about your holiday'), 40, 310);
  },
};

/** Tekstur papan tulis. name = 'main' | 'XI-A' | ... */
export function boardTexture(name, opts = {}) {
  const key = name === 'main' ? null : 'board_' + name;
  const draw = (c, w, h) => (BOARDS[name] || BOARDS['XI-A'])(c, w, h, opts);
  const tex = canvasTexture(key, 1024, 376, draw, { anisotropy: 8 });
  if (name === 'main') {
    mainBoard.tex = tex;
    mainBoard.draw = (c, w, h, o) => (o && o.erased ? BOARDS.mainErased : BOARDS.main)(c, w, h, o);
  }
  return tex;
}
const mainBoard = { tex: null, draw: null, state: '' };
/** Tulisan papan kelas XI-B berganti per babak. */
export function setMainBoard(opts) {
  if (!mainBoard.tex) return;
  const key = JSON.stringify(opts);
  if (key === mainBoard.state) return;
  mainBoard.state = key;
  const cv = mainBoard.tex.image;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  mainBoard.draw(c, cv.width, cv.height, opts);
  mainBoard.tex.needsUpdate = true;
}
export function getMainBoardState() { return mainBoard.state; }

// ═══════════════════════════════════════════════════════════════
// BERKAS CAHAYA MATAHARI DARI JENDELA (+ debu melayang)
// ═══════════════════════════════════════════════════════════════
const beamSets = [];
const beamMat = new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false,
  blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
});
const patchTex = canvasTexture('beampatch', 128, 128, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.15, w / 2, w / 2, w * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
});
const patchMat = new THREE.MeshBasicMaterial({
  map: patchTex, transparent: true, opacity: 0.25, depthWrite: false,
  blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
  polygonOffset: true, polygonOffsetFactor: -2,
});
const DUST_VERT = /* glsl */`
  uniform float uTime;
  uniform float uSize;
  attribute float aSeed;
  varying float vA;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.31 + aSeed * 17.0) * 0.05;
    p.y += sin(uTime * 0.23 + aSeed * 29.0) * 0.06;
    p.z += cos(uTime * 0.27 + aSeed * 11.0) * 0.05;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed) / -mv.z;
    vA = 0.45 + 0.55 * sin(uTime * 1.3 + aSeed * 40.0);
  }
`;
const DUST_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vA * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
export const dustUniforms = {
  uTime: { value: 0 }, uSize: { value: 28 }, uColor: { value: new THREE.Color(0xfff1d8) }, uOpacity: { value: 0.55 },
};
export const dustMat = new THREE.ShaderMaterial({
  uniforms: dustUniforms, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
});

/**
 * Berkas cahaya untuk jendela-jendela satu ruangan (koordinat dunia).
 * windows: [{ c: Vector3 pusat kaca, n: Vector3 normal ke dalam ruangan, w, h }]
 * @returns {THREE.Group}
 */
export function createSunBeams(windows, opts = {}) {
  const group = new THREE.Group();
  const quads = 4 * windows.length;
  const pos = new Float32Array(quads * 4 * 3);
  const colArr = new Float32Array(quads * 4 * 4);
  const idx = [];
  for (let q = 0; q < quads; q++) { const b = q * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 4));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, beamMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  group.add(mesh);

  const ppos = new Float32Array(windows.length * 4 * 3);
  const puv = new Float32Array(windows.length * 4 * 2);
  const pidx = [];
  for (let i = 0; i < windows.length; i++) {
    const b = i * 4;
    pidx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    puv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pgeo.setAttribute('uv', new THREE.BufferAttribute(puv, 2));
  pgeo.setIndex(pidx);
  const patch = new THREE.Mesh(pgeo, patchMat);
  patch.frustumCulled = false;
  patch.renderOrder = 2;
  group.add(patch);

  // Debu melayang di dalam berkas (posisi relatif: u, v di kaca, s sepanjang berkas)
  const DUST_PER = opts.dust ?? 70;
  const dcount = DUST_PER * windows.length;
  const rel = new Float32Array(dcount * 3);
  const seeds = new Float32Array(dcount);
  let s = 12345;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < dcount; i++) { rel[i * 3] = rnd() - 0.5; rel[i * 3 + 1] = rnd() - 0.5; rel[i * 3 + 2] = rnd() * 0.85; seeds[i] = rnd(); }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dcount * 3), 3));
  dgeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const dust = new THREE.Points(dgeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  group.add(dust);

  const set = { group, windows, geo, pgeo, dgeo, rel, dustPer: DUST_PER, mesh, patch, dust, lastKey: '' };
  beamSets.push(set);
  rebuildBeams(set);
  return group;
}

const _up = new THREE.Vector3(0, 1, 0);
const _ax = new THREE.Vector3(), _B = new THREE.Vector3();
const _corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _floor = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

function rebuildBeams(set) {
  const key = cur.sunDir.toArray().map(v => v.toFixed(3)).join();
  if (key === set.lastKey) return;
  set.lastKey = key;
  _B.copy(cur.sunDir).negate(); // arah cahaya masuk
  const pos = set.geo.attributes.position.array;
  const col = set.geo.attributes.color.array;
  const ppos = set.pgeo.attributes.position.array;
  const dpos = set.dgeo.attributes.position.array;
  set.windows.forEach((w, i) => {
    const enters = _B.dot(w.n) > 0.08;
    _ax.crossVectors(_up, w.n).normalize();
    // Sudut kaca: kiri-bawah, kanan-bawah, kanan-atas, kiri-atas
    _corners[0].copy(w.c).addScaledVector(_ax, -w.w / 2).addScaledVector(_up, -w.h / 2);
    _corners[1].copy(w.c).addScaledVector(_ax, w.w / 2).addScaledVector(_up, -w.h / 2);
    _corners[2].copy(w.c).addScaledVector(_ax, w.w / 2).addScaledVector(_up, w.h / 2);
    _corners[3].copy(w.c).addScaledVector(_ax, -w.w / 2).addScaledVector(_up, w.h / 2);
    for (let k = 0; k < 4; k++) {
      const c = _corners[k];
      const tHit = c.y / Math.max(0.05, -_B.y);
      _floor[k].copy(c).addScaledVector(_B, Math.min(tHit, 9)).setY(0.012);
    }
    // 4 sisi prisma: (k, k+1) di kaca → (k+1, k) di lantai; alfa 1 di kaca, 0 di lantai
    for (let k = 0; k < 4; k++) {
      const q = (i * 4 + k) * 4;
      const a = _corners[k], b = _corners[(k + 1) % 4], fb = _floor[(k + 1) % 4], fa = _floor[k];
      const verts = [a, b, fb, fa];
      verts.forEach((v, j) => {
        pos.set(enters ? [v.x, v.y, v.z] : [0, -10, 0], (q + j) * 3);
        col.set([1, 1, 1, j < 2 ? 0.8 : 0.0], (q + j) * 4);
      });
    }
    // Petak cahaya di lantai
    const pb = i * 4 * 3;
    for (let k = 0; k < 4; k++) {
      const v = _floor[k];
      ppos.set(enters ? [v.x, 0.012, v.z] : [0, -10, 0], pb + k * 3);
    }
    // Debu di sepanjang berkas
    for (let j = 0; j < set.dustPer; j++) {
      const r = (i * set.dustPer + j) * 3;
      const u = set.rel[r], v = set.rel[r + 1], s2 = set.rel[r + 2];
      const sx = w.c.x + _ax.x * u * w.w, sy = w.c.y + v * w.h, sz = w.c.z + _ax.z * u * w.w;
      const tHit = sy / Math.max(0.05, -_B.y);
      const t = tHit * s2;
      dpos[r] = enters ? sx + _B.x * t : 0; dpos[r + 1] = enters ? sy + _B.y * t : -10; dpos[r + 2] = enters ? sz + _B.z * t : 0;
    }
  });
  set.geo.attributes.position.needsUpdate = true;
  set.geo.attributes.color.needsUpdate = true;
  set.pgeo.attributes.position.needsUpdate = true;
  set.dgeo.attributes.position.needsUpdate = true;
}

// ═══════════════════════════════════════════════════════════════
// UPDATE
// ═══════════════════════════════════════════════════════════════
let _lights = null;
let _override = false; // taman (epilog) punya suasana senja sendiri
let _quality = 'tinggi';

/** Hubungkan lampu global yang diatur jam cerita (dipanggil world.js). */
export function bindDaylight(lights) { _lights = lights; applyLights(); }
/** Taman epilog: berhenti mengatur lampu global (suasana senja diatur world.js). */
export function setDaylightOverride(on) { _override = !!on; if (!on) applyLights(); }
/** Cuaca (0 cerah … 1 mendung & gerimis): warna langit, cahaya, berkas matahari, hujan di kaca. */
export function setRain(r) {
  r = THREE.MathUtils.clamp(r, 0, 1);
  if (Math.abs(r - _rain) < 0.002) return;
  _rain = r;
  windowUniforms.uRain.value = r;
  cur.min = -1; // paksa hitung ulang palet di updateScenery berikutnya
}
export function getRain() { return _rain; }

// New Game+: semua jam dinding berhenti di 15.00 — jejak hari yang berulang
let _clocksStopped = false;
export function setClocksStopped(on) { _clocksStopped = !!on; }

/** Rendah: tanpa berkas cahaya & debu. Sedang: berkas tanpa debu. Tinggi: semuanya. */
export function setSceneryQuality(level) {
  _quality = level;
  for (const s of beamSets) {
    s.mesh.visible = s.patch.visible = level !== 'rendah';
    s.dust.visible = level === 'tinggi';
  }
}

function applyLights() {
  if (!_lights || _override) return;
  const { dirLight, hemiLight, ambientLight, sunOffset } = _lights;
  dirLight.color.copy(cur.sun);
  dirLight.intensity = cur.sunI;
  hemiLight.color.copy(cur.hemi);
  hemiLight.intensity = cur.hemiI;
  ambientLight.color.copy(cur.amb);
  ambientLight.intensity = cur.ambI;
  sunOffset.copy(cur.sunDir).multiplyScalar(SUN_DIST);
}

/**
 * @param {number} time     waktu nyata (dtk) — awan & jarum detik
 * @param {number} storyMin jam cerita (menit, boleh pecahan)
 */
export function updateScenery(time, storyMin) {
  windowUniforms.uTime.value = time;
  dustUniforms.uTime.value = time;
  const m = THREE.MathUtils.clamp(storyMin, DAY_START, DAY_END);
  if (Math.abs(m - cur.min) > 0.02) {
    cur.min = m;
    cur.t = (m - DAY_START) / (DAY_END - DAY_START);
    samplePalette(cur.t);
    applyLights();
    for (const s of beamSets) rebuildBeams(s);
  }
  beamMat.opacity = cur.beam;
  beamMat.color.copy(cur.sun);
  patchMat.opacity = cur.beam * 0.9;
  patchMat.color.copy(cur.sun);
  dustUniforms.uColor.value.copy(cur.sun);
  for (const c of clocks) {
    setClockHands(c, _clocksStopped ? DAY_END : storyMin);
    c.second.rotation.z = _clocksStopped ? -Math.PI * 0.21 : -Math.floor(time % 60) / 60 * Math.PI * 2;
  }
}

/** Status untuk tes / debug. */
export function getDaylightState() {
  return {
    t: +cur.t.toFixed(3), minute: +cur.min.toFixed(2), sunElev: +cur.elev.toFixed(1),
    sunAz: +THREE.MathUtils.radToDeg(cur.az).toFixed(1),
    sunColor: '#' + cur.sun.getHexString(), skyHorizon: '#' + cur.skyHor.getHexString(),
    beamOpacity: +cur.beam.toFixed(3), clocks: clocks.length, override: _override, quality: _quality,
    minuteHand: clocks.length ? +clocks[0].minute.rotation.z.toFixed(3) : null,
    hourHand: clocks.length ? +clocks[0].hour.rotation.z.toFixed(3) : null,
    rain: +_rain.toFixed(2), clocksStopped: _clocksStopped,
  };
}
