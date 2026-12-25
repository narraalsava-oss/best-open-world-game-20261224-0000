// atlas-completion.js — how finished the Sunken Atlas is. The 410-entry
// discovery ledger (180 sites, 90 contracts, 140 finds) carries most of the
// weight, with Beacons, Sunshards and landmarks folding in; the atlas panel
// (M) quotes the headline percentage and the exact remaining work.
import { DISTRICTS } from './world.js';
import { districtDiscovery, LEDGER_TOTAL } from './discovery-ledger.js';

export function atlasCompletion({ landmarksFound, landmarksTotal, shards, shardsTotal,
  beaconsLit, beaconsTotal, discoveriesDone }) {
  const percent = Math.round(
    (discoveriesDone / LEDGER_TOTAL) * 100 * 0.55 +
    (beaconsLit / beaconsTotal) * 100 * 0.2 +
    (shards / shardsTotal) * 100 * 0.15 +
    (landmarksFound / landmarksTotal) * 100 * 0.1,
  );
  const beaconsLeft = beaconsTotal - beaconsLit;
  const shardsLeft = shardsTotal - shards;
  const discoveriesLeft = LEDGER_TOTAL - discoveriesDone;
  return {
    percent,
    beaconsLeft,
    shardsLeft,
    discoveriesLeft,
    headline: `ATLAS ${percent}% — ${beaconsLeft} BEACON${beaconsLeft === 1 ? '' : 'S'} REMAIN${beaconsLeft === 1 ? 'S' : ''}`,
    remaining: `${discoveriesLeft} discoveries · ${shardsLeft} Sunshards · ` +
      `${landmarksTotal - landmarksFound} landmarks still uncharted`,
  };
}

// District percentages come from each region's 82 real ledger entries.
export function districtCompletionLine() {
  return DISTRICTS
    .map(d => `${d.name.split(' ')[0]} <b>${districtDiscovery(d.id).percent}%</b>`)
    .join(' · ');
}
