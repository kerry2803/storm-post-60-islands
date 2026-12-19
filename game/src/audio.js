// audio.js — procedural WebAudio: wind, surf boost, cargo drop, thunder, delivery chime. No files.
export function makeAudio() {
  let ctx = null, master = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; d[i] = last * 3.2; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 520; filt.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0.05;
      src.connect(filt).connect(windGain).connect(master); src.start();
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    setWind(speed01, surfing) { if (windGain && !muted) windGain.gain.value = 0.03 + speed01 * 0.10 + (surfing ? 0.07 : 0); },
    boost() { tone(320, 0.5, 'sawtooth', 0.06, 880); },
    thrown() { tone(220, 0.45, 'square', 0.07, 70); },
    drop() { tone(900, 0.7, 'sine', 0.08, 240); },
    chime(dry) { tone(660, 0.18, 'triangle', 0.12); setTimeout(() => tone(dry > 70 ? 990 : 520, 0.3, 'triangle', 0.12), 130); },
    thunder() { tone(58, 1.1, 'sawtooth', 0.16, 34); },
    gate(centre) { tone(centre ? 1180 : 420, 0.35, 'triangle', 0.1, centre ? 1560 : 300); },
  };
}
