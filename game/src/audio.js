// Synthesised sound: no audio files, everything comes from WebAudio.
// Whistle, boot thump, crowd roar and a soft rain bed under the match.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let rainNodes = null;

  function ensure() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function noiseBuffer(seconds) {
    const audioCtx = ensure();
    if (!audioCtx) return null;
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * seconds, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // Low rain hiss that starts with the match and never stops.
  function startRain() {
    const audioCtx = ensure();
    if (!audioCtx || rainNodes) return;
    const source = audioCtx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = audioCtx.createGain();
    gain.gain.value = muted ? 0 : 0.035;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    source.start();
    rainNodes = { gain };
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const audioCtx = ensure();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
      startRain();
    },
    toggleMute() {
      muted = !muted;
      if (rainNodes) rainNodes.gain.value = muted ? 0 : 0.035;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      blip(150, 0.09, 'sine', 0.25 + power * 0.3, 55);
    },
    pass() {
      blip(220, 0.06, 'triangle', 0.16, 120);
    },
    bounce() {
      blip(90, 0.05, 'sine', 0.12, 60);
    },
    whistle(long) {
      if (muted) return;
      const audioCtx = ensure();
      if (!audioCtx) return;
      // A pea whistle is two close tones beating against each other.
      for (const offset of [0, long ? 0.45 : 0]) {
        const t0 = audioCtx.currentTime + offset;
        for (const freq of [2350, 2480]) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'square';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
          gain.gain.setValueAtTime(0.09, t0 + (long ? 0.38 : 0.16));
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (long ? 0.42 : 0.2));
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(t0);
          osc.stop(t0 + (long ? 0.45 : 0.22));
        }
      }
    },
    cheer() {
      if (muted) return;
      const audioCtx = ensure();
      if (!audioCtx) return;
      const source = audioCtx.createBufferSource();
      source.buffer = noiseBuffer(1.6);
      source.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800;
      filter.Q.value = 0.6;
      const gain = audioCtx.createGain();
      const t = audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      source.start(t);
      source.stop(t + 1.9);
    },
    groan() {
      if (muted) return;
      const audioCtx = ensure();
      if (!audioCtx) return;
      const source = audioCtx.createBufferSource();
      source.buffer = noiseBuffer(1.1);
      source.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      const gain = audioCtx.createGain();
      const t = audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      source.start(t);
      source.stop(t + 1.2);
    },
  };
}
