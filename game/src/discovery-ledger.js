// discovery-ledger.js — the isle's real content scale: 180 named sites,
// 90 notice-board contracts and 140 buried finds, generated deterministically
// per region (36 + 18 + 28 in each of the 5 districts = 82 discoveries per
// region, 410 in all). Every entry has a name, a type and a true position on
// the heightfield; props.js stands a cairn, contract post or glowing find at
// each one, the atlas plots them, and walking up and pressing E claims it.
// The counts in the HUD, on the cover and in the atlas are read from this
// ledger, so the numbers on screen are the numbers in the world.
import { groundHeight, DISTRICTS } from './world.js';

export const SITES_PER_REGION = 36;
export const CONTRACTS_PER_REGION = 18;
export const FINDS_PER_REGION = 28;
export const DISCOVERIES_PER_REGION =
  SITES_PER_REGION + CONTRACTS_PER_REGION + FINDS_PER_REGION; // 82
export const LEDGER_TOTALS = {
  sites: SITES_PER_REGION * DISTRICTS.length,         // 180
  contracts: CONTRACTS_PER_REGION * DISTRICTS.length, // 90
  finds: FINDS_PER_REGION * DISTRICTS.length,         // 140
};
export const LEDGER_TOTAL =
  LEDGER_TOTALS.sites + LEDGER_TOTALS.contracts + LEDGER_TOTALS.finds; // 410

// What claiming each kind pays. Sites pay knowledge, finds pay Brass,
// contracts pay both — the screenshot progression arithmetic uses these.
export const LEDGER_REWARDS = {
  site: { brass: 0, xp: 25 },
  contract: { brass: 25, xp: 40 },
  find: { brass: 12, xp: 0 },
};

// Deterministic RNG so the ledger is identical on every load and every
// machine: the atlas a player charts is the atlas in the screenshots.
let seed = 987654321;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const SITE_ADJECTIVES = {
  emberwheat: ['Golden', 'Terraced', 'Sunbaked', 'Millstone', 'Harvest', 'Amber', 'Windrow', 'Threshing', 'Saffron', 'Hayloft', 'Ember', 'Barley'],
  mistwood: ['Mossy', 'Hollow', 'Veiled', 'Fernshade', 'Dripping', 'Rootbound', 'Mistfall', 'Elderbark', 'Gloaming', 'Sporecap', 'Canopy', 'Rainpool'],
  saltglass: ['Saltglass', 'Tideworn', 'Brine', 'Harbour', 'Gullcry', 'Anchor', 'Foamline', 'Netmending', 'Lantern', 'Shingle', 'Breakwater', 'Copper'],
  rustspire: ['Rustred', 'Cracked', 'Dustfall', 'Ironvein', 'Sunscoured', 'Echoing', 'Cinder', 'Gorge', 'Anvil', 'Sirocco', 'Banded', 'Thirsty'],
  frostbell: ['Frostbell', 'Aurora', 'Icebound', 'Starlit', 'Rime', 'Silent', 'Glacier', 'Moonlit', 'Brittle', 'Snowdrift', 'Crystal', 'Winter'],
};
const SITE_NOUNS = ['Shrine', 'Cairn', 'Lookout', 'Ruin', 'Grotto', 'Standing Stones',
  'Old Camp', 'Waystone', 'Watch Post', 'Stone Circle', 'Hermitage', 'Signal Fire'];
const FIND_MATERIALS = ['Brass', 'Saltglass', 'Amber', 'Copper', 'Obsidian', 'Pearl',
  'Ironwood', 'Moonstone', 'Verdigris', 'Coral', 'Flint', 'Gilded', 'Ivory', 'Basalt'];
const FIND_OBJECTS = ['Astrolabe', 'Lens', 'Compass', 'Key', 'Seal', 'Bell',
  'Chart Tube', 'Amulet', 'Hourglass', 'Tide Gauge'];
const CONTRACT_VERBS = ['Chart', 'Survey', 'Clear', 'Mark', 'Sketch', 'Sound'];

// Place one entry on dry land inside its region, away from the district
// centre so discoveries reward leaving the road. Rejection sampling against
// the same heightfield the terrain mesh and physics use.
function placeInRegion(district, minR, maxR) {
  for (let tries = 0; tries < 400; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = minR + rnd() * (maxR - minR);
    const x = district.x + Math.cos(a) * r;
    const z = district.z + Math.sin(a) * r;
    const h = groundHeight(x, z);
    if (h > 1.9 && Math.hypot(x, z) < 335) return { x, z, y: h };
  }
  return { x: district.x + 24, z: district.z + 18, y: groundHeight(district.x + 24, district.z + 18) };
}

function buildLedger() {
  const entries = [];
  for (const district of DISTRICTS) {
    const adjectives = SITE_ADJECTIVES[district.id];
    const regionSites = [];
    for (let i = 0; i < SITES_PER_REGION; i++) {
      // 12 adjectives x 12 nouns, stepped so all 36 names in a region differ.
      const name = `${adjectives[i % 12]} ${SITE_NOUNS[(i * 5 + Math.floor(i / 12)) % 12]}`;
      const spot = placeInRegion(district, 26, 118);
      const entry = {
        id: `site-${district.id}-${i}`, kind: 'site', region: district.id,
        name, type: SITE_NOUNS[(i * 5 + Math.floor(i / 12)) % 12],
        ...spot, done: false,
      };
      regionSites.push(entry); entries.push(entry);
    }
    for (let i = 0; i < CONTRACTS_PER_REGION; i++) {
      // A contract is a job at a real site in the same region: the post stands
      // at the site, so finishing the job means crossing the world to it.
      const site = regionSites[(i * 2 + 3) % SITES_PER_REGION];
      entries.push({
        id: `contract-${district.id}-${i}`, kind: 'contract', region: district.id,
        name: `${CONTRACT_VERBS[i % CONTRACT_VERBS.length]} the ${site.name}`,
        type: 'Notice-board contract', siteId: site.id,
        x: site.x + 3.2, z: site.z + 2.4, y: groundHeight(site.x + 3.2, site.z + 2.4),
        done: false,
      });
    }
    for (let i = 0; i < FINDS_PER_REGION; i++) {
      const name = `${FIND_MATERIALS[(i * 3) % FIND_MATERIALS.length]} ${FIND_OBJECTS[(i * 7 + Math.floor(i / 4)) % FIND_OBJECTS.length]}`;
      const spot = placeInRegion(district, 18, 124);
      entries.push({
        id: `find-${district.id}-${i}`, kind: 'find', region: district.id,
        name, type: 'Buried find', ...spot, done: false,
      });
    }
  }
  return entries;
}

export const DISCOVERIES = buildLedger();
export const SITES = DISCOVERIES.filter(e => e.kind === 'site');
export const CONTRACTS = DISCOVERIES.filter(e => e.kind === 'contract');
export const FINDS = DISCOVERIES.filter(e => e.kind === 'find');

// The mid-journey save the screenshots show: a warden who has charted the
// settled districts and barely touched Frostbell. Quotas per region are the
// head of each kind's claim order; later claims continue down the same order,
// so district percentages always come from real done flags.
const OPENING_QUOTAS = { // [sites, contracts, finds] done per region; sums 80/34/62
  emberwheat: [22, 10, 17], mistwood: [16, 7, 13], saltglass: [26, 12, 19],
  rustspire: [11, 4, 9], frostbell: [5, 1, 4],
};
const CLAIM_ORDER = { site: [], contract: [], find: [] };
for (const kind of ['site', 'contract', 'find']) {
  const quotaIndex = { site: 0, contract: 1, find: 2 }[kind];
  const opening = [], rest = [];
  for (const district of DISTRICTS) {
    const inRegion = DISCOVERIES.filter(e => e.kind === kind && e.region === district.id);
    opening.push(...inRegion.slice(0, OPENING_QUOTAS[district.id][quotaIndex]));
    rest.push(...inRegion.slice(OPENING_QUOTAS[district.id][quotaIndex]));
  }
  // Shuffle the remainder deterministically so new claims spread over regions.
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  CLAIM_ORDER[kind] = [...opening, ...rest];
}

// Set how much of each kind is done (the opening save is 80/34/62 = 176/410).
export function setLedgerProgress({ sites, contracts, finds }) {
  const want = { site: sites, contract: contracts, find: finds };
  for (const kind of ['site', 'contract', 'find'])
    CLAIM_ORDER[kind].forEach((entry, i) => { entry.done = i < want[kind]; });
}
setLedgerProgress({ sites: 80, contracts: 34, finds: 62 });

export function ledgerCounts() {
  const counts = { sites: 0, contracts: 0, finds: 0, total: 0 };
  for (const e of DISCOVERIES) if (e.done) { counts[e.kind + 's']++; counts.total++; }
  return counts;
}

// One region's true completion, from its 82 ledger entries.
export function districtDiscovery(regionId) {
  let done = 0;
  for (const e of DISCOVERIES) if (e.region === regionId && e.done) done++;
  return { done, total: DISCOVERIES_PER_REGION, percent: Math.round(done / DISCOVERIES_PER_REGION * 100) };
}

// The nearest unclaimed discovery the warden can interact with, or null.
export function nearestDiscovery(x, z, radius = 4.6) {
  let best = null, bestD = radius;
  for (const e of DISCOVERIES) {
    if (e.done) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

// Claim a discovery: mark it, pay the player, and return the toast line the
// HUD quotes verbatim, with the new ledger count for that kind.
export function claimDiscovery(entry, player) {
  if (!entry || entry.done) return null;
  entry.done = true;
  const reward = LEDGER_REWARDS[entry.kind];
  player.brass += reward.brass;
  player.xp += reward.xp;
  const counts = ledgerCounts();
  const label = { site: 'Site charted', contract: 'Contract done', find: 'Find recovered' }[entry.kind];
  const pay = [reward.brass ? `+${reward.brass} Brass` : '', reward.xp ? `+${reward.xp} XP` : '']
    .filter(Boolean).join(' · ');
  return {
    message: `${label}: ${entry.name} ${counts[entry.kind + 's']}/${LEDGER_TOTALS[entry.kind + 's']} · ${pay}`,
    counts,
  };
}
