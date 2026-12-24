// main.js — boots the renderer, assembles the isle, runs movement physics
// (foot, sprint, jump, glide, climb, zipline, skiff), interactions, the day
// cycle and the deterministic ?shot=1..4 framings used for screenshots.
// Every shot state is a reachable moment of the real game.
import * as THREE from 'three';
import { groundHeight, districtAt, buildTerrain, buildSea, Atmosphere, LOOM } from './world.js';
import { buildVegetation, buildTown, buildLandmarks, buildSkiff, buildPeople } from './props.js';
import { buildHero, poseHero } from './hero.js';
import { SHARD_SPOTS, BEACONS, LANDMARKS, NPCS, QUESTS, ZIPLINES, SHOP_ITEMS, player } from './quests.js';
import { initInput, keys, mouse, down } from './input.js';
import * as hud from './hud.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(shot ? 1.6 : Math.min(devicePixelRatio, 1.75)); // in-game supersampling
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 3200);
scene.add(buildTerrain());
const sea = buildSea(); scene.add(sea);
const atmo = new Atmosphere(scene, renderer);
buildVegetation(scene);
buildTown(scene);
const animated = buildLandmarks(scene);
const skiff = buildSkiff(scene);
const people = buildPeople(scene);
const hero = buildHero(); scene.add(hero.group);

// A mid-journey save: 17 of 24 Sunshards already gathered, 7 still glittering.
const REMAINING = new Set([12, 16, 17, 20, 21, 22, 23]);
SHARD_SPOTS.forEach((s, i) => { s.taken = !REMAINING.has(i); });
animated.shardMeshes.forEach(({ spot, group }) => group.visible = !spot.taken);

const state = {
  pos: new THREE.Vector3(202, groundHeight(202, 154), 154),
  vel: new THREE.Vector3(), yaw: Math.PI, mode: 'idle', phase: 0,
  hour: 10.4, weather: 'clear', weatherLabel: 'Clear', questVerb: 'Reach the marker',
  grounded: true, zipline: null, zipT: 0, sailing: false, started: false,
  camOffset: 0, camDist: null, dialogUntil: 0, crabCooldown: 0, envTimer: 0,
};
mouse.yaw = Math.PI; mouse.pitch = 0.34;

function buyItem(i) {
  const item = SHOP_ITEMS[i];
  if (player.owned.has(item.key)) { hud.toast(`${item.name} already in your pack`); return; }
  if (player.brass < item.price) { hud.toast(`Not enough Brass for ${item.name}`); return; }
  player.brass -= item.price; player.owned.add(item.key);
  if (item.key === 'charm') { player.staminaMax += 30; player.stamina += 30; }
  hud.toast(`Bought ${item.name} · Brass ${player.brass}`);
  hud.setShop(true, buyItem);
}
function nearestInteract() {
  const p = state.pos;
  const near = (x, z, r) => Math.hypot(x - p.x, z - p.z) < r;
  for (const npc of NPCS) if (near(npc.x, npc.z, 5)) return { label: `Talk to ${npc.name.split(' ')[0]}`, act: () => {
    const line = npc.lines[Math.floor(Math.random() * npc.lines.length)];
    hud.showDialog(`${npc.name} · ${npc.role}`, line);
    state.dialogUntil = performance.now() / 1000 + 6;
    state.yaw = Math.atan2(npc.x - p.x, npc.z - p.z);
  } };
  for (const b of BEACONS) if (!b.lit && near(b.x, b.z, 6.5)) return { label: `Light the ${b.name}`, act: () => lightBeacon(b) };
  if (near(202, 144, 8)) return { label: 'Browse the Harbor Outfitter', act: () => hud.setShop(!hud.shopOpen(), buyItem) };
  for (const z of ZIPLINES) if (near(z.ax, z.az, 6)) return { label: `Ride the ${z.name}`, act: () => {
    state.zipline = z; state.zipT = 0; state.mode = 'zipline';
    hud.toast(`${z.name} — hold on, warden!`);
  } };
  if (near(skiff.position.x, skiff.position.z, 9) || near(240, 180, 8)) return {
    label: state.sailing ? 'Step ashore' : 'Sail the skiff',
    act: () => {
      state.sailing = !state.sailing;
      if (state.sailing) { state.pos.set(skiff.position.x, 1.6, skiff.position.z); hud.toast('Sail set! WASD to steer the skiff'); }
      else state.pos.set(238, groundHeight(238, 178), 178);
    } };
  return null;
}
function lightBeacon(b) {
  b.lit = true;
  const entry = animated.beaconOrbs.find(e => e.beacon === b);
  if (entry) { entry.orb.material.color.setHex(0xffd68c); entry.orb.material.emissive.setHex(0xff9a2e); entry.orb.material.emissiveIntensity = 2.4; }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 90, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  column.position.set(b.x, b.y + 52, b.z); scene.add(column);
  const from = new THREE.Vector3(b.x, b.y + 10.6, b.z);
  const top = new THREE.Vector3(LOOM.x, groundHeight(LOOM.x, LOOM.z) + 47, LOOM.z);
  const mid = from.clone().lerp(top, 0.5); mid.y += 26;
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, top), 40, 0.22, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd68c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })));
  player.brass += 60;
  hud.toast(`▲ ${b.name} lit! Beacons ${BEACONS.filter(x => x.lit).length}/5 · +60 Brass`, 5);
}

initInput(canvas, (code) => {
  if (!state.started && !shot) startGame();
  if (code === 'KeyE') { const it = nearestInteract(); if (it) it.act(); }
  if (code === 'KeyM') hud.setAtlas(!hud.atlasOpen(), state.pos);
  if (code === 'KeyQ') { const q = hud.cycleQuest(); hud.toast(`Tracking: ${q.title}`); }
  if (hud.shopOpen() && /^Digit[1-6]$/.test(code)) buyItem(Number(code.slice(5)) - 1);
});
function startGame() {
  state.started = true;
  hud.hideTitle();
  canvas.requestPointerLock?.();
}
document.getElementById('title').addEventListener('click', startGame);

const DISTRICT_WEATHER = { emberwheat: ['clear', 'Clear'], mistwood: ['mist', 'Low mist'], saltglass: ['clear', 'Sea breeze'], rustspire: ['dust', 'Dust storm'], frostbell: ['snow', 'Snowfall'] };

function stepPhysics(dt) {
  const p = state.pos;
  const forward = new THREE.Vector3(Math.sin(mouse.yaw), 0, Math.cos(mouse.yaw));
  const right = new THREE.Vector3(-forward.z, 0, forward.x);
  const move = new THREE.Vector3();
  if (down('KeyW', 'ArrowUp')) move.add(forward);
  if (down('KeyS', 'ArrowDown')) move.sub(forward);
  if (down('KeyD', 'ArrowRight')) move.add(right);
  if (down('KeyA', 'ArrowLeft')) move.sub(right);
  const moving = move.lengthSq() > 0;
  if (moving) move.normalize();
  const sprint = down('ShiftLeft', 'ShiftRight') && player.stamina > 1;
  const groundY = Math.max(groundHeight(p.x, p.z), 0.15);

  if (state.zipline) {
    const z = state.zipline;
    state.zipT += dt * 0.16;
    const t = Math.min(1, state.zipT);
    p.set(z.ax + (z.bx - z.ax) * t, z.ay + (z.by - z.ay) * t - Math.sin(t * Math.PI) * 2.4 - 2.6, z.az + (z.bz - z.az) * t);
    state.yaw = Math.atan2(z.bx - z.ax, z.bz - z.az);
    state.mode = 'zipline'; state.phase += dt * 2;
    if (t >= 1) { state.zipline = null; state.vel.set(0, 0, 0); hud.toast('Landed! The isle opens below you'); }
    return;
  }
  if (state.sailing) {
    const speed = (player.owned.has('sail') ? 17 : 12.5);
    if (moving) {
      p.addScaledVector(move, speed * dt);
      state.yaw = Math.atan2(move.x, move.z);
      skiff.rotation.y = state.yaw + Math.PI;
    }
    p.x = THREE.MathUtils.clamp(p.x, -420, 420); p.z = THREE.MathUtils.clamp(p.z, -420, 420);
    p.y = 1.55 + Math.sin(performance.now() / 700) * 0.14;
    skiff.position.set(p.x, p.y - 1.45, p.z);
    skiff.rotation.z = Math.sin(performance.now() / 900) * 0.045;
    state.mode = 'sail';
    return;
  }
  const airborne = p.y > groundY + 0.25;
  const gliding = airborne && down('Space') && state.vel.y < 2.5 && player.stamina > 0.5;
  if (gliding) {
    const drain = (player.owned.has('wing') ? 4.2 : 7) * dt;
    player.stamina = Math.max(0, player.stamina - drain);
    state.vel.y = Math.max(state.vel.y - 3.2 * dt, -3.4);           // gentle sink
    const glideDir = moving ? move : new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    p.addScaledVector(glideDir, 16.5 * dt);
    state.yaw = Math.atan2(glideDir.x, glideDir.z);
    state.mode = 'glide';
    // Thermals over Emberwheat and the Loom lift the wing.
    const thermal = Math.exp(-(((p.x + 30) ** 2 + (p.z - 215) ** 2) / 3600)) + Math.exp(-(((p.x) ** 2 + (p.z + 15) ** 2) / 2500));
    if (thermal > 0.35) state.vel.y += thermal * 7 * dt;
  } else {
    const slopeAhead = moving ? groundHeight(p.x + move.x * 2.2, p.z + move.z * 2.2) - groundHeight(p.x, p.z) : 0;
    const climbing = !airborne && moving && slopeAhead > 1.15 && player.stamina > 0.5;
    if (climbing) {
      player.stamina = Math.max(0, player.stamina - (player.owned.has('gloves') ? 3.5 : 7) * dt);
      p.addScaledVector(move, 3.1 * dt);
      p.y = Math.max(groundHeight(p.x, p.z), 0.15);
      state.yaw = Math.atan2(move.x, move.z);
      state.mode = 'climb'; state.phase += dt * 7;
    } else {
      const speed = sprint && moving ? 11.5 : 6.8;
      if (moving) {
        p.addScaledVector(move, speed * dt);
        state.yaw = Math.atan2(move.x, move.z);
        state.phase += dt * (sprint ? 13 : 9.5);
        if (sprint) player.stamina = Math.max(0, player.stamina - 6 * dt);
      }
      state.mode = airborne ? 'glide' : moving ? (sprint ? 'run' : 'walk') : 'idle';
      if (!airborne && down('Space') && state.grounded) { state.vel.y = 8.6; state.grounded = false; }
    }
  }
  state.vel.y -= 21 * dt;
  p.y += state.vel.y * dt;
  const floor = Math.max(groundHeight(p.x, p.z), 0.15);
  if (p.y <= floor) {
    if (state.vel.y < -17) { player.hp = Math.max(1, player.hp - 9); hud.toast('Hard landing! HP ' + Math.round(player.hp)); }
    p.y = floor; state.vel.y = 0; state.grounded = true;
    if (state.mode === 'glide' && !down('Space')) state.mode = moving ? 'walk' : 'idle';
  } else state.grounded = false;
  if (!down('ShiftLeft', 'ShiftRight') && state.mode !== 'glide' && state.mode !== 'climb')
    player.stamina = Math.min(player.staminaMax, player.stamina + 11 * dt);
  p.x = THREE.MathUtils.clamp(p.x, -430, 430); p.z = THREE.MathUtils.clamp(p.z, -430, 430);
}

function stepWorld(dt, t) {
  const p = state.pos;
  // Sunshard pickup.
  for (const { spot, group, gem } of animated.shardMeshes) {
    if (spot.taken) continue;
    gem.rotation.y += dt * 2.4;
    group.position.y = spot.y + Math.sin(t * 2 + spot.id) * 0.35;
    if (!shot && p.distanceTo(group.position) < 3.4) {
      spot.taken = true; group.visible = false;
      player.shards++; player.brass += 15;
      hud.toast(`◆ Sunshard found! ${player.shards}/24 · +15 Brass`, 4);
    }
  }
  for (const { beacon, orb, ring } of animated.beaconOrbs) {
    ring.rotation.y += dt * 0.5;
    if (beacon.lit) orb.material.emissiveIntensity = 2.2 + Math.sin(t * 3 + beacon.x) * 0.5;
  }
  animated.millSails.rotation.z += dt * 0.45;
  animated.loomRings.forEach((r, i) => { r.rotation.y += dt * (0.12 + i * 0.05); r.rotation.x += dt * 0.04; });
  animated.loomCrown.material.emissiveIntensity = 0.8 + Math.sin(t * 2) * 0.25;
  animated.lighthouse.rotation.y = Math.sin(t * 0.24) * 0.9;
  for (const { npc, group } of people.figures) {
    const wander = Math.sin(t * 0.16 + npc.phase) * 3.2;
    group.position.x = npc.homeX + wander;
    group.position.y = groundHeight(group.position.x, npc.homeZ);
    group.rotation.y = Math.cos(t * 0.16 + npc.phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (p.distanceTo(group.position) < 7) group.rotation.y = Math.atan2(p.x - group.position.x, p.z - group.position.z);
  }
  state.crabCooldown -= dt;
  for (const crab of people.crabs) {
    const a = t * 0.22 + crab.phase;
    crab.group.position.x = crab.homeX + Math.cos(a) * 5;
    crab.group.position.z = crab.homeZ + Math.sin(a * 1.3) * 4;
    crab.group.position.y = groundHeight(crab.group.position.x, crab.group.position.z);
    crab.group.rotation.y = -a;
    if (!shot && p.distanceTo(crab.group.position) < 2.6 && state.crabCooldown <= 0) {
      state.crabCooldown = 2.5; player.hp = Math.max(1, player.hp - 6);
      hud.toast(`Rock crab pinch! HP ${Math.round(player.hp)} — jump clear!`);
    }
  }
  for (const l of LANDMARKS) {
    if (!shot && !l.found && Math.hypot(l.x - p.x, l.z - p.z) < 30) {
      l.found = true; player.brass += 20;
      hud.toast(`Landmark discovered: ${l.name} · +20 Brass`, 4.5);
    }
  }
  const q = QUESTS[hud.questIndex];
  if (!q.done && Math.hypot(q.x - p.x, q.z - p.z) < 9 && state.started) {
    q.done = true; player.brass += 40; player.xp += 120;
    hud.toast(`Quest complete: ${q.title} · +40 Brass`, 5);
    const next = QUESTS.findIndex(x => !x.done);
    if (next >= 0) hud.setQuest(next);
  }
  const district = districtAt(p.x, p.z);
  if (!shot) hud.showBanner(district);
  if (!state.weatherLock) {
    const [kind, label] = DISTRICT_WEATHER[district.id];
    state.weather = kind; state.weatherLabel = label;
  }
  sea.material.uniforms.uTime.value = t;
}

// Deterministic screenshot framings — reachable game states, HUD numbers
// consistent across all four: Lv 7 · HP 84/100 · 17/24 · 3/5 · Brass 248.
function applyShot(id) {
  hud.hideTitle(); hud.hideControls();
  state.started = true; state.weatherLock = true;
  const set = (x, y, z, yaw, pitch, dist, offset, hour, weather, label, quest, verb, mode, stamina, banner) => {
    state.pos.set(x, y, z); state.yaw = yaw; mouse.yaw = yaw; mouse.pitch = pitch;
    state.camDist = dist; state.camOffset = offset;
    state.hour = hour; state.weather = weather; state.weatherLabel = label;
    hud.setQuest(quest); state.questVerb = verb; state.mode = mode;
    player.stamina = stamina;
    hud.showBanner(DISTRICTS_BANNER[banner], 9999);
  };
  const DISTRICTS_BANNER = {};
  for (const d of ['emberwheat', 'mistwood', 'saltglass', 'rustspire', 'frostbell'])
    DISTRICTS_BANNER[d] = districtAt(...{ emberwheat: [-30, 215], mistwood: [-205, 80], saltglass: [205, 145], rustspire: [-215, -105], frostbell: [15, -235] }[d]);
  if (id === '1' || id === '1b') {
    const alt = id === '1b';
    set(alt ? 34 : 6, alt ? 47 : 56, alt ? 196 : 228, Math.PI - (alt ? 0.42 : 0.14), alt ? 0.1 : 0.16, alt ? 11 : 12.5, -4.4,
      alt ? 16.2 : 16.65, 'clear', 'Clear', 0, 'Glide to the Rustspire Beacon', 'glide', 62, 'emberwheat');
    keys.add('Space');
  } else if (id === '2') {
    set(200, groundHeight(200, 152), 152, 1.45, 0.18, 8.2, -3, 11.4, 'clear', 'Sea breeze', 3,
      "Ask Tomas about the lost shards", 'idle', 100, 'saltglass');
    hud.setShop(true, buyItem);
    hud.setPrompt('Talk to Mara');
  } else if (id === '3') {
    const z = ZIPLINES[1];
    set(z.ax + (z.bx - z.ax) * 0.34, z.ay + (z.by - z.ay) * 0.34 - 4.6, z.az + (z.bz - z.az) * 0.34, Math.atan2(z.bx - z.ax, z.bz - z.az), 0.16, 9.5, -3.2,
      17.3, 'dust', 'Dust storm', 2, 'Ride the Canyon Line', 'zipline', 48, 'rustspire');
    hud.toast('◆ Sunshard found! 17/24', 9999);
  } else if (id === '4') {
    set(24, groundHeight(24, -238), -238, Math.PI - 0.18, 0.18, 10, -5, 21.6, 'snow', 'Snowfall', 1,
      'Light the last beacon under the aurora', 'idle', 100, 'frostbell');
    hud.setAtlas(true, state.pos);
    hud.setPrompt('Light the Frostbell Beacon');
  }
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
if (shot) applyShot(shot);

let last = performance.now(), frames = 0;
const camTarget = new THREE.Vector3();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
  const t = nowMs / 1000;
  if (!shot) {
    state.hour = (state.hour + dt * 0.008) % 24;
    if (state.started) stepPhysics(dt);
  } else if (state.mode === 'glide') {
    // Hold the cover glide in a slow, photogenic descent.
    const f = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    state.pos.addScaledVector(f, dt * 2.2);
    state.pos.y += Math.sin(t * 0.9) * dt * 0.5;
  }
  stepWorld(dt, t);
  hero.group.position.copy(state.pos);
  hero.group.rotation.y = state.yaw;
  poseHero(hero, state.mode, state.phase, t, state.mode === 'glide' ? Math.sin(t * 0.8) * 0.07 : 0);
  hero.lanternLight.intensity = (state.hour > 19 || state.hour < 5.5 || player.owned.has('lantern')) ? 26 : 0;
  // Third-person camera framing the distance, hero offset to a third.
  const dist = state.camDist ?? mouse.dist;
  const back = new THREE.Vector3(-Math.sin(mouse.yaw), 0, -Math.cos(mouse.yaw));
  const rightV = new THREE.Vector3(-back.z, 0, back.x);
  camTarget.copy(state.pos).add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(rightV, state.camOffset);
  const camPos = camTarget.clone()
    .addScaledVector(back, Math.cos(mouse.pitch) * dist)
    .add(new THREE.Vector3(0, Math.sin(mouse.pitch) * dist, 0));
  const camFloor = groundHeight(camPos.x, camPos.z) + 1.2;
  if (camPos.y < camFloor) camPos.y = camFloor;
  camera.position.lerp(camPos, shot ? 1 : Math.min(1, dt * 7));
  camera.lookAt(camTarget);
  const { sunDir } = atmo.setTime(state.hour, state.pos, frames === 2);
  sea.material.uniforms.uSun.value.copy(sunDir);
  atmo.update(dt, t, state.pos, state.weather);
  // Interaction prompt + dialog expiry (live play only; shots set their own).
  if (!shot && state.started) {
    const it = nearestInteract();
    hud.setPrompt(it ? it.label : null);
    if (performance.now() / 1000 > state.dialogUntil) hud.showDialog(null);
  }
  // Project the quest marker.
  const q = QUESTS[hud.questIndex];
  const markerV = new THREE.Vector3(q.x, groundHeight(q.x, q.z) + 13, q.z).project(camera);
  const marker = markerV.z < 1 && Math.abs(markerV.x) < 0.94 && Math.abs(markerV.y) < 0.9
    ? { x: (markerV.x * 0.5 + 0.5) * innerWidth, y: Math.max(122, (-markerV.y * 0.5 + 0.5) * innerHeight) } : null;
  hud.updateHud({ pos: state.pos, yaw: mouse.yaw, hour: state.hour, weatherLabel: state.weatherLabel, mode: state.mode, questVerb: state.questVerb, marker });
  renderer.render(scene, camera);
  if (++frames === 6) { window.__ready = true; window.__state = state; }
}
requestAnimationFrame(frame);
document.fonts.ready.then(() => { window.__fontsReady = true; });
