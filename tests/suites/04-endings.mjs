// Cabang cerita & penyimpanan: pointer lock + menu jeda, jam/terlambat, checkpoint
// Lanjutkan, Bad End, Best End (genggam tangan + senja), Bittersweet, Hapus semua data
import { sleep } from '../lib.mjs';

const endTitle = p => p.g('document.querySelector("#game-ending-screen h1")?.textContent.trim()');

/** Sudut (derajat) antara arah pandang kamera dan arah ke titik (x,y,z). */
const angleTo = (p, pt) => p.eval(({ x, y, z }) => {
  const c = __game.camera, q = c.quaternion;
  const f = [-2 * (q.x * q.z + q.w * q.y), -2 * (q.y * q.z - q.w * q.x), -(1 - 2 * (q.x * q.x + q.y * q.y))];
  const d = [x - c.position.x, y - c.position.y, z - c.position.z];
  const n = Math.hypot(...d);
  return Math.acos(Math.max(-1, Math.min(1, (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / n))) * 180 / Math.PI;
}, pt);

export default async function (t) {
  // ── Pointer lock & menu jeda ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    t.expect(await p.g('!!document.pointerLockElement'), 'mouse terkunci setelah intro');
    await p.eval(() => document.exitPointerLock());
    await sleep(500);
    t.expect(await p.g('!document.getElementById("overlay").classList.contains("hidden")'), 'menu jeda muncul setelah ESC');
    await p.page.mouse.click(30, 30); await sleep(600);
    t.expect(await p.g('!!document.pointerLockElement'), 'klik di luar panel → terkunci lagi');
    await p.eval(() => __game.teleport(0, 1.0)); await p.waitInteraction();
    await p.press('KeyE'); await sleep(500);
    t.expect(await p.g('__game.dialogActive && !document.pointerLockElement'), 'dialog melepas kunci mouse');
    t.expect(await p.g('document.getElementById("overlay").classList.contains("hidden")'), 'menu jeda TIDAK muncul saat dialog');
    await p.playDialog();
    await sleep(600);
    t.expect(await p.g('!!document.pointerLockElement'), 'setelah dialog mouse terkunci lagi');
    await p.press('KeyL'); await sleep(400);
    t.expect(await p.g('__game.dialog.logOpen && !document.pointerLockElement'), 'L membuka riwayat & melepas mouse');
    await p.press('KeyL'); await sleep(600);
    t.expect(await p.g('!__game.dialog.logOpen'), 'L menutup riwayat');

    // ── Jam bermakna: mentok di batas babak → terlambat ──
    await p.ensureLock();
    await p.eval(() => __game.setClock(__game.clockCap));
    await sleep(400);
    t.expect(JSON.stringify(await p.g('__game.gameState.lateChapters')) === '["B1"]', 'jam mencapai batas babak → tercatat terlambat (B1)');
    // Riwayat toast (mode dev): toast lain — tip, sore hujan, grafis adaptif — bisa menimpa elemen toast yang sama
    t.expect(await p.g('(window.__toastLog || []).some(m => m.includes("Waktu terus berjalan"))'), 'toast "Waktu terus berjalan..." muncul');
    await p.eval(() => { __game.teleport(0, -2.4); __game.lookAt(-1, 1.0, -3.2); });
    // Interaksi baru dievaluasi di frame berikutnya — saat FPS rendah 300 ms bisa belum cukup
    await p.waitFor('__game.interaction === "npc"', 6000);
    await p.press('KeyE');
    await p.waitFor('__game.dialogActive', 6000); await sleep(300);
    const first = await p.g('__game.dialog.text');
    t.expect(/lama juga/.test(first || ''), `Mika menegur keterlambatan: "${(first || '').slice(0, 40)}..."`);
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ── Checkpoint: simpan di Babak 3 → muat ulang → Lanjutkan ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    await p.eval(() => { const s = __game.gameState; s.noteRead = true; s.affectionPoints = 40; s.sosWon = true; __game.switchState('EKSPLORASI_2'); });
    await sleep(300);
    await p.playDialog([1]);
    await sleep(3600);
    await p.ensureLock();
    await p.eval(() => { const d = __game.corridorDoorPos[3]; __game.teleport(d.x - 0.9, d.z); });
    t.expect(await p.waitInteraction('corridorDoor'), 'pintu kelas slot 4');
    await p.press('KeyE'); await sleep(900);
    const skor = (await p.g('__game.memoryItems')).find(m => m.id === 'skor');
    await p.eval(m => __game.teleport(m.x + 0.7, m.z + 0.6), skor);
    t.expect(await p.waitInteraction('memory'), 'interaksi ambil Kertas Skor SOS');
    await p.press('KeyE'); await sleep(300);
    await p.playDialog();
    await p.ensureLock();
    const apBefore = await p.g('__game.ap');
    await p.eval(() => __game.switchState('EKSPLORASI_3'));
    await sleep(300);
    await p.playDialog([1]);
    await sleep(400);
    const cp = await p.g('__game.checkpoint');
    t.expect(cp && cp.id === 'B3' && cp.world.openedDoors.includes(3), 'checkpoint B3 menyimpan pintu yang sudah dibuka');
    // reaksi SOS (+5) + pilihan ke-3 hangat (+10)
    t.expect(cp && cp.state.memories.includes('skor') && cp.state.affectionPoints === apBefore + 15, `checkpoint menyimpan kenangan & poin (${cp && cp.state.affectionPoints})`);
    await p.page.reload({ waitUntil: 'domcontentloaded' });
    await p.page.waitForFunction(() => window.__game, { timeout: 60000 });
    await sleep(500);
    t.expect(await p.g('getComputedStyle(document.getElementById("btn-continue")).display !== "none"'), 'tombol Lanjutkan muncul setelah muat ulang');
    t.expect(/Babak 3/.test(await p.g('document.getElementById("btn-continue").textContent')), 'label Lanjutkan: Babak 3');
    t.expect((await p.g('document.getElementById("btn-start").textContent')).includes('Mulai Baru'), 'tombol mulai menjadi "Mulai Baru"');
    await p.page.click('#btn-continue');
    await p.page.waitForSelector('#intro-btn', { visible: true, timeout: 60000 });
    t.expect(/Lanjutkan Cerita/.test(await p.g('document.getElementById("intro-btn").textContent')), 'intro varian "Lanjutkan Cerita"');
    await sleep(800);
    await p.click('#intro-btn', 1200);
    t.expect((await p.g('__game.state')) === 'EKSPLORASI_3', 'dipulihkan ke EKSPLORASI_3');
    const st = await p.g('({ ap: __game.ap, mem: __game.memories, doors: __game.doors, m: __game.mika, note: __game.gameState.noteRead })');
    t.expect(st.ap === cp.state.affectionPoints && st.mem.includes('skor') && st.note, 'poin, kenangan & progres dipulihkan');
    t.expect(st.doors.back && st.doors.corridor[3] && !st.doors.corridor[0], 'pintu yang terbuka ikut dipulihkan');
    t.expect(Math.abs(st.m.z - 43.1) < 0.05 && st.m.pose === 'standing', 'Mika menunggu di ujung lorong');
    t.expect((await p.g('document.getElementById("hud-mem").textContent')) === '✦ Kenangan 1/4', 'HUD kenangan dipulihkan (1/4)');

    // Mulai Baru saat ada checkpoint → konfirmasi
    await p.page.reload({ waitUntil: 'domcontentloaded' });
    await p.page.waitForFunction(() => window.__game, { timeout: 60000 });
    await sleep(500);
    await p.click('#btn-start', 400);
    t.expect(await p.g('document.getElementById("mn-confirm").classList.contains("show")'), 'Mulai Baru meminta konfirmasi');
    await p.click('#mn-confirm [data-c="no"]', 500);
    t.expect(await p.g('getComputedStyle(document.getElementById("title-screen")).display !== "none" && !!__game.checkpoint'), 'Batal → checkpoint utuh');
    await p.close();
  }

  // ── Bad End: Mika (sedih) berjalan pergi ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    await p.eval(() => { const s = __game.gameState; s.noteRead = true; s.coldChoices = 1; s.sosWon = false; __game.switchState('EKSPLORASI_2'); });
    await sleep(300);
    await p.playDialog([3, 3]); // reaksi Engklek (tidak dihitung) + pilihan ke-2 dingin
    t.expect((await p.g('__game.gameState.coldChoices')) === 2, 'dua jawaban dingin');
    await sleep(3600);
    await p.eval(() => __game.switchState('EKSPLORASI_3'));
    await sleep(300);
    await p.playDialog([1]);
    await sleep(300);
    const w0 = await p.g('__game.mika');
    t.expect(w0.walking && w0.expr === 'sedih', 'Mika (sedih) berbalik dan berjalan pergi');
    const t0 = Date.now();
    await sleep(1500);
    const w1 = await p.g('__game.mika');
    const rate = Math.hypot(w1.x - w0.x, w1.z - w0.z) / ((Date.now() - t0) / 1000);
    t.expect(rate > 0.7 && rate < 1.35, `langkah lesu, lebih pelan dari biasa (${rate.toFixed(2)} m/dtk)`);
    await p.shot('endings-01-bad-walkaway');
    t.expect(await p.waitFor('/Bad End/.test(document.querySelector("#game-ending-screen h1")?.textContent || "")', 9000), 'layar Bad End');
    await p.close();
  }

  // ── Best End: genggam tangan, lalu kamera menoleh ke matahari senja ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    await p.eval(() => { const s = __game.gameState; s.affectionPoints = 50; s.labirinWon = true; __game.switchState('EPILOG_TAMAN'); });
    await sleep(4300);
    await p.ensureLock();
    t.expect(await p.g('__game.mika.pose === "sitting" && __game.mika.visible'), 'Mika duduk di bangku taman');
    await p.eval(() => { __game.teleport(-3.5, 91.5); __game.lookAt(-3.5, 0.9, 97); });
    const waved = await p.waitFor('__game.mika.overlay === "wave"', 2500, 80);
    t.expect(waved, 'Mika melambai saat pemain mendekati bangku');
    await sleep(600);
    await p.shot('endings-02-garden-wave');
    await p.eval(() => __game.teleport(-3.5, 95.6));
    t.expect(await p.waitInteraction('bench'), 'interaksi bangku');
    await p.press('KeyE'); await sleep(900);
    let holdSeen = false, sunAngle = 999, goldenOn = false, hold = null, back = null, sunset = null;
    await p.playDialog([1], {
      onLine: async d => {
        if (/menggenggam tanganmu/.test(d.text || '')) {
          await p.waitFor('__game.handHold.on && __game.handHold.dist < 0.5', 8000);
          await sleep(500);
          holdSeen = (await p.g('__game.mika.overlay')) === 'holdHand';
          hold = await p.g('({ ...__game.handHold, view: __game.cuking.view, arms: __game.cuking.armsHidden })');
          await p.shot('endings-03-hold-hand');
        }
        if (/Pulang bareng/.test(d.text || '')) {
          await p.waitFor('__game.camera.position.y > 1.14 && __game.camera.fov > 55', 5000);
          back = await p.g('({ ...__game.handHold, y: __game.camera.position.y, fov: __game.camera.fov })');
        }
        if (/matahari yang perlahan tenggelam/.test(d.text || '')) {
          await sleep(3500);
          sunAngle = await angleTo(p, await p.g('__game.sunPos'));
          goldenOn = await p.g('getComputedStyle(document.getElementById("fx-golden")).opacity === "1"');
          sunset = await p.g('__game.handHold');
          await p.shot('endings-04-sunset');
        }
      },
    });
    t.expect(holdSeen, 'Best End: Mika menggenggam tangan pemain');
    // Bukan sekadar pose: kedua tangan tubuh yang tergambar bertemu di satu titik
    t.expect(hold && hold.on && hold.gap < 0.01 && hold.mika.miss < 0.005 && hold.cuking.miss < 0.005,
      `Best End: tangan Mika & Cuking benar-benar bersentuhan (jarak ${hold ? (hold.gap * 100).toFixed(1) : '?'} cm)`);
    t.expect(hold && hold.arms.left === false && hold.view === 'fp', 'Best End: lengan yang tergambar = lengan tubuh Cuking sendiri');
    t.expect(hold && Math.abs(hold.screen.x - 0.5) < 0.15 && hold.screen.y > 0.12 && hold.screen.y < hold.dialogTop - 0.12,
      `Best End: genggaman di tengah layar, di atas kotak dialog (${hold ? `${hold.screen.x}, ${hold.screen.y} / kotak ${hold.dialogTop}` : '?'})`);
    t.expect(back && back.y > 1.14 && back.fov > 55 && back.on, 'Best End: kamera kembali ke mata Cuking, tangan tetap bergandengan');
    t.expect(sunset && sunset.on && sunset.gap < 0.01, 'Best End: masih bergandengan saat memandang matahari');
    t.expect(sunAngle < 20, `Best End: kamera menoleh ke matahari senja (selisih ${sunAngle.toFixed(1)}°)`);
    t.expect(goldenOn, 'Best End: cahaya senja keemasan');
    t.expect(await p.waitFor('/Best End/.test(document.querySelector("#game-ending-screen h1")?.textContent || "")', 8000), 'layar Best End');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ── Bittersweet: senja meredup ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    await p.eval(() => { const s = __game.gameState; s.affectionPoints = 30; __game.switchState('EPILOG_TAMAN'); });
    await sleep(4300);
    await p.ensureLock();
    await p.eval(() => __game.teleport(-3.5, 95.6));
    await p.waitInteraction();
    await p.press('KeyE'); await sleep(900);
    let duskOn = false;
    await p.playDialog([1], {
      onLine: async d => {
        if (/Sulit\./.test(d.text || '')) { await sleep(900); duskOn = await p.g('document.body.classList.contains("fx-dusk-on")'); await p.shot('endings-05-dusk'); }
      },
    });
    t.expect((await p.g('__game.state')) === 'ENDING_A', 'routing → Bittersweet (ENDING_A)');
    t.expect(duskOn, 'Bittersweet: layar meredup ke senja');
    await p.close();
  }

  // ── Hapus semua data ──
  {
    const p = await t.open({ seed: { endings: { BEST: 1 }, playCount: 2, settings: { textSpeed: 5 }, achievements: { kantin: 1 }, minigames: { sos: { played: 1, won: 1, best: 2 } } } });
    t.expect(await p.g('__game.settings.textSpeed === 5 && !!__game.achievements.kantin && getComputedStyle(document.getElementById("ngplus-note")).display !== "none"'), 'data tersimpan terbaca');
    await p.click('#btn-settings', 300);
    await p.click('#mn-settings [data-a="wipe"]', 300);
    t.expect(await p.g('document.getElementById("mn-confirm").classList.contains("show")'), '"Hapus semua data" meminta konfirmasi');
    await Promise.all([p.page.waitForNavigation({ waitUntil: 'domcontentloaded' }), p.page.click('#mn-confirm [data-c="yes"]')]);
    await p.page.waitForFunction(() => window.__game, { timeout: 60000 });
    await sleep(400);
    t.expect(await p.g('__game.settings.textSpeed === 3 && Object.keys(__game.achievements).length === 0 && Object.keys(__game.minigameStats).length === 0'),
      'pengaturan, pencapaian & rekor minigame terhapus');
    await p.close();
  }
}
