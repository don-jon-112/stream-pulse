// Daftar tangkapan game memancing. "shape" dan warna dipakai overlay untuk membentuk model 3D.
export const RARITIES = {
  junk:      { label: 'Sampah',    weight: 7,    points: 0,   color: '#9aa0a6' },
  common:    { label: 'Biasa',     weight: 52,   points: 10,  color: '#e6edf3' },
  uncommon:  { label: 'Lumayan',   weight: 25,   points: 25,  color: '#4ade80' },
  rare:      { label: 'Langka',    weight: 11,   points: 70,  color: '#38bdf8' },
  epic:      { label: 'Epik',      weight: 3.8,  points: 200, color: '#c084fc' },
  legendary: { label: 'Legenda',   weight: 1,    points: 600, color: '#fbbf24' },
  mythic:    { label: 'Mitos',     weight: 0.2,  points: 2000, color: '#fb7185' },
  divine:    { label: 'Divine',    weight: 0.1,  points: 4000, color: '#ffe9a3' }, // di atas Mitos, di bawah Secret: satu ikan per map
  secret:    { label: 'Secret',    weight: 0.04, points: 8000, color: '#e879f9' } // di atas Mitos: tiga ikan per map, dipajang di kolam SECRET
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
  ['kembung',    'Kembung',          'common',    0.1,  0.6,  'slim',   '#0ea5e9', '#e2e8f0'],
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
  ['naga',       'Ikan Naga Emas',   'secret',    100,  999,  'dragon', '#fbbf24', '#ef4444'],
  ['paus',       'Paus Mini',        'secret',    500,  2000, 'whale',  '#38bdf8', '#e0f2fe'],
  // Kolam Desa
  ['belut',      'Belut Sawah',      'rare',      0.2,  1.5,  'eel',    '#57534e', '#44403c'],
  ['lelejumbo',  'Lele Jumbo',       'legendary', 30,   150,  'catfish','#1f2937', '#111827'],
  ['koi',        'Koi Juara',        'epic',      2,    12,   'fish',   '#f8fafc', '#ea580c'],
  // Sungai Rimba
  ['sapusapu',   'Sapu-sapu',        'common',    0.1,  1,    'catfish','#3f3a2b', '#57503a'],
  ['ban',        'Ban Bekas',        'junk',      4,    9,    'tire',   '#1f2937', '#374151'],
  ['wader',      'Wader',            'common',    0.02, 0.1,  'slim',   '#d9f99d', '#facc15'],
  ['betok',      'Betok',            'common',    0.05, 0.3,  'fish',   '#4d7c0f', '#365314'],
  ['baung',      'Baung',            'uncommon',  0.5,  6,    'catfish','#a16207', '#713f12'],
  ['piranha',    'Piranha',          'rare',      0.3,  3,    'flat',   '#64748b', '#dc2626'],
  ['belida',     'Belida',           'rare',      1,    8,    'slim',   '#cbd5e1', '#475569'],
  ['parisungai', 'Pari Sungai',      'epic',      15,   250,  'ray',    '#854d0e', '#fde68a'],
  ['buaya',      'Buaya Putih',      'secret',    150,  900,  'croc',   '#f1f5f9', '#cbd5e1'],
  // Laut Tropis
  ['botol',      'Botol Plastik',    'junk',      0.03, 0.1,  'bottle', '#7dd3fc', '#2563eb'],
  ['baronang',   'Baronang',         'uncommon',  0.2,  2,    'flat',   '#facc15', '#1e3a8a'],
  ['cumi',       'Cumi-cumi',        'rare',      0.3,  5,    'squid',  '#fb7185', '#fda4af'],
  // Danau Es
  ['esbatu',     'Bongkahan Es',     'junk',      0.5,  3,    'ice',    '#bae6fd', '#e0f2fe'],
  ['smelt',      'Smelt Es',         'common',    0.02, 0.2,  'slim',   '#bae6fd', '#7dd3fc'],
  ['trout',      'Trout',            'common',    0.3,  4,    'fish',   '#a8a29e', '#f472b6'],
  ['herring',    'Haring',           'common',    0.1,  0.7,  'slim',   '#93c5fd', '#475569'],
  ['salmon',     'Salmon',           'uncommon',  1,    15,   'fish',   '#fb7185', '#9f1239'],
  ['kod',        'Ikan Kod',         'uncommon',  1,    20,   'fish',   '#a8a29e', '#78716c'],
  ['kepiting',   'Kepiting Raja',    'rare',      1,    10,   'crab',   '#dc2626', '#f97316'],
  ['char',       'Char Kutub',       'rare',      0.5,  8,    'fish',   '#0f766e', '#f97316'],
  ['sturgeon',   'Sturgeon',         'epic',      20,   300,  'sturgeon','#64748b', '#334155'],
  ['narwhal',    'Narwhal',          'legendary', 200,  1500, 'narwhal','#94a3b8', '#f1f5f9'],
  ['nagaes',     'Naga Es',          'secret',    100,  999,  'dragon', '#7dd3fc', '#e0f2fe'],
  // Mitos baru: satu per map, tepat di bawah ikan Secret
  ['koiapi',      'Koi Api Phoenix',  'secret',    4,    22,   'fish',   '#ef4444', '#fb923c'],
  ['lelekristal', 'Lele Kristal',     'secret',    3,    30,   'catfish','#67e8f9', '#e0f2fe'],
  ['arapaimaemas','Arapaima Emas',    'secret',    80,   400,  'slim',   '#fbbf24', '#fde68a'],
  ['piranhaneon', 'Piranha Neon',     'secret',    1,    6,    'fish',   '#22d3ee', '#4ade80'],
  ['hiuhantu',    'Hiu Hantu',        'secret',    200,  900,  'fish',   '#e0f2fe', '#a7f3d0'],
  ['marlinpelangi','Marlin Pelangi',  'secret',    100,  600,  'slim',   '#38bdf8', '#f472b6'],
  ['sturgeonkristal','Sturgeon Kristal','secret',  80,   350,  'slim',   '#a5f3fc', '#ffffff'],
  ['kodaurora',   'Kod Aurora',       'secret',    20,   120,  'fish',   '#4ade80', '#a78bfa'],
  ['koiemas',    'Koi Emas Kuno',    'mythic',    3,    20,   'fish',   '#fbbf24', '#f97316'],
  ['arwanaemas', 'Arwana Emas',      'mythic',    3,    12,   'slim',   '#fbbf24', '#fde68a'],
  ['cumiraja',   'Cumi Raksasa',     'mythic',    200,  800,  'squid',  '#a855f7', '#f0abfc'],
  ['narwhalputih','Narwhal Albino',  'mythic',    300,  1800, 'narwhal','#f8fafc', '#bae6fd'],
  ['koidewata',   'Koi Dewata',      'divine',    8,    30,   'fish',   '#fff7e0', '#f59e0b'],
  ['arwanakayangan','Arwana Kayangan','divine',   5,    18,   'slim',   '#fff7e0', '#f59e0b'],
  ['pausdewata',  'Paus Kayangan',   'divine',    600,  2400, 'whale',  '#fff7e0', '#f59e0b'],
  ['narwhaldewata','Narwhal Surgawi','divine',    400,  2000, 'narwhal','#fff7e0', '#f59e0b']
];

export const CATCHES = RAW.map(([id, name, rarity, min, max, shape, color, fin]) => ({ id, name, rarity, min, max, shape, color, fin }));

// Map dirotasi sesuai urutan ini. bonus: pengali poin, makin jauh makin besar. boss: ikan bos khas map (bukan ikan Secret: bos masuk koleksi semua yang ikut).
export const BIOMES = [
  { id: 'desa', name: 'Kolam Desa', icon: '🌾', bonus: 1,
    fish: ['sandal', 'kaleng', 'mujair', 'nila', 'lele', 'sepat', 'gurame', 'mas', 'patin', 'gabus', 'belut', 'koi', 'lelejumbo', 'koiemas', 'koidewata', 'naga', 'koiapi', 'lelekristal'],
    boss: [['lelejumbo', 'Lele Raksasa'], ['koiemas', 'Koi Emas Raksasa']] },
  { id: 'rimba', name: 'Sungai Rimba', icon: '🌴', bonus: 1.25,
    fish: ['sepatu', 'ban', 'wader', 'betok', 'sapusapu', 'baung', 'patin', 'piranha', 'belida', 'parisungai', 'arwana', 'arapaima', 'arwanaemas', 'arwanakayangan', 'buaya', 'arapaimaemas', 'piranhaneon'],
    boss: [['arwanaemas', 'Arwana Emas Raksasa'], ['arapaima', 'Arapaima Purba']] },
  { id: 'laut', name: 'Laut Tropis', icon: '🏝️', bonus: 1.5,
    fish: ['botol', 'sandal', 'teri', 'kembung', 'bandeng', 'baronang', 'kakap', 'kerapu', 'buntal', 'cumi', 'tuna', 'pari', 'marlin', 'hiu', 'cumiraja', 'pausdewata', 'paus', 'hiuhantu', 'marlinpelangi'],
    boss: [['hiu', 'Hiu Raksasa'], ['cumiraja', 'Cumi Raksasa']] },
  { id: 'es', name: 'Perairan Kutub', icon: '❄️', bonus: 2,
    fish: ['esbatu', 'sepatu', 'smelt', 'trout', 'herring', 'salmon', 'kod', 'kepiting', 'char', 'sturgeon', 'narwhal', 'narwhalputih', 'narwhaldewata', 'nagaes', 'sturgeonkristal', 'kodaurora'],
    boss: [['narwhal', 'Narwhal Raksasa'], ['narwhalputih', 'Narwhal Albino']] }
];

// Tingkat pancingan (naik lewat total diamond gift). speed: pengali lama menunggu gigitan,
// luck: pengali peluang kelas Langka ke atas
export const RODS = [
  { id: 'bambu',      name: 'Bambu',      speed: 1,    luck: 1 },
  { id: 'fiber',      name: 'Fiber',      speed: 0.8,  luck: 1.5 },
  { id: 'emas',       name: 'Emas',       speed: 0.65, luck: 2.5 },
  { id: 'legendaris', name: 'Legendaris', speed: 0.5,  luck: 4 },
  { id: 'dewa',       name: 'Dewa',       speed: 0.4,  luck: 6 }
];
const LUCKY = new Set(['rare', 'epic', 'legendary', 'mythic', 'divine', 'secret']);

/** Undi satu tangkapan. `random` bisa diganti saat pengujian. */
export function rollCatch(random = Math.random, luck = 1, biome = 0, onlyLucky = false) {
  const tiers = Object.entries(RARITIES).filter(([key]) => !onlyLucky || LUCKY.has(key)).map(([key, r]) => [key, { weight: r.weight * (LUCKY.has(key) ? luck : 1) }]);
  let pick = random() * tiers.reduce((sum, [, r]) => sum + r.weight, 0);
  let tier = tiers[0][0];
  for (const [key, r] of tiers) {
    pick -= r.weight;
    if (pick < 0) { tier = key; break; }
  }
  const ids = BIOMES[biome].fish;
  const pool = CATCHES.filter(c => c.rarity === tier && ids.includes(c.id));
  return makeCatch(pool[Math.floor(random() * pool.length)], random, BIOMES[biome].bonus);
}

/** Lengkapi satu jenis tangkapan dengan berat dan poin acak. */
export function makeCatch(fish, random = Math.random, bonus = 1) {
  const tier = fish.rarity;
  // Pangkat 2,2: ikan besar jauh lebih jarang daripada ikan kecil
  const size = Math.pow(random(), 2.2);
  const weight = Number((fish.min + (fish.max - fish.min) * size).toFixed(2));
  const points = Math.round(RARITIES[tier].points * (1 + size) * bonus);
  return { ...fish, weight, size, points, rarityLabel: RARITIES[tier].label, rarityColor: RARITIES[tier].color };
}
