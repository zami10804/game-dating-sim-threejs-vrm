// src/album.js — Album Kenaikan Kelas: enam foto bersama Mika (Jalan-jalan Sore)
// ─────────────────────────────────────────────────────────────────────────────
// Terbuka setelah Best End atau True End: di layar intro Jalan-jalan Sore ada
// tombol "Jalan-jalan bersama Mika". Setiap foto di Mode Foto yang (1) diambil di
// salah satu dari enam tempat di bawah dan (2) memperlihatkan Mika di bingkai
// mengisi satu halaman album (disimpan permanen di save.js → Galeri → Foto).
import * as THREE from 'three';
import { session } from './session.js';
import { camera } from './scene.js';
import { playerGroup } from './player.js';
import { getMikaHeadPosition } from './npc.js';
import { zoneAt } from './world.js';
import { isOutdoor, zoneAt as yardZoneAt } from './floorplan.js';
import { CLASSROOM_SIZE } from './environment.js';
import { getAlbum, setAlbumPhoto, getEndings, getTrueEnd } from './save.js';
import { unlock } from './achievements.js';
import { showToast } from './ui.js';
import { L } from './i18n.js';

const HW = CLASSROOM_SIZE.width / 2, HD = CLASSROOM_SIZE.depth / 2;
/** Enam halaman album, urut tampil. where(x, z) = posisi juru foto (pemain). */
export const ALBUM_SPOTS = [
  { id: 'kelas',    name: L('Kelas XI-B', 'Classroom XI-B'),        where: (x, z) => !isOutdoor(x, z) && Math.abs(x) < HW && Math.abs(z) < HD },
  { id: 'lorong',   name: L('Lorong', 'Hallway'),                   where: (x, z) => zoneAt(x, z) === 'lorong' },
  { id: 'kantin',   name: L('Kantin Bu Sri', "Mrs. Sri's canteen"), where: (x, z) => zoneAt(x, z) === 'kantin' },
  { id: 'lapangan', name: L('Lapangan', 'Assembly ground'),         where: (x, z) => isOutdoor(x, z) && yardZoneAt(x, z) === 'lapangan' },
  { id: 'kebun',    name: L('Kebun sekolah', 'School garden'),      where: (x, z) => isOutdoor(x, z) && yardZoneAt(x, z) === 'kebun' },
  { id: 'gerbang',  name: L('Gerbang sekolah', 'School gate'),      where: (x, z) => isOutdoor(x, z) && yardZoneAt(x, z) === 'depan' },
];

/** Jalan-jalan bersama Mika sudah terbuka? (Best End atau True End pernah dicapai) */
export function canWalkWithMika() { return !!(getEndings().BEST || getTrueEnd()); }

const _h = new THREE.Vector3(), _d = new THREE.Vector3();
/** Mika terlihat di bingkai foto (dekat & dalam kerucut pandang kamera)? */
export function mikaInFrame() {
  if (!getMikaHeadPosition(_h)) return false;
  const to = _h.sub(camera.position);
  const dist = to.length();
  if (dist > 10 || dist < 0.4) return false;
  camera.getWorldDirection(_d);
  const cosHalf = Math.cos(THREE.MathUtils.degToRad(camera.fov * 0.5) * 0.9);
  return to.normalize().dot(_d) > cosHalf;
}

/** Dipanggil Mode Foto setiap kali memotret (thumb = JPEG kecil dataURL). */
export function noteAlbumPhoto(thumb) {
  if (!session.freeRoam || !session.walkWithMika) return null;
  const p = playerGroup.position;
  const spot = ALBUM_SPOTS.find(s => s.where(p.x, p.z));
  if (!spot || !mikaInFrame()) return null;
  const isNew = !getAlbum()[spot.id];
  setAlbumPhoto(spot.id, thumb);
  const n = ALBUM_SPOTS.filter(s => getAlbum()[s.id]).length;
  setTimeout(() => showToast(isNew
    ? L(`📒 Album Kenaikan Kelas: "${spot.name}" (${n}/${ALBUM_SPOTS.length})`, `📒 Year-End Album: "${spot.name}" (${n}/${ALBUM_SPOTS.length})`)
    : L(`📒 Foto "${spot.name}" di album diganti.`, `📒 Replaced the "${spot.name}" album photo.`), 3400), 1500);
  if (n === ALBUM_SPOTS.length) unlock('album');
  return spot.id;
}

export function albumDebug() {
  const a = getAlbum();
  return { filled: ALBUM_SPOTS.filter(s => a[s.id]).map(s => s.id), total: ALBUM_SPOTS.length, unlocked: canWalkWithMika() };
}
