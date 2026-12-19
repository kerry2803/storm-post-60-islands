// render.js — custom canvas 3D chase view: spiral storm tower + wind wall, floating islands,
// eye gates, lightning telegraphs, cargo, and the amber courier plane in frame. No libraries.
import { WALL_RADIUS, stormCentre, eyeGateRadius, lightningState } from './storm.js';
import { DISTRICTS } from './world.js';

export const W = 1280, H = 720;
const FOCAL = 780;
let cam = null;

export function makeCamera(plane, shake, t) {
  const pc = plane.pitch * 0.55 - 0.30;
  const h = plane.heading;
  const f = { x: Math.sin(h) * Math.cos(pc), y: Math.sin(pc), z: Math.cos(h) * Math.cos(pc) };
  const r = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
  const u = { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x };
  const sh = shake * 7;
  cam = {
    x: plane.x - f.x * 66 + Math.sin(t * 31) * sh, y: plane.y - f.y * 66 + 13 + Math.cos(t * 37) * sh,
    z: plane.z - f.z * 66, f, r, u,
  };
  return cam;
}
export function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z;
  if (cz < 3) return null;
  const cx = dx * cam.r.x + dy * cam.r.y + dz * cam.r.z;
  const cy = dx * cam.u.x + dy * cam.u.y + dz * cam.u.z;
  return { x: W / 2 + cx / cz * FOCAL, y: H / 2 - cy / cz * FOCAL, depth: cz, scale: FOCAL / cz };
}
function poly(ctx, pts, fill, stroke, width) {
  const ok = pts.filter(Boolean);
  if (ok.length < 2) return;
  ctx.beginPath(); ctx.moveTo(ok[0].x, ok[0].y);
  for (let i = 1; i < ok.length; i++) ctx.lineTo(ok[i].x, ok[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || 2; ctx.stroke(); }
}
function line(ctx, pts, stroke, width, alpha) {
  ctx.save(); if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); let started = false;
  for (const p of pts) {
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke(); ctx.restore();
}
export function labelPlate(ctx, text, x, y, bg, fg, size) {
  ctx.save();
  ctx.font = '700 ' + (size || 19) + 'px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 26, h = (size || 19) + 16;
  // safe margin: a callout never touches a frame edge
  x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x));
  y = Math.max(h / 2 + 8, Math.min(H - h / 2 - 8, y));
  ctx.fillStyle = bg || 'rgba(3,34,43,0.88)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 9); ctx.fill();
  ctx.strokeStyle = '#ffb43a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = fg || '#ffe9b0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
  return w;
}
// Chunky direction arrowhead riding a spiral/wall arm (amber fill, teal keyline).
function arrowHead(ctx, p, q, s) {
  if (!p || !q) return;
  const ang = Math.atan2(q.y - p.y, q.x - p.x);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
  ctx.fillStyle = '#ffb43a'; ctx.strokeStyle = '#07303c'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.72, -s * 0.62); ctx.lineTo(-s * 0.38, 0);
  ctx.lineTo(-s * 0.72, s * 0.62); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawSkyAndSea(ctx, t, level) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#062b38'); g.addColorStop(0.42, '#0a4653'); g.addColorStop(0.62, '#12707c'); g.addColorStop(1, '#0a5561');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // storm cloud bands
  for (let i = 0; i < 7; i++) {
    const y = 26 + i * 34 + Math.sin(t * 0.3 + i * 2.1) * 6;
    ctx.fillStyle = i % 2 ? 'rgba(4,32,42,0.55)' : 'rgba(18,96,108,0.45)';
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 80) ctx.ellipse(x + ((i * 173 + t * (6 + i * 3)) % 160), y, 130, 21, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // sea plane + wave dashes (seeded grid, projected)
  const corners = [[-1400, -1400], [1400, -1400], [1400, 1400], [-1400, 1400]].map(([x, z]) => project(cam.x + x, 0, cam.z + z));
  poly(ctx, corners, 'rgba(7,74,88,0.92)');
  ctx.strokeStyle = 'rgba(190,240,235,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 389) % 2000) - 1000, gz = ((i * 733) % 2000) - 1000;
    const p = project(cam.x + gx, 1, cam.z + gz);
    if (!p || p.x < -20 || p.x > W + 20 || p.y < 300 || p.y > H + 10) continue;
    const w = Math.max(3, 26 * p.scale);
    ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y); ctx.stroke();
  }
}

// The living storm itself: a giant rotating spiral tower at the centre of the archipelago.
function drawStormTower(ctx, t, spiralLabel) {
  const c = stormCentre(t);
  const base = project(c.x, 0, c.z), top = project(c.x, 460, c.z);
  if (!base && !top) return;
  // translucent funnel bands, widest at the top
  for (let i = 10; i >= 0; i--) {
    const y0 = i * 44, r0 = 52 + i * 15;
    const pts = [];
    for (let a = 0; a <= 20; a++) {
      const th = a / 20 * Math.PI * 2;
      pts.push(project(c.x + Math.cos(th) * r0, y0, c.z + Math.sin(th) * r0));
    }
    poly(ctx, pts, i % 2 ? 'rgba(16,110,122,0.10)' : 'rgba(230,245,240,0.05)');
  }
  // three amber spiral arms wrapping the tower — the signature silhouette
  for (let arm = 0; arm < 3; arm++) {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const k = i / 90, y = k * 460, rad = 58 + k * 148;
      const th = arm * (Math.PI * 2 / 3) + k * Math.PI * 5.2 - t * 0.9;
      pts.push(project(c.x + Math.cos(th) * rad, y, c.z + Math.sin(th) * rad));
    }
    line(ctx, pts, 'rgba(255,180,58,0.34)', 21);
    line(ctx, pts, '#ffd98a', 7, 0.95);
    line(ctx, pts, '#fff6dd', 2, 0.9);
  }
  // chunky spiral arrowheads riding the arms, pointing with the rotation —
  // the surf direction reads without any text
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 4; i++) {
      const k = 0.14 + i * 0.24, y = k * 460, rad = 58 + k * 148;
      const th = arm * (Math.PI * 2 / 3) + k * Math.PI * 5.2 - t * 0.9;
      const p = project(c.x + Math.cos(th) * rad, y, c.z + Math.sin(th) * rad);
      const q = project(c.x + Math.cos(th + 0.35) * rad, y + 16, c.z + Math.sin(th + 0.35) * rad);
      if (!p || p.x < 30 || p.x > W - 30 || p.y < 90 || p.y > H - 60) continue;
      arrowHead(ctx, p, q, Math.max(13, Math.min(26, 34 * p.scale)));
    }
  }
  if (top && top.depth < 1500 && top.x > 240 && top.x < W - 240)
    return [spiralLabel || 'SPIRAL WIND WALL — SURF WITH IT', top.x, 112, 'rgba(3,34,43,0.94)', '#ffd98a', 20];
  return null;
}

// The wall ring around the archipelago: curls + tangent arrows showing the surf direction.
function drawWindWallRing(ctx, t, plane) {
  const c = stormCentre(t);
  const pts = [];
  for (let a = 0; a <= 72; a++) {
    const th = a / 72 * Math.PI * 2;
    pts.push(project(c.x + Math.cos(th) * WALL_RADIUS, 150 + Math.sin(th * 3 + t) * 26, c.z + Math.sin(th) * WALL_RADIUS));
  }
  line(ctx, pts, 'rgba(255,180,58,0.22)', 30);
  line(ctx, pts, 'rgba(255,217,138,0.85)', 5);
  for (let i = 0; i < 24; i++) {
    const th = i / 24 * Math.PI * 2 + t * 0.05;
    const x = c.x + Math.cos(th) * WALL_RADIUS, z = c.z + Math.sin(th) * WALL_RADIUS;
    const y = 150 + Math.sin(th * 3 + t) * 26;
    const p = project(x, y, z);
    if (!p || p.depth > 1200 || p.x < -60 || p.x > W + 60) continue;
    // small spiral curl, billboarded
    const s = Math.max(8, Math.min(52, 62 * p.scale));
    ctx.save(); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a2 = k / 40 * Math.PI * 4.4, rr = s * (0.12 + k / 40 * 0.88);
      const px = p.x + Math.cos(a2) * rr, py = p.y + Math.sin(a2) * rr * 0.72;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke(); ctx.restore();
    // chunky tangent arrowhead on the wall: surf this way for boost
    if (i % 2 === 0 && p.x > 40 && p.x < W - 40 && p.y > 100 && p.y < H - 70) {
      const tx = -Math.sin(th), tz = Math.cos(th);
      const q = project(x + tx * 60, y, z + tz * 60);
      arrowHead(ctx, p, q, Math.max(14, Math.min(34, 42 * p.scale)));
    }
  }
  void plane;
}

function drawIsland(ctx, isl, t, isTarget, minimal, labelSink) {
  const centre = project(isl.x, isl.topY, isl.z);
  if (!centre || centre.depth < isl.radius * 2.4) return;   // under the camera: skip, never smear
  const rim = [], rimLow = [];
  for (let a = 0; a < 14; a++) {
    const th = a / 14 * Math.PI * 2;
    const rr = isl.radius * (0.86 + 0.18 * Math.sin(isl.seed + th * 3));
    rim.push(project(isl.x + Math.cos(th) * rr, isl.topY, isl.z + Math.sin(th) * rr));
    rimLow.push(project(isl.x + Math.cos(th) * rr * 0.42, isl.topY * 0.25, isl.z + Math.sin(th) * rr * 0.42));
  }
  if (rim.some(p => !p) || rimLow.some(p => !p)) return;
  const tip = project(isl.x, isl.topY * 0.30, isl.z);
  if (!tip) return;
  for (let a = 0; a < 14; a++) {
    const b = (a + 1) % 14;
    poly(ctx, [rim[a], rim[b], rimLow[b], rimLow[a]], a % 2 ? '#7a5c3e' : '#8f6f47');
    poly(ctx, [rimLow[a], rimLow[b], tip], a % 2 ? '#5d4630' : '#6d5439');
  }
  poly(ctx, rim, DISTRICTS[isl.district].tint, '#fff3d0', 2);
  // runway strip with threshold bars and centreline dashes
  const ca = Math.cos(isl.runwayAngle), sa = Math.sin(isl.runwayAngle);
  const L = isl.radius * 0.80, Wd = isl.radius * 0.27;
  const corner = (along, side) => project(isl.x + ca * along - sa * side, isl.topY + 1.2, isl.z + sa * along + ca * side);
  poly(ctx, [corner(-L, -Wd), corner(L, -Wd), corner(L, Wd), corner(-L, Wd)], '#22333a', '#ffe9b0', 2);
  for (let i = -3; i <= 3; i++) line(ctx, [corner(i * L / 3.6, 0), corner(i * L / 3.6 + L / 9, 0)], '#ffffff', Math.max(1.5, 3.2 * (corner(0, 0)?.scale || 0.01)));
  // houses with amber roofs + optional lighthouse
  const islDepth = Math.hypot(isl.x - cam.x, isl.z - cam.z);
  for (let i = 0; i < (islDepth < 680 ? isl.houses : 0); i++) {
    const a = isl.seed + i * 2.4, rr = isl.radius * 0.55;
    const p = project(isl.x + Math.cos(a) * rr, isl.topY, isl.z + Math.sin(a) * rr);
    if (!p) continue;
    const s = Math.max(3, 8.5 * p.scale);
    ctx.fillStyle = '#fff6dd'; ctx.fillRect(p.x - s / 2, p.y - s * 0.8, s, s * 0.8);
    ctx.fillStyle = '#d97b2f';
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.65, p.y - s * 0.8); ctx.lineTo(p.x, p.y - s * 1.35); ctx.lineTo(p.x + s * 0.65, p.y - s * 0.8); ctx.closePath(); ctx.fill();
  }
  if (isl.lighthouse) {
    const p = project(isl.x - isl.radius * 0.6, isl.topY, isl.z + isl.radius * 0.3);
    if (p) {
      const s = Math.max(6, 27 * p.scale);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - s * 0.16, p.y - s, s * 0.32, s);
      ctx.fillStyle = '#c73e2e'; ctx.fillRect(p.x - s * 0.16, p.y - s * 0.72, s * 0.32, s * 0.2);
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.05, s * 0.17, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (isl.delivered && !minimal) {
    const p = project(isl.x, isl.topY + 26, isl.z);
    // pill only when close, fully in frame and clear of the banner/footer zone
    if (p && p.depth < 260 && p.x > 110 && p.x < W - 110 && p.y > 110 && p.y < 545)
      labelSink.push(['DELIVERED ✓', p.x, p.y, 'rgba(10,80,52,0.9)', '#d8ffe9', 15]);
  }
  if (isTarget) {
    const top = project(isl.x, isl.topY + 82, isl.z), bot = project(isl.x, isl.topY, isl.z);
    if (top && bot) {
      line(ctx, [bot, top], 'rgba(255,180,58,0.55)', 7);
      const pulse = 1 + Math.sin(t * 4) * 0.12;
      ctx.strokeStyle = '#ffb43a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(bot.x, bot.y, isl.radius * bot.scale * pulse, isl.radius * bot.scale * 0.34 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      if (minimal) {
        // cover: a bold chevron over the runway, no third callout label
        ctx.save(); ctx.translate(top.x, top.y + 22);
        ctx.fillStyle = '#ffb43a'; ctx.strokeStyle = '#07303c'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(-24, -12); ctx.lineTo(0, -2); ctx.lineTo(24, -12);
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (top.x > 170 && top.x < W - 170 && top.y > 120 && top.y < 560) {
        labelSink.push(['▼ DROP HERE — ' + isl.name.toUpperCase() + ' RUNWAY', top.x, top.y - 14, 'rgba(90,48,4,0.92)', '#ffe9b0', 20]);
      }
    }
  }
}

function drawEyeGate(ctx, gate, t, minLabelY) {
  if (!gate || gate.passed) return;
  const r = eyeGateRadius(gate, t);
  const side = { x: Math.cos(gate.angle), z: -Math.sin(gate.angle) };
  const ringPts = rad => {
    const pts = [];
    for (let a = 0; a <= 40; a++) {
      const th = a / 40 * Math.PI * 2;
      pts.push(project(gate.x + side.x * Math.cos(th) * rad, gate.y + Math.sin(th) * rad, gate.z + side.z * Math.cos(th) * rad));
    }
    return pts;
  };
  const centre = project(gate.x, gate.y, gate.z);
  if (centre) {
    // wet annulus vs dry centre, readable before the label: dark rain band
    // between the amber rim and the mint centre, clear disc in the middle
    poly(ctx, ringPts(r), 'rgba(16,74,104,0.42)');
    poly(ctx, ringPts(r * 0.45), 'rgba(127,232,168,0.16)');
    ctx.save(); ctx.strokeStyle = 'rgba(190,235,240,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const th = i * 2.39996, rr = r * (0.58 + (i % 5) * 0.09);
      const p = project(gate.x + side.x * Math.cos(th) * rr, gate.y + Math.sin(th) * rr,
                        gate.z + side.z * Math.cos(th) * rr);
      if (!p) continue;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 5, p.y + 15); ctx.stroke();
    }
    ctx.restore();
  }
  line(ctx, ringPts(r), 'rgba(255,180,58,0.28)', 20);
  line(ctx, ringPts(r), '#ffb43a', 5);
  line(ctx, ringPts(r * 0.45), '#7fe8a8', 5);
  if (centre) {
    // shrink ticks on the rim, pointing in: the eye is closing
    ctx.save(); ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let a = 0; a < 12; a++) {
      const th = a / 12 * Math.PI * 2;
      const p1 = project(gate.x + side.x * Math.cos(th) * r, gate.y + Math.sin(th) * r,
                         gate.z + side.z * Math.cos(th) * r);
      const p2 = project(gate.x + side.x * Math.cos(th) * r * 0.86, gate.y + Math.sin(th) * r * 0.86,
                         gate.z + side.z * Math.cos(th) * r * 0.86);
      if (!p1 || !p2) continue;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#d8ffe9'; ctx.beginPath(); ctx.arc(centre.x, centre.y, 5, 0, Math.PI * 2); ctx.fill();
    return ['EYE GATE: CENTRE DRY · EDGE WET', centre.x,
      Math.max(minLabelY || 98, centre.y - Math.max(48, r * centre.scale + 34)),
      'rgba(3,34,43,0.94)', '#d8ffe9', 19];
  }
  return null;
}

function drawLightning(ctx, bolts, t) {
  let labelled = false;
  for (const bolt of bolts) {
    const st = lightningState(bolt, t);
    if (st === 'idle') continue;
    const pts = [];
    for (let a = 0; a <= 24; a++) {
      const th = a / 24 * Math.PI * 2;
      pts.push(project(bolt.x + Math.cos(th) * bolt.radius, bolt.y + 3, bolt.z + Math.sin(th) * bolt.radius));
    }
    if (st === 'telegraph') {
      poly(ctx, pts, 'rgba(230,40,30,0.30)');
      line(ctx, pts, '#ff4a3a', 4);
      const p = project(bolt.x, bolt.y + 52, bolt.z);
      // label only when the whole telegraph sits comfortably in frame
      if (p && p.depth < 520 && !labelled && p.x > 190 && p.x < W - 190 && p.y > 115 && p.y < 545) {
        labelled = true; labelPlate(ctx, '⚡ LIGHTNING — KEEP CLEAR', p.x, p.y, 'rgba(120,20,16,0.92)', '#ffe9b0', 16);
      }
    } else {
      const top = project(bolt.x + 14, bolt.y + 300, bolt.z), bot = project(bolt.x, bolt.y, bolt.z);
      if (top && bot) {
        const jag = [];
        for (let i = 0; i <= 8; i++) {
          const k = i / 8;
          jag.push({ x: top.x + (bot.x - top.x) * k + (i % 2 ? 16 : -13) * (1 - k), y: top.y + (bot.y - top.y) * k });
        }
        line(ctx, jag, 'rgba(255,240,170,0.45)', 11);
        line(ctx, jag, '#fffbe8', 4);
      }
      poly(ctx, pts, 'rgba(255,240,170,0.5)');
    }
  }
}

function drawCargo(ctx, cargo) {
  if (!cargo) return;
  const p = project(cargo.x, cargo.y, cargo.z);
  if (!p) return;
  const s = Math.max(9, 15 * p.scale);
  if (cargo.chute && !cargo.landed) {
    ctx.fillStyle = '#ffb43a';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.15, s * 1.15, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - s * 1.1, p.y - s * 1.15); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + s * 1.1, p.y - s * 1.15); ctx.stroke();
  }
  ctx.fillStyle = '#b5762f'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#5d3c14'; ctx.lineWidth = 2; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.fillStyle = '#fff6dd'; ctx.font = '700 ' + Math.max(9, s * 0.34) + 'px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('POST', p.x, p.y + s * 0.12);
}

// The courier plane from behind: amber wings, pusher-prop ring, parcel slung underneath.
function drawPlane(ctx, plane, t, carrying, scale, lift) {
  const p = project(plane.x, plane.y, plane.z);
  if (!p) return;
  const bob = Math.sin(t * 2.2) * 4;
  // soft shadow on the sea far below, so the plane reads as flown, not pasted
  const sh = project(plane.x + 26, 2, plane.z + 18);
  if (sh && sh.y > p.y + 40 && sh.y < H + 30) {
    ctx.save(); ctx.fillStyle = 'rgba(2,24,32,0.35)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 120 * (scale || 1.55) / 1.55, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save(); ctx.translate(p.x, p.y + bob - (lift || 0)); ctx.rotate(plane.bank * 0.55);
  const S = scale || 1.55;
  ctx.scale(S, S);
  // speed streaks when surfing
  if (plane.boostTimer > 0) {
    ctx.strokeStyle = 'rgba(255,217,138,0.85)'; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 34, 26); ctx.lineTo(i * 44, 92); ctx.stroke(); }
  }
  // main wing
  ctx.fillStyle = '#ffb43a';
  ctx.beginPath(); ctx.moveTo(-118, 6); ctx.lineTo(-30, -8); ctx.lineTo(30, -8); ctx.lineTo(118, 6); ctx.lineTo(112, 20); ctx.lineTo(-112, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0e5a68';
  ctx.fillRect(-118, 4, 26, 15); ctx.fillRect(92, 4, 26, 15);
  ctx.fillStyle = '#7a3c05'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('STORM', -62, 16); ctx.fillText('POST', 62, 16);
  // fuselage (rear view) + canopy
  ctx.fillStyle = '#f28c28';
  ctx.beginPath(); ctx.ellipse(0, 2, 21, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#bfeef2'; ctx.beginPath(); ctx.ellipse(0, -20, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0e5a68'; ctx.beginPath(); ctx.ellipse(0, -23, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
  // tailplane + fin
  ctx.fillStyle = '#ffb43a';
  ctx.beginPath(); ctx.moveTo(-52, 40); ctx.lineTo(52, 40); ctx.lineTo(46, 50); ctx.lineTo(-46, 50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c73e2e';
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(9, 44); ctx.lineTo(-9, 44); ctx.closePath(); ctx.fill();
  // pusher propeller ring + blur disc + spinning blades (signature silhouette)
  ctx.fillStyle = 'rgba(255,246,221,0.16)';
  ctx.beginPath(); ctx.arc(0, 34, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 34, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(0, 34); ctx.rotate(t * 28);
  ctx.fillStyle = 'rgba(255,246,221,0.85)';
  for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.ellipse(0, -15, 4.5, 15, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // parcel slung underneath
  if (carrying) {
    ctx.strokeStyle = '#5d3c14'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-12, 26); ctx.lineTo(-13, 58); ctx.moveTo(12, 26); ctx.lineTo(13, 58); ctx.stroke();
    ctx.fillStyle = '#b5762f'; ctx.fillRect(-17, 58, 34, 26);
    ctx.strokeRect(-17, 58, 34, 26);
    ctx.fillStyle = '#fff6dd'; ctx.font = '800 11px system-ui'; ctx.fillText('POST', 0, 75);
  }
  ctx.restore();
}

function drawRain(ctx, t, intensity) {
  ctx.save(); ctx.strokeStyle = 'rgba(190,235,240,0.4)'; ctx.lineWidth = 2;
  const n = Math.floor(70 * intensity);
  for (let i = 0; i < n; i++) {
    const x = (i * 167 + t * 620) % (W + 120) - 60;
    const y = (i * 271 + t * 980) % H;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 13, y + 30); ctx.stroke();
  }
  ctx.restore();
}

export function renderWorld(ctx, state) {
  const { plane, islands, targetId, gate, bolts, cargo, t, level, carrying,
          minimal, spiralLabel, planeScale, planeLift } = state;
  makeCamera(plane, plane.shake, t);
  drawSkyAndSea(ctx, t, level);
  const spiralPlate = drawStormTower(ctx, t, spiralLabel);
  drawWindWallRing(ctx, t, plane);
  const sorted = [...islands].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  const labelSink = [];
  for (const isl of sorted) {
    const d = Math.hypot(isl.x - cam.x, isl.z - cam.z);
    if (d > 980) continue;
    drawIsland(ctx, isl, t, isl.id === targetId, minimal, labelSink);
  }
  drawLightning(ctx, bolts, t);
  const eyePlate = drawEyeGate(ctx, gate, t, minimal ? 168 : 98);
  drawCargo(ctx, cargo);
  for (const [text, x, y, bg, fg, size] of labelSink) labelPlate(ctx, text, x, y, bg, fg, size);
  if (spiralPlate) labelPlate(ctx, ...spiralPlate);
  if (eyePlate) labelPlate(ctx, ...eyePlate);
  drawPlane(ctx, plane, t, carrying, planeScale, planeLift);
  drawRain(ctx, t, 0.55 + level.wind * 0.45);
  if (plane.hull < 35) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 720);
    g.addColorStop(0, 'rgba(180,30,20,0)'); g.addColorStop(1, 'rgba(180,30,20,0.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
