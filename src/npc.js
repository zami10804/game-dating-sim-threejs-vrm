// src/npc.js

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

import { scene, camera } from './scene.js';
import { CORRIDOR } from './environment.js';

const loader = new GLTFLoader();
loader.register(parser => new VRMLoaderPlugin(parser));

export let npcVrm = null;
export let mikaVrm = null;

const vrmCharacters = [];
const clock = new THREE.Clock();
const sosPropZ = 20; // Harus sinkron dengan sosPropZ di main.js (lorong sudah diperpanjang)

// ======================================================
// LOAD VRM
// ======================================================
function loadVRM(
  path,
  position,
  rotationY = 0,
  visible = true,
  onLoaded = () => {}
) {
  loader.load(
    path,
    gltf => {
      const vrm = gltf.userData.vrm;

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);

      vrm.scene.position.copy(position);
      vrm.scene.rotation.y = rotationY;
      vrm.scene.visible = visible;

      vrm.scene.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      scene.add(vrm.scene);
      vrmCharacters.push(vrm);

      onLoaded(vrm);
    },
    undefined,
    err => console.warn('VRM Load Error:', err)
  );
}

// ======================================================
// NPC (Duduk)
// ======================================================
loadVRM(
  './models/6493143135142452442.vrm',
  new THREE.Vector3(-1, -0.32, -3.2),
  0,
  true,
  vrm => {
    npcVrm = vrm;
    applySittingPose(vrm);
  }
);

// ======================================================
// MIKA (Berdiri di Koridor)
// ======================================================
loadVRM(
  './models/6493143135142452442.vrm',
  new THREE.Vector3(
    CORRIDOR.centerX + 0.7,
    0,
    sosPropZ
  ),
  Math.PI,
  false, // Awalnya false, disesuaikan dengan logika game Anda
  vrm => {
    mikaVrm = vrm;
    applyStandingPose(vrm);
    vrm.update(0); // Memaksa matriks tulang diperbarui instan saat dimuat
  }
);

// ======================================================
// VIEWMODEL ARM
// ======================================================
scene.add(camera);

const skinMat = new THREE.MeshStandardMaterial({
  color: 0xe0ac8e,
  roughness: 0.55
});

const sleeveMat = new THREE.MeshStandardMaterial({
  color: 0x1c1c2a,
  roughness: 0.7
});

function createArm(side) {
  const arm = new THREE.Group();

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.05, 0.3, 12),
    sleeveMat
  );
  sleeve.position.set(side * 0.18, -0.3, -0.28);
  sleeve.rotation.z = side * 0.55;
  sleeve.rotation.x = 0.4;
  arm.add(sleeve);

  const hand = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.09, 0.05),
    skinMat
  );
  hand.position.set(side * 0.27, -0.46, -0.42);
  hand.rotation.z = side * 0.3;
  arm.add(hand);

  arm.traverse(obj => {
    obj.frustumCulled = false;
  });

  return arm;
}

const leftArm = createArm(-1);
const rightArm = createArm(1);

const viewmodelArms = new THREE.Group();
viewmodelArms.add(leftArm);
viewmodelArms.add(rightArm);

camera.add(viewmodelArms);

// ======================================================
// IDLE ANIMATION
// ======================================================
function updateIdle(vrm, time) {
  if (!vrm) return;

  const root = vrm.scene;
  root.position.y += Math.sin(time * 2) * 0.0008;
  root.rotation.z = Math.sin(time * 1.3) * 0.01;
}

// ======================================================
// BLINK
// ======================================================
let blinkTimer = 0;

function updateBlink(vrm, dt) {
  if (!vrm?.expressionManager) return;

  blinkTimer += dt;
  const interval = 2 + Math.random() * 2;

  if (blinkTimer > interval) {
    blinkTimer = 0;
    vrm.expressionManager.setValue('blink', 1);

    setTimeout(() => {
      vrm.expressionManager.setValue('blink', 0);
    }, 120);
  }
}

// ======================================================
// WALKING ARM SWAY
// ======================================================
export function updateViewmodel(speed = 0) {
  const t = performance.now() * 0.008;
  const sway = Math.sin(t) * Math.min(speed * 0.05, 0.05);

  leftArm.rotation.x = sway;
  rightArm.rotation.x = -sway;
}

// ── Update Semua VRM ──────────────────────────────────────────
// Dipanggil sekali per frame dari main.js.
// TIDAK memanggil ulang applySittingPose/applyStandingPose di sini —
// pose sudah diset saat VRM selesai dimuat (onLoaded callback).
// Memanggil pose setter setiap frame adalah pemborosan besar (60 set bone/detik).
export function updateNPCs(delta) {
  const time = clock.elapsedTime;
  vrmCharacters.forEach(vrm => {
    vrm.update(delta);
    updateIdle(vrm, time);
    updateBlink(vrm, delta);
  });
}

// ======================================================
// POSES UTILITY
// ======================================================
function bone(vrm, name) {
  return vrm?.humanoid?.getNormalizedBoneNode(name);
}

export function applySittingPose(vrm) {
  if (!vrm) return;

  const lUL = bone(vrm, 'leftUpperLeg');
  const rUL = bone(vrm, 'rightUpperLeg');
  const lLL = bone(vrm, 'leftLowerLeg');
  const rLL = bone(vrm, 'rightLowerLeg');
  const lUA = bone(vrm, 'leftUpperArm');
  const rUA = bone(vrm, 'rightUpperArm');
  const lLA = bone(vrm, 'leftLowerArm');
  const rLA = bone(vrm, 'rightLowerArm');

  if (lUL) lUL.rotation.x = Math.PI / 2;
  if (rUL) rUL.rotation.x = Math.PI / 2;

  if (lLL) lLL.rotation.x = -Math.PI / 2;
  if (rLL) rLL.rotation.x = -Math.PI / 2;

  if (lUA) lUA.rotation.set(-0.3, 0, Math.PI / 2.5);
  if (rUA) rUA.rotation.set(-0.3, 0, -Math.PI / 2.5);

  if (lLA) lLA.rotation.set(0, -0.6, 0);
  if (rLA) rLA.rotation.set(0, 0.6, 0);
}

export function applyStandingPose(vrm) {
  if (!vrm) return;

  const lUL = bone(vrm, 'leftUpperLeg');
  const rUL = bone(vrm, 'rightUpperLeg');
  const lLL = bone(vrm, 'leftLowerLeg');
  const rLL = bone(vrm, 'rightLowerLeg');
  const lUA = bone(vrm, 'leftUpperArm');
  const rUA = bone(vrm, 'rightUpperArm');
  const lLA = bone(vrm, 'leftLowerArm');
  const rLA = bone(vrm, 'rightLowerArm');

  // Kaki lurus menapak tanah
  if (lUL) lUL.rotation.x = 0;
  if (rUL) rUL.rotation.x = 0;
  if (lLL) lLL.rotation.x = 0;
  if (rLL) rLL.rotation.x = 0;

  // Lengan atas diturunkan secara alami ke samping tubuh (bukan T-Pose lagi)
  if (lUA) lUA.rotation.set(0.05, 0, Math.PI / 2.4);
  if (rUA) rUA.rotation.set(0.05, 0, -Math.PI / 2.4);

  // Sedikit tekukan rileks pada siku tangan
  if (lLA) lLA.rotation.set(0, -0.1, 0);
  if (rLA) rLA.rotation.set(0, 0.1, 0);
}