// Daftar tangkapan game memancing. "shape" dan warna dipakai overlay untuk membentuk model 3D.
export const RARITIES = {
  junk:      { label: 'Sampah',    weight: 7,    points: 0,   color: '#9aa0a6' },
  common:    { label: 'Biasa',     weight: 52,   points: 10,  color: '#e6edf3' },
  uncommon:  { label: 'Lumayan',   weight: 25,   points: 25,  color: '#4ade80' },
  rare:      { label: 'Langka',    weight: 11,   points: 70,  color: '#38bdf8' },
  epic:      { label: 'Epik',      weight: 3.8,  points: 200, color: '#c084fc' },
  legendary: { label: 'Legenda',   weight: 1,    points: 600, color: '#fbbf24' },
  mythic:    { label: 'Mitos',     weight: 0.2,  points: 2000, color: '#fb7185' }
};

// [id, nama, kelangkaan, berat min (kg), berat maks (kg), bentuk, warna badan, warna sirip]
const RAW = [
  ['sandal',     'Sandal Jepit',     'junk',      0.1,  0.3,  'sandal', '#2563eb', '#f8fafc'],
  ['kaleng',     'Kaleng Bekas',     'junk',      0.05, 0.2,  'can',    '#94a3b8', '#ef4444'],
  ['sepatu',     'Sepatu Boot',      'junk',      0.4,  1.2,  'boot',   '#5b3a1e', '#2f1e10'],
  ['teri',       'Ikan Teri',        'common',    0.01, 0.05, 'slim',   '#cbd5e1', '#94a3b8'],
  ['mujair',     'Mujair',           'common',    0.1,  0.8,  'fish',   '#64748b', '#334155'],
  ['nila',       'Nila',             'common',    0.2,  1.5,  'fish',   '#9ca3af', '#f97316'],
  ['lele',       'Lele',             'common',    0.2,  2,    'catfish','#3f3f46', '#27272a'],
  ['sepat',      'Sepat',            'common',    0.05, 0.3,  'flat',   '#a3a380', '#6b705c'],
  ['bandeng',    'Bandeng',          'uncommon',  0.4,  3,    'slim',   '#e2e8f0', '#64748b'],
  ['gurame',     'Gurame',           'uncommon',  0.5,  5,    'flat',   '#f59e0b', '#b45309'],
  ['patin',      'Patin',            'uncommon',  1,    8,    'catfish','#94a3b8', '#475569'],
  ['mas',        'Ikan Mas',         'uncommon',  0.5,  6,    'fish',   '#fbbf24', '#f97316'],
  ['kembung',    'Kembung',          'uncommon',  0.1,  0.6,  'slim',   '#0ea5e9', '#e2e8f0'],
  ['gabus',      'Gabus',            'rare',      0.5,  5,    'slim',   '#4d5d2a', '#2f3a18'],
  ['kakap',      'Kakap Merah',      'rare',      1,    12,   'fish',   '#ef4444', '#b91c1c'],
  ['kerapu',     'Kerapu',           'rare',      2,    20,   'fish',   '#a16207', '#713f12'],
  ['buntal',     'Buntal',           'rare',      0.2,  2,    'puffer', '#facc15', '#78716c'],
  ['tuna',       'Tuna',             'epic',      10,   120,  'tuna',   '#1d4ed8', '#facc15'],
  ['pari',       'Pari Manta',       'epic',      20,   200,  'ray',    '#1e293b', '#e2e8f0'],
  ['arwana',     'Arwana Merah',     'epic',      1,    7,    'slim',   '#dc2626', '#fbbf24'],
  ['marlin',     'Marlin',           'legendary', 50,   400,  'marlin', '#1e40af', '#93c5fd'],
  ['hiu',        'Hiu',              'legendary', 80,   600,  'shark',  '#64748b', '#e2e8f0'],
  ['arapaima',   'Arapaima Raksasa', 'legendary', 50,   200,  'tuna',   '#166534', '#dc2626'],
  ['naga',       'Ikan Naga Emas',   'mythic',    100,  999,  'dragon', '#fbbf24', '#ef4444'],
  ['paus',       'Paus Mini',        'mythic',    500,  2000, 'whale',  '#38bdf8', '#e0f2fe']
];

export const CATCHES = RAW.map(([id, name, rarity, min, max, shape, color, fin]) => ({ id, name, rarity, min, max, shape, color, fin }));

// Tingkat pancingan (naik lewat total diamond gift). speed: pengali lama menunggu gigitan,
// luck: pengali peluang kelas Langka ke atas
export const RODS = [
  { id: 'bambu',      name: 'Bambu',      speed: 1,    luck: 1 },
  { id: 'fiber',      name: 'Fiber',      speed: 0.8,  luck: 1.5 },
  { id: 'emas',       name: 'Emas',       speed: 0.65, luck: 2.5 },
  { id: 'legendaris', name: 'Legendaris', speed: 0.5,  luck: 4 }
];
const LUCKY = new Set(['rare', 'epic', 'legendary', 'mythic']);

/** Undi satu tangkapan. `random` bisa diganti saat pengujian. */
export function rollCatch(random = Math.random, luck = 1) {
  const tiers = Object.entries(RARITIES).map(([key, r]) => [key, { weight: r.weight * (LUCKY.has(key) ? luck : 1) }]);
  let pick = random() * tiers.reduce((sum, [, r]) => sum + r.weight, 0);
  let tier = tiers[0][0];
  for (const [key, r] of tiers) {
    pick -= r.weight;
    if (pick < 0) { tier = key; break; }
  }
  const pool = CATCHES.filter(c => c.rarity === tier);
  return makeCatch(pool[Math.floor(random() * pool.length)], random);
}

/** Lengkapi satu jenis tangkapan dengan berat dan poin acak. */
export function makeCatch(fish, random = Math.random) {
  const tier = fish.rarity;
  // Pangkat 2,2: ikan besar jauh lebih jarang daripada ikan kecil
  const size = Math.pow(random(), 2.2);
  const weight = Number((fish.min + (fish.max - fish.min) * size).toFixed(2));
  const points = Math.round(RARITIES[tier].points * (1 + size));
  return { ...fish, weight, size, points, rarityLabel: RARITIES[tier].label, rarityColor: RARITIES[tier].color };
}
