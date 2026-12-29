// Cuking bisa duduk di semua tempat duduk: kursi kelas, kantin, lorong, teras, taman.
import { sleep } from '../lib.mjs';

const label = p => p.g('(document.getElementById("ip-label") || {}).textContent');
const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};
/** Berdiri di (x, z), menatap (lx, ly, lz), lalu tunggu prompt berganti. */
async function stand(p, x, z, lx, ly, lz, id) {
  await p.ensureLock();
  await p.eval((x, z, lx, ly, lz) => { __game.teleport(x, z); __game.lookAt(lx, ly, lz); }, x, z, lx, ly, lz);
  if (id) await p.waitInteraction(id, 3000); else await sleep(300);
  return p.g('__game.interaction');
}
// Menunggu gerak duduk / berdirinya selesai (bukan jeda tetap: lamanya ikut melambat saat FPS rendah)
async function sit(p) { await p.press('KeyE', 1, 50); return p.waitFor('__game.seated && __game.interaction === "stand"', 6000); }
async function up(p) { await p.press('KeyE', 1, 50); await p.waitFor('!__game.seated && __game.view.cam[1] > 1.495', 6000); await sleep(120); }

export default async function (t) {
  await freeRoam(t);
  await story(t);
  await touch(t);
}

// ═══ Jalan-jalan Sore: seluruh sekolah terbuka ═══
async function freeRoam(t) {
  const p = await t.open({ viewport: { width: 1000, height: 620 } });
  await p.waitFor('__game.cuking.loaded', 60000);
  await p.eval(() => { __game.session.freeRoam = true; __game.switchState('JALAN_JALAN'); document.getElementById('title-screen').style.display = 'none'; });
  await p.waitFor('__game.state === "JALAN_JALAN" && !__game.pending', 15000);
  await sleep(1200); await p.ensureLock();

  // Semua tempat duduk terdaftar & bisa dicapai: banjiri lantai dari titik awal, langkah 0,1 m
  const r = await p.eval(() => {
    const G = 0.1, key = (i, j) => i * 100000 + j, s = __game.player, seen = new Set(), q = [[Math.round(s.x / G), Math.round(s.z / G)]], cells = [];
    seen.add(key(...q[0]));
    while (q.length) {
      const [i, j] = q.pop();
      cells.push([i * G, j * G]);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = (i + a) * G, z = (j + b) * G, k = key(i + a, j + b);
        if (seen.has(k) || x < -20 || x > 12 || z < -12 || z > 50) continue;
        seen.add(k);
        if (!__game.checkCollision(x, z, true)) q.push([i + a, j + b]);
      }
    }
    const per = {}, out = [];
    for (const c of __game.seats.list) {
      const kind = c.id.replace(/-\w+$/, '');
      per[kind] = (per[kind] || 0) + 1;
      if (kind !== 'taman' && !cells.some(([x, z]) => Math.hypot(c.along === 'x' ? Math.max(0, Math.abs(x - c.x) - c.half) : x - c.x,
        c.along === 'z' ? Math.max(0, Math.abs(z - c.z) - c.half) : z - c.z) < __game.seats.reach)) out.push(c.id);
    }
    return { per, out };
  });
  t.expect(['XI-A', 'XI-B', 'XI-C', 'XI-D', 'XI-E'].every(k => r.per[k] === 33) && r.per.kantin === 12 && r.per.teras === 2 && r.per.lorong === 1 && r.per.taman === 1,
    `semua tempat duduk terdaftar (${Object.entries(r.per).map(([k, n]) => `${k} ${n}`).join(', ')})`);
  t.expect(!r.out.length, 'semuanya bisa dicapai dengan berjalan' + (r.out.length ? ': ' + r.out.join(', ') : ''));

  // Satu dari tiap jenis: duduk di tempatnya, menghadap arah yang benar, berdiri kembali di tempat semula
  const list = await p.g('__game.seats.list'), by = id => list.find(s => s.id === id);
  const E = -Math.PI / 2, W = Math.PI / 2;
  const cases = [
    ['kursi siswa XI-D', by('XI-D-17'), 0, 0.75, 0], ['kursi siswa XI-E', by('XI-E-5'), 0, -0.75, Math.PI],
    ['kursi guru XI-A', by('XI-A-guru'), 0.7, -0.1, Math.PI],
    ['bangku kantin kiri', by('kantin-1'), -0.55, 0, E], ['bangku kantin kanan', by('kantin-4'), 0.55, 0, W],
    ['bangku lorong', by('lorong'), 0.6, 0, E], ['bangku teras', by('teras-2'), 0.7, 0, E],
  ];
  for (const [name, s, dx, dz, face] of cases) {
    const x = s.x + dx, z = s.z + dz;
    const free = !(await p.eval((x, z) => __game.checkCollision(x, z, true), x, z));
    const it = await stand(p, x, z, s.x, 0.5, s.z, 'seat'), lbl = await label(p);
    const ok = await sit(p);
    const st = await p.g('({ s: __game.seated, c: __game.cuking, cam: __game.view.cam, stand: (document.getElementById("ip-label") || {}).textContent })');
    const turn = Math.abs(Math.atan2(Math.sin(st.c.rotY - face), Math.cos(st.c.rotY - face)));
    t.expect(free && it === 'seat' && /Duduk/.test(lbl) && ok && st.c.pose === 'sit' && Math.hypot(st.c.x - s.x, st.c.z - s.z) < 0.12 && turn < 0.02
      && Math.abs(st.cam[1] - 1.15) < 0.02 && /Berdiri/.test(st.stand), `${name}: "${lbl}" → duduk di kursinya, menghadap benar, mata ${st.cam[1]} m, lalu "${st.stand}"`);
    if (name === 'bangku lorong') t.expect(/Mika sering duduk di sini/.test(await p.g('document.body.textContent')), 'bangku lorong: renungan tentang Mika tetap muncul');
    await up(p);
    const q = await p.g('__game.player');
    t.expect(Math.hypot(q.x - x, q.z - z) < 0.02, `${name}: berdiri lagi di tempat semula`);
  }

  // Bangku teras tanpa sandaran: menghadap ke sisi pemain datang; Oyen tidak ditindih
  const tr = by('teras-1');
  await stand(p, tr.x - 0.75, -3.1, tr.x, 0.5, -3.1, 'seat'); await sit(p);
  t.expect(Math.abs((await p.g('__game.cuking.rotY')) - W) < 0.02, 'bangku teras dari sisi kelas → menghadap ke kelas');
  await up(p);
  await stand(p, tr.x + 0.7, -3.75, tr.x, 0.5, -3.4, 'seat'); await sit(p);
  const oy = await p.g('({ cat: __game.cat, z: __game.seated && __game.seated.z })');
  t.expect(oy.cat.spot === 'teras' && Math.abs(oy.z - oy.cat.z) >= 0.49, `Oyen tidur di bangku teras → Cuking duduk di sebelahnya (${Math.abs(oy.z - oy.cat.z).toFixed(2)} m)`);
  await p.eval(() => __game.setSetting('view', 'tp')); await sleep(1300);
  t.expect(await p.g('__game.view.mode === "tp" && __game.cuking.pose === "sit"'), 'kamera orang ketiga tetap bisa dipakai saat duduk');
  await p.eval(() => { const s = __game.seated; __game.lookAt(s.x - 1.2, 0.6, s.z - 1.6); }); await sleep(300);
  await p.shot('duduk-01-teras-oyen');
  await p.eval(() => __game.setSetting('view', 'fp'));
  await up(p);

  // Sekadar lewat di antara meja tidak memunculkan prompt
  const a = by('XI-D-17'), b = by('XI-D-9'); // kursi di kedua sisi lorong antarmeja
  await stand(p, (a.x + b.x) / 2, a.z + 0.4, (a.x + b.x) / 2, 1.5, a.z - 6);
  t.expect((await p.g('__game.interaction')) !== 'seat', 'berjalan lurus di lorong antarmeja: tidak ada prompt duduk');
  noErrors(t, p);
  await p.close();
}

// ═══ Babak cerita: kursi terisi, prioritas, gerak & pandangan ═══
async function story(t) {
  const p = await t.open({ viewport: { width: 1000, height: 620 } });
  await p.waitFor('__game.cuking.loaded && __game.mika', 60000);
  await p.eval(() => { __game.switchState('EKSPLORASI_1'); document.getElementById('title-screen').style.display = 'none'; });
  await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 15000);
  await sleep(3500); await p.playDialog(); await p.ensureLock();

  const own = await p.g('__game.seats.list.find(s => s.id === "XI-B-14")'); // kursi Cuking sendiri
  t.expect(await stand(p, own.x + 0.68, own.z, own.x, 0.5, own.z) === 'note', 'catatan "M" belum dibaca → "Baca Catatan" didahulukan dari kursi');
  await p.eval(() => { __game.gameState.noteRead = true; });
  t.expect(await stand(p, own.x + 0.68, own.z, own.x, 0.5, own.z, 'seat') === 'seat', 'sesudah dibaca → kursi Cuking sendiri bisa diduduki');
  await sit(p); await p.shot('duduk-02-meja-sendiri');

  // Menoleh bebas, tetapi tidak sampai ke punggung sendiri
  await p.eval(() => { const s = __game.seated; __game.lookAt(s.x + 0.4, 1.1, s.z + 3); }); await sleep(200);
  const yaw = await p.eval(() => { const e = __game.camera.rotation.clone(); e.reorder('YXZ'); return e.y; });
  t.expect(Math.abs(Math.abs(yaw) - 1.95) < 0.02, `orang pertama: menoleh paling jauh ±112° (${(yaw * 57.3).toFixed(0)}°)`);

  // Tombol jalan = berdiri; tombol yang masih ditahan sejak mendekat tidak langsung membatalkan duduk
  await p.page.keyboard.down('KeyD'); await sleep(900); await p.page.keyboard.up('KeyD');
  t.expect(await p.g('!__game.seated && __game.cuking.pose === "stand"'), 'tekan tombol jalan → berdiri dan berjalan');
  await stand(p, own.x + 0.68, own.z, own.x, 0.5, own.z, 'seat');
  await p.eval(() => { __game.moveState.forward = true; });
  await p.press('KeyE', 1, 1300);
  const held = await p.g('!!__game.seated');
  await p.eval(() => { __game.moveState.forward = false; }); await sleep(200);
  t.expect(held, 'tombol maju yang masih ditahan tidak membatalkan duduk');

  // Berpindah tempat / babak saat duduk → selalu berdiri kembali
  await p.eval(() => __game.teleport(0, 1)); await sleep(300);
  const v = await p.g('({ s: __game.seated, c: __game.cuking.pose, y: __game.view.cam[1] })');
  t.expect(!v.s && v.c === 'stand' && Math.abs(v.y - 1.5) < 0.03, 'dipindahkan cerita saat duduk → berdiri, tinggi mata normal');

  // Mika: kursinya terisi, kursi di sebelahnya bebas
  const m = await p.g('__game.mika');
  t.expect(await stand(p, -0.75, -2.5, m.x, 1.1, m.z) === 'npc', 'dekat Mika & menatap Mika → "Ngobrol dengan Mika"');
  t.expect(await stand(p, -0.88, -2.3, -0.88, 0.5, -3.3, 'seat') === 'seat', 'menatap kursi di sebelah Mika → bisa duduk di sampingnya');
  await sit(p);
  t.expect(await p.g('__game.mika.pose === "sitting" && Math.hypot(__game.mika.x - __game.cuking.x, __game.mika.z - __game.cuking.z) > 0.45'), 'duduk di samping Mika tanpa bertumpuk');
  await up(p);
  t.expect(await stand(p, m.x, -2.3, m.x, 0.5, m.z) === 'npc', 'kursi yang diduduki Mika tidak ditawarkan');

  // Kursi piket yang miring dirapikan dulu
  const k = (await p.g('__game.piket.chairs'))[0];
  t.expect(await stand(p, k.x, k.z + 0.75, k.x, 0.5, k.z) === 'piket', 'kursi miring → "Rapikan kursi" didahulukan');

  // Siswa yang sedang duduk
  await p.eval(() => __game.setClock(845)); await p.waitFor('__game.students["XI-C"].visible', 8000);
  const taken = await p.g('__game.seats.list.filter(s => s.taken && s.id.startsWith("XI-C")).length');
  t.expect(taken === 4, `rapat OSIS di XI-C: ${taken} kursi terisi anggota tidak bisa diduduki`);

  // Bangku kedua di taman Epilog; bangku Mika tetap bagian cerita
  await p.eval(() => __game.switchState('EPILOG_TAMAN'));
  await p.waitFor('__game.state === "EPILOG_TAMAN" && !__game.pending', 15000);
  await sleep(3500); await p.playDialog();
  t.expect(await stand(p, 3.4, 102.4, 3.5, 0.5, 103, 'seat') === 'seat' && await sit(p), 'taman: bangku kedua bisa diduduki');
  await up(p);
  t.expect(await stand(p, -3, 95.8, -3.5, 0.5, 97, 'bench') === 'bench', 'taman: bangku Mika tetap "Duduk di samping Mika"');
  noErrors(t, p);
  await p.close();
}

// ═══ Ponsel: ✋ untuk duduk, joystick untuk berdiri ═══
async function touch(t) {
  const p = await t.open({ query: 'touch=1', viewport: { width: 844, height: 390, isMobile: true, hasTouch: true } });
  await p.waitFor('__game.cuking.loaded', 60000);
  await p.eval(() => { __game.session.freeRoam = true; __game.switchState('JALAN_JALAN'); document.getElementById('title-screen').style.display = 'none'; });
  await p.waitFor('__game.state === "JALAN_JALAN" && !__game.pending', 15000);
  await sleep(1200);
  const s = await p.g('__game.seats.list.find(s => s.id === "XI-D-17")');
  await stand(p, s.x, s.z + 0.75, s.x, 0.5, s.z, 'seat');
  const at = id => p.eval(i => { const b = document.getElementById(i).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, id);
  const [bx, by] = await at('tbtn-act');
  await p.page.touchscreen.tap(bx, by);
  t.expect(await p.waitFor('__game.seated && __game.interaction === "stand"', 4000), 'ponsel: ketuk ✋ → duduk');
  await sleep(300); await p.shot('duduk-03-ponsel');
  const [jx, jy] = await at('touch-joy');
  await p.page.touchscreen.touchStart(jx, jy);
  await p.page.touchscreen.touchMove(jx, jy + 45); await sleep(900);
  await p.page.touchscreen.touchEnd();
  t.expect(await p.waitFor('!__game.seated && __game.cuking.pose === "stand"', 4000), 'ponsel: dorong joystick → berdiri');
  noErrors(t, p);
  await p.close();
}
