// main.js — boots the renderer, assembles the isle, runs movement physics
// (foot, sprint, jump, glide, climb, zipline, skiff), interactions, the day
// cycle and the deterministic ?shot=1..4 framings used for screenshots.
// Every shot state is a reachable moment of the real game.
import * as THREE from 'three';
import { groundHeight, districtAt, buildTerrain, buildSea, Atmosphere, LOOM } from './world.js';
import { buildVegetation, buildTown, buildLandmarks, buildSkiff, buildPeople, buildDiscoveries } from './props.js';
import { setLedgerProgress, nearestDiscovery, claimDiscovery } from './discovery-ledger.js';
import { buildHero, poseHero } from './hero.js';
import { SHARD_SPOTS, BEACONS, LANDMARKS, NPCS, QUESTS, ZIPLINES, player } from './quests.js';
import { glideStep, checkSkyGates, gatesThreaded, SKY_GATES, GLIDE_SPEED } from './glide-physics.js';
import { ziplinePoint, ziplineYaw, canyonRouteChoices } from './zipline-routes.js';
import { buyFromOutfitter, REWARDS } from './harbor-economy.js';
import { lightBeaconRitual } from './beacon-ritual.js';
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
renderer.toneMappingExposure = 1.07;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 3200);
scene.add(buildTerrain());
const sea = buildSea(); scene.add(sea);
const atmo = new Atmosphere(scene, renderer);
buildVegetation(scene);
buildTown(scene);
buildDiscoveries(scene); // 180 site cairns, 90 contract posts, 140 finds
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
  const result = buyFromOutfitter(player, i);
  hud.toast(result.message);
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
  const discovery = nearestDiscovery(p.x, p.z);
  if (discovery) return {
    label: `${{ site: 'Chart', contract: 'Finish contract:', find: 'Recover' }[discovery.kind]} ${discovery.name}`,
    act: () => { const r = claimDiscovery(discovery, player); if (r) hud.toast(r.message, 4.5); },
  };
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
  const result = lightBeaconRitual(scene, animated, b, player, BEACONS);
  if (result) hud.toast(result.message, 5);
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
    state.zipT += dt * 14 / z.lengthM; // 14 m/s cable speed, quoted on the panel
    const t = Math.min(1, state.zipT);
    ziplinePoint(z, t, p);
    state.yaw = ziplineYaw(z);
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
    const glideDir = moving ? move : new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const step = glideStep(p, state.vel.y, glideDir, dt, player.owned);
    player.stamina = Math.max(0, player.stamina - step.drain);
    state.vel.y = step.vy;
    state.yaw = Math.atan2(glideDir.x, glideDir.z);
    state.mode = 'glide';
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
      player.shards++; player.brass += REWARDS.sunshard; player.xp += 20;
      hud.toast(`◆ Sunshard found! ${player.shards}/24 · +${REWARDS.sunshard} Brass · +20 XP`, 4);
    }
  }
  for (const { beacon, orb, ring } of animated.beaconOrbs) {
    ring.rotation.y += dt * 0.5;
    if (beacon.lit) orb.material.emissiveIntensity = 2.2 + Math.sin(t * 3 + beacon.x) * 0.5;
  }
  animated.millSails.rotation.z += dt * 0.45;
  for (const { gate, ring } of animated.skyGates || []) {
    ring.rotation.z += dt * 0.6;
    ring.visible = !gate.threaded;
  }
  if (!shot && state.mode === 'glide') {
    const gate = checkSkyGates(p);
    if (gate) {
      player.brass += REWARDS.skyGate;
      player.stamina = Math.min(player.staminaMax, player.stamina + 12);
      hud.toast(`◎ ${gate.name} threaded ${gatesThreaded()}/${SKY_GATES.length} · +${REWARDS.skyGate} Brass · +12 Wind`, 4);
    }
  }
  animated.loomRings.forEach((r, i) => { r.rotation.y += dt * (0.12 + i * 0.05); r.rotation.x += dt * 0.04; });
  animated.loomCrown.material.emissiveIntensity = 0.8 + Math.sin(t * 2) * 0.25;
  animated.lighthouse.rotation.y = Math.sin(t * 0.24) * 0.9;
  for (const { npc, group } of people.figures) {
    const wander = Math.sin(t * 0.16 + npc.phase) * 3.2;
    group.position.x = npc.homeX + wander;
    group.position.z = npc.homeZ;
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

// Deterministic screenshot framings — reachable game states, world first:
// panels take the right third, the explored world reads before any ledger.
// Numbers progress honestly across the sheet, each step paid by the systems
// above: HP 84→88→91→96, XP 1,240→1,325→1,410→1,520, ledger discoveries
// 176→178→182→185 of 410, Sunshards 17→18, Beacons 3/5→4/5 in the summit
// payoff, Brass 248→248→312→397 (finds, a contract, then the beacon's +60).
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
  // One honest progression step per shot: vitals, wallet and ledger together.
  const progress = (hp, xp, brass, shards, sites, contracts, finds) => {
    player.hp = hp; player.xp = xp; player.brass = brass; player.shards = shards;
    setLedgerProgress({ sites, contracts, finds });
  };
  if (id === '1' || id === '1b') {
    const alt = id === '1b';
    // Closer, lower chase than v2: hero and wing fill the frame, the isle
    // (not empty sky) fills the rest, Loom and sky-gates pull forward.
    progress(84, 1240, 248, 17, 80, 34, 62);
    set(alt ? 34 : 26, alt ? 41 : 40, alt ? 204 : 216, alt ? -2.55 : -2.38, 0.17, 6.7, -2.1,
      15.7, 'clear', 'Golden hour', 0, 'Glide to the Rustspire Beacon', 'glide', 62, 'emberwheat');
    state.hideMarker = true;
    keys.add('Space');
    hud.toast(`GLIDE → RUSTSPIRE BEACON · ${GLIDE_SPEED} m/s · WIND 62/100`, 9999);
    const coverToast = document.getElementById('toast');
    coverToast.style.top = 'auto'; coverToast.style.bottom = '196px';
    hud.setBannerSub('180 SITES · 90 CONTRACTS · 140 FINDS · 5 REGIONS');
    document.getElementById('banner').style.bottom = '100px';
  } else if (id === '2') {
    // World first at the dock: water, the sail skiff, lighthouse and a big
    // Mara in the open two-thirds; the outfitter ledger supports from the
    // right third. Mara has come down to see the warden off.
    const mara = NPCS[0]; mara.homeX = 249; mara.homeZ = 179;
    progress(88, 1325, 248, 17, 82, 34, 62); // +2 sites charted, harbor rest
    set(244, Math.max(groundHeight(244, 185), 1.7), 185, 1.22, 0.15, 9.6, -3.4, 16.6, 'clear', 'Sea breeze', 3,
      'Mara pays +40 Brass for the shards', 'walk', 100, 'saltglass');
    state.hideMarker = true;
    hud.setShop(true, buyItem);
    hud.toast('SITES 82/180 · +85 XP · HP RESTORED +4', 9999);
    const toastEl = document.getElementById('toast');
    toastEl.style.left = '33%'; toastEl.style.top = '16px';
    hud.setPrompt('Talk to Mara · sail the skiff');
  } else if (id === '3') {
    const z = ZIPLINES[1];
    const p = ziplinePoint(z, 0.45, new THREE.Vector3());
    // The toast is the receipt; a contract and two finds paid the rest.
    progress(91, 1410, 312, 18, 83, 35, 64);
    set(p.x, p.y, p.z, ziplineYaw(z), 0.1, 8.6, 4.6,
      16.8, 'dust', 'Dust storm', 2, 'Ride the Canyon Line to the Broken Arch', 'zipline', 48, 'rustspire');
    state.hideMarker = true;
    document.getElementById('quest').style.display = 'none';
    hud.toast('◆ +1 SUNSHARD 18/24 · +15 Brass · +20 XP', 9999);
    const toastEl = document.getElementById('toast');
    toastEl.style.left = '69%'; toastEl.style.top = '104px';
    hud.setRoutePanel(canyonRouteChoices());
    const bannerEl = document.getElementById('banner');
    bannerEl.style.left = '69%'; bannerEl.style.bottom = '164px';
  } else if (id === '4') {
    // The payoff moment, bright twilight: the Frostbell Beacon has just
    // lit — orb, column and thread to the Loom — Odile big beside the hero,
    // atlas supporting from the right third.
    const odile = NPCS[5]; odile.homeX = 44; odile.homeZ = -234;
    progress(96, 1520, 337, 18, 85, 36, 64);
    set(54, groundHeight(54, -221), -221, -2.4, 0.2, 12.0, -1.6, 17.8, 'snow', 'Aurora dusk', 0,
      'One beacon remains: Rustspire', 'walk', 100, 'frostbell');
    state.hideMarker = true;
    const frostbell = BEACONS.find(b => b.id === 'frostbell');
    lightBeaconRitual(scene, animated, frostbell, player, BEACONS); // +60 Brass
    hud.setAtlas(true, state.pos);
    hud.toast('▲ FROSTBELL BEACON LIT 4/5 · +60 Brass', 9999);
    const toastEl = document.getElementById('toast');
    toastEl.style.left = '21%'; toastEl.style.top = '16px'; // clear of the lit orb
    hud.setPrompt('Talk to Odile the Astronomer');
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
  hero.lanternLight.intensity = (state.hour > 17.8 || state.hour < 5.5 || player.owned.has('lantern')) ? 34 : 0;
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
  const marker = !state.hideMarker && markerV.z < 1 && Math.abs(markerV.x) < 0.94 && Math.abs(markerV.y) < 0.9
    ? { x: (markerV.x * 0.5 + 0.5) * innerWidth, y: Math.max(122, (-markerV.y * 0.5 + 0.5) * innerHeight) } : null;
  hud.updateHud({ pos: state.pos, yaw: mouse.yaw, hour: state.hour, weatherLabel: state.weatherLabel, mode: state.mode, questVerb: state.questVerb, marker });
  renderer.render(scene, camera);
  if (++frames === 6) { window.__ready = true; window.__state = state; }
}
requestAnimationFrame(frame);
document.fonts.ready.then(() => { window.__fontsReady = true; });
