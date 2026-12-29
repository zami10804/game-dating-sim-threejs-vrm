// src/minigame-engklek.js — Minigame Babak 1: Engklek (hopscotch tradisional)
// ─────────────────────────────────────────────────────────────────────────────
// Tiga ronde, bergantian dengan Mika. Satu giliran = tiga tahap:
//   1. LEMPAR  — power meter bolak-balik; tekan Spasi/klik saat penunjuk di kotak
//                sasaran → gacuk mendarat di kotak itu.
//   2. LOMPAT  — lompat satu kaki mengikuti ketukan (tekan tepat saat lingkaran
//                menutup), melewati kotak yang berisi gacuk.
//   3. AMBIL   — di perjalanan pulang, membungkuk mengambil gacuk sambil menjaga
//                keseimbangan (←/→ atau tombol ◀ ▶) sampai bilah penuh.
// Giliran berhasil = 1 poin. Menang bila poinmu ≥ poin Mika (minimal 1).
// Tingkat kesulitan mengatur kecepatan meter, jendela ketukan, dan goyangan.
import { sfxSuccess, sfxFail, sfxDialTick, sfxMazeStep, sfxCollect } from './audio.js';
import { gameState, GAME_STATES } from './state.js';
import { L } from './i18n.js';
import {
  awardMinigame, byDifficulty, diffBadge, mikaBox, showOutcome, setMgHook, clearMgHook,
  addQuitButton,
} from './minigame-kit.js';
import { setMikaExpression } from './npc.js';

const TARGETS = [3, 5, 7];      // kotak sasaran gacuk per ronde
const ROWS = [[1], [2], [3], [4, 5], [6], [7, 8]]; // dari bawah ke atas
const PARAMS = {
  //           lintasan meter  toleransi  ketukan  jendela  goyang  labil  kendali  durasi  peluang Mika
  cerita:    { traverse: 2.8, tol: 0.05,  beat: 0.78, win: 0.22, amp: 0.32, instab: 0.5, ctrl: 1.7, hold: 1.5, mika: 0.4 },
  normal:    { traverse: 1.9, tol: 0.012, beat: 0.62, win: 0.15, amp: 0.5,  instab: 0.85, ctrl: 1.55, hold: 2.1, mika: 0.6 },
  tantangan: { traverse: 1.3, tol: 0,     beat: 0.5,  win: 0.11, amp: 0.68, instab: 1.1, ctrl: 1.5, hold: 2.7, mika: 0.8 },
};
const SEG = 1 / 8;

/**
 * @param {object} opts  practice: Mode Minigame (tanpa poin afeksi);
 *                       onResult({won, score}) — score = giliran berhasil (0–3)
 */
export function startEngklekMinigame(controls, switchState, opts = {}) {
  controls.unlock();
  const practice = !!opts.practice;
  let helped = !!opts.helped;
  let P = byDifficulty(PARAMS, { helped });

  const ui = document.createElement('div');
  ui.className = 'mg-ov';
  ui.id = 'engklek-ui';
  ui.dataset.gpKeys = '1';
  ui.innerHTML = `
    <style>
      #engklek-ui .eg-wrap { display: flex; gap: 26px; align-items: center; justify-content: center; flex-wrap: wrap; }
      #engklek-ui .eg-board { display: flex; flex-direction: column-reverse; gap: 6px; align-items: center; padding: 12px 14px 10px;
        background: repeating-linear-gradient(0deg, #3b3a44 0 2px, #33323b 2px 6px); border-radius: 12px; border: 1px solid #4b4a58; }
      #engklek-ui .eg-row { display: flex; gap: 6px; }
      #engklek-ui .eg-cell { position: relative; width: 62px; height: 54px; border: 3px solid #e9e4d6; border-radius: 4px;
        display: grid; place-items: center; font: 700 20px ui-monospace, Consolas, monospace; color: rgba(233,228,214,.55);
        transition: background .15s, box-shadow .15s; }
      #engklek-ui .eg-row.single .eg-cell { width: 130px; }
      #engklek-ui .eg-cell.target { background: rgba(255,121,198,.16); color: #ff9ad5; box-shadow: inset 0 0 0 2px rgba(255,121,198,.6); }
      #engklek-ui .eg-cell.done { background: rgba(80,250,123,.12); }
      #engklek-ui .eg-home { margin-top: 4px; font-size: .72rem; letter-spacing: 2px; color: #9894b2; text-transform: uppercase; }
      #engklek-ui .tok { position: absolute; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
        font: 800 12px 'Segoe UI', sans-serif; color: #170b1b; box-shadow: 0 2px 6px rgba(0,0,0,.5); transition: transform .12s; }
      #engklek-ui .tok.me { background: #8be9fd; left: 4px; bottom: 4px; }
      #engklek-ui .tok.mika { background: #ff79c6; right: 4px; bottom: 4px; }
      #engklek-ui .tok.hop { transform: translateY(-9px) scale(1.08); }
      #engklek-ui .gacuk { position: absolute; top: 5px; right: 6px; width: 14px; height: 10px; border-radius: 50% 40% 50% 45%;
        background: #d9a441; box-shadow: 0 1px 2px #000; }
      #engklek-ui .eg-side { width: min(380px, 92vw); display: flex; flex-direction: column; gap: 10px; }
      #engklek-ui .eg-score { display: flex; justify-content: space-between; padding: 8px 14px; border-radius: 12px; background: #141424; border: 1px solid #282a36; font-weight: 700; }
      #engklek-ui .eg-score b { color: #8be9fd; } #engklek-ui .eg-score i { font-style: normal; color: #ff79c6; }
      #engklek-ui .eg-phase { font-size: .85rem; color: #ffd76a; font-weight: 700; letter-spacing: .5px; min-height: 1.2em; }
      #engklek-ui .eg-meter { position: relative; height: 34px; border-radius: 8px; overflow: hidden; display: flex; background: #1a1a2c; border: 1px solid #3a3a5a; }
      #engklek-ui .eg-meter span { flex: 1; display: grid; place-items: center; font: 700 12px ui-monospace, monospace; color: #a5a2c2;
        border-right: 1px solid #2c2c44; }
      #engklek-ui .eg-meter span.t { background: rgba(255,121,198,.28); color: #fff; }
      #engklek-ui .eg-needle { position: absolute; top: -2px; bottom: -2px; width: 4px; margin-left: -2px; background: #fff; box-shadow: 0 0 8px #fff; border-radius: 2px; }
      #engklek-ui .eg-rhythm { position: relative; height: 92px; display: grid; place-items: center; }
      #engklek-ui .eg-ring { position: absolute; width: 56px; height: 56px; border-radius: 50%; border: 4px solid #ff79c6; }
      #engklek-ui .eg-ring.shrink { border-color: rgba(255,255,255,.75); }
      #engklek-ui .eg-ring.ok { border-color: #50fa7b; box-shadow: 0 0 14px #50fa7b; }
      #engklek-ui .eg-bal { position: relative; height: 26px; border-radius: 99px; background: linear-gradient(90deg, #ff5555 0 8%, #2c2a44 8% 92%, #ff5555 92%); border: 1px solid #44475a; }
      #engklek-ui .eg-bal .c { position: absolute; left: 50%; top: 3px; bottom: 3px; width: 2px; background: rgba(255,255,255,.3); }
      #engklek-ui .eg-bal .n { position: absolute; top: -4px; width: 14px; height: 32px; margin-left: -7px; border-radius: 6px; background: #8be9fd; box-shadow: 0 0 8px #8be9fd; }
      #engklek-ui .eg-prog { height: 6px; border-radius: 99px; background: #23223a; overflow: hidden; }
      #engklek-ui .eg-prog i { display: block; height: 100%; width: 0; background: #50fa7b; }
      #engklek-ui .eg-ctrls { display: flex; gap: 8px; justify-content: center; }
      #engklek-ui .eg-ctrls .mg-btn { min-width: 64px; }
      #engklek-ui .eg-act { width: 100%; font-size: 1.05rem; padding: 14px; }
      #engklek-ui .eg-msg { min-height: 1.3em; text-align: center; font-weight: 700; font-size: .92rem; }
      @media (max-height: 560px) { #engklek-ui .eg-cell { height: 40px; } #engklek-ui h2 { font-size: 1.2rem; } }
    </style>
    <h2>🦶 ${L('Engklek', 'Hopscotch')} ${diffBadge({ helped })}</h2>
    <p class="mg-sub">${L('Lempar gacuk ke kotak sasaran, lompat satu kaki mengikuti ketukan sambil melewati kotak gacuk, lalu ambil gacuknya tanpa jatuh. Bergantian dengan Mika — 3 ronde.',
      'Toss the stone onto the target square, hop on one foot to the beat while skipping its square, then pick it up without falling. Take turns with Mika — 3 rounds.')}</p>
    <div class="eg-wrap">
      <div><div class="eg-board"></div><div class="eg-home" style="text-align:center">▲ ${L('mulai', 'start')}</div></div>
      <div class="eg-side">
        <div class="eg-score"><span>👤 ${L('Kamu', 'You')} <b class="ps">0</b></span><span class="rd"></span><span>Mika <i class="ms">0</i> 🩷</span></div>
        <div class="eg-phase"></div>
        <div class="eg-stage"></div>
        <div class="eg-msg"></div>
        <button class="mg-btn primary eg-act" data-gp>${L('Mulai', 'Start')}</button>
      </div>
    </div>`;
  const mika = mikaBox();
  ui.appendChild(mika.el);
  document.body.appendChild(ui);

  const $ = s => ui.querySelector(s);
  const boardEl = $('.eg-board'), stageEl = $('.eg-stage'), phaseEl = $('.eg-phase'), msgEl = $('.eg-msg');
  const actBtn = $('.eg-act'), psEl = $('.ps'), msEl = $('.ms'), rdEl = $('.rd');
  const cells = {};
  for (const row of ROWS) {
    const r = document.createElement('div');
    r.className = 'eg-row' + (row.length === 1 ? ' single' : '');
    for (const n of row) {
      const c = document.createElement('div');
      c.className = 'eg-cell';
      c.dataset.n = n;
      c.textContent = n;
      cells[n] = c;
      r.appendChild(c);
    }
    boardEl.appendChild(r);
  }
  const tokMe = document.createElement('div'); tokMe.className = 'tok me'; tokMe.textContent = 'C';
  const tokMika = document.createElement('div'); tokMika.className = 'tok mika'; tokMika.textContent = 'M';
  const gacuk = document.createElement('div'); gacuk.className = 'gacuk';

  // ── Status ──
  let round = 0, ps = 0, ms = 0;
  let phase = 'intro';   // intro | throw | hopReady | hop | pickup | back | mika | over
  let t0 = 0, raf = 0, ended = false;
  let target = TARGETS[0];
  let hops = [], hopIdx = 0, beatStart = 0;
  let bal = 0, balT = 0, balInput = 0, balSeed = Math.random() * 10;
  const keys = { left: false, right: false };
  const offQuit = practice ? addQuitButton(ui, () => { ended = true; cleanup(); if (opts.onQuit) opts.onQuit(); }) : null;
  const timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  function setPhase(p, label) { phase = p; phaseEl.textContent = label || ''; }
  function say(text, expr) { mika.say(text, expr); if (!practice) setMikaExpression(expr === 'mikir' ? 'netral' : expr); }
  function placeTok(tok, n) {
    if (tok.parentNode) tok.parentNode.removeChild(tok);
    if (n >= 1 && n <= 8) cells[n].appendChild(tok);
    tok.classList.remove('hop'); void tok.offsetWidth; tok.classList.add('hop');
    setTimeout(() => tok.classList.remove('hop'), 120);
  }
  function placeGacuk(n) { if (gacuk.parentNode) gacuk.parentNode.removeChild(gacuk); if (n) cells[n].appendChild(gacuk); }
  function markTarget(n) { for (const k in cells) cells[k].classList.toggle('target', +k === n); }
  function clearDone() { for (const k in cells) cells[k].classList.remove('done'); }
  function updateScore() { psEl.textContent = ps; msEl.textContent = ms; rdEl.textContent = L(`Ronde ${Math.min(round + 1, 3)}/3`, `Round ${Math.min(round + 1, 3)}/3`); }

  // ── 1. Lempar ──
  function beginThrow() {
    target = TARGETS[round];
    markTarget(target); clearDone(); placeGacuk(0); placeTok(tokMe, 0); placeTok(tokMika, 0);
    setPhase('throw', L(`Ronde ${round + 1} · Giliranmu — LEMPAR gacuk ke kotak ${target}`, `Round ${round + 1} · Your turn — TOSS the stone onto square ${target}`));
    stageEl.innerHTML = `<div class="eg-meter">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<span class="${n === target ? 't' : ''}">${n}</span>`).join('')}<div class="eg-needle"></div></div>`;
    actBtn.textContent = L('Lempar! (Spasi)', 'Toss! (Space)');
    actBtn.disabled = false;
    msgEl.textContent = '';
    t0 = performance.now();
  }
  function meterValue(now) { const t = (now - t0) / 1000 / P.traverse; return 1 - Math.abs((t % 2) - 1); }
  function doThrow() {
    const v = meterValue(performance.now());
    const center = (target - 0.5) * SEG;
    const ok = Math.abs(v - center) <= SEG / 2 + P.tol;
    const landed = ok ? target : Math.min(8, Math.max(1, 1 + Math.floor(v * 8)));
    placeGacuk(landed);
    if (!ok) {
      sfxFail();
      msgEl.innerHTML = `<span style="color:#ffb86c">${L(`Gacuk mendarat di kotak ${landed} — meleset!`, `The stone landed on square ${landed} — missed!`)}</span>`;
      say(L('Melesetnya lumayan, hehe. Santai saja~', "That was a bit off, hehe. Take it easy~"), 'senyum');
      return turnEnd(false);
    }
    sfxDialTick();
    msgEl.innerHTML = `<span style="color:#50fa7b">${L('Masuk! Sekarang lompat mengikuti ketukan.', 'In! Now hop to the beat.')}</span>`;
    beginHop();
  }

  // ── 2. Lompat berirama ──
  function beginHop() {
    hops = [1, 2, 3, 4, 5, 6, 7, 8].filter(n => n !== target);
    hopIdx = 0;
    setPhase('hop', L(`LOMPAT — tekan saat lingkaran menutup (${hops.length} lompatan, lewati kotak ${target})`, `HOP — press as the ring closes (${hops.length} hops, skip square ${target})`));
    stageEl.innerHTML = `<div class="eg-rhythm"><div class="eg-ring"></div><div class="eg-ring shrink"></div></div>`;
    actBtn.textContent = L('Lompat! (Spasi)', 'Hop! (Space)');
    // Dua ketukan pembuka sebagai aba-aba, lompatan pertama di ketukan ketiga
    beatStart = performance.now() + P.beat * 2 * 1000;
    later(() => sfxDialTick(), 0);
    later(() => sfxDialTick(), P.beat * 1000);
  }
  function beatTime(i) { return beatStart + i * P.beat * 1000; }
  function doHop() {
    const now = performance.now();
    const err = (now - beatTime(hopIdx)) / 1000;
    if (Math.abs(err) > P.win) {
      sfxFail();
      msgEl.innerHTML = `<span style="color:#ffb86c">${err < 0 ? L('Terlalu cepat — kakimu oleng!', 'Too early — you wobble!') : L('Terlambat — kakimu menyentuh tanah!', 'Too late — your foot touches down!')}</span>`;
      say(L('Oleng! Hampir jatuh, tuh~', 'Whoa! You almost fell~'), 'kaget');
      return turnEnd(false);
    }
    const n = hops[hopIdx];
    placeTok(tokMe, n);
    cells[n].classList.add('done');
    sfxMazeStep();
    const ring = stageEl.querySelector('.eg-ring');
    if (ring) { ring.classList.add('ok'); setTimeout(() => ring.classList.remove('ok'), 120); }
    hopIdx++;
    if (hopIdx >= hops.length) {
      msgEl.innerHTML = `<span style="color:#50fa7b">${L('Sampai ujung! Balik badan dan ambil gacuknya.', 'Reached the end! Turn around and pick up the stone.')}</span>`;
      later(beginPickup, 450);
      phase = 'hopDone';
    }
  }

  // ── 3. Ambil gacuk sambil menjaga keseimbangan ──
  const pickFrom = () => (target < 8 ? target + 1 : target - 1);
  function beginPickup() {
    placeTok(tokMe, pickFrom());
    bal = 0; balT = 0; balSeed = Math.random() * 10;
    setPhase('pickup', L('AMBIL gacuk — jaga keseimbangan dengan ← → (atau ◀ ▶) sampai bilah hijau penuh', 'PICK UP the stone — keep balance with ← → (or ◀ ▶) until the green bar fills'));
    stageEl.innerHTML = `<div class="eg-bal"><div class="c"></div><div class="n"></div></div><div class="eg-prog"><i></i></div>
      <div class="eg-ctrls"><button class="mg-btn" data-dir="-1" data-gp>◀</button><button class="mg-btn" data-dir="1" data-gp>▶</button></div>`;
    stageEl.querySelectorAll('[data-dir]').forEach(b => {
      const d = +b.dataset.dir;
      const on = e => { e.preventDefault(); balInput = d; };
      const off = () => { if (balInput === d) balInput = 0; };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
    });
    actBtn.textContent = L('Tahan seimbang…', 'Hold steady…');
    actBtn.disabled = true;
    t0 = performance.now();
  }
  function stepBalance(dt) {
    const t = (performance.now() - t0) / 1000 + balSeed;
    const drift = P.amp * (Math.sin(t * 1.9) + 0.6 * Math.sin(t * 3.3 + 1.1) + 0.35 * Math.sin(t * 7.1));
    const input = balInput || (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    bal += (drift + bal * P.instab + input * P.ctrl) * dt;
    balT += dt;
    const n = stageEl.querySelector('.eg-bal .n'), pr = stageEl.querySelector('.eg-prog i');
    if (n) n.style.left = `${50 + Math.max(-1, Math.min(1, bal)) * 46}%`;
    if (pr) pr.style.width = `${Math.min(100, balT / P.hold * 100)}%`;
    if (Math.abs(bal) >= 1) {
      sfxFail();
      msgEl.innerHTML = `<span style="color:#ffb86c">${L('Oleng ke samping — jatuh!', 'You tipped over — fell!')}</span>`;
      say(L('Awas, awas— yah, jatuh! Hehe.', 'Careful— oops, down you go! Hehe.'), 'kaget');
      return turnEnd(false);
    }
    if (balT >= P.hold) pickupDone();
  }
  function pickupDone() {
    phase = 'back';
    placeGacuk(0);
    sfxCollect();
    msgEl.innerHTML = `<span style="color:#50fa7b">${L('Gacuk terambil!', 'Got the stone!')}</span>`;
    // Lompat pulang (otomatis)
    const back = [8, 7, 6, 5, 4, 3, 2, 1].filter(n => n < pickFrom() && n !== target);
    back.forEach((n, i) => later(() => { placeTok(tokMe, n); sfxMazeStep(); }, 160 * (i + 1)));
    later(() => { placeTok(tokMe, 0); turnEnd(true); }, 160 * (back.length + 1) + 150);
  }

  // ── Akhir giliran pemain → giliran Mika ──
  function turnEnd(ok) {
    phase = 'turnEnd';
    actBtn.disabled = true;
    if (ok) {
      ps++;
      sfxSuccess();
      say(round === 0 ? L('Mulus banget! Kamu masih jago, ya.', "So smooth! You've still got it.") : L('Hehe, nggak mau kalah, nih.', "Hehe, you're not letting me win, huh."), 'senang');
    }
    updateScore();
    later(mikaTurn, 1400);
  }
  function mikaTurn() {
    if (ended) return;
    setPhase('mika', L(`Ronde ${round + 1} · Giliran Mika`, `Round ${round + 1} · Mika's turn`));
    stageEl.innerHTML = '';
    msgEl.textContent = '';
    clearDone(); placeGacuk(0); placeTok(tokMe, 0);
    say(L('Giliranku! Lihat, ya~', 'My turn! Watch this~'), 'senyum');
    const ok = window.__mgForceMika !== undefined ? !!window.__mgForceMika : Math.random() < P.mika;
    const failAt = ok ? -1 : Math.floor(Math.random() * 4); // 0 = lempar meleset, lainnya = oleng
    later(() => {
      if (failAt === 0) {
        placeGacuk(Math.min(8, target + 1));
        say(L('Yaah, gacukku meleset!', 'Aww, my stone missed!'), 'sedih');
        return later(mikaDone.bind(null, false), 1100);
      }
      placeGacuk(target);
      const path = [1, 2, 3, 4, 5, 6, 7, 8].filter(n => n !== target);
      const stop = failAt > 0 ? Math.min(path.length - 1, 2 + failAt * 2) : path.length;
      path.slice(0, stop).forEach((n, i) => later(() => { placeTok(tokMika, n); sfxMazeStep(); }, 200 * (i + 1)));
      later(() => {
        if (failAt > 0) { say(L('Aduh, kakiku…! Oleng.', 'Ow, my foot…! I wobbled.'), 'malu'); mikaDone(false); }
        else { placeGacuk(0); placeTok(tokMika, 0); say(L('Yes! Masuk semua!', 'Yes! Nailed it!'), 'senang'); mikaDone(true); }
      }, 200 * (stop + 1) + 250);
    }, 900);
  }
  function mikaDone(ok) {
    if (ok) ms++;
    updateScore();
    round++;
    if (round >= TARGETS.length) return later(finish, 1300);
    later(() => { placeTok(tokMika, 0); beginThrow(); say(L('Ronde berikutnya!', 'Next round!'), 'senyum'); }, 1300);
  }

  // ── Selesai ──
  function finish() {
    if (ended) return;
    phase = 'over';
    const won = ps > 0 && ps >= ms;
    if (won) { sfxSuccess(); say(L('Kamu menang! Ternyata kamu masih ingat caranya.', 'You win! You still remember how to play.'), 'senang'); }
    else { sfxFail(); say(L('Hehe, aku menang. Tapi tadi kamu keren, kok.', 'Hehe, I win. But you looked cool out there.'), 'senyum'); }
    delete ui.dataset.gpKeys;
    showOutcome({
      won, practice, helped,
      title: won ? L(`Menang ${ps}–${ms}!`, `You win ${ps}–${ms}!`) : L(`Mika menang ${ms}–${ps}`, `Mika wins ${ms}–${ps}`),
      detail: won ? L('Mika bertepuk tangan kegirangan.', 'Mika claps with delight.') : L('Engklek memang lebih susah dari kelihatannya.', 'Hopscotch is harder than it looks.'),
      onRetry: () => restart(helped),
      onHelp: () => restart(true),
      onContinue: w => exit(w),
    });
  }
  function restart(withHelp) {
    helped = withHelp;
    P = byDifficulty(PARAMS, { helped });
    ui.querySelector('h2').innerHTML = `🦶 ${L('Engklek', 'Hopscotch')} ${diffBadge({ helped })}`;
    ui.dataset.gpKeys = '1';
    round = 0; ps = 0; ms = 0; ended = false;
    updateScore();
    say(helped ? L('Oke, aku bantu! Meternya kubuat pelan, ketukannya santai.', "Okay, I'll help! Slower meter, relaxed beat.") : L('Ayo, sekali lagi!', "Come on, once more!"), 'senang');
    beginThrow();
    registerHook();
  }
  function exit(won) {
    ended = true;
    cleanup();
    gameState.engklekWon = won;
    awardMinigame('engklek', won, { practice, helped });
    if (opts.onResult) opts.onResult({ won, score: ps, helped });
    switchState(GAME_STATES.EKSPLORASI_2);
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    if (offQuit) offQuit();
    window.removeEventListener('blur', releaseKeys);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    if (ui.parentNode) ui.parentNode.removeChild(ui);
    clearMgHook();
  }

  // ── Input ──
  function act() {
    if (phase === 'intro') { round = 0; beginThrow(); return; }
    if (phase === 'throw') doThrow();
    else if (phase === 'hop') doHop();
  }
  actBtn.addEventListener('click', act);
  function onKeyDown(e) {
    if (!ui.isConnected || document.querySelector('.mg-panel')) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'NumpadEnter') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) act();
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function onKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  }
  // Jendela kehilangan fokus saat tombol ditahan → keyup tidak pernah datang
  function releaseKeys() { keys.left = keys.right = false; balInput = 0; }
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', releaseKeys);

  // ── Loop animasi ──
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (phase === 'throw') {
      const nd = stageEl.querySelector('.eg-needle');
      if (nd) nd.style.left = `${meterValue(now) * 100}%`;
    } else if (phase === 'hop') {
      const ring = stageEl.querySelector('.eg-ring.shrink');
      const next = beatTime(hopIdx);
      const k = Math.max(0, Math.min(1, (next - now) / (P.beat * 1000)));
      if (ring) { ring.style.transform = `scale(${1 + k * 1.6})`; ring.style.opacity = String(0.35 + (1 - k) * 0.65); }
      if (now > next + P.win * 1000) {
        sfxFail();
        msgEl.innerHTML = `<span style="color:#ffb86c">${L('Ketukannya lewat — kakimu menyentuh tanah!', 'You missed the beat — your foot touches down!')}</span>`;
        say(L('Eits, jangan bengong~', "Hey, don't space out~"), 'kesal');
        turnEnd(false);
      }
    } else if (phase === 'pickup') {
      stepBalance(dt);
    }
  }
  raf = requestAnimationFrame(frame);

  // ── Hook tes ──
  function registerHook() {
    setMgHook({
      id: 'engklek',
      get phase() { return phase; },
      get score() { return { ps, ms, round }; },
      get params() { return { ...P }; },
      act,
      /** Lompatan tepat di ketukan berikutnya (tes). */
      hopOnBeat() { const w = beatTime(hopIdx) - performance.now(); return w; },
      setBalanceInput(v) { balInput = v; },
      finishNow(win) { ps = win ? 3 : 0; ms = win ? 0 : 3; round = 3; timers.forEach(clearTimeout); finish(); },
    });
  }
  registerHook();

  updateScore();
  setPhase('intro', L('Siap? Mika menggambar kotak engklek dengan kapur.', 'Ready? Mika draws the hopscotch squares in chalk.'));
  say(L('Aturannya kayak dulu: lempar gacuk, lompat satu kaki, ambil lagi. Siapa yang paling banyak berhasil, menang!',
    "Same rules as before: toss the stone, hop on one foot, pick it up again. Most clean turns wins!"), 'senang');
  placeTok(tokMe, 0); placeTok(tokMika, 0);
  setTimeout(() => { try { actBtn.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }, 50);
}
