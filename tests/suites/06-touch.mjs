// Kontrol layar sentuh (?touch=1): joystick yang tempatnya tetap, tombol lari (ketuk &
// tahan), geser untuk melihat, tombol interaksi / HP / riwayat / jeda, petunjuk putar layar,
// mode gim (satu ketukan = layar penuh & mendatar) dan pemasangan di layar utama
import { sleep } from '../lib.mjs';

/** Jari sungguhan (multi-sentuh lewat CDP): down/move/up per nomor jari. */
async function fingers(p) {
  const cdp = await p.page.createCDPSession(), on = new Map();
  const send = (type, pts = [...on]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, [x, y]]) => ({ id, x, y })) });
  return {
    async down(id, x, y) { on.set(id, [x, y]); await send('touchStart'); },
    async move(id, x, y, steps = 4) {
      const [x0, y0] = on.get(id);
      for (let i = 1; i <= steps; i++) { on.set(id, [x0 + (x - x0) * i / steps, y0 + (y - y0) * i / steps]); await send('touchMove'); }
    },
    async up(id) { const at = on.get(id); on.delete(id); await send('touchEnd', [[id, at]]); }, // touchEnd: sebutkan jari yang dilepas
  };
}
const centerOf = (p, id) => p.eval(id => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, id);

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

  // ── Joystick: tempatnya tetap; dorong sedikit = jalan pelan, sejauh apa pun tetap jalan ──
  const start = async () => { await p.eval(() => { __game.teleport(-2.25, -2.2); __game.lookAt(-2.25, 1.5, 8); }); await sleep(200); };
  const now = () => p.g('({ s: __game.speed, r: __game.running, on: document.getElementById("tbtn-run").classList.contains("on"), pink: document.getElementById("touch-joy").classList.contains("run") })');
  const turn = (a, b) => Math.abs(((b - a + 540) % 360) - 180);
  const f = await fingers(p);
  await p.eval(async () => { window.__pl = await import('/src/player.js'); });
  t.expect(await p.waitFor('__pl.canPlayerAct()', 15000), 'kartu judul babak selesai → pemain boleh bergerak');
  await start();
  const [jx, jy] = await centerOf(p, 'touch-joy'), [rx, ry] = await centerOf(p, 'tbtn-run');
  const yj = await yaw(p);
  await f.down(1, jx + 30, jy + 20); await sleep(120);
  const base = await centerOf(p, 'touch-joy');
  t.expect(Math.hypot(base[0] - jx, base[1] - jy) < 0.5, 'joystick tetap di tempatnya walau disentuh tidak tepat di tengah');
  await f.move(1, jx, jy - 22); await sleep(250);
  const slow = await now();
  t.expect(slow.s > 0.5 && slow.s < 1.2 && !slow.r, `dorong sedikit = jalan pelan (${slow.s.toFixed(2)} m/dtk)`);
  await f.move(1, jx, jy - 130); await sleep(250);
  const walk = await now(), far = await centerOf(p, 'touch-joy');
  t.expect(Math.abs(walk.s - 1.35) < 0.02 && !walk.r && !walk.on, `dorong sejauh apa pun = jalan biasa, tidak lari sendiri (${walk.s.toFixed(2)} m/dtk)`);
  t.expect(Math.hypot(far[0] - jx, far[1] - jy) < 0.5, 'joystick tidak bergeser mengikuti jari');

  // ── Tombol lari: ketuk = terus berlari, ketuk lagi = jalan; tahan = selama ditahan ──
  await start();
  await f.down(2, rx, ry); await sleep(80); await f.up(2); await sleep(250);
  const run = await now();
  t.expect(run.s === 4 && run.r && run.on && run.pink, `ketuk tombol lari sambil mendorong joystick → berlari (${run.s} m/dtk), tombol menyala`);
  await p.shot('touch-03-joystick-run');
  await start();
  await f.down(2, rx, ry); await sleep(80); await f.up(2); await sleep(250);
  const back = await now();
  t.expect(Math.abs(back.s - 1.35) < 0.02 && !back.on, `ketuk lagi → kembali berjalan (${back.s.toFixed(2)} m/dtk)`);
  await start();
  await f.down(2, rx, ry); await sleep(650);
  const held = await now();
  await f.up(2); await sleep(250);
  const after = await now();
  t.expect(held.s === 4 && Math.abs(after.s - 1.35) < 0.02 && !after.on, `tahan tombol lari → berlari selama ditahan (${held.s} lalu ${after.s.toFixed(2)} m/dtk)`);
  t.expect(turn(yj, await yaw(p)) < 0.5, 'joystick & tombol lari tidak ikut memutar pandangan');

  // ── Geser layar = melihat, juga sambil berjalan dan walau ada jari lain yang diam di layar ──
  await start();
  const y0 = await yaw(p);
  await f.down(3, 330, 190); // jari yang meleset dari joystick
  await f.down(4, 650, 200); await f.move(4, 560, 200, 6); await sleep(150);
  const y1 = await yaw(p), both = await now();
  t.expect(turn(y0, y1) > 10 && both.s > 1, `geser layar memutar pandangan sambil berjalan (${turn(y0, y1).toFixed(0)}°)`);
  await f.up(4); await f.up(3); await f.up(1); await sleep(200);
  t.expect((await p.g('__game.speed')) === 0, 'lepas joystick = berhenti');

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

  // ── Tombol HP: di atas lapisan sentuh, jadi benar-benar bisa diketuk ──
  await p.eval(() => { __game.gameState.noteRead = true; __game.switchState('EKSPLORASI_2', { restore: true }); });
  await p.waitFor('!__game.pending', 15000);
  await sleep(1500);
  await p.ensureLock();
  await p.eval(() => __game.setClock(838));
  await p.waitFor('document.getElementById("phone-btn").classList.contains("unread")', 8000);
  await p.ensureLock();
  const [hx, hy] = await centerOf(p, 'phone-btn');
  await f.down(5, hx, hy); await sleep(60); await f.up(5);
  t.expect(await p.waitFor('__game.phone.open', 3000), 'ketuk tombol HP → pesan teman terbuka');
  await p.shot('touch-06-hp');
  await p.press('Escape'); await sleep(400);

  // ── Layar tegak → petunjuk putar perangkat ──
  await p.page.setViewport({ width: 390, height: 844, hasTouch: true });
  await sleep(300);
  t.expect(await p.g('getComputedStyle(document.getElementById("rotate-hint")).display === "flex"'), 'layar tegak → petunjuk "putar perangkat"');
  await p.shot('touch-05-rotate');
  t.expect(await p.g('!document.querySelector("#rotate-hint button")'), 'tidak ada pilihan bermain dengan posisi tegak');
  await p.page.setViewport({ width: 844, height: 390, hasTouch: true });
  await sleep(300);
  t.expect(await p.g('getComputedStyle(document.getElementById("rotate-hint")).display === "none"'), 'layar mendatar lagi → petunjuk hilang');
  noErrors(t, p);
  await p.close();

  await gameMode(t);
  await iphone(t);
}

const noErrors = (t, p) => {
  const errs = p.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
};
const PORTRAIT = { width: 390, height: 844, isMobile: true, hasTouch: true };
const panel = p => p.eval(() => {
  const h = document.getElementById('rotate-hint');
  const on = s => { const e = h.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; };
  return { show: getComputedStyle(h).display === 'flex', tap: on('.tap'), turn: on('.turn') };
});
const visible = (p, sel) => p.eval(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; }, sel);

/** Muat ulang dengan perangkat tiruan yang disiapkan sebelum skrip gim berjalan. */
async function openAs(t, setup, ua) {
  const p = await t.open({ query: 'touch=1', viewport: PORTRAIT });
  if (ua) await p.page.setUserAgent(ua);
  await p.page.evaluateOnNewDocument(setup);
  await p.page.reload({ waitUntil: 'domcontentloaded' });
  await p.page.waitForFunction(() => window.__game, { timeout: 90000 });
  await sleep(500);
  return p;
}

// ═══ Android: link dibuka dengan ponsel tegak → satu ketukan → layar penuh & mendatar ═══
async function gameMode(t) {
  const p = await openAs(t, () => {
    window.__fs = { asked: 0, lock: [] };
    const ask = Element.prototype.requestFullscreen;
    Element.prototype.requestFullscreen = function (o) { __fs.asked++; __fs.active = navigator.userActivation.isActive; return ask.call(this, o); };
    ScreenOrientation.prototype.lock = async o => { __fs.lock.push([o, !!document.fullscreenElement]); };
  });
  const f = await fingers(p), tap = async (x, y) => { await f.down(1, x, y); await sleep(50); await f.up(1); await sleep(500); };
  const full = () => p.g('!!document.fullscreenElement');
  const a = await panel(p);
  t.expect(a.show && a.tap && !a.turn && !(await full()), 'link dibuka dengan ponsel tegak → panel "Ketuk untuk bermain"');
  t.expect((await p.g('document.querySelector("#rotate-hint .tap").textContent.trim()')) === 'Ketuk untuk bermain', 'panelnya hanya berisi ajakan mengetuk');
  await p.shot('touch-07-ketuk');
  await tap(195, 260);
  const fs = await p.g('__fs');
  t.expect((await full()) && fs.asked === 1 && fs.active, 'satu ketukan di mana pun → layar penuh');
  t.expect(fs.lock.length === 1 && fs.lock[0][0] === 'landscape' && fs.lock[0][1], 'layar dikunci mendatar setelah layar penuh menyala');
  await p.page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); // yang dilakukan ponsel setelah dikunci
  await sleep(400);
  t.expect(!(await panel(p)).show && await visible(p, '#btn-start'), 'layar sudah mendatar → panel hilang, layar judul tampil');

  await p.eval(() => document.exitFullscreen()); await sleep(400);
  t.expect(!(await full()), '(keluar dari layar penuh, mis. gestur kembali)');
  await tap(700, 200);
  t.expect(await full(), 'sentuhan berikutnya menyalakan layar penuh lagi');

  // Dimatikan lewat Pengaturan → tidak dinyalakan paksa oleh sentuhan berikutnya
  await p.click('#btn-settings', 500);
  await p.eval(() => document.querySelector('[data-t="fullscreen"]').scrollIntoView({ block: 'center' })); await sleep(200);
  const sw = await p.eval(() => { const b = document.querySelector('[data-t="fullscreen"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await tap(...sw);
  const off = await full();
  await tap(20, 200);
  t.expect(!off && !(await full()), 'dimatikan di Pengaturan → tetap mati walau layar disentuh');

  // Pemasangan: tombolnya baru ada setelah browser menawarkannya
  await p.page.reload({ waitUntil: 'domcontentloaded' });
  await p.page.waitForFunction(() => window.__game, { timeout: 90000 });
  await sleep(500);
  const before = await visible(p, '#btn-install');
  await p.eval(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = () => { window.__prompted = navigator.userActivation.isActive; }; e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  t.expect(!before && await visible(p, '#btn-install'), 'tombol "Pasang Gim" muncul saat bisa dipasang');
  await sleep(1600); // animasi masuk
  await p.shot('touch-08-pasang');
  const ib = await centerOf(p, 'btn-install');
  await tap(...ib);
  t.expect((await p.g('window.__prompted')) === true && !(await visible(p, '#btn-install')), 'ketuk "Pasang Gim" → dialog pemasangan browser, lalu tombolnya hilang');
  const app = await p.eval(async () => {
    const url = document.querySelector('link[rel="manifest"]').href, m = await (await fetch(url)).json();
    const size = src => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => r('gagal'); i.src = new URL(src, url).href; });
    return { d: m.display, o: m.orientation, ok: (await Promise.all(m.icons.map(async i => (await size(i.src)) === i.sizes))).every(Boolean), apple: await size(document.querySelector('link[rel="apple-touch-icon"]').href) };
  });
  t.expect(app.d === 'fullscreen' && app.o === 'landscape' && app.ok && app.apple === '180x180', 'aplikasi terpasang: layar penuh & mendatar sejak dibuka, semua ikonnya ada');
  noErrors(t, p);
  await p.close();
}

// ═══ iPhone: Safari tidak punya layar penuh untuk situs web → arahkan ke layar utama ═══
async function iphone(t) {
  const p = await openAs(t, () => {
    delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; delete Element.prototype.webkitRequestFullScreen;
  }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1');
  const a = await panel(p);
  t.expect(a.show && a.turn && !a.tap, 'iPhone tegak → "putar perangkatmu" (tidak menjanjikan layar penuh)');
  await p.shot('touch-09-iphone');
  await p.page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await sleep(400);
  await p.click('#btn-install', 400);
  t.expect(/Tambah ke Layar Utama/.test(await p.g('document.getElementById("mn-confirm").textContent')) && await p.g('document.getElementById("mn-confirm").classList.contains("show")'), 'iPhone: "Pasang Gim" menjelaskan caranya');
  await p.shot('touch-10-iphone-pasang');
  await p.click('#mn-confirm [data-c="yes"]', 300);
  await p.click('#btn-settings', 400);
  t.expect(!(await p.g('!!document.querySelector(\'[data-t="fullscreen"]\')')), 'iPhone: sakelar layar penuh yang tidak berfungsi tidak ditampilkan');

  // Bilah Safari tidak bisa disembunyikan: judul harus muat di layar yang sangat pendek, walau semua tombol tampil
  await p.page.setViewport({ width: 640, height: 320, isMobile: true, hasTouch: true });
  const out = await p.eval(() => {
    for (const id of ['btn-continue', 'btn-chapters', 'btn-freeroam', 'btn-install', 'ngplus-note']) document.getElementById(id).style.display = '';
    document.getElementById('ngplus-note').textContent = '✦ New Game+ · tamat 12× · ending 4/5 · fragmen surat 4/5 — Mika sepertinya mengingat sesuatu...';
    const foot = document.querySelector('#title-screen .credits').getBoundingClientRect().top;
    return [...document.querySelectorAll('#title-screen h1, #title-screen button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.top < 0 || r.bottom > foot + 4); }).map(e => e.id || e.tagName);
  });
  t.expect(!out.length, 'layar judul muat di ponsel mendatar yang pendek (640×320)' + (out.length ? ': ' + out.join(', ') : ''));
  noErrors(t, p);
  await p.close();
}
