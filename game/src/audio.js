// Sound: everything is synthesised with WebAudio — no audio files. A low
// ambient pad hums under the game, the engine growls while thrusting, a scan
// pings, a discovery chimes and docking thuds. The context starts on the
// first user gesture; before that every call is a safe no-op.
export function createAudio() {
  let ctx = null;
  let pad = null;
  let engine = null;
  let engineGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Ambient pad: two slow detuned sines, barely there.
      const padGain = ctx.createGain();
      padGain.gain.value = 0.035;
      padGain.connect(ctx.destination);
      pad = [55, 82.5].map((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(padGain);
        osc.start();
        return osc;
      });
      // Engine: a sawtooth through a low-pass, silent until thrust.
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 70;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    /** Call on the first gesture (start, click) to unlock sound. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** Engine growl follows thrust, 0 (idle) to 1 (full). */
    setThrust(level) {
      if (!ctx || !engineGain) return;
      engineGain.gain.setTargetAtTime(level * 0.06, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(60 + level * 50, ctx.currentTime, 0.1);
    },
    /** The scan ping, rising as the beam locks on. */
    scanPing(progress) {
      if (!ensure()) return;
      blip(620 + progress * 420, 0.25, 'sine', 0.12);
    },
    /** A discovery lands: a small major arpeggio. */
    discovery() {
      if (!ensure()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, 0.5, 'triangle', 0.14, i * 0.09));
    },
    /** Docking clunk plus a soft confirmation tone. */
    dock() {
      if (!ensure()) return;
      blip(140, 0.18, 'square', 0.1);
      blip(392, 0.4, 'sine', 0.12, 0.08);
    },
    /** A warning buzz for hull scrapes and low fuel. */
    warn() {
      if (!ensure()) return;
      blip(196, 0.3, 'sawtooth', 0.08);
    },
    /** The mission-complete fanfare. */
    fanfare() {
      if (!ensure()) return;
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, 0.7, 'triangle', 0.13, i * 0.12));
    },
  };
}
