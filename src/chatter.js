// src/chatter.js — Celetukan Mika (balon ucapan di atas kepalanya)
// ─────────────────────────────────────────────────────────────────────────────
// Saat Mika menunggu (di meja SOS, di ujung lorong, di bangku taman) dan pemain
// berada di dekatnya, sesekali muncul balon ucapan kecil. Isinya bergantung pada
// suasana hubungan (poin afeksi & jawaban dingin) dan apakah pemain terlambat.
// Tidak memengaruhi poin — murni membuat Mika terasa hidup.
import * as THREE from 'three';
import { camera } from './scene.js';
import { gameState } from './state.js';
import { getMikaHeadPosition, setMikaTalking } from './npc.js';
import { speakText, stopSpeaking } from './audio.js';
import { getSettings } from './save.js';
import { L } from './i18n.js';

const css = document.createElement('style');
css.textContent = `
  #mika-bubble {
    position: fixed; left: 0; top: 0; z-index: 12; pointer-events: none;
    max-width: 260px; padding: 8px 14px; border-radius: 14px;
    background: rgba(255,250,253,.95); color: #3a2440;
    font: 600 14px/1.45 'Segoe UI', system-ui, sans-serif; text-align: center;
    box-shadow: 0 6px 18px rgba(0,0,0,.35);
    transform: translate(-50%, -100%) scale(.85); opacity: 0;
    transition: opacity .25s ease, transform .25s ease;
  }
  #mika-bubble.show { opacity: 1; transform: translate(-50%, -100%) scale(1); }
  #mika-bubble::after {
    content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -7px;
    border: 7px solid transparent; border-bottom: 0; border-top-color: rgba(255,250,253,.95);
  }
  #mika-bubble.narr { background: rgba(28,24,40,.9); color: #cfcbe6; font-style: italic; font-weight: 500; }
  #mika-bubble.narr::after { border-top-color: rgba(28,24,40,.9); }
  body.dlg-open #mika-bubble { opacity: 0 !important; }
`;
document.head.appendChild(css);

const bubble = document.createElement('div');
bubble.id = 'mika-bubble';
document.body.appendChild(bubble);

// ── Naskah celetukan ────────────────────────────────────────────
// warm = afeksi tinggi, mid = biasa, cold = sempat dijawab dingin, late = terlambat
const LINES = {
  class: {
    any: [
      L('(Mika pura-pura sibuk membaca buku.)', '(Mika pretends to be busy reading.)'),
      L('(Mika melirik ke arahmu, lalu cepat-cepat berpaling.)', '(Mika glances at you, then quickly looks away.)'),
      L('Hmm hmm~', 'Hmm hmm~'),
    ],
  },
  sos: {
    warm: [
      L('Papannya sudah kusiapkan!', 'I already set up the board!'),
      L('Jangan lama-lama, nanti aku menang duluan, lho~', "Don't take too long, or I'll win by default~"),
      L('Hehe, aku senang kamu ikut.', "Hehe, I'm glad you came along."),
    ],
    mid: [
      L('Sini, sini. Mejanya sudah siap.', 'Over here! The table is ready.'),
      L('Kamu masih ingat cara mainnya, kan?', 'You still remember how to play, right?'),
    ],
    cold: [
      L('...Kalau nggak mau main juga nggak apa-apa, kok.', "...It's okay if you don't want to play."),
      L('Aku tunggu di sini, ya.', "I'll wait here."),
    ],
    late: [
      L('Lama banget... aku sampai hampir main sendiri.', 'You took forever... I almost played by myself.'),
      L('Bel sebentar lagi bunyi, lho!', 'The bell is going to ring soon, you know!'),
    ],
  },
  end: {
    warm: [
      L('Di balik pintu ini... tempat favoritku.', 'Behind this door... is my favorite place.'),
      L('Aku jadi deg-degan, nih.', "I'm getting nervous now."),
      L('Kamu pasti ingat kodenya. Aku yakin.', "You'll remember the code. I'm sure of it."),
    ],
    mid: [
      L('Sudah dekat, kok.', "We're almost there."),
      L('Jangan nyasar ke kantin dulu, ya. Hehe.', "Don't wander off to the canteen first. Hehe."),
    ],
    cold: [
      L('Aku tunggu di sini.', "I'll wait here."),
      L('...Kamu masih mau ikut, kan?', '...You still want to come, right?'),
    ],
    late: [
      L('Kamu jalan-jalan ke mana dulu?', 'Where did you wander off to?'),
      L('Waktunya tinggal sedikit, Cuking.', "We don't have much time left, Cuking."),
    ],
  },
  bench: {
    warm: [
      L('Sini, duduk di sebelahku.', 'Come, sit next to me.'),
      L('Langitnya bagus banget, ya?', "Isn't the sky beautiful?"),
    ],
    mid: [
      L('Aku sudah menunggumu dari tadi.', "I've been waiting for you."),
      L('Capek, ya? Sini istirahat.', 'Tired? Come rest here.'),
    ],
    cold: [
      L('...Duduk saja, kalau mau.', '...Sit down, if you want.'),
    ],
    late: [
      L('Mataharinya hampir tenggelam, tahu.', "The sun's almost down, you know."),
    ],
  },
};

// Celetukan di titik tertentu lorong (sekali per permainan), saat Mika di dekat pemain
const SPOT_LINES = {
  mading: [
    L('Itu foto kemah kita! Bulan April... bulan pertama kita kenalan, ya.', "That's our camping photo! April... the month we first met, right?"),
    L('Lihat foto di mading itu — kamu yang paling ngantuk, hehe. Itu bulan April.', "Look at the photo on the board — you're the sleepiest one, hehe. That was in April."),
  ],
  trofi: [
    L('Piala cerdas cermat itu... kelas kita hampir menang, lho.', 'That quiz trophy... our class almost won it, you know.'),
    L('Suatu hari namaku ada di salah satu piala itu. Lihat saja!', "Someday my name will be on one of those trophies. Just watch!"),
  ],
  lari: [
    L('Eh, eh! Baca posternya — dilarang berlari di lorong! Hehe.', "Hey, hey! Read the poster — no running in the hallway! Hehe."),
    L('Pelan-pelan, Cuking! Posternya bilang jangan lari~', "Slow down, Cuking! The poster says no running~"),
  ],
  osis: [
    L('Rapat OSIS lagi? Kasihan, pulangnya pasti sore banget.', 'Another council meeting? Poor them, they\'ll be going home really late.'),
  ],
  rapat: [
    L('Sst, pelan-pelan. XI-C lagi rapat OSIS — jangan sampai kita disuruh ikut, hehe.', "Shh, quietly. XI-C is having a council meeting — don't let them rope us in, hehe."),
    L('Kayaknya mereka bahas kemah bulan April. Seru ya waktu itu...', "Sounds like they're talking about the April camp. That was fun, wasn't it..."),
  ],
  toilet: [
    L('Toiletnya sudah dikunci penjaga sekolah. Tahan dulu, ya!', 'The caretaker already locked the restroom. Hold it in!'),
  ],
  kucing: [
    L('Oyen tidur lagi... dia lebih rajin tidur daripada kita belajar.', "Oyen's asleep again... he sleeps more diligently than we study."),
    L('Jangan dibangunin! Eh — tapi boleh dielus, kok. Dia suka.', "Don't wake him! Well — you can pet him. He likes it."),
  ],
};

// Celetukan sekali-per-permainan untuk kejadian di sekitar (hujan, lampu kelas, kucing)
const EVENT_LINES = {
  rain:      L('Hujannya makin deras... untung kamu nggak lupa payung. Eh, bawa, kan?', "The rain's getting heavier... good thing you didn't forget your umbrella. You did bring one, right?"),
  lightsOff: L('Lampu XI-A sudah mati. Piketnya pulang duluan — tinggal kita, deh.', "XI-A's lights just went off. Their cleaning crew went home first — it's just us now."),
  lightsOffSinta: L('Lampu XI-A kamu yang matikan? Sinta pasti lega — dia memang suka lupa.', 'You switched off the XI-A lights? Sinta must be relieved — she always forgets.'),
  // Jalan-jalan Sore bersama Mika — sekali per sudut halaman
  'jj-lapangan':    L('Lapangan ini... tiap Senin kita berdiri berjajar di sini. Kamu selalu nguap waktu amanat.', 'This field... every Monday we lined up here. You always yawned during the speeches.'),
  'jj-taman-timur': L('Rumputnya wangi habis disiram. Gedung kelas X kelihatan kecil, ya, sekarang.', 'The grass smells nice after watering. The Year X building looks so small now.'),
  'jj-belakang':    L('Tandon air itu kelihatan dari jendela kelas. Dulu kukira itu menara kastil.', 'You can see that water tower from our classroom window. I used to think it was a castle tower.'),
  'jj-kebun':       L('Kebun sekolah! Cabai yang kita tanam waktu kelas X masih hidup, lho.', "The school garden! The chillies we planted in Year X are still alive, you know."),
  'jj-parkir':      L('Sepedamu yang mana? ...Yang remnya bunyi itu, kan? Hihi.', "Which bike is yours? ...The one with the squeaky brakes, right? Hehe."),
  'jj-depan':       L('Gerbang sekolah. Besok kita lewat sini sebagai anak kelas XII.', "The school gate. Tomorrow we'll walk through here as Year XII students."),
  'jj-luar':        L('Teras ini tempat Oyen tidur siang. Ssst, jangan dibangunkan.', "This veranda is Oyen's nap spot. Shh, don't wake him."),
  jjCatchUp:        L('Hah... hah... kamu cepat banget jalannya!', "Huff... huff... you walk so fast!"),
  oyen:      L('Lho, Oyen ngikutin kamu? Hihi... dia nggak pernah semanja itu sama orang lain.', "Huh, Oyen's following you? Hehe... he's never that clingy with anyone else."),
  lightsOn:  L('XI-E mulai ramai. Anak ekskul musik pasti mau latihan.', "XI-E is getting busy. The music club must be about to practise."),
  announce:  L('Hihi, Pak Darto. Tiap sore pengumumannya sama — aku sampai hafal.', "Hehe, Mr. Darto. Same announcement every afternoon — I know it by heart."),
  petCat:    L('Hehe, Oyen mendengkur. Kamu disukai kucing, tahu — katanya itu tanda orang baik.', "Hehe, Oyen's purring. Cats like you, you know — they say that's the sign of a good person."),
};

const LINE_WALK_START = L('Ayo, ikuti aku!', 'Come on, follow me!');
const LINE_HURRY      = L('Tunggu aku!', 'Wait for me!');
const LINE_SIDE       = L('Hehe, kita jalan barengan.', "Hehe, we're walking together.");

function tier(mode) {
  const set = LINES[mode];
  if (!set) return [];
  if (set.any) return set.any;
  if (gameState.coldChoices > 0 && set.cold) return set.cold;
  return gameState.affectionPoints >= 35 ? set.warm : set.mid;
}

// ── Tampilan ────────────────────────────────────────────────────
let hideTimer = null;
let visible = false;
const _v = new THREE.Vector3();

/** Tampilkan balon ucapan di atas kepala Mika. */
export function sayBubble(text, ms = 3800, { mood = null } = {}) {
  bubble.textContent = text;
  const narr = text.startsWith('(');
  bubble.classList.toggle('narr', narr);
  bubble.classList.add('show');
  visible = true;
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideBubble, ms);
  if (!narr) voiceBubble(text, mood);
}
// Gumaman Mika untuk balon ucapan: makin jauh makin pelan, mulut ikut bergerak
let talkTimer = null;
function voiceBubble(text, mood) {
  if (getSettings().typeBlips === false || document.body.classList.contains('dlg-open')) return;
  const head = getMikaHeadPosition(_v);
  const d = head ? head.distanceTo(camera.position) : 3;
  const m = mood || (gameState.coldChoices > 1 ? 'netral' : gameState.affectionPoints >= 35 ? 'senang' : 'senyum');
  const dur = speakText('mika', text, { mood: m, gain: Math.max(0.15, Math.min(1, 2.2 / (d + 0.8))) });
  if (!dur) return;
  setMikaTalking(true);
  if (talkTimer) clearTimeout(talkTimer);
  talkTimer = setTimeout(() => { talkTimer = null; setMikaTalking(false); }, dur * 1000 + 120);
}
export function hideBubble() {
  bubble.classList.remove('show');
  visible = false;
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
  if (talkTimer) { clearTimeout(talkTimer); talkTimer = null; setMikaTalking(false); stopSpeaking(); }
}
export function isBubbleVisible() { return visible; }
export function bubbleText() { return visible ? bubble.textContent : ''; }

function positionBubble() {
  const head = getMikaHeadPosition(_v);
  if (!head) { bubble.style.display = 'none'; return; }
  head.y += 0.36;
  head.project(camera);
  const onScreen = head.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(head.y) < 1.1;
  bubble.style.display = onScreen ? '' : 'none';
  if (!onScreen) return;
  const x = (head.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-head.y * 0.5 + 0.5) * window.innerHeight;
  bubble.style.left = `${Math.round(x)}px`;
  bubble.style.top = `${Math.round(y)}px`;
}

// ── Penjadwalan ─────────────────────────────────────────────────
let mode = null;
let cooldown = 2.5;
const used = {};        // mode → Set teks yang sudah dipakai (tidak diulang sampai habis)
const once = new Set(); // celetukan sekali-per-perjalanan

function pick(list, key) {
  const u = used[key] || (used[key] = new Set());
  let avail = list.filter(t => !u.has(t));
  if (!avail.length) { u.clear(); avail = list; }
  const t = avail[Math.floor(Math.random() * avail.length)];
  u.add(t);
  return t;
}

/**
 * Dipanggil tiap frame oleh flow.js.
 * @param {number} delta
 * @param {{mode:string|null, near:boolean, late:boolean, allowed:boolean}} ctx
 */
export function updateChatter(delta, ctx) {
  if (visible) positionBubble();
  if (!ctx.allowed) { if (visible) hideBubble(); return; }
  if (ctx.mode !== mode) { mode = ctx.mode; cooldown = 2.5; }
  if (!mode || !ctx.near) { cooldown = Math.max(cooldown, 1.5); return; }
  cooldown -= delta;
  if (cooldown > 0 || visible) return;
  const pool = ctx.late && LINES[mode] && LINES[mode].late && Math.random() < 0.6 ? LINES[mode].late : tier(mode);
  if (pool.length) sayBubble(pick(pool, mode + (pool === LINES[mode].late ? ':late' : '')));
  cooldown = 9 + Math.random() * 5;
}

/**
 * Celetukan di titik lorong (mading, lemari piala, poster "Dilarang Berlari").
 * Sekali per titik per permainan. @returns {boolean} true bila terucap
 */
export function chatterSpot(id) {
  const key = `spot-${id}`;
  if (once.has(key) || visible || !SPOT_LINES[id]) return false;
  once.add(key);
  sayBubble(pick(SPOT_LINES[id], key), 4200);
  return true;
}
export function spotsSpoken() { return [...once].filter(k => k.startsWith('spot-')).map(k => k.slice(5)); }

/** Celetukan khusus saat Mika berjalan (sekali per kunci). */
export function chatterEvent(kind, key = kind) {
  if (once.has(key)) return;
  once.add(key);
  const text = kind === 'walkStart' ? LINE_WALK_START : kind === 'hurry' ? LINE_HURRY : kind === 'side' ? LINE_SIDE : EVENT_LINES[kind] || null;
  if (text) sayBubble(text, EVENT_LINES[kind] ? 4200 : 2600);
}
