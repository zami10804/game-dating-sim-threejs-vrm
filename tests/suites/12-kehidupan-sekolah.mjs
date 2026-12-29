// Kehidupan sekolah & misi sampingan: suara bicara, pengumuman Pak Darto, seragam Kamis,
// pilihan sinematik, langkah rekaman, overlay FPS, siswa per kelas, Mika menunggu (idle)
// & tersipu, HP + titipan (Nadia/Sinta/Rara), misi Oyen, papan "Siapa M?",
// Jalan-jalan bersama Mika + album, culling lorong dari halaman
import { sleep } from '../lib.mjs';

export default async function (t) {
  // ═══ Babak 1 ═══
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await p.ensureLock();

    // Seragam Kamis (atlas Mika diwarnai ulang) — cerah: batik, hujan: kardigan, opsi "asli"
    await p.waitFor('__game.mikaUniform && __game.mikaUniform.slots > 0', 30000);
    const u0 = await p.g('__game.mikaUniform');
    await p.eval(() => { __game.gameState.rainy = true; });
    await p.waitFor('__game.mikaUniform.current === "kardigan"', 3000);
    await p.eval(async () => (await import('/src/save.js')).setSetting('mikaOutfit', 'asli'));
    const uA = await p.g('__game.mikaUniform.current');
    await p.eval(async () => { (await import('/src/save.js')).setSetting('mikaOutfit', 'kamis'); __game.gameState.rainy = false; });
    await p.waitFor('__game.mikaUniform.current === "batik"', 3000);
    t.expect(u0.current === 'batik' && uA === 'asli', `seragam Mika: cerah ${u0.current} → hujan kardigan → "asli" ${uA} → kembali batik (${u0.slots} slot tekstur)`);

    // Pengaturan "Kompas & penanda tujuan" mati → penanda 3D ikut hilang (dulu tetap tampil
    // karena animasinya menimpa visible tiap frame)
    const markerVis = async (on) => {
      await p.eval(async (v) => (await import('/src/save.js')).setSetting('showGuide', v), on);
      await sleep(300);
      return p.eval(async () => { const m = (await import('/src/ui.js'))._objectiveMarker; return m ? m.visible : null; });
    };
    // Penanda surat baru dipasang setelah kartu babak selesai
    for (let i = 0; i < 60; i++) {
      if (await p.eval(async () => !!(await import('/src/ui.js'))._objectiveMarker)) break;
      await sleep(250);
    }
    const mOff = await markerVis(false);
    const mOn = await markerVis(true);
    t.expect(mOff === false && mOn === true, `penanda tujuan 3D mengikuti pengaturan panduan (mati: ${mOff}, nyala: ${mOn})`);

    // Catatan di meja (narasi surat memakai bunyi ketik, bukan suara tokoh)
    await p.eval(() => __game.teleport(0, 1.0));
    await p.waitInteraction('note');
    await p.press('KeyE');
    await p.playDialog();
    await p.ensureLock();

    // Pengumuman Pak Darto: bunyi "ding-dong" + gumaman suara penjaga (pemain sedang bebas bergerak)
    const vBefore = await p.g('__game.voice.utterances');
    await p.eval(() => __game.forceAnnouncement('piket'));
    await p.waitFor('__game.announce.played.includes("piket")', 8000);
    await sleep(2600);
    const vAfter = await p.g('__game.voice.utterances');
    t.expect(vAfter > vBefore, `pengumuman "piket" diputar & diucapkan (ucapan ${vBefore} → ${vAfter})`);

    // Langkah rekaman CC0 (Kenney) — dimuat & dipakai; sintesis hanya cadangan
    await p.waitFor('__game.steps.samples !== "loading"', 10000).catch(() => null);
    await p.eval(() => { __game.teleport(-3.8, 12); __game.lookAt(-3.8, 1.5, 30); });
    await sleep(600);
    const s0 = await p.g('__game.steps');
    await p.page.keyboard.down('KeyW'); await sleep(1600); await p.page.keyboard.up('KeyW');
    const s1 = await p.g('__game.steps');
    t.expect(s0.samples === 'ready' && s0.loaded === 10 && s1.sample > s0.sample && s1.last === 'teraso',
      `langkah: ${s0.loaded}/10 rekaman dimuat (${s0.samples}), ${s1.sample - s0.sample} langkah memakai rekaman, lantai lorong = ${s1.last}`);

    // Pilihan penting → bilah sinematik; suara bicara Mika selama dialog
    const v0 = await p.g('__game.voice');
    await p.eval(() => __game.teleport(-1.3, -2.55));
    await p.waitInteraction('npc');
    await p.press('KeyE');
    for (let i = 0; i < 30; i++) {
      if (await p.g('__game.dialog && __game.dialog.kind') === 'choice') break;
      await p.press('Space'); await sleep(350);
    }
    await sleep(900);
    const barsOn = await p.g('document.body.classList.contains("cine-bars")');
    const v1 = await p.g('__game.voice');
    t.expect(v1.syllables > v0.syllables, `suara bicara: ${v1.syllables - v0.syllables} suku kata selama dialog Mika`);
    await p.press('Digit1');
    const barsOff = !!await p.waitFor('!document.body.classList.contains("cine-bars")', 5000); // normalnya ±1,7 dtk
    t.expect(barsOn && barsOff, `pilihan penting: bilah sinematik tampil (${barsOn}) lalu hilang setelah memilih (${barsOff})`);

    // Overlay FPS untuk uji perangkat: FPS · ms · draw call · segitiga · tingkat grafis
    await p.eval(async () => (await import('/src/save.js')).setSetting('showFps', true));
    await sleep(1200);
    const fps = await p.g('__game.fpsText');
    const fi = await p.g('__game.frameInfo');
    t.expect(/^\d+ FPS · \d+ ms · \d+ draw · \d+k tri · \S+/.test(fps) && fi.calls > 0, `overlay FPS: "${fps}"`);
    await p.eval(async () => (await import('/src/save.js')).setSetting('showFps', false));
    t.expect(p.realErrors().length === 0, `babak 1: tanpa error konsol (${p.realErrors().slice(0, 2).join(' | ')})`);
    await p.close();
  }

  // ═══ Babak 2 ═══
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2'); });
    await sleep(300);
    await p.playDialog([1]);
    await p.ensureLock();
    await p.waitFor('!__game.pending', 15000);
    await p.eval(async () => {
      window.__w = await import('/src/world.js');
      window.__ph = await import('/src/phone.js');
      window.__npc = await import('/src/npc.js');
    });

    // Siswa (avatar VRoid) mengikuti jadwal kelas & dimuat bertahap
    await p.waitFor('__game.students.pending === 0 && __game.students["XI-A"].loaded === 4 && __game.students["XI-C"].loaded === 5', 90000).catch(() => null);
    const st = await p.g('__game.students');
    t.expect(st['XI-A'].visible && st['XI-A'].loaded === 4 && st['XI-C'].visible && st['XI-C'].loaded === 5
      && st['XI-A'].failed + st['XI-C'].failed === 0 && st['XI-E'].loaded === 0,
      `siswa VRM: piket XI-A ${st['XI-A'].loaded}/4, rapat OSIS XI-C ${st['XI-C'].loaded}/5 dimuat; ekskul XI-E belum aktif → belum dimuat (${st['XI-E'].loaded}/5)`);

    // Menyapa siswa (tombol E): anak XI-A yang mengobrol di belakang kelas → sapaan + suara bicara
    await p.eval(async () => {
      const { scene } = await import('/src/scene.js');
      const g = scene.getObjectByName('kelas-XI-A');
      g.updateMatrixWorld(true);
      const a = g.localToWorld(g.position.clone().set(1.6, 0, 4.3));
      const b = g.localToWorld(g.position.clone().set(0.6, 1.4, 4.1));
      __game.teleport(a.x, a.z); __game.lookAt(b.x, b.y, b.z);
    });
    const greetOk = await p.waitInteraction('student');
    const vg0 = await p.g('__game.voice.utterances');
    await p.press('KeyE');
    await sleep(900);
    const vg1 = await p.g('__game.voice.utterances');
    const seen = await p.g('__game.students["XI-A"]');
    t.expect(greetOk && vg1 > vg0 && seen.seen && seen.lod.includes('2'),
      `menyapa siswa XI-A: prompt "Sapa" (${greetOk}), ucapan ${vg0} → ${vg1}, kelas terlihat (${seen.seen}), detail dekat (lod ${seen.lod})`);

    // Mika menunggu: gerak idle (HP) & tersipu (pipi merona)
    await p.eval(() => { __npc.finishMikaWalk && __npc.finishMikaWalk(); __npc.placeMikaStanding(-3.8, 30, 0); __game.teleport(-3.8, 22); });
    await sleep(500);
    await p.eval(() => __game.mikaIdleMove('phone'));
    await sleep(1500);
    const idle = await p.g('__game.mikaIdle');
    await p.eval(() => __npc.setMikaExpression('malu'));
    await sleep(1500);
    const blush = await p.g('__game.mikaIdle.blush');
    await p.eval(() => __npc.setMikaExpression('netral'));
    t.expect(idle.overlay === 'phone' && idle.phone && blush > 0.3, `Mika menunggu: gerak "${idle.overlay}" + HP di tangan (${idle.phone}); merona saat malu (${blush})`);

    // HP + titipan Nadia: pesan masuk 13.58, selesai dengan memotret mading OSIS
    await p.eval(() => __game.setClock(838));
    await p.waitFor('__game.phone.favors.nadia === "active"', 6000);
    const ph0 = await p.g('__game.phone');
    await p.eval(() => { __game.teleport(-3.6, 17.3); __game.lookAt(-1.8, 1.6, 17.3); });
    await sleep(300);
    await p.eval(() => __ph.notePhoto());
    await p.waitFor('__game.phone.favors.nadia === "done"', 5000);
    t.expect(ph0.msgs >= 1 && ph0.button, `HP: pesan Nadia masuk (${ph0.msgs} pesan, ${ph0.unread} belum dibaca); foto mading → titipan selesai`);

    // Sinta: lampu XI-A lupa dimatikan → sakelar dekat pintu
    await p.eval(() => __game.setClock(856));
    await p.waitFor('__game.phone.favors.sinta === "active"', 6000);
    await p.eval(() => { const d = __w.corridorDoors[0]; if (!d.isOpen) __w.openCorridorDoor(d, { instant: true }); });
    const sw = await p.eval(() => { const v = __w.roomSwitchWorld('XI-A'); return [v.x, v.z]; });
    await p.eval((x, z) => { __game.teleport(x - 0.7, z + 0.3); __game.lookAt(x, 1.35, z); }, sw[0], sw[1]);
    await p.waitInteraction('favor');
    const iaSw = await p.g('__game.interaction');
    await p.press('KeyE');
    await p.waitFor('__game.phone.favors.sinta === "done"', 4000);
    t.expect(/favor/.test(iaSw || ''), `Sinta: sakelar XI-A bisa ditekan (${iaSw}) → titipan selesai`);

    // Rara: surat untuk Bagas (bisa diterima/ditolak) → diletakkan di meja XI-E
    await p.eval(() => { __game.gameState.raraTalks = 1; const d = __w.corridorDoors[4]; if (!d.isOpen) __w.openCorridorDoor(d, { instant: true }); });
    await p.waitFor('__game.rara.loaded', 30000);
    await p.eval(() => { __game.teleport(5.6, 43.75); __game.lookAt(6.9, 1.4, 43.75); });
    await p.waitInteraction('rara');
    await p.press('KeyE');
    await p.playDialog([1]);
    const raraFav = await p.g('__game.phone.favors.rara');
    await p.ensureLock();
    await p.eval(() => { const d = __w.corridorDoors[3]; if (!d.isOpen) __w.openCorridorDoor(d, { instant: true }); });
    const desk = await p.eval(() => { const v = __w.roomLocalToWorld('XI-E', -3.3, 0.78, 2.2); return [v.x, v.z]; });
    await p.eval((x, z) => { __game.teleport(x, z - 0.75); __game.lookAt(x, 0.78, z); }, desk[0], desk[1]);
    const iaDesk = await p.waitInteraction('favor');
    await p.press('KeyE');
    await p.waitFor('__game.phone.favors.rara === "done"', 4000);
    const ach = JSON.stringify(await p.g('__game.achievements'));
    const envl = await p.g('__game.phone.envelope'), favs = JSON.stringify(await p.g('__game.phone.favors'));
    t.expect(raraFav === 'active' && iaDesk && envl && ach.includes('diandalkan'),
      `Rara: titipan diterima (${raraFav}) → surat di meja Bagas (sasaran ${iaDesk}, amplop ${envl}) → semua titipan selesai, pencapaian "Bisa Diandalkan" (${favs})`);

    // Oyen: minta ikan ke Bu Sri → berikan → Oyen makan lalu mengikuti
    await p.eval(() => { __game.teleport(2.6, 43.4); __game.lookAt(2.6, 1.1, 45.2); });
    await p.waitInteraction('oyen');
    await p.press('KeyE');
    await p.playDialog();
    await p.ensureLock();
    const fish = await p.g('__game.gameState.oyenFish');
    await p.eval(() => { __game.teleport(-3.0, 36.6); __game.lookAt(-2.2, 0.2, 36.6); });
    await p.waitInteraction('oyen');
    await p.press('KeyE');
    await p.waitFor('__game.cat.mode === "follow"', 8000);
    for (let i = 0; i < 10; i++) { await p.eval((i) => __game.teleport(-3.8, 36.0 - i * 0.6), i); await sleep(250); }
    await sleep(1500);
    const cat = await p.g('__game.cat');
    const pl = await p.g('__game.player');
    t.expect(fish && cat.mode === 'follow' && Math.hypot(cat.x - pl.x, cat.z - pl.z) < 4,
      `Oyen: ikan dari Bu Sri (${fish}) → mengikuti Cuking (jarak ${Math.hypot(cat.x - pl.x, cat.z - pl.z).toFixed(1)} m)`);

    // Papan "Siapa M?" di Buku Harian
    await p.eval(() => { const g = __game.gameState; g.clues.push('jam', 'bulan'); });
    await p.press('KeyJ');
    await sleep(500);
    const hasBoard = await p.g('!!document.querySelector("#diary .dy-guess")');
    await p.eval(() => __game.setMGuess('mika'));
    await p.press('KeyJ');
    t.expect(hasBoard && (await p.g('__game.gameState.mGuess')) === 'mika', `Buku Harian: papan "Siapa M?" tampil & tebakan tersimpan`);
    t.expect(p.realErrors().length === 0, `babak 2: tanpa error konsol (${p.realErrors().slice(0, 2).join(' | ')})`);
    await p.close();
  }

  // ═══ Jalan-jalan bersama Mika (setelah Best End) ═══
  {
    const w = await t.open({ seed: { endings: { BEST: 1 }, playCount: 1 } });
    await w.page.click('#btn-freeroam');
    await w.page.waitForSelector('#intro-btn-mika', { visible: true, timeout: 90000 });
    await sleep(700);
    await w.page.click('#intro-btn-mika');
    await sleep(1500);
    await w.ensureLock();
    await w.waitFor('__game.state === "JALAN_JALAN"', 15000);
    await w.waitFor('__game.mika && __game.mika.visible', 30000);
    await sleep(1200);
    const p0 = await w.g('__game.player');
    for (let i = 1; i <= 24; i++) { await w.eval((x, z) => __game.teleport(x, z), p0.x + i * 0.45, p0.z - i * 0.12); await sleep(330); }
    await sleep(2500);
    const pl = await w.g('__game.player'), mk = await w.g('__game.mika');
    const d = Math.hypot(pl.x - mk.x, pl.z - mk.z);
    t.expect(d > 0.9 && d < 2.8, `Mika mengikuti di belakang (jarak ${d.toFixed(2)} m)`);
    await w.eval((x, z) => __game.lookAt(x, 1.3, z), mk.x, mk.z);
    await sleep(300);
    await w.eval(() => __game.noteAlbumPhoto());
    await sleep(500);
    const album = await w.g('__game.album');
    t.expect(album.filled.includes('lapangan') && album.total === 6, `Album Kenaikan Kelas: foto bersama Mika di lapangan (${album.filled.length}/${album.total})`);
    await w.eval((x, z) => __game.teleport(x + 16, z), pl.x, pl.z);
    await sleep(900);
    const pl2 = await w.g('__game.player'), mk2 = await w.g('__game.mika');
    const d2 = Math.hypot(pl2.x - mk2.x, pl2.z - mk2.z);
    t.expect(d2 > 1.2 && d2 < 4, `tertinggal jauh → Mika menyusul di belakang, tidak menumpuk di posisi pemain (${d2.toFixed(2)} m)`);

    // Dari depan sekolah: isi lorong & dekornya ikut tidak digambar → draw call rendah
    await w.eval(() => { __game.teleport(2, -18); __game.lookAt(2, 1.6, 10); });
    await w.waitFor('__game.roomCull && __game.roomCull.every(r => !r.shown)', 4000);
    const cull = await w.g('__game.roomCull');
    const lorong = cull.find(r => r.id === 'lorong');
    const calls = (await w.eval(() => __game.measureRender())).calls;
    t.expect(lorong && lorong.hiddenMeshes > 50 && calls < 400, `culling halaman: lorong ${lorong && lorong.hiddenMeshes} mesh disembunyikan, ${calls} draw call per frame dari depan sekolah`);
    t.expect(w.realErrors().length === 0, `jalan-jalan: tanpa error konsol (${w.realErrors().slice(0, 2).join(' | ')})`);
    await w.close();
  }
}
