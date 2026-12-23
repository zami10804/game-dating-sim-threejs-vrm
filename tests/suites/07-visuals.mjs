// Tampilan: langit & cahaya mengikuti jam cerita, jam dinding, papan tulis per babak,
// dekorasi lorong (dengan collision), model Cuking + kamera orang ketiga (V),
// tangan bereaksi (raih pintu, pegang kertas), sorotan ending berdua,
// dan tingkat grafis (bloom / rumput / partikel)
import { sleep } from '../lib.mjs';

/** Posisi titik di layar (NDC −1…1) menurut kamera saat ini. */
const ndc = (p, pt) => p.eval(({ x, y, z }) => {
  const c = __game.camera;
  c.updateMatrixWorld();
  const mul = (m, v) => { const e = m.elements; return [0, 1, 2, 3].map(r => e[r] * v[0] + e[4 + r] * v[1] + e[8 + r] * v[2] + e[12 + r] * v[3]); };
  const cp = mul(c.projectionMatrix, mul(c.matrixWorldInverse, [x, y, z, 1]));
  return { x: cp[0] / cp[3], y: cp[1] / cp[3], front: cp[3] > 0 };
}, pt);
const inFrame = q => q.front && Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95;

const angDiff = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };

export default async function (t) {
  // ── Jam cerita → cahaya, jam dinding, papan tulis ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    const d0 = await p.g('__game.daylight');
    t.expect(d0.clocks >= 3, `jam dinding terpasang (${d0.clocks}: kelas, lorong, kantin)`);
    t.expect(Math.abs(d0.sunElev - 52) < 1.5 && d0.minute < 812, `13.30: matahari tinggi (${d0.sunElev}°)`);
    t.expect(angDiff(d0.minuteHand, -Math.PI) < 0.1 && angDiff(d0.hourHand, -(1.5 / 12) * 2 * Math.PI) < 0.1, 'jarum jam dinding menunjuk 13.30');
    t.expect(/"chapter":"B1"/.test(await p.g('__game.board')), 'papan tulis kelas: tulisan Babak 1');

    await p.eval(() => __game.setClock(899));
    await sleep(400);
    const d1 = await p.g('__game.daylight');
    t.expect(d1.sunElev < 33 && d1.sunElev > 28, `14.59: matahari rendah (${d1.sunElev}°)`);
    t.expect(d1.sunColor !== d0.sunColor && d1.skyHorizon !== d0.skyHorizon, `warna matahari & langit menghangat (${d0.sunColor} → ${d1.sunColor})`);
    t.expect(d1.beamOpacity > d0.beamOpacity * 1.6, `berkas cahaya jendela makin kuat (${d0.beamOpacity} → ${d1.beamOpacity})`);
    t.expect(angDiff(d1.minuteHand, -(59 / 60) * 2 * Math.PI) < 0.12, 'jarum menit ikut jam cerita (14.59)');
    await p.eval(() => { __game.teleport(-3.5, 5.5); __game.lookAt(4, 0.8, -2); });
    await sleep(400);
    await p.shot('visuals-01-class-1459');

    // Babak 2 → papan tulis berganti (setelah dialog pembuka & kartu babak)
    await p.eval(() => { const s = __game.gameState; s.noteRead = true; __game.switchState('EKSPLORASI_2'); });
    await sleep(300);
    await p.playDialog([1]);
    await sleep(3600);
    t.expect(/"chapter":"B2"/.test(await p.g('__game.board')), 'papan tulis berganti di Babak 2 (pesan "Ditunggu di lorong")');

    // ── Dekorasi lorong + collision ──
    const hits = await p.eval(() => ({
      locker: __game.checkCollision(-5.5, 9.6, true),
      trophy: __game.checkCollision(-5.5, 33.3, true),
      bench: __game.checkCollision(-5.5, 35.9, true),
      centre: __game.checkCollision(-3.8, 9.6, true),
      mikaPath: __game.checkCollision(-2.75, 30, true),
    }));
    t.expect(hits.locker && hits.trophy && hits.bench, 'loker, lemari piala & bangku lorong tidak bisa ditembus');
    t.expect(!hits.centre && !hits.mikaPath, 'tengah lorong & jalur Mika tetap lapang');
    await p.ensureLock();
    await p.eval(() => { __game.teleport(-3.2, 16.5); __game.lookAt(-5.9, 1.4, 13.5); });
    await sleep(400);
    await p.shot('visuals-02-corridor-decor');

    // ── Tangan: meraih gagang pintu kelas lorong ──
    await p.eval(() => { const d = __game.corridorDoorPos[3]; __game.teleport(d.x - 0.9, d.z); });
    t.expect(await p.waitInteraction('corridorDoor'), 'interaksi pintu kelas lorong');
    await p.press('KeyE');
    const reached = await p.waitFor('__game.hands.action === "reach"', 800, 40);
    t.expect(reached, 'tangan kanan meraih gagang pintu');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ── Model Cuking + kamera orang ketiga + tangan memegang catatan ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    t.expect(await p.waitFor('__game.cuking && __game.cuking.loaded', 60000), 'model Cuking (VRM) termuat');
    const c0 = await p.g('__game.cuking');
    t.expect(Math.abs(c0.scale - 0.926) < 0.02, `skala Cuking menyesuaikan tinggi mata (${c0.scale})`);
    t.expect(c0.view === 'fp' && c0.visible, 'orang pertama: tubuh Cuking ada (kepala disembunyikan)');

    await p.ensureLock();
    await p.eval(() => { __game.teleport(0.1, 4.5); __game.lookAt(0.1, 1.4, -5); });
    await sleep(300);
    await p.press('KeyV');
    await sleep(1300);
    let v = await p.g('__game.view');
    const pl = await p.g('__game.player');
    t.expect(v.setting === 'tp' && v.mode === 'tp', 'V → kamera orang ketiga');
    t.expect(Math.hypot(v.cam[0] - pl.x, v.cam[2] - pl.z) > 1.6, 'kamera mundur di belakang Cuking');
    t.expect(await p.g('getComputedStyle(document.getElementById("crosshair")).opacity === "0"'), 'crosshair disembunyikan di orang ketiga');
    t.expect((await p.g('__game.cuking')).view === 'tp', 'model lengkap (dengan kepala) tampil');
    await p.shot('visuals-03-third-person');

    // Kamera tidak menembus dinding kanan kelas (x = 5)
    await p.eval(() => { __game.teleport(4.3, 0); __game.lookAt(-5, 1.5, 0); });
    await sleep(1200);
    v = await p.g('__game.view');
    t.expect(v.cam[0] < 4.93, `kamera berhenti sebelum dinding (x = ${v.cam[0]})`);

    // Berjalan → animasi jalan
    await p.eval(() => { __game.teleport(0.1, 4.5); __game.lookAt(0.1, 1.4, -5); });
    await p.page.keyboard.down('KeyW'); await sleep(900);
    t.expect((await p.g('__game.cuking')).clip === 'walk', 'Cuking memakai animasi jalan saat bergerak');
    await p.page.keyboard.up('KeyW'); await sleep(300);

    // Dialog → kembali ke mata Cuking; tangan memegang catatan
    await p.eval(() => { __game.teleport(0, 1.0); __game.lookAt(-1, 0.8, 0.2); });
    await p.waitInteraction();
    await p.press('KeyE');
    await sleep(1400);
    t.expect(await p.g('__game.dialogActive && __game.view.mode === "fp"'), 'dialog → kamera kembali ke orang pertama');
    t.expect((await p.g('__game.hands')).paper === 'note', 'tangan memegang catatan "M" saat membacanya');
    await p.shot('visuals-04-hold-note');
    await p.playDialog();
    await sleep(800);
    t.expect((await p.g('__game.hands')).paper === null, 'catatan diturunkan setelah selesai dibaca');

    await p.ensureLock();
    await p.press('KeyV');
    await sleep(900);
    t.expect((await p.g('__game.view')).mode === 'fp', 'V lagi → kembali orang pertama');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ── Taman: rumput, partikel, bloom; tingkat grafis; sorotan Best End berdua ──
  {
    const p = await t.open();
    await p.startNew();
    await sleep(3000);
    await p.waitFor('__game.cuking && __game.cuking.loaded', 60000);
    await p.eval(() => { const s = __game.gameState; s.affectionPoints = 50; s.labirinWon = true; __game.switchState('EPILOG_TAMAN'); });
    await sleep(4300);
    await p.ensureLock();
    const gfx = await p.g('__game.settings.graphics');
    await p.eval(() => __game.setSetting('graphics', 'tinggi'));
    await sleep(600);
    let a = await p.g('__game.atmosphere');
    let post = await p.g('__game.post');
    t.expect(a.grass > 15000 && a.leaves > 50 && a.motes > 100, `Tinggi: rumput ${a.grass}, daun ${a.leaves}, serbuk ${a.motes}`);
    t.expect(post.enabled && post.zone === 'taman', 'Tinggi: bloom + color grading zona taman');
    await p.eval(() => { const b = __game.bench; __game.teleport(b.x + 1.5, b.z + 5); __game.lookAt(b.x - 6, 1.2, b.z - 12); });
    await sleep(1200);
    await p.shot('visuals-05-garden-high');

    await p.eval(() => __game.setSetting('graphics', 'sedang'));
    await sleep(600);
    a = await p.g('__game.atmosphere'); post = await p.g('__game.post');
    t.expect(!post.enabled && a.grass > 0 && a.grass < 15000 && a.motes === 0, `Sedang: tanpa bloom, rumput dikurangi (${a.grass})`);
    await p.eval(() => __game.setSetting('graphics', 'rendah'));
    await sleep(600);
    a = await p.g('__game.atmosphere'); post = await p.g('__game.post');
    const d = await p.g('__game.daylight');
    t.expect(!post.enabled && a.grass === 0 && a.leaves === 0 && d.quality === 'rendah', 'Rendah: tanpa rumput, daun, debu & bloom');
    await p.eval(g => __game.setSetting('graphics', g), gfx === 'rendah' ? 'tinggi' : gfx);
    await sleep(600);

    // Best End → sorotan berdua dengan matahari senja
    await p.ensureLock();
    await p.eval(() => __game.teleport(-3.5, 95.6));
    await p.waitInteraction();
    await p.press('KeyE'); await sleep(900);
    await p.playDialog([1]);
    await sleep(2800);
    t.expect(await p.g('!!__game.session.cinematicShot && __game.view.mode === "shot"'), 'Best End: kamera sorotan sinematik');
    const m = await p.g('__game.mika');
    const ck = await p.g('__game.cuking');
    const qm = await ndc(p, { x: m.x, y: 0.95, z: m.z });
    const qc = await ndc(p, { x: ck.x, y: 0.95, z: ck.z });
    const qs = await ndc(p, await p.g('__game.sunPos'));
    const f = q => `(${q.x.toFixed(2)}, ${q.y.toFixed(2)})`;
    t.expect(inFrame(qm) && inFrame(qc), `Mika ${f(qm)} & Cuking ${f(qc)} sama-sama dalam bingkai`);
    t.expect(inFrame(qs), `matahari senja ikut dalam bingkai ${f(qs)}`);
    t.expect(ck.view === 'tp' && ck.pose === 'sit', 'Cuking tampil utuh, duduk di samping Mika');
    await p.shot('visuals-06-best-end-duo');
    t.expect(await p.waitFor('/Best End/.test(document.querySelector("#game-ending-screen h1")?.textContent || "")', 9000), 'layar Best End');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }
}
