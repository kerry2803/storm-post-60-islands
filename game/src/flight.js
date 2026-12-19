// flight.js — courier plane physics: throttle/turn discipline, wall surfing, cargo drops, damage.
import { surfState, lightningState } from './storm.js';

export function makePlane(x, z, y, heading) {
  return { x, z, y, heading, pitch: 0, bank: 0, speed: 62, throttle: 0.62,
           hull: 100, dry: 100, shake: 0, surf: 'calm', boostTimer: 0 };
}
export const headingDeg = p => ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
export const compassPoint = deg => ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];

// input: {pitch:-1..1, roll:-1..1, throttleDelta, boost:boolean}
export function stepPlane(p, input, dt, t, level, bolts, events) {
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0.15, 1);
  const targetSpeed = 34 + p.throttle * 78 + (input.boost ? 26 : 0);
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);
  p.pitch += ((input.pitch * 0.42) - p.pitch) * Math.min(1, dt * 3.2);
  p.bank += ((input.roll * 0.95) - p.bank) * Math.min(1, dt * 3.6);
  const turnRate = Math.sin(p.bank) * 0.85 * clamp(70 / Math.max(p.speed, 30), 0.55, 1.25);
  p.heading += turnRate * dt;

  const surf = surfState(p, t, level);
  p.surf = surf.mode;
  if (surf.mode === 'boost') {                       // with the spiral: free speed, parcel dries
    p.speed += 55 * surf.strength * dt;
    p.dry = clamp(p.dry + 2.2 * dt, 0, 100);
    p.boostTimer = 0.6;
    if (events && Math.random() < dt * 2) events.push('surf-boost');
  } else if (surf.mode === 'thrown') {               // against the spiral: flung out, hull rattles
    const push = 130 * surf.strength * dt;
    p.x += (p.x / Math.max(surf.dist, 1)) * push;
    p.z += (p.z / Math.max(surf.dist, 1)) * push;
    p.heading += 0.9 * surf.strength * dt;
    p.hull = clamp(p.hull - 3.2 * dt, 0, 100);
    p.dry = clamp(p.dry - 5 * dt, 0, 100);
    p.shake = Math.max(p.shake, 0.7);
    if (events && Math.random() < dt * 2) events.push('surf-thrown');
  } else if (surf.band > 0.05) {
    p.dry = clamp(p.dry - 1.4 * dt, 0, 100);         // rain in the wall soaks slowly
  }
  p.boostTimer = Math.max(0, p.boostTimer - dt);
  p.shake = Math.max(0, p.shake - dt * 1.6);

  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  p.x += fx * p.speed * dt;
  p.z += fz * p.speed * dt;
  p.y += Math.sin(p.pitch) * p.speed * dt - (p.speed < 40 ? (40 - p.speed) * 0.22 * dt : 0);
  p.y = clamp(p.y, 18, 420);
  const rr = Math.hypot(p.x, p.z);
  if (rr > 1050) { p.x *= 1050 / rr; p.z *= 1050 / rr; p.heading += dt * 1.2; }  // storm throws you back in

  for (const bolt of bolts) {
    if (lightningState(bolt, t) === 'strike' &&
        Math.hypot(p.x - bolt.x, p.z - bolt.z) < bolt.radius && p.y < bolt.y + 130) {
      p.hull = clamp(p.hull - 9 * dt * 6, 0, 100);
      p.shake = 1;
      if (events) events.push('lightning-hit');
    }
  }
  return p;
}

export function dropCargo(p, parcel) {
  return { x: p.x, z: p.z, y: p.y - 4, vx: Math.sin(p.heading) * p.speed * 0.85,
           vz: Math.cos(p.heading) * p.speed * 0.85, vy: -2, parcel, landed: null, chute: false };
}
export function stepCargo(c, dt, islands) {
  if (c.landed) return c;
  c.vy -= (c.chute ? 3.2 : 16) * dt;
  if (c.vy < -13) c.chute = true;                    // parachute opens
  if (c.chute) { c.vx *= (1 - dt * 0.8); c.vz *= (1 - dt * 0.8); c.vy = Math.max(c.vy, -11); }
  c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
  for (const isl of islands) {
    if (Math.hypot(c.x - isl.x, c.z - isl.z) < isl.radius && c.y <= isl.topY + 2) {
      c.y = isl.topY + 2; c.landed = isl; return c;
    }
  }
  if (c.y <= 4) { c.y = 4; c.landed = 'sea'; }
  return c;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
