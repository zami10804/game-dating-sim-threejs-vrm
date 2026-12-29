// Kontrol layar sentuh (?touch=1): joystick jalan/lari, geser untuk melihat,
// tombol interaksi / riwayat / jeda, petunjuk putar layar
import { sleep } from '../lib.mjs';

const yaw = p => p.eval(() => {
  const q = __game.camera.quaternion;
  const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
  return Math.atan2(fx, fz) * 180 / Math.PI;
});

export default async function (t) {
  const p = await t.open({ query: 'touch=1', viewport: { width: 844, height: 390, hasTouch: true } });
  t.expect(await p.g('__game.touch && document.documentElement.classList.contains("touch")'), 'mode sentuh aktif (?touch=1)');
  await p.shot('touch-01-title');
  await p.click('#btn-controls', 300);
  const rows = await p.g('({ touch: [...document.querySelectorAll("#controls-modal .only-touch")].filter(e => getComputedStyle(e).display !== "none").length, mouse: [...document.querySelectorAll("#controls-modal .only-mouse")].filter(e => getComputedStyle(e).display !== "none").length })');
  t.expect(rows.touch > 4 && rows.mouse === 0, 'tabel kontrol menampilkan kontrol sentuh');
  await p.click('#controls-close', 200);

  await p.page.click('#btn-start');
  await p.page.waitForFunction(() => getComputedStyle(document.getElementById('cutscene')).display === 'flex', { timeout: 90000 });
  t.expect(/Ketuk/.test(await p.g('document.getElementById("cutscene-skip").textContent')), 'cutscene: "Ketuk di sini untuk lewati"');
  await p.click('#cutscene-skip', 200);
  await p.page.waitForSelector('#intro-btn', { visible: true, timeout: 15000 });
  t.expect(/Joystick kiri/.test(await p.g('document.getElementById("intro-screen").textContent')), 'layar intro menjelaskan joystick');
  await sleep(900);
  await p.click('#intro-btn', 1200);
  t.expect(await p.g('__game.locked && __game.state === "EKSPLORASI_1"'), 'ketuk "Mulai Cerita" → bermain (tanpa pointer lock)');
  await sleep(3300);
  t.expect(await p.g('getComputedStyle(document.getElementById("touch-ui")).display === "block"'), 'joystick & tombol tampil saat bermain');
  await p.shot('touch-02-hud');

  // ── Joystick: dorong sedikit = jalan pelan, sampai tepi = lari ──
  await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); });
  await sleep(200);
  const m = p.page.mouse;
  const yj = await yaw(p);
  await m.move(150, 300); await m.down(); await sleep(60);
  await m.move(150, 272, { steps: 4 }); await sleep(250);
  const slow = await p.g('({ s: __game.speed, r: __game.running })');
  t.expect(slow.s > 0.5 && slow.s < 1.35 && !slow.r, `dorong sedikit = jalan pelan (${slow.s.toFixed(2)} m/dtk)`);
  await m.move(150, 230, { steps: 4 }); await sleep(250);
  const fast = await p.g('({ s: __game.speed, r: __game.running, cls: document.getElementById("touch-joy").className })');
  t.expect(fast.s === 4 && fast.r && /run/.test(fast.cls), `dorong ke tepi = lari (${fast.s} m/dtk, label LARI)`);
  t.expect(Math.abs((((await yaw(p)) - yj + 540) % 360) - 180) < 0.5, 'joystick tidak ikut memutar pandangan');
  await p.shot('touch-03-joystick-run');
  await m.up(); await sleep(200);
  t.expect((await p.g('__game.speed')) === 0, 'lepas joystick = berhenti');

  // ── Geser layar kanan = melihat ──
  const y0 = await yaw(p);
  await m.move(650, 200); await m.down();
  await m.move(560, 200, { steps: 6 }); await m.up();
  await sleep(150);
  const y1 = await yaw(p);
  const dy = Math.abs(((y1 - y0 + 540) % 360) - 180);
  t.expect(dy > 10, `geser layar kanan memutar pandangan (${dy.toFixed(0)}°)`);

  // ── Tombol interaksi ──
  await p.eval(() => __game.teleport(0, 1.0));
  await sleep(400);
  t.expect(await p.g('document.getElementById("tbtn-act").classList.contains("ready")'), 'tombol ✋ menyala saat ada yang bisa disentuh');
  const r = await p.g('(() => { const b = document.getElementById("tbtn-act").getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()');
  await p.page.touchscreen.tap(r.x, r.y);
  await sleep(500);
  t.expect(await p.g('__game.dialogActive'), 'ketuk ✋ → membaca catatan');
  t.expect(await p.g('getComputedStyle(document.getElementById("touch-ui")).display === "none"'), 'kontrol sentuh disembunyikan selama dialog');
  const c0 = await p.g('__game.dialog.cursor');
  await p.click('#dlg .dlg-text', 150);
  await p.click('#dlg .dlg-text', 300);
  t.expect((await p.g('__game.dialog.cursor')) > c0, 'ketuk teks dialog = lanjut');
  await p.shot('touch-04-dialog');
  await p.playDialog();
  await sleep(500);
  t.expect(await p.g('__game.locked'), 'setelah dialog kembali bermain otomatis');

  // ── Jeda ──
  await p.page.click('#tbtn-pause'); await sleep(400);
  t.expect(await p.g('!document.getElementById("overlay").classList.contains("hidden") && !__game.locked'), 'tombol ⏸ membuka menu jeda');
  await p.click('[data-ov="resume"]', 400);
  t.expect(await p.g('__game.locked && document.getElementById("overlay").classList.contains("hidden")'), '"Lanjutkan" kembali bermain');

  // ── Layar tegak → petunjuk putar perangkat ──
  await p.page.setViewport({ width: 390, height: 844, hasTouch: true });
  await sleep(300);
  t.expect(await p.g('getComputedStyle(document.getElementById("rotate-hint")).display === "flex"'), 'layar tegak → petunjuk "putar perangkat"');
  await p.shot('touch-05-rotate');
  await p.click('#rotate-hint button', 200);
  t.expect(await p.g('getComputedStyle(document.getElementById("rotate-hint")).display === "none"'), '"Tetap lanjutkan" menutup petunjuk');

  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.close();
}
