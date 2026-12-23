// src/congklak-prop.js — Papan congklak di meja kantin (pemicu minigame cerita)
// ─────────────────────────────────────────────────────────────────────────────
// Papan kayu berbentuk perahu dengan 14 lubang + 2 lumbung, berisi biji putih.
// Diletakkan di meja kantin terdekat dengan Rara. Interaksi "Main Congklak
// dengan Rara" muncul selama Babak 2–3 setelah pemain menyapa Rara sekali.
import * as THREE from 'three';
import { scene } from './scene.js';
import { GAME_STATES, gameState } from './state.js';
import { dist2D } from './player.js';
import { L } from './i18n.js';

/** Di atas meja kantin (6.6, 41.9) — ujung yang paling dekat ke Rara. Sumbu panjang papan = z. */
export const CONGKLAK_POS = { x: 6.6, y: 0.785, z: 42.45 };
const TALK = 1.7;

const wood = new THREE.MeshStandardMaterial({ color: 0x8a5228, roughness: 0.55 });
const hole = new THREE.MeshStandardMaterial({ color: 0x3a1d0b, roughness: 0.8 });
const seed = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.4 });

const group = new THREE.Group();
group.name = 'papan-congklak';
{
  // Badan papan: kotak dipipihkan + ujung membulat (lumbung)
  const L0 = 0.78, W0 = 0.2, H0 = 0.05;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W0, H0, L0 - W0), wood);
  body.position.y = H0 / 2;
  group.add(body);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(W0 / 2, W0 / 2, H0, 20), wood);
    cap.position.set(0, H0 / 2, s * (L0 - W0) / 2);
    group.add(cap);
    const store = new THREE.Mesh(new THREE.CircleGeometry(0.072, 18), hole);
    store.rotation.x = -Math.PI / 2;
    store.position.set(0, H0 + 0.002, s * (L0 - W0) / 2);
    group.add(store);
  }
  // 2 baris × 7 lubang + biji (instanced)
  const holeGeo = new THREE.CircleGeometry(0.03, 14);
  const seedGeo = new THREE.SphereGeometry(0.009, 6, 4);
  const seeds = new THREE.InstancedMesh(seedGeo, seed, 14 * 4 + 9);
  const m = new THREE.Matrix4();
  let k = 0;
  for (const x of [-0.048, 0.048]) {
    for (let i = 0; i < 7; i++) {
      const z = -0.24 + i * 0.08;
      const h = new THREE.Mesh(holeGeo, hole);
      h.rotation.x = -Math.PI / 2;
      h.position.set(x, H0 + 0.002, z);
      group.add(h);
      for (let j = 0; j < 4; j++) {
        const a = j * 1.7 + i;
        m.makeTranslation(x + Math.cos(a) * 0.012, H0 + 0.008, z + Math.sin(a) * 0.012);
        seeds.setMatrixAt(k++, m);
      }
    }
  }
  for (let j = 0; j < 9; j++) { // beberapa biji di lumbung
    const a = j * 2.3;
    m.makeTranslation(Math.cos(a) * 0.035, H0 + 0.008, -(0.78 - 0.2) / 2 + Math.sin(a) * 0.035);
    seeds.setMatrixAt(k++, m);
  }
  group.add(seeds);
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
group.position.set(CONGKLAK_POS.x, CONGKLAK_POS.y, CONGKLAK_POS.z);
scene.add(group);

const present = s => s === GAME_STATES.EKSPLORASI_2 || s === GAME_STATES.EKSPLORASI_3;

/** Interaksi congklak (atau null). Perlu sudah menyapa Rara sekali. */
export function findCongklak() {
  if (!present(gameState.current) || gameState.raraTalks < 1) return null;
  if (dist2D(CONGKLAK_POS.x, CONGKLAK_POS.z) > TALK) return null;
  return {
    id: 'congklak',
    label: gameState.congklak === null ? L('Main Congklak dengan Rara', 'Play Congklak with Rara') : L('Tanding Ulang Congklak', 'Congklak Rematch'),
  };
}
