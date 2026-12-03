// Solaris Ridge GP — sound from the Web Audio API alone: an engine
// hum that follows speed, beeps for the countdown, a scrape when the
// car kisses the fence, and a short fanfare at the finish. Everything
// is guarded: no gesture yet, no sound; muted, no sound.

export function makeAudio() {
  let ctx = null;
  let osc = null;
  let gain = null;
  let muted = false;
  let noise = null;

  const audio = { muted: false };

  audio.unlock = function () {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      gain = ctx.createGain();
      gain.gain.value = 0.05;
      gain.connect(ctx.destination);
      osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 60;
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 420;
      osc.connect(low);
      low.connect(gain);
      osc.start();
    } catch (e) {
      ctx = null;
    }
  };

  audio.toggleMute = function () {
    muted = !muted;
    audio.muted = muted;
    if (gain) gain.gain.value = muted ? 0 : 0.05;
    return muted;
  };

  audio.engine = function (ratio, throttle, sliding) {
    if (!ctx || muted) return;
    const target = 55 + ratio * 165 + (throttle ? 18 : 0) + (sliding ? 12 : 0);
    osc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
  };

  audio.idle = function () {
    if (!ctx || muted) return;
    osc.frequency.setTargetAtTime(52, ctx.currentTime, 0.1);
  };

  function blip(freq, dur, vol) {
    if (!ctx || muted) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.value = vol || 0.16;
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  audio.beep = function (go) {
    blip(go ? 880 : 440, go ? 0.5 : 0.18, 0.2);
  };

  audio.scrape = function () {
    if (!ctx || muted) return;
    if (Math.random() < 0.5) return;
    blip(190 + Math.random() * 90, 0.08, 0.05);
  };

  audio.fanfare = function () {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => blip(f, 0.28, 0.2), i * 130);
    });
  };

  audio.pad = function () {
    blip(1180, 0.16, 0.14);
  };

  return audio;
}
