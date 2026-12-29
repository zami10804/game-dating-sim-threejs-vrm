// Tangan Cuking: lengan asli model di kamera orang pertama, kertas yang benar-benar
// dijepit (ibu jari di muka, jari di balik), kertas tidak tertutup kotak dialog,
// warna jaket ikut, dan tangan sederhana bila model Cuking gagal dimuat. Juga: pintu
// menunggu tangan, kenangan berpindah dari meja ke tangan, dan tangan menyentuh Oyen.
import { sleep } from '../lib.mjs';

const HALF_W = 0.135, HALF_H = 0.095; // setengah ukuran kertas (m)

/** Dekati catatan, ambil, lalu tunggu kedua tangan menetap. */
async function takeNote(p) {
  await p.eval(() => { const n = __game.notePos; __game.teleport(n.x, n.z + 0.75); __game.lookAt(n.x, n.y, n.z); });
  await p.waitInteraction('note');
  // Rekam tiap frame: catatan di meja / di tangan (tidak boleh hilang di antaranya)
  await p.eval(() => {
    window.__rek = []; const t0 = performance.now();
    const f = now => { const h = __game.hands; window.__rek.push([__game.noteOnDesk, h.shown.paper]); if (now - t0 < 1500) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await p.press('KeyE');
  await sleep(1700);
  await p.waitFor('__game.hands.paper === "note" && __game.hands.leftY > -0.09 && __game.hands.rightY > -0.09', 6000);
  await sleep(500);
  return { rec: await p.eval(() => window.__rek), hands: await p.g('__game.hands') };
}

function checkGrip(t, h, label) {
  for (const side of ['right', 'left']) {
    const g = h.grip && h.grip[side];
    if (!g) { t.expect(false, `${label}: pegangan tangan ${side} tidak terbaca`); continue; }
    const [tx, ty, tz] = g.thumb;
    t.expect(Math.abs(tx) < HALF_W && Math.abs(ty) < HALF_H && tz > 0 && tz < 0.02,
      `${label}: ibu jari ${side === 'right' ? 'kanan' : 'kiri'} menempel di muka kertas (${g.thumb})`);
    t.expect(g.fingers.every(([x, y, z]) => Math.abs(x) < HALF_W && Math.abs(y) < HALF_H && z < 0 && z > -0.03),
      `${label}: empat jari menopang di balik kertas (z ${g.fingers.map(f => f[2])})`);
  }
}

export default async function (t) {
  // ═══ Dengan model Cuking, jaket marun ═══
  {
    const p = await t.open({ seed: { settings: { jacketColor: 'marun' } } });
    await p.startNew();
    await sleep(2500);
    await p.ensureLock();
    t.expect(await p.waitFor('__game.cuking.loaded', 30000), 'model Cuking dimuat');
    const { rec, hands } = await takeNote(p);
    t.expect(hands.model && hands.shown.right && hands.shown.left, 'tangan di kamera = lengan model Cuking sendiri, keduanya tampil');
    const gap = rec.filter(([desk, hand]) => !desk && !hand).length, twice = rec.filter(([desk, hand]) => desk && hand).length;
    t.expect(rec[0][0] === true && rec[rec.length - 1][1] === true && gap <= 1 && twice <= 1,
      `catatan berpindah dari meja ke tangan tanpa sempat hilang (${gap} frame kosong, ${twice} frame ganda dari ${rec.length})`);
    checkGrip(t, hands, 'catatan');
    t.expect(hands.paperBottom < hands.dialogTop, `kertas utuh di atas kotak dialog (${hands.paperBottom} < ${hands.dialogTop})`);
    const same = await p.eval(async () => {
      const { getHandsRig } = await import('/src/hands.js'), { getCukingScene } = await import('/src/cuking.js');
      const maps = (root) => { const s = new Set(); root.traverse(o => { if (o.isSkinnedMesh && /Body|lengan/.test(o.name)) for (const m of [].concat(o.material)) if (m.map) s.add(m.map.source.uuid); }); return [...s]; };
      const body = maps(getCukingScene()), arm = maps(getHandsRig());
      return arm.length > 0 && arm.every(u => body.includes(u));
    });
    const outfit = await p.g('__game.outfit');
    t.expect(same && outfit.jacket === 'marun' && outfit.custom === outfit.slots, `warna jaket lengan = warna jaket tubuh (${outfit.custom}/${outfit.slots} slot diwarnai)`);
    const cuk = await p.g('__game.cuking.armsHidden');
    t.expect(cuk.left && cuk.right, 'lengan tubuh disembunyikan selama tangan di kamera dipakai (tidak ada tangan ganda)');
    await p.shot('tangan-01-catatan');

    await p.playDialog([1]);
    await p.waitFor('!__game.hands.shown.right && !__game.hands.shown.left', 5000);
    const off = await p.g('({ h: __game.hands.shown, a: __game.cuking.armsHidden })');
    t.expect(!off.h.right && !off.h.left && !off.h.paper && !off.a.left && !off.a.right, 'selesai membaca: kertas & tangan turun, lengan tubuh kembali');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ═══ Lorong: gagang pintu, kenangan, Oyen ═══
  {
    const p = await t.open();
    await p.startNew();
    await p.waitFor('__game.state === "EKSPLORASI_1" && !__game.pending', 30000);
    await sleep(2000);
    t.expect(await p.waitFor('__game.cuking.loaded', 30000), 'model Cuking dimuat (lorong)');
    await p.eval(() => { __game.gameState.noteRead = true; __game.gameState.oyenFish = true; __game.switchState('EKSPLORASI_2', { restore: true }); });
    await p.waitFor('!__game.pending', 15000);
    await sleep(2500);
    await p.ensureLock();

    // Pintu kelas: daun baru berayun setelah tangan sampai di gagangnya
    await p.eval(() => { const w = __game.corridorDoorPos[1], s = w.x < -3.8 ? 1 : -1; __game.teleport(w.x + s * 0.95, w.z); __game.lookAt(w.x, 1.05, w.z); });
    await p.waitInteraction('corridorDoor');
    await p.eval(async () => {
      const w = await import('/src/world.js'), { getHandsRig } = await import('/src/hands.js');
      const cam = __game.camera.position, d = w.corridorDoors[1], at = w.corridorDoorHandle(d, cam).clone(), v = at.clone();
      const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      const tips = []; getHandsRig().traverse(o => { if (/R_(Index|Middle)2$/.test(o.name)) tips.push(o); }); // lengan kiri & kanan masing-masing punya rangka utuh
      const ray = at.clone().sub(cam), off = o => o.getWorldPosition(v).sub(cam).angleTo(ray) * 180 / Math.PI; // sudut dilihat dari mata pemain
      window.__pintu = { frames: [], done: false };
      const t0 = performance.now();
      const f = now => {
        __pintu.frames.push([Math.round(now - t0), Math.max(...d.leaves.map(l => Math.abs(l.pivot.rotation.y))), Math.min(90, ...tips.filter(shown).map(off)), __game.hands.shown.right]);
        if (now - t0 < 1800) requestAnimationFrame(f); else __pintu.done = true;
      };
      requestAnimationFrame(f);
    });
    await p.press('KeyE');
    await p.waitFor('__pintu.done', 5000);
    const door = await p.g('__pintu.frames');
    const first = door.find(f => f[1] > 0.02);
    t.expect(first && first[3] && first[2] < 6, `pintu mulai berayun saat jari sudah di gagangnya (selisih ${first ? first[2].toFixed(1) : '?'}° dari mata pemain, ${first ? first[0] : '?'} ms)`);
    t.expect(door[door.length - 1][1] > 1, `lalu pintu terbuka penuh (${door[door.length - 1][1].toFixed(2)} rad)`);

    // Pintu belakang kelas dibuka dari jarak serapat mungkin: tangan di tuasnya, pemain mundur
    // selangkah, dan daun sepanjang 1 m yang berayun ke arahnya tidak menembus kamera
    await p.waitFor('!__game.hands.shown.right', 4000);
    await p.eval(async () => {
      const w = await import('/src/world.js');
      w.doors.backOpen = false; // checkpoint Babak 2 memulihkannya dalam keadaan terbuka
      window.__sw = w.BACK_DOOR_SWING;
      const h = __sw.hinges[0]; __game.teleport(h.x + 0.35, h.z - 0.47); __game.lookAt(h.x + 0.6, 1.3, h.z);
    });
    await sleep(1500);
    await p.waitInteraction('backDoor');
    await p.ensureLock();
    await p.eval(async () => {
      const w = await import('/src/world.js'), { getHandsRig } = await import('/src/hands.js');
      const cam = __game.camera, h = __sw.hinges[0], at = w.backDoorHandle(), v = at.clone(), a0 = at.clone(), z0 = cam.position.z;
      const base = Math.atan2(h.z - a0.z, a0.x - h.x), shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      const tips = []; getHandsRig().traverse(o => { if (/R_(Index|Middle)[23]$/.test(o.name)) tips.push(o); });
      const r = window.__belakang = { start: null, swing: 0, near: 9, back: 0, done: false }, t0 = performance.now();
      const f = now => {
        const a = Math.atan2(h.z - at.z, at.x - h.x) - base, dx = Math.cos(a), dz = -Math.sin(a); // sudut daun dari letak tuasnya
        const ex = cam.position.x - h.x, ez = cam.position.z - h.z, k = Math.min(__sw.len, Math.max(0, ex * dx + ez * dz));
        r.near = Math.min(r.near, Math.hypot(ex - dx * k, ez - dz * k));
        r.swing = a; r.back = z0 - cam.position.z;
        if (r.start === null && a > 0.02) { const ray = at.clone().sub(cam.position); r.start = Math.min(90, ...tips.filter(shown).map(o => o.getWorldPosition(v).sub(cam.position).angleTo(ray) * 180 / Math.PI)); }
        // Sampai pintunya selesai berayun (lebih lama saat FPS rendah), paling lama 6 detik
        if (now - t0 < 1800 || (a < 1.5 && now - t0 < 6000)) requestAnimationFrame(f); else r.done = true;
      };
      requestAnimationFrame(f);
    });
    await p.press('KeyE');
    await p.waitFor('__belakang.done', 9000);
    const bd = await p.g('__belakang');
    t.expect(bd.start !== null && bd.start < 6 && bd.swing > 1.4, `pintu belakang: tangan di tuasnya saat mulai berayun (${bd.start === null ? '?' : bd.start.toFixed(1)}°), lalu terbuka penuh (${bd.swing.toFixed(2)} rad)`);
    t.expect(bd.near > 0.1 && bd.back > 0.3 && bd.back < 0.75, `pintu belakang dari jarak rapat: mundur selangkah (${bd.back.toFixed(2)} m), daun tidak menembus kamera (terdekat ${bd.near.toFixed(2)} m)`);

    // Kenangan: diambil dari meja, diperlihatkan di tangan, disimpan setelah dialog
    await p.eval(() => { const m = __game.memoryItems[1]; __game.teleport(m.x, m.z + 0.8); __game.lookAt(m.x, 0.8, m.z); });
    await p.waitInteraction('memory');
    await p.eval(async () => {
      const item = (await import('/src/world.js')).memoryItems.find(m => m.id === __game.memoryItems[1].id);
      window.__rek = []; const t0 = performance.now();
      const f = now => { __rek.push([item.mesh.visible, !!__game.hands.item && __game.hands.shown.right]); if (now - t0 < 1500) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    });
    await p.press('KeyE');
    await sleep(2000);
    const rec = await p.eval(() => window.__rek), h = await p.g('__game.hands');
    const gap = rec.filter(([desk, hand]) => !desk && !hand).length, twice = rec.filter(([desk, hand]) => desk && hand).length;
    t.expect(rec[0][0] && rec[rec.length - 1][1] && gap <= 1 && twice <= 1, `kenangan berpindah dari meja ke tangan tanpa sempat hilang (${gap} kosong, ${twice} ganda dari ${rec.length} frame)`);
    t.expect(h.itemBottom < h.dialogTop, `kenangan di tangan tidak tertutup kotak dialog (${h.itemBottom} < ${h.dialogTop})`);
    t.expect(h.itemGrip && Math.hypot(...h.itemGrip.thumb) < 0.09 && h.itemGrip.fingers.every(f => f[2] < 0), 'ibu jari di muka benda, jari lain di baliknya');
    await p.shot('tangan-05-kenangan');
    await p.playDialog([1]);
    t.expect(await p.waitFor('!__game.hands.item && !__game.hands.shown.right', 5000), 'selesai: kenangan disimpan, tangan turun');
    await p.ensureLock();

    // Elus Oyen: tangan sampai di punggungnya, tidak menembus, lalu kamera kembali
    await p.eval(() => { __game.gameState.oyenFish = false; const c = __game.inspect.items.find(i => i.id === 'kucing'); __game.teleport(c.at.x, c.at.z); __game.lookAt(...c.look); });
    await p.waitInteraction('inspect');
    await p.press('KeyE');
    await sleep(1600);
    const gaps = [];
    for (let i = 0; i < 6; i++) { gaps.push(await p.g('__game.hands.petGap')); await sleep(130); }
    t.expect(gaps.every(g => g !== null && Math.abs(g) < 0.05), `telapak menempel di punggung Oyen selama dielus (${gaps.map(g => g === null ? '-' : (g * 100).toFixed(1)).join(', ')} cm)`);
    await p.shot('tangan-06-elus-oyen');
    await p.press('KeyE');
    t.expect(await p.waitFor('!__game.hands.shown.right && __game.inspect.open === null', 5000), 'selesai mengelus: tangan ditarik');
    await p.ensureLock();

    // Beri ikan: Oyen merunduk sampai moncongnya di atas piring
    await p.eval(() => { __game.gameState.oyenFish = true; __game.teleport(-3.2, 36.4); __game.lookAt(-2.175, 0.2, 36.6); });
    await p.waitInteraction('oyen');
    await p.press('KeyE');
    await sleep(900);
    const eat = await p.eval(async () => {
      const { scene } = await import('/src/scene.js');
      const cat = scene.getObjectByName('kucing-oyen'), plate = scene.getObjectByName('ikan-oyen');
      const a = cat.getObjectByName('kepala-oyen').localToWorld(cat.position.clone().set(0, -0.025, 0.085)), b = plate.position;
      return { flat: Math.hypot(a.x - b.x, a.z - b.z), y: a.y, mode: __game.cat.mode };
    });
    t.expect(eat.mode === 'eat' && eat.flat < 0.11 && eat.y < 0.12, `Oyen makan dari piringnya (moncong ${(eat.flat * 100).toFixed(0)} cm dari ikan, ${(eat.y * 100).toFixed(0)} cm dari lantai)`);

    // Ganti babak saat masih memegang sesuatu → tangan dilepas
    await p.eval(async () => (await import('/src/hands.js')).handAction('item', { item: (await import('/src/world.js')).memoryItems[0].item }));
    await sleep(300);
    const held = await p.g('__game.hands.item');
    await p.eval(() => __game.switchState('EKSPLORASI_3', { restore: true }));
    t.expect(held === 'foto' && await p.waitFor('!__game.hands.item', 4000), 'pindah babak: benda di tangan ikut dilepas');
    const errs = p.realErrors();
    t.expect(errs.length === 0, 'lorong: tanpa error konsol' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await p.close();
  }

  // ═══ Taman: Oyen yang ikut tetap di depan bangku sampai ending ═══
  {
    const p = await t.open();
    await p.startNew();
    await sleep(2500);
    await p.eval(() => { const s = __game.gameState; s.oyenFollowed = true; s.affectionPoints = 50; s.labirinWon = true; __game.switchState('EPILOG_TAMAN'); });
    await sleep(4300);
    const a = await p.g('__game.cat');
    await p.eval(() => __game.switchState('ENDING_BEST'));
    await sleep(700);
    const b = await p.g('__game.cat');
    t.expect(a.visible && a.spot === 'taman' && b.visible && b.spot === 'taman', `Oyen tidak lenyap saat ending dimulai (${a.spot} → ${b.spot})`);
    await p.close();
  }

  // ═══ Layar ponsel mendatar: kotak dialog lebih tinggi → kertas ikut naik ═══
  {
    const p = await t.open({ viewport: { width: 844, height: 390, deviceScaleFactor: 1 } });
    await p.startNew();
    await sleep(2500);
    await p.ensureLock();
    await p.waitFor('__game.cuking.loaded', 30000);
    const { hands } = await takeNote(p);
    t.expect(hands.paperBottom < hands.dialogTop, `ponsel: tanda tangan "— M ♡" tidak tertutup kotak dialog (${hands.paperBottom} < ${hands.dialogTop})`);
    checkGrip(t, hands, 'ponsel');
    await p.shot('tangan-02-ponsel');
    await p.close();
  }

  // ═══ Model Cuking gagal dimuat: tangan sederhana tetap memegang & menggenggam ═══
  {
    const p = await t.open();
    await p.page.setRequestInterception(true);
    p.page.on('request', r => (/cuking\.vrm/.test(r.url()) ? r.abort() : r.continue()));
    await p.page.reload({ waitUntil: 'domcontentloaded' });
    await p.page.waitForFunction(() => window.__game, { timeout: 90000 });
    await sleep(500);
    await p.startNew();
    await sleep(2500);
    await p.ensureLock();
    const idle = await p.g('__game.hands');
    t.expect(!idle.model && !idle.bodyMode && idle.shown.right && idle.shown.left, 'tanpa model: kedua tangan sederhana tampil terus');
    const { hands } = await takeNote(p);
    checkGrip(t, hands, 'tanpa model');
    await p.shot('tangan-03-tanpa-model');
    await p.playDialog([1]);
    await p.eval(() => { const s = __game.gameState; s.affectionPoints = 50; s.labirinWon = true; __game.switchState('EPILOG_TAMAN'); });
    await sleep(4300);
    await p.ensureLock();
    await p.eval(() => __game.teleport(-3.5, 95.6));
    await p.waitInteraction('bench');
    await p.press('KeyE');
    await sleep(900);
    let seen = null;
    await p.playDialog([1], {
      onLine: async d => {
        if (!/menggenggam tanganmu/.test(d.text || '')) return;
        await p.waitFor('__game.handHold.dist < 0.5 && __game.mika.overlay === "holdHand"', 8000);
        await sleep(900);
        seen = await p.eval(async () => {
          const { getHandsRig } = await import('/src/hands.js'), { CLASP } = await import('/src/handhold.js');
          // Titik tersentuh pada tangan kiri sederhana: benda terdekat dari titik genggam
          let near = 9; const v = CLASP.clone();
          getHandsRig().children[1].traverse(o => { if (o.isMesh && o.parent.visible) near = Math.min(near, o.getWorldPosition(v).distanceTo(CLASP)); });
          return { near, hands: __game.hands };
        });
        await p.shot('tangan-04-genggam-tanpa-model');
      },
    });
    t.expect(seen && seen.hands.action === 'hold' && seen.hands.shown.left && seen.near < 0.06,
      `tanpa model: tangan kiri sederhana sampai di genggaman Mika (${seen ? (seen.near * 100).toFixed(1) : '?'} cm)`);
    await p.close();
  }
}
