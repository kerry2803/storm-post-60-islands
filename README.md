# STORM POST — surf the spiral wind wall, deliver dry parcels to all 60 floating islands in five shifts

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/kerry2803/storm-post-60-islands/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/kerry2803/storm-post-60-islands/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)


You are the last air courier inside a living storm. Sixty floating islands in six
districts are waiting for medicine, seed sacks, lamp oil, letters, tea and clock
parts — and every parcel has to arrive dry. The campaign is five shifts of twelve
deliveries each: serve every one of the 60 islands to win.

## The storm is the road

- **Spiral wind wall.** A rotating wall of wind rings the archipelago, with a
  spiral storm tower at its heart. Enter the wall flying *with* the rotation and
  it throws you forward in a surf boost while your parcel dries. Fly *against*
  it and the wall flings you out, rattles your hull and soaks the parcel.
- **Eye gates.** On every leg a shrinking storm-eye ring hangs over the route.
  Thread its centre and the parcel stays dry (+50). Clip the wet edge, or miss
  the eye entirely, and rain gets in — watch the **PARCEL DRY %** instrument.
- **Cargo drops.** Line up over the amber runway and drop with SPACE; the
  parachute drifts, so lead the island. A slow touchdown on the runway also
  delivers, for a bonus. Wrong island or the sea costs you.
- **Lightning.** Fixed strike points telegraph with a red circle before the
  bolt falls. Keep clear or lose hull.
- **The campaign: 5 shifts × 12 = 60 islands.** Each shift you deliver 12 parcels
  before dusk; a shift-complete checkpoint patches the hull, resets the clock and
  the storm grows — Squall, Gale, Tempest, The Living Storm, Eye of the Storm —
  with faster wind and more frequent lightning. Deliver the 60th parcel to win;
  dusk mid-shift or hull at zero ends the campaign.

## Controls

Arrow keys pitch and roll · W/S throttle · SHIFT boost · SPACE drop parcel ·
C cockpit panel · mouse steers · P pause · R restart · M mute. Sound is
procedural WebAudio (wind, surf boost, thunder, delivery chime) and starts on
your first key press.

The HUD shows altitude, speed and heading (or a lit cockpit gauge strip with C),
a compass strip, the surf state, the next island with distance and bearing,
delivered x/60 and shift n/5, and a 60-island radar with the wind wall ring.

## Run it

Static files, no network, no build step: serve `game/` with any static server
(`node serve.ts`, then open the printed address) or open it through the
make.fun hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`.

Deterministic scenes for screenshots: `?shot=cover|eye|drop|storm&seed=7`.
Self-checks: `?autotest=1` runs fixed-step simulation checks in the page.

Source layout: `game/src/world.js` (seeded 60-island archipelago),
`storm.js` (wind wall, eye gates, lightning), `flight.js` (plane and cargo
physics), `render.js` (canvas 3D chase view), `hud.js` (instruments),
`audio.js` (procedural sound), `game.js` (loop, input, shot poses, autotest).
