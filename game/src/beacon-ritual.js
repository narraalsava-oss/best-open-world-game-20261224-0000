// beacon-ritual.js — lighting one of the 5 Beacons of the Atlas. The rite
// wakes the astrolabe orb, raises a column of light, throws a thread of
// light back to the Meridian Loom crown (the route you can read from
// anywhere on the isle) and pays the warden +60 Brass.
import * as THREE from 'three';
import { groundHeight, LOOM } from './world.js';
import { REWARDS } from './harbor-economy.js';

export function lightBeaconRitual(scene, animated, beacon, player, allBeacons) {
  if (beacon.lit) return null;
  beacon.lit = true;
  const entry = animated.beaconOrbs.find(e => e.beacon === beacon);
  if (entry) {
    entry.orb.material.color.setHex(0xffd68c);
    entry.orb.material.emissive.setHex(0xff9a2e);
    entry.orb.material.emissiveIntensity = 2.6;
  }
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 3.4, 110, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  column.position.set(beacon.x, beacon.y + 64, beacon.z);
  scene.add(column);
  const from = new THREE.Vector3(beacon.x, beacon.y + 15, beacon.z);
  const top = new THREE.Vector3(LOOM.x, groundHeight(LOOM.x, LOOM.z) + 72, LOOM.z);
  const mid = from.clone().lerp(top, 0.5); mid.y += 34;
  const thread = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, top), 48, 0.3, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd68c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scene.add(thread);
  player.brass += REWARDS.beacon;
  const lit = allBeacons.filter(b => b.lit).length;
  return {
    lit,
    total: allBeacons.length,
    message: `▲ ${beacon.name} lit! Beacons ${lit}/${allBeacons.length} · +${REWARDS.beacon} Brass`,
  };
}
