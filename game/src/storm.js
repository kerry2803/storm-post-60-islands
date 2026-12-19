// storm.js — the living storm: spiral wind wall you surf, shrinking eye gates, telegraphed lightning.
export const WALL_RADIUS = 860;      // the spiral wind wall is a ring around the archipelago
export const WALL_BAND = 150;        // surfing band either side of the wall

export function stormCentre(t) { return { x: Math.cos(t * 0.011) * 60, z: Math.sin(t * 0.013) * 60 }; }

// Tangential wind at a point: the wall rotates counter-clockwise seen from above.
export function wallWind(x, z, t, level) {
  const c = stormCentre(t);
  const dx = x - c.x, dz = z - c.z, dist = Math.hypot(dx, dz) || 1;
  const band = Math.max(0, 1 - Math.abs(dist - WALL_RADIUS) / WALL_BAND);
  const tangent = { x: -dz / dist, z: dx / dist };
  return { dist, band, tangent, strength: band * level.wind };
}

// Surf check: flying with the rotation boosts, against it throws you out of the wall.
export function surfState(plane, t, level) {
  const w = wallWind(plane.x, plane.z, t, level);
  if (w.band <= 0.05) return { mode: 'calm', ...w, align: 0 };
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const align = fx * w.tangent.x + fz * w.tangent.z;
  const mode = align > 0.45 ? 'boost' : align < -0.25 ? 'thrown' : 'crossing';
  return { mode, ...w, align };
}

// An eye gate hangs on the route leg; its ring shrinks and regrows on a fixed cycle.
export function makeEyeGate(from, to, t) {
  return {
    x: (from.x + to.x) / 2, z: (from.z + to.z) / 2,
    y: Math.max(from.topY, to.topY) + 85,
    angle: Math.atan2(to.x - from.x, to.z - from.z),
    born: t, passed: null,
  };
}
export function eyeGateRadius(gate, t) {
  const cycle = ((t - gate.born) % 14) / 14;          // 14 s shrink cycle
  return 88 - cycle * 46;                              // 88 m open -> 42 m tight
}
// Centre keeps the parcel dry, the wet edge soaks it, missing the eye soaks it more.
export function judgeEyePass(gate, plane, t) {
  const r = eyeGateRadius(gate, t);
  const dx = plane.x - gate.x, dz = plane.z - gate.z;
  const side = dx * Math.cos(gate.angle) - dz * Math.sin(gate.angle);
  const off = Math.hypot(side, plane.y - gate.y);
  if (off < r * 0.45) return { verdict: 'centre', dryDelta: +6, off, r };
  if (off < r) return { verdict: 'edge', dryDelta: -14, off, r };
  return { verdict: 'missed', dryDelta: -8, off, r };
}

// Lightning strikes fixed points on a period: red telegraph circle first, then the bolt.
export function makeLightning(islands, level) {
  return islands.filter((_, i) => i % 3 === 0).map((isl, i) => ({
    x: isl.x + Math.sin(isl.seed) * isl.radius * 0.5,
    z: isl.z + Math.cos(isl.seed * 1.7) * isl.radius * 0.5,
    y: isl.topY, radius: 34, period: level.lightningEvery + (i % 4), phase: (i * 1.37) % 7,
  }));
}
export function lightningState(bolt, t) {
  const cyc = (t + bolt.phase) % bolt.period;
  if (cyc > bolt.period - 0.18) return 'strike';
  if (cyc > bolt.period - 1.6) return 'telegraph';
  return 'idle';
}
