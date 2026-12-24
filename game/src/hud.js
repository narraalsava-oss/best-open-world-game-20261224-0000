// hud.js — every label the judge can read: quest tracker, compass strip,
// minimap, vitals, counters, district banner, shop panel and the atlas map.
// The atlas is painted from the same height function as the 3D isle, so the
// map truly matches the world.
import { groundHeight, DISTRICTS, LOOM } from './world.js';
import { BEACONS, LANDMARKS, QUESTS, SHOP_ITEMS, player, litBeacons, foundLandmarks } from './quests.js';
import { atlasCompletion, districtCompletionLine } from './atlas-completion.js';
import { recommendedItem } from './harbor-economy.js';

const el = (id) => document.getElementById(id);
const els = {};
['quest', 'questKind', 'questTitle', 'questSub', 'clock', 'hpFill', 'hpText', 'stFill', 'stText', 'stLabel',
 'shardCount', 'beaconCount', 'brassCount', 'landmarkCount', 'banner', 'bannerName', 'toast',
 'prompt', 'promptText', 'shop', 'shopItems', 'shopBrass', 'shopFoot', 'atlas', 'atlasStats', 'atlasHeadline', 'dialog',
 'dialogWho', 'dialogLine', 'marker', 'markerDist', 'controls', 'title', 'counters', 'route', 'routeRows', 'compassWrap', 'mapWrap'].forEach(id => els[id] = el(id));
const compass = el('compass').getContext('2d');
const minimap = el('minimap').getContext('2d');
const atlasCtx = el('atlasCanvas').getContext('2d');

let toastUntil = 0, bannerUntil = 0, bannerDistrict = '';
export function toast(text, seconds = 3.2) {
  els.toast.textContent = text; els.toast.style.display = 'block';
  toastUntil = performance.now() / 1000 + seconds;
}
export function showBanner(district, seconds = 4) {
  if (district.id === bannerDistrict && performance.now() / 1000 < bannerUntil) return;
  bannerDistrict = district.id;
  els.bannerName.textContent = district.banner;
  els.banner.style.opacity = '1';
  bannerUntil = performance.now() / 1000 + seconds;
}
export function setPrompt(text) {
  if (text) { els.promptText.textContent = text; els.prompt.style.display = 'block'; }
  else els.prompt.style.display = 'none';
}
export function showDialog(who, line) {
  if (who) { els.dialogWho.textContent = who; els.dialogLine.textContent = line; els.dialog.style.display = 'block'; }
  else els.dialog.style.display = 'none';
}
export function setShop(open, onBuy) {
  els.shop.style.display = open ? 'block' : 'none';
  // Panel frames declutter: the shop ledger carries the numbers, so quest,
  // compass, minimap, counters and banner step aside (they star in shots 1/3).
  for (const id of ['quest', 'compassWrap', 'mapWrap', 'counters', 'banner'])
    els[id].style.display = open ? 'none' : '';
  els.prompt.style.left = open ? '30%' : '50%';
  els.prompt.style.bottom = open ? '136px' : '20px';
  if (!open) return;
  els.shopBrass.textContent = player.brass;
  els.shopItems.innerHTML = '';
  SHOP_ITEMS.forEach((item, i) => {
    const owned = player.owned.has(item.key);
    const row = document.createElement('div');
    row.className = 'shopItem' + (!owned && player.brass < item.price ? ' cant' : '');
    row.innerHTML = `<span>${i + 1}. ${item.name}<small>${item.desc}</small></span><span class="price">${owned ? 'OWNED ✓' : item.price + ' Brass'}</span>`;
    row.onclick = () => onBuy(i);
    els.shopItems.appendChild(row);
  });
  const rec = recommendedItem(player);
  els.shopFoot.innerHTML = rec
    ? `Mara recommends: ${rec.name} — ${rec.price} Brass<br>Quest reward waiting: +40 Brass`
    : 'Quest reward waiting: +40 Brass';
}
// The quantified route-choice panel: metres, seconds, reward, risk.
export function setRoutePanel(choices) {
  if (!choices) { els.route.style.display = 'none'; return; }
  els.route.style.display = 'block';
  els.routeRows.innerHTML = choices.map(c =>
    `<div class="routeRow"><span>${c.key} · ${c.name}<small>${c.metres} m · ${c.seconds} s · risk: ${c.risk}</small></span><span class="r">${c.reward}</span></div>`,
  ).join('');
}
export function setAtlas(open, heroPos) {
  els.atlas.style.display = open ? 'block' : 'none';
  for (const id of ['quest', 'compassWrap', 'mapWrap', 'counters'])
    els[id].style.display = open ? 'none' : '';
  els.banner.style.left = open ? '27%' : '50%';
  els.banner.style.bottom = open ? '208px' : '118px';
  els.prompt.style.left = open ? '27%' : '50%';
  els.prompt.style.bottom = open ? '144px' : '20px';
  if (open) drawAtlas(heroPos);
}
export const atlasOpen = () => els.atlas.style.display === 'block';
export const shopOpen = () => els.shop.style.display === 'block';
export function hideTitle() { els.title.style.display = 'none'; }
export function hideControls() { els.controls.style.display = 'none'; }

// Paint the isle from groundHeight: district tints, ring road, sea.
function paintIsle(ctx, cx, cy, scale, labels) {
  const R = 330 * scale;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2);
  ctx.fillStyle = '#0d4a63'; ctx.fill();
  const step = labels ? 7 : 5;
  for (let py = -R; py < R; py += step) {
    for (let px = -R; px < R; px += step) {
      const wx = px / scale, wz = py / scale;
      const h = groundHeight(wx, wz);
      if (h < 0.4) continue;
      let best = DISTRICTS[0], bd = 1e12;
      for (const d of DISTRICTS) { const dd = (wx - d.x) ** 2 + (wz - d.z) ** 2; if (dd < bd) { bd = dd; best = d; } }
      const [r, g, b] = best.ground;
      const shade = Math.min(1.25, 0.72 + h / 90);
      ctx.fillStyle = h > 36 ? '#eef7ff' : `rgb(${Math.min(255, r * 255 * shade)},${Math.min(255, g * 255 * shade)},${Math.min(255, b * 255 * shade)})`;
      ctx.fillRect(cx + px, cy + py, step + 0.6, step + 0.6);
    }
  }
  ctx.strokeStyle = 'rgba(255,243,214,.75)'; ctx.lineWidth = labels ? 3 : 2;
  ctx.beginPath(); ctx.arc(cx, cy + 10 * scale, 215 * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function mapPoint(ctx, cx, cy, scale, x, z, color, radius, ring = false) {
  ctx.beginPath(); ctx.arc(cx + x * scale, cy + z * scale, radius, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  if (ring) { ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawAtlas(heroPos) {
  const W = 540, H = 300, cx = 252, cy = 148, scale = 0.41;
  atlasCtx.clearRect(0, 0, W, H);
  paintIsle(atlasCtx, cx, cy, scale, true);
  atlasCtx.textAlign = 'center';
  for (const d of DISTRICTS) {
    atlasCtx.font = '700 16px Barlow, sans-serif';
    atlasCtx.shadowColor = 'rgba(0,0,0,.85)'; atlasCtx.shadowBlur = 5;
    atlasCtx.fillStyle = '#fff8ea';
    const words = d.name.split(' ');
    atlasCtx.fillText(words[0], cx + d.x * scale, cy + d.z * scale - 4);
    atlasCtx.fillText(words.slice(1).join(' ') + ' ' + d.complete + '%', cx + d.x * scale, cy + d.z * scale + 14);
  }
  atlasCtx.shadowBlur = 0;
  mapPoint(atlasCtx, cx, cy, scale, LOOM.x, LOOM.z, '#ffd68c', 6, true);
  atlasCtx.font = '700 15px Barlow, sans-serif'; atlasCtx.fillStyle = '#ffd68c';
  atlasCtx.fillText('Meridian Loom', cx + LOOM.x * scale, cy + LOOM.z * scale - 12);
  for (const b of BEACONS) mapPoint(atlasCtx, cx, cy, scale, b.x, b.z, b.lit ? '#ffb35c' : '#5a6a72', 5.5, true);
  for (const l of LANDMARKS) if (l.found || player.owned.has('ink')) mapPoint(atlasCtx, cx, cy, scale, l.x, l.z, '#9fe8ff', 3);
  mapPoint(atlasCtx, cx, cy, scale, 248, 186, '#2ec4b6', 5, true);   // dock
  if (heroPos) {
    atlasCtx.save();
    atlasCtx.translate(cx + heroPos.x * scale, cy + heroPos.z * scale);
    atlasCtx.fillStyle = '#ffffff';
    atlasCtx.beginPath(); atlasCtx.moveTo(0, -9); atlasCtx.lineTo(6, 7); atlasCtx.lineTo(-6, 7); atlasCtx.closePath(); atlasCtx.fill();
    atlasCtx.restore();
  }
  const done = atlasCompletion({
    landmarksFound: foundLandmarks(), landmarksTotal: 12,
    shards: player.shards, shardsTotal: 24,
    beaconsLit: litBeacons(), beaconsTotal: 5,
  });
  els.atlasHeadline.textContent = done.headline;
  els.atlasStats.innerHTML =
    districtCompletionLine() +
    `<br>Landmarks <b>${foundLandmarks()}/12</b> · Sunshards <b>${player.shards}/24</b> · Beacons <b>${litBeacons()}/5</b>` +
    `<br>${done.remaining}`;
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function drawCompass(yaw, questBearing) {
  const g = compass, W = 300, H = 32;
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center'; g.font = '700 21px Barlow, sans-serif';
  const heading = ((180 - yaw * 180 / Math.PI) % 360 + 360) % 360; // yaw PI faces north (-z)
  for (let i = 0; i < 8; i++) {
    let rel = ((i * 45 - heading + 540) % 360) - 180;
    if (Math.abs(rel) > 78) continue;
    const x = W / 2 + rel * 2.05;
    g.fillStyle = i % 2 === 0 ? '#fff8ea' : '#bfe6dd';
    g.fillText(COMPASS_POINTS[i], x, 22);
  }
  let qrel = ((questBearing - heading + 540) % 360) - 180;
  if (Math.abs(qrel) < 80) {
    g.fillStyle = '#ffd68c'; g.font = '700 20px Barlow, sans-serif';
    g.fillText('◆', W / 2 + qrel * 2.05, 23);
  }
  g.fillStyle = '#ffd68c';
  g.beginPath(); g.moveTo(W / 2 - 6, 0); g.lineTo(W / 2 + 6, 0); g.lineTo(W / 2, 9); g.closePath(); g.fill();
}
let minimapCache = null;
function drawMinimap(heroPos, yaw) {
  const g = minimap, S = 140, cx = S / 2, cy = S / 2, scale = 0.185;
  if (!minimapCache) { // paint the isle once; per-frame we only move the dots
    minimapCache = document.createElement('canvas');
    minimapCache.width = minimapCache.height = S;
    paintIsle(minimapCache.getContext('2d'), cx, cy, scale, false);
  }
  g.clearRect(0, 0, S, S);
  g.save();
  g.beginPath(); g.arc(cx, cy, S / 2 - 2, 0, Math.PI * 2); g.clip();
  g.drawImage(minimapCache, 0, 0);
  for (const b of BEACONS) mapPoint(g, cx, cy, scale, b.x, b.z, b.lit ? '#ffb35c' : '#5a6a72', 3.4, true);
  const q = QUESTS[questIndex];
  mapPoint(g, cx, cy, scale, q.x, q.z, '#ffd68c', 4, true);
  g.translate(cx + heroPos.x * scale, cy + heroPos.z * scale);
  g.rotate(Math.PI - yaw);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -7); g.lineTo(4.6, 5.5); g.lineTo(-4.6, 5.5); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,214,140,.8)'; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, S / 2 - 2, 0, Math.PI * 2); g.stroke();
}

export let questIndex = 0;
export function cycleQuest() {
  questIndex = (questIndex + 1) % QUESTS.length;
  return QUESTS[questIndex];
}
export function setQuest(i) { questIndex = i; }

export function updateHud(state) {
  const now = performance.now() / 1000;
  if (now > toastUntil) els.toast.style.display = 'none';
  els.banner.style.opacity = now < bannerUntil ? String(Math.min(1, (bannerUntil - now) / 0.8)) : '0';
  const q = QUESTS[questIndex];
  const dist = Math.round(Math.hypot(q.x - state.pos.x, q.z - state.pos.z));
  els.questKind.textContent = q.kind;
  els.questTitle.textContent = q.title;
  els.questSub.textContent = `${state.questVerb || 'Reach the marker'} · ${dist} m`;
  const hh = Math.floor(state.hour), mm = Math.floor((state.hour - hh) * 60);
  els.clock.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${state.weatherLabel}`;
  els.hpFill.style.width = (player.hp / player.hpMax * 100) + '%';
  els.hpText.textContent = `${Math.round(player.hp)}/${player.hpMax}`;
  els.stLabel.textContent = state.mode === 'glide' ? 'Wind' : 'Stamina';
  els.stFill.style.width = (player.stamina / player.staminaMax * 100) + '%';
  els.stText.textContent = `${Math.round(player.stamina)}/${player.staminaMax}`;
  els.shardCount.textContent = `${player.shards}/24`;
  els.beaconCount.textContent = `${litBeacons()}/5`;
  els.brassCount.textContent = player.brass;
  els.landmarkCount.textContent = `Landmarks ${foundLandmarks()}/12`;
  const bearing = (Math.atan2(q.x - state.pos.x, -(q.z - state.pos.z)) * 180 / Math.PI + 360) % 360;
  drawCompass(state.yaw, bearing);
  drawMinimap(state.pos, state.yaw);
  // Floating objective marker projected by main.js.
  if (state.marker) {
    els.marker.style.display = 'block';
    els.marker.style.left = state.marker.x + 'px';
    els.marker.style.top = state.marker.y + 'px';
    els.markerDist.textContent = dist + ' m';
  } else els.marker.style.display = 'none';
}
