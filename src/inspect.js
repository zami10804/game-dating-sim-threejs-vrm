// src/inspect.js — Memeriksa benda dari dekat & petunjuk gembok di dunia
// ─────────────────────────────────────────────────────────────────────────────
// Benda yang bisa diperiksa (tekan E sambil menatapnya):
//   • Mading lorong     — foto "Kemah XI · April 2026"            → petunjuk BULAN (4)
//   • Kalender kelas    — dibalik Mika ke April: minggu ke-1 &
//                         tanggal 8 dilingkari                       → petunjuk MINGGU (1) & HARI (8)
//   • Jam dinding lorong — catatan tempel "jam 2 ♡ — M"             → petunjuk JAM (2)
//   • Loker Mika        — gantungan kucingnya hilang (kenangan)
//   • Jendela           — kamera memperbesar ke luar jendela / ke dalam kelas sebelah
//   • Jendela lorong ke XI-C — papan rapat OSIS "Kemah XI — April"   → petunjuk BULAN (cadangan)
//   • Bangku lorong     — duduk sebentar (waktu cerita berjalan 2 menit)
//   • Pintu toilet & gudang, papan OSIS, wastafel — renungan singkat
// Petunjuk yang ditemukan masuk ke gameState.clues → tampil di layar gembok
// dan Buku Harian.
import * as THREE from 'three';

import { scene, camera } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { session } from './session.js';
import { CLASSROOM_SIZE, WALL_THICKNESS, CORRIDOR } from './environment.js';
import { WINDOWS as WINDOW_PLAN, LOCKED_DOORS, osisFlipchartWorld } from './floorplan.js';
import { corkboardTexture, calendarTexture, stickyNoteTexture } from './textures.js';
import { showToast } from './ui.js';
import { TOUCH } from './device.js';
import { sfxPaper, sfxPurr, sfxMeow } from './audio.js';
import {
  playerGroup, player, teleport, dist2D, EYE_HEIGHT, SEATED_EYE_HEIGHT, setFovOverride,
  controls, isPointerLocked, maybeResumeLock,
} from './player.js';
import { cukingSit, cukingStand } from './cuking.js';
import { CAT_SPOTS, catState, petCat, petSpot, petDone, catPetSpot, catTerasPetSpot } from './kucing.js';
import { handAction } from './hands.js';
import { chatterEvent } from './chatter.js';
import { getMikaPosition } from './npc.js';
import { L } from './i18n.js';
import { unlock } from './achievements.js';
import { getPlayCount } from './save.js';

const HALF_W = CLASSROOM_SIZE.width / 2;
const HALF_D = CLASSROOM_SIZE.depth / 2;
const LEFT_FACE  = CORRIDOR.centerX - CORRIDOR.halfWidth + WALL_THICKNESS / 2; // -5.825
const RIGHT_FACE = CORRIDOR.centerX + CORRIDOR.halfWidth - WALL_THICKNESS / 2; // -1.775
const HAND = '"Segoe Print", "Comic Sans MS", cursive';

export const CLUE_LABEL = {
  bulan:  L('Bulan — April (4)', 'Month — April (4)'),
  minggu: L('Minggu — ke-1', 'Week — 1'),
  hari:   L('Hari — tanggal 8', 'Day — the 8th'),
  jam:    L('Jam — jam 2', "Hour — 2 o'clock"),
};

// ═══════════════════════════════════════════════════════════════
// PROP 3D BARU: kalender kelas & catatan tempel di jam lorong
// ═══════════════════════════════════════════════════════════════
const CAL_POS = new THREE.Vector3(-HALF_W + WALL_THICKNESS / 2 + 0.012, 1.55, -HALF_D + 2.4);
{
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6),
    new THREE.MeshStandardMaterial({ map: calendarTexture(), roughness: 0.92 }));
  cal.position.copy(CAL_POS);
  cal.rotation.y = Math.PI / 2;
  cal.name = 'kalender';
  scene.add(cal);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.4 }));
  nail.position.copy(CAL_POS).add(new THREE.Vector3(0.01, 0.31, 0));
  scene.add(nail);
}
// Jam lorong ada di dinding kanan z = 9.6, tinggi 2.45 (environment.js)
const STICKY_POS = new THREE.Vector3(RIGHT_FACE - 0.012, 2.17, 9.62);
{
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({
    map: stickyNoteTexture(), roughness: 0.9, emissive: 0xfff1b0, emissiveIntensity: 0.05,
  }));
  note.position.copy(STICKY_POS);
  note.rotation.set(0, -Math.PI / 2, 0.12);
  note.name = 'sticky-jam';
  scene.add(note);
}

// ═══════════════════════════════════════════════════════════════
// GAMBAR CLOSE-UP
// ═══════════════════════════════════════════════════════════════
function drawImageFit(c, img, w, h, pad = 12) {
  const s = Math.min((w - pad * 2) / img.width, (h - pad * 2) / img.height);
  const iw = img.width * s, ih = img.height * s;
  c.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}
function wallBg(c, w, h, col = '#cfc6b4') {
  c.fillStyle = col; c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

const DRAW = {
  mading(c, w, h) {
    wallBg(c, w, h, '#bfb6a3');
    drawImageFit(c, corkboardTexture().image, w, h);
    // Sorot foto polaroid
    c.strokeStyle = 'rgba(255,121,198,.9)'; c.lineWidth = 3; c.setLineDash([8, 6]);
    c.beginPath(); c.ellipse(w * 0.71, h * 0.74, 82, 78, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  },
  kalender(c, w, h) {
    wallBg(c, w, h);
    drawImageFit(c, calendarTexture().image, w, h, 8);
  },
  jam(c, w, h) {
    wallBg(c, w, h, '#d7d0c2');
    // Jam dinding
    const cx = w / 2, cy = 150, R = 110;
    c.fillStyle = '#2b2b33'; c.beginPath(); c.arc(cx, cy, R + 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#efe9dc'; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2b2b33'; c.font = 'bold 22px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2 - Math.PI / 2; c.fillText(String(i), cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); }
    c.strokeStyle = '#2b2b33'; c.lineCap = 'round';
    c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(-Math.PI / 2 + 0.2) * 55, cy + Math.sin(-Math.PI / 2 + 0.2) * 55); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(Math.PI * 1.2) * 82, cy + Math.sin(Math.PI * 1.2) * 82); c.stroke();
    c.textBaseline = 'alphabetic';
    // Catatan tempel di bawahnya
    c.save(); c.translate(cx + 10, cy + R + 92); c.rotate(0.1);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-76, -72, 156, 156);
    c.drawImage(stickyNoteTexture().image, -80, -80, 156, 156);
    c.restore();
  },
  loker(c, w, h) {
    c.fillStyle = '#26384f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b2738'; c.fillRect(w * 0.18, 20, w * 0.64, h - 40);
    // Rak & buku
    c.fillStyle = '#8b9bb0'; c.fillRect(w * 0.18, h * 0.42, w * 0.64, 8);
    const cols = ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22'];
    let x = w * 0.2;
    for (let i = 0; i < 9; i++) { const bw = 18 + (i * 7) % 14; c.fillStyle = cols[i % cols.length]; c.fillRect(x, h * 0.42 - 90 + (i % 3) * 6, bw, 90 - (i % 3) * 6); x += bw + 2; }
    // Kait gantungan (kosong)
    c.strokeStyle = '#c9ccd2'; c.lineWidth = 4; c.beginPath(); c.arc(w * 0.66, h * 0.52, 10, Math.PI, Math.PI * 2.6); c.stroke();
    // Stiker kucing
    c.fillStyle = '#ff9ac8'; c.beginPath(); c.arc(w * 0.3, h * 0.6, 26, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(w * 0.3 - 24, h * 0.6 - 10); c.lineTo(w * 0.3 - 16, h * 0.6 - 38); c.lineTo(w * 0.3 - 4, h * 0.6 - 22); c.fill();
    c.beginPath(); c.moveTo(w * 0.3 + 24, h * 0.6 - 10); c.lineTo(w * 0.3 + 16, h * 0.6 - 38); c.lineTo(w * 0.3 + 4, h * 0.6 - 22); c.fill();
    c.fillStyle = '#3a2f55'; c.fillRect(w * 0.3 - 10, h * 0.6 - 4, 4, 4); c.fillRect(w * 0.3 + 6, h * 0.6 - 4, 4, 4);
    // Kertas kecil
    c.save(); c.translate(w * 0.62, h * 0.72); c.rotate(-0.05);
    c.fillStyle = '#e8dcc4'; c.fillRect(-90, -38, 190, 84);
    c.fillStyle = '#3a2f55'; c.font = `17px ${HAND}`; c.textAlign = 'center';
    c.fillText(L('gantungan kucingku', 'my cat keychain'), 5, -8);
    c.fillText(L('hilang :(  — M', 'is gone :(  — M'), 5, 20);
    c.restore();
    c.fillStyle = '#9fb3c9'; c.font = 'bold 16px "Segoe UI", sans-serif'; c.textAlign = 'center';
    c.fillText(L('LOKER XI-B · No. 14 — MIKA', 'LOCKER XI-B · No. 14 — MIKA'), w / 2, h - 30);
  },
};

// ═══════════════════════════════════════════════════════════════
// DAFTAR BENDA
// ═══════════════════════════════════════════════════════════════
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const INDOOR = [GAME_STATES.EKSPLORASI_1, GAME_STATES.EKSPLORASI_2, GAME_STATES.EKSPLORASI_3, GAME_STATES.JALAN_JALAN];

const ITEMS = [
  {
    id: 'mading', kind: 'view', at: { x: LEFT_FACE + 0.85, z: 14.0 }, look: V(LEFT_FACE, 1.6, 14.0), r: 1.7, face: 0.5,
    label: L('Lihat Mading', 'Look at the Notice Board'), title: L('Mading Sekolah', 'School Notice Board'),
    clues: ['bulan'],
    text: L('(Foto kemah kelas XI... "April 2026". Itu bulan aku pertama kali ngobrol sama Mika — bulan ke-4.)',
      '(The Year XI camp photo... "April 2026". That\'s the month I first talked to Mika — month 4.)'),
  },
  {
    id: 'kalender', kind: 'view', at: { x: CAL_POS.x + 0.75, z: CAL_POS.z }, look: CAL_POS, r: 1.45, face: 0.55,
    label: L('Periksa Kalender', 'Check the Calendar'), title: L('Kalender Kelas XI-B', 'Class XI-B Calendar'),
    clues: ['minggu', 'hari'],
    text: L('(Kok dibalik ke April? Ada coretan tangan Mika: minggu ke-1 distabilo — "engklek!" — dan tanggal 8 dilingkari, "SOS sampai sore".)',
      '(Why is it flipped back to April? Mika\'s handwriting: week 1 highlighted — "hopscotch!" — and the 8th circled, "SOS till evening".)'),
  },
  {
    id: 'jam', kind: 'view', at: { x: RIGHT_FACE - 0.7, z: STICKY_POS.z }, look: STICKY_POS, r: 1.6, face: 0.6,
    label: L('Periksa Jam Dinding', 'Check the Wall Clock'), title: L('Jam Dinding Lorong', 'Hallway Clock'),
    clues: ['jam'],
    text: L('(Ada catatan tempel di bawah jam: "jam 2 ♡ — M". Jam 2 siang... waktu aku nyasar ke kelasnya.)',
      '(A sticky note under the clock: "2 o\'clock ♡ — M". 2 in the afternoon... when I wandered into her classroom.)'),
    // New Game+: jam berhenti di 15.00 (lihat setClocksStopped di scenery.js)
    extra: () => (getPlayCount() > 0
      ? L('(...Tunggu. Jarumnya diam di jam tiga tepat. Semua jam di sekolah ini berhenti di jam tiga — seperti hari ini sudah pernah selesai.)',
        '(...Wait. The hands are frozen at exactly three. Every clock in this school stopped at three — as if today has already ended before.)')
      : ''),
  },
  {
    id: 'loker', kind: 'view', at: { x: LEFT_FACE + 1.0, z: 11.0 }, look: V(LEFT_FACE + 0.42, 1.2, 11.0), r: 1.35, face: 0.55,
    label: L('Lihat Loker Mika', "Look at Mika's Locker"), title: L('Loker Mika', "Mika's Locker"),
    text: L('(Pintu loker Mika sedikit terbuka. Kait gantungannya kosong — gantungan kucing yang kumenangkan di pasar malam...)',
      '(Mika\'s locker is slightly open. The keychain hook is empty — the cat keychain I won at the night market...)'),
    extra: () => (gameState.memories.includes('gantungan')
      ? L('(Untung aku sudah menemukannya. Nanti kukembalikan.)', "(Good thing I found it. I'll give it back later.)")
      : L('(Mungkin tertinggal di salah satu kelas kosong?)', '(Maybe it was left in one of the empty classrooms?)')),
  },
  {
    id: 'bangku', kind: 'sit', at: { x: LEFT_FACE + 0.85, z: 35.9 }, look: V(LEFT_FACE + 0.24, 0.45, 35.9), r: 1.3, face: 0.35,
    seat: { x: LEFT_FACE + 0.3, z: 35.9 }, view: V(RIGHT_FACE, 1.35, 35.6),
    label: L('Duduk Sebentar', 'Sit for a While'), title: L('Bangku Lorong', 'Hallway Bench'),
    text: L('(Bangku ini... Mika sering duduk di sini menungguku selesai piket. Lorongnya sepi sekali sore ini.)',
      '(This bench... Mika often sat here waiting for me to finish cleaning duty. The hallway is so quiet this afternoon.)'),
  },
  ...LOCKED_DOORS.map(d => ({
    id: `pintu-${d.id}`, kind: 'note', at: { x: LEFT_FACE + 0.9, z: d.z }, look: V(LEFT_FACE, 1.3, d.z), r: 1.3, face: 0.6,
    label: L('Coba Buka Pintu', 'Try the Door'), title: d.id === 'toilet' ? L('Toilet', 'Restroom') : L('Gudang', 'Storeroom'),
    text: d.id === 'toilet'
      ? L('(Toilet siswa. Dikunci penjaga sekolah tiap jam pulang — katanya biar nggak ada yang bolos di dalam.)',
        '(The student restroom. The caretaker locks it every afternoon — so nobody skips class in there, he says.)')
      : L('(Gudang. Terkunci rapat. Di dalamnya cuma meja patah dan matras senam berdebu.)',
        '(The storeroom. Locked tight. Nothing in there but broken desks and dusty gym mats.)'),
  })),
  {
    id: 'osis', kind: 'note', at: { x: RIGHT_FACE - 0.85, z: 17.3 }, look: V(RIGHT_FACE, 1.6, 17.3), r: 1.4, face: 0.6,
    label: L('Baca Papan OSIS', 'Read the Council Board'), title: L('Papan OSIS', 'Student Council Board'),
    text: L('(Rapat OSIS Kamis jam dua, di XI-C. Pantas lampu kelas itu masih menyala.)',
      "(Student council meeting, Thursday at two, in XI-C. That's why that room's lights are still on.)"),
  },
  {
    id: 'kucing', kind: 'pet', at: catPetSpot(), look: V(CAT_SPOTS.lorong.x, 0.15, CAT_SPOTS.lorong.z),
    r: 1.4, face: 0.45, when: () => catState().spot === 'lorong',
    label: L('Elus Kucing', 'Pet the Cat'), title: 'Oyen',
    text: L('(Oyen, kucing oranye yang entah punya siapa — tiap sore tidur di lorong ini. Dia mendengkur waktu kuelus... hangat.)',
      "(Oyen, the orange cat nobody quite owns — he naps in this hallway every afternoon. He purrs when I pet him... warm.)"),
    onOpen() { petCat(); sfxMeow(); setTimeout(() => sfxPurr(2.2), 450); unlock('kucing'); },
    onClose() {
      const mp = getMikaPosition();
      if (mp && dist2D(mp.x, mp.z) < 5) setTimeout(() => chatterEvent('petCat'), 400);
    },
  },
  {
    // Jalan-jalan Sore: Oyen tidur di bangku teras — dielus dari sisi luar bangku
    id: 'kucing-teras', kind: 'pet', at: catTerasPetSpot(), look: V(CAT_SPOTS.teras.x, CAT_SPOTS.teras.y + 0.12, CAT_SPOTS.teras.z),
    r: 1.3, face: 0.45, when: () => catState().spot === 'teras' && gameState.current === GAME_STATES.JALAN_JALAN,
    label: L('Elus Kucing', 'Pet the Cat'), title: 'Oyen',
    text: L('(Oyen menggeliat di bangku teras, lalu mendengkur waktu kuelus. Sekolah sesepi ini, cuma dia yang menemaniku jalan-jalan.)',
      "(Oyen stretches on the veranda bench, then purrs as I pet him. With the school this quiet, he's my only company on this walk.)"),
    onOpen() { petCat(); sfxMeow(); setTimeout(() => sfxPurr(2.2), 450); unlock('kucing'); },
  },
  {
    id: 'wastafel', kind: 'note', at: { x: LEFT_FACE + 0.95, z: 41.3 }, look: V(LEFT_FACE + 0.2, 1.2, 41.3), r: 1.3, face: 0.6,
    label: L('Lihat Cermin', 'Look in the Mirror'), title: L('Wastafel', 'Washbasin'),
    text: L('(Wajahku di cermin kelihatan gugup. Ayo, Cuking... cuma surat, kan?)',
      '(My face in the mirror looks nervous. Come on, Cuking... it\'s just a letter, right?)'),
  },
];

// Jendela: kamera memperbesar ke apa yang BENAR-BENAR ada di balik jendela itu.
// Daftar jendela & "apa yang terlihat" berasal dari denah (floorplan.js), jadi renungan
// Cuking cocok dengan pemandangannya: lapangan dari XI-B, halaman tengah dari lorong,
// kebun di sisi barat, atau isi kelas sebelah lewat jendela dalam lorong.
// Kunci: "ruang>pemandangan" (khusus) atau "pemandangan" (umum); beberapa varian bergiliran
const VIEW_THOUGHTS = {
  lapangan: [
    L('(Lapangan basket kosong, bendera Merah Putih berkibar pelan. Tahun depan kami sudah kelas XII...)', "(The basketball court is empty, the flag flutters slowly. Next year we'll be seniors...)"),
    L('(Langit sore di atas lapangan mulai menguning. Sebentar lagi bel terakhir.)', '(The afternoon sky over the field is turning gold. The last bell is coming soon.)'),
    L('(Di lapangan itu upacara tiap Senin. Mika selalu berdiri dua barisan di depanku — dekat gedung kelas X itu.)', '(Every Monday assembly happens on that field. Mika always stood two rows ahead of me — near that grade-ten building.)'),
  ],
  'XI-B>lapangan': [
    L('(Di balik teras, lapangan basket kosong. Bangku teras itu tempat Mika menunggu hujan reda.)', '(Past the veranda, the empty basketball court. That veranda bench is where Mika waits out the rain.)'),
    L('(Teras sepi. Dari sini bendera Merah Putih kelihatan berkibar pelan di ujung lapangan.)', '(The veranda is empty. From here the flag flutters slowly at the far end of the field.)'),
    L('(Di lapangan itu upacara tiap Senin. Mika selalu berdiri dua barisan di depanku.)', '(Every Monday assembly happens on that field. Mika always stood two rows ahead of me.)'),
  ],
  kebun: [
    L('(Kebun sekolah. Pohon mangga itu katanya ditanam angkatan pertama.)', '(The school garden. They say the first graduating class planted that mango tree.)'),
    L('(Bedeng sayur kelas XI. Kangkung kami kalah subur dari punya kelas X...)', "(Year XI's vegetable beds. Our water spinach is losing to the grade tens'...)"),
  ],
  parkir: [
    L('(Parkiran sepeda hampir kosong, tinggal dua mobil guru. Semua orang sudah pulang.)', '(The bike shed is almost empty, just two teachers\' cars left. Everyone has gone home.)'),
    L('(Atap parkiran itu bocor di ujung. Tiap hujan, sepeda paling ujung selalu basah.)', '(The bike shed roof leaks at one end. Whenever it rains, the last bike always gets soaked.)'),
  ],
  'taman-timur': [L('(Halaman rumput, dan gedung kelas X di seberangnya. Rasanya waktu berjalan lambat hari ini.)', '(A lawn, and the grade-ten building beyond it. Time feels slow today.)')],
  belakang: [L('(Tandon air sekolah. Dulu kami pernah taruhan siapa berani memanjatnya.)', '(The school water tower. We once bet on who would dare to climb it.)')],
  depan: [L('(Gerbang sekolah masih terbuka. Pak satpam pasti sedang ngopi di posnya.)', '(The school gate is still open. The guard must be having coffee in his booth.)')],
};
const ROOM_THOUGHTS = {
  'XI-C>lain': L('(Kelas XI-C. Lampunya masih menyala, tas anggota OSIS masih di bangku — rapatnya belum bubar.)', "(Class XI-C. The lights are still on, the council members' bags still on the desks — the meeting isn't over.)"),
  'XI-A': L('(Kelas XI-A. Lampunya masih menyala — piket mereka belum selesai, tasnya masih di bangku.)', "(Class XI-A. The lights are still on — their cleaning crew isn't done, bags still on the desks.)"),
  'XI-C': L('(Rapat OSIS di XI-C. Di flipchart-nya tertulis besar-besar: "Evaluasi KEMAH XI — APRIL", dilingkari merah. April... bulan ke-4.)',
    '(A council meeting in XI-C. On the flip chart, in big letters: "Review: YEAR XI CAMP — APRIL", circled in red. April... month 4.)'),
  'XI-D': L('(Kelas XI-D... kosong. Tapi entah kenapa rasanya ada yang menunggu di dalam sana.)', '(Class XI-D... empty. And yet it feels like something is waiting in there.)'),
};
const roomThought = (room) => ROOM_THOUGHTS[`${room}>lain`] || ROOM_THOUGHTS[room]
  || L(`(Dari sini kelihatan isi kelas ${room}: bangku-bangku kosong, papan tulis masih penuh tulisan.)`, `(I can see into ${room}: empty desks, the whiteboard still full of writing.)`);
// Flipchart rapat OSIS di XI-C menghadap jendela lorong terdekat → petunjuk BULAN (cadangan mading)
const FLIPCHART = osisFlipchartWorld();
const ROOM_CLUES = { 'XI-C': ['bulan'] };
const _seen = {};
// Jendela dalam di sisi kelas (menghadap lorong) tidak diberi titik periksa — cukup dari lorong
WINDOW_PLAN.filter(w => w.room !== 'kantin' && !(w.kind === 'interior' && w.room !== 'lorong')).forEach((wn, i) => {
  const interior = wn.kind === 'interior';
  const key = VIEW_THOUGHTS[`${wn.room}>${wn.sees}`] ? `${wn.room}>${wn.sees}` : wn.sees;
  const list = interior ? null : (VIEW_THOUGHTS[key] || VIEW_THOUGHTS.lapangan);
  const k = _seen[key] = (_seen[key] ?? -1) + 1;
  const clueRoom = interior && ROOM_CLUES[wn.sees] && Math.abs(wn.c.z - FLIPCHART.z) < 1 ? ROOM_CLUES[wn.sees] : null;
  ITEMS.push({
    id: `jendela-${i}`, kind: 'zoom', window: wn.id, sees: wn.sees,
    at: { x: wn.c.x - wn.n.x * 0.9, z: wn.c.z - wn.n.z * 0.9 }, look: wn.c, r: 1.25, face: 0.7,
    ...(clueRoom ? { clues: clueRoom } : {}),
    zoomTo: clueRoom ? FLIPCHART.clone()
      : interior ? wn.c.clone().addScaledVector(wn.n, 7).setY(1.1) : wn.c.clone().addScaledVector(wn.n, 30).setY(4),
    label: interior ? L('Intip ke Dalam Kelas', 'Peek into the Classroom') : L('Lihat ke Luar Jendela', 'Look Out the Window'),
    title: L('Jendela', 'Window'),
    text: clueRoom ? ROOM_THOUGHTS['XI-C'] : interior ? roomThought(wn.sees) : list[k % list.length],
    // Babak 1: Oyen tidur di bangku teras tepat di luar jendela ini
    ...(wn.room === 'XI-B' && Math.abs(wn.c.z - CAT_SPOTS.teras.z) < 1.2 ? {
      extra: () => (catState().spot === 'teras'
        ? L('(Oyen, si kucing oranye, tidur melingkar di bangku teras. Enak sekali hidupnya.)', '(Oyen, the orange cat, is curled up asleep on the veranda bench. What a life.)') : ''),
    } : {}),
  });
});

// ═══════════════════════════════════════════════════════════════
// PENCARIAN
// ═══════════════════════════════════════════════════════════════
const _dir = new THREE.Vector3();
const _to = new THREE.Vector3();

/** Benda yang bisa diperiksa: dekat & sedang ditatap (atau null). */
export function findInspectable() {
  if (!INDOOR.includes(gameState.current)) return null;
  camera.getWorldDirection(_dir);
  let best = null, bestScore = -1;
  for (const it of ITEMS) {
    const d = dist2D(it.at.x, it.at.z);
    if (d > it.r) continue;
    if (it.when && !it.when()) continue;
    _to.copy(it.look).sub(camera.position).normalize();
    const dot = _to.dot(_dir);
    if (dot < it.face) continue;
    const score = dot - d * 0.1;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best && { id: 'inspect', label: best.label, item: best };
}

// ═══════════════════════════════════════════════════════════════
// PANEL CLOSE-UP
// ═══════════════════════════════════════════════════════════════
const css = document.createElement('style');
css.textContent = `
  #inspect-ui { position: fixed; inset: 0; z-index: 180; display: flex; align-items: center; justify-content: center;
    background: rgba(6,6,14,.62); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); animation: insIn .25s ease; }
  #inspect-ui.hidden { display: none; }
  @keyframes insIn { from { opacity: 0; } to { opacity: 1; } }
  #inspect-ui .ins-box { width: min(680px, calc(100vw - 24px)); border-radius: 16px; overflow: hidden;
    background: linear-gradient(180deg, rgba(26,22,40,.98), rgba(14,12,24,.98)); border: 1px solid rgba(255,255,255,.1);
    box-shadow: 0 24px 70px rgba(0,0,0,.6); color: #ece8f6; font-family: 'Segoe UI', system-ui, sans-serif; }
  #inspect-ui canvas { display: block; width: 100%; height: auto; background: #111; }
  #inspect-ui .ins-body { padding: 14px 20px 16px; }
  #inspect-ui .ins-t { font-weight: 700; color: #ff9ad5; letter-spacing: .4px; margin-bottom: 6px; }
  #inspect-ui .ins-c { color: #d8d3ea; line-height: 1.55; font-size: .95rem; font-style: italic; }
  #inspect-ui .ins-clue { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; }
  #inspect-ui .ins-clue span { font-size: .78rem; font-weight: 700; padding: 4px 10px; border-radius: 99px;
    background: rgba(255,215,106,.12); color: #ffd76a; border: 1px solid rgba(255,215,106,.35); }
  #inspect-ui .ins-foot { display: flex; justify-content: flex-end; margin-top: 12px; }
  #inspect-ui .ins-close { font: inherit; font-weight: 700; cursor: pointer; padding: 9px 20px; border-radius: 99px; border: 0;
    background: linear-gradient(135deg, #ff79c6, #bd93f9); color: #170b1b; }
  #inspect-cap { position: fixed; left: 50%; bottom: 9%; transform: translateX(-50%); z-index: 170; max-width: min(640px, 92vw);
    padding: 12px 20px; border-radius: 14px; background: rgba(10,10,20,.72); color: #efe9f8; font: italic .98rem/1.5 'Segoe UI', sans-serif;
    border: 1px solid rgba(255,255,255,.12); text-align: center; animation: insIn .3s ease; }
  #inspect-cap.hidden { display: none; }
  #inspect-cap small { display: block; font-style: normal; opacity: .6; margin-top: 6px; font-size: .74rem; letter-spacing: .5px; }
  body.txt-besar #inspect-ui .ins-c, body.txt-besar #inspect-cap { font-size: 1.12rem; }
  body.txt-sangat #inspect-ui .ins-c, body.txt-sangat #inspect-cap { font-size: 1.3rem; }
  body.hi-contrast #inspect-ui .ins-box, body.hi-contrast #inspect-cap { background: #000; border: 2px solid #fff; }
  body.hi-contrast #inspect-ui .ins-c, body.hi-contrast #inspect-cap { color: #fff; }
`;
document.head.appendChild(css);

const ui = document.createElement('div');
ui.id = 'inspect-ui';
ui.className = 'hidden';
ui.setAttribute('role', 'dialog');
ui.innerHTML = `<div class="ins-box"><canvas width="680" height="440"></canvas><div class="ins-body">
  <div class="ins-t"></div><div class="ins-c"></div><div class="ins-clue"></div>
  <div class="ins-foot"><button class="ins-close" data-gp>${TOUCH ? L('Tutup', 'Close') : L('Tutup [E]', 'Close [E]')}</button></div></div></div>`;
document.body.appendChild(ui);
const cap = document.createElement('div');
cap.id = 'inspect-cap';
cap.className = 'hidden';
document.body.appendChild(cap);

let _open = null;      // { item, onClose, restore }
let _openedAt = 0;

function close() {
  if (!_open) return;
  const { item, onClose, restore } = _open;
  _open = null;
  session.panel = null;
  ui.classList.add('hidden');
  cap.classList.add('hidden');
  document.body.classList.remove('cap-open');
  if (restore) restore();
  const fresh = (item.clues || []).filter(id => !gameState.clues.includes(id));
  if (fresh.length) {
    gameState.clues.push(...fresh);
    setTimeout(() => showToast(L(`🔎 Petunjuk gembok dicatat: ${fresh.map(id => CLUE_LABEL[id]).join(' · ')} — lihat Buku Harian [J]`,
      `🔎 Padlock clue noted: ${fresh.map(id => CLUE_LABEL[id]).join(' · ')} — see the Diary [J]`), 4600), 250);
    if (Object.keys(CLUE_LABEL).every(id => gameState.clues.includes(id))) unlock('detektif');
  }
  if (!gameState.inspected.includes(item.id.replace(/-\d+$/, ''))) gameState.inspected.push(item.id.replace(/-\d+$/, ''));
  if (onClose) onClose(item, fresh);
  if (item.onClose) item.onClose();
  maybeResumeLock();
}

function onKey(e) {
  if (e.type !== 'keydown' || e.repeat) return;
  if (['KeyE', 'Escape', 'Space', 'Enter', 'KeyQ'].includes(e.code)) {
    e.preventDefault();
    if (performance.now() - _openedAt > 250) close();
  }
}
ui.addEventListener('click', e => { if (e.target === ui || e.target.closest('.ins-close')) close(); });
cap.addEventListener('click', close);

/**
 * Buka tampilan close-up / perbesar / duduk untuk sebuah benda.
 * @param {object} item  dari findInspectable().item
 * @param {{onClose?: Function, spendTime?: (min:number)=>void}} opts
 */
export function openInspect(item, opts = {}) {
  if (_open) return;
  _openedAt = performance.now();
  session.panel = { id: 'inspect', onKey };
  if (isPointerLocked()) controls.unlock();
  const extra = item.extra ? ' ' + item.extra() : '';
  if (item.onOpen) item.onOpen();
  let restore = null;

  if (item.kind === 'view') {
    sfxPaper();
    const cv = ui.querySelector('canvas'), c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    DRAW[item.id](c, cv.width, cv.height);
    ui.querySelector('.ins-t').textContent = item.title;
    ui.querySelector('.ins-c').textContent = item.text + extra;
    ui.querySelector('.ins-clue').innerHTML = (item.clues || [])
      .map(id => `<span>🔎 ${L('Petunjuk gembok', 'Padlock clue')}: ${CLUE_LABEL[id]}</span>`).join('');
    ui.classList.remove('hidden');
  } else if (item.kind === 'zoom') {
    setFovOverride(30);
    session.cinematicLookTarget = item.zoomTo;
    session.cinematicSpeed = 2.4;
    restore = () => { setFovOverride(null); session.cinematicLookTarget = null; session.cinematicSpeed = 3; };
    showCaption(item.text + extra);
  } else if (item.kind === 'note') {
    showCaption(item.text + extra);
  } else if (item.kind === 'pet') {
    restore = leanToPet();
    showCaption(item.text + extra);
  } else if (item.kind === 'sit') {
    const back = { x: playerGroup.position.x, z: playerGroup.position.z };
    player.eyeHeight = SEATED_EYE_HEIGHT;
    teleport(item.seat.x, item.seat.z);
    cukingSit(item.seat, -Math.PI / 2);
    session.cinematicLookTarget = item.view;
    session.cinematicSpeed = 2;
    if (opts.spendTime) opts.spendTime(2);
    restore = () => {
      player.eyeHeight = EYE_HEIGHT;
      cukingStand();
      teleport(back.x, back.z);
      session.cinematicLookTarget = null;
      session.cinematicSpeed = 3;
    };
    showCaption(item.text + extra, TOUCH ? L('Ketuk di sini untuk berdiri', 'Tap here to stand up') : L('Berdiri [E]', 'Stand up [E]'));
  }
  _open = { item, onClose: opts.onClose, restore };
}

/** Membungkuk ke arah Oyen (kamera mendekat dari mata Cuking) dan mengelus punggungnya sampai ditutup. */
function leanToPet() {
  const { at, along } = petSpot();
  const away = new THREE.Vector3(playerGroup.position.x - at.x, 0, playerGroup.position.z - at.z).normalize();
  session.cinematicShot = {
    pos: at.clone().addScaledVector(away, 0.44).setY(at.y + 0.4), target: at.clone().addScaledVector(away, 0.13).setY(at.y - 0.06),
    speed: 2.2, lookSpeed: 6, safe: true, fp: true,
  };
  handAction('pet', { at, along });
  return () => {
    handAction('petOff');
    petDone();
    session.cinematicShot = null;
  };
}

function showCaption(text, hint = TOUCH ? L('Ketuk di sini untuk kembali', 'Tap here to go back') : L('Kembali [E]', 'Back [E]')) {
  cap.innerHTML = '';
  cap.append(text);
  const s = document.createElement('small');
  s.textContent = hint;
  cap.appendChild(s);
  cap.classList.remove('hidden');
  document.body.classList.add('cap-open'); // toast pindah ke atas layar, tidak menimpa keterangan
}

export function isInspectOpen() { return !!_open; }
export function closeInspect() { close(); }

/** Untuk tes (dev). */
export const _inspectDebug = {
  get open() { return _open ? _open.item.id : null; },
  items: ITEMS.map(i => ({ id: i.id, kind: i.kind, at: i.at, look: i.look.toArray() })),
  close,
};
