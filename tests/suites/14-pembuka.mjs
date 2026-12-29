// Layar pembuka & susunan HUD bawah: latar 3D judul tidak menyentuh pemain, Mika kembali ke
// bangkunya, satu tombol utama, tidak ada yang bertumpuk di berbagai ukuran layar, dan prompt
// interaksi berada di bawah tengah (bukan di tengah layar).
import { sleep } from '../lib.mjs';

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};
const SIZES = [[1920, 1080], [1366, 640], [1024, 768], [844, 390], [1280, 720]];

/** Pasangan elemen yang bertumpuk atau keluar layar (kotak teks sesungguhnya, bukan kotak blok). */
const collisions = (p, selectors) => p.page.evaluate(sels => {
  const boxes = [], bad = [];
  for (const s of sels) for (const e of document.querySelectorAll(s)) {
    let r = e.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
    if (/^(P|DIV|H1)$/.test(e.tagName) && !e.classList.contains('toast')) { const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect(); }
    const n = e.id || e.className || e.tagName, tol = e.tagName === 'H1' ? 5 : 1; // H1: ruang kosong di atas/bawah huruf
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${n} keluar layar`);
    for (const b of boxes) {
      const x = Math.min(r.right, b.r.right) - Math.max(r.left, b.r.left), y = Math.min(r.bottom, b.r.bottom) - Math.max(r.top, b.r.top);
      if (x > 1 && y > Math.max(tol, b.tol)) bad.push(`${b.n} × ${n}`);
    }
    boxes.push({ n, r, tol });
  }
  return { count: boxes.length, bad };
}, selectors);
const TITLE = ['#title-screen h1', '.ts-tag', '#title-screen .subtitle', '#ngplus-note', '#title-screen button', '#title-screen .credits'];
const HUD = ['#ip-inner', '#toasts .toast', '#controls-hint', '#hud-heart', '#hud-hint', '#compass', '#hud-clock', '#phone-btn'];

export default async function (t) {
  // ═══ Judul dengan menu terlengkap (checkpoint + semua mode terbuka) ═══
  {
    const cp = { id: 'B3', label: 'Babak 3 — Ujung Lorong', state: { memories: [] }, world: {}, clock: 860 };
    const p = await t.open({ seed: { endings: { BEST: 1, A: 1, B: 1, S: 1 }, playCount: 4, checkpoint: cp, chapterSaves: { B3: cp } } });
    t.expect(await p.waitFor('document.body.classList.contains("scene-ready")', 30000), 'latar 3D layar judul terbuka setelah aset siap');
    await sleep(1800);
    for (const [w, h] of SIZES) {
      await p.page.setViewport({ width: w, height: h });
      await sleep(200);
      const c = await collisions(p, TITLE);
      t.expect(c.count === 13 && !c.bad.length, `judul ${w}×${h}: ${c.count} elemen, tidak ada yang bertumpuk/keluar layar${c.bad.length ? ' — ' + c.bad.join(', ') : ''}`);
    }
    const main = await p.g('[...document.querySelectorAll("#title-screen .menu-btn.primary")].filter(b => b.offsetWidth).map(b => b.id)');
    t.expect(main.length === 1 && main[0] === 'btn-continue', `hanya satu tombol utama: ${main}`);
    noErrors(t, p);
    await p.page.close();
  }

  // ═══ Kamera judul tidak menyentuh pemain; Mika kembali ke bangku ═══
  {
    const p = await t.open();
    await p.waitFor('__game.opening.on && __game.opening.mikaAtWindow', 30000);
    await sleep(600);
    const a = await p.g('({ pl: __game.player, cam: __game.view.cam, fov: __game.camera.fov, title: __game.opening.cam, mika: __game.mika, hud: getComputedStyle(document.getElementById("hud")).visibility })');
    t.expect(a.mika.pose === 'standing' && a.mika.x > 3.5, 'layar judul: Mika berdiri di dekat jendela');
    t.expect(a.pl.x === 0 && a.pl.z === 1 && Math.abs(a.cam[0]) < 0.01 && Math.abs(a.cam[2] - 1) < 0.01 && a.fov === 60 && a.title[0] < -2,
      `kamera pemain tidak ikut berpindah (pemain ${a.cam}, judul ${a.title})`);
    t.expect(a.hud === 'hidden', 'HUD permainan tersembunyi di layar pembuka');
    const act = await p.g('__game.rooms');
    t.expect(act['XI-A'] === true && act['XI-E'] !== true, `jam layar judul tidak mengubah jadwal kelas (XI-A ${act['XI-A']}, XI-E ${act['XI-E']})`);

    await p.startNew();
    const b = await p.g('({ on: __game.opening.on, mika: __game.mika, hud: getComputedStyle(document.getElementById("hud")).visibility })');
    t.expect(!b.on && b.mika.pose === 'sitting' && b.mika.z < -3 && b.hud === 'visible', 'cerita mulai: Mika di bangkunya, HUD tampil');
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 15000);
    await p.waitFor('!__game.opening.gliding', 5000);
    const c = await p.g('({ cam: __game.view.cam, fov: __game.camera.fov, pl: __game.player })');
    t.expect(Math.hypot(c.cam[0] - c.pl.x, c.cam[2] - c.pl.z) < 0.05 && c.fov === 60, `kamera kembali tepat di mata Cuking (${c.cam})`);

    // ── Prompt interaksi: bawah tengah, bebas dari HUD lain ──
    await p.ensureLock();
    await p.eval(() => { const g = __game; g.setSetting('view', 'fp'); g.teleport(-0.4, 1.0); g.lookAt(-0.92, 0.9, 0.46); });
    t.expect(await p.waitInteraction(), 'prompt muncul di dekat catatan');
    for (const [w, h] of SIZES) {
      await p.page.setViewport({ width: w, height: h });
      await sleep(350);
      const r = await p.g('(() => { const b = document.getElementById("ip-inner").getBoundingClientRect(); return { mid: (b.left + b.right) / 2 - innerWidth / 2, gap: innerHeight - b.bottom, top: b.top / innerHeight }; })()');
      t.expect(Math.abs(r.mid) < 1 && r.top > 0.75 && r.gap >= 28 && r.gap <= 90, `prompt ${w}×${h}: di bawah tengah, ${Math.round(r.gap)}px dari tepi`);
      const o = await collisions(p, HUD);
      t.expect(o.count >= 6 && !o.bad.length, `HUD ${w}×${h}: ${o.count} elemen tidak bertumpuk${o.bad.length ? ' — ' + o.bad.join(', ') : ''}`);
    }
    noErrors(t, p);
    await p.page.close();
  }

  // ═══ Lewati cutscene secepat mungkin: layar loading yang memudar tidak menelan klik ═══
  {
    const p = await t.open();
    await p.page.click('#btn-start');
    await p.page.waitForFunction(() => getComputedStyle(document.getElementById('cutscene')).display === 'flex', { timeout: 90000, polling: 'raf' });
    await p.page.click('#cutscene-skip');
    t.expect(await p.waitFor('!!document.getElementById("intro-btn")', 6000), 'klik "lewati" tepat saat cutscene muncul langsung berlaku');
    noErrors(t, p);
    await p.page.close();
  }

  // ═══ Cerita menempatkan Mika sendiri (checkpoint) → tidak ditimpa oleh layar judul ═══
  {
    const p = await t.open({ seed: { playCount: 1, trueEnd: 'lepas', endings: { A: 1 } } });
    await p.waitFor('document.body.classList.contains("scene-ready")', 30000);
    t.expect(await p.g('!__game.opening.mikaAtWindow'), 'setelah "Lepaskan": Mika tidak ada di layar judul');
    noErrors(t, p);
    await p.page.close();
  }
}
