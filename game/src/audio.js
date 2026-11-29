// Sound, synthesized live with WebAudio — no audio files, no network. Short percussive
// blips for hits and blocks, a gong for the K.O., a whoosh for specials, and a low crowd
// murmur that swells when a round ends. Everything is guarded: if audio is unavailable the
// game plays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;
  let unlocked = false;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      // Crowd murmur: looped filtered noise, kept very quiet.
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = context.createGain();
      crowdGain.gain.value = 0.015;
      noise.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Call from a user gesture (key press / click) so the browser lets audio start. */
  function unlock() {
    if (unlocked) return;
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
    unlocked = true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!context || !unlocked) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
      gain.gain.setValueAtTime(vol, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + dur + 0.02);
    } catch { /* silent */ }
  }

  function noiseBurst(dur, vol, freq) {
    if (!context || !unlocked) return;
    try {
      const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * dur)), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = context.createBufferSource();
      src.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq || 900;
      const gain = context.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
    } catch { /* silent */ }
  }

  return {
    unlock,
    /** A light jab: short snap. */
    jab() { noiseBurst(0.07, 0.35, 1400); tone(180, 0.07, 'triangle', 0.25, 90); },
    /** A heavy kick: low thud plus noise. */
    heavy() { noiseBurst(0.12, 0.5, 700); tone(110, 0.14, 'sine', 0.5, 55); },
    /** A blocked hit: metallic clink. */
    block() { tone(1250, 0.06, 'square', 0.12, 900); tone(620, 0.08, 'triangle', 0.18, 420); },
    /** A sweep / knockdown: deeper thud. */
    sweep() { noiseBurst(0.16, 0.55, 500); tone(90, 0.2, 'sine', 0.55, 40); },
    /** A special: rising whoosh then impact. */
    special() { tone(220, 0.3, 'sawtooth', 0.2, 880); noiseBurst(0.3, 0.4, 2400); },
    /** Round start: short horn. */
    fight() { tone(392, 0.12, 'square', 0.2); tone(523, 0.22, 'square', 0.22); },
    /** K.O.: a low gong. */
    ko() {
      tone(196, 0.9, 'sine', 0.5, 98);
      tone(294, 0.7, 'triangle', 0.25, 147);
      noiseBurst(0.4, 0.3, 300);
    },
    /** Menu move / confirm: soft click. */
    ui() { tone(660, 0.05, 'triangle', 0.18); },
    /** The crowd swells after a round ends. */
    cheer() {
      if (!crowdGain || !context) return;
      try {
        crowdGain.gain.setValueAtTime(0.05, context.currentTime);
        crowdGain.gain.exponentialRampToValueAtTime(0.015, context.currentTime + 1.4);
      } catch { /* silent */ }
    },
  };
}
