// Efek suara game Shelter Meong. Dibuat langsung oleh browser (tanpa file audio) sehingga bebas klaim hak cipta saat live.
const note = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function createShelterAudio() {
  const ctx = new AudioContext();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.connect(ctx.destination);
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(limiter);
  const resume = () => { if (ctx.state === 'suspended') ctx.resume(); };
  addEventListener('pointerdown', resume, { once: false });
  addEventListener('keydown', resume, { once: false });

  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  function env(at, peak, attack, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(bus);
    return g;
  }
  function tone(at, pitch, { type = 'sine', peak = 0.2, attack = 0.01, decay = 0.3, to } = {}) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(pitch, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    o.connect(env(at, peak, attack, decay));
    o.start(at);
    o.stop(at + attack + decay + 0.05);
  }
  function hiss(at, { peak = 0.15, attack = 0.02, decay = 0.4, freq = 1500, to, q = 1, type = 'bandpass' } = {}) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    s.connect(f);
    f.connect(env(at, peak, attack, decay));
    s.start(at);
    s.stop(at + attack + decay + 0.05);
  }
  const arp = (t, notes, step, opts) => notes.forEach((n, i) => tone(t + i * step, note(n), opts));

  const SOUNDS = {
    join: (t) => { tone(t, 520, { to: 780, decay: 0.12, peak: 0.12 }); },
    call: (t) => { arp(t, [76, 83], 0.09, { type: 'triangle', decay: 0.35, peak: 0.16 }); },
    ask: (t) => { tone(t, note(69), { type: 'triangle', decay: 0.4, peak: 0.12 }); },
    think: (t) => { for (let i = 0; i < 3; i++) tone(t + i * 0.16, note(72 + i * 2), { type: 'square', decay: 0.08, peak: 0.05 }); },
    score: (t) => { tone(t, 700, { type: 'square', decay: 0.07, peak: 0.07 }); },
    stamp: (t) => { tone(t, 120, { to: 40, decay: 0.25, peak: 0.45 }); hiss(t, { freq: 900, decay: 0.15, peak: 0.3, type: 'lowpass' }); },
    yes: (t) => { arp(t + 0.05, [72, 76, 79, 84], 0.09, { type: 'triangle', decay: 0.4, peak: 0.18 }); },
    no: (t) => { arp(t, [64, 60], 0.18, { type: 'triangle', decay: 0.4, peak: 0.16 }); },
    roll: (t) => { for (let i = 0; i < 10; i++) tone(t + i * 0.08, 400 + i * 60, { type: 'square', decay: 0.05, peak: 0.05 }); },
    common: (t) => { tone(t, 600, { to: 900, decay: 0.15, peak: 0.15 }); hiss(t, { freq: 3000, decay: 0.15, peak: 0.05 }); },
    rare: (t) => { arp(t, [84, 88, 91, 96], 0.1, { decay: 0.7, peak: 0.12 }); hiss(t, { freq: 6000, decay: 0.6, peak: 0.06, type: 'highpass' }); },
    epic: (t) => {
      hiss(t, { freq: 300, to: 3000, attack: 0.6, decay: 0.5, peak: 0.25, q: 2 });
      arp(t + 0.6, [60, 64, 67, 72, 76, 79], 0.07, { type: 'sawtooth', decay: 0.9, peak: 0.09 });
      tone(t + 0.6, 80, { to: 50, decay: 0.9, peak: 0.4 });
    },
    legendary: (t) => {
      hiss(t, { freq: 200, to: 5000, attack: 0.9, decay: 0.6, peak: 0.28, q: 2 });
      const fan = [[67, 0], [72, 0.22], [76, 0.44], [79, 0.66], [84, 0.95]];
      for (const [n, d] of fan) { tone(t + 0.8 + d, note(n), { type: 'sawtooth', decay: d === 0.95 ? 2.4 : 0.5, peak: 0.12 }); tone(t + 0.8 + d, note(n - 12), { type: 'triangle', decay: d === 0.95 ? 2.4 : 0.5, peak: 0.18 }); }
      tone(t + 0.8, 70, { to: 40, decay: 1.2, peak: 0.45 });
    },
    meow: (t) => { tone(t, 520, { type: 'sawtooth', attack: 0.06, decay: 0.32, to: 360, peak: 0.07 }); tone(t, 1040, { type: 'sine', attack: 0.06, decay: 0.3, to: 700, peak: 0.04 }); },
    toast: (t) => { arp(t, [79, 86], 0.1, { decay: 0.4, peak: 0.12 }); },
    jump: (t) => { hiss(t, { freq: 400, to: 4000, attack: 0.05, decay: 0.3, peak: 0.18, q: 3 }); tone(t + 0.25, 880, { to: 1320, decay: 0.15, peak: 0.1 }); },
    cheer: (t) => { tone(t, 880, { to: 1175, decay: 0.12, peak: 0.1 }); },
    level: (t) => { arp(t, [72, 76, 79, 84, 88], 0.07, { decay: 0.35, peak: 0.12 }); }
  };
  const lastAt = {};
  const MIN_GAP = { score: 0.05, cheer: 0.25, join: 0.2, meow: 0.5 };
  return {
    play(name) {
      const fn = SOUNDS[name];
      if (!fn || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      if (t - (lastAt[name] ?? -1) < (MIN_GAP[name] ?? 0.1)) return;
      lastAt[name] = t;
      fn(t + 0.01);
    },
    setVolume(percent) { bus.gain.value = Math.max(0, Math.min(1, percent / 100)) * 0.8; resume(); }
  };
}
