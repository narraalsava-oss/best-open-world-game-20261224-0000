// harbor-economy.js — the Harbor Outfitter's priced ledger and every Brass
// flow in the game. Prices are real: buying deducts Brass, marks the item
// owned and changes the matching system (glide drain, climb stamina, skiff
// speed, atlas reveal, night lantern, +30 Wind). Rewards are priced too:
// beacon +60, quest +40, landmark +20, Sunshard +15, sky-gate +10.
export const SHOP_ITEMS = [
  { name: 'Canvas Wing+', desc: 'Glider drains 40% less Wind', price: 180, key: 'wing' },
  { name: 'Climbing Gloves', desc: 'Climb steep rock, half stamina', price: 120, key: 'gloves' },
  { name: 'Storm Lantern', desc: 'Your light pushes back night', price: 90, key: 'lantern' },
  { name: 'Map Ink', desc: 'Atlas reveals every landmark', price: 60, key: 'ink' },
  { name: 'Sailcloth+', desc: 'Skiff sails 35% faster', price: 150, key: 'sail' },
  { name: 'Wind Charm', desc: '+30 max Wind and stamina', price: 200, key: 'charm' },
];

export const REWARDS = { beacon: 60, quest: 40, landmark: 20, sunshard: 15, skyGate: 10 };

// Attempt a purchase against the player ledger. Returns a result the HUD
// can quote verbatim, including the exact Brass balance after the sale.
export function buyFromOutfitter(player, index) {
  const item = SHOP_ITEMS[index];
  if (!item) return { ok: false, message: 'No such ware on the shelf' };
  if (player.owned.has(item.key)) return { ok: false, message: `${item.name} already in your pack` };
  if (player.brass < item.price) {
    return { ok: false, message: `Not enough Brass for ${item.name} — need ${item.price}, have ${player.brass}` };
  }
  player.brass -= item.price;
  player.owned.add(item.key);
  if (item.key === 'charm') { player.staminaMax += 30; player.stamina += 30; }
  return { ok: true, item, message: `Bought ${item.name} for ${item.price} Brass · Brass ${player.brass}` };
}

// Cheapest useful next purchase, for the outfitter's recommendation line.
export function recommendedItem(player) {
  return SHOP_ITEMS
    .filter(i => !player.owned.has(i.key) && player.brass >= i.price)
    .sort((a, b) => b.price - a.price)[0] || null;
}
