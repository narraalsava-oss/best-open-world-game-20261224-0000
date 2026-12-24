// atlas-completion.js — how finished the Sunken Atlas is. District
// completion, landmarks found, Sunshards gathered and Beacons lit fold
// into one headline percentage and the exact remaining work, which the
// atlas panel (M) quotes as the game's finish line.
import { DISTRICTS } from './world.js';

export function atlasCompletion({ landmarksFound, landmarksTotal, shards, shardsTotal, beaconsLit, beaconsTotal }) {
  const districtAvg = DISTRICTS.reduce((s, d) => s + d.complete, 0) / DISTRICTS.length;
  const percent = Math.round(
    districtAvg * 0.4 +
    (landmarksFound / landmarksTotal) * 100 * 0.2 +
    (shards / shardsTotal) * 100 * 0.2 +
    (beaconsLit / beaconsTotal) * 100 * 0.2,
  );
  const beaconsLeft = beaconsTotal - beaconsLit;
  const shardsLeft = shardsTotal - shards;
  return {
    percent,
    districtAvg: Math.round(districtAvg),
    beaconsLeft,
    shardsLeft,
    headline: `ATLAS ${percent}% — ${beaconsLeft} BEACON${beaconsLeft === 1 ? '' : 'S'} REMAIN`,
    remaining: `${shardsLeft} Sunshards · ${landmarksTotal - landmarksFound} landmarks still uncharted`,
  };
}

export function districtCompletionLine() {
  return DISTRICTS.map(d => `${d.name.split(' ')[0]} <b>${d.complete}%</b>`).join(' · ');
}
