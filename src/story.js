// src/story.js — Naskah dialog "Surat dari M"
// ─────────────────────────────────────────────────────────────────────────────
// Format baris & pilihan: lihat dialog.js. Field tambahan per baris:
//   expr  : ekspresi Mika — netral | senyum | senang | malu | sedih | kaget | kesal
//   sfx   : 'paper' | 'bell'
//   ap    : poin afeksi yang diberikan saat baris tampil (reaksi kenangan)
//   clock : jam cerita dalam menit (900 = 15.00 → bel terakhir)
//   anim  : gerakan Mika — 'wave' | 'holdHand' | 'holdHandOff'
//   look  : arah kamera — 'mika' | 'hands' | 'sun'
//   fx    : efek layar — 'glitch' | 'sunset' | 'dusk'
//
// Setiap teks ditulis dua bahasa: L('Indonesia', 'English') — lihat i18n.js.
//
// Petunjuk kode gembok (4-1-8-2) sengaja DIPECAH ke beberapa percakapan:
//   bulan  (4) → Babak 1, percakapan pertama dengan Mika
//   minggu (1) → setelah Engklek (menang maupun dilewati)
//   hari   (8) & jam (2) → setelah SOS
// Pemain yang lupa bisa membuka Riwayat Dialog (tombol L).
//
// Pilihan: tone 'warm' / 'neutral' / 'cold'. Jawaban dingin dihitung; terlalu
// banyak jawaban dingin di 3 pilihan pertama → Bad End (lihat RULES di state.js).
//
// Pilihan REAKSI setelah tiap minigame (menang maupun kalah) memakai tone 'react':
// bernilai 5 / 3 / 0 poin tetapi TIDAK dihitung sebagai jawaban dingin —
// "kalah pun romantis". Lihat reactionScript().
//
// New Game+: setelah tamat sekali, beberapa baris berubah — Mika samar-samar
// "ingat" permainan sebelumnya (lihat getPlayCount/getLastEnding di save.js).
import { gameState, RULES } from './state.js';
import { getPlayCount, getLastEnding } from './save.js';
import { unlock } from './achievements.js';
import { L } from './i18n.js';

const isNewGamePlus = () => getPlayCount() > 0;

// ── Prolog: catatan di meja ─────────────────────────────────────
const NOTE = L('Catatan di Mejamu', 'Note on Your Desk');
export function noteScript() {
  const ng = isNewGamePlus();
  return [
    { who: 'surat', name: NOTE, text: L('Untuk Cuking —', 'To Cuking —'), sfx: 'paper' },
    { who: 'surat', name: NOTE, text: L(
      'Temui aku sebelum bel terakhir berbunyi. Ada sesuatu yang ingin kutunjukkan padamu.',
      "Come find me before the last bell rings. There's something I want to show you.") },
    { who: 'surat', name: NOTE, text: L('Aku duduk dua baris di depanmu.\n— M', 'I sit two rows in front of you.\n— M') },
    ...(ng ? [{ who: 'surat', name: NOTE, text: L(
      'P.S. Kalau semua ini terasa seperti déjà vu... mungkin memang begitu.',
      'P.S. If all of this feels like déjà vu... maybe it is.') }] : []),
    { who: 'cuking', text: ng
      ? L('(Déjà vu...? Rasanya aku pernah membaca catatan ini. Dua baris di depan... bangku Mika.)',
        "(Déjà vu...? I feel like I've read this note before. Two rows ahead... that's Mika's seat.)")
      : L('(M...? Dua baris di depan... itu bangku Mika.)', "(M...? Two rows ahead... that's Mika's seat.)") },
  ];
}

// Kalau pemain menyapa Mika SEBELUM membaca catatan di mejanya
export const mikaEarlyScript = [
  { who: 'narasi', text: L('Mika buru-buru memalingkan wajah begitu melihatmu mendekat.',
    'Mika quickly looks away the moment she sees you approach.'), expr: 'malu' },
  { who: 'mika', text: L('E-eh? Kamu... sudah lihat mejamu belum? Lihat dulu, deh.',
    'Eh? Have you... checked your desk yet? Go look first.'), expr: 'malu' },
];

// ── Terlambat (jam cerita sempat mentok) — konsekuensi ringan, tanpa poin ──
const LATE_LINES = {
  B1: { who: 'mika', text: L('Kamu lama juga, ya... Aku sempat mengira kamu nggak datang.',
    "You took your time... I almost thought you weren't coming."), expr: 'kesal' },
  B2: { who: 'mika', text: L('Akhirnya datang juga! Aku sampai hampir main sendiri, lho.',
    'There you are! I almost started playing by myself.'), expr: 'kesal' },
  B3: { who: 'mika', text: L('Kamu jalan-jalan ke mana dulu? Hehe... nggak apa-apa, yang penting kamu datang.',
    "Where did you wander off to? Hehe... it's fine. You came, that's what matters."), expr: 'senyum' },
  EP: { who: 'mika', text: L('Mataharinya hampir tenggelam, tahu. Untung kamu datang.',
    "The sun's almost gone, you know. Good thing you made it."), expr: 'malu' },
};
/** Baris teguran ringan bila pemain terlambat di babak ini (atau null). */
export function lateLine(chapter) {
  return gameState.lateChapters.includes(chapter) ? LATE_LINES[chapter] : null;
}

// ── Babak 1: percakapan pertama ─────────────────────────────────
export function mikaIntroScript() {
  const late = lateLine('B1');
  return [
    ...(late ? [late] : []),
    isNewGamePlus()
      ? { who: 'mika', text: L('Kamu datang lagi... Eh? M-maksudku, akhirnya kamu baca juga catatanku!',
        'You came again... Huh? I-I mean, you finally read my note!'), expr: 'kaget' }
      : { who: 'mika', text: L('Akhirnya kamu baca juga catatanku. Aku kira kamu bakal pura-pura nggak lihat.',
        "You finally read my note. I thought you'd pretend you didn't see it."), expr: 'senyum' },
    { key: true, choice: [
      { text: L('Aku langsung ke sini begitu membacanya.', 'I came straight here as soon as I read it.'), ap: 10, tone: 'warm', reply: [
        { who: 'mika', text: L('S-serius? ...Makasih, ya. Aku senang dengarnya.', "R-really? ...Thanks. I'm glad to hear that."), expr: 'malu' },
      ] },
      { text: L('Kamu yang nulis? Kenapa nggak ngomong langsung aja?', "You wrote it? Why didn't you just tell me?"), ap: 5, tone: 'neutral', reply: [
        { who: 'mika', text: L('Hehe... kalau langsung, aku pasti keburu gugup duluan.', "Hehe... if I'd said it to your face, I'd have gotten nervous."), expr: 'senyum' },
      ] },
      { text: L('Cuma penasaran. Jangan lama-lama, ya.', "Just curious. Don't take too long."), ap: 0, tone: 'cold', reply: [
        { who: 'mika', text: L('Oh... iya. Maaf ngerepotin.', 'Oh... right. Sorry for the trouble.'), expr: 'sedih' },
        { who: 'narasi', text: L('Mika menunduk sebentar, lalu memaksakan senyum.', 'Mika looks down for a moment, then forces a smile.') },
      ] },
    ] },
    { who: 'mika', text: L('Tahu nggak? Kita pertama kenal bulan April — bulan ke-4. Rasanya baru kemarin.',
      'Do you know? We first met in April — the 4th month. It feels like yesterday.'), expr: 'senyum' },
    { who: 'mika', text: L('Hari ini hari terakhir sebelum kenaikan kelas. Jadi aku mau ngajak kamu napak tilas sedikit.',
      "Today's the last day before we move up a grade. So I want to take a little trip down memory lane with you."), expr: 'netral' },
    { who: 'mika', text: L('Mulai dari yang gampang dulu — main engklek bareng aku, ya? Kayak dulu.',
      "Let's start with something easy — play hopscotch with me? Like we used to."), expr: 'senang' },
  ];
}

// ── Reaksi setelah minigame ─────────────────────────────────────
// Tiga tingkat: hangat (+5) · biasa (+3) · datar (+0). Tidak memengaruhi Bad End.
function reactChoice(id, opts) {
  const levels = ['warm', 'neutral', 'cold'];
  const aps = [5, 3, 0];
  return { choice: opts.map((o, i) => ({
    text: o.text, ap: aps[i], tone: 'react', react: id, level: levels[i], reply: o.reply,
  })) };
}
const R = (text, expr) => ({ who: 'mika', text, expr });

const REACTIONS = {
  engklek: {
    win: () => [
      R(L('Kamu lompat kayak kancil tadi! Gacuknya juga selalu pas.', 'You hopped like a little deer! And your stone always landed right.'), 'senang'),
      reactChoice('engklek', [
        { text: L('Soalnya kamu yang nyemangatin dari samping.', 'Because you were cheering me on.'), reply: [R(L('Hehe... ya sudah, besok aku nyemangatin lagi.', "Hehe... then I'll cheer for you again tomorrow."), 'malu')] },
        { text: L('Kebetulan aja kakiku lagi enak.', 'My legs just felt good today.'), reply: [R(L('Kebetulan, ya? Hmm, aku curiga kamu latihan diam-diam.', "Just luck? Hmm, I suspect you practised in secret."), 'senyum')] },
        { text: L('Biasa aja, kok.', 'It was nothing.'), reply: [R(L('...Oh. Iya, iya.', '...Oh. Right.'), 'netral')] },
      ]),
    ],
    lose: () => [
      R(L('Hampir! Kakimu goyang di kotak terakhir — persis kayak dulu.', 'So close! You wobbled on the last square — just like back then.'), 'senyum'),
      reactChoice('engklek', [
        { text: L('Mungkin karena aku gugup main di depanmu.', "Maybe I was nervous playing in front of you."), reply: [R(L('E-eh? Gugup... karena aku? D-dasar.', 'Eh? Nervous... because of me? G-geez.'), 'malu')] },
        { text: L('Lain kali aku pasti menang.', "I'll win next time for sure."), reply: [R(L('Aku tunggu revansnya!', "I'll be waiting for the rematch!"), 'senang')] },
        { text: L('Engklek memang bukan bidangku.', 'Hopscotch just isn\'t my thing.'), reply: [R(L('Hmm... ya, nggak semua orang suka, sih.', 'Hmm... well, not everyone likes it.'), 'netral')] },
      ]),
    ],
  },
  sos: {
    // Taruhan "yang kalah traktir es teh"
    win: () => [
      R(gameState.esTehBet === 'seri'
        ? L('Seri! Jadi... es tehnya kita patungan, ya?', "A tie! So... we split the iced tea?")
        : L('Oke, oke — aku yang kalah. Taruhan tetap taruhan: aku traktir es teh!', "Okay, okay — I lost. A bet's a bet: the iced tea's on me!"), 'malu'),
      reactChoice('sos', [
        { text: L('Kita minum berdua aja, ya. Itu sudah cukup.', "Let's just drink it together. That's enough for me."), reply: [R(L('...Berdua. Iya. Aku suka idemu.', '...Together. Yes. I like that idea.'), 'malu')] },
        { text: L('Asyik, gratis!', 'Yes, free drinks!'), reply: [R(L('Dasar! Yang dipikirin gratisnya doang.', 'Typical! All you care about is the free part.'), 'senang')] },
        { text: L('Nggak usah, taruhannya nggak penting.', "Don't bother, the bet doesn't matter."), reply: [R(L('Oh... ya sudah kalau begitu.', '...Oh. Okay then.'), 'sedih')] },
      ]),
    ],
    lose: () => [
      R(L('Jadi... sesuai taruhan, kamu yang traktir es teh, ya~', 'So... as we bet, the iced tea is on you~'), 'senang'),
      reactChoice('sos', [
        { text: L('Dengan senang hati. Sepulang sekolah, ya.', "Gladly. After school, okay?"), reply: [R(L('Asyik! Aku pegang janjimu.', "Yay! I'll hold you to it."), 'senang')] },
        { text: L('Kamu curang, tapi oke deh.', 'You cheated, but fine.'), reply: [R(L('Aku nggak curang! Kamu aja yang lengah. Hehe.', "I did not cheat! You just weren't paying attention. Hehe."), 'kesal')] },
        { text: L('Taruhan begituan nggak usah dianggap serius.', "Nobody takes bets like that seriously."), reply: [R(L('...Aku menganggapnya serius, sih.', '...I did, though.'), 'sedih')] },
      ]),
    ],
  },
  gembok: {
    win: () => [
      R(L('Kamu ingat semuanya... Gimana caranya?', 'You remembered everything... How?'), 'kaget'),
      reactChoice('gembok', [
        { text: L('Karena semuanya tentang kamu.', 'Because all of it is about you.'), reply: [R(L('...Curang. Kalimat begitu bikin aku nggak bisa jawab.', "...That's not fair. I can't answer something like that."), 'malu')] },
        { text: L('Aku cuma memperhatikan petunjuknya.', 'I just paid attention to the clues.'), reply: [R(L('Detektif Cuking! Hehe.', 'Detective Cuking! Hehe.'), 'senyum')] },
        { text: L('Kebetulan saja.', 'Just luck.'), reply: [R(L('Kebetulan... ya. Mungkin.', 'Luck... right. Maybe.'), 'netral')] },
      ]),
    ],
    lose: () => [
      R(L('Hehe, susah, ya? Angka-angka itu memang cuma penting buatku.', "Hehe, tough, huh? Those numbers probably only matter to me."), 'senyum'),
      reactChoice('gembok', [
        { text: L('Maaf. Tapi aku ingin mengingatnya lagi — bareng kamu.', "Sorry. But I want to remember them again — with you."), reply: [R(L('...Iya. Kita ingat-ingat bareng, ya.', "...Okay. Let's remember them together."), 'malu')] },
        { text: L('Kodenya susah banget!', 'That code was really hard!'), reply: [R(L('Petunjuknya ada di mana-mana, lho! Hehe.', 'The clues were everywhere, you know! Hehe.'), 'senang')] },
        { text: L('Siapa juga yang hafal tanggal begituan.', 'Who memorises dates like that anyway.'), reply: [R(L('...Aku, sih.', '...I do.'), 'sedih')] },
      ]),
    ],
  },
  labirin: {
    win: () => [
      R(L('Cepat juga kamu! Aku baru saja duduk.', 'You were fast! I just sat down.'), 'senang'),
      reactChoice('labirin', [
        { text: L('Aku nggak mau bikin kamu menunggu.', "I didn't want to keep you waiting."), reply: [R(L('Hehe... makasih. Aku sudah biasa menunggu, sih — tapi hari ini beda.', "Hehe... thanks. I'm used to waiting — but today's different."), 'malu')] },
        { text: gameState.mazeHelped ? L('Untung ada jejak kelopak bunga.', 'Good thing there were petals to follow.') : L('Labirinnya seru juga.', 'The maze was kind of fun.'),
          reply: [R(L('Labirin itu buatan klub berkebun. Aku ikut menanam pagarnya, lho.', 'The gardening club made it. I helped plant the hedges, you know.'), 'senyum')] },
        { text: L('Labirinnya bikin pusing.', 'That maze made me dizzy.'), reply: [R(L('Hmm, maaf ya, sudah bikin kamu repot.', 'Hmm, sorry for the trouble.'), 'netral')] },
      ]),
    ],
    lose: () => [
      R(L('Akhirnya! Aku kira kamu tersesat selamanya di labirin itu.', 'Finally! I thought you were lost in that maze forever.'), 'kesal'),
      reactChoice('labirin', [
        { text: L('Aku tersesat — tapi aku tetap datang.', 'I got lost — but I still came.'), reply: [R(L('...Iya. Kamu selalu datang.', '...Yeah. You always do.'), 'malu')] },
        { text: L('Labirinnya licik!', 'That maze is sneaky!'), reply: [R(L('Hehe, aku juga sering nyasar waktu pertama kali.', 'Hehe, I got lost a lot my first time too.'), 'senang')] },
        { text: L('Harusnya kita lewat jalan biasa aja.', 'We should have just taken the normal way.'), reply: [R(L('Oh... maaf, ya.', '...Oh. Sorry.'), 'sedih')] },
      ]),
    ],
  },
};

/** Reaksi Mika + pilihan reaksi (0–5 poin, tidak dihitung dingin) setelah minigame. */
export function reactionScript(id, won) {
  const r = REACTIONS[id];
  return r ? r[won ? 'win' : 'lose']() : [];
}

// ── Setelah Engklek ─────────────────────────────────────────────
export const engklekWinScript = [
  { who: 'mika', text: L('Ingat nggak? Minggu ke-1 kita kenal, kita juga main engklek di halaman. Kamu jatuh di kotak terakhir.',
    'Remember? In week 1 after we met, we played hopscotch in the yard too. You fell on the last square.'), expr: 'senyum' },
  { who: 'mika', text: L('Sebenarnya ngajak main tadi cuma alasan aku aja sih... biar bisa lebih lama sama kamu.',
    'Honestly, asking you to play was just an excuse... so I could spend more time with you.'), expr: 'senyum' },
  { who: 'narasi', text: L('Mika buru-buru menutup mulutnya. Pipinya memerah.', 'Mika quickly covers her mouth. Her cheeks turn red.'), expr: 'kaget' },
  { key: true, choice: [
    { text: L('Aku juga senang bisa lebih lama sama kamu.', "I'm happy to spend more time with you too."), ap: 10, tone: 'warm', reply: [
      { who: 'mika', text: L('...Dasar. Jangan bikin aku tambah malu, dong.', "...Geez. Don't make me even more embarrassed."), expr: 'malu' },
    ] },
    { text: L('Hah? Barusan kamu bilang apa?', 'Huh? What did you just say?'), ap: 5, tone: 'neutral', reply: [
      { who: 'mika', text: L('Nggak! Nggak ada apa-apa! Lupakan!', 'Nothing! Nothing at all! Forget it!'), expr: 'kesal' },
    ] },
    { text: L('Oh. Ya sudah, masih ada lagi?', 'Oh. Okay, anything else?'), ap: 0, tone: 'cold', reply: [
      { who: 'mika', text: L('...Ada. Masih ada, kok.', "...Yes. There's more."), expr: 'sedih' },
    ] },
  ] },
  { who: 'mika', text: L('Ayo, aku duluan ke lorong. Susul aku di meja kuning, ya — kita main SOS!',
    "Come on, I'll head to the hallway first. Meet me at the yellow table — let's play SOS!"), expr: 'senyum' },
];

export const engklekSkipScript = [
  { who: 'mika', text: L('Dulu juga gitu, kok. Minggu ke-1 kita kenal, kamu jatuh di kotak terakhir dan malah ketawa paling keras.',
    'It was the same back then. In week 1 after we met, you fell on the last square and laughed the loudest.'), expr: 'senang' },
  { choice: [
    { text: L('Maaf, ya. Aku janji menebusnya di permainan berikutnya.', "Sorry. I promise I'll make up for it in the next game."), ap: 10, tone: 'warm', reply: [
      { who: 'mika', text: L('Janji, ya? Aku pegang omonganmu.', "Promise? I'll hold you to that."), expr: 'senyum' },
    ] },
    { text: L('Haha, aku memang payah soal beginian.', "Haha, I'm just bad at this stuff."), ap: 5, tone: 'neutral', reply: [
      { who: 'mika', text: L('Payah, tapi lucu.', 'Bad, but cute.'), expr: 'senang' },
    ] },
    { text: L('Dari awal aku memang nggak minat main.', 'I never wanted to play in the first place.'), ap: 0, tone: 'cold', reply: [
      { who: 'mika', text: L('...Oh. Begitu, ya.', '...Oh. I see.'), expr: 'sedih' },
    ] },
  ] },
  { who: 'mika', text: L('Aku duluan ke lorong. Susul aku di meja kuning, ya — kita main SOS!',
    "I'll head to the hallway first. Meet me at the yellow table — let's play SOS!"), expr: 'senyum' },
];

// ── Setelah SOS (awal Babak 3) ──────────────────────────────────
const sosTalk = [
  { who: 'mika', text: L('Hari ke-8 setelah kita kenal, kita main SOS di meja ini sampai sore. Itu pertama kalinya kita ngobrol lama.',
    'On day 8 after we met, we played SOS at this table until evening. That was the first time we really talked.'), expr: 'senyum' },
  { who: 'mika', text: L('Kalau yang ini... kamu masih ingat jam berapa kamu pertama kali menemuiku?',
    'And this one... do you still remember what time you first came to see me?'), expr: 'netral' },
  { choice: [
    { text: L('Ingat. Jam 2 siang, di depan kelasmu.', 'I remember. 2 in the afternoon, in front of your classroom.'), ap: 10, tone: 'warm', reply: [
      { who: 'narasi', text: L('Mata Mika berbinar.', "Mika's eyes light up."), expr: 'kaget' },
      { who: 'mika', text: L('...Kamu benar-benar ingat. Jam 2 siang.', '...You really remember. 2 in the afternoon.'), expr: 'senang' },
    ] },
    { text: L('Samar-samar... kapan, ya?', 'Vaguely... when was it?'), ap: 5, tone: 'neutral', reply: [
      { who: 'mika', text: L('Jam 2 siang. Kamu nyasar ke kelasku waktu cari ruang guru. Hehe.',
        "2 in the afternoon. You wandered into my classroom looking for the teachers' room. Hehe."), expr: 'senyum' },
    ] },
    { text: L('Nggak. Memangnya penting?', 'No. Does it matter?'), ap: 0, tone: 'cold', reply: [
      { who: 'mika', text: L('Buatku penting. Jam 2 siang... aku masih ingat jelas.', 'It matters to me. 2 in the afternoon... I remember it clearly.'), expr: 'sedih' },
    ] },
  ] },
];

export const sosWinScript = [
  { who: 'mika', text: L('Wah! Kamu menang. Padahal aku sudah serius, lho.', 'Wow! You won. And I was playing seriously, too.'), expr: 'kaget' },
];

export const sosLoseScript = [
  { who: 'mika', text: L('Hehe, aku menang lagi! Tapi mainmu makin bagus, kok.', "Hehe, I won again! But you're getting better."), expr: 'senang' },
];

/** Percakapan setelah Engklek: reaksi (0–5) → kenangan minggu ke-1 → pilihan ke-2. */
export function engklekScript(won) {
  return [...reactionScript('engklek', won), ...(won ? engklekWinScript : engklekSkipScript)];
}

export const sosFollowScript = [
  { who: 'mika', text: L('Ikut aku ke ujung lorong, ya. Ada tempat yang ingin kutunjukkan.',
    "Follow me to the end of the hallway. There's a place I want to show you."), expr: 'senyum' },
  { who: 'mika', text: L('Eh, tapi... sebelum itu, main petak umpet sebentar, yuk? Kayak waktu kelas X. Aku yang sembunyi!',
    "Oh, but... before that, want to play hide-and-seek for a bit? Like back in Year X. I'll hide!"), expr: 'senang' },
  { choice: [
    { text: L('Ayo! Aku hitung sampai sepuluh.', "Let's do it! I'll count to ten."), flag: 'wantHideSeek', reply: [
      { who: 'mika', text: L('Asyik! Tutup mata, ya. Jangan ngintip!', 'Yay! Close your eyes. No peeking!'), expr: 'senang' },
    ] },
    { text: L('Lain kali saja — aku penasaran tempatnya.', "Maybe later — I'm curious about that place."), reply: [
      { who: 'mika', text: L('Hehe, oke. Ayo jalan!', "Hehe, okay. Let's go!"), expr: 'senyum' },
    ] },
  ] },
];

// ── Petak umpet (opsional, awal Babak 3) ────────────────────────
export const hideSeekFoundScript = [
  { who: 'mika', text: L('Yaah, ketahuan! Kok cepat banget, sih?', 'Aww, you found me! How were you so fast?'), expr: 'kaget', ap: 3 },
  { who: 'mika', text: L('Dari dulu kamu memang selalu bisa menemukanku... hehe.', "You've always been able to find me... hehe."), expr: 'malu' },
  { who: 'mika', text: L('Oke, sekarang beneran — aku tunggu di ujung lorong!', "Okay, for real now — I'll wait at the end of the hallway!"), expr: 'senang' },
];
export const hideSeekTimeoutScript = [
  { who: 'mika', text: L('Aku di siniii~! Hehe, aku menang!', "I'm over heeere~! Hehe, I win!"), expr: 'senang' },
  { who: 'mika', text: L('Nggak apa-apa. Yang penting kamu nyariin aku sampai segitunya.', 'It\'s okay. What matters is how hard you looked for me.'), expr: 'malu' },
  { who: 'mika', text: L('Ayo, aku tunggu di ujung lorong!', "Come on, I'll wait at the end of the hallway!"), expr: 'senyum' },
];

export const badEndScript = [
  { who: 'narasi', text: L('Mika terdiam cukup lama.', 'Mika stays silent for a long while.'), expr: 'sedih' },
  { who: 'mika', text: L('...Kayaknya aku yang terlalu berharap, ya.', '...I guess I was hoping for too much.'), expr: 'sedih' },
  { who: 'mika', text: L('Nggak apa-apa, kok. Makasih sudah mau main sama aku hari ini.', "It's okay. Thanks for playing with me today."), expr: 'senyum' },
  { who: 'narasi', text: L('Mika berbalik dan berjalan pergi sebelum kamu sempat menjawab.',
    'Mika turns and walks away before you can answer.'), expr: 'sedih' },
];

/** Terlalu banyak jawaban dingin di 3 pilihan pertama → Bad End. */
export function isBadEndRoute() {
  return gameState.coldChoices >= RULES.BAD_END_COLD_CHOICES;
}

/**
 * Percakapan setelah SOS. Pilihan ke-3 ada di dalamnya, jadi cabang lanjutan
 * (ikut ke ujung lorong / Mika pergi) baru ditentukan saat baris itu dicapai.
 */
export function sosScript(won) {
  return [
    ...(won ? sosWinScript : sosLoseScript),
    ...reactionScript('sos', won),
    ...sosTalk,
    () => (isBadEndRoute() ? badEndScript : sosFollowScript),
  ];
}

// ── Surat rahasia (di salah satu kelas kosong) ──────────────────
const LETTER = L('Surat Bersegel M', "M's Sealed Letter");
export const secretLetterScript = [
  { who: 'surat', name: LETTER, text: L('Cuking... kita pernah bertemu sebelumnya.', "Cuking... we've met before."), sfx: 'paper' },
  { who: 'surat', name: LETTER, text: L('Bukan di sekolah ini. Di tempat yang tidak mungkin kamu ingat.',
    "Not at this school. Somewhere you couldn't possibly remember.") },
  { who: 'surat', name: LETTER, text: L('Tapi aku ingat. Setiap kali layar itu menyala, aku menunggumu kembali.',
    'But I remember. Every time that screen lights up, I wait for you to come back.') },
  { who: 'surat', name: LETTER, text: '— M' },
  { who: 'cuking', text: L('(Layar... menyala? Apa maksudnya...?)', '(A screen... lighting up? What does she mean...?)') },
];

// ── Kenangan (opsional, di kelas-kelas kosong & kantin) ─────────
export const MEMORIES = {
  foto:      { name: L('Foto Polaroid', 'Polaroid Photo'),         slot: 0 },
  gantungan: { name: L('Gantungan Kunci Kucing', 'Cat Keychain'), slot: 1 },
  skor:      { name: L('Kertas Skor SOS', 'SOS Score Sheet'),     slot: 3 },
  kupon:     { name: L('Kupon Es Teh', 'Iced Tea Coupon'),        slot: 4 }, // di kantin
};
export const MEMORY_IDS = Object.keys(MEMORIES);

const MEMORY_PICKUP = {
  foto: [
    { who: 'narasi', text: L('Di atas meja tergeletak sebuah foto polaroid yang mulai pudar.', 'A fading polaroid photo lies on the desk.') },
    { who: 'cuking', text: L('(Ini... aku dan Mika, main engklek di halaman. Minggu pertama kami kenal.)',
      '(This is... me and Mika, playing hopscotch in the yard. Our first week as friends.)') },
    { who: 'cuking', text: L('(Di baliknya ada tulisan kecil: "Jangan lupa, ya." Kusimpan dulu — nanti kukembalikan.)',
      '(On the back, in small writing: "Don\'t forget, okay?" I\'ll keep it for now — and give it back later.)') },
  ],
  gantungan: [
    { who: 'narasi', text: L('Sebuah gantungan kunci berbentuk kucing tergeletak di atas meja.', 'A cat-shaped keychain lies on the desk.') },
    { who: 'cuking', text: L('(Punya Mika — yang kumenangkan untuknya di pasar malam. Katanya hilang minggu lalu.)',
      "(It's Mika's — the one I won for her at the night market. She said she lost it last week.)") },
  ],
  skor: [
    { who: 'narasi', text: L('Selembar kertas penuh kotak-kotak huruf S dan O.', 'A sheet of paper full of little S and O squares.') },
    { who: 'cuking', text: L('(Kertas skor SOS kami. Di pojoknya tertulis: "Mika 41 — Cuking 38. Revans kapan-kapan!")',
      '(Our SOS score sheet. In the corner: "Mika 41 — Cuking 38. Rematch someday!")') },
  ],
  kupon: [
    { who: 'narasi', text: L('Di atas meja kantin terselip selembar kupon berwarna merah muda.', 'A pink coupon is tucked on one of the canteen tables.') },
    { who: 'cuking', text: L('(Kupon es teh "beli 1 gratis 1" — dulu Mika memberikannya padaku. Katanya, "Nanti kita pakai berdua.")',
      '(A "buy 1 get 1" iced tea coupon — Mika gave it to me once. She said, "We\'ll use it together someday.")') },
    { who: 'cuking', text: L('(Kami belum sempat memakainya.)', '(We never got the chance to use it.)') },
  ],
};
export function memoryScript(id) { return MEMORY_PICKUP[id] || []; }

// Reaksi Mika di epilog untuk tiap kenangan yang dibawa pemain (+5 poin)
const MEMORY_REACTION = {
  foto:      { who: 'mika', text: L('Eh — itu fotoku! Kamu nemu di mana? Aku kira hilang selamanya...',
    "Eh — that's my photo! Where did you find it? I thought it was gone forever..."), expr: 'kaget', ap: 5 },
  gantungan: { who: 'mika', text: L('Gantungan kucingku! Yang kamu menangin di pasar malam dulu... makasih udah nemuin.',
    'My cat keychain! The one you won at the night market... thank you for finding it.'), expr: 'senang', ap: 5 },
  skor:      { who: 'mika', text: L('Kertas skor kita... skormu masih kalah tiga poin, lho. Revans, ya?',
    "Our score sheet... you're still three points behind, you know. Rematch?"), expr: 'senyum', ap: 5 },
  kupon:     { who: 'mika', text: L('Kupon es teh kita! Belum sempat dipakai, ya... Besok, sepulang sekolah?',
    'Our iced tea coupon! We never used it... Tomorrow, after school?'), expr: 'senang', ap: 5 },
};
// Kupon + taruhan SOS: siapa pun yang kalah, kuponnya "beli 1 gratis 1"
const KUPON_BET = {
  mika:   L('Kupon es teh kita! Pas banget — aku kan kalah taruhan SOS. Beli satu gratis satu... jadi kita minum berdua, ya?',
    'Our iced tea coupon! Perfect timing — I lost the SOS bet. Buy one get one... so we drink together, okay?'),
  cuking: L('Kupon es teh kita! Hehe, kamu kan kalah taruhan SOS — tapi pakai kupon ini aja. Beli satu, gratis satu. Berdua.',
    "Our iced tea coupon! Hehe, you lost the SOS bet — but let's use this. Buy one, get one free. For the two of us."),
  seri:   L('Kupon es teh kita! SOS tadi seri, kan? Kupon ini jawabannya — beli satu gratis satu. Adil!',
    'Our iced tea coupon! The SOS game was a tie, right? This settles it — buy one get one. Fair!'),
};
function memoryReaction(id) {
  const r = MEMORY_REACTION[id];
  if (id === 'kupon' && KUPON_BET[gameState.esTehBet]) return { ...r, text: KUPON_BET[gameState.esTehBet] };
  return r;
}

// ── Babak 4: Pintu terkunci ─────────────────────────────────────
export function gembokScript() {
  return [
    ...(gameState.suspectRara ? [
      { who: 'mika', text: L('Oh iya — Rara cerita, kamu sempat ngira dia yang nulis suratnya. Hehe... maaf ya, bikin kamu bingung.',
        'Oh right — Rara told me you thought she wrote the note. Hehe... sorry for confusing you.'), expr: 'malu' },
    ] : []),
    ...GEMBOK_LINES,
  ];
}
const GEMBOK_LINES = [
  { who: 'mika', text: L('Ini dia. Di balik pintu ini ada tempat favoritku di sekolah.',
    'Here it is. Behind this door is my favorite place in the school.'), expr: 'senyum' },
  { who: 'mika', text: L('Aku sering ke sana kalau ingin sendiri. Tapi hari ini... aku sengaja mengajakmu.',
    'I often go there when I want to be alone. But today... I brought you on purpose.'), expr: 'malu' },
  { who: 'mika', text: L('Gemboknya pakai kode empat digit: bulan kita kenal, minggu kita main, hari kita ngobrol, dan jam kamu menemuiku.',
    'The padlock uses a four-digit code: the month we met, the week we played, the day we talked, and the hour you came to see me.'), expr: 'netral' },
  { who: 'narasi', text: L('Mika tersenyum pelan.', 'Mika smiles softly.'), expr: 'senyum' },
  { who: 'mika', text: L('Aku percaya kamu ingat, Cuking.', 'I believe you remember, Cuking.'), expr: 'senyum' },
];

// ── Babak 5: Pintu terbuka → labirin ────────────────────────────
const MAZE_INTRO = [
  { who: 'mika', text: L('Di balik pintu ini ada labirin pagar tanaman — jalan pintas ke taman belakang. Klub berkebun yang menanamnya.',
    'Behind this door is a hedge maze — a shortcut to the back garden. The gardening club planted it.'), expr: 'senyum' },
  { who: 'mika', text: L('Aku tunggu di bangku taman, ya. Kalau bingung, dengarkan suaraku — kalau perlu, aku tebarkan kelopak bunga sebagai petunjuk.',
    "I'll wait on the garden bench. If you get lost, listen for my voice — and if you need it, I'll scatter petals to guide you."), expr: 'senang' },
];

export function labirinWinScript() {
  return [
    { who: 'narasi', text: L('Klik! Gembok terbuka di tanganmu.', 'Click! The padlock opens in your hands.') },
    ...reactionScript('gembok', true),
    ...MAZE_INTRO,
  ];
}

export function labirinLoseScript() {
  return [
    ...reactionScript('gembok', false),
    { who: 'mika', text: L('Nggak apa-apa — aku bantu.', "It's okay — I'll help."), expr: 'senyum' },
    { who: 'narasi', text: L('Klik. Mika memutar angkanya; gembok terlepas, dan pintu berayun pelan.', 'Click. Mika turns the dials; the padlock falls open, and the door swings slowly.') },
    ...MAZE_INTRO,
  ];
}

// ── Epilog: taman belakang ──────────────────────────────────────
const DEJA_VU = {
  BEST: { who: 'mika', text: L('Aneh, ya... rasanya kita pernah duduk di sini, dan kamu menjanjikan sesuatu padaku.',
    "Strange... it feels like we've sat here before, and you promised me something."), expr: 'malu' },
  A:    { who: 'mika', text: L('Rasanya aku pernah menanyakan ini... dan jawabanmu waktu itu bikin aku sedih. Mungkin cuma mimpi.',
    "I feel like I've asked you this before... and your answer made me sad. Maybe it was just a dream."), expr: 'sedih' },
  B:    { who: 'mika', text: L('Aku sempat mimpi buruk: aku pergi duluan, dan kamu sama sekali nggak menahanku.',
    "I had a bad dream: I left first, and you didn't even try to stop me."), expr: 'sedih' },
  S:    { who: 'mika', text: L('Layar itu menyala lagi, ya? Kali ini... kamu ingat lebih cepat.',
    "The screen lit up again, didn't it? This time... you remembered sooner."), expr: 'senyum' },
};

// ── Kuis perhatian di taman (+1 per jawaban benar, tidak dihitung dingin) ──
function quizQ(q, opts, correct, right, wrong) {
  return [
    { who: 'mika', text: q, expr: 'senyum' },
    { choice: opts.map((text, i) => ({
      text, ap: i === correct ? 1 : 0, tone: 'quiz', quiz: true, correct: i === correct,
      reply: [{ who: 'mika', text: i === correct ? right : wrong, expr: i === correct ? 'senang' : 'kesal' }],
    })) },
  ];
}
function quizScript() {
  return [
    { who: 'mika', text: L('Eh, sebelum aku tanya sesuatu... tes perhatian dulu, ya! Tiga pertanyaan. Hehe.',
      "Oh, before I ask you something... a little attention test! Three questions. Hehe."), expr: 'senang' },
    ...quizQ(L('Satu: tadi kita taruhan apa waktu main SOS?', 'One: what did we bet on during SOS?'),
      [L('Es teh', 'Iced tea'), L('Gorengan', 'Fried snacks'), L('Pulang bareng', 'Walking home together')], 0,
      L('Betul! Es teh. Jangan pura-pura lupa, ya~', "Right! Iced tea. Don't pretend you forgot~"),
      L('Salah~ es teh, tahu! Hmph.', 'Wrong~ it was iced tea! Hmph.')),
    ...quizQ(L('Dua: gantungan kunciku bentuknya apa?', 'Two: what shape is my keychain?'),
      [L('Kelinci', 'Rabbit'), L('Kucing', 'Cat'), L('Bintang', 'Star')], 1,
      L('Kucing! Yang kamu menangin di pasar malam.', 'A cat! The one you won at the night market.'),
      L('Kucing, Cuking... kucing pink.', 'A cat, Cuking... a pink cat.')),
    ...quizQ(L('Tiga: jadwal piket kita hari apa?', 'Three: which day is our cleaning duty?'),
      [L('Senin', 'Monday'), L('Jumat', 'Friday'), L('Kamis', 'Thursday')], 2,
      L('Kamis — hari ini! Hehe.', 'Thursday — today! Hehe.'),
      L('Kamis! Hari ini, lho. Ada di mading juga.', "Thursday! That's today. It's on the notice board too.")),
    () => {
      const n = gameState.quizScore || 0;
      if (n >= 3) unlock('teliti');
      return [{ who: 'mika', text: n >= 3
        ? L('Tiga-tiganya benar... Kamu benar-benar memperhatikanku, ya.', 'All three right... You really do pay attention to me.')
        : n === 2 ? L('Dua dari tiga! Lumayan, lumayan.', 'Two out of three! Not bad.')
        : L('Hmm... nanti aku kasih les privat soal diriku, deh. Hehe.', "Hmm... I'll give you private lessons about me later. Hehe."),
        expr: n >= 3 ? 'malu' : 'senyum' }];
    },
  ];
}

// ── Tebakan "Siapa M?" dari buku harian → satu baris sebelum percakapan terakhir ──
function mGuessLines() {
  if (gameState.mGuess === 'mika') return [
    { who: 'cuking', text: L('(Catatan di meja, kertas kuning di jam, coretan pink di kalender — semua "M" hari ini tulisan tangan yang sama. Tulisan Mika.)',
      '(The note on my desk, the yellow note on the clock, the pink circles on the calendar — every "M" today is in the same handwriting. Mika\'s.)') },
    { who: 'mika', text: L('Kamu dari tadi memperhatikan tulisan tanganku, ya? ...Iya. Semua "M" itu aku.',
      "You've been studying my handwriting all day, haven't you? ...Yes. Every \"M\" was me."), expr: 'malu' },
    () => { unlock('tebakM'); return []; },
  ];
  if (gameState.mGuess === 'rara') return [
    { who: 'mika', text: L('Tadi Rara kirim pesan — katanya kamu sempat mengira dia yang menulis suratnya. Hihi... kasihan Rara.',
      'Rara texted me earlier — she said you thought she wrote the letters. Hehe... poor Rara.'), expr: 'senyum' },
  ];
  return [];
}

export function finalScript() {
  const found = MEMORY_IDS.filter(id => gameState.memories.includes(id));
  const dejaVu = isNewGamePlus() && DEJA_VU[getLastEnding()];
  const late = lateLine('EP');
  const react = reactionScript('labirin', gameState.labirinWon);
  react[0] = { ...react[0], clock: gameState.labirinWon ? 897 : 898 };
  return [
    ...react,
    ...(late ? [late] : []),
    ...(gameState.mazeBonus ? [
      { who: 'narasi', text: L('Kamu menyerahkan setangkai bunga yang kamu temukan di jalan buntu labirin.',
        'You hand her the flower you found at a dead end in the maze.') },
      { who: 'mika', text: L('Bunga dari jalan buntu? Hehe... jadi kamu sempat nyasar, ya. Makasih — aku simpan.',
        "A flower from a dead end? Hehe... so you did get lost. Thank you — I'll keep it."), expr: 'malu', ap: 3 },
    ] : []),
    gameState.rainy
      ? { who: 'narasi', text: L('Kamu duduk di samping Mika. Gerimis turun pelan; payung biru Mika terselip di sandaran bangku — cukup lebar untuk berdua.',
        "You sit down next to Mika. A light drizzle is falling; Mika's blue umbrella is tucked into the bench — just wide enough for two."), expr: 'senyum' }
      : { who: 'narasi', text: L('Kamu duduk di samping Mika. Langit sore berwarna jingga; sebentar lagi bel terakhir berbunyi.',
        'You sit down next to Mika. The afternoon sky glows orange; the last bell will ring soon.'), expr: 'senyum' },
    ...(gameState.oyenFollowed ? [
      { who: 'narasi', text: L('Di rumput dekat kaki bangku, Oyen meringkuk tidur. Rupanya ia mengikutimu sampai ke taman.',
        'In the grass by the bench, Oyen is curled up asleep. He followed you all the way to the garden.'), look: 'oyen' },
      { who: 'mika', text: L('Oyen ikut juga? Hihi... sekarang dia punya dua teman di bangku ini.', 'Oyen came too? Hehe... now he has two friends on this bench.'), expr: 'senang', look: 'mika' },
    ] : []),
    ...(found.length ? [
      { who: 'narasi', text: L('Kamu mengeluarkan barang-barang yang kamu temukan di kelas-kelas kosong.',
        'You take out the things you found in the empty rooms.') },
      ...found.map(memoryReaction),
      { who: 'mika', text: found.length === MEMORY_IDS.length
        ? L('Semuanya kamu temukan... Kamu benar-benar memperhatikan, ya.', 'You found all of them... You really were paying attention.')
        : L('Kamu menyimpan kenangan kita sebaik ini...', 'You kept our memories this carefully...'), expr: 'malu' },
    ] : []),
    ...quizScript(),
    ...mGuessLines(),
    { who: 'mika', text: L('Tempat ini... tempat aku biasa menunggu. Dari dulu.', 'This place... is where I always wait. I always have.'), expr: 'netral' },
    ...(dejaVu ? [dejaVu] : []),
    { who: 'mika', text: L('Cuking, kalau besok kita beda kelas... kamu masih mau ketemu aku?',
      'Cuking, if we end up in different classes tomorrow... will you still want to see me?'), expr: 'malu' },
    { key: true, choice: [
      { text: L('Tentu. Beda kelas bukan alasan buat menjauh.', 'Of course. Different classes are no reason to drift apart.'), ap: 10, tone: 'warm', flag: 'finalWarm', reply: [
        { who: 'mika', text: L('...Janji?', '...Promise?'), expr: 'kaget' },
        { who: 'cuking', text: L('Janji.', 'Promise.') },
      ] },
      { text: L('Aku... nggak tahu harus jawab apa.', "I... don't know what to say."), ap: 0, tone: 'neutral', reply: [
        { who: 'mika', text: L('Nggak apa-apa. Aku ngerti, kok.', "It's okay. I understand."), expr: 'sedih' },
      ] },
      { text: L('Aku sudah membaca suratmu. Aku... mulai ingat.', "I read your letter. I'm... starting to remember."), ap: 10, tone: 'warm', flag: 'secretRoute', secret: true,
        when: () => gameState.secretItemFound && gameState.affectionPoints >= RULES.SECRET_OPTION_MIN_AP,
        reply: [
          { who: 'narasi', text: L('Mika menoleh. Untuk sesaat, ia tampak hampir menangis.', 'Mika turns to you. For a moment, she looks close to tears.'), expr: 'sedih' },
          { who: 'mika', text: L('Kamu... benar-benar membacanya?', 'You... really read it?'), expr: 'kaget' },
        ] },
    ] },
  ];
}

// ── Epilog per ending ───────────────────────────────────────────
const BELL = { who: 'narasi', text: L('Bel terakhir berbunyi di kejauhan.', 'The last bell rings in the distance.'), sfx: 'bell', clock: 900 };

export const bestEndScript = () => [
  BELL,
  ...(gameState.rainy ? [{ who: 'narasi', text: L('Gerimis berhenti. Awan perlahan tersibak, dan langit senja muncul dari baliknya.',
    'The drizzle stops. The clouds slowly part, and the sunset sky appears behind them.'), fx: 'rainStop', look: 'sun' }] : []),
  { who: 'mika', text: L('Makasih, ya. Untuk hari ini. Untuk nggak menyerah.', 'Thank you. For today. For not giving up.'), expr: 'senyum' },
  { who: 'narasi', text: L('Mika menggenggam tanganmu.', 'Mika takes your hand.'), expr: 'malu', anim: 'holdHand', look: 'hands' },
  { who: 'mika', text: L('Pulang bareng, yuk.', "Let's walk home together."), expr: 'senang', look: 'mika' },
  { who: 'narasi', text: L('Kalian duduk sebentar lagi, memandangi matahari yang perlahan tenggelam.',
    'You stay a little longer, watching the sun slowly sink.'), fx: 'sunset', look: 'sun' },
];

export const bittersweetEndScript = [
  BELL,
  { who: 'mika', text: L('Banyak hal yang ingin aku katakan. Tapi... entahlah. Sulit.', "There's so much I want to say. But... I don't know. It's hard."), expr: 'sedih', fx: 'dusk' },
  { who: 'mika', text: L('Setidaknya hari ini kita punya kenangan baru. Itu sudah cukup.', "At least we made a new memory today. That's enough."), expr: 'senyum' },
];

// ── Info ending: layar ending & galeri ──────────────────────────
// hint = petunjuk yang tampil di galeri selama ending belum terbuka
export const ENDING_INFO = {
  BEST: {
    icon: '💖', title: 'Best End', color: '#ff79c6',
    msg: L('Hari terakhir itu kalian tutup dengan sebuah janji kecil.\nDi bawah langit senja, Mika menggenggam tanganmu.\n\n"Aku senang kamu ada di sini, Cuking.\nJangan pernah pergi jauh, ya."',
      'You closed that last day with a small promise.\nUnder the sunset sky, Mika held your hand.\n\n"I\'m glad you\'re here, Cuking.\nDon\'t ever go far away, okay?"'),
    blurb: L('Sebuah janji kecil di bawah langit senja.', 'A small promise under the sunset sky.'),
    hint: L('Jawab dengan hangat sampai akhir, dan kumpulkan cukup banyak poin afeksi.', 'Answer warmly until the end, and earn plenty of affection points.'),
  },
  A: {
    icon: '🌅', title: 'Bittersweet End', color: '#ffaa44',
    msg: L('Kalian menghabiskan hari terakhir bersama,\ntidak banyak yang terucap — tapi ada kehangatan yang tersisa.\n\n"Setidaknya... ada kenangan yang tak akan terlupakan."',
      'You spent the last day together.\nNot much was said — but some warmth remained.\n\n"At least... there\'s a memory we\'ll never forget."'),
    blurb: L('Tidak banyak yang terucap, tapi ada kehangatan yang tersisa.', 'Not much was said, but some warmth remained.'),
    hint: L('Sampai ke taman, tapi biarkan pertanyaan terakhir Mika menggantung.', "Reach the garden, but leave Mika's last question hanging."),
  },
  B: {
    icon: '😔', title: 'Bad End', color: '#ff5555',
    msg: L('Kamu terlalu sibuk menjaga jarak,\nsampai tidak sadar Mika sedang mengulurkan tangan.\n\n"Mungkin... di lain waktu."',
      'You were so busy keeping your distance\nthat you never noticed Mika reaching out.\n\n"Maybe... some other time."'),
    blurb: L('Mika pergi sebelum kamu sempat menjawab.', 'Mika left before you could answer.'),
    hint: L('Apa jadinya kalau kamu terus bersikap dingin pada Mika?', 'What happens if you keep being cold to Mika?'),
  },
  S: {
    icon: '✨', title: 'Secret End', color: '#bd93f9',
    msg: L('Surat itu bukan sekadar pesan biasa...\nMika dan kamu sudah pernah bertemu —\ndi balik layar yang menyala setiap malam.\n\n"Aku selalu tahu kamu akan kembali, Cuking."',
      'That letter was no ordinary message...\nYou and Mika had met before —\nbehind the screen that lights up every night.\n\n"I always knew you\'d come back, Cuking."'),
    blurb: L('Rahasia di balik layar yang menyala setiap malam.', 'The secret behind the screen that lights up every night.'),
    hint: L('Ada pintu di lorong yang memancarkan cahaya merah muda...', 'One of the hallway doors glows a soft pink...'),
  },
};

// ── Fragmen surat: satu potong per ending; keempatnya membuka True End ──
export const FRAGMENTS = {
  BEST: { n: 1, text: L('Cuking, kalau kamu membaca ini, berarti hari terakhir datang lagi.',
    'Cuking, if you are reading this, the last day has come again.') },
  A:    { n: 2, text: L('Aku sudah menulis surat ini berkali-kali. Setiap bel jam tiga berbunyi, semuanya mulai dari awal — dan setiap kali, kamu kembali.',
    "I've written this letter so many times. Every time the three o'clock bell rings, everything starts over — and every time, you come back.") },
  B:    { n: 3, text: L('Kadang kamu hangat, kadang kamu diam, kadang kamu pergi duluan. Aku nggak pernah marah. Aku cuma senang kamu datang.',
    "Sometimes you're warm, sometimes you're quiet, sometimes you leave first. I was never angry. I was just glad you came.") },
  S:    { n: 4, text: L('Kalau suatu hari kamu ingat semuanya, kamu boleh memilih: tetap di sini bersamaku, atau melepaskan hari ini. Apa pun pilihanmu — terima kasih. — M',
    'If one day you remember everything, you may choose: stay here with me, or let this day go. Whatever you choose — thank you. — M') },
};
export const FRAGMENT_ORDER = Object.keys(FRAGMENTS).sort((a, b) => FRAGMENTS[a].n - FRAGMENTS[b].n);

export const TRUE_END_INFO = {
  tetap: {
    icon: '🕰️', title: L('True End — Tetap di Sini', 'True End — Stay Here'), color: '#f1c27d',
    msg: L('Kamu memilih tinggal.\nBel jam tiga tidak pernah selesai berdentang,\ndan Mika selalu menunggu di bangku yang sama.\n\n"Sampai jumpa lagi, Cuking — di hari terakhir kita."',
      'You chose to stay.\nThe three o\'clock bell never finishes ringing,\nand Mika always waits on the same bench.\n\n"See you again, Cuking — on our last day."'),
    blurb: L('Hari terakhir yang tidak pernah berakhir.', 'A last day that never ends.'),
  },
  lepas: {
    icon: '🕊️', title: L('True End — Lepaskan', 'True End — Let Go'), color: '#8be9fd',
    msg: L('Kamu melepaskan hari terakhir itu.\nBel berdentang sampai habis, jam-jam kembali berdetak,\ndan untuk pertama kalinya, besok benar-benar datang.\n\n"Terima kasih sudah selalu kembali. Sekarang... pergilah."',
      'You let that last day go.\nThe bell rings to its end, the clocks tick again,\nand for the first time, tomorrow truly comes.\n\n"Thank you for always coming back. Now... go."'),
    blurb: L('Besok akhirnya datang.', 'Tomorrow finally comes.'),
  },
};

/** True End: Mika mengungkap semuanya, lalu pilihan terakhir. */
export function trueEndScript() {
  return [
    { who: 'narasi', text: L('Bel terakhir berbunyi — lalu berhenti di tengah dentangnya. Daun yang jatuh tertahan di udara.',
      'The last bell rings — then stops mid-chime. A falling leaf hangs still in the air.'), sfx: 'bell', clock: 900, fx: 'glitch' },
    { who: 'mika', text: L('Kamu sudah mengumpulkan semuanya, ya. Keempat potongan surat itu.', 'You collected all of them, didn\'t you. All four pieces of that letter.'), expr: 'senyum' },
    { who: 'narasi', text: L('Kamu menyusun keempat potongan di pangkuanmu. Untuk pertama kalinya, suratnya utuh.',
      'You lay the four pieces on your lap. For the first time, the letter is whole.'), sfx: 'paper' },
    ...FRAGMENT_ORDER.map(id => ({ who: 'surat', text: `"${FRAGMENTS[id].text}"` })),
    { who: 'mika', text: L('Setiap kali bel itu berbunyi, hari ini mulai lagi. Kelas yang sama, catatan yang sama... aku yang sama.',
      'Every time that bell rings, today starts again. The same classroom, the same note... the same me.'), expr: 'sedih' },
    ...(gameState.suspectRara ? [{ who: 'mika', text: L('Dan bukan Rara, ya. Hehe — maaf sudah bikin kamu curiga sama dia.',
      "And it wasn't Rara. Hehe — sorry for making you suspect her."), expr: 'malu' }] : []),
    { who: 'mika', text: L('"M" itu aku, Cuking. Dari awal.', '"M" was me, Cuking. From the very start.'), expr: 'malu' },
    { who: 'mika', text: L('Sekarang kamu boleh memilih. Kamu bisa tetap di sini — hari ini akan terus berulang, dan aku akan selalu menunggu di bangku ini.',
      "Now you get to choose. You can stay here — today will keep repeating, and I'll always be waiting on this bench."), expr: 'netral' },
    { who: 'mika', text: L('Atau... kamu bisa melepaskanku. Hari ini akhirnya selesai, dan kita berdua boleh melangkah ke besok.',
      'Or... you can let me go. Today finally ends, and we can both step into tomorrow.'), expr: 'sedih' },
    { key: true, choice: [
      { text: L('Tetap di sini.', 'Stay here.'), ap: 0, tone: 'true', flag: 'trueStay', reply: [
        { who: 'mika', text: L('...Kamu yakin? Kalau begitu — sampai jumpa lagi, di hari terakhir yang sama.',
          '...Are you sure? Then — see you again, on the same last day.'), expr: 'malu' },
        { who: 'narasi', text: L('Mika menyandarkan kepalanya di bahumu. Jam di menara sekolah tetap menunjuk pukul tiga.',
          'Mika rests her head on your shoulder. The school tower clock stays fixed at three.'), fx: 'dusk' },
      ] },
      { text: L('Lepaskan.', 'Let go.'), ap: 0, tone: 'true', flag: 'trueRelease', reply: [
        { who: 'mika', text: L('Makasih, Cuking. Sudah menemaniku sejauh ini.', 'Thank you, Cuking. For staying with me this far.'), expr: 'senyum' },
        { who: 'mika', text: L('Besok... jangan lupa aku, ya.', "Tomorrow... don't forget me, okay?"), expr: 'senang' },
        { who: 'narasi', text: L('Angin berembus. Bel berdentang sekali lagi — kali ini sampai selesai.',
          'The wind picks up. The bell rings once more — and this time, it finishes.'), sfx: 'bell', fx: 'sunset', look: 'sun' },
      ] },
    ] },
  ];
}

export const secretEndScript = [
  { who: 'mika', text: L('Berarti kamu sudah tahu. Tentang kita. Tentang sebelumnya.', 'So you know now. About us. About before.'), expr: 'sedih' },
  { ...BELL, expr: 'kaget' },
  { who: 'mika', text: L('Setiap malam layar itu menyala, dan setiap malam aku berharap kamu ingat.',
    'Every night that screen lights up, and every night I hope you remember.'), expr: 'sedih', fx: 'glitch' },
  { who: 'mika', text: L('Aku nggak tahu cara menjelaskannya dengan kata-kata biasa.', "I don't know how to explain it with ordinary words."), expr: 'malu' },
  { who: 'mika', text: L('Kamu yang ada di balik layar itu... iya, kamu.', 'You, on the other side of that screen... yes, you.'), expr: 'senyum', fx: 'glitch' },
  { who: 'mika', text: L('Yang penting... kamu ada di sini. Lagi. Dan itu sudah lebih dari cukup.', "What matters is... you're here. Again. And that's more than enough."), expr: 'senyum' },
];
