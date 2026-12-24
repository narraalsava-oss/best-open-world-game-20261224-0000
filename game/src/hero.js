// hero.js — the Tidewarden: hooded cloak, brass lantern, flowing scarf and the
// great red-amber canvas glider. Procedural run / glide / climb / sail poses.
import * as THREE from 'three';
import { textures } from './world.js';

const std = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra });

export function buildHero() {
  const g = new THREE.Group();
  g.name = 'tidewarden-hero';
  const cloakMat = std(0x0ea5b7, 0.85, { emissive: 0x06424d, emissiveIntensity: 0.55 });
  const trimMat = std(0xffd68c, 0.5, { metalness: 0.45 });
  // Cloak: tapered lathe so it flares like cloth, not a cone primitive.
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.34 + Math.pow(t, 1.7) * 0.52, 1.78 - t * 1.55)); }
  const cloak = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), cloakMat);
  cloak.castShadow = true; g.add(cloak);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.09, 8, 20), std(0x6b4a2f, 0.8));
  belt.rotation.x = Math.PI / 2; belt.position.y = 1.06; g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.08), trimMat);
  buckle.position.set(0, 1.06, 0.5); g.add(buckle);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.5, 4, 12), cloakMat);
  chest.position.y = 1.72; chest.castShadow = true; g.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), std(0xeebd96, 0.65));
  head.position.y = 2.42; head.castShadow = true; g.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.95, 14, 1, true), std(0xc93b2e, 0.88, { side: THREE.DoubleSide, emissive: 0x4d0f08, emissiveIntensity: 0.5 }));
  hood.position.set(0, 2.62, -0.06); hood.rotation.x = -0.18; hood.castShadow = true; g.add(hood);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x3a2418, 0.9));
  hair.position.y = 2.5; g.add(hair);
  // Scarf: three linked segments that stream behind in the wind.
  const scarf = [];
  const scarfMat = std(0xffcf3f, 0.85, { side: THREE.DoubleSide, emissive: 0x6b4a00, emissiveIntensity: 0.45 });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.62 - i * 0.08, 1.0, 1, 3), scarfMat);
    seg.castShadow = true; g.add(seg); scarf.push(seg);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 8, 18), scarfMat);
  collar.rotation.x = Math.PI / 2.2; collar.position.y = 2.18; g.add(collar);
  // Arms and legs on pivots for the run cycle.
  const limbs = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -0.52 : 0.52;
    const armPivot = new THREE.Group(); armPivot.position.set(sx, 1.98, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.78, 3, 10), cloakMat);
    arm.position.y = -0.48; arm.castShadow = true; armPivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), std(0xeebd96, 0.65));
    hand.position.y = -1.02; armPivot.add(hand);
    g.add(armPivot); limbs['arm' + side] = armPivot;
    const legPivot = new THREE.Group(); legPivot.position.set(sx * 0.45, 0.95, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.72, 3, 10), std(0x4a3626, 0.9));
    leg.position.y = -0.46; leg.castShadow = true; legPivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.46), std(0x33241a, 0.85));
    boot.position.set(0, -0.92, 0.1); legPivot.add(boot);
    g.add(legPivot); limbs['leg' + side] = legPivot;
  }
  // Brass storm lantern on the belt, real point light for night.
  const lantern = new THREE.Group(); lantern.position.set(0.58, 1.02, 0.18);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.42, 8, 1, true), trimMat);
  lantern.add(cage);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), std(0xffd68c, 0.3, { emissive: 0xffaa33, emissiveIntensity: 3 }));
  lantern.add(flame);
  const light = new THREE.PointLight(0xffb35c, 0, 26, 1.8);
  lantern.add(light); g.add(lantern);
  // The glider: twin canvas wings on bamboo spars, folded on the back until
  // deployed. Wing shape is an authored outline, cloth texture procedural.
  const glider = new THREE.Group(); glider.position.set(0, 2.35, -0.28); glider.scale.setScalar(1.22);
  const clothMat = new THREE.MeshStandardMaterial({ map: textures.gliderCloth(), roughness: 0.85, side: THREE.DoubleSide });
  const wings = [];
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.9);
    shape.quadraticCurveTo(side * 2.4, 1.15, side * 4.6, 0.25);
    shape.quadraticCurveTo(side * 4.85, -0.35, side * 3.6, -0.62);
    shape.quadraticCurveTo(side * 1.7, -0.95, 0, -0.8);
    shape.closePath();
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), clothMat);
    wing.rotation.x = -Math.PI / 2; wing.castShadow = true;
    const pivot = new THREE.Group(); pivot.add(wing);
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.9, 7), std(0x8a6b45, 0.8));
    spar.rotation.z = Math.PI / 2; spar.position.set(side * 2.35, 0.04, 0.55); pivot.add(spar);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6), std(0x8a6b45, 0.8));
    strut.rotation.z = Math.PI / 2; strut.rotation.y = side * 0.32; strut.position.set(side * 1.6, 0.03, -0.35); pivot.add(strut);
    glider.add(pivot); wings.push(pivot);
  }
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 7), std(0x8a6b45, 0.8));
  keel.rotation.x = Math.PI / 2; glider.add(keel);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), clothMat);
  tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.02, -1.25); glider.add(tail);
  g.add(glider);
  return { group: g, limbs, scarf, glider, wings, lanternLight: light, cloak };
}

// Pose the hero for the current movement mode. phase advances with distance.
export function poseHero(hero, mode, phase, t, lean = 0) {
  const { limbs, scarf, wings, glider, group } = hero;
  const swing = Math.sin(phase);
  // Heroic proportions: the warden reads at chase-camera distance.
  group.scale.setScalar(mode === 'glide' ? 1.32 : mode === 'zipline' ? 1.28 : 1.18);
  if (mode === 'glide' || mode === 'zipline') {
    limbs.armL.rotation.set(-2.6, 0, 0.9); limbs.armR.rotation.set(-2.6, 0, -0.9);
    limbs.legL.rotation.x = 0.5; limbs.legR.rotation.x = 0.72;
    group.rotation.x = mode === 'glide' ? 0.42 : 0.08;
    glider.visible = mode === 'glide';
    wings[0].rotation.z = 0.1 + Math.sin(t * 2.2) * 0.045;
    wings[1].rotation.z = -0.1 - Math.sin(t * 2.2) * 0.045;
  } else if (mode === 'run' || mode === 'walk') {
    const amp = mode === 'run' ? 1.05 : 0.62;
    limbs.armL.rotation.set(swing * amp, 0, 0.14); limbs.armR.rotation.set(-swing * amp, 0, -0.14);
    limbs.legL.rotation.x = -swing * amp; limbs.legR.rotation.x = swing * amp;
    group.rotation.x = mode === 'run' ? 0.16 : 0.05;
    glider.visible = false;
  } else if (mode === 'climb') {
    limbs.armL.rotation.set(-2.9 + swing * 0.5, 0, 0.3); limbs.armR.rotation.set(-2.9 - swing * 0.5, 0, -0.3);
    limbs.legL.rotation.x = -0.7 - swing * 0.4; limbs.legR.rotation.x = -0.7 + swing * 0.4;
    group.rotation.x = -0.22; glider.visible = false;
  } else if (mode === 'sail') {
    limbs.armL.rotation.set(-0.7, 0, 0.5); limbs.armR.rotation.set(-1.15, 0, -0.25);
    limbs.legL.rotation.x = 0.12; limbs.legR.rotation.x = -0.12;
    group.rotation.x = 0.04; glider.visible = false;
  } else { // idle / talk
    const breathe = Math.sin(t * 1.7) * 0.05;
    limbs.armL.rotation.set(breathe, 0, 0.16); limbs.armR.rotation.set(-breathe, 0, -0.16);
    limbs.legL.rotation.x = 0.04; limbs.legR.rotation.x = -0.04;
    group.rotation.x = 0; glider.visible = false;
  }
  group.rotation.z = lean;
  // Scarf streams backward, more when moving fast or gliding.
  const stream = mode === 'glide' ? 1.25 : mode === 'run' ? 0.85 : 0.35;
  scarf.forEach((seg, i) => {
    seg.position.set(Math.sin(t * 6 + i * 1.4) * 0.09 * (i + 1), 2.14 - i * 0.3 * (1.3 - stream), -0.3 - i * 0.5 * stream);
    seg.rotation.x = -0.5 - stream * 0.85 + Math.sin(t * 7 + i * 1.7) * 0.16;
  });
}
