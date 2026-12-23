// Bahasa Inggris: ?lang=en, teks statis & dinamis, dan ganti bahasa lewat Pengaturan
import { sleep } from '../lib.mjs';

export default async function (t) {
  const p = await t.open({ query: 'lang=en' });
  const title = await p.g('({ sub: document.querySelector("#title-screen .subtitle").textContent, start: document.getElementById("btn-start").textContent, mg: document.getElementById("btn-minigame").textContent, lang: document.documentElement.lang })');
  t.expect(title.lang === 'en' && /romantic adventure/.test(title.sub) && /Start Adventure/.test(title.start) && /Minigame Mode/.test(title.mg),
    `layar judul berbahasa Inggris ("${title.start.trim()}")`);
  await p.click('#btn-settings', 300);
  t.expect(/Settings/.test(await p.g('document.querySelector("#mn-settings h3").textContent')), 'Pengaturan: "Settings"');
  await p.press('Escape');
  await p.click('#btn-controls', 300);
  t.expect(/Hold Shift/.test(await p.g('document.getElementById("controls-modal").textContent')), 'tabel kontrol: "Hold Shift — Run"');
  await p.press('Escape');

  await p.page.click('#btn-start');
  await p.page.waitForFunction(() => getComputedStyle(document.getElementById('cutscene')).display === 'flex', { timeout: 90000 });
  t.expect(/Press space to skip/.test(await p.g('document.getElementById("cutscene-skip").textContent')), 'cutscene: "Press space to skip"');
  await sleep(1400);
  t.expect(/ordinary night/.test(await p.g('document.getElementById("cutscene-text").textContent')), 'cutscene berbahasa Inggris');
  await p.click('#cutscene-skip', 200);
  await p.page.waitForSelector('#intro-btn', { visible: true, timeout: 15000 });
  const intro = await p.g('document.getElementById("intro-screen").textContent');
  t.expect(/Letter from/.test(intro) && /Start Story/.test(intro) && /Run \(hold\)/.test(intro), 'layar intro: "Letter from M", "Start Story", "Shift Run (hold)"');
  await sleep(900);
  await p.click('#intro-btn', 1200);
  await p.ensureLock();
  await sleep(3300);
  t.expect(/affection/.test(await p.g('document.getElementById("hud-heart").textContent')), 'HUD: "affection points"');
  await p.eval(() => __game.teleport(0, 1.0));
  await p.waitInteraction();
  await p.press('KeyE'); await sleep(500);
  const dlg = await p.g('({ next: document.querySelector("#dlg [data-act=next]").textContent, back: document.querySelector("#dlg [data-act=back]").textContent, name: document.querySelector("#dlg .dlg-name").textContent })');
  t.expect(/Next|Done/.test(dlg.next) && /Back/.test(dlg.back) && dlg.name === 'Note on Your Desk', `dialog: tombol "${dlg.back.trim().split(' ')[1]}"/"Next", pembicara "${dlg.name}"`);
  const line = await p.g('__game.dialog.text');
  t.log('baris pertama:', line);
  t.expect(/[A-Za-z]/.test(line) && !/\b(yang|kamu|dan)\b/.test(line), 'naskah berbahasa Inggris');
  await p.shot('language-01-dialog-en');
  await p.close();

  // ── Ganti bahasa lewat Pengaturan (muat ulang, tersimpan) ──
  const q = await t.open();
  await q.click('#btn-settings', 300);
  await q.click('#mn-settings [data-seg="lang"] button[data-v="en"]', 300);
  t.expect(await q.g('document.getElementById("mn-confirm").classList.contains("show")'), 'ganti bahasa meminta konfirmasi muat ulang');
  await Promise.all([q.page.waitForNavigation({ waitUntil: 'domcontentloaded' }), q.page.click('#mn-confirm [data-c="yes"]')]);
  await q.page.waitForFunction(() => window.__game, { timeout: 60000 });
  await sleep(500);
  t.expect(await q.g('__game.lang === "en" && __game.settings.lang === "en" && /Start Adventure/.test(document.getElementById("btn-start").textContent)'),
    'setelah muat ulang: bahasa Inggris & tersimpan');
  await q.click('#btn-settings', 300);
  await q.click('#mn-settings [data-seg="lang"] button[data-v="id"]', 300);
  await Promise.all([q.page.waitForNavigation({ waitUntil: 'domcontentloaded' }), q.page.click('#mn-confirm [data-c="yes"]')]);
  await q.page.waitForFunction(() => window.__game, { timeout: 60000 });
  await sleep(500);
  t.expect(await q.g('__game.lang === "id" && /Mulai Petualangan/.test(document.getElementById("btn-start").textContent)'), 'kembali ke Bahasa Indonesia');
  const errs = q.realErrors();
  t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await q.close();
}
