// Alur cerita lengkap Babak 1 → Secret End, termasuk kantin, kenangan, pencapaian,
// ringkasan layar ending, dan New Game+
import { sleep } from '../lib.mjs';

/** Selesaikan minigame lewat hook tes, lalu tekan "Lanjut" di panel hasil. */
async function finishMinigame(p, id, win = true) {
  await p.waitFor(`window.__mg && __mg.id === "${id}"`, 15000);
  await sleep(600);
  await p.eval(w => __mg.finishNow(w), win);
  await p.waitFor('window.__mg && !!__mg.outcome', 6000);
  await sleep(400);
  await p.eval(() => __mg.choose('continue'));
  await sleep(1200);
}

const toastVisible = (p, re) => p.g(`[...document.querySelectorAll("div")].some(d => ${re}.test(d.textContent) && d.children.length === 0 && getComputedStyle(d).opacity === "1")`);

export default async function (t) {
  const p = await t.open();
  await p.startNew();
  t.expect((await p.g('__game.state')) === 'EKSPLORASI_1', 'state EKSPLORASI_1');
  await sleep(3300);
  t.expect(await p.g('document.getElementById("clk-time").textContent === "13:30"'), 'jam HUD mulai 13:30');

  // ── Babak 1 ──
  await p.eval(() => { __game.teleport(0, -2.4); __game.lookAt(-1, 1.0, -3.2); });
  await p.waitInteraction();
  await p.press('KeyE');
  await sleep(300);
  t.expect((await p.g('__game.mika.expr')) === 'malu', 'ekspresi Mika sesuai naskah (malu)');
  await p.press('KeyE', 1, 250);
  await p.press('KeyE', 1, 0);
  let mouthMax = 0;
  for (let i = 0; i < 20; i++) { mouthMax = Math.max(mouthMax, await p.g('__game.mouth')); await sleep(40); }
  t.expect(mouthMax > 0.05, `mulut Mika bergerak saat bicara (${mouthMax.toFixed(2)})`);
  await p.playDialog();
  await p.ensureLock();
  await p.eval(() => __game.teleport(0, 1.0));
  await p.waitInteraction();
  await p.press('KeyE');
  await p.playDialog();
  await p.ensureLock();
  await p.eval(() => { __game.teleport(0, -2.4); __game.lookAt(-1, 1.0, -3.2); });
  t.expect(await p.waitInteraction('npc'), 'setelah catatan: "Ngobrol dengan Mika"');
  await p.press('KeyE');
  await p.playDialog([1]);
  await sleep(900);
  t.expect((await p.g('__game.state')) === 'MINIGAME_2_ENGKLEK', 'state MINIGAME_2_ENGKLEK');
  await p.ensureUnlock();
  await finishMinigame(p, 'engklek', true);
  t.expect(await p.g('!!__game.achievements.engklek'), 'pencapaian "Kaki Lincah" (menang Engklek)');
  t.expect((await p.g('__game.gameState.minigameResults.engklek')).ap === 10, 'menang minigame: +10 poin');

  // ── Babak 2 ──
  t.expect((await p.g('__game.state')) === 'EKSPLORASI_2', 'state EKSPLORASI_2');
  const ap2 = await p.g('__game.ap');
  const cold2 = await p.g('__game.gameState.coldChoices');
  await p.playDialog([3, 1]);
  t.expect(await p.g('__game.gameState.reactions.engklek') === 'cold' && await p.g('__game.gameState.coldChoices') === cold2,
    'reaksi dingin setelah minigame (0 poin) tidak dihitung sebagai jawaban dingin');
  t.expect(await p.g('__game.ap') >= ap2 + 10, 'pilihan ke-2 hangat: +10');
  await sleep(400);
  t.expect((await p.g('__game.checkpoint && __game.checkpoint.id')) === 'B2', 'checkpoint Babak 2 tersimpan');
  t.expect(await p.waitFor('__game.mika.walking', 9000), 'Mika berdiri lalu berjalan setelah kartu babak');
  await p.ensureLock();
  t.expect(await p.waitFor('__game.doors.back', 15000), 'Mika membuka pintu belakang sendiri');
  await p.eval(() => { __game.teleport(-3.0, 18.4); __game.lookAt(-3.8, 1.2, 10); });
  let hintSeen = false;
  for (let i = 0; i < 16 && !hintSeen; i++) { await sleep(250); hintSeen = await toastVisible(p, '/kenangan yang tertinggal/'); }
  t.expect(hintSeen, 'hint kenangan saat pertama masuk lorong');
  t.expect(await p.waitFor('!__game.mika.walking', 20000), 'Mika tiba di meja SOS');

  // ── Kenangan: foto (kelas slot 1) ──
  await p.eval(() => { const d = __game.corridorDoorPos[0]; __game.teleport(d.x + 0.9, d.z); __game.lookAt(d.x - 1.1, 1.2, d.z); });
  t.expect(await p.waitInteraction('corridorDoor'), 'interaksi = buka pintu kelas');
  await p.press('KeyE');
  await sleep(1000);
  const items = await p.g('__game.memoryItems');
  const foto = items.find(m => m.id === 'foto');
  await p.eval(f => { __game.teleport(f.x + 0.75, f.z + 0.6); __game.lookAt(f.x, 0.8, f.z); }, foto);
  t.expect(await p.waitInteraction('memory'), 'interaksi = ambil Foto Polaroid');
  await p.press('KeyE');
  await p.playDialog();
  await p.ensureLock();
  t.expect((await p.g('document.getElementById("hud-mem").textContent')) === '✦ Kenangan 1/4', 'HUD: ✦ Kenangan 1/4');

  // ── Kantin (pintu ke-5) + kupon es teh ──
  await p.eval(() => { __game.teleport(-2.6, 39); __game.lookAt(0, 1.2, 39); });
  await sleep(300);
  const canteenLbl = await p.g('document.body.textContent.includes("Masuk kantin (±5 menit)")');
  t.expect((await p.g('__game.interaction')) === 'corridorDoor' && canteenLbl, 'interaksi = "Masuk kantin (±5 menit)"');
  await p.press('KeyE');
  await sleep(1100);
  t.expect(await p.g('__game.doors.canteen'), 'pintu kantin terbuka');
  await p.eval(() => { __game.teleport(0.6, 39); __game.lookAt(5, 1.0, 42); });
  await sleep(900);
  t.expect(await p.g('!!__game.achievements.kantin'), 'pencapaian "Jam Istirahat" saat masuk kantin');
  await p.shot('story-01-canteen');
  const kupon = items.find(m => m.id === 'kupon');
  await p.eval(k => { __game.teleport(k.x - 0.75, k.z - 0.6); __game.lookAt(k.x, 0.8, k.z); }, kupon);
  t.expect(await p.waitInteraction('memory'), 'interaksi = ambil Kupon Es Teh');
  await p.shot('story-02-coupon');
  await p.press('KeyE');
  await p.playDialog();
  await p.ensureLock();
  t.expect(JSON.stringify(await p.g('__game.memories')) === '["foto","kupon"]', 'kenangan: foto + kupon');

  // ── Surat bersegel ──
  await p.eval(() => __game.teleport(-5.0, 22));
  await p.waitInteraction();
  await p.press('KeyE');
  await sleep(1000);
  const sp = await p.g('__game.secretItemPos');
  await p.eval(s => { __game.teleport(s.x + 1.0, s.z); __game.lookAt(s.x, s.y, s.z); }, sp);
  t.expect(await p.waitInteraction('secret'), 'interaksi = surat bersegel');
  await p.press('KeyE');
  await p.playDialog();
  await p.ensureLock();
  t.expect(await p.g('!!__game.achievements.surat'), 'pencapaian "Pembaca Surat"');

  // ── SOS ──
  // Meja SOS berdiri di depan pintu XI-C: bila keduanya terjangkau, yang lebih dekat yang ditawarkan
  await p.eval(() => { __game.teleport(-2.95, 20.2); __game.lookAt(-3.8, 1.0, 20.0); });
  t.expect(await p.waitInteraction('sos'), 'di samping meja SOS (depan pintu XI-C): interaksi = SOS, bukan pintu');
  if (!(await p.g('__game.doors.corridor[1]'))) {
    await p.eval(() => { const d = __game.corridorDoorPos[1]; __game.teleport(d.x - 0.7, d.z - 0.3); __game.lookAt(d.x, 1.2, d.z); });
    t.expect(await p.waitInteraction('corridorDoor'), 'merapat ke pintu XI-C: interaksi = buka pintu');
  }
  await p.eval(() => { __game.teleport(-3.8, 18.6); __game.lookAt(-3.8, 1.3, 20.75); });
  t.expect(await p.waitInteraction('sos'), 'interaksi = SOS');
  await p.press('KeyE');
  await sleep(400);
  await p.ensureUnlock();
  await finishMinigame(p, 'sos', true);

  // ── Babak 3 (tolak petak umpet → langsung ke ujung lorong) ──
  t.expect((await p.g('__game.state')) === 'EKSPLORASI_3', 'state EKSPLORASI_3');
  const sosOpts = await p.playDialog([1, 1, 2]);
  t.expect(sosOpts.some(o => o.some(x => /sepuluh/.test(x))), 'Mika menawarkan petak umpet (ditolak)');
  t.expect(!(await p.g('__game.gameState.wantHideSeek')), 'petak umpet dilewati');
  await sleep(400);
  t.expect((await p.g('__game.checkpoint.id')) === 'B3', 'checkpoint Babak 3 tersimpan');
  t.expect(await p.waitFor('__game.mika.walking', 6000), 'Mika berjalan ke ujung lorong');
  await p.ensureLock();
  await p.eval(() => { __game.teleport(-3.8, 41.8); __game.lookAt(-3.8, 1.3, 30); });
  await sleep(300);
  t.expect((await p.g('__game.interaction')) !== 'exit', 'interaksi ujung lorong menunggu Mika tiba');
  t.expect(await p.waitFor('__game.interaction === "exit"', 20000), 'Mika tiba → "Bicara dengan Mika"');
  const clk = await p.g('__game.clock');
  t.expect(clk >= 860 && clk <= 875, `jam Babak 3 dalam rentang 14:20–14:35 (${Math.floor(clk / 60)}:${String(clk % 60).padStart(2, '0')})`);

  // ── Menu jeda ──
  await p.eval(() => document.exitPointerLock());
  await p.ensureUnlock();
  await sleep(500);
  t.expect(await p.g('!document.getElementById("overlay").classList.contains("hidden") && document.getElementById("ov-title").textContent === "Jeda"'), 'menu jeda muncul');
  t.expect(/Babak 3/.test(await p.g('document.getElementById("ov-sub").textContent')), 'menu jeda menampilkan babak & status');
  await p.click('[data-ov="resume"]', 600);
  await p.ensureLock();

  // ── Babak 4: gembok tanpa membuka riwayat ──
  await p.press('KeyE');
  await sleep(300);
  t.expect((await p.g('__game.checkpoint.id')) === 'B4', 'checkpoint Babak 4 tersimpan');
  await p.press('KeyA');
  t.expect(await p.g('__game.dialog.auto'), 'tombol A mengaktifkan mode Auto');
  t.expect(await p.waitFor('!__game.dialogActive', 40000), 'mode Auto menyelesaikan dialog');
  await sleep(3300);
  await p.ensureUnlock();
  await p.page.waitForSelector('#gem-check', { timeout: 8000 });
  const code = [4, 1, 8, 2];
  for (let i = 0; i < 4; i++) for (let k = 0; k < code[i]; k++) { await p.page.click(`button[data-i="${i}"][data-d="up"]`); await sleep(30); }
  await p.click('#gem-check', 1500);
  if (await p.g('window.__mg && __mg.outcome')) { await p.eval(() => __mg.choose('continue')); await sleep(1200); }
  t.expect(await p.g('!!__game.achievements.gembok'), 'pencapaian "Ingatan Tajam" (gembok tanpa riwayat)');

  // ── Babak 5 ──
  t.expect((await p.g('__game.state')) === 'MINIGAME_5_LABIRIN', 'state MINIGAME_5_LABIRIN');
  await sleep(1700);
  await p.playDialog();
  await sleep(500);
  t.expect(await p.g('__game.mika.walking'), 'Mika berjalan keluar lewat pintu');
  t.expect(await p.waitFor('!__game.mika.visible', 8000), 'Mika menghilang ke balik cahaya');
  t.expect(await p.waitFor('__game.state === "LABIRIN_3D" && !__game.pending', 15000), 'masuk labirin pagar tanaman 3D');
  t.expect(await p.g('__game.checkpoint.id') === 'B5', 'checkpoint Babak 5 tersimpan');
  await sleep(3500);
  await p.ensureLock();
  const route = await p.eval(() => __game.maze.route());
  for (const pt of route) { await p.eval(q => __game.teleport(q.x, q.z), pt); await sleep(60); }
  await sleep(2500);

  // ── Epilog → Secret End ──
  t.expect((await p.g('__game.state')) === 'EPILOG_TAMAN', 'state EPILOG_TAMAN');
  t.expect((await p.g('__game.checkpoint.id')) === 'EP', 'checkpoint Epilog tersimpan');
  await sleep(4200);
  await p.ensureLock();
  const bench = await p.g('__game.bench');
  await p.eval(b => { __game.teleport(b.x + 0.3, b.z - 1.4); __game.lookAt(b.x, 0.8, b.z); }, bench);
  t.expect(await p.waitInteraction('bench'), 'interaksi = duduk di samping Mika');
  await p.press('KeyE');
  await sleep(1200);
  let sawPhoto = false, sawCoupon = false, clockFirst = null, glitchSeen = false;
  // reaksi labirin → kuis (3 pertanyaan) → pilihan terakhir: jawaban rahasia
  const opts = await p.playDialog([1, 1, 1, 1, 3], {
    onLine: async d => {
      if (clockFirst === null && d.kind === 'line') clockFirst = await p.g('__game.clock');
      if (/itu fotoku/.test(d.text || '')) sawPhoto = true;
      if (/Kupon es teh kita/.test(d.text || '')) sawCoupon = true;
      // Dialog Secret End langsung menyambung setelah pilihan rahasia
      if (!glitchSeen) {
        glitchSeen = await p.g('document.body.classList.contains("fx-glitch")');
        if (glitchSeen) await p.shot('story-03-glitch');
      }
    },
  });
  t.expect(clockFirst >= 896 && clockFirst <= 899, `jam epilog 14:56–14:59 (${clockFirst})`);
  t.expect(sawPhoto && sawCoupon, 'Mika bereaksi pada foto & kupon');
  t.expect(opts.length && opts[opts.length - 1].length === 3, 'opsi rahasia muncul (surat ditemukan)');
  await sleep(400);
  t.expect((await p.g('__game.state')) === 'ENDING_S', 'routing → ENDING_S');
  await p.playDialog([], {
    onLine: async () => { if (!glitchSeen) glitchSeen = await p.g('document.body.classList.contains("fx-glitch")'); },
  });
  t.expect(glitchSeen, 'Secret End: efek glitch "menembus layar"');
  const crt = await p.waitFor('document.body.classList.contains("fx-crt")', 4000, 60);
  t.expect(crt, 'Secret End: layar mati ala CRT sebelum layar ending');
  t.expect(await p.waitFor('!!document.getElementById("game-ending-screen")', 8000), 'layar ending muncul');
  await sleep(1000);
  const endText = await p.g('document.getElementById("game-ending-screen").textContent');
  t.expect(/Secret End/.test(endText), 'Secret End tercapai');
  t.expect(/2\/4/.test(endText), 'layar ending: Kenangan 2/4');
  t.expect(/Ending baru terbuka/.test(endText), 'layar ending: "Ending baru terbuka"');
  t.expect(await p.g('document.querySelectorAll("#game-ending-screen .ach-chip, #game-ending-screen [data-ach]").length > 0 || /Pencapaian baru/.test(document.getElementById("game-ending-screen").textContent)'),
    'layar ending menampilkan pencapaian baru');
  t.expect((await p.g('__game.checkpoint')) === null, 'checkpoint dihapus setelah tamat');
  await p.shot('story-03-ending');
  const copyBtn = await p.g('[...document.querySelectorAll("#game-ending-screen button")].some(b => /Salin ringkasan/.test(b.textContent))');
  t.expect(copyBtn, 'tombol "📋 Salin ringkasan" ada');
  await p.eval(() => { [...document.querySelectorAll('#game-ending-screen button')].find(b => /Salin ringkasan/.test(b.textContent)).click(); });
  await sleep(400);
  const summary = await p.g('__game.summary');
  t.expect(summary && /Secret/.test(summary) && /Kenangan|Memories/.test(summary) && /Pencapaian|Achievements/.test(summary),
    'ringkasan permainan disalin (ending, kenangan, pencapaian)');
  t.log((summary || '').split('\n').slice(0, 6).join(' | '));

  // ── New Game+ ──
  await p.page.reload({ waitUntil: 'domcontentloaded' });
  await p.page.waitForFunction(() => window.__game, { timeout: 60000 });
  await sleep(600);
  t.expect(await p.g('getComputedStyle(document.getElementById("ngplus-note")).display !== "none"'), 'catatan New Game+ di layar judul');
  await p.click('#btn-gallery', 400);
  t.expect(await p.g('document.querySelectorAll("#mn-gallery .mn-card:not(.locked)").length === 1'), 'Galeri: 1 ending terbuka');
  await p.click('#mn-gallery [data-tab="ach"]', 300);
  const nAch = await p.g('document.querySelectorAll("#mn-gallery .mn-ach .a:not(.locked)").length');
  t.expect(nAch >= 5, `tab Pencapaian: ${nAch} terbuka`);
  await p.click('#mn-gallery [data-a="close"]', 200);
  await p.startNew();
  await sleep(3300);
  await p.ensureLock();
  await p.eval(() => __game.teleport(0, 1.0));
  await p.waitInteraction();
  await p.press('KeyE');
  await sleep(200);
  await p.press('KeyS');
  const stopped = await p.waitFor('__game.dialog && /déjà vu/.test(__game.dialog.text || "") && !__game.dialog.skip', 8000, 100);
  t.expect(stopped, 'Skip berhenti di baris baru New Game+ (déjà vu)');

  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.close();
}
