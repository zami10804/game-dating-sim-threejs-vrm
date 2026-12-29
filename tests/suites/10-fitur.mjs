// Fitur tambahan: denah (M), Oyen si kucing, suara mengikuti ruangan, congklak
// lawan Rara di kantin, log playtest lokal, Pilih Babak, Galeri (Alur & Musik),
// balasan surat M setelah True End, dan Jalan-jalan Sore (halaman bisa dikunjungi).
import { sleep } from '../lib.mjs';

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};

export default async function (t) {
  // ═══ Sesi 1: permainan baru ═══
  const p = await t.open();
  t.expect(await p.g('getComputedStyle(document.getElementById("btn-freeroam")).display === "none"'), 'belum pernah tamat: tombol Jalan-jalan Sore tersembunyi');
  await p.startNew();
  await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
  await sleep(2500);
  await p.ensureLock();

  // ── Oyen berjemur di teras, terlihat dari jendela XI-B ──
  const cat1 = await p.g('__game.cat');
  t.expect(cat1.spot === 'teras' && cat1.visible, `Babak 1: Oyen di bangku teras (${cat1.x}, ${cat1.z})`);
  await p.eval(() => { __game.teleport(3.9, -3.4); __game.lookAt(6.6, 0.6, -3.9); });
  await sleep(800);
  await p.shot('fitur-01-oyen-teras');

  // ── Suara mengikuti ruangan: dekat jendela luar XI-B → suara lapangan ──
  await p.eval(() => { __game.teleport(4.2, 0); });
  await sleep(600);
  const sw = await p.g('__game.soundscape');
  t.expect(sw.outside > 0.6 && sw.view === 'lapangan', `dekat jendela XI-B: suara luar ${sw.outside} (${sw.view})`);
  await p.eval(() => { __game.teleport(-2.5, -1); });
  await sleep(600);
  const sc = await p.g('__game.soundscape');
  t.expect(sc.outside < 0.05, `tengah kelas: suara luar hilang (${sc.outside})`);

  // ── Denah [M] ──
  await p.press('KeyM'); await sleep(500);
  const m1 = await p.g('__game.map');
  t.expect(m1.open && await p.g('document.querySelector("#denah .dn-where").textContent.includes("XI-B")'), 'tombol M membuka denah — "Kamu di: XI-B"');
  await p.shot('fitur-02-denah');
  await p.press('KeyM'); await sleep(400);
  t.expect(!(await p.g('__game.map.open')) && !(await p.g('__game.session.panel')), 'tombol M menutup denah lagi');

  // ── Babak 2: lorong ──
  await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2', { restore: true }); });
  await p.waitFor('!__game.pending', 15000); await sleep(2500);
  await p.ensureLock();
  await p.eval(() => __game.saveCheckpoint('B2'));
  const cs = await p.g('JSON.parse(localStorage.getItem("surat-dari-m.save.v1")).chapterSaves');
  t.expect(cs && cs.B2 && cs.B2.id === 'B2' && Array.isArray(cs.B2.backlog) && cs.B2.backlog.length === 0, 'checkpoint B2 juga disimpan untuk Pilih Babak (tanpa riwayat dialog)');

  // Gumaman rapat OSIS di XI-C terdengar dari lorong
  await p.eval(() => { __game.teleport(-2.4, 13.2); });
  await p.waitFor('__game.soundscape.murmur > 0.25', 8000);
  const sm = await p.g('__game.soundscape');
  t.expect(sm.murmur > 0.25, `dekat jendela XI-C (rapat OSIS): gumaman ${sm.murmur}`);
  await p.eval(() => { __game.teleport(-3.8, 44); });
  t.expect(await p.waitFor('__game.soundscape.murmur < 0.05', 8000), 'ujung lorong: gumaman hilang');

  // ── Oyen tidur di lorong — bisa dielus ──
  const cat2 = await p.g('__game.cat');
  t.expect(cat2.spot === 'lorong' && cat2.visible, `Babak 2: Oyen tidur di lorong (${cat2.x}, ${cat2.z})`);
  await p.eval(c => { __game.teleport(c.x - 0.9, c.z); __game.lookAt(c.x, 0.15, c.z); }, cat2);
  await sleep(700);
  const lbl = await p.g('document.getElementById("ip-label") && document.getElementById("ip-label").textContent');
  t.expect(await p.g('__game.interaction') === 'inspect' && /Elus Kucing/.test(lbl || ''), `prompt: "${lbl}"`);
  await p.shot('fitur-03-oyen-lorong');
  await p.press('KeyE'); await sleep(900);
  t.expect(await p.g('__game.cat.purring') && await p.g('!!__game.achievements.kucing'), 'mengelus Oyen: mendengkur + pencapaian "Teman Berbulu"');
  await p.press('KeyE'); await sleep(500);
  t.expect(!(await p.g('__game.session.panel')), 'renungan ditutup');

  // ── Congklak lawan Rara di kantin ──
  await p.ensureLock();
  const door = (await p.g('__game.corridorDoorPos'))[4];
  await p.eval(d => { __game.teleport(d.x - 0.9, d.z); __game.lookAt(d.x, 1.2, d.z); }, door);
  await p.waitInteraction();
  await p.press('KeyE'); await sleep(1500);
  await p.waitFor('__game.rara.loaded && __game.rara.visible', 30000);
  await p.ensureLock();
  await p.eval(() => { __game.teleport(5.5, 42.9); __game.lookAt(6.6, 0.8, 42.45); });
  await sleep(600);
  t.expect(await p.g('__game.interaction') !== 'congklak', 'papan congklak belum bisa dimainkan sebelum menyapa Rara');
  await p.eval(() => { __game.teleport(5.5, 43.2); __game.lookAt(6.9, 1.35, 43.75); });
  await p.waitInteraction();
  await p.press('KeyE'); await sleep(900);
  await p.playDialog([2]);
  await p.ensureLock();
  await p.eval(() => { __game.teleport(5.5, 42.9); __game.lookAt(6.6, 0.8, 42.45); });
  t.expect(await p.waitInteraction('congklak'), 'di dekat papan: "Main Congklak dengan Rara"');
  await p.shot('fitur-04-papan-congklak');
  const c0 = await p.g('__game.clock');
  await p.press('KeyE'); await sleep(900);
  await p.playDialog();
  t.expect(await p.waitFor('window.__mg && __mg.id === "congklak"', 5000), 'minigame congklak dimulai setelah tantangan Rara');
  const b0 = await p.g('__mg.board');
  t.expect(b0.length === 16 && b0[7] === 0 && b0[15] === 0 && b0.slice(0, 7).every(v => v === b0[0]), `papan 2×7 + 2 lumbung (${b0[0]} biji per lubang)`);
  await p.eval(() => { __mg.fast(); __mg.move(2); });
  await sleep(900);
  const b1 = await p.g('__mg.board');
  t.expect(b1[2] !== b0[2] || b1[7] > 0, 'langkah pertama menyebar biji');
  await p.shot('fitur-05-congklak');
  await p.eval(() => __mg.finishNow(true)); await sleep(900);
  t.expect(await p.g('__mg.outcome') === 'won', 'congklak: panel hasil menang');
  await p.eval(() => __mg.choose('continue')); await sleep(900);
  t.expect(await p.g('__game.dialogActive && __game.dialog.who === "rara"'), 'Rara menanggapi hasilnya');
  await p.playDialog();
  t.expect(await p.g('__game.gameState.congklak') === 'menang' && await p.g('!!__game.achievements.congklak'), 'hasil tersimpan + pencapaian "Jago Congklak"');
  t.expect(await p.g('__game.clock') >= c0 + 5, 'congklak memakan ±5 menit cerita');
  t.expect(!(await p.g('__game.session.panel')) && !(await p.g('window.__mg && __mg.id === "congklak"')), 'kembali menjelajah');

  // ── Log playtest lokal ──
  const types = await p.eval(async () => (await import('/src/playlog.js')).getPlaylog().map(e => e.type));
  t.expect(types.includes('sesi') && types.includes('babak') && types.includes('pilihan') && types.includes('minigame'),
    `log playtest mencatat sesi/babak/pilihan/minigame (${types.length} catatan)`);
  const csv = await p.eval(async () => (await import('/src/playlog.js')).playlogCSV());
  t.expect(/^\uFEFFwaktu,sesi,detik,jenis,data/.test(csv) && csv.split('\r\n').length === types.length + 1, 'ekspor CSV: kepala kolom + satu baris per catatan');
  noErrors(t, p);

  // ═══ Pilih Babak (muat ulang → layar judul) ═══
  await p.page.reload({ waitUntil: 'domcontentloaded' });
  await p.page.waitForFunction(() => window.__game, { timeout: 90000 });
  await sleep(800);
  t.expect(await p.g('getComputedStyle(document.getElementById("btn-chapters")).display !== "none"'), 'layar judul: tombol "📖 Pilih Babak" muncul');
  await p.click('#btn-chapters', 400);
  const items = await p.g('[...document.querySelectorAll("#mn-chapters .ch-item")].map(b => ({ id: b.dataset.ch, off: b.disabled }))');
  t.expect(items.length === 6 && !items[0].off && !items[1].off && items[2].off, 'daftar babak: B1 & B2 terbuka, B3 terkunci');
  await p.shot('fitur-06-pilih-babak');
  await p.click('#mn-chapters [data-ch="B2"]', 500);
  await p.page.waitForSelector('#intro-btn', { visible: true, timeout: 60000 });
  await sleep(900);
  await p.page.click('#intro-btn');
  await sleep(1200);
  await p.ensureLock();
  t.expect(await p.waitFor('__game.state === "EKSPLORASI_2"', 20000), 'Pilih Babak → mulai dari awal Babak 2');
  t.expect(await p.g('__game.checkpoint && __game.checkpoint.fromChapterSelect === true'), 'checkpoint aktif ditandai dari Pilih Babak');
  await p.close();

  // ═══ Sesi 2: Galeri (Alur & Musik) + balasan surat M ═══
  const q = await t.open({ seed: { endings: { BEST: 1, A: 1, B: 1, S: 1 }, trueEnd: 'tetap', playCount: 5, chapterSaves: {} } });
  await q.click('#btn-gallery', 400);
  await q.click('#mn-gallery [data-tab="flow"]', 300);
  const fl = await q.g('({ nodes: document.querySelectorAll("#mn-gallery .fl-node").length, off: document.querySelectorAll("#mn-gallery .fl-node.off").length, ends: document.querySelectorAll("#mn-gallery .fl-end:not(.off)").length })');
  t.expect(fl.nodes === 6 && fl.off === 0 && fl.ends === 4, `Galeri → Alur: 6 babak & 4 ending tercapai (${JSON.stringify(fl)})`);
  await q.shot('fitur-07-galeri-alur');
  await q.click('#mn-gallery [data-tab="music"]', 300);
  t.expect(await q.g('document.querySelectorAll("#mn-gallery .jb-item").length') === 10, 'Galeri → Musik: 10 trek');
  await q.click('#mn-gallery [data-track="epilog-mika"]', 400);
  t.expect(await q.g('__game.jukebox') === 'epilog-mika' && await q.g('!!document.querySelector("#mn-gallery .jb-item.on")'), 'jukebox memutar "Tema Senja + Mika"');
  await q.shot('fitur-08-galeri-musik');
  await q.click('#mn-gallery [data-track="epilog-mika"]', 300);
  t.expect(await q.g('__game.jukebox') === null, 'klik lagi: jukebox berhenti');
  await q.click('#mn-gallery [data-tab="endings"]', 300);
  await q.click('#mn-gallery [data-a="reply"]', 500);
  t.expect(await q.g('document.getElementById("letter-reply").classList.contains("show")'), 'kartu True End: "Tulis balasan untuk M" membuka surat balasan');
  await q.page.type('#letter-reply textarea', 'Mika, terima kasih sudah menunggu.');
  await q.shot('fitur-09-balasan');
  await q.click('#letter-reply [data-a="save"]', 600);
  const rep = await q.g('JSON.parse(localStorage.getItem("surat-dari-m.save.v1")).letterReply');
  t.expect(rep && /terima kasih/.test(rep.text) && await q.g('!!__game.achievements.balasan'), 'balasan tersimpan + pencapaian "Surat Balasan"');
  t.expect(await q.g('document.querySelector("#mn-gallery .mn-card.wide").textContent.includes("terima kasih")'), 'kartu True End menampilkan balasanmu');
  await q.press('Escape'); await sleep(300);

  // Mode Minigame: congklak ikut sebagai permainan ke-5
  await q.click('#btn-minigame', 400);
  await q.click('#mn-minigame [data-play="congklak"]', 700);
  t.expect(await q.g('window.__mg && __mg.id === "congklak" && __game.session.minigameMode'), 'Mode Minigame: congklak bisa dimainkan');
  await q.eval(() => __mg.finishNow(false)); await sleep(800);
  await q.eval(() => __mg.choose('continue')); await sleep(700);
  const st = await q.g('__game.minigameStats.congklak');
  t.expect(st && st.played === 1 && st.won === 0, 'statistik congklak tercatat (kalah)');
  noErrors(t, q);
  await q.close();

  // ═══ Sesi 3: Jalan-jalan Sore — sekolah & halaman tanpa cerita ═══
  const w = await t.open({ seed: { endings: { BEST: 1 }, playCount: 1 } });
  t.expect(await w.g('getComputedStyle(document.getElementById("btn-freeroam")).display !== "none"'), 'sudah tamat: tombol "🌳 Jalan-jalan Sore" muncul di layar judul');
  await w.page.click('#btn-freeroam');
  await w.page.waitForSelector('#intro-btn', { visible: true, timeout: 90000 });
  await sleep(900);
  t.expect(await w.g('/jalan-jalan saja/i.test(document.getElementById("intro-screen").innerText) && /Jalan-jalan/i.test(document.getElementById("intro-btn").textContent)'),
    'tanpa cutscene; layar intro khusus Jalan-jalan Sore');
  await w.page.click('#intro-btn');
  await sleep(1500);
  await w.ensureLock();
  await w.waitFor('__game.state === "JALAN_JALAN"', 15000);
  await sleep(2500);
  const fr = await w.g('__game.freeRoam');
  const dr = await w.g('__game.doors');
  t.expect(fr && fr.yard && fr.far >= 150 && fr.bounds.xMax > 40 && fr.bounds.zMax > 55, `mode bebas: batas = seluruh halaman (${fr && fr.bounds.xMin}…${fr && fr.bounds.xMax}, ${fr && fr.bounds.zMin}…${fr && fr.bounds.zMax})`);
  t.expect(dr.back && dr.end && dr.canteen && dr.corridor.every(Boolean), 'semua pintu terbuka, termasuk pintu ujung lorong');
  t.expect(!(await w.g('__game.mika && __game.mika.visible')) && (await w.g('__game.cat.spot')) === 'teras', 'tanpa Mika; Oyen tidur di bangku teras');
  t.expect(await w.g('__game.clock === 885 && __game.clockCap === 885 && __game.chapter === "JJ"') && await w.g('getComputedStyle(document.getElementById("hud-heart")).display === "none"'),
    'jam berhenti di 14.45, tanpa poin afeksi di HUD');
  await w.shot('fitur-10-jalan-jalan-teras');

  // Uji banjir: dengan pintu ujung DITUTUP, tidak ada satu titik pun di dalam gedung yang bisa dicapai dari halaman
  const leak = await w.page.evaluate(async () => {
    const fp = await import('/src/floorplan.js');
    const wd = await import('/src/world.js');
    const col = await import('/src/collision.js');
    const B = __game.freeRoam.bounds, S = 0.2;
    const nx = Math.floor((B.xMax - B.xMin) / S) + 1, nz = Math.floor((B.zMax - B.zMin) / S) + 1;
    const flood = () => {
      const seen = new Uint8Array(nx * nz), q = [];
      const i0 = Math.round((20 - B.xMin) / S), k0 = Math.round((-20 - B.zMin) / S);
      seen[k0 * nx + i0] = 1; q.push(i0, k0);
      for (let h = 0; h < q.length;) {
        const i = q[h++], k = q[h++];
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di, b = k + dk;
          if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
          if (col.checkCollision(B.xMin + a * S, B.zMin + b * S, true)) { seen[b * nx + a] = 2; continue; }
          seen[b * nx + a] = 1; q.push(a, b);
        }
      }
      return seen;
    };
    wd.doors.endOpen = false;
    const closed = flood();
    wd.doors.endOpen = true;
    const open = flood();
    let leaks = 0, rooms = new Set(), pockets = 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const x = B.xMin + i * S, z = B.zMin + k * S, id = k * nx + i, blk = fp.blockAt(x, z);
      if (closed[id] === 1 && blk) leaks++;
      if (open[id] === 1 && blk) rooms.add(blk.id);
      if (!blk && open[id] !== 1 && !col.checkCollision(x, z, true)) pockets++;
    }
    return { leaks, rooms: [...rooms].sort(), pockets };
  });
  t.expect(leak.leaks === 0, `pintu ujung ditutup: 0 titik di dalam gedung bisa dicapai dari halaman (bocor ${leak.leaks})`);
  t.expect(leak.rooms.length === 7 && leak.pockets === 0, `pintu ujung terbuka: ${leak.rooms.join(', ')} bisa dicapai; ${leak.pockets} kantong halaman terkurung`);

  // Berjalan keluar lewat pintu ujung lorong
  await w.eval(() => { __game.teleport(-3.8, 44.2); __game.lookAt(-3.8, 1.5, 60); });
  await sleep(300);
  await w.page.keyboard.down('KeyW'); await sleep(2600); await w.page.keyboard.up('KeyW');
  await sleep(500);
  const out = await w.eval(async () => {
    const { groundAt } = await import('/src/exterior.js');
    const p = __game.player;
    return { z: __game.camera.position.z, amb: __game.freeRoam.ambience, surf: __game.steps.surface, want: groundAt(p.x, p.z), zone: __game.freeRoam.zone, sh: __game.exterior.shadows };
  });
  // Berhenti di selasar paving (z < 47.5) atau sudah di rumput — tergantung FPS; langkah harus cocok dengan tanahnya
  t.expect(out.z > 46.6 && out.amb === 'taman' && out.surf === out.want && out.zone === 'belakang', `keluar lewat pintu ujung: z ${out.z.toFixed(1)}, suasana ${out.amb}, langkah ${out.surf} (tanah ${out.want}), ${out.zone}`);
  t.expect(out.sh.receive && out.sh.cast, `di halaman: tanah menerima bayangan, pohon & perabot melemparnya (${JSON.stringify(out.sh)})`);

  // Bunyi langkah per permukaan halaman
  const surfs = [];
  for (const [x, z, want] of [[6.5, -1, 'keramik'], [-8, 46.8, 'paving'], [20, 0, 'paving'], [30, 30, 'rumput']]) {
    await w.eval((x, z) => __game.teleport(x, z), x, z);
    await w.waitFor(`__game.steps.surface === ${JSON.stringify(want)}`, 3000);
    surfs.push(`${want}:${await w.g('__game.steps.surface')}`);
  }
  t.expect(surfs.every(s => s.split(':')[0] === s.split(':')[1]), `langkah: teras keramik, selasar & lapangan paving, rumput (${surfs.join(', ')})`);

  // Isi ruangan di balik dinding tidak digambar dari halaman — tetapi tetap ada lewat jendela & di dalam
  await w.eval(() => { __game.teleport(-1, -16); __game.lookAt(-1, 2, -7); });
  await w.waitFor('__game.roomCull && __game.roomCull.every(r => !r.shown)', 3000);
  const cullFront = await w.g('__game.roomCull');
  await w.eval(() => { __game.teleport(11, 14); __game.lookAt(7, 1.2, 14); });
  await w.waitFor('__game.roomCull.some(r => r.id === "XI-C" && r.shown)', 3000);
  const cullC = await w.g('__game.roomCull.filter(r => r.shown).map(r => r.id)');
  await w.eval(() => __game.teleport(-3.8, 30));
  await w.waitFor('__game.roomCull.every(r => r.shown) && !__game.exterior.shadows.cast', 3000);
  const cullIn = await w.g('({ all: __game.roomCull.every(r => r.shown), cast: __game.exterior.shadows.cast })');
  t.expect(cullFront.length >= 6 && cullFront.every(r => !r.shown && r.content > 0) && cullC.includes('XI-C') && !cullC.includes('XI-A') && cullIn.all && !cullIn.cast,
    `culling isi ruangan: depan ${cullFront.filter(r => r.shown).length}/${cullFront.length} tampil, jendela XI-C → [${cullC}], di lorong semua tampil & pohon tak berbayang`);

  // Enam sudut halaman → pencapaian "Penjelajah Sekolah"
  const yard = { lapangan: [20, 0], 'taman-timur': [25, 28], kebun: [-25, 35], parkir: [-26, 5], depan: [-1, -16] };
  for (const [, [x, z]] of Object.entries(yard)) {
    await w.eval((x, z) => __game.teleport(x, z), x, z);
    await w.waitFor(`__game.freeRoam.zone === ${JSON.stringify(Object.keys(yard).find(k => yard[k][0] === x))}`, 6000);
    await sleep(300);
    if (x === 20) {
      const sd = await w.g('__game.soundscape');
      t.expect(sd.view === 'lapangan' && sd.outside > 0.5, `di lapangan: suara lapangan (${sd.view}, ${sd.outside})`);
    }
  }
  await w.eval(() => __game.lookAt(-1, 2.2, -7));
  await sleep(400);
  await w.shot('fitur-11-jalan-jalan-gerbang');
  await sleep(3400);
  const fr2 = await w.g('__game.freeRoam');
  t.expect(fr2.visited.length === 6 && await w.g('!!__game.achievements.penjelajah'), `keenam sudut halaman didatangi (${fr2.visited.join(', ')}) → pencapaian "Penjelajah Sekolah"`);

  // Oyen di teras bisa dielus dari halaman
  await w.eval(() => { __game.teleport(7.445, -4.15); __game.lookAt(6.695, 0.6, -3.9); });
  await w.waitInteraction('inspect');
  const lbl2 = await w.g('document.getElementById("ip-label") && document.getElementById("ip-label").textContent');
  t.expect(await w.g('__game.interaction') === 'inspect' && /Elus Kucing/.test(lbl2 || ''), `teras: "${lbl2}"`);
  await w.press('KeyE'); await sleep(900);
  t.expect(await w.g('__game.cat.purring && !!__game.achievements.kucing'), 'Oyen di teras mendengkur saat dielus');
  await w.press('KeyE'); await sleep(500);
  await w.ensureLock();

  // Denah dari halaman, menu jeda tanpa poin
  await w.eval(() => { __game.teleport(20, 0); });
  await sleep(300);
  await w.press('KeyM'); await sleep(500);
  t.expect(await w.g('__game.map.open && document.querySelector("#denah .dn-where").textContent.includes("Lapangan")'), 'denah dari halaman: "Kamu di: halaman — Lapangan…"');
  await w.shot('fitur-12-jalan-jalan-denah');
  await w.press('KeyM'); await sleep(300);
  await w.ensureLock(); await sleep(200);
  await w.eval(() => document.exitPointerLock());
  await w.ensureUnlock(); await sleep(500);
  const sub = await w.g('document.getElementById("ov-sub").textContent');
  t.expect(/Jalan-jalan Sore/.test(sub) && !sub.includes('❤'), `menu jeda: "${sub.trim()}"`);
  t.expect(await w.g('__game.clock === 885 && __game.checkpoint === null'), 'jam tetap 14.45; tidak ada checkpoint cerita yang ditulis');
  noErrors(t, w);
  await w.close();
}
