// src/audio.js — Web Audio: efek suara & BGM loop

const _audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function _beep(freq = 440, dur = 0.12, vol = 0.12, type = 'sine') {
  try {
    if (!_audioCtx) return;
    if (_audioCtx.state === 'suspended') _audioCtx.resume();
    const osc  = _audioCtx.createOscillator();
    const gain = _audioCtx.createGain();
    osc.connect(gain); gain.connect(_audioCtx.destination);
    osc.frequency.value = freq; osc.type = type;
    gain.gain.setValueAtTime(vol, _audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + dur);
    osc.start(); osc.stop(_audioCtx.currentTime + dur);
  } catch (e) { /* ignore audio errors */ }
}

export function getAudioCtx() { return _audioCtx; }

// ── Efek Suara ────────────────────────────────────────────────
export function sfxSuccess()  { [523,659,784,1047].forEach((f,i) => setTimeout(() => _beep(f,.14,.1,'triangle'), i*100)); }
export function sfxFail()     { [280,200].forEach((f,i) => setTimeout(() => _beep(f,.18,.1,'sawtooth'), i*130)); }
export function sfxCollect()  { [880,1108,1320].forEach((f,i) => setTimeout(() => _beep(f,.1,.1,'sine'), i*75)); }
export function sfxDoor()     { _beep(160, 0.28, 0.07, 'triangle'); }
export function sfxStep()     { _beep(80 + Math.random()*20, 0.05, 0.04, 'sine'); }
export function sfxDialog()   { _beep(1200, 0.06, 0.05, 'sine'); }
export function sfxSosMatch() { [523,659,880].forEach((f,i) => setTimeout(() => _beep(f,.12,.09,'triangle'), i*70)); }
export function sfxAiSos()    { [440,550].forEach((f,i) => setTimeout(() => _beep(f,.1,.05,'triangle'), i*70)); }
export function sfxDialTick() { _beep(900, 0.03, 0.07, 'square'); }
export function sfxWallHit()  { _beep(140, 0.06, 0.1, 'sawtooth'); }
export function sfxMazeStep() { _beep(220 + Math.random()*60, 0.04, 0.04, 'sine'); }
export function sfxItemNear() { _beep(1400, 0.05, 0.04, 'sine'); }

// ── BGM — melodi pentatonik C major + bass + pad lembut ──────
// Note pool: C4 E4 G4 A4 B4 C5 (261–523 Hz)
const _bgmNotes  = [261.63, 329.63, 392.00, 440.00, 493.88, 523.25];
const _bgmMelody = [0,2,1,3,2,4,1,3, 0,2,4,3,2,1,0,5, 4,3,2,1,0,2,3,4];
// Chord root setiap 8 ketuk (I → vi → IV → V)
const _chordRoots = [130.81, 110.00, 174.61, 196.00]; // C3 A2 F3 G3
let _bgmIdx   = 0;
let _bgmTimer = null;

export function startBGM() {
  if (_bgmTimer || !_audioCtx) return;
  _bgmTimer = setInterval(() => {
    try {
      if (_audioCtx.state === 'suspended') { _audioCtx.resume(); return; }
      const beat = _bgmIdx;
      const note = _bgmNotes[_bgmMelody[beat % _bgmMelody.length]];

      // ── Melodi utama (sine, lebih keras dari sebelumnya) ──
      const osc  = _audioCtx.createOscillator();
      const gain = _audioCtx.createGain();
      osc.connect(gain); gain.connect(_audioCtx.destination);
      osc.frequency.value = note; osc.type = 'sine';
      gain.gain.setValueAtTime(0.055, _audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 0.42);
      osc.start(); osc.stop(_audioCtx.currentTime + 0.45);

      // ── Bass setiap 2 ketuk (lebih sering dari sebelumnya: 4) ──
      if (beat % 2 === 0) {
        const chordRoot = _chordRoots[Math.floor(beat / 8) % _chordRoots.length];
        const bass  = _audioCtx.createOscillator();
        const bgain = _audioCtx.createGain();
        bass.connect(bgain); bgain.connect(_audioCtx.destination);
        bass.frequency.value = chordRoot; bass.type = 'triangle';
        bgain.gain.setValueAtTime(0.038, _audioCtx.currentTime);
        bgain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 0.8);
        bass.start(); bass.stop(_audioCtx.currentTime + 0.85);
      }

      // ── Pad lembut setiap 8 ketuk (chord atmosphere) ──
      if (beat % 8 === 0) {
        const padNote = _chordRoots[Math.floor(beat / 8) % _chordRoots.length] * 2;
        const pad  = _audioCtx.createOscillator();
        const pgain= _audioCtx.createGain();
        pad.connect(pgain); pgain.connect(_audioCtx.destination);
        pad.frequency.value = padNote; pad.type = 'sine';
        pgain.gain.setValueAtTime(0.0, _audioCtx.currentTime);
        pgain.gain.linearRampToValueAtTime(0.022, _audioCtx.currentTime + 0.4);
        pgain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 3.8);
        pad.start(); pad.stop(_audioCtx.currentTime + 4.0);
      }

      _bgmIdx++;
    } catch (e) {}
  }, 480); // ~125 BPM — sedikit lebih hidup dari 120 BPM sebelumnya
}

export function stopBGM() {
  if (_bgmTimer) { clearInterval(_bgmTimer); _bgmTimer = null; }
}