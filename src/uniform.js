// src/uniform.js — Seragam hari Kamis (batik) & kardigan saat hujan
// ─────────────────────────────────────────────────────────────────────────────
// Cerita berlangsung hari Kamis (piket Kamis) — hari seragam batik.
//  • Mika: model VRM-nya memakai jaket varsity + atasan hitam + rok merah muda.
//    Pakaiannya tidak bisa dilepas-pasang (satu mesh gabungan), jadi atlas teksturnya
//    diwarnai ulang di kanvas. Bayangan & lipatan kain asli dipertahankan
//    (kecerahan tiap piksel dinormalkan lalu dikalikan motif):
//      cerah  → jaket jadi kemeja batik kawung (cokelat soga, warna redup)
//      hujan  → jaket jadi kardigan rajut krem redup, atasan di dalamnya batik
//    Pengaturan "Pakaian Mika: asli" mengembalikan tekstur model apa adanya.
//  • Siswa lain (students.js) memakai avatar sampel VRoid dengan pakaian aslinya —
//    metadata lisensinya menulis modification: prohibited, jadi tampilannya tidak diubah.
import * as THREE from 'three';
import { getSettings, onSettingsChange } from './save.js';

// ── Wilayah atlas Mika (pecahan lebar/tinggi gambar 2048², asal kiri-atas) ──
// Diukur dari atlas Body (lihat docs): jaket = lengan + badan + kerah;
// atasan = kain hitam di dada (tali bahu & choker di atasnya tidak disentuh).
const JACKET_RECT = [0, 0, 0.492, 0.345];   // sepatu mulai x≈0.495 → tidak tersentuh
const TOP_RECT = [0.117, 0.553, 0.383, 0.676];
const PRINT_RECT = [0.2, 0.594, 0.33, 0.656];   // sablon di dada → tertutup motif
const ATLAS_MAT = /Body|Shoes|Hair/;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ── Motif ───────────────────────────────────────────────────────
/** Ubin kawung: empat kelopak lonjong mengelilingi titik pusat, diputar 45°. */
function kawungTile(px, bg, petal, line) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, px, px);
  const drawCell = (cx, cy) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.PI / 4);
    for (let k = 0; k < 4; k++) {
      g.save();
      g.rotate(k * Math.PI / 2);
      g.beginPath();
      g.ellipse(px * 0.18, 0, px * 0.16, px * 0.085, 0, 0, Math.PI * 2);
      g.fillStyle = petal; g.fill();
      g.lineWidth = Math.max(1.5, px * 0.03); g.strokeStyle = line; g.stroke();
      g.beginPath();
      g.ellipse(px * 0.18, 0, px * 0.06, px * 0.028, 0, 0, Math.PI * 2);
      g.fillStyle = line; g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, px * 0.04, 0, Math.PI * 2); g.fillStyle = line; g.fill();
    g.restore();
  };
  for (const [x, y] of [[0, 0], [px, 0], [0, px], [px, px], [px / 2, px / 2]]) drawCell(x, y);
  // titik isen-isen di sela kelopak
  g.fillStyle = petal;
  for (const [x, y] of [[px / 2, 0], [0, px / 2], [px, px / 2], [px / 2, px]]) {
    g.beginPath(); g.arc(x, y, px * 0.025, 0, Math.PI * 2); g.fill();
  }
  return g.getImageData(0, 0, px, px);
}

/** Ubin rajut: rusuk vertikal + kepang (cable) tiap beberapa rusuk. */
function knitTile(px, base) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, px, px);
  const rib = px / 8;
  for (let i = 0; i < 8; i++) {
    const x = i * rib;
    const grd = g.createLinearGradient(x, 0, x + rib, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.16)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    grd.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = grd; g.fillRect(x, 0, rib, px);
  }
  // kepang di tengah ubin
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = Math.max(1.5, px * 0.035);
  for (let y = -px / 4; y < px; y += px / 2) {
    g.beginPath();
    g.moveTo(px * 0.38, y); g.bezierCurveTo(px * 0.38, y + px * 0.2, px * 0.62, y + px * 0.3, px * 0.62, y + px * 0.5);
    g.moveTo(px * 0.62, y); g.bezierCurveTo(px * 0.62, y + px * 0.2, px * 0.38, y + px * 0.3, px * 0.38, y + px * 0.5);
    g.stroke();
  }
  return g.getImageData(0, 0, px, px);
}

/**
 * Ganti kain di dalam kotak dengan motif, mempertahankan bayangan asli.
 * Piksel dikelompokkan terang/gelap (lengan putih vs badan biru tua jaket varsity)
 * dan tiap kelompok dinormalkan ke kecerahan rata-ratanya → lipatan tetap terbaca,
 * garis-garis varsity melebur ke motif.
 */
function patternRect(c, w, h, rect, tile, opt = {}) {
  const x0 = Math.floor(rect[0] * w), y0 = Math.floor(rect[1] * h);
  const x1 = Math.ceil(rect[2] * w), y1 = Math.ceil(rect[3] * h);
  const img = c.getImageData(x0, y0, x1 - x0, y1 - y0);
  const d = img.data, iw = x1 - x0, tw = tile.width, td = tile.data;
  const flat = opt.flat ? opt.flat.map((v, i) => Math.floor(v * (i % 2 ? h : w))) : null;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i + 3] < 8) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const px = x0 + (p % iw), py = y0 + Math.floor(p / iw);
    const inFlat = flat && px >= flat[0] && px < flat[2] && py >= flat[1] && py < flat[3];
    let f;
    if (inFlat) f = 1;
    else if (opt.fabric && !opt.fabric(r, g, b, lum, sat)) continue;
    else f = lum >= 120 ? clamp(lum / 212, opt.floor || 0.42, 1.12) : clamp(lum / (opt.darkRef || 46), opt.floor || 0.42, 1.18);
    if (opt.lift) f = Math.min(1.2, f * opt.lift);
    const t = ((py % tw) * tw + (px % tw)) * 4;
    d[i] = Math.min(255, td[t] * f);
    d[i + 1] = Math.min(255, td[t + 1] * f);
    d[i + 2] = Math.min(255, td[t + 2] * f);
  }
  c.putImageData(img, x0, y0);
}

// kain atasan hitam: gelap & tidak jenuh (kulit di sekitarnya terang/jingga → dilewati)
const DARK_FABRIC = (r, g, b, lum, sat) => lum < 92 && sat < 46;

const VARIANTS = {
  // cerah: jaket → kemeja batik kawung cokelat soga
  batik: (c, w, h, shade) => {
    patternRect(c, w, h, JACKET_RECT, kawungTile(Math.round(w * 0.034), '#5b4030', '#b49c78', '#2c1f17'));
  },
  // hujan: jaket → kardigan rajut krem redup; atasan hitam → batik indigo
  // (bayangan yang "tercetak" di tekstur jaket varsity sangat pekat → untuk rajut krem diberi
  //  batas bawah, dan tekstur bayangan MToon diangkat sedikit, agar tidak jadi zaitun gelap)
  kardigan: (c, w, h, shade) => {
    patternRect(c, w, h, JACKET_RECT, knitTile(Math.round(w * 0.03), '#a89a84'), { lift: shade ? 1.3 : 1, floor: 0.74 });
    patternRect(c, w, h, TOP_RECT, kawungTile(Math.round(w * 0.026), '#3b3f58', '#a99a80', '#1f2132'),
      { fabric: DARK_FABRIC, darkRef: 34, flat: PRINT_RECT });
  },
};

// ── Mika ────────────────────────────────────────────────────────
let _slots = null;                 // [{ mat, key, orig }]
const _cache = new Map();          // varian → Map(tekstur asli → tekstur varian)
let _current = 'asli', _wanted = 'batik', _built = 0;

/** Dipanggil npc.js setelah model Mika dimuat. */
export function initMikaUniform(vrm) {
  _slots = [];
  vrm.scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !ATLAS_MAT.test(m.name || '')) continue;
      for (const key of ['map', 'shadeMultiplyTexture']) {
        const t = m[key];
        if (t && t.image && t.image.width >= 1024) _slots.push({ mat: m, key, orig: t });
      }
    }
  });
  _current = 'asli';
  applyMikaUniform();
}

function buildVariant(name) {
  const map = new Map(), sources = new Map();
  // sumber yang hanya dipakai sebagai tekstur bayangan (shadeMultiplyTexture)
  const shadeOnly = new Set(_slots.filter(s => s.key === 'shadeMultiplyTexture').map(s => s.orig.source));
  for (const s of _slots) if (s.key === 'map') shadeOnly.delete(s.orig.source);
  for (const s of _slots) {
    if (map.has(s.orig)) continue;
    let ns = sources.get(s.orig.source);
    if (!ns) {
      const src = s.orig.source.data, w = src.width, h = src.height;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.drawImage(src, 0, 0);
      VARIANTS[name](c, w, h, shadeOnly.has(s.orig.source));
      ns = new THREE.Source(cv);
      sources.set(s.orig.source, ns);
      _built++;
    }
    const t = s.orig.clone();
    t.source = ns;
    t.needsUpdate = true;
    map.set(s.orig, t);
  }
  return map;
}

/** Varian yang diinginkan cerita sekarang (hujan → kardigan). */
export function setMikaWeatherOutfit(rainy) {
  _wanted = rainy ? 'kardigan' : 'batik';
  applyMikaUniform();
}

function applyMikaUniform() {
  if (!_slots) return;
  const v = getSettings().mikaOutfit === 'asli' ? 'asli' : _wanted;
  if (v === _current) return;
  let map = null;
  if (v !== 'asli') {
    try {
      map = _cache.get(v);
      if (!map) { map = buildVariant(v); _cache.set(v, map); }
    } catch (e) { console.warn('uniform', e); map = null; }
  }
  for (const s of _slots) s.mat[s.key] = (map && map.get(s.orig)) || s.orig;
  _current = map ? v : 'asli';
}
onSettingsChange(key => { if (key === 'mikaOutfit') applyMikaUniform(); });

export function getMikaUniform() {
  return { current: _current, wanted: _wanted, slots: _slots ? _slots.length : 0, built: _built, setting: getSettings().mikaOutfit };
}
