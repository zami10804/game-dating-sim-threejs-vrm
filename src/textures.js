// src/textures.js — Tekstur buatan kode (canvas), tanpa file gambar
// ─────────────────────────────────────────────────────────────────────────────
// Semua tekstur di-cache: dipanggil berkali-kali tetap satu tekstur di GPU.
// Acak memakai PRNG ber-seed → tampilan sama setiap kali game dibuka.
import * as THREE from 'three';
import { L } from './i18n.js';

const cache = new Map();

/** PRNG kecil (mulberry32) — hasil tetap untuk seed yang sama. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Buat (atau ambil dari cache) tekstur canvas. */
export function canvasTexture(key, w, h, draw, opts = {}) {
  if (key && cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.anisotropy || 4;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (key) cache.set(key, tex);
  return tex;
}

// ── Kayu (daun meja) ──────────────────────────────────────────────
export function woodTexture() {
  return canvasTexture('wood', 512, 256, (c, w, h) => {
    const r = rng(7);
    c.fillStyle = '#6b4528'; c.fillRect(0, 0, w, h);
    // Serat memanjang: garis bergelombang dengan warna sedikit berbeda
    for (let i = 0; i < 90; i++) {
      const y0 = r() * h, amp = 2 + r() * 6, freq = 0.004 + r() * 0.01, ph = r() * 6;
      const light = r() < 0.5;
      c.strokeStyle = light ? `rgba(160,110,70,${0.12 + r() * 0.18})` : `rgba(40,22,10,${0.12 + r() * 0.2})`;
      c.lineWidth = 0.6 + r() * 2.2;
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.25;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    // Mata kayu
    for (let k = 0; k < 3; k++) {
      const x = 60 + r() * (w - 120), y = 30 + r() * (h - 60);
      for (let i = 6; i > 0; i--) {
        c.strokeStyle = `rgba(45,25,12,${0.1 + i * 0.03})`;
        c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(x, y, i * 5, i * 2, 0, 0, Math.PI * 2); c.stroke();
      }
    }
    // Lapisan pernis mengilap tipis
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,230,200,.06)'); g.addColorStop(1, 'rgba(0,0,0,.08)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

// ── Lantai keramik kelas (40 × 40 cm, krem) ───────────────────────
/** Satu tekstur berisi 4×4 keramik (1,6 m) — warna tiap keping sedikit berbeda. */
export function ceramicTexture(repeatX, repeatY, key = 'ceramic', base = [232, 226, 212]) {
  const tex = canvasTexture(key, 512, 512, (c, w) => {
    const r = rng(11);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = (r() - 0.5) * 10;
      c.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v - 2})`;
      c.fillRect(i * s, j * s, s, s);
      // Bintik halus (motif teraso kecil)
      for (let k = 0; k < 140; k++) {
        const d = r();
        c.fillStyle = d < 0.5 ? 'rgba(120,110,95,.18)' : 'rgba(255,255,255,.25)';
        c.fillRect(i * s + r() * s, j * s + r() * s, 1 + r() * 1.6, 1 + r() * 1.6);
      }
      // Kilau lembut
      const g = c.createLinearGradient(i * s, j * s, i * s + s, j * s + s);
      g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.05)');
      c.fillStyle = g; c.fillRect(i * s, j * s, s, s);
    }
    // Nat
    c.strokeStyle = 'rgba(95,88,78,.55)'; c.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, w); c.stroke();
      c.beginPath(); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke();
    }
  }, { repeat: [repeatX, repeatY], anisotropy: 8 });
  return tex;
}

// ── Plafon: panel gipsum 1,2 m dengan nat (satu tekstur = 2×2 panel) ──
export function ceilingTexture(width, depth, key) {
  return canvasTexture('ceiling-' + key, 256, 256, (c, w) => {
    const r = rng(41), s = w / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const v = 238 + (r() - 0.5) * 9;
      c.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
      c.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 160; k++) { // pori halus
        c.fillStyle = r() < 0.5 ? 'rgba(120,116,106,.10)' : 'rgba(255,255,255,.16)';
        c.fillRect(i * s + r() * s, j * s + r() * s, 1.5, 1.5);
      }
      // nat gelap + sisi panel yang menangkap cahaya
      c.strokeStyle = 'rgba(92,88,80,.6)'; c.lineWidth = 3; c.strokeRect(i * s, j * s, s, s);
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.strokeRect(i * s + 3, j * s + 3, s - 6, s - 6);
    }
  }, { repeat: [width / 2.4, depth / 2.4], anisotropy: 8 });
}

// ── Lantai lorong (teraso abu-abu, keping 60 cm, berselang) ───────
export function terrazzoTexture(repeatX, repeatY) {
  return canvasTexture('terrazzo', 512, 512, (c, w) => {
    const r = rng(23);
    const s = w / 2;
    const tones = [[114, 112, 108], [96, 94, 91]];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const t = tones[(i + j) % 2];
      c.fillStyle = `rgb(${t[0]},${t[1]},${t[2]})`;
      c.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 900; k++) {
        const d = r();
        c.fillStyle = d < 0.4 ? 'rgba(230,225,215,.35)' : d < 0.75 ? 'rgba(40,38,36,.35)' : 'rgba(170,140,110,.3)';
        const sz = 1 + r() * 3;
        c.fillRect(i * s + r() * s, j * s + r() * s, sz, sz * (0.6 + r() * 0.8));
      }
    }
    c.strokeStyle = 'rgba(40,38,36,.6)'; c.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, w); c.stroke();
      c.beginPath(); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke();
    }
  }, { repeat: [repeatX, repeatY], anisotropy: 8 });
}

// ── Papan nama kelas di atas pintu ────────────────────────────────
export function classPlateTexture(name) {
  return canvasTexture('plate_' + name, 256, 96, (c, w, h) => {
    c.fillStyle = '#20406b'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9edf5'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 50px "Segoe UI", sans-serif';
    c.fillText(name, w / 2, h / 2 + 3);
  });
}

// ── Poster dinding ────────────────────────────────────────────────
const POSTERS = {
  bersih: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2e8b57'); g.addColorStop(1, '#1d5e3a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.textAlign = 'center';
    c.font = 'bold 40px "Segoe UI", sans-serif'; c.fillText(L('JAGALAH', 'KEEP OUR'), w / 2, 70);
    c.fillText(L('KEBERSIHAN', 'SCHOOL CLEAN'), w / 2, 118);
    c.font = '90px serif'; c.fillText('🗑️', w / 2, 240);
    c.font = '22px "Segoe UI", sans-serif';
    c.fillText(L('Buang sampah pada tempatnya', 'Use the bins, please'), w / 2, 300);
    c.fillText(L('— OSIS —', '— Student Council —'), w / 2, 340);
  },
  pensi: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#3b1f6b'); g.addColorStop(1, '#c2185b');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; c.fillRect(r() * w, r() * h * 0.5, 2, 2); }
    c.fillStyle = '#ffd166'; c.textAlign = 'center';
    c.font = 'bold 66px "Segoe UI", sans-serif'; c.fillText('PENSI', w / 2, 110);
    c.font = 'bold 42px "Segoe UI", sans-serif'; c.fillStyle = '#fff'; c.fillText('2026', w / 2, 160);
    c.font = '70px serif'; c.fillText('🎸🎤', w / 2, 255);
    c.font = '22px "Segoe UI", sans-serif'; c.fillStyle = '#ffe6f3';
    c.fillText(L('Malam puncak · Aula sekolah', 'Grand night · School hall'), w / 2, 310);
    c.fillText(L('Sabtu, 19.00 WIB', 'Saturday, 7 PM'), w / 2, 342);
  },
  baca: (c, w, h) => {
    c.fillStyle = '#fff4d6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e07a2e'; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26);
    c.fillStyle = '#7a3e12'; c.textAlign = 'center';
    c.font = 'bold 42px "Segoe UI", sans-serif'; c.fillText(L('AYO MEMBACA', "LET'S READ"), w / 2, 84);
    c.font = '96px serif'; c.fillText('📚', w / 2, 210);
    c.font = 'bold 26px "Segoe UI", sans-serif';
    c.fillText(L('15 menit sehari', '15 minutes a day'), w / 2, 280);
    c.font = '20px "Segoe UI", sans-serif';
    c.fillText(L('Perpustakaan buka 07.00–15.00', 'Library open 7 AM–3 PM'), w / 2, 320);
  },
  lari: (c, w, h) => {
    c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d62828'; c.lineWidth = 16;
    c.beginPath(); c.arc(w / 2, 150, 92, 0, Math.PI * 2); c.stroke();
    c.font = '100px serif'; c.textAlign = 'center'; c.fillText('🏃', w / 2, 186);
    c.beginPath(); c.moveTo(w / 2 - 64, 86); c.lineTo(w / 2 + 64, 214); c.stroke();
    c.fillStyle = '#d62828'; c.font = 'bold 30px "Segoe UI", sans-serif';
    c.fillText(L('DILARANG BERLARI', 'NO RUNNING'), w / 2, 296);
    c.fillStyle = '#444'; c.font = '20px "Segoe UI", sans-serif';
    c.fillText(L('di lorong sekolah', 'in the hallway'), w / 2, 330);
    c.font = 'italic 17px "Segoe UI", sans-serif'; c.fillStyle = '#999';
    c.fillText(L('(kecuali dikejar waktu)', '(unless you are late)'), w / 2, 358);
  },
  kantin: (c, w, h) => {
    c.fillStyle = '#1f3a2c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a227'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffe9a8'; c.textAlign = 'center';
    c.font = 'bold 46px "Segoe UI", sans-serif'; c.fillText(L('KANTIN', 'CANTEEN'), w / 2, 92);
    c.font = 'bold 90px "Segoe UI", sans-serif'; c.fillText('→', w / 2, 200);
    c.font = '24px "Segoe UI", sans-serif'; c.fillStyle = '#f4f1ea';
    c.fillText(L('Es teh 3rb · Gorengan 1rb', 'Iced tea 3k · Fritters 1k'), w / 2, 290);
  },
};
export function posterTexture(id) {
  return canvasTexture('poster_' + id, 300, 380, POSTERS[id]);
}

// ── Mading (papan gabus + kertas tertempel) ──────────────────────
export function corkboardTexture() {
  return canvasTexture('mading', 768, 512, (c, w, h) => {
    const r = rng(31);
    c.fillStyle = '#b5834f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(90,55,25,.25)' : 'rgba(230,190,140,.22)';
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    c.strokeStyle = '#6b4526'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = '#f4f1ea'; c.font = 'bold 30px "Segoe UI", sans-serif'; c.textAlign = 'center';
    c.fillStyle = '#20406b'; c.fillRect(w / 2 - 170, 26, 340, 46);
    c.fillStyle = '#fff'; c.fillText(L('MADING SEKOLAH', 'SCHOOL NOTICE BOARD'), w / 2, 60);
    const notes = [
      { x: 40,  y: 96,  w: 220, h: 170, bg: '#fffdf4', rot: -0.04, t: [L('PENGUMUMAN', 'NOTICE'), L('Libur kenaikan kelas', 'Summer break'), L('21 Juni – 14 Juli', 'June 21 – July 14'), L('Rapor dibagikan Sabtu', 'Report cards: Saturday')] },
      { x: 285, y: 92,  w: 200, h: 150, bg: '#ffe0ef', rot: 0.05, t: [L('LOMBA 17-an', 'INDEPENDENCE DAY'), L('Balap karung', 'Sack race'), L('Tarik tambang', 'Tug of war'), L('Daftar ke OSIS!', 'Sign up at OSIS!')] },
      { x: 510, y: 100, w: 210, h: 160, bg: '#e3f2ff', rot: -0.03, t: [L('DICARI', 'LOST & FOUND'), L('Kunci motor', 'Motorbike key'), L('gantungan kucing pink', 'pink cat keychain'), L('hub. XI-B', 'ask class XI-B')] },
      { x: 60,  y: 300, w: 250, h: 170, bg: '#fff6c9', rot: 0.03, t: [L('JADWAL PIKET', 'CLEANING ROTA'), L('Senin: Ani, Budi', 'Mon: Ani, Budi'), L('Kamis: Cuking, Mika', 'Thu: Cuking, Mika'), L('Jumat: Dewi, Eko', 'Fri: Dewi, Eko')] },
    ];
    for (const n of notes) {
      c.save();
      c.translate(n.x + n.w / 2, n.y + n.h / 2); c.rotate(n.rot);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-n.w / 2 + 5, -n.h / 2 + 6, n.w, n.h);
      c.fillStyle = n.bg; c.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
      c.fillStyle = '#c2185b'; c.font = 'bold 24px "Segoe UI", sans-serif'; c.textAlign = 'center';
      c.fillText(n.t[0], 0, -n.h / 2 + 36);
      c.fillStyle = '#333'; c.font = '19px "Segoe UI", sans-serif';
      for (let i = 1; i < n.t.length; i++) c.fillText(n.t[i], 0, -n.h / 2 + 40 + i * 32);
      c.fillStyle = ['#e63946', '#2a9d8f', '#f4a261'][Math.floor(r() * 3)];
      c.beginPath(); c.arc(0, -n.h / 2 + 8, 7, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // Foto kegiatan (polaroid)
    c.save(); c.translate(560, 380); c.rotate(-0.08);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-86, -76, 180, 160);
    c.fillStyle = '#fff'; c.fillRect(-90, -80, 180, 160);
    const g = c.createLinearGradient(0, -70, 0, 40); g.addColorStop(0, '#8ecae6'); g.addColorStop(1, '#fefae0');
    c.fillStyle = g; c.fillRect(-80, -70, 160, 110);
    c.fillStyle = '#5a8f3c'; c.fillRect(-80, 10, 160, 30);
    c.fillStyle = '#2b2440';
    for (const px of [-40, -12, 16, 44]) { c.beginPath(); c.arc(px, -8, 8, 0, Math.PI * 2); c.fill(); c.fillRect(px - 6, 0, 12, 20); }
    c.fillStyle = '#333'; c.font = 'italic 16px "Segoe UI", sans-serif'; c.textAlign = 'center';
    c.fillText(L('Kemah XI · April 2026', 'Year XI camp · April 2026'), 0, 66);
    c.restore();
  });
}

// ── Pintu loker (ventilasi + nomor) ───────────────────────────────
export function lockerTexture() {
  return canvasTexture('locker', 128, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#3f6e9e'); g.addColorStop(0.5, '#4f82b5'); g.addColorStop(1, '#3a6694');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
    c.fillStyle = 'rgba(10,20,35,.75)';
    for (let i = 0; i < 6; i++) c.fillRect(26, 40 + i * 14, w - 52, 6);
    for (let i = 0; i < 6; i++) c.fillRect(26, h - 120 + i * 14, w - 52, 6);
    c.fillStyle = '#c9ccd2'; c.fillRect(w - 30, h / 2 - 30, 10, 60);
    c.fillStyle = '#f4f1ea'; c.fillRect(30, 150, w - 60, 30);
    c.fillStyle = '#20406b'; c.font = 'bold 20px monospace'; c.textAlign = 'center';
    c.fillText('XI', w / 2, 172);
  });
}

// ── Kain tirai / bendera kecil — warna polos dengan lipatan ───────
export function noiseTexture(key, rgb, amount = 18) {
  return canvasTexture(key, 128, 128, (c, w, h) => {
    const r = rng(key.length * 97);
    c.fillStyle = `rgb(${rgb.join(',')})`; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = (r() - 0.5) * amount;
      c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255 * 2})`;
      c.fillRect(r() * w, r() * h, 2, 2);
    }
  }, { repeat: [1, 1] });
}

// ── Tanah luar ruangan: halaman sekolah, labirin & taman belakang ──
/** Salinan tekstur dengan pengulangan sendiri (gambarnya tetap dipakai bersama). */
function tiled(tex, repeat) {
  if (!repeat) return tex;
  const t = tex.clone();
  t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}
export function grassTexture(repeat = null) {
  return tiled(canvasTexture('ext-grass', 256, 256, (c, w, h) => {
    const r = rng(77);
    c.fillStyle = '#5f8a3a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const g = 90 + r() * 70 | 0;
      c.fillStyle = `rgba(${40 + r() * 40 | 0},${g},${20 + r() * 30 | 0},${0.35 + r() * 0.4})`;
      c.fillRect(r() * w, r() * h, 1 + r() * 2, 2 + r() * 4);
    }
  }, { repeat: [1, 1] }), repeat);
}
export function pavingTexture(repeat = null) {
  return tiled(canvasTexture('ext-paving', 256, 256, (c, w, h) => {
    c.fillStyle = '#a8a39a'; c.fillRect(0, 0, w, h);
    const r = rng(5);
    const s = 32;
    for (let y = 0; y < h; y += s / 2) for (let x = (y / (s / 2)) % 2 ? -s / 2 : 0; x < w; x += s) {
      const v = 150 + r() * 30 | 0;
      c.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      c.fillRect(x + 1, y + 1, s - 2, s / 2 - 2);
    }
  }, { repeat: [1, 1] }), repeat);
}

// ── Kalender kelas XI-B — dibalik Mika ke halaman April (petunjuk gembok) ──
const HAND = '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive';
export function calendarTexture() {
  return canvasTexture('kalender', 512, 620, (c, w, h) => {
    const r = rng(404);
    c.fillStyle = '#e9dfca'; c.fillRect(0, 0, w, h);                       // kertas krem (tidak menyilaukan)
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(120,95,60,${r() * 0.07})`; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = '#2f4a73'; c.fillRect(0, 0, w, 118);
    c.fillStyle = '#c9ced8';
    for (let x = 60; x < w; x += 56) { c.beginPath(); c.arc(x, 14, 7, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f1ece0'; c.textAlign = 'center';
    c.font = 'bold 54px "Segoe UI", sans-serif'; c.fillText(L('APRIL', 'APRIL'), w / 2, 78);
    c.font = '22px "Segoe UI", sans-serif'; c.fillText('2026', w / 2, 106);
    const days = L('Sen Sel Rab Kam Jum Sab Min', 'Mon Tue Wed Thu Fri Sat Sun').split(' ');
    const x0 = 22, cw = (w - 44) / 7, y0 = 160, rh = 66;
    c.font = 'bold 19px "Segoe UI", sans-serif';
    days.forEach((d, i) => { c.fillStyle = i === 6 ? '#b0303a' : '#3b3b4a'; c.fillText(d, x0 + cw * i + cw / 2, 146); });
    // Minggu ke-1 (1–5 April) distabilo merah muda
    c.fillStyle = 'rgba(236,110,160,.30)';
    c.fillRect(x0 + cw * 2 - 4, y0 + 6, cw * 5 + 4, rh - 12);
    c.font = '26px "Segoe UI", sans-serif';
    for (let d = 1; d <= 30; d++) {
      const idx = d + 1, col = idx % 7, row = Math.floor(idx / 7);
      c.fillStyle = col === 6 ? '#b0303a' : '#2a2a36';
      c.fillText(String(d), x0 + cw * col + cw / 2, y0 + row * rh + 42);
    }
    // Tanggal 8 dilingkari
    const cx8 = x0 + cw * 2 + cw / 2, cy8 = y0 + rh + 33;
    c.strokeStyle = '#c0284a'; c.lineWidth = 4;
    c.beginPath(); c.ellipse(cx8, cy8, 30, 25, -0.15, 0, Math.PI * 2); c.stroke();
    c.font = `22px ${HAND}`; c.fillStyle = '#b3204a'; c.textAlign = 'left';
    c.fillText(L('minggu ke-1: engklek!', 'week 1: hopscotch!'), x0 + 6, y0 - 4 + rh * 5 + 22);
    c.fillText(L('tgl 8: SOS sampai sore ♡', 'the 8th: SOS till evening ♡'), x0 + 6, y0 - 4 + rh * 5 + 56);
    c.font = `20px ${HAND}`; c.fillStyle = '#6a3a7a';
    c.fillText(L('(jangan dibalik lagi ya — M)', "(please don't flip it back — M)"), x0 + 6, h - 22);
  });
}

// ── Catatan tempel di bawah jam dinding lorong (petunjuk gembok) ──
export function stickyNoteTexture() {
  return canvasTexture('sticky_jam', 160, 160, (c, w, h) => {
    c.fillStyle = '#e3cf72'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 0, w, 18);
    c.fillStyle = '#3a2f55'; c.textAlign = 'center';
    c.font = `bold 34px ${HAND}`; c.fillText(L('jam 2', "2 o'clock"), w / 2, 76);
    c.font = `28px ${HAND}`; c.fillStyle = '#b3204a'; c.fillText('♡', w / 2, 112);
    c.font = `20px ${HAND}`; c.fillStyle = '#3a2f55'; c.fillText('— M', w / 2 + 34, 146);
  });
}
