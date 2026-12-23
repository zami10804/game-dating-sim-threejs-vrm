// Jalan & lari pemain, kecepatan Mika, animasi Mika berdiri / berjalan / melambai
import { sleep } from '../lib.mjs';

/** Tahan tombol selama ms; kembalikan {dist, secs} perpindahan pemain. */
async function hold(p, keys, ms) {
  const a = await p.g('__game.player');
  const t0 = Date.now();
  for (const k of keys) await p.page.keyboard.down(k);
  let speedSeen = 0, runSeen = false;
  while (Date.now() - t0 < ms) {
    speedSeen = Math.max(speedSeen, await p.g('__game.speed'));
    runSeen = runSeen || (await p.g('__game.running'));
    await sleep(60);
  }
  const b = await p.g('__game.player');
  const secs = (Date.now() - t0) / 1000;
  for (const k of [...keys].reverse()) await p.page.keyboard.up(k);
  await sleep(150);
  return { dist: Math.hypot(b.x - a.x, b.z - a.z), secs, speedSeen, runSeen };
}

export default async function (t) {
  const p = await t.open();
  await p.startNew();
  t.expect((await p.g('__game.state')) === 'EKSPLORASI_1', 'cerita dimulai (EKSPLORASI_1)');
  await sleep(3300); // kartu babak
  await p.ensureLock();

  const speeds = await p.g('__game.speeds');
  t.expect(speeds.walk === 1.35 && speeds.run === 4, `kecepatan: jalan ${speeds.walk} m/dtk (= Mika), lari ${speeds.run} m/dtk`);

  // ── Jalan (tanpa Shift) di lorong antar-bangku ──
  await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); });
  await sleep(250);
  const w = await hold(p, ['KeyW'], 1500);
  const walkRate = w.dist / w.secs;
  t.expect(Math.abs(w.speedSeen - 1.35) < 0.01 && !w.runSeen, `W saja = berjalan (${w.speedSeen.toFixed(2)} m/dtk)`);
  t.expect(walkRate > 1.0 && walkRate < 1.5, `perpindahan nyata saat berjalan ≈ 1.35 m/dtk (${walkRate.toFixed(2)})`);

  // ── Lari (tahan Shift) ──
  await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); });
  await sleep(250);
  const r = await hold(p, ['ShiftLeft', 'KeyW'], 1000);
  const runRate = r.dist / r.secs;
  t.expect(Math.abs(r.speedSeen - 4.0) < 0.01 && r.runSeen, `Shift + W = berlari (${r.speedSeen.toFixed(2)} m/dtk)`);
  t.expect(runRate > 3.0 && runRate < 4.4, `perpindahan nyata saat berlari ≈ 4 m/dtk (${runRate.toFixed(2)})`);
  t.expect(runRate / walkRate > 2.3, `lari ≈ 3× lebih cepat dari jalan (${(runRate / walkRate).toFixed(2)}×)`);

  // ── FOV melebar saat lari, kembali saat berhenti; bisa dimatikan ──
  await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); });
  await p.page.keyboard.down('ShiftLeft'); await p.page.keyboard.down('KeyW');
  await sleep(700);
  const fovRun = await p.g('__game.camera.fov');
  await p.page.keyboard.up('KeyW'); await p.page.keyboard.up('ShiftLeft');
  await sleep(900);
  const fovIdle = await p.g('__game.camera.fov');
  t.expect(fovRun > 62 && fovIdle < 61, `FOV lari ${fovRun.toFixed(1)}° → diam ${fovIdle.toFixed(1)}°`);
  await p.eval(() => __game.setSetting('headBob', false));
  await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); });
  await p.page.keyboard.down('ShiftLeft'); await p.page.keyboard.down('KeyW');
  await sleep(700);
  const fovNoFx = await p.g('__game.camera.fov');
  await p.page.keyboard.up('KeyW'); await p.page.keyboard.up('ShiftLeft');
  t.expect(fovNoFx < 60.5, `"Efek gerak kamera" mati → FOV tetap (${fovNoFx.toFixed(1)}°)`);
  await p.eval(() => __game.setSetting('headBob', true));

  // ── Babak 2: Mika bangkit dari kursi, lalu berjalan ──
  await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2'); });
  await sleep(300);
  await p.playDialog([1]);
  await sleep(400);
  const m0 = await p.g('__game.mika');
  t.expect(m0.pose === 'sitting' && !m0.walking, 'Mika masih duduk selama kartu babak');
  const stood = await p.waitFor('__game.mika.standingUp', 6000, 80);
  const mS = await p.g('__game.mika');
  t.expect(stood && mS.clip === 'standUp', `setelah kartu babak Mika berdiri dari kursi (klip "${mS.clip}")`);
  await p.ensureLock();
  await p.eval(() => { __game.teleport(0.2, -3.6); __game.lookAt(-1.5, 1.0, -3); });
  await sleep(700);
  await p.shot('movement-01-standup');
  const walking = await p.waitFor('__game.mika.walking', 5000, 80);
  const mW = await p.g('__game.mika');
  t.expect(walking && mW.clip === 'walk' && mW.pose === 'standing' && Math.abs(mW.y) < 0.02,
    `Mika berdiri tegak lalu berjalan (klip "${mW.clip}", y ${mW.y.toFixed(2)})`);

  // Kecepatan Mika saat pemain tidak mendahului = kecepatan jalan pemain
  await sleep(300);
  const a = await p.g('__game.mika');
  const ta = Date.now();
  await sleep(2000);
  const b = await p.g('__game.mika');
  const mikaRate = Math.hypot(b.x - a.x, b.z - a.z) / ((Date.now() - ta) / 1000);
  t.expect(mikaRate > 1.0 && mikaRate < 1.5, `Mika berjalan ≈ 1.35 m/dtk (${mikaRate.toFixed(2)})`);

  // Pemain mengikuti Mika dengan berjalan (tanpa lari): jarak tetap, tidak menyalip
  const start = await p.g('__game.mika');
  await p.eval(m => { __game.teleport(-2.25, m.z - 1.3); __game.lookAt(-2.25, 1.2, m.z + 3); }, start);
  await sleep(120);
  const gaps = [];
  const pStart = await p.g('__game.player');
  await p.page.keyboard.down('KeyW');
  for (let i = 0; i < 16; i++) {
    await p.eval(() => { const m = __game.mika; __game.lookAt(m.x, 1.2, m.z); });
    await sleep(150);
    gaps.push(await p.g('Math.hypot(__game.mika.x - __game.player.x, __game.mika.z - __game.player.z)'));
  }
  await p.page.keyboard.up('KeyW');
  const pEnd = await p.g('__game.player');
  const moved = Math.hypot(pEnd.x - pStart.x, pEnd.z - pStart.z);
  const maxGap = Math.max(...gaps), minGap = Math.min(...gaps);
  t.expect(moved > 2 && minGap > 0.5 && maxGap < 2.0,
    `berjalan di belakang Mika (${moved.toFixed(1)} m): jarak stabil ${minGap.toFixed(2)}–${maxGap.toFixed(2)} m`);
  await p.shot('movement-02-follow');

  // Mika tiba di meja SOS lalu melambai
  await p.eval(() => { __game.teleport(-3.0, 18.4); __game.lookAt(-3.8, 1.3, 20.8); });
  const arrived = await p.waitFor('!__game.mika.walking', 25000, 150);
  const mA = await p.g('__game.mika');
  t.expect(arrived && mA.overlay === 'wave', `Mika tiba di meja SOS dan melambai (overlay "${mA.overlay}")`);
  await sleep(500);
  await p.shot('movement-03-wave');

  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.close();
}
