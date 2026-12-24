// glide-physics.js — canvas-wing flight model: 16.5 m/s cruise, gentle
// 3.4 m/s sink, Wind drain (7/s, 4.2/s with Canvas Wing+), and two rising
// thermals (Emberwheat + Meridian Loom) that can lift the wing back up.
// Also the six golden sky-gates on the glide routes: threading one pays
// +10 Brass and +12 Wind, so a chosen route literally rewards the rider.
export const GLIDE_SPEED = 16.5;          // m/s forward cruise
export const GLIDE_SINK = 3.4;            // m/s maximum descent
export const GLIDE_DRAIN = 7;             // Wind per second, base wing
export const GLIDE_DRAIN_WING_PLUS = 4.2; // Wind per second, Canvas Wing+

export const SKY_GATES = [
  { x: -6, y: 46, z: 196, name: 'Emberwheat Gate' },
  { x: -34, y: 52, z: 150, name: 'Terrace Gate' },
  { x: -70, y: 58, z: 96, name: 'Mistwood Gate' },
  { x: -128, y: 64, z: 20, name: 'Ring Road Gate' },
  { x: -168, y: 70, z: -56, name: 'Canyon Gate' },
  { x: -192, y: 74, z: -98, name: 'Rustspire Gate' },
].map(g => ({ ...g, threaded: false }));

// One glide step. dir is the unit heading the rider steers toward; returns
// the new vertical speed and whether a thermal is carrying the wing.
export function glideStep(pos, velY, dir, dt, owned) {
  const drain = (owned.has('wing') ? GLIDE_DRAIN_WING_PLUS : GLIDE_DRAIN) * dt;
  let vy = Math.max(velY - 3.2 * dt, -GLIDE_SINK);
  pos.x += dir.x * GLIDE_SPEED * dt;
  pos.z += dir.z * GLIDE_SPEED * dt;
  const thermal =
    Math.exp(-(((pos.x + 30) ** 2 + (pos.z - 215) ** 2) / 3600)) +
    Math.exp(-(((pos.x) ** 2 + (pos.z + 15) ** 2) / 2500));
  if (thermal > 0.35) vy += thermal * 7 * dt;
  return { vy, drain, thermal: thermal > 0.35 };
}

// Distance the wing covers before Wind runs out from a given height:
// the number the route planner quotes when you pick a glide line.
export function glideRange(heightM, wind, owned) {
  const drain = owned.has('wing') ? GLIDE_DRAIN_WING_PLUS : GLIDE_DRAIN;
  const seconds = Math.min(wind / drain, heightM / GLIDE_SINK);
  return Math.round(seconds * GLIDE_SPEED);
}

// Check sky-gate threading; returns the gate just threaded, or null.
export function checkSkyGates(pos) {
  for (const g of SKY_GATES) {
    if (g.threaded) continue;
    const d = Math.hypot(g.x - pos.x, g.y - pos.y, g.z - pos.z);
    if (d < 7) { g.threaded = true; return g; }
  }
  return null;
}
export const gatesThreaded = () => SKY_GATES.filter(g => g.threaded).length;
