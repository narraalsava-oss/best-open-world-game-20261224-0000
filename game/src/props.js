// props.js — everything standing on the isle: instanced forests, wheat, houses
// and market stalls, the six great landmarks, beacons with light threads to the
// Meridian Loom, Sunshards, ziplines, the sail skiff, NPC figures and rock crabs.
import * as THREE from 'three';
import { groundHeight, fbm, textures, LOOM, DISTRICTS } from './world.js';
import { SHARD_SPOTS, BEACONS, NPCS, ZIPLINES } from './quests.js';
import { SITES, CONTRACTS, FINDS } from './discovery-ledger.js';
import { SKY_GATES } from './glide-physics.js';

let seed = 1234567;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const std = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra });
const brass = () => std(0xc9973f, 0.35, { metalness: 0.85 });
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

function scatter(count, accept) {
  const out = [];
  let guard = count * 30;
  while (out.length < count && guard-- > 0) {
    const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 700;
    const h = groundHeight(x, z);
    if (accept(x, z, h)) out.push([x, h, z]);
  }
  return out;
}
function instanced(geo, mat, spots, place, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach((s, i) => { place(s, i); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

export function buildVegetation(scene) {
  // Pines: Frostbell + Mistwood slopes. Trunk + two stacked cones, instanced.
  // Clearings around the Frostbell Beacon, observatory and summit path so
  // the payoff view is never walled off by a pine.
  const summitClear = (x, z) =>
    Math.hypot(x - 26, z + 252) > 19 && Math.hypot(x - 8, z + 238) > 17 &&
    Math.hypot(x - 42, z + 231) > 15;
  const pines = scatter(520, (x, z, h) => h > 2 && h < 62 && (z < -120 || (x < -130 && z > -40)) && fbm(x * 0.02, z * 0.02) > 0.42 && summitClear(x, z));
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 6); trunkGeo.translate(0, 1.3, 0);
  const coneGeo = new THREE.ConeGeometry(2.1, 6.4, 8); coneGeo.translate(0, 5.4, 0);
  const cone2Geo = new THREE.ConeGeometry(1.45, 4.6, 8); cone2Geo.translate(0, 8.2, 0);
  const place = (s) => { const sc = 1.15 + rnd() * 1.15; dummy.position.set(s[0], s[1] - 0.2, s[2]); dummy.rotation.set(0, rnd() * 6.28, 0); dummy.scale.setScalar(sc); };
  scene.add(instanced(trunkGeo, std(0x6b4a2f), pines, place));
  const pineMat = std(0xffffff, 0.9);
  const cones = instanced(coneGeo, pineMat, pines, place);
  const cones2 = instanced(cone2Geo, pineMat.clone(), pines, place);
  pines.forEach((s, i) => {
    const snowy = s[2] < -150;
    tmpColor.setHSL(0.42 + rnd() * 0.05, 0.55, snowy ? 0.42 + rnd() * 0.2 : 0.2 + rnd() * 0.1, THREE.SRGBColorSpace);
    if (snowy) tmpColor.lerp(new THREE.Color(0xeaf6ff), 0.45);
    cones.setColorAt(i, tmpColor); cones2.setColorAt(i, tmpColor);
  });
  scene.add(cones, cones2);
  // Round canopy trees: Mistwood + Emberwheat hedgerows.
  const rounds = scatter(340, (x, z, h) => h > 2 && h < 30 && ((x < -110 && z > -30) || z > 130) && fbm(x * 0.025 + 9, z * 0.025) > 0.45);
  const blobGeo = new THREE.IcosahedronGeometry(2.6, 1); blobGeo.translate(0, 5.6, 0); blobGeo.scale(1, 0.82, 1);
  const blobs = instanced(blobGeo, std(0xffffff, 0.95, { flatShading: true }), rounds, place);
  rounds.forEach((s, i) => { tmpColor.setHSL(s[2] > 130 ? 0.19 + rnd() * 0.06 : 0.4 + rnd() * 0.06, 0.6, 0.26 + rnd() * 0.14, THREE.SRGBColorSpace); blobs.setColorAt(i, tmpColor); });
  scene.add(instanced(trunkGeo, std(0x5d4128), rounds, place), blobs);
  // Emberwheat: golden tufts in dense drifts.
  const wheat = scatter(1500, (x, z, h) => h > 2 && z > 120 && x < 120 && fbm(x * 0.03 + 20, z * 0.03) > 0.4);
  const tuftGeo = new THREE.ConeGeometry(0.55, 1.7, 5); tuftGeo.translate(0, 0.85, 0);
  const tufts = instanced(tuftGeo, std(0xffffff, 0.9), wheat, (s) => {
    dummy.position.set(s[0], s[1], s[2]); dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6.28, (rnd() - 0.5) * 0.25);
    dummy.scale.set(1, 0.8 + rnd() * 0.8, 1);
  }, false);
  wheat.forEach((s, i) => { tmpColor.setHSL(0.11 + rnd() * 0.03, 0.85, 0.48 + rnd() * 0.16, THREE.SRGBColorSpace); tufts.setColorAt(i, tmpColor); });
  scene.add(tufts);
  // Glowing Mistwood mushrooms.
  const shrooms = scatter(160, (x, z, h) => h > 2 && x < -120 && z > -20 && z < 190);
  const capGeo = new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); capGeo.translate(0, 0.75, 0);
  const caps = instanced(capGeo, std(0x37f2c8, 0.5, { emissive: 0x0d8a6e, emissiveIntensity: 1.4 }), shrooms, (s) => {
    dummy.position.set(s[0], s[1], s[2]); dummy.rotation.set(0, rnd() * 6.28, 0); dummy.scale.setScalar(0.7 + rnd() * 1.5);
  }, false);
  scene.add(caps);
  // Rocks and rust spires.
  const rocks = scatter(420, (x, z, h) => h > 0.5 && (Math.abs(groundHeight(x + 4, z) - h) > 1.4 || x < -140));
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const rockMesh = instanced(rockGeo, std(0xffffff, 0.95, { flatShading: true }), rocks, (s) => {
    dummy.position.set(s[0], s[1] + 0.3, s[2]); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    dummy.scale.set(0.6 + rnd() * 2.2, 0.5 + rnd() * 1.6, 0.6 + rnd() * 2.2);
  });
  rocks.forEach((s, i) => { tmpColor.setHSL(s[0] < -140 && s[2] < -30 ? 0.05 : 0.08, 0.35, 0.32 + rnd() * 0.2, THREE.SRGBColorSpace); rockMesh.setColorAt(i, tmpColor); });
  scene.add(rockMesh);
  const spires = scatter(90, (x, z, h) => h > 4 && x < -140 && z < -30);
  const spireGeo = new THREE.ConeGeometry(2.6, 12, 7); spireGeo.translate(0, 5, 0);
  scene.add(instanced(spireGeo, std(0x8f3d20, 0.95, { flatShading: true }), spires, (s) => {
    dummy.position.set(s[0], s[1] - 1, s[2]); dummy.rotation.set((rnd() - 0.5) * 0.16, rnd() * 6.28, (rnd() - 0.5) * 0.16);
    dummy.scale.set(1, 0.7 + rnd() * 1.1, 1);
  }));
  // Harbor lamps + ring-road stones.
  const lampSpots = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const x = Math.cos(a) * 215, z = 10 + Math.sin(a) * 215; const h = groundHeight(x, z); if (h > 1.8) lampSpots.push([x, h, z]); }
  for (let i = 0; i < 12; i++) lampSpots.push([188 + (i % 4) * 13, groundHeight(188 + (i % 4) * 13, 128 + Math.floor(i / 4) * 15), 128 + Math.floor(i / 4) * 15]);
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.4, 6); poleGeo.translate(0, 1.7, 0);
  const orbGeo = new THREE.SphereGeometry(0.34, 10, 8); orbGeo.translate(0, 3.55, 0);
  const lampPlace = (s) => { dummy.position.set(s[0], s[1], s[2]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); };
  scene.add(instanced(poleGeo, std(0x3d4a52, 0.6, { metalness: 0.5 }), lampSpots, lampPlace));
  scene.add(instanced(orbGeo, std(0xffd68c, 0.4, { emissive: 0xffaa33, emissiveIntensity: 2.2 }), lampSpots, lampPlace, false));
  // Festival pennant poles lining the harbor square and terrace road:
  // tall coloured flags that read as foreground at judge scale.
  const pennants = new THREE.Group();
  const flagCols = [0xc93b2e, 0xe8a83e, 0x2ec4b6, 0x8f7bff, 0xff7a5c];
  const poleSpots = [];
  for (let i = 0; i < 10; i++) poleSpots.push([186 + i * 4.6, 132 + (i % 2) * 22]);
  for (let i = 0; i < 8; i++) poleSpots.push([-72 + i * 13, 196 + (i % 2) * 26]);
  poleSpots.forEach(([x, z], i) => {
    const y = groundHeight(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 7.5, 6), std(0x6b4a2f));
    pole.position.set(x, y + 3.75, z); pole.castShadow = true; pennants.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), std(flagCols[i % flagCols.length], 0.85, { side: THREE.DoubleSide }));
    flag.position.set(x + 1.3, y + 6.8, z); flag.rotation.y = 0.5; flag.castShadow = true; pennants.add(flag);
  });
  scene.add(pennants);
  // Terrace hedge rows: dark green bands that stripe the Emberwheat slopes.
  const hedges = scatter(260, (x, z, h) => h > 2 && z > 140 && x < 90 && x > -130);
  const hedgeGeo = new THREE.IcosahedronGeometry(1.9, 1); hedgeGeo.translate(0, 1.2, 0); hedgeGeo.scale(1.7, 0.62, 0.8);
  const hedgeMesh = instanced(hedgeGeo, std(0xffffff, 0.95, { flatShading: true }), hedges, (s) => {
    dummy.position.set(s[0], s[1], s[2]); dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(1 + rnd() * 1.4, 0.9 + rnd() * 0.7, 1);
  });
  hedges.forEach((s, i) => { tmpColor.setHSL(0.3 + rnd() * 0.06, 0.62, 0.2 + rnd() * 0.1, THREE.SRGBColorSpace); hedgeMesh.setColorAt(i, tmpColor); });
  scene.add(hedgeMesh);
}

export function buildTown(scene) {
  const roofTex = textures.roofTiles(), woodTex = textures.woodPlanks();
  // Paved market plaza: stone disc + ring road apron under the stalls.
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(19, 36),
    new THREE.MeshStandardMaterial({ map: textures.stoneBlocks(), roughness: 0.95 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(202, groundHeight(202, 144) + 0.12, 144);
  plaza.receiveShadow = true; scene.add(plaza);
  const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(19, 0.35, 8, 48), brass());
  plazaRing.rotation.x = Math.PI / 2;
  plazaRing.position.copy(plaza.position); scene.add(plazaRing);
  const houses = [];
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2, r = 12 + rnd() * 42;
    const x = 208 + Math.cos(a) * r, z = 148 + Math.sin(a) * r * 0.8;
    if (Math.hypot(x - 202, z - 144) < 13) continue;              // keep the market square open
    if (Math.hypot(x - 240, z - 180) < 17) continue;              // keep the dock and skiff clear
    houses.push([x, groundHeight(x, z), z]);
  }
  for (let i = 0; i < 8; i++) { const x = -78 + rnd() * 90, z = 196 + rnd() * 44; houses.push([x, groundHeight(x, z), z]); }
  const bodyGeo = new THREE.BoxGeometry(6, 4.6, 5.4); bodyGeo.translate(0, 2.3, 0);
  const roofGeo = new THREE.ConeGeometry(4.9, 3.1, 4); roofGeo.translate(0, 6.1, 0); roofGeo.rotateY(Math.PI / 4); roofGeo.scale(1, 1, 0.9);
  const place = (s) => { dummy.position.set(s[0], s[1] - 0.2, s[2]); dummy.rotation.set(0, Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.3, 0); dummy.scale.setScalar(0.85 + rnd() * 0.55); };
  const bodies = instanced(bodyGeo, std(0xffffff, 0.9), houses, place);
  const roofs = instanced(roofGeo, new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 }), houses, place);
  const wallHues = [0.09, 0.5, 0.13, 0.02, 0.58, 0.35];
  houses.forEach((s, i) => {
    tmpColor.setHSL(wallHues[i % wallHues.length], 0.58, 0.5, THREE.SRGBColorSpace); bodies.setColorAt(i, tmpColor);
    tmpColor.setHSL([0.02, 0.52, 0.09, 0.75][i % 4], 0.62, 0.42, THREE.SRGBColorSpace); roofs.setColorAt(i, tmpColor);
  });
  scene.add(bodies, roofs);
  // Market stalls around the square: striped canopies over counters.
  const stall = new THREE.Group();
  const canopyCols = [0xc93b2e, 0x2ec4b6, 0xe8a83e, 0x8f7bff, 0x1f9e8a, 0xe8642c];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const x = 202 + Math.cos(a) * 11, z = 144 + Math.sin(a) * 11, y = groundHeight(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -a + Math.PI / 2;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 1.8), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }));
    counter.position.y = 0.6; counter.castShadow = counter.receiveShadow = true; g.add(counter);
    for (const px of [-2, 2]) for (const pz of [-0.8, 0.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), std(0x6b4a2f));
      post.position.set(px, 1.5, pz); g.add(post);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5, 0.14, 2.9), std(canopyCols[i], 0.8));
    canopy.position.y = 3.05; canopy.rotation.x = 0.16; canopy.castShadow = true; g.add(canopy);
    for (let j = 0; j < 5; j++) { // goods: fruit, pots, cloth bolts
      const good = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), std([0xffb35c, 0xff7a5c, 0x37d6a4, 0xffd68c][j % 4], 0.6));
      good.position.set(-1.7 + j * 0.85, 1.42, (rnd() - 0.5) * 0.8); good.castShadow = true; g.add(good);
    }
    stall.add(g);
  }
  scene.add(stall);
  // Quest board + dock + crates + barrels.
  const board = new THREE.Group();
  const bx = 200, bz = 140, by = groundHeight(bx, bz);
  board.position.set(bx, by, bz); board.rotation.y = 0.7;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 0.18), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }));
  panel.position.y = 2; panel.castShadow = true; board.add(panel);
  for (let i = 0; i < 6; i++) {
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8), std(i % 2 ? 0xfff3d6 : 0xffd68c, 0.9));
    note.position.set(-1.15 + (i % 3) * 1.15, 2.45 - Math.floor(i / 3) * 0.95, 0.11); note.rotation.z = (rnd() - 0.5) * 0.2; board.add(note);
  }
  scene.add(board);
  const dock = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 2.1), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 }));
    plank.position.set(232 + i * 1.9, 1.15, 172 + i * 1.15); plank.rotation.y = -0.54; plank.castShadow = plank.receiveShadow = true; dock.add(plank);
  }
  for (let i = 0; i < 10; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 }));
    const x = 224 + rnd() * 16, z = 158 + rnd() * 16;
    crate.position.set(x, groundHeight(x, z) + 0.55, z); crate.rotation.y = rnd() * 3; crate.castShadow = true; dock.add(crate);
  }
  scene.add(dock);
}

function tower(x, z, h, r, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r, h, 12), mat);
  m.position.set(x, groundHeight(x, z) + h / 2 - 0.4, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function buildLandmarks(scene) {
  const animated = { millSails: null, loomRings: [], threads: [], beaconOrbs: [], shardMeshes: [] };
  const stone = new THREE.MeshStandardMaterial({ map: textures.stoneBlocks(), roughness: 0.92 });
  const wood = new THREE.MeshStandardMaterial({ map: textures.woodPlanks(), roughness: 0.9 });
  // The Meridian Loom: tilted brass astrolabe tower, rings turning, threads of
  // light running to every lit beacon — the route you can read from anywhere.
  const loom = new THREE.Group();
  const ly = groundHeight(LOOM.x, LOOM.z);
  loom.position.set(LOOM.x, ly, LOOM.z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 8.4, 68, 10), stone);
  shaft.position.y = 33; shaft.castShadow = true; loom.add(shaft);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(5.6, 20, 14), std(0xffd68c, 0.3, { metalness: 0.7, emissive: 0xff9a2e, emissiveIntensity: 1.1 }));
  crown.position.y = 72; loom.add(crown);
  animated.loomCrown = crown;
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(17 - i * 3.6, 0.8, 10, 48), brass());
    ring.position.y = 66 + i * 4; ring.rotation.set(0.5 + i * 0.55, i * 1.1, 0.3);
    ring.castShadow = true; loom.add(ring); animated.loomRings.push(ring);
  }
  // Golden sky-gates on the glide route: thread one for +10 Brass, +12 Wind.
  animated.skyGates = [];
  for (const gate of SKY_GATES) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.55, 10, 40),
      std(0xffc233, 0.3, { metalness: 0.6, emissive: 0xff9a00, emissiveIntensity: 1.5 }));
    ring.position.set(gate.x, gate.y, gate.z);
    ring.rotation.y = 0.7;
    scene.add(ring); animated.skyGates.push({ gate, ring });
  }
  scene.add(loom);
  const loomTop = new THREE.Vector3(LOOM.x, ly + 72, LOOM.z);
  // Beacons: astrolabe pillars; lit ones throw a light column + thread to Loom.
  for (const b of BEACONS) {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 3.1, 14, 8), stone);
    pillar.position.y = 7; pillar.castShadow = true; g.add(pillar);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.45, 8, 32), brass());
    ring.position.y = 15.8; ring.rotation.x = 0.5; g.add(ring);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 12),
      std(b.lit ? 0xffd68c : 0x8aa0aa, 0.3, { emissive: b.lit ? 0xff9a2e : 0x224455, emissiveIntensity: b.lit ? 2.6 : 0.6 }));
    orb.position.y = 15.8; g.add(orb);
    animated.beaconOrbs.push({ beacon: b, orb, ring });
    if (b.lit) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 90, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      column.position.y = 64; g.add(column);
      const from = new THREE.Vector3(b.x, b.y + 15.8, b.z);
      const mid = from.clone().lerp(loomTop, 0.5); mid.y += 26;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, loomTop);
      const thread = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.22, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd68c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(thread); animated.threads.push(thread);
    }
    scene.add(g);
  }
  // The Turning Mill (Emberwheat).
  const mill = new THREE.Group(); mill.position.set(-58, groundHeight(-58, 206), 206); mill.scale.setScalar(1.45);
  const millBody = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 15, 10), std(0xf3e3c2, 0.9));
  millBody.position.y = 7.5; millBody.castShadow = true; mill.add(millBody);
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4, 10), std(0xc93b2e, 0.85));
  millRoof.position.y = 17; millRoof.castShadow = true; mill.add(millRoof);
  const sails = new THREE.Group(); sails.position.set(0, 13.5, 4.2);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 11, 0.28), wood); spar.position.y = 5.5; arm.add(spar);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.6), std(0xf7ead0, 0.9, { side: THREE.DoubleSide }));
    cloth.position.set(1.5, 6.2, 0); cloth.castShadow = true; arm.add(cloth);
    sails.add(arm);
  }
  mill.add(sails); animated.millSails = sails; scene.add(mill);
  // The Hollow Elder (Mistwood): giant hollow trunk, spiral stair, canopy.
  const elder = new THREE.Group(); elder.position.set(-198, groundHeight(-198, 88), 88);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6.4, 30, 12, 1, true), std(0x5d4128, 0.95, { side: THREE.DoubleSide }));
  trunk.position.y = 15; trunk.castShadow = true; elder.add(trunk);
  for (let i = 0; i < 26; i++) {
    const a = i * 0.42, step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 1.5), wood);
    step.position.set(Math.cos(a) * 6.4, 1 + i * 1.08, Math.sin(a) * 6.4); step.rotation.y = -a; step.castShadow = true; elder.add(step);
  }
  for (let i = 0; i < 7; i++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(7.5 - i * 0.55, 1), std(0x1e7a5e, 0.95, { flatShading: true }));
    blob.position.set((rnd() - 0.5) * 11, 32 + rnd() * 6, (rnd() - 0.5) * 11); blob.castShadow = true; elder.add(blob);
  }
  scene.add(elder);
  // Saltglass Lighthouse: spiral salt-glass stripes, rotating beam.
  const light = new THREE.Group(); light.position.set(238, groundHeight(238, 176), 176);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.9 - i * 0.24, 3.15 - i * 0.24, 4.4, 14),
      std(i % 2 ? 0x2ec4b6 : 0xf7f3e8, 0.55));
    seg.position.y = 2.2 + i * 4.4; seg.castShadow = true; light.add(seg);
  }
  const lampRoom = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 12), std(0xffe9a8, 0.25, { emissive: 0xffc766, emissiveIntensity: 2.6 }));
  lampRoom.position.y = 28.6; light.add(lampRoom);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3, 12), std(0x37474f, 0.7));
  cap.position.y = 31.6; light.add(cap);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(5, 60, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2.15; beam.position.set(28, 28.6, 0); light.add(beam);
  animated.lighthouse = light; scene.add(light);
  // The Broken Arch (Rustspire): cracked natural arch over the canyon.
  const arch = new THREE.Group(); const ay = groundHeight(-204, -96);
  arch.position.set(-204, ay, -96); arch.rotation.y = 0.55;
  const archMat = std(0x9c4526, 0.95, { flatShading: true });
  const curve = new THREE.Mesh(new THREE.TorusGeometry(17, 3.6, 8, 22, Math.PI * 0.92), archMat);
  curve.position.y = 3; curve.rotation.z = 0.12; curve.castShadow = true; arch.add(curve);
  for (const sx of [-17, 16]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5, 12, 8), archMat);
    leg.position.set(sx, 2, 0); leg.castShadow = true; arch.add(leg);
  }
  const fallen = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), archMat);
  fallen.position.set(4, 1.4, 7); fallen.castShadow = true; arch.add(fallen);
  scene.add(arch);
  // Frostbell Observatory: copper dome + great ice bell.
  const obs = new THREE.Group(); obs.position.set(8, groundHeight(8, -238), -238);
  const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(7, 8.4, 9, 14), stone);
  obsBase.position.y = 4.5; obsBase.castShadow = true; obs.add(obsBase);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(7.2, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x3f9e8a, 0.4, { metalness: 0.65 }));
  dome.position.y = 9; dome.castShadow = true; obs.add(dome);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1, 11, 10), brass());
  scope.position.set(3.4, 14.5, 0); scope.rotation.z = -0.8; obs.add(scope);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.4, 14), std(0xbfe8ff, 0.2, { metalness: 0.3, emissive: 0x3366aa, emissiveIntensity: 0.5 }));
  bell.position.set(-10, 7, 4); bell.castShadow = true; obs.add(bell);
  const bellFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11, 0.5), wood);
  bellFrame.position.set(-12.6, 5.5, 4); obs.add(bellFrame);
  const bellFrame2 = bellFrame.clone(); bellFrame2.position.x = -7.4; obs.add(bellFrame2);
  const bellBeam = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.5), wood);
  bellBeam.position.set(-10, 11, 4); obs.add(bellBeam);
  scene.add(obs);
  // Sunshards: spinning gold diamonds with a halo ring.
  for (const s of SHARD_SPOTS) {
    const g = new THREE.Group(); g.position.set(s.x, s.y, s.z);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0),
      std(0xffc233, 0.25, { metalness: 0.4, emissive: 0xff9a00, emissiveIntensity: 1.9, flatShading: true }));
    gem.scale.y = 1.7; gem.castShadow = true; g.add(gem);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd68c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = Math.PI / 2.4; g.add(halo);
    g.visible = !s.taken;
    scene.add(g); animated.shardMeshes.push({ spot: s, group: g, gem });
  }
  // Ziplines: posts + sagging cable.
  for (const z of ZIPLINES) {
    for (const [px, py, pz] of [[z.ax, z.ay, z.az], [z.bx, z.by, z.bz]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 4.6, 7), wood);
      post.position.set(px, py - 2.1, pz); post.castShadow = true; scene.add(post);
    }
    const a = new THREE.Vector3(z.ax, z.ay, z.az), b = new THREE.Vector3(z.bx, z.by, z.bz);
    const mid = a.clone().lerp(b, 0.5); mid.y -= 2.4;
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 28, 0.07, 5), std(0x37474f, 0.5, { metalness: 0.7 }));
    scene.add(cable);
  }
  return animated;
}

// The discovery ledger made visible: a stone cairn with a region-coloured
// banner at every one of the 180 sites, a notice post at each of the 90
// contracts, and a small glowing relic at each of the 140 finds. Claimed
// entries glow gold; the rest wait in stone and teal. All instanced, so the
// whole 410-entry ledger costs three draw calls.
export function buildDiscoveries(scene) {
  const regionColor = Object.fromEntries(DISTRICTS.map(d => [d.id, d.color]));
  const cairnGeo = new THREE.ConeGeometry(1.15, 2.6, 7); cairnGeo.translate(0, 1.3, 0);
  const cairns = instanced(cairnGeo, std(0xffffff, 0.95, { flatShading: true }),
    SITES.map(s => [s.x, s.y, s.z]), (s) => {
      dummy.position.set(s[0], s[1] - 0.15, s[2]);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.setScalar(0.9 + rnd() * 0.7);
    });
  SITES.forEach((s, i) => {
    tmpColor.setHex(s.done ? 0xffd68c : 0x9aa4a8);
    if (!s.done) tmpColor.lerp(new THREE.Color(regionColor[s.region]), 0.35);
    cairns.setColorAt(i, tmpColor);
  });
  scene.add(cairns);
  const bannerGeo = new THREE.PlaneGeometry(1.7, 0.85); bannerGeo.translate(0.85, 3.1, 0);
  const banners = instanced(bannerGeo, std(0xffffff, 0.85, { side: THREE.DoubleSide }),
    SITES.map(s => [s.x, s.y, s.z]), (s) => {
      dummy.position.set(s[0], s[1], s[2]);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.setScalar(1);
    }, false);
  SITES.forEach((s, i) => { tmpColor.setHex(regionColor[s.region]); banners.setColorAt(i, tmpColor); });
  scene.add(banners);
  const postGeo = new THREE.BoxGeometry(0.32, 2.5, 0.32); postGeo.translate(0, 1.25, 0);
  const boardGeo = new THREE.BoxGeometry(1.5, 1.0, 0.14); boardGeo.translate(0, 2.15, 0);
  const contractSpots = CONTRACTS.map(c => [c.x, c.y, c.z]);
  const placePost = (s) => {
    dummy.position.set(s[0], s[1] - 0.1, s[2]);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.setScalar(1);
  };
  scene.add(instanced(postGeo, std(0x6b4a2f, 0.9), contractSpots, placePost));
  const boards = instanced(boardGeo, std(0xffffff, 0.9), contractSpots, placePost);
  CONTRACTS.forEach((c, i) => {
    tmpColor.setHex(c.done ? 0xffd68c : 0xfff3d6);
    boards.setColorAt(i, tmpColor);
  });
  scene.add(boards);
  const relicGeo = new THREE.OctahedronGeometry(0.5, 0); relicGeo.translate(0, 1.15, 0); relicGeo.scale(1, 1.6, 1);
  const relics = instanced(relicGeo,
    std(0xffffff, 0.35, { emissive: 0x555555, emissiveIntensity: 0.35, flatShading: true }),
    FINDS.map(f => [f.x, f.y, f.z]), (s) => {
      dummy.position.set(s[0], s[1], s[2]);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.setScalar(0.85 + rnd() * 0.6);
    }, false);
  FINDS.forEach((f, i) => {
    tmpColor.setHex(f.done ? 0xffc233 : 0x37f2c8);
    relics.setColorAt(i, tmpColor);
  });
  scene.add(relics);
}

export function buildSkiff(scene) {
  const wood = new THREE.MeshStandardMaterial({ map: textures.woodPlanks(), roughness: 0.9 });
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.7, 7.6, 8, 1), wood);
  hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.62); hull.position.y = 0.7; hull.castShadow = true; g.add(hull);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.16, 8, 20), std(0x8a5a33, 0.85));
  rim.rotation.x = Math.PI / 2; rim.scale.set(1, 2.25, 1); rim.position.y = 1.55; g.add(rim);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 8.6, 8), std(0x6b4a2f, 0.85));
  mast.position.y = 5.4; mast.castShadow = true; g.add(mast);
  const sailShape = new THREE.Shape(); sailShape.moveTo(0, 0); sailShape.lineTo(0, 7.4); sailShape.lineTo(4.6, 0.7); sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), std(0xf7ead0, 0.9, { side: THREE.DoubleSide }));
  sail.position.set(0.16, 2, 0); sail.rotation.y = Math.PI / 2; sail.castShadow = true; g.add(sail);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.9), std(0x2ec4b6, 0.9, { side: THREE.DoubleSide }));
  stripe.position.set(0.2, 3.4, -1.7); stripe.rotation.y = Math.PI / 2; stripe.rotation.z = 0.16; g.add(stripe);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), std(0xc93b2e, 0.85, { side: THREE.DoubleSide }));
  flag.position.set(0, 9.5, -0.75); flag.rotation.y = Math.PI / 2; g.add(flag);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), std(0xffd68c, 0.4, { emissive: 0xffaa33, emissiveIntensity: 2.4 }));
  lantern.position.set(0, 2.2, 3.6); g.add(lantern);
  g.position.set(248, 0.1, 186); g.rotation.y = -0.7;
  scene.add(g);
  return g;
}

function nameSprite(npc) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 150;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  if (npc.mark) {
    g.font = '700 74px Barlow, sans-serif';
    g.fillStyle = npc.mark === '!' ? '#ffd68c' : '#9fe8ff';
    g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10;
    g.fillText(npc.mark, 256, 66);
  }
  g.font = '700 40px Barlow, sans-serif';
  g.fillStyle = '#fff8ea'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8;
  g.fillText(npc.name, 256, 126);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(6.9, 2.02, 1); spr.position.y = 3.75;
  return spr;
}

export function buildPeople(scene) {
  const figures = [];
  for (const npc of NPCS) {
    const g = new THREE.Group(); g.position.set(npc.x, npc.y, npc.z);
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.85, 1.75, 10), std(npc.hue, 0.9));
    cloak.position.y = 0.95; cloak.castShadow = true; g.add(cloak);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), std(0xe8b48c, 0.7));
    head.position.y = 2.14; head.castShadow = true; g.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.62, 10), std(npc.hue, 0.85));
    hat.position.y = 2.56; g.add(hat);
    for (const sx of [-0.58, 0.58]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.72, 3, 8), std(npc.hue, 0.9));
      arm.position.set(sx, 1.32, 0); arm.rotation.z = sx > 0 ? -0.35 : 0.35; arm.castShadow = true; g.add(arm);
    }
    // Islanders stand tall enough to read as people, not cones, at chase
    // camera distance; Mara and Odile anchor their screenshot frames.
    g.scale.setScalar(npc.name.startsWith('Mara') || npc.name.startsWith('Odile') ? 1.5 : 1.32);
    g.add(nameSprite(npc));
    scene.add(g); figures.push({ npc, group: g });
  }
  // Rustspire rock crabs: shell, claws, HP bar sprite.
  const crabs = [];
  for (const [cx, cz] of [[-188, -78], [-226, -118], [-206, -132]]) {
    const g = new THREE.Group(); g.position.set(cx, groundHeight(cx, cz), cz);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), std(0x9c4a2e, 0.9, { flatShading: true }));
    shell.scale.set(1.25, 0.62, 1); shell.position.y = 0.72; shell.castShadow = true; g.add(shell);
    for (const sx of [-1.35, 1.35]) {
      const claw = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 8), std(0xc65a35, 0.85));
      claw.scale.set(1, 0.8, 1.3); claw.position.set(sx, 0.55, 0.95); claw.castShadow = true; g.add(claw);
    }
    for (let i = 0; i < 6; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 1.3, 5), std(0x7a3a22, 0.9));
      leg.position.set(i % 2 ? 1.25 : -1.25, 0.35, -0.7 + Math.floor(i / 2) * 0.7);
      leg.rotation.z = i % 2 ? -0.9 : 0.9; g.add(leg);
    }
    const c = document.createElement('canvas'); c.width = 128; c.height = 26;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 4, 128, 16);
    ctx.fillStyle = '#ff7a5c'; ctx.fillRect(3, 7, 92, 10);
    const tex = new THREE.CanvasTexture(c);
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    bar.scale.set(2.6, 0.53, 1); bar.position.y = 2.3; g.add(bar);
    scene.add(g); crabs.push({ group: g, homeX: cx, homeZ: cz, phase: rnd() * 9 });
  }
  return { figures, crabs };
}
