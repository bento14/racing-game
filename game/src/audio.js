// Duskline GP — all sound is synthesized with WebAudio: an engine hum
// that follows speed, a skid hiss, countdown beeps and a finish fanfare.
// No audio files, nothing fetched, and M mutes everything.

// One second of white noise, for the skid hiss.
function makeNoiseBuffer(audioCtx) {
  const len = audioCtx.sampleRate;
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function makeAudio() {
  const box = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    muted: false,
    started: false,
  };

  function ensure() {
    if (box.ctx || box.started) return;
    box.started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      box.ctx = new AC();
      const g = box.ctx.createGain();
      g.gain.value = 0.0;
      g.connect(box.ctx.destination);
      box.engineGain = g;
      const o1 = box.ctx.createOscillator();
      o1.type = "sawtooth";
      o1.frequency.value = 70;
      o1.connect(g);
      o1.start();
      const o2 = box.ctx.createOscillator();
      o2.type = "square";
      o2.frequency.value = 35;
      const g2 = box.ctx.createGain();
      g2.gain.value = 0.4;
      o2.connect(g2);
      g2.connect(g);
      o2.start();
      box.engineOsc = o1;
      box.engineOsc2 = o2;
      // Skid: a looped noise buffer through a high-pass filter.
      const src = box.ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(box.ctx);
      src.loop = true;
      const filt = box.ctx.createBiquadFilter();
      filt.type = "highpass";
      filt.frequency.value = 900;
      const sg = box.ctx.createGain();
      sg.gain.value = 0;
      src.connect(filt);
      filt.connect(sg);
      sg.connect(box.ctx.destination);
      src.start();
      box.skidGain = sg;
    } catch (err) {
      box.ctx = null;
    }
  }

  function tone(freq, dur, type, vol, when) {
    if (!box.ctx || box.muted) return;
    const t0 = box.ctx.currentTime + (when || 0);
    const o = box.ctx.createOscillator();
    o.type = type || "sine";
    o.frequency.value = freq;
    const g = box.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(box.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
      if (box.ctx && box.ctx.state === "suspended") box.ctx.resume();
    },
    toggleMute() {
      box.muted = !box.muted;
      if (box.engineGain) box.engineGain.gain.value = 0;
      if (box.skidGain) box.skidGain.gain.value = 0;
      return box.muted;
    },
    isMuted() {
      return box.muted;
    },
    // Called every frame while racing: engine pitch follows speed.
    engine(speed01, throttle, sliding) {
      if (!box.ctx || box.muted) return;
      const t = box.ctx.currentTime;
      const f = 62 + speed01 * 165 + (throttle ? 14 : 0);
      box.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
      box.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
      box.engineGain.gain.setTargetAtTime(throttle ? 0.05 + speed01 * 0.05 : 0.025, t, 0.1);
      box.skidGain.gain.setTargetAtTime(sliding ? 0.055 : 0, t, 0.08);
    },
    idle() {
      if (!box.ctx) return;
      const t = box.ctx.currentTime;
      if (box.engineGain) box.engineGain.gain.setTargetAtTime(0, t, 0.1);
      if (box.skidGain) box.skidGain.gain.setTargetAtTime(0, t, 0.1);
    },
    beep(final) {
      tone(final ? 880 : 440, final ? 0.5 : 0.16, "square", 0.14, 0);
    },
    scrape() {
      tone(180 + Math.random() * 60, 0.09, "sawtooth", 0.06, 0);
    },
    fanfare() {
      tone(523, 0.22, "triangle", 0.18, 0);
      tone(659, 0.22, "triangle", 0.18, 0.2);
      tone(784, 0.34, "triangle", 0.18, 0.4);
      tone(1047, 0.5, "triangle", 0.2, 0.62);
    },
  };
}
