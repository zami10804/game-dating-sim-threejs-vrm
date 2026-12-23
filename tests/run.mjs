// tests/run.mjs — Jalankan semua tes end-to-end: `npm test`
// ─────────────────────────────────────────────────────────────────────────────
// 1. Menyalakan server Vite (mode dev, port bebas) secara otomatis
// 2. Membuka Chrome/Edge headless lewat puppeteer-core
// 3. Menjalankan setiap suite di tests/suites/ berurutan
//
// Opsi:
//   npm test -- movement story     → hanya suite yang namanya mengandung kata itu
//   CHROME_PATH=/path/ke/chrome     → pakai browser tertentu
//   HEADFUL=1                       → tampilkan jendela browser
//   SHOTS=1                         → simpan screenshot ke tests/screenshots/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { launchBrowser, createContext } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const filters = process.argv.slice(2).map(s => s.toLowerCase());

const suiteFiles = fs.readdirSync(path.join(here, 'suites'))
  .filter(f => f.endsWith('.mjs'))
  .sort()
  .filter(f => !filters.length || filters.some(k => f.toLowerCase().includes(k)));

if (!suiteFiles.length) {
  console.error('Tidak ada suite yang cocok dengan:', filters.join(', '));
  process.exit(1);
}

const shotsDir = process.env.SHOTS ? path.join(here, 'screenshots') : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const server = await createServer({
  root,
  logLevel: 'error',
  server: { port: 5199, strictPort: false, host: '127.0.0.1' },
});
await server.listen();
const addr = server.httpServer.address();
const baseUrl = `http://127.0.0.1:${addr.port}/`;
console.log(`Server Vite: ${baseUrl}`);

const browser = await launchBrowser();
const results = [];
const t = createContext({ browser, baseUrl, shotsDir, results });
const crashed = [];
const t0 = Date.now();

for (const file of suiteFiles) {
  const name = file.replace(/^\d+-/, '').replace(/\.mjs$/, '');
  console.log(`\n\x1b[1m▶ ${name}\x1b[0m`);
  t.setSuite(name);
  const s0 = Date.now();
  try {
    const mod = await import(pathToFileURL(path.join(here, 'suites', file)).href);
    await mod.default(t);
  } catch (e) {
    crashed.push(name);
    t.expect(false, `suite "${name}" berhenti karena error: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`);
  }
  console.log(`   (${((Date.now() - s0) / 1000).toFixed(1)} dtk)`);
}

await browser.close();
await server.close();

const failed = results.filter(r => !r.ok);
console.log('\n' + '─'.repeat(60));
console.log(`${results.length - failed.length} lulus, ${failed.length} gagal — ${suiteFiles.length} suite, ${((Date.now() - t0) / 1000).toFixed(0)} dtk`);
if (failed.length) {
  console.log('\nGagal:');
  for (const f of failed) console.log(`  [${f.suite}] ${f.msg}`);
}
process.exit(failed.length ? 1 : 0);
