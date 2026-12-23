// Denah & jendela: gedung berbentuk satu persegi panjang (dua deret kelas sejajar
// mengapit lorong), kelas cabang MENYAMPING dengan jendela luar di kiri murid, dan
// setiap jendela adalah lubang nyata yang terhubung logis dengan apa yang ada tepat
// di baliknya — halaman di sisi yang benar, atau isi kelas sebelah (jendela dalam).
import { sleep } from '../lib.mjs';

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};
const near = (a, b, eps = 0.01) => Math.abs(a - b) < eps;

export default async function (t) {
  const p = await t.open();
  await p.startNew();
  await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
  await sleep(2000);

  // ── Bentuk gedung: satu persegi panjang tanpa celah & tanpa tumpang tindih ──
  const fp = await p.g('__game.floorplan');
  const B = fp.building, area = b => (b.x1 - b.x0) * (b.z1 - b.z0);
  const sum = fp.blocks.reduce((s, b) => s + area(b), 0) + area(fp.teras);
  t.expect(near(sum, area(B), 0.05), `blok + teras menutup tapak gedung persis (${sum.toFixed(2)} / ${area(B).toFixed(2)} m²)`);
  let overlap = 0;
  for (let i = 0; i < fp.blocks.length; i++) for (let j = i + 1; j < fp.blocks.length; j++) {
    const a = fp.blocks[i], b = fp.blocks[j];
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    if (ox > 0.01 && oz > 0.01) overlap++;
  }
  t.expect(overlap === 0, 'tidak ada blok bangunan yang bertumpuk');
  const blk = Object.fromEntries(fp.blocks.map(b => [b.id, b]));
  t.expect(near(blk['XI-A'].x0, blk['XI-D'].x0) && near(blk['XI-A'].x1, blk['XI-D'].x1)
    && near(blk['XI-C'].x0, blk['XI-E'].x0) && near(blk['XI-C'].x1, blk['XI-E'].x1), 'dua deret kelas lurus (XI-A/XI-D dan XI-C/XI-E segaris)');
  t.expect(near(blk['XI-A'].z0, blk['XI-C'].z0) && near(blk['XI-D'].z1, blk['XI-E'].z1), 'kedua deret sejajar (kelas berhadapan di seberang lorong)');
  t.expect(near(blk.toilet.z1, B.z1) && near(blk.kantin.z1, B.z1) && near(blk['ruang-guru'].z0, B.z0) && near(blk['XI-B'].z0, B.z0),
    'kedua ujung gedung rata (ruang guru & toilet/gudang menggenapkan persegi panjang)');
  t.expect(fp.locked.map(d => d.id).join() === 'toilet,gudang', 'pintu toilet & gudang di lorong (terkunci)');

  // ── Kelas cabang menyamping: murid menghadap sejajar lorong, jendela luar di KIRI murid ──
  for (const [id, r] of Object.entries(fp.rooms)) {
    const left = [r.face[1], -r.face[0]]; // kiri = (fz, -fx) di dunia ini (+Z utara, kanan pemain = -X saat menghadap utara)
    t.expect(r.face[0] === 0 && r.windowWall === 'left' && near(left[0], r.windowDir[0]) && near(left[1], r.windowDir[1]),
      `${id}: menghadap ${r.face[1] > 0 ? 'utara' : 'selatan'}, jendela luar di kiri murid`);
    t.expect(fp.doors[id].wall === 'right', `${id}: pintu di dinding panjang sisi lorong`);
    t.expect(near(fp.doors[id].at, -5.8, 0.05), `${id}: pintu di ujung depan, samping dinding papan tulis (z lokal ${fp.doors[id].at})`);
  }

  // ── Audit jendela ──
  const audit = await p.g('__game.windowAudit');
  t.expect(audit.ok, 'audit denah: semua jendela konsisten dengan ruang di baliknya' + (audit.ok ? '' : ': ' + audit.problems.join(' | ')));
  const wins = await p.g('__game.windows');
  const ext = room => wins.filter(w => w.room === room && w.kind === 'exterior');
  const VIEW = { 'XI-B': 'lapangan', 'XI-A': 'parkir', 'XI-C': 'lapangan', 'XI-D': 'kebun', 'XI-E': 'taman-timur', kantin: 'taman-timur' };
  for (const [room, sees] of Object.entries(VIEW)) {
    const list = ext(room);
    t.expect(list.length >= 2 && list.every(w => w.sees === sees), `${room}: ${list.length} jendela luar menghadap ${sees}`);
  }
  const views = new Set(wins.filter(w => w.kind === 'exterior').map(w => w.sees));
  t.expect(views.size >= 4, `pemandangan berbeda tiap sisi gedung: ${[...views].join(', ')}`);
  const corr = wins.filter(w => w.room === 'lorong');
  t.expect(corr.length === 8 && corr.every(w => w.kind === 'interior'), 'semua jendela lorong adalah jendela dalam (lorong diapit kelas)');
  t.expect(corr.map(w => w.sees).sort().join() === 'XI-A,XI-A,XI-C,XI-C,XI-D,XI-D,XI-E,XI-E', 'dua jendela dalam per kelas cabang');
  for (const w of corr) {
    const mate = wins.find(o => o.room === w.sees && o.kind === 'interior' && o.sees === 'lorong' && Math.abs(o.c[2] - w.c[2]) < 0.05);
    t.expect(!!mate, `dinding ${w.sees} ikut berlubang di titik yang sama (z = ${w.c[2]})`);
  }

  // ── Sinar menembus kaca: dari lorong ke isi kelas, dari kelas ke halaman ──
  // (sinar digeser 0.3 m dari tengah jendela — tengahnya tiang kusen)
  const ray = (o, d) => p.eval(([o, d]) => __game.rayProbe(o, d), [o, d]);
  let r = await ray([-2.6, 1.85, 12.3], [1, 0, 0]);
  t.expect(r.owner === 'kelas-XI-C' && r.dist > 9, `lorong z=12: pandangan tembus ke dalam XI-C (${r.owner}, ${r.dist} m)`);
  r = await ray([-5.0, 1.85, 16.6], [-1, 0, 0]);
  t.expect(r.owner === 'kelas-XI-A' && r.dist > 9, `lorong z=16.3: pandangan tembus ke dalam XI-A (${r.owner}, ${r.dist} m)`);
  r = await ray([-5.0, 1.85, 27.5], [-1, 0, 0]);
  t.expect(r.owner === 'kelas-XI-D' && r.dist > 9, `lorong z=27.2: pandangan tembus ke dalam XI-D (${r.owner}, ${r.dist} m)`);
  r = await ray([-2.6, 1.85, 30.7], [1, 0, 0]);
  t.expect(r.owner === 'kelas-XI-E' && r.dist > 9, `lorong z=31: pandangan tembus ke dalam XI-E (${r.owner}, ${r.dist} m)`);
  r = await ray([3.5, 1.75, 0.35], [1, 0, 0]);
  t.expect(r.owner === 'halaman-sekolah' && r.dist > 10, `XI-B: lewat teras, lapangan di luar jendela (${r.dist} m)`);
  r = await ray([7.6, 1.75, 14.45], [1, 0.03, 0]);
  t.expect(r.owner === 'halaman-sekolah' && r.dist > 10, `XI-C: lapangan di luar jendela (${r.dist} m)`);
  r = await ray([-15.3, 1.75, 28.6], [-1, 0, 0]);
  t.expect(r.owner === 'halaman-sekolah' && r.dist > 2, `XI-D: kebun di luar jendela (${r.dist} m)`);
  r = await ray([-2.6, 1.85, 22.0], [1, 0, 0]);
  t.expect(r.owner === 'lorong' && r.dist < 1, 'dinding lorong tanpa jendela tetap padat');
  r = await ray([-3.8, 1.2, 39.6], [-1, 0, 0]);
  t.expect(r.dist !== null && r.dist < 2.5 && r.owner !== 'halaman-sekolah', `pintu toilet padat, bukan lubang ke luar (${r.owner}, ${r.dist} m)`);

  // ── Halaman sekolah, atap tunggal & teras ──
  const ex = await p.g('__game.exterior');
  t.expect(ex.visible && ex.trees >= 25, `halaman sekolah tampil (${ex.trees} pohon)`);
  t.expect(ex.roofs.length === 1 && ex.roofs[0].ridge === 'z' && near(ex.roofs[0].ridgeAt, -3.8, 0.05),
    `satu atap pelana untuk seluruh gedung, bubungan di atas lorong (x = ${ex.roofs[0] && ex.roofs[0].ridgeAt})`);
  t.expect(ex.teras.columns >= 4 && near(ex.teras.x1, B.x1), `teras beratap di sisi jendela XI-B (${ex.teras.columns} tiang)`);
  t.expect(ex.lampPosts >= 6, `lampu taman (${ex.lampPosts})`);

  // ── Kelas lain hidup: lampu mengikuti jam cerita ──
  let rooms = await p.g('__game.rooms');
  t.expect(rooms['XI-C'] === true && rooms['XI-D'] === false && rooms['XI-A'] === true, `13.30: XI-A & XI-C menyala, XI-D gelap (${JSON.stringify(rooms)})`);
  await p.eval(() => __game.setClock(866));
  await sleep(400);
  rooms = await p.g('__game.rooms');
  t.expect(rooms['XI-A'] === false && rooms['XI-E'] === true, `14.26: piket XI-A selesai, ekskul XI-E mulai (${JSON.stringify(rooms)})`);
  await p.eval(() => __game.setClock(812));
  await sleep(300);

  // ── Pintu ganda kelas cabang: celahnya bisa dilewati, dinding di sampingnya padat ──
  await p.eval(async () => {
    const w = await import('/src/world.js');
    for (const d of w.corridorDoors) w.openCorridorDoor(d, { instant: true });
  });
  await sleep(300);
  const col = await p.eval(() => {
    const [a, c, dd, e] = __game.corridorDoorPos, hit = (x, z) => __game.checkCollision(x, z, true);
    return {
      doors: [hit(a.x - 0.1, a.z), hit(c.x + 0.15, c.z), hit(dd.x - 0.1, dd.z), hit(e.x + 0.15, e.z)],
      // bekas letak pintu lama (tengah dinding panjang) kini dinding padat
      walls: [hit(-6.0, 12.0), hit(-1.55, 17.0), hit(-1.55, 27.0), hit(-6.0, a.z + 1.4), hit(-1.55, c.z - 1.4)],
    };
  });
  t.expect(col.doors.every(h => !h) && col.walls.every(Boolean), `pintu keempat kelas cabang bisa dilewati, dinding di sekitarnya padat (${JSON.stringify(col)})`);

  // ── Interaksi jendela sesuai jenisnya + petunjuk gembok lewat jendela XI-C ──
  await p.ensureLock();
  await p.eval(() => { __game.teleport(-2.7, 12.0); __game.lookAt(-1.78, 1.9, 12.0); });
  t.expect(await p.waitInteraction('inspect') && /Intip/.test(await p.g('document.getElementById("ip-inner").textContent')),
    'jendela dalam lorong: "Intip ke Dalam Kelas"');
  await p.shot('denah-01-lorong-ke-xic');
  await p.eval(() => { __game.teleport(7.4, 14.15); __game.lookAt(8.45, 1.8, 14.15); });
  await sleep(500);
  t.expect(/Luar Jendela/.test(await p.g('document.getElementById("ip-inner").textContent')), 'jendela luar kelas cabang: "Lihat ke Luar Jendela"');
  await p.shot('denah-02-xic-ke-lapangan');
  await p.eval(() => { __game.teleport(-2.6, 14.4); __game.lookAt(-1.7, 1.9, 14.4); });
  await p.waitInteraction();
  await p.press('KeyE');
  await sleep(1400);
  await p.shot('denah-03-flipchart-osis');
  await p.press('KeyE');
  await sleep(700);
  t.expect((await p.g('__game.gameState.clues')).includes('bulan'), 'flipchart rapat OSIS di XI-C (lewat jendela lorong) memberi petunjuk BULAN');
  await p.eval(() => { __game.teleport(3.6, 0.35); __game.lookAt(9, 1.6, 0.5); });
  await sleep(600);
  await p.shot('denah-04-xib-ke-teras');

  // ── Taman epilog: halaman gedung disembunyikan (taman punya langit sendiri) ──
  await p.eval(() => { const s = __game.gameState; s.noteRead = true; s.labirinWon = true; s.affectionPoints = 50; __game.switchState('EPILOG_TAMAN'); });
  await p.waitFor('!__game.pending', 15000);
  await sleep(1500);
  t.expect((await p.g('__game.exterior')).visible === false, 'di taman epilog halaman gedung tidak ikut tampil');
  noErrors(t, p);
  await p.close();
}
