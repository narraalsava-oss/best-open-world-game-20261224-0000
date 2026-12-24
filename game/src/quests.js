// quests.js — every countable system in one ledger: 24 Sunshards, 5 Beacons,
// 8 quests, 6 named NPCs, 12 landmarks, the 6-item harbor shop. Counts in the
// HUD come from here, so the numbers on screen are the numbers in the world.
import { groundHeight, DISTRICTS } from './world.js';

export const SHARD_SPOTS = [
  [-30, 196], [-72, 238], [18, 252], [-8, 168],            // Emberwheat
  [-188, 62], [-228, 104], [-168, 118], [-206, 34],        // Mistwood
  [186, 128], [228, 168], [204, 104], [246, 132],          // Saltglass
  [-196, -88], [-238, -128], [-178, -142], [-222, -62],    // Rustspire
  [4, -206], [34, -248], [-22, -262], [52, -214],          // Frostbell
  [0, -15], [96, 60], [-96, -30], [120, -96],              // Loom + ring road
].map(([x, z], i) => ({ id: i, x, z, y: groundHeight(x, z) + 2.2, taken: false }));

export const BEACONS = [
  { id: 'emberwheat', name: 'Emberwheat Beacon', x: -46, z: 232, lit: true },
  { id: 'mistwood', name: 'Mistwood Beacon', x: -214, z: 66, lit: true },
  { id: 'saltglass', name: 'Saltglass Beacon', x: 222, z: 118, lit: true },
  { id: 'rustspire', name: 'Rustspire Beacon', x: -196, z: -104, lit: false },
  { id: 'frostbell', name: 'Frostbell Beacon', x: 26, z: -252, lit: false },
].map(b => ({ ...b, y: groundHeight(b.x, b.z) }));

export const LANDMARKS = [
  ['The Meridian Loom', 0, -15], ['The Turning Mill', -58, 206], ['The Hollow Elder', -198, 88],
  ['Saltglass Lighthouse', 238, 176], ['The Broken Arch', -204, -96], ['Frostbell Observatory', 8, -238],
  ['Terrace Shrine', 6, 228], ['Mistwood Rope Bridge', -176, 96], ['Harbor Quest Board', 200, 140],
  ['Rustspire Mine', -232, -84], ['Icebell Gate', 18, -216], ['Ring Road Stones', 120, 40],
].map(([name, x, z], i) => ({ id: i, name, x, z, found: i < 9 }));

export const NPCS = [
  { name: 'Mara the Harbormaster', role: 'Harbormaster', x: 198, z: 146, hue: 0x2ec4b6, mark: '!',
    lines: ['The tide took the atlas, warden. Light the five beacons and the map remembers itself.', 'Your skiff is caulked and ready at the south dock. Mind the reef stones.'] },
  { name: 'Tomas the Miller', role: 'Miller', x: -52, z: 200, hue: 0xe8a83e, mark: '?',
    lines: ['Three Sunshards rolled off my mill roof into the wheat. Find them and the flour is yours.', 'The Turning Mill catches the evening wind best. Glide from its sails, trust me.'] },
  { name: 'Sister Wren', role: 'Hermit of the Canopy', x: -190, z: 96, hue: 0x1f9e8a, mark: '!',
    lines: ['The Hollow Elder hums when a beacon wakes. Two hums so far, little warden.', 'Ziplines run between the great boughs. Hold tight, breathe out, let go never.'] },
  { name: 'Bram the Smith', role: 'Smith', x: 214, z: 136, hue: 0xc65a35, mark: '',
    lines: ['Climbing gloves, storm lanterns, sailcloth — the outfitter sells my best work.', 'Rustspire crabs crack like kettles. Jump their pinch, do not wrestle it.'] },
  { name: 'Pell the Fisher', role: 'Fisher', x: 226, z: 162, hue: 0x4a90d9, mark: '?',
    lines: ['Sailed round the whole ring once. Five districts, five weathers, one very wet hat.', 'Glitter on the water means a Sunshard washed down. Or a fish with ambitions.'] },
  { name: 'Odile the Astronomer', role: 'Astronomer', x: 14, z: -230, hue: 0x8f7bff, mark: '!',
    lines: ['When the Frostbell beacon lights, the aurora writes the last page of the atlas.', 'The Loom threads point true. Follow a light thread and you cannot be lost.'] },
].map(n => ({ ...n, y: groundHeight(n.x, n.z), homeX: n.x, homeZ: n.z, phase: Math.random() * 9 }));

export const SHOP_ITEMS = [
  { name: 'Canvas Wing+', desc: 'Glider drains 40% less Wind', price: 180, key: 'wing' },
  { name: 'Climbing Gloves', desc: 'Climb steep rock, half stamina', price: 120, key: 'gloves' },
  { name: 'Storm Lantern', desc: 'Your light pushes back night', price: 90, key: 'lantern' },
  { name: 'Map Ink', desc: 'Atlas reveals every landmark', price: 60, key: 'ink' },
  { name: 'Sailcloth+', desc: 'Skiff sails 35% faster', price: 150, key: 'sail' },
  { name: 'Wind Charm', desc: '+30 max Wind and stamina', price: 200, key: 'charm' },
];

export const QUESTS = [
  { kind: 'MAIN QUEST', title: 'Light the Rustspire Beacon', x: -196, z: -104, done: false },
  { kind: 'MAIN QUEST', title: 'Light the Frostbell Beacon', x: 26, z: -252, done: false },
  { kind: 'MAIN QUEST', title: 'Reach the Broken Arch', x: -204, z: -96, done: false },
  { kind: 'SIDE QUEST', title: "The Miller's Lost Shards · 2/3", x: -52, z: 200, done: false },
  { kind: 'SIDE QUEST', title: 'Sail the Ring to Saltglass', x: 238, z: 176, done: false },
  { kind: 'SIDE QUEST', title: 'Climb the Hollow Elder', x: -198, z: 88, done: false },
  { kind: 'MAIN QUEST', title: 'Gather Sunshards for the Loom', x: 0, z: -15, done: false },
  { kind: 'SIDE QUEST', title: 'Hear the Icebell Ring', x: 18, z: -216, done: false },
];

export const ZIPLINES = [
  { name: 'Canopy Line', ax: -198, az: 88, bx: -168, bz: 118 },
  { name: 'Canyon Line', ax: -238, az: -128, bx: -196, bz: -92 },
  { name: 'Summit Line', ax: 8, az: -238, bx: 44, bz: -196 },
].map(z => ({ ...z, ay: groundHeight(z.ax, z.az) + 14, by: groundHeight(z.bx, z.bz) + 3 }));

export const player = {
  level: 7, hp: 84, hpMax: 100, stamina: 62, staminaMax: 100, xp: 1240,
  brass: 248, shards: 17, owned: new Set(),
};
export const litBeacons = () => BEACONS.filter(b => b.lit).length;
export const foundLandmarks = () => LANDMARKS.filter(l => l.found).length;
export { DISTRICTS };
