// src/audio.js — Web Audio: efek suara, BGM per tema, suasana per lokasi, volume
// ─────────────────────────────────────────────────────────────────────────────
// Hampir semua suara disintesis di kode. Satu-satunya berkas audio: 10 rekaman langkah
// kaki CC0 (Kenney "Impact Sounds", public/audio/steps, ±71 KB) — bila gagal dimuat
// atau tidak bisa didekode browser, langkah kembali memakai sintesis. Jalur sinyal:
//   musik    → musicBus ─┐
//   efek     → sfxBus   ─┼→ master → speaker
//   suasana  → ambBus → sfxBus (ikut volume efek)
//   langkah di lorong juga lewat echo (delay + feedback)
//   master → limiter → speaker (banyak suara bersamaan tidak pecah)
// Tab disembunyikan → seluruh audio dijeda (dulu ketukan musik yang terlewat menumpuk
// dan berbunyi sekaligus saat kembali).

const AC  = window.AudioContext || window.webkitAudioContext;
const ctx = AC ? new AC() : null;

const LIMITER_TRIM = 0.62;
let master, musicBus, mikaBus, sfxBus, ambBus, echoIn, echoWet, noiseBuf;
if (ctx) {
  master   = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12;
  limiter.attack.value = 0.003; limiter.release.value = 0.18;
  const trim = ctx.createGain(); trim.gain.value = LIMITER_TRIM; // imbangi make-up gain bawaan compressor
  master.connect(limiter); limiter.connect(trim); trim.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.connect(master);
  // Lapisan musik "Mika": kotak musik satu oktaf di atas melodi, makin keras saat dekat Mika
  mikaBus  = ctx.createGain(); mikaBus.gain.value = 0; mikaBus.connect(musicBus);
  sfxBus   = ctx.createGain(); sfxBus.connect(master);
  ambBus   = ctx.createGain(); ambBus.connect(sfxBus);

  // Gema lorong: delay pendek dengan feedback; dibuka/ditutup lewat echoWet
  echoIn = ctx.createDelay(1.0);
  echoIn.delayTime.value = 0.17;
  const fb = ctx.createGain(); fb.gain.value = 0.34;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1800;
  echoWet = ctx.createGain(); echoWet.gain.value = 0;
  echoIn.connect(tone); tone.connect(fb); fb.connect(echoIn);
  tone.connect(echoWet); echoWet.connect(sfxBus);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function getAudioCtx() { return ctx; }
function resume() { if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume(); }
if (ctx) {
  let wasRunning = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasRunning = ctx.state === 'running'; if (wasRunning) ctx.suspend(); }
    else if (wasRunning) ctx.resume();
  });
}

// ── Volume (0–1, kurva kuadrat agar terasa natural) ─────────────
let _musicGain = 1;
export function setMusicVolume(v) {
  _musicGain = v * v * 1.6;
  if (musicBus) musicBus.gain.setTargetAtTime(_musicGain, ctx.currentTime, 0.05);
}
export function setSfxVolume(v)   { if (sfxBus)   sfxBus.gain.setTargetAtTime(v * v * 1.4, ctx.currentTime, 0.05); }

// ── Primitif ────────────────────────────────────────────────────
function tone(freq, dur, vol, type = 'sine', { when = 0, attack = 0.005, bus = sfxBus, echo = false, glideTo = 0 } = {}) {
  if (!ctx || document.hidden) return;
  try {
    resume();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(bus);
    if (echo) g.connect(echoIn);
    osc.start(t); osc.stop(t + dur + 0.05);
  } catch (e) { /* abaikan error audio */ }
}

function noise(dur, vol, { type = 'lowpass', freq = 800, q = 0.8, when = 0, attack = 0.004, bus = sfxBus, echo = false, sweepTo = 0 } = {}) {
  if (!ctx || document.hidden) return;
  try {
    resume();
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    if (echo) g.connect(echoIn);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  } catch (e) { /* abaikan */ }
}

// ── Efek Suara ──────────────────────────────────────────────────
export function sfxSuccess()  { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, .1, 'triangle', { when: i * .1 })); }
export function sfxFail()     { [280, 200].forEach((f, i) => tone(f, .22, .08, 'sawtooth', { when: i * .13 })); }
export function sfxCollect()  { [880, 1108, 1320, 1760].forEach((f, i) => tone(f, .35, .07, 'sine', { when: i * .07 })); }
export function sfxDialog()   { tone(1250, .06, .035, 'sine'); }
export function sfxChoice()   { tone(988, .25, .05, 'triangle'); tone(1319, .35, .04, 'sine', { when: .06 }); }
export function sfxSosMatch() { [523, 659, 880].forEach((f, i) => tone(f, .14, .09, 'triangle', { when: i * .07 })); }
export function sfxAiSos()    { [440, 550].forEach((f, i) => tone(f, .12, .05, 'triangle', { when: i * .07 })); }
export function sfxDialTick() { tone(900, .03, .07, 'square'); }
export function sfxWallHit()  { tone(140, .08, .1, 'sawtooth'); }
export function sfxMazeStep() { tone(220 + Math.random() * 60, .05, .04, 'sine'); }
export function sfxItemNear() { tone(1400, .12, .04, 'sine'); tone(2100, .2, .025, 'sine', { when: .08 }); }

/** Pintu kayu: derit pendek + hentakan rendah. */
export function sfxDoor() {
  noise(0.45, 0.05, { type: 'bandpass', freq: 700, q: 6, sweepTo: 1100, echo: _echoOn });
  tone(95, 0.3, 0.09, 'triangle', { when: 0.32, echo: _echoOn });
}

/**
 * Jenis lantai di bawah kaki, mengikuti suasana lokasi:
 *   kelas & kantin → keramik, lorong → teraso (bergema), taman → rumput.
 */
export function getStepSurface() {
  if (_stepOverride) return _stepOverride;
  return _ambName === 'taman' ? 'rumput' : _ambName === 'lorong' ? 'teraso' : 'keramik';
}
// Jalan-jalan Sore: permukaan halaman diketahui dari denah tanah (paving / teras / rumput)
let _stepOverride = null;
/** @param {'keramik'|'teraso'|'rumput'|'paving'|null} s  null = ikuti suasana lokasi */
export function setStepSurface(s) { _stepOverride = s || null; }
const _stepStats = { keramik: 0, teraso: 0, rumput: 0, paving: 0, sample: 0, synth: 0 };
export function getStepStats() { return { ..._stepStats, last: _lastStep, samples: _stepSamples.state, loaded: _stepSamples.loaded }; }
let _lastStep = null;

// ── Rekaman langkah (CC0, Kenney) ───────────────────────────────
// Satu set rekaman lantai keras dipakai untuk tiga lantai dengan karakter berbeda:
// laju putar (nada), filter & gema; rumput punya rekamannya sendiri.
const STEP_FILES = { keras: 'footstep_concrete_00', rumput: 'footstep_grass_00' };
const STEP_LOOK = {
  keramik: { set: 'keras', rate: 1.22, vol: 0.5, hp: 380 },          // ubin kelas/kantin/teras: renyah
  teraso:  { set: 'keras', rate: 1.0, vol: 0.62, hp: 120, echo: true }, // lorong: padat & bergema
  paving:  { set: 'keras', rate: 0.88, vol: 0.55, hp: 90 },           // paving halaman: lebih berat
  rumput:  { set: 'rumput', rate: 1.0, vol: 0.6, hp: 150 },
};
const _stepSamples = { state: 'idle', loaded: 0, buf: { keras: [], rumput: [] }, last: { keras: -1, rumput: -1 } };
function loadStepSamples() {
  if (!ctx || _stepSamples.state !== 'idle' || typeof fetch !== 'function') return;
  _stepSamples.state = 'loading';
  const jobs = [];
  for (const [set, prefix] of Object.entries(STEP_FILES)) {
    for (let i = 0; i < 5; i++) {
      jobs.push(fetch(`./audio/steps/${prefix}${i}.ogg`)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
        .then(b => { _stepSamples.buf[set].push(b); _stepSamples.loaded++; })
        .catch(() => {}));
    }
  }
  Promise.all(jobs).then(() => { _stepSamples.state = _stepSamples.loaded ? 'ready' : 'failed'; });
}
loadStepSamples();
/** Mainkan satu rekaman; false bila belum ada (→ sintesis). */
function playStepSample(surf, run) {
  const look = STEP_LOOK[surf];
  const list = look && _stepSamples.buf[look.set];
  if (!list || !list.length) return false;
  resume();
  // acak tanpa mengulang rekaman yang sama dua kali berturut-turut
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === _stepSamples.last[look.set]) i = (i + 1) % list.length;
  _stepSamples.last[look.set] = i;
  const src = ctx.createBufferSource();
  src.buffer = list[i];
  src.playbackRate.value = look.rate * (0.94 + Math.random() * 0.12) * (run ? 1.05 : 1);
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = look.hp;
  const g = ctx.createGain(); g.gain.value = look.vol * (run ? 1.25 : 1) * (0.88 + Math.random() * 0.2);
  src.connect(f); f.connect(g); g.connect(sfxBus);
  if (look.echo && _echoOn) g.connect(echoIn);
  src.start();
  return true;
}

/** Langkah kaki — bunyinya berbeda per lantai; lari = lebih keras. */
export function sfxStep(run = false) {
  const surf = getStepSurface();
  if (playStepSample(surf, run)) {
    _stepStats[surf]++; _stepStats.sample++;
    _lastStep = surf;
    return;
  }
  _stepStats.synth++;
  const v = run ? 1.3 : 1;
  const r = Math.random();
  if (surf === 'rumput') {
    // Gemeresik rumput: desis lembut berfrekuensi tinggi + hentakan teredam tanah
    noise(0.17, 0.05 * v, { type: 'bandpass', freq: 2400 + r * 1200, q: 0.6, attack: 0.025 });
    noise(0.09, 0.04 * v, { type: 'lowpass', freq: 260 + r * 80, attack: 0.01 });
  } else if (surf === 'paving') {
    // Paving / semen di luar: hentakan kering agak kasar, tanpa gema
    noise(0.06, 0.05 * v, { type: 'bandpass', freq: 900 + r * 350, q: 0.8 });
    noise(0.03, 0.025 * v, { type: 'highpass', freq: 3200 + r * 800, q: 0.5 });
    tone(70 + r * 14, 0.06, 0.03 * v, 'sine');
  } else if (surf === 'teraso') {
    // Teraso: ketukan keras & padat, gema lorong
    noise(0.05, 0.065 * v, { type: 'bandpass', freq: 1300 + r * 400, q: 1.1, echo: _echoOn });
    tone(82 + r * 16, 0.08, 0.042 * v, 'sine', { echo: _echoOn });
  } else {
    // Keramik: "tak" renyah pendek
    noise(0.035, 0.05 * v, { type: 'highpass', freq: 2300 + r * 600, q: 0.7 });
    noise(0.07, 0.045 * v, { type: 'lowpass', freq: 420 + r * 120 });
    tone(105 + r * 20, 0.05, 0.028 * v, 'sine');
  }
  _stepStats[surf]++;
  _lastStep = surf;
}

/** Pencapaian terbuka: arpeggio berkilau. */
export function sfxAchievement() {
  [784, 988, 1175, 1568].forEach((f, i) => tone(f, .5, .05, 'triangle', { when: i * .09 }));
  tone(2349, .9, .025, 'sine', { when: .36 });
}

/** Gangguan digital (Secret End): desis + dengung pecah. */
export function sfxGlitch(dur = 0.9) {
  noise(dur, 0.06, { type: 'bandpass', freq: 2600, q: 0.6, sweepTo: 300 });
  for (let i = 0; i < 6; i++) tone(80 + Math.random() * 900, 0.06, 0.04, 'square', { when: i * dur / 6 });
}

/** Layar CRT dimatikan: "tiu" turun + klik. */
export function sfxCrtOff() {
  tone(1800, 0.5, 0.05, 'sine', { glideTo: 120 });
  noise(0.12, 0.05, { type: 'highpass', freq: 3000, when: 0.45 });
}

/** Kertas dibuka (catatan / surat). */
export function sfxPaper() {
  noise(0.18, 0.05, { type: 'highpass', freq: 2200 });
  noise(0.22, 0.04, { type: 'highpass', freq: 3000, when: 0.16 });
}

/** Bel sekolah: dentang logam (parsial tak-harmonis) berulang. */
export function sfxBell() {
  const base = 523;
  const partials = [[1, .09], [2.4, .05], [3.9, .03], [5.4, .02]];
  for (let k = 0; k < 6; k++) {
    for (const [m, v] of partials) tone(base * m, 2.4, v, 'sine', { when: k * 0.55, attack: 0.002 });
  }
}

// Congklak: biji jatuh ke lubang kayu (makin tinggi nadanya saat lubang makin penuh)
export function sfxSeed(n = 1) {
  const f = 620 + Math.min(10, n) * 38 + Math.random() * 60;
  tone(f, 0.05, 0.05, 'triangle', { attack: 0.002, glideTo: f * 0.7 });
  noise(0.03, 0.02, { type: 'bandpass', freq: 2600, q: 2 });
}
// Kucing: dengkur (getaran rendah) & meong pendek
export function sfxPurr(dur = 1.6) {
  if (!ctx) return;
  resume();
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 26;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 1.6;
  const lg = ctx.createGain(); lg.gain.value = 0.018;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  lfo.connect(lg); lg.connect(g.gain);
  o.connect(f); f.connect(g); g.connect(sfxBus);
  const t = ctx.currentTime;
  g.gain.setTargetAtTime(0.03, t, 0.2);
  g.gain.setTargetAtTime(0.0001, t + dur, 0.25);
  o.start(t); lfo.start(t); o.stop(t + dur + 1.2); lfo.stop(t + dur + 1.2);
}
export function sfxMeow() {
  tone(720, 0.42, 0.035, 'triangle', { attack: 0.04, glideTo: 520 });
  tone(1440, 0.3, 0.008, 'sine', { attack: 0.05, glideTo: 1040 });
}

// ── Suara ketik dialog per tokoh ("blip") ──────────────────────
const VOICES = {
  mika:   { f: 980, spread: 140, type: 'sine',     vol: 0.022 },
  cuking: { f: 520, spread: 70,  type: 'triangle', vol: 0.026 },
  rara:   { f: 760, spread: 180, type: 'square',   vol: 0.008 },
  m:      { f: 660, spread: 40,  type: 'sine',     vol: 0.016 },
};
// ═══════════════════════════════════════════════════════════════
// SUARA BICARA — gumaman bersuku kata (bukan kata sungguhan)
// ═══════════════════════════════════════════════════════════════
// Tiap suku kata: sumber bernada (pita suara) → dua filter formant vokal (F1/F2)
// → amplop pendek, didahului desis konsonan. Vokalnya diambil dari teks asli,
// jadi irama gumaman mengikuti kalimat. Nada dasar & warna per tokoh, lalu
// digeser oleh ekspresi (senang lebih tinggi & cepat, sedih rendah & pelan).
const VOWEL_FORMANTS = {            // F1, F2 (Hz) — dasar suara remaja laki-laki
  a: [730, 1090], i: [300, 2250], u: [320, 870], e: [520, 1800], o: [560, 860],
};
export const VOICE_SPECS = {
  mika:   { f0: 300, form: 1.17, src: 'sawtooth', vol: 0.30, rate: 1.0 },
  cuking: { f0: 150, form: 1.0,  src: 'sawtooth', vol: 0.30, rate: 0.95 },
  rara:   { f0: 345, form: 1.22, src: 'square',   vol: 0.14, rate: 1.12 },
  penjaga:{ f0: 112, form: 0.93, src: 'sawtooth', vol: 0.34, rate: 0.85, speaker: true },
  siswaL: { f0: 165, form: 1.03, src: 'sawtooth', vol: 0.24, rate: 1.05 },
  siswaP: { f0: 285, form: 1.15, src: 'sawtooth', vol: 0.22, rate: 1.08 },
};
/** Ekspresi → pengali nada (p), laju (r), volume (v). */
export const VOICE_MOODS = {
  netral: { p: 1, r: 1, v: 1 },     senyum: { p: 1.04, r: 1.03, v: 1 },
  senang: { p: 1.1, r: 1.12, v: 1.08 }, malu: { p: 1.07, r: 0.9, v: 0.7 },
  sedih:  { p: 0.9, r: 0.8, v: 0.72 }, kaget: { p: 1.16, r: 1.1, v: 1.12 },
  kesal:  { p: 0.94, r: 1.06, v: 1.1 },
};

/**
 * Bangun satu suku kata di AudioContext mana pun (dipakai juga uji offline).
 * @returns {number} lama suku kata (detik)
 */
export function buildSyllable(ac, out, spec, vowel, { when = 0, pitch = 1, rise = 0, gain = 1, len = 0.085, consonant = true, noiseBuffer = null } = {}) {
  const t = ac.currentTime + when;
  const f = spec.f0 * pitch * (1 + (Math.random() - 0.5) * 0.07);
  const osc = ac.createOscillator();
  osc.type = spec.src;
  osc.frequency.setValueAtTime(f * 0.97, t);
  osc.frequency.linearRampToValueAtTime(f * (1 + rise), t + len);
  const [F1, F2] = VOWEL_FORMANTS[vowel] || VOWEL_FORMANTS.a;
  const env = ac.createGain();
  const peak = spec.vol * gain;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(peak, t + 0.014);
  env.gain.setValueAtTime(peak * 0.85, t + len * 0.7);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.045);
  for (const [F, q, g] of [[F1, 4.5, 1], [F2, 7, 0.6]]) {
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = F * spec.form; bp.Q.value = q;
    const bg = ac.createGain(); bg.gain.value = g;
    osc.connect(bp); bp.connect(bg); bg.connect(env);
  }
  env.connect(out);
  osc.start(t); osc.stop(t + len + 0.08);
  if (consonant && noiseBuffer) {
    const src = ac.createBufferSource(); src.buffer = noiseBuffer;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600 * spec.form;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, t - 0.012 > 0 ? t - 0.012 : t);
    ng.gain.linearRampToValueAtTime(peak * 0.22, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    src.connect(hp); hp.connect(ng); ng.connect(out);
    src.start(Math.max(ac.currentTime, t - 0.012), Math.random() * 1.5); src.stop(t + 0.05);
  }
  return len;
}

// Jalur "pengeras suara" untuk pengumuman: pita sempit + sedikit distorsi + gema
let _speakerIn = null;
function speakerBus() {
  if (_speakerIn || !ctx) return _speakerIn;
  _speakerIn = ctx.createGain();
  const lo = ctx.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 420;
  const hi = ctx.createBiquadFilter(); hi.type = 'lowpass'; hi.frequency.value = 2900;
  const sh = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
  sh.curve = curve;
  const out = ctx.createGain(); out.gain.value = 0.8;
  _speakerIn.connect(lo); lo.connect(hi); hi.connect(sh); sh.connect(out);
  out.connect(sfxBus); out.connect(echoIn);
  return _speakerIn;
}

const isVowel = (c) => /[aiueoáéíóú]/i.test(c);
const normVowel = (c) => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' })[c] || c;
let _lastSyl = 0;
/**
 * Satu suku kata saat dialog diketik (dipanggil per huruf; hanya bersuara di awal vokal).
 * @param {string} voice  mika | cuking | rara | penjaga
 * @param {string} ch     huruf yang baru muncul
 * @param {string} prev   huruf sebelumnya
 * @param {{mood?:string, rise?:number}} [o]
 * @returns {boolean} true bila suku kata dibunyikan
 */
export function sfxVoiceChar(voice, ch, prev, { mood = 'netral', rise = 0 } = {}) {
  const spec = VOICE_SPECS[voice];
  if (!spec || !ctx || !ch || !isVowel(ch) || (prev && isVowel(prev))) return false;
  const m = VOICE_MOODS[mood] || VOICE_MOODS.netral;
  const now = performance.now();
  if (now - _lastSyl < 82 / (m.r * spec.rate)) return false;
  _lastSyl = now;
  resume();
  _voiceStats.syllables++;
  buildSyllable(ctx, spec.speaker ? speakerBus() : sfxBus, spec, normVowel(ch.toLowerCase()), {
    pitch: m.p, rise, gain: m.v, len: 0.08 / m.r, noiseBuffer: noiseBuf, consonant: Math.random() < 0.8,
  });
  return true;
}

let _utter = null; // { out, end, voice }
const _voiceStats = { syllables: 0, utterances: 0, last: null };
/**
 * Ucapkan seluruh kalimat sekaligus (balon celetukan, pengumuman): suku kata
 * dijadwalkan mengikuti vokal & tanda baca teks. Ucapan sebelumnya dihentikan.
 * @returns {number} lama ucapan (detik)
 */
export function speakText(voice, text, { mood = 'netral', gain = 1, maxDur = 4.2 } = {}) {
  const spec = VOICE_SPECS[voice];
  if (!spec || !ctx || !text) return 0;
  resume();
  stopSpeaking();
  const m = VOICE_MOODS[mood] || VOICE_MOODS.netral;
  const out = ctx.createGain(); out.gain.value = 1;
  out.connect(spec.speaker ? speakerBus() : sfxBus);
  const step = 0.1 / (m.r * spec.rate);
  const clean = text.replace(/\(.*?\)/g, ' ');
  const question = /\?\s*$/.test(clean.trim());
  let t = 0.02, prev = '', n = 0;
  const chars = [...clean];
  chars.forEach((c, i) => {
    if (t > maxDur) return;
    if (/[,;:]/.test(c)) t += 0.16 / m.r;
    else if (/[.!?…—]/.test(c)) t += 0.26 / m.r;
    else if (isVowel(c) && !isVowel(prev)) {
      const left = chars.slice(i + 1).filter(isVowel).length;
      buildSyllable(ctx, out, spec, normVowel(c.toLowerCase()), {
        when: t, pitch: m.p * (1 - Math.min(0.06, n * 0.004)), rise: question && left < 2 ? 0.28 : 0,
        gain: m.v * gain, len: 0.08 / m.r, noiseBuffer: noiseBuf, consonant: Math.random() < 0.8,
      });
      n++; t += step * (0.85 + Math.random() * 0.35);
    }
    prev = c;
  });
  _voiceStats.syllables += n; _voiceStats.utterances++; _voiceStats.last = { voice, n, dur: +t.toFixed(2) };
  _utter = { out, end: ctx.currentTime + t + 0.15, voice };
  return t;
}
export function stopSpeaking() {
  if (!_utter || !ctx) return;
  const u = _utter; _utter = null;
  try {
    u.out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => { try { u.out.disconnect(); } catch (e) { /* sudah */ } }, 200);
  } catch (e) { /* abaikan */ }
}
export function isSpeaking() { return !!(_utter && ctx && ctx.currentTime < _utter.end); }
export function getVoiceStats() { return { ..._voiceStats, speaking: isSpeaking() }; }

/** Bunyi "ding-dong" pengeras suara sekolah (sebelum pengumuman). */
export function sfxChime() {
  [784, 659, 523].forEach((f, i) => {
    tone(f, 0.9, 0.05, 'sine', { when: i * 0.42, attack: 0.01, echo: true });
    tone(f * 2, 0.5, 0.012, 'sine', { when: i * 0.42, attack: 0.01 });
  });
}

/** HP bergetar dua kali + nada pesan pendek. */
export function sfxPhone() {
  for (const w of [0, 0.32]) {
    tone(165, 0.22, 0.05, 'square', { when: w, attack: 0.01 });
    noise(0.2, 0.025, { type: 'lowpass', freq: 220, when: w });
  }
  tone(1568, 0.16, 0.028, 'sine', { when: 0.7 });
  tone(2093, 0.22, 0.022, 'sine', { when: 0.8 });
}

let _lastBlip = 0;
/** Satu blip untuk satu huruf yang diketik; dibatasi ~18 per detik (surat M). */
export function sfxBlip(voice) {
  const v = VOICES[voice];
  if (!v || !ctx) return;
  const now = performance.now();
  if (now - _lastBlip < 55) return;
  _lastBlip = now;
  tone(v.f + (Math.random() - 0.5) * v.spread, 0.045, v.vol, v.type, { attack: 0.003 });
}

// ═══════════════════════════════════════════════════════════════
// BGM — dua tema, dijadwalkan di waktu audio (bukan setInterval biasa)
// ═══════════════════════════════════════════════════════════════
const THEMES = {
  // Ceria, ~125 BPM — pentatonik C mayor, I → vi → IV → V
  sekolah: {
    beat: 0.48,
    notes: [261.63, 329.63, 392.00, 440.00, 493.88, 523.25],
    melody: [0, 2, 1, 3, 2, 4, 1, 3, 0, 2, 4, 3, 2, 1, 0, 5, 4, 3, 2, 1, 0, 2, 3, 4],
    roots: [130.81, 110.00, 174.61, 196.00],
    melVol: .05, melType: 'sine', melLen: .42, rest: [],
  },
  // Senja, ~84 BPM — F mayor, F → C/E → Dm → B♭, melodi jarang & lembut
  epilog: {
    beat: 0.71,
    notes: [349.23, 392.00, 440.00, 523.25, 587.33, 698.46],
    melody: [2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 5, 4, 3, 2, 3, 1],
    roots: [174.61, 164.81, 146.83, 116.54],
    melVol: .04, melType: 'triangle', melLen: 1.1, rest: [3, 7, 11, 15],
  },
};

let _theme = 'sekolah';
let _mikaLevel = 0;

/** Lapisan musik Mika (0 jauh … 1 di dekatnya). */
export function setMikaLayer(p) {
  if (!ctx) return;
  p = Math.max(0, Math.min(1, p));
  if (Math.abs(p - _mikaLevel) < 0.03 && !(p === 0 && _mikaLevel > 0)) return;
  _mikaLevel = p;
  mikaBus.gain.setTargetAtTime(p * 0.9, ctx.currentTime, 0.6);
}
export function getMikaLayer() { return _mikaLevel; }
let _beatIdx = 0;
let _nextBeatAt = 0;
let _bgmTimer = null;

function scheduleBeat(t) {
  const th = THEMES[_theme];
  const b = _beatIdx;
  const opts = { bus: musicBus };
  if (!th.rest.includes(b % th.melody.length)) {
    const f = th.notes[th.melody[b % th.melody.length]];
    tone(f, th.melLen, th.melVol, th.melType, { ...opts, when: t - ctx.currentTime, attack: 0.02 });
  }
  const root = th.roots[Math.floor(b / 8) % th.roots.length];
  if (_mikaLevel > 0.01) {
    const when = t - ctx.currentTime;
    const mb = { bus: mikaBus, when, attack: 0.004 };
    if (!th.rest.includes(b % th.melody.length)) {
      const f = th.notes[th.melody[b % th.melody.length]];
      tone(f * 2, 1.1, th.melVol * 0.7, 'sine', mb);
      tone(f * 4, 0.5, th.melVol * 0.12, 'sine', mb); // kilau "kotak musik"
    }
    if (b % 4 === 2) tone(root * 3, th.beat * 3.5, .016, 'triangle', { ...mb, attack: .15 }); // harmoni lembut
  }
  if (b % 2 === 0) tone(root, th.beat * 1.7, .036, 'triangle', { ...opts, when: t - ctx.currentTime, attack: .02 });
  if (b % 8 === 0) {
    // Pad: akar + terts + kuint, masuk pelan
    for (const m of [2, 2.52, 3]) tone(root * m, th.beat * 8, .012, 'sine', { ...opts, when: t - ctx.currentTime, attack: .6 });
  }
  _beatIdx++;
}

export function startBGM() {
  if (!ctx || _bgmTimer) return;
  resume();
  _nextBeatAt = ctx.currentTime + 0.1;
  _bgmTimer = setInterval(() => {
    if (ctx.state !== 'running') return;
    // Timer sempat tertahan (tab di latar, mesin tersendat): lanjut dari sekarang, jangan mengejar
    if (_nextBeatAt < ctx.currentTime) _nextBeatAt = ctx.currentTime + 0.05;
    // Jadwalkan ketukan yang jatuh dalam 0,3 dtk ke depan
    while (_nextBeatAt < ctx.currentTime + 0.3) {
      scheduleBeat(_nextBeatAt);
      _nextBeatAt += THEMES[_theme].beat;
    }
  }, 100);
}

export function stopBGM() {
  if (_bgmTimer) { clearInterval(_bgmTimer); _bgmTimer = null; }
}

/** Ganti tema musik dengan crossfade singkat. */
export function setBGMTheme(name) {
  if (!THEMES[name] || name === _theme || !ctx) return;
  const g = musicBus.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
  setTimeout(() => {
    _theme = name;
    _beatIdx = 0;
    _nextBeatAt = ctx.currentTime + 0.1;
    g.setTargetAtTime(_musicGain, ctx.currentTime, 0.6);
  }, 900);
}

// ═══════════════════════════════════════════════════════════════
// SUASANA (AMBIENCE) PER LOKASI
// ═══════════════════════════════════════════════════════════════
let _amb = null;      // { nodes: [...], timers: [...] }
let _ambName = null;
let _echoOn = false;
let _clockTicks = true;
/** New Game+: jam dinding berhenti di 15.00 → detaknya juga tidak terdengar. */
export function setClockTicking(on) { _clockTicks = !!on; }
export function isClockTicking() { return _clockTicks; }

function loopNoise(vol, type, freq, q = 0.7) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  g.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
  src.connect(f); f.connect(g); g.connect(ambBus);
  src.start();
  return { src, f, g };
}

function stopAmbience() {
  if (!_amb) return;
  const old = _amb; _amb = null;
  old.timers.forEach(clearInterval);
  for (const n of old.nodes) {
    try { n.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); n.src.stop(ctx.currentTime + 2); } catch (e) { /* abaikan */ }
  }
}

/**
 * Ganti suasana: 'kelas' (detak jam dinding + dengung ruangan),
 * 'lorong' (dengung + gema langkah), 'kantin' (dengung kulkas + jam),
 * 'taman' (angin + kicau burung), null = sunyi.
 */
export function setAmbience(name) {
  if (!ctx || name === _ambName) return;
  _ambName = name;
  _echoOn = name === 'lorong';
  if (echoWet) echoWet.gain.setTargetAtTime(_echoOn ? 0.55 : 0, ctx.currentTime, 0.3);
  stopAmbience();
  if (!name) return;
  resume();
  const amb = { nodes: [], timers: [] };

  if (name === 'kelas') {
    amb.nodes.push(loopNoise(0.006, 'lowpass', 220));
    let tick = 0;
    amb.timers.push(setInterval(() => { // jam dinding
      if (ctx.state !== 'running' || !_clockTicks) return;
      tone(tick++ % 2 ? 2900 : 3300, 0.03, 0.012, 'square', { bus: ambBus });
    }, 1000));
  } else if (name === 'lorong') {
    amb.nodes.push(loopNoise(0.009, 'lowpass', 140));
    amb.nodes.push(loopNoise(0.0025, 'bandpass', 900, 0.5));
  } else if (name === 'kantin') {
    // Kantin sepi sepulang sekolah: dengung kulkas minuman + detak jam
    amb.nodes.push(loopNoise(0.007, 'lowpass', 180));
    for (const [f, v] of [[60, 0.006], [120, 0.004]]) {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      g.gain.setTargetAtTime(v, ctx.currentTime, 1.0);
      osc.connect(g); g.connect(ambBus); osc.start();
      amb.nodes.push({ src: osc, g });
    }
    let tick = 0;
    amb.timers.push(setInterval(() => {
      if (ctx.state !== 'running' || !_clockTicks) return;
      tone(tick++ % 2 ? 2500 : 2800, 0.03, 0.01, 'square', { bus: ambBus });
    }, 1000));
  } else if (name === 'taman') {
    const wind = loopNoise(0.012, 'bandpass', 500, 0.6);
    amb.nodes.push(wind);
    let ph = 0;
    amb.timers.push(setInterval(() => { // angin berembus naik-turun
      ph += 0.25;
      wind.g.gain.setTargetAtTime(0.008 + (Math.sin(ph) * 0.5 + 0.5) * 0.012, ctx.currentTime, 0.8);
      wind.f.frequency.setTargetAtTime(420 + Math.sin(ph * 0.7) * 160, ctx.currentTime, 0.8);
    }, 500));
    amb.timers.push(setInterval(() => { // kicau burung acak
      if (ctx.state !== 'running' || Math.random() < 0.45) return;
      const base = 2400 + Math.random() * 1600;
      const n = 2 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) {
        tone(base * (1 + Math.random() * 0.15), 0.09, 0.018, 'sine', { bus: ambBus, when: i * 0.12, glideTo: base * 1.35 });
      }
    }, 1400));
  }
  _amb = amb;
}

// ═══════════════════════════════════════════════════════════════
// HUJAN (varian "sore hujan") — terpisah dari suasana per lokasi
// ═══════════════════════════════════════════════════════════════
let _rainNodes = null;   // { src, hp, lp, g, timer }
let _rainLevel = 0, _rainOutdoor = false;

/**
 * Suara hujan. level 0…1; outdoor = di luar gedung (lebih keras & terang,
 * ada tetesan). Di dalam gedung terdengar teredam lewat jendela.
 */
export function setRainSound(level, outdoor = false) {
  if (!ctx) return;
  level = Math.max(0, Math.min(1, level));
  if (Math.abs(level - _rainLevel) < 0.02 && outdoor === _rainOutdoor) return;
  _rainLevel = level; _rainOutdoor = outdoor;
  if (level <= 0.001) {
    if (_rainNodes) _rainNodes.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8);
    return;
  }
  if (!_rainNodes) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(ambBus);
    src.start();
    const timer = setInterval(() => { // tetesan dari genteng / daun
      if (ctx.state !== 'running' || !_rainOutdoor || _rainLevel < 0.2 || Math.random() < 0.35) return;
      tone(1700 + Math.random() * 1600, 0.035, 0.006 * _rainLevel, 'sine', { bus: ambBus, glideTo: 900 });
    }, 230);
    _rainNodes = { src, hp, lp, g, timer };
    resume();
  }
  applyRainGain();
}
let _rainWin = 0; // 0…1 — seberapa dekat pemain ke jendela luar (di dalam gedung)
function applyRainGain() {
  if (!_rainNodes) return;
  const t = ctx.currentTime;
  const w = _rainOutdoor ? 0 : _rainWin;
  _rainNodes.g.gain.setTargetAtTime(_rainLevel * (_rainOutdoor ? 0.05 : 0.016 * (1 + 1.6 * w)), t, 0.7);
  _rainNodes.lp.frequency.setTargetAtTime(_rainOutdoor ? 5200 : 1300 + 1700 * w, t, 0.5);
}
/** Hujan terdengar lebih keras & jernih di dekat jendela luar. */
export function setRainWindow(f) {
  f = Math.max(0, Math.min(1, f));
  if (Math.abs(f - _rainWin) < 0.04) return;
  _rainWin = f;
  if (ctx) applyRainGain();
}
export function getRainSound() { return { level: _rainLevel, outdoor: _rainOutdoor, window: +_rainWin.toFixed(2) }; }

// ═══════════════════════════════════════════════════════════════
// LAPISAN RUANGAN — suara luar lewat jendela & dengung kelas yang ramai
// ═══════════════════════════════════════════════════════════════
// Dipanggil tiap frame dari main.js: outside 0…1 (dekat jendela luar), view = zona
// pemandangan jendela itu (lapangan / parkir / kebun / taman-timur), murmur 0…1
// (dekat kelas yang masih ada kegiatannya).
let _room = null;
let _roomView = null, _roomOut = 0, _roomMur = 0;
function ensureRoomLayer() {
  if (_room || !ctx) return _room;
  const out = loopNoise(0.0001, 'bandpass', 650, 0.5);
  out.g.disconnect(); out.g.connect(sfxBus);
  const mur = loopNoise(0.0001, 'bandpass', 420, 1.4);
  mur.g.disconnect(); mur.g.connect(sfxBus);
  out.g.gain.value = 0.0001; mur.g.gain.value = 0.0001;
  const timers = [];
  timers.push(setInterval(() => { // kejadian kecil di luar sesuai pemandangan
    if (ctx.state !== 'running' || _roomOut < 0.08) return;
    const v = _roomOut;
    const opt = { bus: sfxBus };
    if (_roomView === 'lapangan' && Math.random() < 0.35) {
      // bola dipantulkan (dua-tiga ketukan rendah yang makin cepat)
      [0, 0.42, 0.74].forEach((w, i) => tone(110 - i * 8, 0.09, 0.05 * v, 'sine', { ...opt, when: w }));
    } else if (_roomView === 'parkir' && Math.random() < 0.12) {
      tone(2350, 0.25, 0.02 * v, 'sine', opt); tone(2350, 0.3, 0.02 * v, 'sine', { ...opt, when: 0.18 }); // bel sepeda
    } else if ((_roomView === 'kebun' || _roomView === 'taman-timur') && Math.random() < 0.5) {
      const base = 2300 + Math.random() * 1500;
      for (let i = 0; i < 3; i++) tone(base * (1 + Math.random() * 0.15), 0.08, 0.016 * v, 'sine', { ...opt, when: i * 0.12, glideTo: base * 1.3 });
    }
  }, 1700));
  timers.push(setInterval(() => { // naik-turun gumaman agar terdengar seperti orang berbicara
    if (ctx.state !== 'running' || _roomMur < 0.05) return;
    const t = ctx.currentTime;
    mur.g.gain.setTargetAtTime(_roomMur * (0.006 + Math.random() * 0.007), t, 0.12);
    mur.f.frequency.setTargetAtTime(330 + Math.random() * 260, t, 0.1);
  }, 260));
  _room = { out, mur, timers };
  return _room;
}
export function setRoomBlend(outside = 0, view = null, murmur = 0) {
  if (!ctx) return;
  outside = Math.max(0, Math.min(1, outside)); murmur = Math.max(0, Math.min(1, murmur));
  if (outside < 0.01 && murmur < 0.01 && !_room) return;
  const changed = Math.abs(outside - _roomOut) > 0.03 || Math.abs(murmur - _roomMur) > 0.03 || view !== _roomView;
  _roomView = view; _roomOut = outside; _roomMur = murmur;
  if (!changed) return;
  const r = ensureRoomLayer();
  const t = ctx.currentTime;
  r.out.g.gain.setTargetAtTime(0.0001 + outside * 0.011, t, 0.4);
  r.out.f.frequency.setTargetAtTime(view === 'lapangan' ? 520 : 760, t, 0.5);
  if (murmur < 0.05) r.mur.g.gain.setTargetAtTime(0.0001, t, 0.4);
}
export function getRoomBlend() { return { outside: +_roomOut.toFixed(2), view: _roomView, murmur: +_roomMur.toFixed(2) }; }

// ═══════════════════════════════════════════════════════════════
// JUKEBOX (Galeri → Musik) — memutar tema & suasana dari layar judul / menu
// ═══════════════════════════════════════════════════════════════
let _preview = null; // { track, prevTheme, prevAmb, wasPlaying }
export const JUKEBOX_TRACKS = ['sekolah', 'sekolah-mika', 'epilog', 'epilog-mika', 'kelas', 'lorong', 'kantin', 'taman', 'hujan', 'bel'];
export function previewTrack(track) {
  if (!ctx) return;
  resume();
  if (!_preview) _preview = { prevTheme: _theme, prevAmb: _ambName, prevMika: _mikaLevel, wasPlaying: !!_bgmTimer };
  _preview.track = track;
  const music = track.startsWith('sekolah') || track.startsWith('epilog');
  if (music) {
    const th = track.split('-')[0];
    if (th !== _theme) { _theme = th; _beatIdx = 0; }
    startBGM();
    musicBus.gain.setTargetAtTime(_musicGain, ctx.currentTime, 0.3);
    setMikaLayer(track.endsWith('-mika') ? 1 : 0);
    setAmbience(null);
    setRainSound(0);
  } else {
    stopBGM();
    setMikaLayer(0);
    if (track === 'bel') { setAmbience(null); setRainSound(0); sfxBell(); }
    else if (track === 'hujan') { setAmbience(null); setRainSound(0.9, true); }
    else { setRainSound(0); setAmbience(track); }
  }
}
/** Hentikan pratinjau dan kembalikan musik/suasana seperti sebelumnya. */
export function stopPreview() {
  if (!_preview || !ctx) return;
  const p = _preview; _preview = null;
  setRainSound(0);
  setMikaLayer(p.prevMika);
  setAmbience(p.prevAmb);
  if (p.prevTheme !== _theme) { _theme = p.prevTheme; _beatIdx = 0; }
  if (p.wasPlaying) startBGM(); else stopBGM();
}
export function getPreview() { return _preview ? _preview.track : null; }
