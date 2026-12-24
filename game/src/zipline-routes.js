// zipline-routes.js — the three cable lines and the route-choice ledger.
// Every line quotes its true length in metres (from its endpoints), its
// ride speed and what waits at the far end, so choosing a route is a real
// decision: fast cable, slow climb with a shard, or the long glide.
import { groundHeight } from './world.js';

export const ZIPLINE_SPEED = 14; // m/s along the cable

export const ZIPLINES = [
  { name: 'Canopy Line', ax: -198, az: 88, bx: -168, bz: 118, payoff: 'Hollow Elder canopy · Sunshard' },
  { name: 'Canyon Line', ax: -238, az: -128, bx: -196, bz: -92, payoff: 'Broken Arch · +20 Brass' },
  { name: 'Summit Line', ax: 8, az: -238, bx: 44, bz: -196, payoff: 'Icebell Gate · Sunshard' },
].map(z => ({
  ...z,
  ay: groundHeight(z.ax, z.az) + 14,
  by: groundHeight(z.bx, z.bz) + 3,
  lengthM: Math.round(Math.hypot(z.bx - z.ax, z.bz - z.az)),
}));

// Position along a cable at t in 0..1, with the cable's natural sag.
export function ziplinePoint(z, t, out) {
  out.set(
    z.ax + (z.bx - z.ax) * t,
    z.ay + (z.by - z.ay) * t - Math.sin(t * Math.PI) * 2.4 - 2.6,
    z.az + (z.bz - z.az) * t,
  );
  return out;
}
export const ziplineYaw = (z) => Math.atan2(z.bx - z.ax, z.bz - z.az);
// Ride time in seconds at cable speed — quoted on the route panel.
export const ziplineSeconds = (z) => Math.max(1, Math.round(z.lengthM / ZIPLINE_SPEED));

// The three ways across Rustspire Canyon, priced in metres, seconds and
// reward. The HUD route panel renders exactly this ledger.
export function canyonRouteChoices() {
  const line = ZIPLINES[1];
  return [
    { key: 'A', name: `${line.name} zipline`, metres: line.lengthM, seconds: ziplineSeconds(line), reward: '+20 Brass', risk: 'dust storm' },
    { key: 'B', name: 'Climb the spire wall', metres: 90, seconds: 29, reward: 'Sunshard 18/24', risk: 'crab pinch −6 HP' },
    { key: 'C', name: 'Glide to the Beacon', metres: 389, seconds: 24, reward: 'Beacon 4/5 · +60 Brass', risk: 'Wind 62/100' },
  ];
}
