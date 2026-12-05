// ECHO ATLAS v1.2 LEAN — WebAudio SFX (4 sounds + mute). No audio files:
// every sound is synthesised. Created lazily on the first user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    // Thrust: filtered noise swell + low rising tone.
    thrust() { noise(0.9, 0.25, 900); tone(70, 0.9, 'sawtooth', 0.08, 0, 160); },
    // Scan: three rising blips.
    scan() { tone(660, 0.12, 'sine', 0.16); tone(880, 0.12, 'sine', 0.16, 0.12); tone(1320, 0.22, 'sine', 0.14, 0.24); },
    // Bridge: shimmering detuned pair sliding up.
    bridge() { tone(440, 1.4, 'triangle', 0.12, 0, 880); tone(445, 1.4, 'triangle', 0.1, 0, 890); tone(220, 1.4, 'sine', 0.1, 0.1, 440); },
    // Victory: warm major chord.
    victory() { tone(523, 1.2, 'triangle', 0.14); tone(659, 1.2, 'triangle', 0.12); tone(784, 1.4, 'triangle', 0.14); tone(1046, 1.6, 'sine', 0.1, 0.15); },
  };
}
