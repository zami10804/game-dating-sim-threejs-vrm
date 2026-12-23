// Layar judul, Pengaturan (grafis, FPS, efek kamera), Galeri & Pencapaian, Mode Minigame
import { sleep } from '../lib.mjs';

export default async function (t) {
  // deviceScaleFactor 2 → batas resolusi tiap tingkat grafis terlihat
  const p = await t.open({ viewport: { width: 1280, height: 720, deviceScaleFactor: 2 } });

  // ── Layar judul ──
  t.expect(await p.g('getComputedStyle(document.getElementById("btn-continue")).display === "none"'), 'tanpa checkpoint: "Lanjutkan" tersembunyi');
  t.expect(await p.g('!!document.getElementById("btn-minigame")'), 'tombol "Mode Minigame" ada di layar judul');
  await p.shot('menus-01-title');

  // ── Grafis ──
  const g0 = await p.g('__game.graphics');
  t.expect(g0.level === 'tinggi' && g0.pixelRatio === 2 && g0.shadows && g0.shadowSize === 2048,
    `grafis otomatis di komputer: Tinggi (resolusi ${g0.pixelRatio}×, bayangan ${g0.shadowSize})`);
  await p.click('#btn-settings', 400);
  t.expect(await p.g('document.getElementById("mn-settings").classList.contains("show")'), 'Pengaturan terbuka');
  await p.click('#mn-settings [data-seg="graphics"] button[data-v="rendah"]', 300);
  const gL = await p.g('__game.graphics');
  t.expect(gL.level === 'rendah' && gL.pixelRatio === 1 && !gL.shadows, `Rendah: resolusi 1×, tanpa bayangan`);
  await p.click('#mn-settings [data-seg="graphics"] button[data-v="sedang"]', 300);
  const gM = await p.g('__game.graphics');
  t.expect(gM.level === 'sedang' && gM.pixelRatio === 1.25 && gM.shadows && gM.shadowSize === 1024, `Sedang: resolusi 1.25×, bayangan 1024`);
  t.expect(await p.g('__game.settings.graphics === "sedang"'), 'pilihan grafis tersimpan');

  // ── FPS & efek kamera ──
  await p.click('#mn-settings [data-t="showFps"]', 700);
  t.expect(await p.g('getComputedStyle(document.getElementById("hud-fps")).display === "block"'), 'penghitung FPS tampil');
  await p.click('#mn-settings [data-t="headBob"]', 200);
  t.expect(await p.g('__game.settings.headBob === false'), '"Efek gerak kamera" bisa dimatikan');
  await p.shot('menus-02-settings');
  await p.click('#mn-settings [data-a="reset"]', 300);
  const afterReset = await p.g('({ s: __game.settings, fps: getComputedStyle(document.getElementById("hud-fps")).display })');
  t.expect(afterReset.s.headBob === true && afterReset.s.showFps === false && afterReset.fps === 'none' && afterReset.s.graphics === 'sedang',
    '"Kembalikan default" mengembalikan efek & FPS (grafis & bahasa tidak diubah)');
  await p.press('Escape');
  t.expect(await p.g('!document.getElementById("mn-settings").classList.contains("show")'), 'ESC menutup Pengaturan');

  // ── Galeri: tab Ending & Pencapaian ──
  await p.click('#btn-gallery', 400);
  t.expect(await p.g('document.querySelectorAll("#mn-gallery .mn-card.locked").length === 5'), 'tab Ending: 4 ending + True End terkunci');
  t.expect(/Fragmen surat 0\/4/.test(await p.g('document.querySelector("#mn-gallery .mn-frags").textContent')), 'tab Ending: fragmen surat 0/4');
  await p.click('#mn-gallery [data-tab="ach"]', 300);
  const ach = await p.g('({ n: document.querySelectorAll("#mn-gallery .mn-ach .a").length, locked: document.querySelectorAll("#mn-gallery .mn-ach .a.locked").length, c: document.querySelector("#mn-gallery .gl-count").textContent })');
  t.expect(ach.n === 28 && ach.locked === 28, `tab Pencapaian: ${ach.n} pencapaian, semua terkunci (${ach.c})`);
  await p.shot('menus-03-achievements');
  await p.click('#mn-gallery [data-a="close"]', 200);

  // ── Modal kontrol: baris keyboard (bukan sentuh) ──
  await p.click('#btn-controls', 300);
  const rows = await p.g('({ mouse: [...document.querySelectorAll("#controls-modal .only-mouse")].filter(e => getComputedStyle(e).display !== "none").length, touch: [...document.querySelectorAll("#controls-modal .only-touch")].filter(e => getComputedStyle(e).display !== "none").length, txt: document.getElementById("controls-modal").textContent })');
  t.expect(rows.mouse > 5 && rows.touch === 0 && /Tahan Shift/.test(rows.txt) && /Jalan \(sama cepat dengan langkah Mika\)/.test(rows.txt),
    'tabel kontrol: Jalan (W A S D) & Lari (tahan Shift), baris sentuh disembunyikan');
  await p.press('Escape');

  // ── Mode Minigame ──
  await p.click('#btn-minigame', 400);
  t.expect(await p.g('document.querySelectorAll("#mn-minigame .mg-card").length === 5'), 'Mode Minigame: 5 permainan (termasuk congklak)');
  await p.shot('menus-04-minigame-menu');

  // Engklek: lempar gacuk (fase berjalan), lalu selesaikan sebagai menang
  await p.click('#mn-minigame [data-play="engklek"]', 700);
  t.expect(await p.g('__game.session.minigameMode && getComputedStyle(document.getElementById("title-screen")).display === "none"'), 'Engklek dimulai, layar judul disembunyikan');
  t.expect(await p.g('window.__mg && __mg.id === "engklek" && __mg.phase === "intro"'), 'Engklek: layar aturan dulu');
  await p.eval(() => __mg.act()); await sleep(500);
  t.expect(await p.g('__mg.phase') === 'throw', 'Engklek: fase melempar gacuk');
  await p.eval(() => __mg.finishNow(true)); await sleep(600);
  t.expect(await p.g('__mg.outcome') === 'won', 'Engklek: panel hasil (menang)');
  await p.eval(() => __mg.choose('continue')); await sleep(700);
  const eng = await p.g('__game.minigameStats.engklek');
  t.expect(eng && eng.played === 1 && eng.won === 1 && typeof eng.best === 'number', `Engklek: menang, rekor ${eng && eng.best}/3 tersimpan`);
  t.expect(await p.g('!__game.session.minigameMode && document.getElementById("mn-minigame").classList.contains("show") && getComputedStyle(document.getElementById("title-screen")).display !== "none"'),
    'kembali ke daftar Mode Minigame');
  t.expect(await p.g('__game.ap === 0 && __game.state === "START"'), 'tanpa poin afeksi, status cerita tidak berubah');
  t.expect(/Menang/.test(await p.g('document.querySelector("#mn-minigame .mg-card.just .res").textContent')), 'kartu menampilkan hasil terakhir');

  // Labirin 2D: peta acak setiap main — jalur dari pemecah, ditekan lewat tombol panah layar
  await p.click('#mn-minigame [data-play="labirin"]', 900);
  const path = await p.eval(() => __mg.solve());
  t.expect(Array.isArray(path) && path.length > 10, `Labirin: peta acak terpecahkan (${path && path.length} langkah)`);
  for (const d of path) { await p.page.click(`#labirin-ui .mz-pad[data-dir="${d}"]`); await sleep(40); }
  await sleep(1200);
  t.expect(await p.g('__mg.outcome') === 'won', 'Labirin: sampai di pintu keluar');
  await p.eval(() => __mg.choose('continue')); await sleep(700);
  const lab = await p.g('__game.minigameStats.labirin');
  t.expect(lab && lab.won === 1, `Labirin: keluar lewat tombol panah layar (${lab && lab.best} dtk)`);

  // Gembok latihan: kode acak, 8 percobaan, tanpa petunjuk & tanpa tombol riwayat
  await p.click('#mn-minigame [data-play="gembok"]', 600);
  const gem = await p.g('({ att: document.getElementById("gem-att").textContent, log: !!document.getElementById("gem-log"), clue: /Bulan kita/.test(document.getElementById("gembok-ui").textContent) })');
  t.expect(gem.att === '8' && !gem.log && !gem.clue, 'Gembok latihan: 8 percobaan, tanpa petunjuk Mika & tombol riwayat');
  // Satu tebakan salah dulu (riwayat), lalu masukkan kode yang benar
  const code = (await p.g('__mg.code')).split('').map(Number);
  const wrong = code.map(d => (d + 1) % 10);
  await p.eval(w => __mg.setDials(w), wrong);
  await p.page.click('#gem-check'); await sleep(400);
  const hist = await p.g('document.querySelectorAll("#gem-hist > *").length');
  t.expect(hist >= 1, `riwayat tebakan ditampilkan (${hist} tebakan)`);
  t.expect(await p.g('document.getElementById("gem-att").textContent') === '7', 'tebakan salah mengurangi sisa percobaan');
  await p.eval(c => __mg.setDials(c), code);
  await p.page.click('#gem-check'); await sleep(1500);
  t.expect(await p.g('__mg.outcome') === 'won', 'Gembok: kode benar → terbuka');
  await p.eval(() => __mg.choose('continue')); await sleep(700);
  const gst = await p.g('__game.minigameStats.gembok');
  t.expect(gst && gst.played === 1 && gst.won === 1, `Gembok: hasil tercatat (main ${gst && gst.played}×, menang ${gst && gst.won}×)`);
  await p.shot('menus-05-minigame-results');
  await p.click('#mn-minigame [data-a="close"]', 200);
  t.expect(!(await p.g('__game.achievements.latihan')), 'Juara Latihan belum terbuka (belum semua menang)');
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.close();

  // ── Juara Latihan: menang semua (data SOS & gembok disuntik) ──
  const q = await t.open({ seed: { minigames: { sos: { played: 1, won: 1, best: 2 }, gembok: { played: 1, won: 1, best: 5 }, labirin: { played: 1, won: 1, best: 3 } } } });
  await q.click('#btn-minigame', 400);
  await q.click('#mn-minigame [data-play="engklek"]', 700);
  await q.eval(() => __mg.finishNow(true)); await sleep(600);
  await q.eval(() => __mg.choose('continue')); await sleep(800);
  t.expect(await q.g('!!__game.achievements.latihan'), 'menang keempat minigame → pencapaian "Juara Latihan"');
  t.expect(await q.waitFor('!!document.getElementById("ach-toast") && /Juara Latihan/.test(document.getElementById("ach-toast").textContent)', 3000),
    'notifikasi pencapaian muncul');
  await q.shot('menus-06-achievement-toast');
  await q.close();
}
