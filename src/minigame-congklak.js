// src/minigame-congklak.js — Minigame tradisional: Congklak melawan Rara
// ─────────────────────────────────────────────────────────────────────────────
// Papan 2 × 7 lubang + 2 lumbung. Aturan (versi sederhana yang umum dimainkan):
//   1. Ambil semua biji dari satu lubang milikmu (baris bawah), sebar satu per
//      lubang SEARAH JARUM JAM — lumbungmu (kiri) ikut diisi, lumbung lawan dilewati.
//   2. Biji terakhir jatuh di lumbungmu        → main lagi.
//   3. Biji terakhir jatuh di lubang berisi    → ambil semuanya, lanjut menyebar.
//   4. Biji terakhir jatuh di lubang kosong milikmu → "tembak": biji di lubang
//      seberangnya (milik lawan) + biji terakhir masuk lumbungmu.
//   5. Biji terakhir jatuh di lubang kosong milik lawan → giliran selesai ("mati").
//   6. Pemain yang tidak punya biji di barisnya saat gilirannya → permainan selesai;
//      sisa biji lawan masuk lumbung lawan. Lumbung terbanyak menang.
// Dipakai di kantin (opsional, Babak 2–3: Rara menantang Cuking) dan Mode Minigame.
// Tanpa poin afeksi Mika — hadiahnya bocoran petunjuk gembok dari Rara.
import { sfxSuccess, sfxFail, sfxSeed } from './audio.js';
import { L } from './i18n.js';
import { keyText } from './device.js';
import { byDifficulty, diffBadge, showOutcome, setMgHook, clearMgHook, seededRandom } from './minigame-kit.js';

const N = 7;                       // lubang per pemain
const MY_STORE = N, OPP_STORE = 2 * N + 1, SIZE = 2 * N + 2;
const SEEDS = {
  story:    { cerita: 4, normal: 5, tantangan: 6 },
  practice: { cerita: 5, normal: 7, tantangan: 7 },
};
const STEP_MS = { cerita: 130, normal: 105, tantangan: 90 };

const isMine = i => i >= 0 && i < N;
const isOpp = i => i > N && i < OPP_STORE;
const storeOf = who => (who === 'me' ? MY_STORE : OPP_STORE);
const ownHole = (who, i) => (who === 'me' ? isMine(i) : isOpp(i));
const opposite = i => 2 * N - i;   // lubang di seberang (0 ↔ 14, 6 ↔ 8)

/**
 * Jalankan satu giliran (murni, tanpa efek samping).
 * @returns {{board:number[], steps:object[], extra:boolean, captured:number}}
 */
export function simulate(board0, hole, who) {
  const b = board0.slice();
  const steps = [];
  const skip = who === 'me' ? OPP_STORE : MY_STORE;
  let hand = b[hole];
  b[hole] = 0;
  steps.push({ t: 'pick', i: hole, n: hand });
  let pos = hole, guard = 0, captured = 0, extra = false;
  while (hand > 0 && guard++ < 4000) {
    pos = (pos + 1) % SIZE;
    if (pos === skip) continue;
    b[pos]++; hand--;
    steps.push({ t: 'drop', i: pos });
    if (hand > 0) continue;
    // biji terakhir
    if (pos === storeOf(who)) { extra = true; break; }
    if (b[pos] > 1) {                       // lubang berisi → ambil & lanjut
      hand = b[pos]; b[pos] = 0;
      steps.push({ t: 'pick', i: pos, n: hand });
      continue;
    }
    if (ownHole(who, pos) && b[opposite(pos)] > 0) {   // tembak
      captured = b[opposite(pos)] + 1;
      b[storeOf(who)] += captured;
      b[opposite(pos)] = 0; b[pos] = 0;
      steps.push({ t: 'capture', i: pos, from: opposite(pos), n: captured, store: storeOf(who) });
    }
    break;
  }
  return { board: b, steps, extra, captured };
}

const holesOf = who => (who === 'me' ? [0, 1, 2, 3, 4, 5, 6] : [8, 9, 10, 11, 12, 13, 14]);
const legal = (b, who) => holesOf(who).filter(i => b[i] > 0);

/** Nilai papan dari sudut pandang `who` (selisih lumbung). */
const value = (b, who) => (who === 'me' ? b[MY_STORE] - b[OPP_STORE] : b[OPP_STORE] - b[MY_STORE]);

/** Pilihan Rara sesuai tingkat kesulitan. */
export function aiMove(b, diff, rnd = Math.random) {
  const moves = legal(b, 'opp');
  if (!moves.length) return -1;
  const greedy = (board, who) => {
    let best = -Infinity, bestI = -1;
    for (const i of legal(board, who)) {
      const r = simulate(board, i, who);
      const v = value(r.board, who) + (r.extra ? 2.5 : 0);
      if (v > best) { best = v; bestI = i; }
    }
    return { i: bestI, v: best };
  };
  if (diff === 'cerita') {
    if (rnd() < 0.3) return greedy(b, 'opp').i;
    return moves[Math.floor(rnd() * moves.length)];
  }
  if (diff === 'normal') return greedy(b, 'opp').i;
  // Tantangan: dua langkah — hasilku dikurangi balasan terbaik pemain
  let best = -Infinity, bestI = moves[0];
  for (const i of moves) {
    const r = simulate(b, i, 'opp');
    let v = value(r.board, 'opp');
    if (r.extra) v += greedy(r.board, 'opp').v * 0.6 + 1;
    else if (legal(r.board, 'me').length) {
      const reply = greedy(r.board, 'me');
      v -= Math.max(0, reply.v - value(r.board, 'me')) * 0.9;
    }
    if (v > best) { best = v; bestI = i; }
  }
  return bestI;
}

// ═══════════════════════════════════════════════════════════════
// TAMPILAN
// ═══════════════════════════════════════════════════════════════
const RARA_FACES = { senyum: '😏', senang: '😆', kaget: '😲', kesal: '😤', mikir: '🤔', netral: '🙂' };

/**
 * @param {object} controls       kontrol pointer (di-unlock selama minigame)
 * @param {Function} done         dipanggil saat selesai (won:boolean)
 * @param {object} opts           practice (Mode Minigame), onResult({won, score})
 */
export function startCongklakMinigame(controls, done, opts = {}) {
  controls.unlock();
  const practice = !!opts.practice;
  const diff = byDifficulty({ cerita: 'cerita', normal: 'normal', tantangan: 'tantangan' });
  const seeds = byDifficulty(practice ? SEEDS.practice : SEEDS.story);
  const stepMs = STEP_MS[diff];
  let board = Array.from({ length: SIZE }, (_, i) => (i === MY_STORE || i === OPP_STORE ? 0 : seeds));
  let turn = 'me', busy = false, fast = false, over = false, finished = false;
  let anim = null;

  const ui = document.createElement('div');
  ui.className = 'mg-ov';
  ui.id = 'congklak-ui';
  ui.innerHTML = `
    <style>
      #congklak-ui .ck-board { display: grid; grid-template-columns: 74px 1fr 74px; gap: 10px; align-items: center; padding: 16px 18px;
        border-radius: 999px / 120px; max-width: 760px; width: min(760px, 96vw); box-sizing: border-box;
        background: radial-gradient(120% 140% at 50% 0%, #b9773f, #7a4420 70%, #5a3015); box-shadow: inset 0 3px 0 rgba(255,220,170,.25), 0 16px 40px rgba(0,0,0,.5); }
      #congklak-ui .ck-rows { display: grid; gap: 10px; }
      #congklak-ui .ck-row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
      #congklak-ui .ck-hole, #congklak-ui .ck-store { position: relative; border: 0; border-radius: 50%; cursor: default; padding: 0;
        background: radial-gradient(circle at 50% 35%, #3a1d0b, #5e3417 70%, #7a4622); box-shadow: inset 0 4px 8px rgba(0,0,0,.6);
        color: #ffe9c4; font: 700 .8rem 'Segoe UI', sans-serif; transition: box-shadow .15s, transform .15s; }
      #congklak-ui .ck-hole { aspect-ratio: 1; }
      #congklak-ui .ck-store { height: 150px; border-radius: 40px; }
      #congklak-ui .ck-hole.mine.can { cursor: pointer; box-shadow: inset 0 4px 8px rgba(0,0,0,.6), 0 0 0 2px rgba(255,214,120,.55); }
      #congklak-ui .ck-hole.mine.can:hover, #congklak-ui .ck-hole.mine.can:focus-visible { transform: translateY(-2px); box-shadow: inset 0 4px 8px rgba(0,0,0,.6), 0 0 0 3px #ffd678; outline: none; }
      #congklak-ui .ck-hole.hit, #congklak-ui .ck-store.hit { box-shadow: inset 0 4px 8px rgba(0,0,0,.6), 0 0 0 3px #ff9ad5, 0 0 14px rgba(255,154,213,.7); }
      #congklak-ui .ck-hole.picked { box-shadow: inset 0 4px 8px rgba(0,0,0,.6), 0 0 0 3px #8be9fd; }
      #congklak-ui .ck-n { position: absolute; right: 2px; bottom: -2px; min-width: 18px; padding: 0 4px; border-radius: 99px; background: rgba(20,10,4,.75); font-size: .72rem; }
      #congklak-ui .ck-store .ck-n { position: static; display: block; margin: 0 auto; width: max-content; font-size: 1.1rem; background: none; }
      #congklak-ui .ck-seeds { position: absolute; inset: 14%; pointer-events: none; }
      #congklak-ui .ck-seeds i { position: absolute; width: 22%; height: 16%; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fffaf0, #d8cdb8); box-shadow: 0 1px 1px rgba(0,0,0,.4); }
      #congklak-ui .ck-store .ck-seeds { inset: 12% 18%; }
      #congklak-ui .ck-store .ck-seeds i { width: 16%; height: 7%; }
      #congklak-ui .ck-lbl { font-size: .7rem; color: #f3dcb8; opacity: .8; text-align: center; margin-top: 4px; letter-spacing: .5px; }
      #congklak-ui .ck-status { min-height: 1.4em; font-weight: 700; text-align: center; color: #ffd678; }
      #congklak-ui .ck-btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
      #congklak-ui .ck-rara { display: flex; align-items: center; gap: 12px; padding: 8px 14px 8px 8px; border-radius: 16px; max-width: 520px; min-height: 52px;
        background: rgba(255,184,108,.08); border: 1px solid rgba(255,184,108,.3); }
      #congklak-ui .ck-rara .face { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 1.6rem;
        background: linear-gradient(135deg, #ffb86c, #ff6e6e); }
      #congklak-ui .ck-rara .say { font-size: .9rem; color: #f7ede3; line-height: 1.45; }
      #congklak-ui .ck-rara .say b { color: #ffb86c; }
      @media (max-width: 560px) { #congklak-ui .ck-board { grid-template-columns: 48px 1fr 48px; padding: 10px; gap: 6px; } #congklak-ui .ck-store { height: 110px; } #congklak-ui .ck-row { gap: 4px; } }
    </style>
    <h2>🌰 ${practice ? L('Latihan Congklak', 'Congklak Practice') : L('Congklak di Kantin', 'Congklak in the Canteen')} ${diffBadge()}</h2>
    <p class="mg-sub">${L('Ambil biji dari lubangmu (baris bawah), sebar searah jarum jam. Biji terakhir di lumbungmu = main lagi; di lubang berisi = lanjut menyebar; di lubang kosong milikmu = tembak lubang seberang.',
      'Take the seeds from one of your holes (bottom row) and sow them clockwise. Last seed in your store = go again; in a filled hole = keep sowing; in an empty hole of yours = capture the hole across.')}</p>
    <div class="ck-rara"><div class="face">😏</div><div class="say"></div></div>
    <div class="ck-board">
      <div><button class="ck-store" data-i="${MY_STORE}" aria-label="${L('Lumbungmu', 'Your store')}"></button><div class="ck-lbl">${L('LUMBUNGMU', 'YOUR STORE')}</div></div>
      <div class="ck-rows">
        <div class="ck-row top">${[8, 9, 10, 11, 12, 13, 14].map(i => `<button class="ck-hole opp" data-i="${i}" tabindex="-1"></button>`).join('')}</div>
        <div class="ck-row bottom">${[6, 5, 4, 3, 2, 1, 0].map((i, k) => `<button class="ck-hole mine" data-i="${i}" data-gp aria-label="${L('Lubang', 'Hole')} ${k + 1}"></button>`).join('')}</div>
      </div>
      <div><button class="ck-store" data-i="${OPP_STORE}" aria-label="${L('Lumbung Rara', "Rara's store")}"></button><div class="ck-lbl">${L('LUMBUNG RARA', "RARA'S STORE")}</div></div>
    </div>
    <div class="ck-status"></div>
    <div class="ck-btns">
      <button class="mg-btn" data-a="fast" aria-pressed="false">⏩ ${keyText(L('Percepat [F]', 'Speed up [F]'))}</button>
      <button class="mg-btn" data-a="quit">${practice ? L('Keluar', 'Quit') : L('Sudahan dulu', 'Stop here')}</button>
    </div>`;
  document.body.appendChild(ui);

  const raraFace = ui.querySelector('.ck-rara .face'), raraSay = ui.querySelector('.ck-rara .say');
  const say = (text, expr = 'senyum') => { raraFace.textContent = RARA_FACES[expr] || '🙂'; raraSay.innerHTML = `<b>Rara:</b> ${text}`; };
  const status = ui.querySelector('.ck-status');
  const cells = {};
  ui.querySelectorAll('[data-i]').forEach(el => { cells[+el.dataset.i] = el; });

  // Posisi biji di tiap lubang tetap (acak sekali) supaya tidak "berkedip" saat digambar ulang
  const spots = {};
  for (let i = 0; i < SIZE; i++) {
    const r = seededRandom(97 + i * 13), store = i === MY_STORE || i === OPP_STORE;
    spots[i] = Array.from({ length: store ? 40 : 12 }, () => [r() * 78, r() * (store ? 90 : 78), r() * 360]);
  }
  function renderCell(i) {
    const el = cells[i];
    const n = board[i], store = i === MY_STORE || i === OPP_STORE;
    const show = Math.min(n, spots[i].length);
    el.innerHTML = `<span class="ck-seeds">${spots[i].slice(0, show).map(([x, y, a]) => `<i style="left:${x}%;top:${y}%;transform:rotate(${a}deg)"></i>`).join('')}</span><span class="ck-n">${n}</span>`;
    if (!store) el.classList.toggle('can', turn === 'me' && !busy && !over && isMine(i) && n > 0);
  }
  const renderAll = () => { for (let i = 0; i < SIZE; i++) renderCell(i); };
  const fastBtn = ui.querySelector('[data-a="fast"]');
  /** Percepat = langkah sebar langsung selesai (berlaku sampai dimatikan lagi). */
  function setFast(on) {
    fast = !!on;
    fastBtn.setAttribute('aria-pressed', fast);
    fastBtn.textContent = keyText(fast ? `▶ ${L('Kecepatan normal [F]', 'Normal speed [F]')}` : `⏩ ${L('Percepat [F]', 'Speed up [F]')}`);
  }
  const flash = (i, cls = 'hit') => { const el = cells[i]; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), Math.max(160, stepMs * 1.6)); };

  /** Animasikan langkah-langkah satu giliran, lalu panggil next(). */
  function play(steps, finalBoard, next) {
    busy = true;
    renderAll();
    let k = 0;
    const tick = () => {
      if (fast) { board = finalBoard.slice(); renderAll(); anim = null; busy = false; next(); return; }
      const s = steps[k++];
      if (!s) { board = finalBoard.slice(); renderAll(); anim = null; busy = false; next(); return; }
      if (s.t === 'pick') { board[s.i] = 0; flash(s.i, 'picked'); }
      else if (s.t === 'drop') { board[s.i]++; flash(s.i); sfxSeed(board[s.i]); }
      else if (s.t === 'capture') { board[s.store] += s.n; board[s.i] = 0; board[s.from] = 0; flash(s.from, 'picked'); flash(s.store); sfxSeed(10); }
      renderCell(s.i); if (s.store !== undefined) { renderCell(s.store); renderCell(s.from); }
      anim = setTimeout(tick, s.t === 'pick' ? stepMs * 2.2 : s.t === 'capture' ? stepMs * 4 : stepMs);
    };
    tick();
  }

  function endGame() {
    over = true;
    // Sisa biji di baris masing-masing masuk lumbung pemiliknya
    for (const i of holesOf('me')) { board[MY_STORE] += board[i]; board[i] = 0; }
    for (const i of holesOf('opp')) { board[OPP_STORE] += board[i]; board[i] = 0; }
    renderAll();
    const me = board[MY_STORE], opp = board[OPP_STORE];
    const won = me > opp;
    (won ? sfxSuccess : sfxFail)();
    say(won ? L('Yah, kalah... Oke, oke, kamu jago juga.', 'Aw, I lost... Okay, okay, you\'re actually good.')
      : me === opp ? L('Seri! Hmm, ulang lagi kapan-kapan.', 'A draw! Hmm, rematch some other time.')
        : L('Hehe, lumbungku lebih penuh!', 'Hehe, my store is fuller!'), won ? 'kaget' : 'senang');
    status.textContent = L(`Lumbungmu ${me} · Lumbung Rara ${opp}`, `Your store ${me} · Rara's store ${opp}`);
    if (opts.onResult) opts.onResult({ won, score: me - opp });
    setTimeout(() => finished || showOutcome({ // "Sudahan dulu" ditekan lebih dulu → tanpa panel hasil
      won, practice: true, title: won ? L('Kamu menang!', 'You win!') : me === opp ? L('Seri!', 'Draw!') : L('Rara menang', 'Rara wins'),
      detail: L(`Lumbungmu ${me} biji, lumbung Rara ${opp} biji.`, `Your store: ${me} seeds. Rara's store: ${opp} seeds.`),
      onRetry: restart, onContinue: () => finish(won),
    }), 700);
  }

  function nextTurn() {
    if (over) return;
    renderAll();
    if (!legal(board, turn).length) { endGame(); return; }
    if (turn === 'me') {
      status.textContent = L('Giliranmu — pilih lubang di baris bawah.', 'Your turn — pick a hole on the bottom row.');
      const first = ui.querySelector('.ck-hole.mine.can');
      if (first && document.activeElement && !ui.contains(document.activeElement)) first.focus({ preventScroll: true });
    } else {
      status.textContent = L('Giliran Rara...', "Rara's turn...");
      say([L('Hmm, yang mana ya...', 'Hmm, which one...'), L('Lihat nih.', 'Watch this.'), L('Jangan kedip~', "Don't blink~")][Math.floor(Math.random() * 3)], 'mikir');
      busy = true; renderAll();
      anim = setTimeout(() => {
        const i = aiMove(board, diff);
        const r = simulate(board, i, 'opp');
        play(r.steps, r.board, () => {
          if (r.captured) say(L(`Tembak! ${r.captured} biji jadi milikku.`, `Capture! ${r.captured} seeds are mine.`), 'senang');
          else if (r.extra) say(L('Masuk lumbung — aku main lagi!', 'Right in my store — I go again!'), 'senang');
          if (!r.extra) turn = 'me';
          nextTurn();
        });
      }, fast ? 200 : 750);
    }
  }

  function myMove(i) {
    if (turn !== 'me' || busy || over || !isMine(i) || board[i] === 0) return;
    const r = simulate(board, i, 'me');
    play(r.steps, r.board, () => {
      if (r.captured) say(L(`Eh! Kamu nembak ${r.captured} biji...`, `Hey! You captured ${r.captured} seeds...`), 'kesal');
      else if (r.extra) say(L('Masuk lumbung? Curang... eh, nggak ding. Main lagi sana.', "Into your store? Cheater... kidding. Go again."), 'netral');
      if (!r.extra) turn = 'opp';
      nextTurn();
    });
  }

  function restart() {
    if (anim) clearTimeout(anim);
    board = Array.from({ length: SIZE }, (_, i) => (i === MY_STORE || i === OPP_STORE ? 0 : seeds));
    turn = 'me'; busy = false; over = false;
    say(L('Lagi? Boleh. Kamu duluan.', 'Again? Sure. You go first.'));
    nextTurn();
  }

  function finish(won, quit = false) {
    if (finished) return;
    finished = true;
    if (anim) clearTimeout(anim);
    document.removeEventListener('keydown', onKey, true);
    clearMgHook();
    ui.remove();
    done(!!won, { quit: !!quit && !over });
  }

  function onKey(e) {
    if (!document.body.contains(ui)) return;
    const k = /^Digit([1-7])$/.exec(e.code);
    if (k) { e.preventDefault(); e.stopPropagation(); myMove(7 - +k[1]); } // tombol 1 = lubang paling kiri
    else if (e.code === 'KeyF') { e.preventDefault(); setFast(!fast); }
    else if (e.code === 'Escape') { // sama dengan tombol Keluar / Sudahan dulu
      e.preventDefault(); e.stopImmediatePropagation();
      const doneBtn = document.querySelector('.mg-panel [data-o="continue"]');
      if (doneBtn) doneBtn.click(); else finish(false, true);
    }
  }
  document.addEventListener('keydown', onKey, true);

  ui.addEventListener('click', e => {
    const h = e.target.closest('.ck-hole.mine');
    if (h) { myMove(+h.dataset.i); return; }
    const a = e.target.closest('[data-a]');
    if (!a) return;
    if (a.dataset.a === 'fast') setFast(!fast);
    if (a.dataset.a === 'quit') finish(false, true);
  });

  setMgHook({
    id: 'congklak',
    get board() { return board.slice(); },
    get turn() { return turn; },
    get over() { return over; },
    move(i) { myMove(i); },
    fast() { setFast(true); },
    /** Tes: menangkan/kalahkan seketika. */
    finishNow(won = true) {
      if (anim) clearTimeout(anim);
      board.fill(0); board[MY_STORE] = won ? 30 : 10; board[OPP_STORE] = won ? 10 : 30;
      busy = false; endGame();
    },
    quit() { finish(false, true); },
  });

  say(practice ? L('Latihan, ya? Aku nggak bakal ngalah, lho.', "Practice, huh? I won't go easy on you.")
    : L('Es tehnya lama. Main congklak dulu, yuk — kalau kamu menang, kukasih bocoran.', "The iced tea is taking forever. Let's play congklak — win, and I'll give you a tip."));
  nextTurn();
}
