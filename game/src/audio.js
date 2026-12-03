// Synthesised sound: no audio files, everything is WebAudio oscillators
// and filtered noise. All calls are safe when audio is unavailable.
export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineOsc2 = null, engineGain = null;
  let muted = false, noiseBuf = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      engineOsc.connect(filt);
      engineOsc2.connect(filt);
      filt.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function beep(freq, dur, type = 'sine', vol = 0.25, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* sound is decoration */ }
  }

  function noise(dur, vol, freq, when = 0) {
    if (!ensure() || muted || !noiseBuf) return;
    try {
      const t = ctx.currentTime + when;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + dur + 0.02);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
      if (engineGain && m) engineGain.gain.value = 0;
    },
    isMuted() { return muted; },
    // Continuous engine hum follows speed 0..1 and drift.
    engine(speed01, drifting) {
      if (!ensure() || muted || !engineGain) return;
      try {
        const f = 55 + speed01 * 165 + (drifting ? 22 : 0);
        engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.06);
        engineOsc2.frequency.setTargetAtTime(f * 1.5 + 3, ctx.currentTime, 0.06);
        engineGain.gain.setTargetAtTime(0.05 + speed01 * 0.075, ctx.currentTime, 0.09);
      } catch { /* ignore */ }
    },
    engineOff() {
      if (engineGain && ctx) {
        try { engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } catch { /* ignore */ }
      }
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.22); },
    lapChime() { beep(660, 0.12, 'sine', 0.22); beep(990, 0.2, 'sine', 0.22, 0.12); },
    boost() { noise(0.5, 0.3, 1400); beep(220, 0.4, 'sawtooth', 0.12); },
    bump() { noise(0.12, 0.35, 300); },
    skid() { noise(0.18, 0.1, 2400); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, 'triangle', 0.25, i * 0.14));
    },
  };
}
