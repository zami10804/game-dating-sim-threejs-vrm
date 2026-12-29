// Stabilitas & logika dunia: penghalang yang tidak terlihat, langkah kaki saat terhalang,
// daun pintu, Oyen pulang, Mika memberi jalan, keluar dari minigame, pesan bertumpuk,
// kotak dialog yang tidak bergeser, HUD labirin di layar sentuh, dan kegagalan WebGL.
import { sleep } from '../lib.mjs';

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};
/** Rekam nilai ekspresi tiap frame selama ms (di halaman, supaya tidak ada frame terlewat). */
const record = (p, expr, ms) => p.page.evaluate((src, dur) => new Promise(res => {
  const f = new Function('return (' + src + ')'), out = [], t0 = performance.now();
  const step = (now) => { out.push(f()); if (now - t0 < dur) requestAnimationFrame(step); else res(out); };
  requestAnimationFrame(step);
}), expr, ms);

export default async function (t) {
  // ═══ Jalan-jalan Sore: dunia bebas ═══
  {
    const w = await t.open({ seed: { endings: { BEST: 1 }, playCount: 1 } });
    await w.page.click('#btn-freeroam');
    await w.page.waitForSelector('#intro-btn', { visible: true, timeout: 90000 });
    await sleep(900);
    await w.page.click('#intro-btn');
    await w.waitFor('__game.state === "JALAN_JALAN"', 15000);
    await sleep(2500);
    await w.ensureLock();

    const ghosts = await w.g('[__game.checkCollision(-3.8, 43.5), __game.checkCollision(6.9, 43.75), __game.checkCollision(-2.25, 36.6)]');
    t.expect(ghosts.every(h => !h), `tidak ada penghalang tak terlihat (tiang akhir, kursi Rara, tempat Oyen: ${ghosts})`);

    // Daun pintu yang terbuka ke lorong menahan pemain sampai ujungnya (bukan hanya di engsel)
    const leaves = await w.eval(async () => {
      const { corridorDoors } = await import('/src/world.js');
      return corridorDoors.filter(d => d.isOpen).flatMap(d => d.leaves.map(lf => {
        const v = lf.pivot.getWorldPosition(lf.pivot.position.clone());
        return __game.checkCollision(v.x + (d.isLeft ? 0.6 : -0.6), v.z);
      }));
    });
    t.expect(leaves.length > 0 && leaves.every(Boolean), `daun pintu yang terbuka menahan pemain sampai ujungnya (${leaves.filter(Boolean).length}/${leaves.length} daun)`);
    t.expect(!(await w.g('__game.checkCollision(-3.8, 9.5)')), 'tengah lorong tetap lapang di samping daun pintu');

    // Mendorong dinding: diam di tempat, tanpa suara langkah
    await w.eval(() => { __game.teleport(0, -5.9); __game.lookAt(0, 1.5, -30); });
    await sleep(300);
    await w.eval(() => { __game.moveState.forward = true; });
    await sleep(900);
    const s0 = await w.g('JSON.stringify(__game.steps)');
    await sleep(1800);
    const s1 = await w.g('JSON.stringify(__game.steps)'), v = await w.g('__game.speed');
    await w.eval(() => { __game.moveState.forward = false; });
    t.expect(s0 === s1 && v < 0.05, `mendorong dinding: tidak ada langkah baru, kecepatan ${v.toFixed(2)}`);

    // Jam yang berhenti (sesudah tamat) tidak berdetak
    const ticking = await w.eval(async () => (await import('/src/audio.js')).isClockTicking());
    t.expect(ticking === !(await w.g('__game.daylight.clocksStopped')), 'suara detak jam mengikuti jarumnya (jam berhenti = sunyi)');

    // Konteks grafis terputus → pesan → pulih
    await w.eval(async () => {
      const s = await import('/src/scene.js');
      window.__lose = s.renderer.getContext().getExtension('WEBGL_lose_context');
      __lose.loseContext();
    });
    const lost = await w.waitFor('document.getElementById("gfx-error").classList.contains("show")', 5000);
    await w.eval(() => __lose.restoreContext());
    const back = await w.waitFor('!document.getElementById("gfx-error").classList.contains("show")', 10000);
    t.expect(lost && back, 'konteks grafis terputus: pesan tampil, lalu hilang setelah pulih');
    await w.close(); // (three.js sendiri mencatat "Context Lost" sebagai error konsol)
  }

  // ═══ Cerita: dialog, pesan, Mika, Oyen ═══
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(2000);
    await p.ensureLock();
    t.expect(await p.eval(async () => (await import('/src/audio.js')).isClockTicking()), 'permainan pertama: jam berdetak');

    // Pesan pembuka cerita selesai dulu (paling banyak dua yang tampil, sisanya antre)
    for (let quiet = 0, i = 0; quiet < 6 && i < 120; i++) { quiet = await p.g('document.querySelectorAll("#toasts .toast").length') ? 0 : quiet + 1; await sleep(200); }
    await p.eval(async () => {
      const ui = await import('/src/ui.js');
      ui.showToast('Pesan pertama', 8000); ui.showToast('Pesan kedua', 8000); ui.showToast('Pesan kedua', 8000);
    });
    await sleep(400);
    t.expect(await p.g('[...document.querySelectorAll("#toasts .toast")].filter(e => /^Pesan (pertama|kedua)$/.test(e.textContent)).length === 2'),
      'dua pesan tampil bersamaan; pesan yang sama tidak digandakan');

    // Empat pesan beruntun: paling banyak dua di layar, sisanya menyusul (tidak ada yang hilang)
    await p.waitFor('document.querySelectorAll("#toasts .toast.show").length === 0', 12000);
    await p.eval(async () => { const ui = await import('/src/ui.js'); for (const n of ['A', 'B', 'C', 'D']) ui.showToast('Antre ' + n, 2600); });
    const seen = await record(p, '[...document.querySelectorAll("#toasts .toast.show")].map(e => e.textContent).join("|")', 7000);
    const most = Math.max(...seen.map(s => (s ? s.split('|').length : 0)));
    const all = ['A', 'B', 'C', 'D'].filter(n => seen.some(s => s.includes('Antre ' + n)));
    t.expect(most === 2 && all.length === 4, `empat pesan: tampil paling banyak ${most} sekaligus, terlihat semua (${all.join('')})`);

    // Penanda tujuan memudar bila kamera sudah di dekatnya
    const fade = [];
    for (const [side, ahead] of [[0, 4], [0, 1.2], [0.85, 0.85]]) {
      await p.eval(async (side, ahead) => {
        const ui = await import('/src/ui.js'); __game.teleport(-3.8, 20); __game.lookAt(-3.8, 1.6, 30);
        await new Promise(r => setTimeout(r, 300));
        const c = __game.camera.position; ui.setObjectiveMarker(c.x + side, c.y, c.z + ahead);
      }, side, ahead);
      await sleep(500);
      fade.push(await p.eval(async () => { const m = (await import('/src/ui.js'))._objectiveMarker; return m.visible ? m.children[0].material.opacity : 0; }));
    }
    t.expect(fade[0] > 0.9 && fade[1] < 0.1 && fade[2] > 0.9,
      `penanda tujuan memudar bila ditatap dari dekat, tetap menunjuk di tepi pandangan (4 m: ${fade[0].toFixed(2)}, 1,2 m di depan: ${fade[1].toFixed(2)}, 1,2 m di samping: ${fade[2].toFixed(2)})`);
    await p.eval(async () => (await import('/src/ui.js')).clearObjectiveMarker());

    await p.eval(async () => {
      const d = await import('/src/dialog.js');
      d.startDialog([{ who: 'mika', expr: 'senang', text: 'Ini kalimat yang cukup panjang supaya pasti melewati satu baris penuh di kotak dialog, lalu turun ke baris kedua, dan kita bisa melihat apakah ada kata yang meloncat atau kotaknya membesar.' }], () => {});
    });
    await sleep(120);
    const heights = new Set(await record(p, 'Math.round(document.querySelector("#dlg .dlg-panel").offsetHeight)', 1500));
    t.expect(heights.size === 1, `tinggi kotak dialog tetap selama teks diketik (${[...heights].join(', ')} px)`);
    t.expect(await p.g('document.querySelector("#toasts").getBoundingClientRect().bottom < document.querySelector("#dlg .dlg-panel").getBoundingClientRect().top'),
      'pesan tidak tertutup kotak dialog');
    await p.playDialog();
    await p.ensureLock();

    await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2', { restore: true }); });
    await p.waitFor('!__game.pending', 15000);
    await sleep(2500);
    await p.ensureLock();

    // Mika berjalan ke arah pemain yang menghalangi: berhenti, menunggu, lalu lewat
    await p.eval(async () => {
      const n = await import('/src/npc.js');
      __game.teleport(-3.8, 14);
      __game.lookAt(-3.8, 1.4, 30);
      n.placeMikaStanding(-3.8, 18, 0);
      window.__arrived = false;
      n.walkMikaTo([{ x: -3.8, z: 11 }], { faceAt: { x: -3.8, z: 14 }, onArrive: () => {
        window.__arrived = true;
        window.__turn = []; // rekam putaran badan sejak tepat saat tiba
        const t0 = performance.now(), step = () => { __turn.push(__game.mika.rotY); if (performance.now() - t0 < 1500) requestAnimationFrame(step); else window.__turned = true; };
        step();
      } });
    });
    const path = await record(p, '__game.mika.z', 4500);
    const nearStop = path.filter(z => z > 14.5 && z < 15.1).length / path.length;
    const minZ = Math.min(...path);
    t.expect(nearStop > 0.15, `Mika berhenti di depan pemain yang menghalangi (${Math.round(nearStop * 100)}% waktu di jarak ±0.8 m)`);
    t.expect(await p.waitFor('window.__arrived', 15000), `Mika tetap sampai di tujuan (cerita tidak macet; z terendah tadi ${minZ.toFixed(2)})`);
    await p.waitFor('window.__turned', 6000);
    const turn = await p.g('window.__turn');
    const jumps = turn.slice(1).map((r, i) => Math.abs(Math.atan2(Math.sin(r - turn[i]), Math.cos(r - turn[i]))));
    const total = Math.abs(Math.atan2(Math.sin(turn[turn.length - 1] - turn[0]), Math.cos(turn[turn.length - 1] - turn[0])));
    t.expect(total > 1.5 && Math.max(...jumps) < 0.9, `Mika berputar halus menghadap tujuan (${total.toFixed(2)} rad, langkah terbesar ${Math.max(...jumps).toFixed(2)})`);

    // Oyen selesai mengikuti: berjalan pulang, tidak menghilang di depan pemain
    await p.eval(() => { __game.gameState.oyenFish = true; __game.teleport(-3.0, 36.6); __game.lookAt(-2.2, 0.2, 36.6); });
    await p.waitInteraction('oyen');
    await p.press('KeyE');
    await p.waitFor('__game.cat.mode === "follow"', 10000);
    for (let i = 0; i < 16; i++) { await p.eval(k => __game.teleport(-3.8, 36 - k * 0.5), i); await sleep(230); }
    await sleep(1200);
    const far = await p.g('__game.cat');
    await p.eval(() => __game.skipCatFollow());
    const way = await record(p, '[__game.cat.x, __game.cat.z, __game.cat.visible, __game.cat.mode]', 6500);
    const hop = Math.max(...way.slice(1).map((c, i) => Math.hypot(c[0] - way[i][0], c[1] - way[i][1])));
    const end = way[way.length - 1];
    t.expect(way.some(c => c[3] === 'home') && way.every(c => c[2]), 'Oyen berjalan pulang dan selalu terlihat');
    t.expect(end[3] === 'lorong' || (end[3] === 'spot' && Math.hypot(end[0] + 2.25, end[1] - 36.6) < 0.5),
      `Oyen kembali ke tempat tidurnya (dari z ${far.z} ke z ${end[1]})`);
    t.expect(hop < 0.6, `Oyen tidak berpindah tiba-tiba (langkah terbesar per frame ${hop.toFixed(2)} m)`);
    noErrors(t, p);
    await p.close();
  }

  // ═══ Mode Minigame: bisa keluar kapan saja ═══
  {
    const p = await t.open();
    await p.click('#btn-minigame', 400);
    const menuShown = 'document.getElementById("mn-minigame").classList.contains("show")';
    for (const id of ['engklek', 'sos', 'gembok', 'labirin', 'congklak']) {
      await p.click(`#mn-minigame [data-play="${id}"]`, 500);
      if (id === 'engklek') await p.press('Space');
      await p.press('Escape'); await sleep(300);
      const esc = await p.g(menuShown);
      await p.click(`#mn-minigame [data-play="${id}"]`, 500);
      await p.eval(() => (document.querySelector('.mg-quit') || document.querySelector('[data-a="quit"]')).click());
      await sleep(1500); // panel hasil yang terlambat (bila ada) sudah pasti muncul
      const btn = await p.g(menuShown + ' && !document.querySelector(".mg-ov,.mg-panel,#labirin-ui,#congklak-ui")');
      t.expect(esc && btn, `${id}: ESC dan tombol Keluar kembali ke menu tanpa sisa panel`);
    }
    t.expect(await p.g('Object.values(__game.minigameStats).every(s => !s || !s.played)'), 'keluar di tengah tidak dihitung sebagai main');
    await p.click('#mn-minigame [data-play="sos"]', 500);
    await p.eval(() => __mg.finishNow(true)); await sleep(400);
    await p.press('Escape'); await sleep(400);
    t.expect(await p.g('__game.minigameStats.sos.played === 1 && ' + menuShown), 'ESC di panel hasil = Selesai, hasil tercatat');
    noErrors(t, p);
    await p.close();
  }

  // ═══ Galeri & balasan surat: tidak ada yang hilang karena salah klik ═══
  {
    const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    const p = await t.open({ seed: { endings: { BEST: 1, A: 1, B: 1, S: 1 }, playCount: 5, trueEnd: 'tetap', photos: [{ t: 1, img: px, place: 'Lorong' }] } });
    const count = 'JSON.parse(localStorage.getItem("surat-dari-m.save.v1")).photos.length';
    await p.click('#btn-gallery', 300);
    await p.eval(() => document.querySelector('[data-tab="photos"]').click());
    await sleep(200);
    await p.eval(() => document.querySelector('[data-del-photo]').click()); await sleep(200);
    const asked = await p.g('document.getElementById("mn-confirm").classList.contains("show")');
    await p.click('#mn-confirm [data-c="no"]', 200);
    const kept = await p.g(count);
    await p.eval(() => document.querySelector('[data-del-photo]').click()); await sleep(200);
    await p.click('#mn-confirm [data-c="yes"]', 200);
    t.expect(asked && kept === 1 && (await p.g(count)) === 0, 'hapus foto meminta konfirmasi (Batal = foto tetap ada)');

    const opened = await p.eval(async () => (await import('/src/letter-reply.js')).openLetterReply());
    await sleep(200);
    const empty = await p.g('document.querySelector("#letter-reply [data-a=download]").disabled');
    await p.page.type('#letter-reply textarea', 'Mika, tunggu aku');
    await p.press('Escape');
    await p.eval(async () => (await import('/src/letter-reply.js')).openLetterReply());
    t.expect(opened && empty && (await p.g('document.querySelector("#letter-reply textarea").value')) === 'Mika, tunggu aku',
      'balasan surat yang belum disimpan tidak hilang saat tertutup (ESC)');
    noErrors(t, p);
    await p.close();
  }

  // ═══ Layar sentuh: HUD labirin tidak menutupi tombol jeda ═══
  {
    const p = await t.open({ query: 'touch=1', viewport: { width: 844, height: 390, isMobile: true, hasTouch: true } });
    await p.eval(() => {
      const h = document.getElementById('maze-hud');
      h.innerHTML = '<span class="t">⏱ 2:58</span>'; h.classList.remove('hidden');
      document.getElementById('title-screen').style.display = 'none';
      for (let e = document.getElementById('tbtn-pause'); e; e = e.parentElement) if (getComputedStyle(e).display === 'none') e.style.display = 'block';
    });
    await sleep(200);
    t.expect(await p.g('(() => { const a = document.getElementById("maze-hud").getBoundingClientRect(), b = document.getElementById("tbtn-pause").getBoundingClientRect(); return b.width > 0 && a.top >= b.bottom; })()'),
      'HUD labirin tidak menutupi tombol jeda');
    await p.close();
  }

  // ═══ Browser tanpa WebGL 2: pesan yang jelas, bukan layar hitam ═══
  {
    const p = await t.open();
    await p.page.evaluateOnNewDocument(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : get.call(this, type, ...a); };
    });
    await p.page.reload({ waitUntil: 'domcontentloaded' });
    t.expect(await p.waitFor('document.getElementById("gfx-error").classList.contains("show") && /WebGL 2/.test(document.getElementById("gfx-error").textContent)', 15000),
      'tanpa WebGL 2: pesan yang jelas, bukan layar hitam');
    await p.close();
  }
}
