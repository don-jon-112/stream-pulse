// Musik latar dan efek suara game memancing. Semuanya dibuat langsung oleh browser (tanpa file
// audio), jadi musiknya milik sendiri dan tidak memicu klaim hak cipta saat live.

const BPM = 104;
const STEP = 60 / BPM / 2; // satu ketukan setengah
const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Kord per birama: [nada bass, ...nada pengiring]
const C = [36, 60, 64, 67], Am = [33, 60, 64, 69], F = [29, 60, 65, 69], G = [31, 59, 62, 67], Em = [28, 59, 64, 67];
const CHORDS = [C, Am, F, G, C, Am, F, G, F, G, Em, Am, F, G, C, C];
// Melodi, 8 ketukan per birama (0 = diam)
const MELODY = [
  [76, 0, 79, 0, 81, 79, 76, 0], [72, 0, 76, 0, 74, 72, 69, 0], [69, 72, 77, 0, 76, 0, 74, 72], [74, 0, 79, 0, 0, 74, 76, 79],
  [84, 0, 81, 79, 76, 0, 79, 0], [81, 0, 76, 72, 74, 0, 72, 0], [77, 76, 74, 72, 69, 0, 72, 0], [74, 0, 0, 67, 71, 74, 79, 0],
  [81, 0, 0, 77, 81, 0, 84, 0], [83, 0, 79, 0, 74, 76, 79, 0], [79, 0, 0, 76, 71, 0, 76, 79], [81, 0, 84, 81, 76, 0, 72, 74],
  [77, 0, 81, 0, 79, 77, 76, 0], [74, 76, 79, 81, 83, 0, 79, 0], [84, 0, 79, 76, 79, 0, 76, 74], [72, 0, 0, 0, 67, 72, 76, 79]
];

const MIN_GAP = { cast: 0.3, plop: 0.18, bite: 0.35, catch: 0.22, junk: 0.5, join: 0.25, bye: 0.6, splash: 0.2 };

export function createAudio({ context } = {}) {
  const ctx = context || new AudioContext();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.connect(ctx.destination);
  const musicBus = ctx.createGain(), sfxBus = ctx.createGain();
  musicBus.connect(limiter);
  sfxBus.connect(limiter);
  musicBus.gain.value = sfxBus.gain.value = 0;

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function envelope(out, at, peak, attack, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(out);
    return g;
  }
  function tone(out, at, pitch, { type = 'sine', peak = 0.2, attack = 0.008, decay = 0.3, to } = {}) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(pitch, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    o.connect(envelope(out, at, peak, attack, decay));
    o.start(at);
    o.stop(at + attack + decay + 0.05);
  }
  function hiss(out, at, { type = 'bandpass', from = 1000, to = from, q = 1, peak = 0.2, attack = 0.01, decay = 0.2 } = {}) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    source.connect(filter);
    filter.connect(envelope(out, at, peak, attack, decay));
    source.start(at, Math.random());
    source.stop(at + attack + decay + 0.05);
  }

  // ---------- Musik ----------
  const marimba = (at, midi, peak) => {
    tone(musicBus, at, freq(midi), { peak, decay: 0.42 });
    tone(musicBus, at, freq(midi) * 4, { peak: peak * 0.18, decay: 0.07 });
  };
  function playStep(index, at) {
    const bar = Math.floor(index / 8) % CHORDS.length, beat = index % 8;
    const [root, ...chord] = CHORDS[bar];
    if (MELODY[bar][beat]) marimba(at, MELODY[bar][beat], 0.2);
    if (beat === 0 || beat === 4) tone(musicBus, at, freq(root + 12), { type: 'triangle', peak: 0.3, decay: 0.55 });
    if (beat === 3 || beat === 7) tone(musicBus, at, freq(root + 19), { type: 'triangle', peak: 0.14, decay: 0.2 });
    if (beat === 0) for (const note of chord) tone(musicBus, at, freq(note), { type: 'triangle', peak: 0.04, attack: 0.25, decay: STEP * 7 });
    if (beat === 2 || beat === 6) for (const note of chord) marimba(at, note, 0.05);
    hiss(musicBus, at, { type: 'highpass', from: 6500, peak: beat % 2 ? 0.05 : 0.022, decay: 0.05 });
    if (beat === 0 || beat === 4) tone(musicBus, at, 120, { peak: 0.22, decay: 0.16, to: 45 });
  }
  let step = 0, nextAt = 0;
  function schedule(until) {
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05; // setelah jeda, jangan memutar tumpukan
    while (nextAt < until) {
      if (musicBus.gain.value > 0.0005 || context) playStep(step, nextAt);
      step++;
      nextAt += STEP;
    }
  }

  // ---------- Efek suara ----------
  // Tiap efek punya jalur volume sendiri; `out` menunjuk jalur efek yang sedang dibunyikan
  const channels = {};
  let out = sfxBus;
  const chime = (at, notes, gap, peak = 0.2, type = 'sine') => notes.forEach((n, i) => {
    tone(out, at + i * gap, freq(n), { type, peak, decay: 0.35 });
    tone(out, at + i * gap, freq(n + 12), { peak: peak * 0.3, decay: 0.2 });
  });
  const SOUNDS = {
    cast: (at) => hiss(out, at, { from: 500, to: 3200, q: 2, peak: 0.12, attack: 0.08, decay: 0.16 }),
    plop: (at) => { tone(out, at, 620, { peak: 0.16, decay: 0.11, to: 190 }); hiss(out, at, { from: 1800, q: 1.5, peak: 0.07, decay: 0.1 }); },
    splash: (at) => hiss(out, at, { type: 'lowpass', from: 4200, to: 500, peak: 0.28, decay: 0.45 }),
    bite: (at) => chime(at, [88, 93], 0.09, 0.14, 'square'),
    catch: (at, rank = 1) => {
      SOUNDS.splash(at);
      chime(at + 0.05, [72, 76, 79, 84, 88, 91, 96].slice(0, 2 + Math.min(5, rank)), 0.075, 0.2);
      if (rank >= 3) for (let i = 0; i < 14; i++) tone(out, at + 0.3 + i * 0.055, freq(96 + [0, 4, 7, 12][i % 4]), { peak: 0.05, decay: 0.18 });
      if (rank >= 5) for (const [i, n] of [60, 64, 67, 72, 72, 76].entries()) tone(out, at + 0.6 + i * 0.16, freq(n), { type: 'sawtooth', peak: 0.1, decay: i === 5 ? 0.9 : 0.2 });
    },
    junk: (at) => { tone(out, at, 330, { type: 'triangle', peak: 0.2, decay: 0.22, to: 220 }); tone(out, at + 0.24, 247, { type: 'triangle', peak: 0.2, decay: 0.45, to: 123 }); },
    join: (at) => { tone(out, at, 300, { peak: 0.18, decay: 0.18, to: 900 }); chime(at + 0.12, [79, 86], 0.08, 0.13); },
    bye: (at) => chime(at, [84, 79, 76, 72], 0.11, 0.15),
    upgrade: (at) => chime(at, [67, 72, 76, 79, 84, 88], 0.07, 0.18, 'triangle'),
    board: (at) => chime(at, [72, 72, 79, 76, 84], 0.14, 0.18, 'triangle')
  };
  function channel(name) {
    if (!channels[name]) {
      channels[name] = ctx.createGain();
      channels[name].connect(sfxBus);
    }
    return channels[name];
  }
  const lastPlayed = {};
  function play(name, arg, at = ctx.currentTime) {
    if (!SOUNDS[name] || at - (lastPlayed[name] ?? -9) < (MIN_GAP[name] || 0)) return;
    lastPlayed[name] = at;
    out = channel(name);
    SOUNDS[name](at + 0.01, arg);
  }

  /** Volume 0–100. `each` berisi volume tiap efek: { sfxCast, sfxPlop, ... }. */
  function setVolumes(music, sfx, each = {}) {
    for (const name of Object.keys(SOUNDS)) {
      channel(name).gain.value = (each['sfx' + name[0].toUpperCase() + name.slice(1)] ?? 100) / 100;
    }
    const levels = [[musicBus, (music / 100) * 1.3], [sfxBus, (sfx / 100) * 1.6]];
    for (const [bus, level] of levels) {
      if (context) bus.gain.value = level; // perekaman: langsung penuh dari awal
      else bus.gain.setTargetAtTime(level, ctx.currentTime, 0.05);
    }
  }

  if (!context) {
    setInterval(() => schedule(ctx.currentTime + 0.6), 150);
    // Di browser biasa suara baru boleh jalan setelah diklik; di aplikasi dan OBS langsung jalan
    addEventListener('pointerdown', () => ctx.resume());
  }
  return { context: ctx, play, setVolumes, schedule };
}
