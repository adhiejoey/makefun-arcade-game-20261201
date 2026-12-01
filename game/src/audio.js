// VOID SALVAGE — audio.js
// Procedural WebAudio synth SFX. No audio files, no network. Guarded so a
// missing AudioContext never throws. Created lazily on the first user gesture.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let engineNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, cutoff) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cutoff || 900;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.4, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    setMuted(m) { muted = !!m; return muted; },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    uiClick() { tone(1200, 0.06, 'square', 0.12); },
    shoot() { tone(880, 0.09, 'square', 0.10, 220); },
    explosion(big) {
      noiseBurst(big ? 0.7 : 0.35, big ? 0.5 : 0.3, big ? 500 : 900);
      tone(big ? 90 : 120, big ? 0.6 : 0.3, 'sine', 0.35, 40);
    },
    coin() { tone(1318, 0.08, 'sine', 0.18); setTimeout(() => tone(1760, 0.12, 'sine', 0.18), 70); },
    powerup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.16), i * 70)); },
    hit() { tone(160, 0.15, 'sawtooth', 0.22, 90); },
    dash() { noiseBurst(0.18, 0.2, 2400); },
    comboUp(n) { tone(440 + n * 90, 0.1, 'triangle', 0.15); },
    waveClear() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.16), i * 80)); },
    bossAlarm() { tone(220, 0.4, 'sawtooth', 0.2, 110); setTimeout(() => tone(220, 0.4, 'sawtooth', 0.2, 110), 450); },
    gameOver() { [392, 311, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.18), i * 180)); },
    startEngine() {
      const c = ensure();
      if (!c || engineNodes) return;
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      const o2 = c.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 58;
      const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 320;
      const g = c.createGain(); g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.5);
      o1.connect(filt); o2.connect(filt); filt.connect(g); g.connect(master);
      o1.start(); o2.start();
      engineNodes = { o1, o2, g, filt };
    },
    setThrottle(v) {
      if (!engineNodes) return;
      const f = 55 + v * 60;
      engineNodes.o1.frequency.setTargetAtTime(f, ctx.currentTime, 0.1);
      engineNodes.o2.frequency.setTargetAtTime(f * 1.05, ctx.currentTime, 0.1);
      engineNodes.filt.frequency.setTargetAtTime(320 + v * 700, ctx.currentTime, 0.1);
    },
    stopEngine() {
      if (!engineNodes) return;
      const n = engineNodes; engineNodes = null;
      n.g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.3);
      setTimeout(() => { try { n.o1.stop(); n.o2.stop(); } catch (e) {} }, 400);
    },
  };
}
