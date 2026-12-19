// world.js — seeded archipelago: 60 floating islands in 6 districts, parcel types, storm levels.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const DISTRICTS = [
  { name: 'Gullreach', tint: '#e3c88f' }, { name: 'Amber Shoals', tint: '#e8bd7d' },
  { name: 'Lantern Deep', tint: '#d9cf9c' }, { name: 'Saltspire', tint: '#e6d3a3' },
  { name: 'Kitefall', tint: '#dec08a' }, { name: 'The Eye Wardens', tint: '#ecd096' },
];
export const PARCEL_TYPES = [
  { kind: 'Medicine crate', weight: 1.0, dryBonus: 12 }, { kind: 'Seed sacks', weight: 1.3, dryBonus: 8 },
  { kind: 'Lamp oil', weight: 1.6, dryBonus: 10 }, { kind: 'Letters bundle', weight: 0.7, dryBonus: 16 },
  { kind: 'Tea chests', weight: 1.1, dryBonus: 9 }, { kind: 'Clock parts', weight: 0.9, dryBonus: 14 },
];
// One storm level per shift of the 5-shift campaign (12 deliveries each = 60 islands).
export const STORM_LEVELS = [
  { name: 'Squall', wind: 0.7, lightningEvery: 9 }, { name: 'Gale', wind: 1.0, lightningEvery: 7 },
  { name: 'Tempest', wind: 1.35, lightningEvery: 5.5 }, { name: 'The Living Storm', wind: 1.7, lightningEvery: 4 },
  { name: 'Eye of the Storm', wind: 2.05, lightningEvery: 3.2 },
];
const NAME_A = ['Port', 'Fort', 'Cape', 'Isle of', 'Mount', 'Saint', 'Little', 'New', 'High', 'Low'];
const NAME_B = ['Gull', 'Amber', 'Lantern', 'Salt', 'Kite', 'Bell', 'Cedar', 'Moth', 'Tide', 'Ember',
  'Harbour', 'Watch', 'Parcel', 'Sail', 'Anchor', 'Compass', 'Rain', 'Thistle', 'Brine', 'Post'];

export function buildArchipelago(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const islands = [];
  for (let d = 0; d < 6; d++) {
    const dc = (d / 6) * Math.PI * 2 + 0.4;
    const cx = Math.cos(dc) * 470, cz = Math.sin(dc) * 470;
    for (let i = 0; i < 10; i++) {
      let x = cx, z = cz;
      for (let tries = 0; tries < 16; tries++) {
        const a = rng() * Math.PI * 2, r = 30 + rng() * 185;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
        const dist = Math.hypot(x, z);
        if (dist > 750) { x *= 750 / dist; z *= 750 / dist; }
        if (dist < 215) { x *= 215 / Math.max(dist, 1); z *= 215 / Math.max(dist, 1); }
        if (islands.every(o => Math.hypot(o.x - x, o.z - z) > 105)) break;
      }
      islands.push({
        id: islands.length + 1, district: d,
        name: NAME_A[Math.floor(rng() * NAME_A.length)] + ' ' + NAME_B[Math.floor(rng() * NAME_B.length)],
        x, z, topY: 55 + rng() * 95, radius: 30 + rng() * 24,
        runwayAngle: rng() * Math.PI, houses: 2 + Math.floor(rng() * 4),
        lighthouse: rng() < 0.35, delivered: false, seed: rng() * 1000,
      });
    }
  }
  return islands;
}

// Delivery route: nearest-neighbour chain through all 60 islands from the post office island.
export function buildRoute(islands) {
  const left = new Set(islands.map(i => i.id));
  const byId = new Map(islands.map(i => [i.id, i]));
  let cur = islands.reduce((a, b) => (Math.hypot(a.x, a.z) < Math.hypot(b.x, b.z) ? a : b));
  const route = [cur.id]; left.delete(cur.id);
  while (left.size) {
    let best = null, bd = 1e18;
    for (const id of left) { const i = byId.get(id); const dd = Math.hypot(i.x - cur.x, i.z - cur.z); if (dd < bd) { bd = dd; best = i; } }
    route.push(best.id); left.delete(best.id); cur = best;
  }
  return route;
}
