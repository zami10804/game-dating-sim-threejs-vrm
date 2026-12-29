// Fitur tambahan: benda yang bisa diperiksa & petunjuk gembok, Buku Harian,
// Mode Foto, piket, musik berlapis dekat Mika, Rara di kantin, petak umpet,
// labirin pagar tanaman 3D, sore hujan, jam berhenti di New Game+,
// fragmen surat, True End & layar judul yang berubah
import { sleep } from '../lib.mjs';

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};

export default async function (t) {
  // ── Babak 1: periksa benda, Buku Harian, Mode Foto, piket, musik dekat Mika ──
  {
    const p = await t.open();
    await p.eval(() => { window.__photoNoDownload = true; window.__forceRain = false; });
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(3000);
    t.expect((await p.g('__game.daylight')).clocksStopped === false, 'permainan pertama: jam dinding berjalan normal');
    t.expect((await p.g('__game.weather')).level === 0, 'cuaca cerah saat __forceRain = false');

    // Kalender di dinding kelas → petunjuk minggu & hari
    await p.ensureLock();
    await p.eval(() => { __game.teleport(-4.15, -4.6); __game.lookAt(-4.93, 1.5, -4.6); });
    t.expect(await p.waitInteraction('inspect'), 'prompt "periksa" muncul di depan kalender');
    await p.press('KeyE'); await sleep(700);
    t.expect(await p.g('__game.inspect.open') === 'kalender', 'tampilan dekat kalender terbuka');
    await p.shot('extras-01-calendar');
    await p.press('KeyE'); await sleep(600);
    const clues = await p.g('__game.gameState.clues');
    t.expect(clues.includes('minggu') && clues.includes('hari'), `petunjuk gembok dicatat (${clues.join(', ')})`);
    t.expect(await p.g('__game.session.panel') === null, 'panel tertutup kembali');

    // Jendela: zoom pandangan
    await p.ensureLock();
    await p.eval(() => { __game.teleport(4.0, 0); __game.lookAt(4.92, 1.8, 0); });
    await p.waitInteraction();
    await p.press('KeyE');
    t.expect(await p.waitFor('Math.abs(__game.camera.fov - 30) < 2', 10000), 'memandang ke luar jendela: kamera zoom (FOV 30)');
    await p.press('KeyE'); await sleep(900);
    t.expect(await p.g('__game.camera.fov') > 50, 'zoom kembali normal setelah selesai');

    // Buku Harian
    await p.ensureLock();
    await p.press('KeyJ'); await sleep(500);
    t.expect(await p.g('__game.diaryOpen'), 'Buku Harian terbuka dengan J');
    t.expect(/minggu|week/i.test(await p.g('document.getElementById("diary").textContent')), 'Buku Harian memuat petunjuk yang ditemukan');
    await p.shot('extras-02-diary');
    await p.press('KeyJ'); await sleep(400);
    t.expect(!(await p.g('__game.diaryOpen')), 'Buku Harian tertutup dengan J');

    // Mode Foto
    await p.ensureLock();
    await p.eval(() => { __game.teleport(0, 3.5); __game.lookAt(0, 1.6, -6); });
    await p.press('KeyP'); await sleep(500);
    t.expect(await p.g('__game.photo.active') && await p.g('document.body.classList.contains("photo-mode")'), 'Mode Foto aktif (HUD disembunyikan)');
    await p.press('Digit2'); await p.press('KeyF'); await sleep(300);
    await p.press('Space'); await sleep(800);
    const photos = await p.g('JSON.parse(localStorage.getItem("surat-dari-m.save.v1")).photos.length');
    t.expect(photos === 1 && !!(await p.g('window.__lastPhoto')), 'foto tersimpan ke galeri');
    t.expect(await p.g('!!__game.achievements.fotografer'), 'pencapaian "fotografer" terbuka');
    await p.press('KeyP'); await sleep(400);
    t.expect(!(await p.g('__game.photo.active')), 'keluar Mode Foto dengan P');

    // Musik berlapis: dekat Mika lebih keras daripada jauh
    await p.ensureLock();
    await p.eval(() => __game.teleport(-0.4, -1.9)); await sleep(1200);
    const near = await p.g('__game.mikaLayer');
    await p.eval(() => __game.teleport(4.2, 4.2)); await sleep(1200);
    const far = await p.g('__game.mikaLayer');
    t.expect(near > 0.6 && far < near - 0.4, `lapisan musik Mika: dekat ${near.toFixed(2)} > jauh ${far.toFixed(2)}`);

    // Piket: hapus papan tulis (+2 poin, +3 menit)
    const ap0 = await p.g('__game.ap'), c0 = await p.g('__game.clock');
    await p.eval(() => { __game.teleport(1.2, -6.0); __game.lookAt(0, 1.8, -6.9); });
    t.expect(await p.waitInteraction('piket'), 'prompt piket di depan papan tulis');
    await p.press('KeyE'); await sleep(2900);
    t.expect((await p.g('__game.gameState.piket')).includes('papan'), 'papan tulis terhapus');
    t.expect(await p.g('__game.ap') === ap0 + 2, 'piket memberi +2 poin');
    t.expect(await p.g('__game.clock') >= c0 + 3, `piket memakan waktu (${c0} → ${await p.g('__game.clock')})`);
    t.expect(/"erased":true/.test(await p.g('__game.board')), 'papan tulis tampil bersih');
    noErrors(t, p);
    await p.close();
  }

  // ── Rara di kantin & petak umpet ──
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(3000);
    await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2', { restore: true }); });
    await p.waitFor('!__game.pending', 15000); await sleep(3000);
    await p.ensureLock();
    const door = (await p.g('__game.corridorDoorPos'))[4];
    await p.eval(d => { __game.teleport(d.x - 0.9, d.z); __game.lookAt(d.x, 1.2, d.z); }, door);
    await sleep(400);
    const c0 = await p.g('__game.clock');
    await p.press('KeyE'); await sleep(1500);
    t.expect(await p.g('__game.doors.canteen'), 'pintu kantin terbuka');
    t.expect(await p.g('__game.clock') >= c0 + 5, 'masuk kantin memakan ±5 menit');
    t.expect(await p.waitFor('__game.rara.loaded && __game.rara.visible', 30000), 'model Rara dimuat & tampil di kantin');
    await p.ensureLock();
    await p.eval(() => { __game.teleport(5.5, 43.2); __game.lookAt(6.9, 1.35, 43.75); });
    t.expect(await p.waitInteraction('rara'), 'bisa mengajak Rara bicara');
    await p.press('KeyE'); await sleep(900);
    t.expect(await p.g('__game.dialog && __game.dialog.who') === 'rara', 'papan nama dialog: Rara');
    await p.shot('extras-03-rara');
    await p.playDialog([1]);
    t.expect(await p.g('__game.gameState.suspectRara') && await p.g('__game.gameState.raraTalks') === 1, 'pilihan "apakah kamu M?" tercatat');

    // Petak umpet (Babak 3): Mika bersembunyi di kelas pertama
    await p.eval(() => { window.__forceHideSpot = 1; __game.gameState.sosWon = true; __game.switchState('EKSPLORASI_3'); });
    await sleep(800);
    const offers = await p.playDialog([1, 1, 1, 1, 1]);
    t.expect(offers.some(o => o.some(x => /sepuluh|ten/i.test(x))), 'Mika menawarkan petak umpet');
    t.expect(await p.g('__game.gameState.wantHideSeek'), 'pemain setuju main petak umpet');
    t.expect(await p.waitFor('!!__game.hideSeek', 12000), 'petak umpet dimulai');
    const hs = await p.g('__game.hideSeek');
    const m = await p.g('__game.mika');
    t.expect(hs.spot === 'kelas0' && m.pose === 'sitting' && Math.hypot(m.x - hs.seat.x, m.z - hs.seat.z) < 0.05, 'Mika bersembunyi duduk di kelas kosong');
    await p.ensureLock();
    await p.eval(m => { __game.teleport(m.x - 1.3 * Math.sin(m.rotY), m.z - 1.3 * Math.cos(m.rotY)); __game.lookAt(m.x, 1.0, m.z); }, m);
    t.expect(await p.waitInteraction('found'), 'prompt "Ketemu kamu, Mika!"');
    await p.shot('extras-04-hide-seek');
    await p.press('KeyE'); await sleep(900);
    await p.playDialog([1]);
    await sleep(1500);
    t.expect(await p.g('__game.gameState.hideSeekFound') === true && await p.g('!!__game.achievements.petakumpet'), 'Mika ketemu → pencapaian "petak umpet"');
    const me = await p.g('__game.mika');
    t.expect(me.pose === 'standing' && me.z > 40, 'Mika lalu menunggu di ujung lorong');
    noErrors(t, p);
    await p.close();
  }

  // ── Labirin pagar tanaman 3D (Babak 5) ──
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(2000);
    await p.eval(() => __game.switchState('MINIGAME_5_LABIRIN'));
    await sleep(2200);
    for (let i = 0; i < 40 && !(await p.g('__game.state === "LABIRIN_3D"')); i++) {
      if (await p.g('__game.dialogActive')) await p.playDialog([1, 1, 1]);
      await sleep(400);
    }
    t.expect(await p.waitFor('__game.state === "LABIRIN_3D" && !__game.pending', 20000), 'masuk labirin 3D');
    t.expect(await p.g('__game.maze.built') && await p.g('__game.maze.walls') > 60, `labirin dibangun (${await p.g('__game.maze.walls')} dinding)`);
    t.expect(await p.g('__game.maze.timeLeft') > 100, 'penghitung waktu labirin berjalan');
    await p.ensureLock();
    await p.eval(() => __game.lookAt(0, 1.5, 70)); await sleep(800);
    await p.shot('extras-05-maze');
    await p.eval(() => __game.maze.expire()); await sleep(600);
    t.expect(await p.g('window.__mg && __mg.outcome') === 'lost', 'waktu habis → panel coba lagi / bantuan / lewati');
    await p.eval(() => __mg.choose('help')); await sleep(800);
    t.expect(await p.g('__game.maze.petals') > 0 && await p.g('__game.maze.timeLeft') > 30, 'bantuan Mika: jejak kelopak bunga + waktu tambahan');
    await p.ensureLock();
    const bp = await p.eval(() => __game.maze.bonusPos());
    await p.eval(b => __game.teleport(b.x, b.z - 0.5), bp); await sleep(600);
    t.expect(await p.g('__game.gameState.mazeBonus'), 'bunga bonus di jalan buntu terambil');
    const route = await p.eval(() => __game.maze.route());
    for (const pt of route) { await p.eval(q => __game.teleport(q.x, q.z), pt); await sleep(60); }
    t.expect(await p.waitFor('__game.state === "EPILOG_TAMAN"', 8000), 'keluar labirin → taman');
    const res = await p.g('__game.gameState.minigameResults.labirin');
    t.expect(res && res.won && res.helped && res.ap === 10, 'labirin menang (dengan bantuan) → +10 poin');
    noErrors(t, p);
    await p.close();
  }

  // ── Sore hujan + jam berhenti (NG+) + kuis + True End "Tetap" + layar judul ──
  {
    const p = await t.open({ seed: { endings: { BEST: 1, A: 1, B: 1, S: 1 }, playCount: 4 } });
    t.expect(/4\/4/.test(await p.g('document.getElementById("ngplus-note").textContent')), 'layar judul: fragmen surat 4/4');
    await p.eval(() => { window.__forceRain = true; });
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await p.waitFor('__game.weather.level === 1 && __game.weather.windowRain === 1', 20000); // hujan menebal ±7 dtk waktu permainan
    const w = await p.g('__game.weather');
    t.expect(w.level === 1 && w.windowRain === 1, 'sore hujan: hujan di kaca jendela');
    t.expect(w.sound.level > 0.9 && !w.sound.outdoor, 'suara hujan teredam di dalam gedung');
    const d = await p.g('__game.daylight');
    t.expect(d.beamOpacity < 0.03, `mendung: berkas cahaya matahari hampir hilang (${d.beamOpacity})`);
    t.expect(d.clocksStopped && Math.abs(d.hourHand + Math.PI / 2) < 0.05 && Math.abs(d.minuteHand) < 0.05, 'New Game+: jam dinding berhenti di 15.00');
    await p.ensureLock();
    await p.eval(() => { __game.teleport(2.6, 1.0); __game.lookAt(5, 1.9, 0.6); });
    await sleep(800);
    await p.shot('extras-06-window-rain');

    await p.eval(() => {
      const s = __game.gameState;
      s.noteRead = true; s.engklekWon = true; s.sosWon = true; s.gembokWon = true; s.labirinWon = true;
      s.affectionPoints = 70;
      __game.switchState('EPILOG_TAMAN');
    });
    await p.waitFor('!__game.pending', 15000); await sleep(3500);
    const wg = await p.g('__game.weather');
    t.expect(wg.drizzle && wg.sound.outdoor && wg.umbrella, 'taman: gerimis, suara hujan luar ruangan, payung di bangku');
    await p.ensureLock();
    const b = await p.g('__game.bench');
    await p.eval(b => { __game.teleport(b.x + 0.3, b.z - 3.2); __game.lookAt(b.x, 1.6, b.z + 2); }, b);
    await sleep(900);
    await p.shot('extras-07-garden-rain');
    await p.eval(b => { __game.teleport(b.x + 0.3, b.z - 1.4); __game.lookAt(b.x, 0.8, b.z); }, b);
    await p.waitInteraction();
    await p.press('KeyE'); await sleep(1500);
    const lines = [];
    const onLine = x => { if (lines[lines.length - 1] !== x.text) lines.push(x.text); };
    const seen = await p.playDialog([1, 1, 1, 1, 1, 1], { onLine });
    // Dialog True End bisa mulai sesaat setelah dialog taman selesai
    if (await p.waitFor('__game.dialogActive', 3000)) seen.push(...await p.playDialog([1], { onLine }));
    t.expect(lines.some(l => /payung/.test(l)), 'narasi taman versi hujan (payung)');
    t.expect(seen.length >= 5, `kuis kecil muncul sebelum pilihan terakhir (${seen.length} pilihan)`);
    t.expect(typeof (await p.g('__game.gameState.quizScore')) === 'number', 'skor kuis tercatat');
    t.expect(seen.some(o => o.some(x => /Tetap di sini/.test(x)) && o.some(x => /Lepaskan/.test(x))), 'True End: pilihan "Tetap di sini" / "Lepaskan"');
    t.expect(lines.some(l => /"M" itu aku/.test(l)), 'Mika mengungkap bahwa dialah "M"');
    t.expect(await p.waitFor('!!document.getElementById("game-ending-screen")', 20000), 'layar True End tampil');
    await sleep(1200);
    t.expect(/Tetap di Sini/.test(await p.g('document.querySelector("#game-ending-screen h1").textContent')), 'judul: True End — Tetap di Sini');
    t.expect(/utuh/.test(await p.g('document.querySelector(".ending-fragment").textContent')), 'surat utuh ditampilkan');
    t.expect(await p.g('document.querySelector("#game-ending-screen h1").getBoundingClientRect().top') >= 0, 'judul ending tidak terpotong di atas layar');
    await p.shot('extras-08-true-end');
    const save = await p.g('JSON.parse(localStorage.getItem("surat-dari-m.save.v1"))');
    t.expect(save.trueEnd === 'tetap' && save.lastEnding === 'T', 'True End tersimpan');
    t.expect(await p.g('!!__game.achievements.sejati'), 'pencapaian "sejati" terbuka');
    noErrors(t, p);

    await p.page.reload({ waitUntil: 'domcontentloaded' });
    await p.page.waitForFunction(() => window.__game, { timeout: 90000 });
    await sleep(1200);
    t.expect(await p.g('document.body.classList.contains("title-stay")'), 'layar judul berubah setelah True End');
    t.expect(/menunggu/.test(await p.g('document.querySelector("#title-screen .subtitle").textContent')), 'subjudul: "Aku masih menunggu di bangku taman."');
    await p.shot('extras-09-title-after');
    await p.eval(() => document.getElementById('btn-gallery').click()); await sleep(400);
    const gal = await p.g('document.getElementById("mn-gallery").textContent');
    t.expect(/Fragmen surat 4\/4/.test(gal) && /Tetap di Sini/.test(gal), 'Galeri: fragmen surat 4/4 + kartu True End');
    await p.close();
  }

  // ── Setelah True End "Lepaskan": layar judul fajar, jam kembali berdetak ──
  {
    const p = await t.open({ seed: { endings: { BEST: 1, A: 1, B: 1, S: 1 }, playCount: 5, trueEnd: 'lepas' } });
    t.expect(await p.g('document.body.classList.contains("title-released")'), 'layar judul versi "Lepaskan"');
    t.expect(/melepaskanku/.test(await p.g('document.querySelector("#title-screen .subtitle").textContent')), 'subjudul: "Terima kasih sudah melepaskanku."');
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(1500);
    t.expect((await p.g('__game.daylight')).clocksStopped === false, 'jam dinding kembali berjalan');
    noErrors(t, p);
    await p.close();
  }

  // ── Best End di sore hujan: hujan reda saat senja ──
  {
    const p = await t.open({ seed: { endings: { A: 1 }, playCount: 1 } });
    await p.eval(() => { window.__forceRain = true; });
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(3000);
    await p.eval(() => {
      const s = __game.gameState;
      s.noteRead = true; s.engklekWon = true; s.sosWon = true; s.gembokWon = true; s.labirinWon = true;
      s.affectionPoints = 70;
      __game.switchState('EPILOG_TAMAN');
    });
    await p.waitFor('!__game.pending', 15000); await sleep(4000);
    await p.ensureLock();
    const b = await p.g('__game.bench');
    await p.eval(b => { __game.teleport(b.x + 0.3, b.z - 1.4); __game.lookAt(b.x, 0.8, b.z); }, b);
    await p.waitInteraction();
    await p.press('KeyE'); await sleep(1500);
    const lines = [];
    const onLine = x => { if (lines[lines.length - 1] !== x.text) lines.push(x.text); };
    await p.playDialog([1, 1, 1, 1, 1, 1], { onLine });
    if (await p.waitFor('__game.dialogActive', 3000)) await p.playDialog([1], { onLine });
    t.expect(await p.g('__game.state') === 'ENDING_BEST', 'Best End');
    t.expect(lines.some(l => /Gerimis berhenti/.test(l)), 'narasi: gerimis berhenti');
    t.expect(await p.waitFor('__game.weather.level < 0.1', 15000), 'hujan reda (kaca & cahaya kembali cerah)');
    t.expect(await p.waitFor('!!document.getElementById("game-ending-screen")', 25000), 'layar Best End tampil');
    await sleep(800);
    const frag = await p.g('document.querySelector(".ending-fragment").textContent');
    t.expect(/#1/.test(frag) && /2\/4/.test(frag), 'fragmen surat #1 · terkumpul 2/4');
    t.expect(!(await p.g('__game.weather.umbrella')), 'payung disimpan setelah hujan reda');
    noErrors(t, p);
    await p.close();
  }
}
