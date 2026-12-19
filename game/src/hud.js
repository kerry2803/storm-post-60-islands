// hud.js — lit instruments: ALT / SPD / HDG (brief), PARCEL DRY % signature score, compass,
// surf meter, next-island arrow, and a 60-island radar. Tabular numbers, labels not colour-only.
import { W, H, labelPlate } from './render.js';
import { headingDeg, compassPoint, clamp } from './flight.js';
import { DISTRICTS } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(3,30,40,0.86)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,58,0.85)'; ctx.lineWidth = 2; ctx.stroke();
}
function gauge(ctx, x, y, label, value, unit, frac, colour) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9fd8de'; ctx.font = '700 15px system-ui';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#fff6dd'; ctx.font = '800 34px ui-monospace, monospace';
  ctx.fillText(value, x, y + 36);
  ctx.fillStyle = '#9fd8de'; ctx.font = '700 14px system-ui';
  ctx.font = '800 34px ui-monospace, monospace'; const vw = ctx.measureText(value).width;
  ctx.font = '700 14px system-ui'; ctx.fillText(unit, x + vw + 8, y + 36);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x, y + 46, 150, 7);
  ctx.fillStyle = colour; ctx.fillRect(x, y + 46, 150 * clamp(frac, 0, 1), 7);
}

export function drawHud(ctx, state) {
  const { plane, target, deliveries, totalIslands, parcel, level, t, score,
          shift, cockpit, minimal } = state;
  // title + mission strip
  panel(ctx, 18, 14, 520, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a'; ctx.font = '900 27px system-ui';
  ctx.fillText('STORM POST', 36, 46);
  ctx.fillStyle = '#d8f2f4'; ctx.font = '600 16px system-ui';
  ctx.fillText('60 islands · 5 shifts × 12 · ' + level.name + ' · ' + DISTRICTS[target.district].name, 36, 68);

  // compass strip: cardinal/intercardinal letters only, ticks between
  const deg = headingDeg(plane);
  panel(ctx, 470, 14, 340, 52);
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const x = 640 + (hd - deg + (hd - deg > 180 ? -360 : hd - deg < -180 ? 360 : 0)) * 2.4;
    if (x < 486 || x > 794) continue;
    if (hd % 45 === 0) {
      ctx.fillStyle = hd % 90 === 0 ? '#ffd98a' : '#d8f2f4';
      ctx.font = hd % 90 === 0 ? '800 20px system-ui' : '700 16px system-ui';
      ctx.fillText(compassPoint(hd), x, 40);
    }
    ctx.fillStyle = '#9fd8de';
    ctx.fillRect(x - 1, 48, 2, 10);
  }
  ctx.fillStyle = '#ffb43a';
  ctx.beginPath(); ctx.moveTo(640, 66); ctx.lineTo(632, 54); ctx.lineTo(648, 54); ctx.closePath(); ctx.fill();

  // left instruments: ALT / SPD / HDG (the cockpit strip replaces these)
  if (!cockpit) {
    panel(ctx, 18, 500, 196, 204);
    gauge(ctx, 36, 534, 'ALTITUDE', String(Math.round(plane.y * 3.28)).padStart(4, '0'), 'ft', plane.y / 420, '#7fe8a8');
    gauge(ctx, 36, 600, 'SPEED', String(Math.round(plane.speed * 1.94)).padStart(3, '0'), 'kt', plane.speed / 170, '#ffd98a');
    ctx.fillStyle = '#9fd8de'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('HEADING', 36, 666);
    ctx.fillStyle = '#fff6dd'; ctx.font = '800 30px ui-monospace, monospace';
    ctx.fillText(String(Math.round(deg)).padStart(3, '0') + '° ' + compassPoint(deg), 36, 698);
  }

  // right: signature PARCEL DRY % + hull + deliveries
  panel(ctx, 1010, 14, 252, 218);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8de'; ctx.font = '700 15px system-ui';
  ctx.fillText('PARCEL DRY %', 1030, 42);
  const dry = Math.round(plane.dry);
  ctx.fillStyle = dry >= 70 ? '#7fe8a8' : dry >= 40 ? '#ffd98a' : '#ff8a7a';
  ctx.font = '900 58px ui-monospace, monospace';
  ctx.fillText(dry + '%', 1028, 100);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(1030, 112, 212, 12);
  ctx.fillRect(1030, 112, 212 * plane.dry / 100, 12);
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  let rel = Math.atan2(dx, dz) - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  ctx.fillStyle = '#d8f2f4'; ctx.font = '600 16px system-ui';
  ctx.fillText(parcel.kind + ' →', 1030, 146);
  ctx.fillText(target.name + ' · ' + Math.round(dist) + ' m', 1030, 168);
  // bearing arrow to the target, inside the panel — never over the eye gate
  ctx.save(); ctx.translate(1232, 160); ctx.rotate(rel);
  ctx.fillStyle = '#ffb43a';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(7, 7); ctx.lineTo(0, 2); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 16px system-ui';
  ctx.fillText('Delivered ' + deliveries + '/' + totalIslands + ' · Shift ' + shift + '/5', 1030, 190);
  ctx.fillStyle = '#d8f2f4'; ctx.font = '600 16px system-ui';
  ctx.fillText('Score ' + score + ' · Hull ' + Math.round(plane.hull) + '%', 1030, 212);
  ctx.fillStyle = plane.hull > 40 ? '#7fe8a8' : '#ff8a7a';
  ctx.fillRect(1030, 218, 212 * clamp(plane.hull, 0, 100) / 100, 6);

  // surf meter (hidden on the minimal cover: the spiral label carries it)
  if (!minimal) {
    const surfText = plane.surf === 'boost' ? 'SURF: WITH SPIRAL ▲ BOOST' :
      plane.surf === 'thrown' ? 'SURF: AGAINST SPIRAL ▼ THROWN' : 'SURF: — find the wind wall —';
    labelPlate(ctx, surfText, 196, 106, plane.surf === 'thrown' ? 'rgba(120,20,16,0.92)' :
      plane.surf === 'boost' ? 'rgba(10,80,52,0.92)' : 'rgba(3,34,43,0.82)', '#ffe9b0', 18);
  }

  drawRadar(ctx, state);
  if (cockpit) drawCockpit(ctx, plane, deg);
  else {
    // controls footer on its own pill, clear of both bottom panels
    const foot = '←→ roll · ↑↓ pitch · W/S throttle · SHIFT boost · SPACE drop · C cockpit · P pause · R restart · M mute';
    ctx.font = '600 14px system-ui';
    const fw = ctx.measureText(foot).width + 28;
    ctx.fillStyle = 'rgba(3,30,40,0.78)';
    ctx.beginPath(); ctx.roundRect(640 - fw / 2, H - 40, fw, 28, 9); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(216,242,244,0.95)';
    ctx.fillText(foot, 640, H - 21);
  }
  void t;
}

// Lit instrument-panel foreground strip (C toggles): round ALT/SPD/HDG gauges.
function drawCockpit(ctx, plane, deg) {
  panel(ctx, 370, 594, 540, 120);
  ctx.fillStyle = 'rgba(255,180,58,0.14)';
  ctx.beginPath(); ctx.roundRect(370, 594, 540, 26, 12); ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = '700 14px system-ui';
  ctx.fillText('STORM POST COCKPIT · SPACE drop parcel · SHIFT boost · C hide panel', 640, 612);
  const dial = (cx, label, value, frac, colour) => {
    const cy = 652, r = 34;
    ctx.fillStyle = '#06222c'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + i / 8 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(216,242,244,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb43a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10)); ctx.stroke();
    ctx.fillStyle = '#fff6dd'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.font = '800 17px ui-monospace, monospace'; ctx.fillStyle = '#fff6dd';
    ctx.fillText(value, cx, cy + 21);
    ctx.font = '700 13px system-ui'; ctx.fillStyle = '#9fd8de';
    ctx.fillText(label, cx, cy + 42);
  };
  dial(472, 'ALT ft', String(Math.round(plane.y * 3.28)).padStart(4, '0'), plane.y / 420, '#7fe8a8');
  dial(640, 'SPD kt', String(Math.round(plane.speed * 1.94)).padStart(3, '0'), plane.speed / 170, '#ffd98a');
  dial(808, 'HDG ' + compassPoint(deg), String(Math.round(deg)).padStart(3, '0') + '°', deg / 360, '#7fd8e8');
}

function drawRadar(ctx, state) {
  const { plane, islands, target, gate } = state;
  const cx = 1146, cy = 596, R = 96;
  panel(ctx, cx - R - 14, cy - R - 30, (R + 14) * 2, (R + 14) * 2 + 16);
  ctx.fillStyle = '#9fd8de'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('60-ISLAND RADAR', cx, cy - R - 10);
  ctx.strokeStyle = 'rgba(255,217,138,0.8)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();   // wind wall
  // spiral glyph at centre
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let k = 0; k <= 50; k++) {
    const a = k / 50 * Math.PI * 4.6, rr = 3 + k / 50 * 20;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const map = (x, z) => [cx + x / 900 * R, cy + z / 900 * R];
  for (const isl of islands) {
    const [x, y] = map(isl.x, isl.z);
    ctx.fillStyle = isl.delivered ? '#7fe8a8' : isl.id === target.id ? '#ffb43a' : '#cfe8e2';
    ctx.beginPath(); ctx.arc(x, y, isl.id === target.id ? 5 : 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (gate && !gate.passed) {
    const [x, y] = map(gate.x, gate.z);
    ctx.strokeStyle = '#7fe8a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
  }
  const [px, py] = map(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBanner(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(2,24,32,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 120, 700, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = '900 54px system-ui';
  ctx.fillText(title, 640, 205);
  ctx.fillStyle = '#eaf7f5'; ctx.font = '600 21px system-ui';
  lines.forEach((ln, i) => ctx.fillText(ln, 640, 258 + i * 34));
  ctx.fillStyle = '#ffb43a'; ctx.font = '800 24px system-ui';
  ctx.fillText(footer, 640, 258 + lines.length * 34 + 34);
}
