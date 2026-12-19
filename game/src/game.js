// game.js — STORM POST main loop: title, 5-shift campaign (12 deliveries per shift = all
// 60 islands), eye gates, cargo drops, storm levels, win / game-over / restart,
// deterministic ?shot= scenes and ?autotest=1 checks.
import { buildArchipelago, buildRoute, PARCEL_TYPES, STORM_LEVELS, DISTRICTS } from './world.js';
import { makeEyeGate, judgeEyePass, makeLightning, lightningState } from './storm.js';
import { makePlane, stepPlane, dropCargo, stepCargo, clamp } from './flight.js';
import { renderWorld, W, H } from './render.js';
import { drawHud, drawBanner } from './hud.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10);
const shot = params.get('shot');
const audio = makeAudio();
const SHIFT_GOAL = 12, SHIFTS = 5, CAMPAIGN_GOAL = SHIFT_GOAL * SHIFTS, SHIFT_SECONDS = 420;
const shiftOf = deliveries => Math.min(SHIFTS, Math.floor(deliveries / SHIFT_GOAL) + 1);

let S = null;
function newGame() {
  const islands = buildArchipelago(seed);
  const route = buildRoute(islands);
  const start = islands.find(i => i.id === route[0]);
  const level = STORM_LEVELS[0];
  S = {
    islands, route, routeIdx: 0, deliveries: 0, score: 0, t: 0, state: 'title',
    plane: makePlane(start.x - 160, start.z - 160, start.topY + 95, Math.atan2(160, 160)),
    parcel: PARCEL_TYPES[0], cargo: null, carrying: true, level, levelIdx: 0,
    bolts: makeLightning(islands, level), gate: null, gateSide: 0, cockpit: false,
    message: '', messageUntil: 0, shiftLeft: SHIFT_SECONDS, endReason: '',
  };
  nextLeg(true);
  return S;
}
const target = () => S.islands.find(i => i.id === S.route[S.routeIdx]);
function nextLeg(first) {
  const from = S.routeIdx > 0
    ? S.islands.find(i => i.id === S.route[S.routeIdx - 1])
    : { x: S.plane.x, z: S.plane.z, topY: S.plane.y - 60 };
  S.gate = makeEyeGate(from, target(), S.t);
  S.gateSide = Math.sign((S.plane.x - S.gate.x) * Math.sin(S.gate.angle) + (S.plane.z - S.gate.z) * Math.cos(S.gate.angle)) || 1;
  if (!first) S.parcel = PARCEL_TYPES[S.deliveries % PARCEL_TYPES.length];
}
function say(msg, secs) { S.message = msg; S.messageUntil = S.t + (secs || 3.2); }

function deliver(how) {
  const isl = target();
  isl.delivered = true;
  const gained = Math.round(S.plane.dry) + S.parcel.dryBonus * 4 + (how === 'touchdown' ? 60 : 0);
  S.score += gained; S.deliveries++;
  audio.chime(S.plane.dry);
  say('Delivered to ' + isl.name + ' — parcel ' + Math.round(S.plane.dry) + '% dry  +' + gained, 4);
  S.plane.hull = clamp(S.plane.hull + 8, 0, 100);
  S.cargo = null; S.carrying = true; S.plane.dry = 100;
  if (S.deliveries >= CAMPAIGN_GOAL) {
    endGame(true, 'Five shifts through the living storm. Every parcel home.');
    return;
  }
  S.routeIdx++;
  if (S.deliveries % SHIFT_GOAL === 0) {
    // shift-complete checkpoint: dusk, repairs, a stronger storm next shift
    const doneShift = S.deliveries / SHIFT_GOAL;
    S.shiftLeft = SHIFT_SECONDS;
    S.plane.hull = clamp(S.plane.hull + 30, 0, 100);
    S.levelIdx = shiftOf(S.deliveries) - 1; S.level = STORM_LEVELS[S.levelIdx];
    S.bolts = makeLightning(S.islands, S.level);
    say('Shift ' + doneShift + '/5 complete — ' + S.deliveries + '/60 islands. Hull patched; ' +
        S.level.name + ' for shift ' + (doneShift + 1) + '.', 5);
  }
  nextLeg(false);
}
function loseParcel(why) {
  S.score = Math.max(0, S.score - 40);
  say(why + ' A fresh ' + S.parcel.kind.toLowerCase() + ' is winched up. −40', 4);
  S.cargo = null; S.carrying = true; S.plane.dry = 100;
}
function endGame(won, reason) { S.state = won ? 'won' : 'over'; S.endReason = reason; }

function update(dt) {
  S.t += dt;
  if (S.state !== 'play') return;
  S.shiftLeft -= dt;
  if (S.shiftLeft <= 0) {
    endGame(false, 'Dusk fell on shift ' + shiftOf(S.deliveries) + '/5 — ' + S.deliveries + '/60 delivered.');
    return;
  }
  const input = readInput();
  const events = [];
  stepPlane(S.plane, input, dt, S.t, S.level, S.bolts, events);
  for (const e of events) {
    if (e === 'surf-boost') audio.boost();
    if (e === 'surf-thrown') { audio.thrown(); say('Against the spiral — thrown out of the wall!', 2.2); }
    if (e === 'lightning-hit') { audio.thunder(); say('Lightning strike! Hull ' + Math.round(S.plane.hull) + '%', 2.4); }
  }
  audio.setWind(S.plane.speed / 170, S.plane.surf === 'boost');
  // eye gate crossing
  if (S.gate && !S.gate.passed) {
    const side = Math.sign((S.plane.x - S.gate.x) * Math.sin(S.gate.angle) + (S.plane.z - S.gate.z) * Math.cos(S.gate.angle));
    if (side !== 0 && side !== S.gateSide) {
      const verdict = judgeEyePass(S.gate, S.plane, S.t);
      S.gate.passed = verdict.verdict;
      S.plane.dry = clamp(S.plane.dry + verdict.dryDelta, 0, 100);
      S.score += verdict.verdict === 'centre' ? 50 : 0;
      audio.gate(verdict.verdict === 'centre');
      say(verdict.verdict === 'centre' ? 'Through the eye centre — parcel stays dry +50' :
        verdict.verdict === 'edge' ? 'Clipped the wet edge of the eye — parcel soaked' :
        'Missed the eye gate — rain gets in', 3.4);
    }
    if (side !== 0) S.gateSide = side;
  }
  // cargo
  if (S.cargo) {
    stepCargo(S.cargo, dt, S.islands);
    if (S.cargo.landed === target()) deliver('drop');
    else if (S.cargo.landed === 'sea') loseParcel('Parcel lost to the storm sea.');
    else if (S.cargo.landed) loseParcel('Parcel landed on ' + S.cargo.landed.name + ' — wrong island.');
  }
  // island collision / touchdown delivery
  for (const isl of S.islands) {
    if (Math.hypot(S.plane.x - isl.x, S.plane.z - isl.z) < isl.radius * 0.8 && S.plane.y < isl.topY + 7) {
      if (isl === target() && S.plane.speed < 58 && S.carrying) { deliver('touchdown'); break; }
      S.plane.hull = clamp(S.plane.hull - 34, 0, 100);
      S.plane.y = isl.topY + 42; S.plane.shake = 1;
      say('Clipped ' + isl.name + '! Hull ' + Math.round(S.plane.hull) + '%', 3);
      break;
    }
  }
  if (S.plane.y <= 20) { S.plane.hull = clamp(S.plane.hull - 22 * dt, 0, 100); say('Sea spray! Climb!', 1.2); }
  if (S.plane.hull <= 0) endGame(false, 'The storm took the courier plane. The parcels wait for calmer skies.');
}

// ---- input: keyboard + mouse steer ----
const keys = new Set(); let mouse = null;
addEventListener('keydown', e => {
  audio.unlock();
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' && S.state === 'title') S.state = 'play';
  if ((e.code === 'KeyR') && S.state !== 'title') { const st = 'play'; newGame(); S.state = st; }
  if (e.code === 'KeyP' && (S.state === 'play' || S.state === 'pause')) S.state = S.state === 'play' ? 'pause' : 'play';
  if (e.code === 'KeyM') say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  if (e.code === 'KeyC') S.cockpit = !S.cockpit;
  if (e.code === 'Space' && S.state === 'play' && S.carrying && !S.cargo) {
    S.cargo = dropCargo(S.plane, S.parcel); S.carrying = false; audio.drop();
    say('Parcel away — watch the parachute drift', 2.2);
  }
});
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) / r.width * 2 - 1, y: (e.clientY - r.top) / r.height * 2 - 1, at: performance.now() };
});
canvas.addEventListener('pointerdown', () => { audio.unlock(); if (S.state === 'title') S.state = 'play'; });
function readInput() {
  let pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
  let roll = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (mouse && performance.now() - mouse.at < 4000 && Math.abs(mouse.x) + Math.abs(mouse.y) > 0.25) {
    roll = clamp(mouse.x * 1.4, -1, 1); pitch = clamp(-mouse.y * 1.2, -1, 1);
  }
  return { pitch, roll, boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
           throttleDelta: (keys.has('KeyW') ? 0.55 : 0) - (keys.has('KeyS') ? 0.55 : 0) };
}

// ---- deterministic screenshot scenes, posed through the real game state ----
function poseShot(name) {
  newGame(); S.state = 'play'; S.t = 12.3;
  const islNear = (x, z) => S.islands.reduce((a, b) =>
    Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b);
  const setTarget = isl => { S.route[S.routeIdx] = isl.id; };
  // radar honesty: islands already served this campaign glow green
  const markDelivered = (n, except) => {
    let marked = 0;
    for (const id of S.route) {
      if (marked >= n) break;
      const isl = S.islands.find(i => i.id === id);
      if (isl && isl !== except && !isl.delivered) { isl.delivered = true; marked++; }
    }
  };
  if (name === 'cover') {
    // just off the wind wall, banking in: target runway dead ahead, eye gate
    // between plane and island, spiral tower beyond — two callouts only
    const isl = islNear(348, 274); setTarget(isl);           // New Rain
    S.plane = makePlane(599, 472, 182, Math.atan2(isl.x - 599, isl.z - 472));
    S.plane.speed = 96; S.plane.dry = 94; S.plane.bank = 0.30; S.plane.boostTimer = 0.5; S.plane.surf = 'boost';
    S.deliveries = 3; S.score = 412; markDelivered(3, isl);
    const fx = Math.sin(S.plane.heading), fz = Math.cos(S.plane.heading);
    S.gate = { x: S.plane.x + fx * 205, z: S.plane.z + fz * 205, y: S.plane.y + 6,
               angle: S.plane.heading, born: S.t - 12, passed: null };
    S.bolts = S.bolts.map(b => ({ ...b, phase: 99 }));       // no clipped telegraph on the cover
  } else if (name === 'eye') {
    const isl = islNear(-260, 240); setTarget(isl);           // New Brine
    S.plane = makePlane(30, 640, 238, Math.atan2(isl.x - 30, isl.z - 640));
    S.plane.speed = 88; S.plane.dry = 97; S.plane.bank = -0.16; S.plane.surf = 'boost'; S.plane.boostTimer = 0.5;
    S.deliveries = 5; S.score = 688; S.cockpit = true; markDelivered(5, isl);
    const fx = Math.sin(S.plane.heading), fz = Math.cos(S.plane.heading);
    S.gate = { x: S.plane.x + fx * 215, z: S.plane.z + fz * 215, y: S.plane.y + 4, angle: S.plane.heading, born: S.t - 8, passed: null };
  } else if (name === 'drop') {
    const isl = islNear(300, -240); setTarget(isl);
    const back = Math.atan2(isl.x, isl.z);
    S.plane = makePlane(isl.x - Math.sin(back) * 235, isl.z - Math.cos(back) * 235, isl.topY + 105, back);
    S.plane.speed = 58; S.plane.dry = 89; S.plane.bank = 0.12;
    S.deliveries = 7; S.score = 940; S.carrying = false; markDelivered(7, isl);
    S.cargo = { x: isl.x - Math.sin(back) * 42, z: isl.z - Math.cos(back) * 42, y: isl.topY + 52,
                vx: 0, vz: 0, vy: -9, parcel: S.parcel, landed: null, chute: true };
    S.gate = { x: isl.x + 400, z: isl.z + 400, y: 260, angle: 0, born: S.t, passed: 'centre' };
    S.bolts = S.bolts.map(b => ({ ...b, phase: 99 }));
    // telegraph fully in frame, offset from the falling crate and the plane
    const sideA = back + Math.PI / 2;
    S.bolts[0] = { x: isl.x + Math.sin(sideA) * isl.radius * 2.4, z: isl.z + Math.cos(sideA) * isl.radius * 2.4,
                   y: isl.topY, radius: 36, period: 8, phase: 8 - 1.0 - S.t };
    say('Parcel away — parachute over ' + isl.name + ' runway', 9);
  } else if (name === 'storm') {
    const isl = islNear(600, 260); setTarget(isl);            // Little Moth, full island ahead
    S.plane = makePlane(760, -20, 192, -0.55);                // on the wall, with the rotation
    S.plane.speed = 138; S.plane.dry = 61; S.plane.hull = 68; S.plane.bank = 0.42;
    S.plane.surf = 'boost'; S.plane.boostTimer = 0.6;
    S.deliveries = 33; S.score = 4215; S.levelIdx = 2; S.level = STORM_LEVELS[2];   // shift 3/5, Tempest
    markDelivered(33, isl);
    S.bolts = S.bolts.map(b => ({ ...b, phase: 99 }));
    const fx = Math.sin(S.plane.heading), fz = Math.cos(S.plane.heading);
    S.gate = { x: S.plane.x + fx * 195, z: S.plane.z + fz * 195, y: S.plane.y + 4, angle: S.plane.heading, born: S.t - 11, passed: null };
    say('Surfing the spiral wall — free speed, parcel drying', 9);
  }
  draw();
}

function draw() {
  const minimal = shot === 'cover';                 // cover: spiral + eye callouts only
  renderWorld(ctx, { plane: S.plane, islands: S.islands, targetId: target().id, gate: S.gate,
                     bolts: S.bolts, cargo: S.cargo, t: S.t, level: S.level, carrying: S.carrying,
                     minimal, spiralLabel: minimal ? 'SPIRAL WIND WALL — SURF WITH IT ▲ BOOST' : null,
                     planeScale: minimal ? 1.92 : shot === 'eye' ? 1.7 : 1.62,
                     planeLift: shot === 'eye' ? 74 : shot === 'storm' ? 36 : minimal ? 6 : 0 });
  drawHud(ctx, { plane: S.plane, target: target(), deliveries: S.deliveries, totalIslands: 60,
                 parcel: S.parcel, level: S.level, t: S.t, score: S.score, islands: S.islands,
                 gate: S.gate, shift: shiftOf(S.deliveries), cockpit: S.cockpit, minimal });
  if (S.message && S.t < S.messageUntil && S.state === 'play') {
    ctx.textAlign = 'center'; ctx.font = '800 24px system-ui';
    const w = ctx.measureText(S.message).width + 44;
    ctx.fillStyle = 'rgba(3,30,40,0.88)';
    ctx.beginPath(); ctx.roundRect(640 - w / 2, 612, w, 44, 11); ctx.fill();
    ctx.strokeStyle = '#ffb43a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(S.message, 640, 642);
  }
  if (S.state === 'title') drawBanner(ctx, 'STORM POST', [
    'Surf the spiral wind wall — deliver dry parcels to 60 floating islands.',
    'With the spiral: BOOST and your parcel dries. Against it: thrown out.',
    'Thread each EYE GATE through its centre to keep the parcel dry;',
    'the wet edge soaks it. Drop cargo (SPACE) onto the amber runway,',
    'dodge the red lightning circles, mind hull and the shift clock.',
    'Arrows pitch/roll · W/S throttle · SHIFT boost · C cockpit.',
    'Campaign: 5 shifts × 12 deliveries = all 60 islands. Each shift the',
    'storm grows stronger; dusk or a broken hull ends the campaign.',
  ], 'PRESS ENTER TO FLY');
  if (S.state === 'pause') drawBanner(ctx, 'PAUSED', ['The storm waits for no courier. Well — just this once.'], 'P TO RESUME');
  if (S.state === 'won' || S.state === 'over') drawBanner(ctx, S.state === 'won' ? 'ALL 60 DELIVERED' : 'GAME OVER', [
    S.endReason, 'Deliveries ' + S.deliveries + ' / 60 islands · Score ' + S.score,
    'Final parcel dryness ' + Math.round(S.plane.dry) + '% · Hull ' + Math.round(S.plane.hull) + '%',
  ], 'PRESS R TO FLY AGAIN');
}

// ---- autotest: fixed-step simulation checks, summary into the DOM ----
function autotest() {
  const out = []; const check = (name, ok) => out.push((ok ? 'PASS ' : 'FAIL ') + name);
  newGame();
  check('60 islands', S.islands.length === 60);
  check('6 districts x10', DISTRICTS.every((_, d) => S.islands.filter(i => i.district === d).length === 10));
  check('route visits 60 unique', new Set(S.route).size === 60);
  const p = makePlane(860, 0, 200, 0);                  // on wall, with rotation (tangent +z)
  const before = p.speed;
  for (let i = 0; i < 60; i++) stepPlane(p, { pitch: 0, roll: 0 }, 1 / 60, i / 60, STORM_LEVELS[0], [], null);
  check('surf with spiral boosts', p.surf === 'boost' && p.speed > before);
  const q = makePlane(860, 0, 200, Math.PI);            // against rotation
  q.dry = 90;
  for (let i = 0; i < 60; i++) stepPlane(q, { pitch: 0, roll: 0 }, 1 / 60, i / 60, STORM_LEVELS[0], [], null);
  check('against spiral thrown + soaked', q.surf === 'thrown' && q.dry < 90);
  const gate = makeEyeGate({ x: 0, z: 0, topY: 100 }, { x: 0, z: 400, topY: 100 }, 0);
  check('eye centre dry', judgeEyePass(gate, { x: gate.x, z: gate.z, y: gate.y }, 1).verdict === 'centre');
  check('eye edge wet', judgeEyePass(gate, { x: gate.x + 60, z: gate.z, y: gate.y }, 1).dryDelta < 0);
  const isl = S.islands[0];
  const c = dropCargo(makePlane(isl.x, isl.z, isl.topY + 60, 0), PARCEL_TYPES[0]);
  c.vx = 0; c.vz = 0;
  for (let i = 0; i < 600 && !c.landed; i++) stepCargo(c, 1 / 60, S.islands);
  check('cargo lands on island', !!c.landed && c.landed !== 'sea');
  check('lightning telegraphs before strike',
    S.bolts.some(b => { for (let t = 0; t < 30; t += 0.1) if (lightningState(b, t) === 'telegraph') return true; return false; }));
  // campaign: 5 shifts x 12 = 60, checkpoint at 12, win screen only at 60
  check('campaign math 5x12=60', CAMPAIGN_GOAL === 60 && shiftOf(0) === 1 && shiftOf(12) === 2 &&
    shiftOf(33) === 3 && shiftOf(59) === 5 && shiftOf(60) === 5);
  newGame(); S.state = 'play'; S.deliveries = 11; S.routeIdx = 11; S.shiftLeft = 5; S.plane.hull = 50;
  deliver('drop');
  check('shift checkpoint at 12 (clock+hull+storm reset, campaign continues)',
    S.deliveries === 12 && S.state === 'play' && S.shiftLeft === SHIFT_SECONDS &&
    S.plane.hull > 50 && S.levelIdx === 1);
  newGame(); S.state = 'play'; S.deliveries = 59; S.routeIdx = 59;
  deliver('drop');
  check('win at 60/60', S.deliveries === 60 && S.state === 'won');
  const fails = out.filter(l => l.startsWith('FAIL')).length;
  document.getElementById('autotest').textContent =
    'AUTOTEST ' + (fails ? 'FAIL' : 'PASS') + '\n' + out.join('\n');
  S.state = 'play'; draw();
}

if (params.get('autotest')) autotest();
else if (shot) poseShot(shot);
else {
  newGame(); draw();
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.state === 'play') update(dt); else S.t += dt * 0.25;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
void W; void H;
