// tests/lib.mjs — Helper tes end-to-end (puppeteer-core + Chrome/Edge yang sudah terpasang)
// ─────────────────────────────────────────────────────────────────────────────
// Semua tes memakai hook debug window.__game (hanya ada di mode dev / `npm run dev`).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Cari Chrome / Edge / Chromium. Bisa dipaksa lewat variabel lingkungan CHROME_PATH. */
export function findChrome() {
  const env = process.env.CHROME_PATH;
  if (env && fs.existsSync(env)) return env;
  const local = process.env.LOCALAPPDATA || '';
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    path.join(local, 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ];
  const found = candidates.find(p => p && fs.existsSync(p));
  if (!found) {
    throw new Error('Chrome/Edge tidak ditemukan. Set CHROME_PATH, mis.: CHROME_PATH="C:/.../chrome.exe" npm test');
  }
  return found;
}

export async function launchBrowser() {
  return puppeteer.launch({
    executablePath: findChrome(),
    headless: process.env.HEADFUL ? false : 'new',
    args: [
      '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
      '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required',
    ],
    defaultViewport: { width: 1280, height: 720 },
  });
}

/**
 * Konteks per suite: pencatat hasil, pembuat halaman, dan helper umum.
 * Setiap halaman dibuat di konteks browser baru → localStorage bersih.
 */
export function createContext({ browser, baseUrl, shotsDir, results }) {
  let currentSuite = '';
  const t = {
    baseUrl,
    setSuite(name) { currentSuite = name; },
    expect(cond, msg) {
      results.push({ suite: currentSuite, ok: !!cond, msg });
      console.log(cond ? '  \x1b[32m✔\x1b[0m' : '  \x1b[31m✘\x1b[0m', msg);
      return !!cond;
    },
    log(...a) { console.log('   ·', ...a); },

    /**
     * Buka halaman game.
     * @param {object} o  query: string (mis. "lang=en"), seed: objek simpanan awal,
     *                    viewport, touch: emulasi layar sentuh
     */
    async open(o = {}) {
      const ctx = await browser.createBrowserContext();
      const page = await ctx.newPage();
      if (o.viewport) await page.setViewport(o.viewport);
      const errors = [];
      page.on('console', m => {
        const ty = m.type();
        if (ty === 'error' || ty === 'warn' || ty === 'warning') errors.push(`[${ty}] ${m.text()}`);
      });
      page.on('pageerror', e => errors.push('[pageerror] ' + e.message));
      page.on('response', r => { if (r.status() >= 400) errors.push('[http ' + r.status() + '] ' + r.url()); });
      // Cuaca acak (sore hujan) dimatikan agar tes deterministik; tes hujan
      // menyalakannya sendiri lewat window.__forceRain = true sebelum mulai.
      await page.evaluateOnNewDocument(() => { window.__forceRain = false; });
      if (o.seed) {
        // Suntik data simpanan SEBELUM skrip game jalan (hanya pada muatan pertama)
        await page.evaluateOnNewDocument(seed => {
          if (sessionStorage.getItem('__seeded')) return;
          sessionStorage.setItem('__seeded', '1');
          localStorage.setItem('surat-dari-m.save.v1', JSON.stringify(seed));
        }, o.seed);
      }
      const url = baseUrl + (o.query ? '?' + o.query : '');
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__game, { timeout: 90000 });
      await sleep(500);
      return new GamePage(ctx, page, errors, shotsDir);
    },
  };
  return t;
}

export class GamePage {
  constructor(ctx, page, errors, shotsDir) {
    this.ctx = ctx; this.page = page; this.errors = errors; this.shotsDir = shotsDir;
  }
  /** Evaluasi ekspresi JS (string) di halaman. */
  g(expr) { return this.page.evaluate(new Function('return (' + expr + ')')); }
  eval(fn, ...args) { return this.page.evaluate(fn, ...args); }
  async waitFor(expr, ms = 10000, step = 150) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await this.g(expr)) return true; await sleep(step); }
    return false;
  }
  /**
   * Tunggu sasaran interaksi (prompt [E]) alih-alih sleep tetap: sasaran baru dievaluasi
   * di frame berikutnya setelah teleport, dan saat FPS rendah 300 ms bisa belum cukup.
   * id kosong = sasaran apa pun. @returns {Promise<boolean>}
   */
  async waitInteraction(id, ms = 6000) {
    const ok = await this.waitFor(id ? `__game.interaction === ${JSON.stringify(id)}` : '!!__game.interaction', ms, 80);
    await sleep(60); // satu frame lagi agar label prompt di DOM ikut diperbarui
    return ok;
  }
  async press(key, n = 1, gap = 200) {
    for (let i = 0; i < n; i++) { await this.page.keyboard.press(key); await sleep(gap); }
  }
  async click(sel, wait = 250) { await this.page.click(sel); await sleep(wait); }
  async shot(name) {
    if (!this.shotsDir) return;
    await this.page.screenshot({ path: path.join(this.shotsDir, name + '.png') });
  }
  /** Status kunci mouse tiruan (headless tidak selalu mengizinkan pointer lock). */
  async ensureLock() {
    await this.eval(() => {
      const c = __game.controls;
      if (!c.isLocked) { c.isLocked = true; c.dispatchEvent({ type: 'lock' }); }
    });
  }
  async ensureUnlock() {
    await this.eval(() => {
      const c = __game.controls;
      if (c.isLocked && !document.pointerLockElement) { c.isLocked = false; c.dispatchEvent({ type: 'unlock' }); }
    });
  }
  /** Mulai cerita baru dari layar judul (lewati cutscene, klik intro). */
  async startNew() {
    await this.page.click('#btn-start');
    await this.page.waitForFunction(() => getComputedStyle(document.getElementById('cutscene')).display === 'flex', { timeout: 90000 });
    await sleep(800);
    await this.page.click('#cutscene-skip');
    await this.page.waitForSelector('#intro-btn', { visible: true, timeout: 15000 });
    await sleep(900);
    await this.page.click('#intro-btn');
    await sleep(1200);
    await this.ensureLock();
  }
  /**
   * Mainkan dialog sampai selesai. choices: nomor jawaban berurutan (default 1).
   * @returns {string[][]} daftar opsi di setiap pilihan
   */
  async playDialog(choices = [], opts = {}) {
    const seen = [];
    for (let i = 0; i < 120 && (await this.g('__game.dialogActive')); i++) {
      const d = await this.g('__game.dialog');
      if (opts.onLine) await opts.onLine(d);
      if (d.kind === 'choice' && d.cursor === d.total - 1) {
        const o = await this.g('[...document.querySelectorAll("#dlg .dlg-choice")].map(b => b.textContent.trim())');
        seen.push(o);
        await this.press('Digit' + (choices.shift() || 1), 1, 250);
      } else {
        await this.press('KeyE', 1, 140);
      }
    }
    return seen;
  }
  /** Error konsol selain peringatan yang diketahui tidak berbahaya. */
  realErrors() {
    return this.errors.filter(e => !/GPU stall|ReadPixels|Automatic fallback to software WebGL|WebGL.*performance/i.test(e));
  }
  async close() { await this.ctx.close(); }
}
