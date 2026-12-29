// Regresi visual: enam sudut pandang tetap dibandingkan dengan gambar acuan
// ─────────────────────────────────────────────────────────────────────────────
// Acuan disimpan di tests/visual-baseline/*.png. Bila acuan belum ada, suite ini
// MEMBUATNYA (lulus dengan catatan); jalankan ulang untuk membandingkan.
//   UPDATE_VISUAL=1 npm test -- regresi   → timpa semua acuan (setelah perubahan tampilan yang disengaja)
// Perbandingan di browser (tanpa pustaka tambahan): HUD/teks disembunyikan, gambar
// diperkecil ke 192×108 (detail kecil yang beranimasi — kipas, napas, partikel —
// teredam), lalu dihitung porsi piksel yang berbeda > 40/255 dan beda rata-rata.
// Acuan bergantung pada GPU/driver: buat ulang acuan di mesin yang dipakai menguji.
// Saat gagal (atau dengan VISUAL_SAVE=1): gambar sekarang & peta beda (merah) disimpan
// di tests/screenshots/visual/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE_DIR = path.resolve(here, '..', 'visual-baseline');
const FAIL_DIR = path.resolve(here, '..', 'screenshots', 'visual');
const UPDATE = !!process.env.UPDATE_VISUAL;
const SAVE_ALL = !!process.env.VISUAL_SAVE;   // VISUAL_SAVE=1 → simpan gambar & peta beda walau lulus
// Derau antar-jalankan di mesin yang sama ±0–0,5% / rata-rata ±0–2,5. Uji kepekaan: Mika
// berpakaian asli vs acuan seragam Kamis → 4,5% piksel / rata-rata 8,3 (gagal, benar). Batas dipilih agar
// perubahan setempat yang nyata (mis. tekstur seragam Mika hilang) tetap tertangkap.
const MAX_BAD = 0.015;   // ≤ 1,5% piksel boleh berbeda jauh (kelas: penanda catatan berdenyut ±0,5%)
const MAX_MEAN = 5;      // beda rata-rata ≤ 5/255 (bidikan dekat Mika: napas/goyang idle ±2,5)

const SETTINGS = { graphics: 'sedang', autoGraphics: false, renderScale: 1, headBob: false, showGuide: false, showFps: false };
const VIEWPORT = { width: 960, height: 540, deviceScaleFactor: 1 };

/** Tangkap kanvas saja: semua elemen DOM lain disembunyikan sementara. */
async function capture(p) {
  await p.page.addStyleTag({ content: '*{visibility:hidden!important} canvas{visibility:visible!important}' });
  await p.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const b64 = await p.page.screenshot({ encoding: 'base64' });
  await p.page.evaluate(() => { const s = [...document.querySelectorAll('style')].pop(); if (s && s.textContent.startsWith('*{visibility:hidden')) s.remove(); });
  return b64;
}

async function compare(p, cur, base) {
  return p.page.evaluate(async (a, b) => {
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + src; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const W = 192, H = 108;
    const px = img => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, W, H);
      return g.getImageData(0, 0, W, H).data;
    };
    const da = px(ia), db = px(ib);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const og = out.getContext('2d'), od = og.createImageData(W, H);
    let bad = 0, sum = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      sum += d; if (d > 40) bad++;
      od.data[i] = d > 40 ? 255 : Math.min(255, d * 4); od.data[i + 1] = 0; od.data[i + 2] = 0; od.data[i + 3] = 255;
    }
    og.putImageData(od, 0, 0);
    return { bad: bad / (W * H), mean: sum / (W * H), heat: out.toDataURL('image/png').split(',')[1] };
  }, cur, base);
}

async function check(t, p, name, clock = null) {
  // Cerita: jam terus berjalan → cahaya matahari bergeser sesuai lamanya halaman dimuat.
  // Dikunci ke awal menit yang sama sebelum menangkap.
  if (clock != null) { await p.eval(c => __game.setClock(c), clock); await sleep(250); }
  // Siswa VRM (napas, kedip, rambut, gitar) dibekukan pada pose baku selama penangkapan
  await p.eval(() => __game.freezeStudents(true));
  const cur = await capture(p);
  await p.eval(() => __game.freezeStudents(false));
  const file = path.join(BASE_DIR, name + '.png');
  if (UPDATE || !fs.existsSync(file)) {
    fs.mkdirSync(BASE_DIR, { recursive: true });
    fs.writeFileSync(file, Buffer.from(cur, 'base64'));
    t.expect(true, `${name}: acuan ${UPDATE ? 'diperbarui' : 'dibuat'} (${path.relative(process.cwd(), file)})`);
    return;
  }
  const r = await compare(p, cur, fs.readFileSync(file).toString('base64'));
  const ok = r.bad <= MAX_BAD && r.mean <= MAX_MEAN;
  if (!ok || SAVE_ALL) {
    fs.mkdirSync(FAIL_DIR, { recursive: true });
    fs.writeFileSync(path.join(FAIL_DIR, name + '-sekarang.png'), Buffer.from(cur, 'base64'));
    fs.writeFileSync(path.join(FAIL_DIR, name + '-beda.png'), Buffer.from(r.heat, 'base64'));
  }
  t.expect(ok, `${name}: ${(r.bad * 100).toFixed(2)}% piksel berbeda (batas ${(MAX_BAD * 100).toFixed(1)}%), beda rata-rata ${r.mean.toFixed(2)} (batas ${MAX_MEAN})`);
}

/** Pindah & arahkan kamera, tunggu cahaya/LOD tenang. */
async function view(p, x, z, lx, ly, lz, wait = 1200) {
  await p.eval((x, z, lx, ly, lz) => { __game.teleport(x, z); __game.lookAt(lx, ly, lz); }, x, z, lx, ly, lz);
  await sleep(wait);
  await p.eval((lx, ly, lz) => __game.lookAt(lx, ly, lz), lx, ly, lz);
}

export default async function (t) {
  // ── Cerita: kelas, Mika berseragam Kamis, lorong, kantin ──
  {
    const p = await t.open({ viewport: VIEWPORT, seed: { settings: SETTINGS } });
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await p.waitFor('__game.mikaUniform && __game.mikaUniform.current === "batik"', 20000).catch(() => null);
    // Siswa XI-A & XI-C (avatar VRoid) dimuat bertahap setelah Mika & Cuking — tunggu sampai lengkap
    await p.waitFor('__game.students.enabled && __game.students.pending === 0 && __game.students["XI-C"].loaded === 5', 90000);
    await sleep(1500);
    await p.eval(() => __game.freezeFans(true));   // baling-baling kipas diam di sudut 0
    await view(p, 0.8, 3.2, 0, 1.5, -7);
    await p.eval(() => __game.freezeMika(true));   // Mika duduk di mejanya: napas & menoleh dibekukan
    await check(t, p, 'kelas-xi-b', 815);
    await p.eval(() => __game.freezeMika(false));
    await p.eval(async () => {
      const m = await import('/src/npc.js');
      const pl = await import('/src/player.js');
      m.placeMikaStanding(-3.8, 26, 0);
      m.setMikaExpression('netral');
      pl.setFovOverride(22);                     // Mika memenuhi bingkai → perubahan seragam terlihat
    });
    await view(p, -3.8, 23.4, -3.8, 1.0, 26, 900);
    await p.waitFor('Math.abs(__game.camera.fov - 22) < 0.05', 20000); // zoom selesai (lama saat FPS rendah)
    await p.eval(() => __game.freezeMika(true)); // pose baku: napas/kedip/menoleh tidak mengacak hasil
    await sleep(200);
    await check(t, p, 'mika-seragam-kamis', 815);
    await p.eval(async () => { __game.freezeMika(false); (await import('/src/player.js')).setFovOverride(null); });
    await p.waitFor('Math.abs(__game.camera.fov - 60) < 0.05', 20000);
    await view(p, -3.8, 9, -3.8, 1.5, 30);
    await check(t, p, 'lorong', 815);
    await view(p, 3, 37, 5, 1.2, 45);
    await check(t, p, 'kantin', 815);
    t.expect(p.realErrors().length === 0, `tanpa error konsol (${p.realErrors().slice(0, 2).join(' | ')})`);
    await p.close();
  }
  // ── Jalan-jalan Sore: halaman sekolah ──
  {
    const p = await t.open({ viewport: VIEWPORT, seed: { settings: SETTINGS, endings: { BEST: 1 }, playCount: 1 } });
    await p.page.click('#btn-freeroam');
    await p.page.waitForSelector('#intro-btn', { visible: true, timeout: 90000 });
    await sleep(600);
    await p.page.click('#intro-btn');
    await sleep(1500);
    await p.ensureLock();
    await p.waitFor('__game.state === "JALAN_JALAN"', 15000);
    await sleep(1500);
    await view(p, 18, -4.6, -5, 1.6, 20, 1500);
    await check(t, p, 'halaman-lapangan');
    await view(p, -1, -16, -1, 2, -7, 1500);
    await check(t, p, 'halaman-depan');
    t.expect(p.realErrors().length === 0, `halaman: tanpa error konsol (${p.realErrors().slice(0, 2).join(' | ')})`);
    await p.close();
  }
}
