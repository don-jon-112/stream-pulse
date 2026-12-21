// Game memancing TikTok LIVE. Server yang menghitung permainan; overlay OBS hanya menampilkan.
// Menu dan API-nya hanya untuk akun pemilik game (default: joo_nathan, bisa diubah lewat FISHING_OWNERS).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { readJsonFile, writeJsonFile, USERS_FILE } from './db.js';
import { getUserFromReq, getUserTikTokSessionId } from './security.js';
import { rollCatch, makeCatch, CATCHES, BIOMES, RARITIES, RODS } from './fishingData.js';
import { CameraDirector } from './fishingCamera.js';
import { botName, ambientName } from './botNames.js';

const FISHING_FILE = path.join(path.dirname(USERS_FILE), 'fishing.json');
const OWNERS = String(process.env.FISHING_OWNERS || 'joo_nathan')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

// [default, minimum, maksimum]
const SETTING_RULES = {
  joinLikes:   [500, 1, 100000],
  castLikes:   [50, 1, 10000],
  idleMinutes: [5, 1, 120],
  ambientBots: [1, 0, 1],         // bot penghibur mengisi kursi biasa yang kosong, minggir begitu ada antrean (1 = ya)
  pondSize:    [5, 3, 5],         // kursi pemancing biasa di dermaga; sisanya antre (ditambah kursi VIP)
  ttsWelcome:  [1, 0, 1],         // penjaga antrean menyapa lewat suara saat giliran seseorang tiba (1 = ya)
  greetVolume: [90, 0, 100],      // volume suara sapaan penjaga (persen)
  vipSeats:    [3, 0, 3],         // kursi fast track di ujung dua dermaga untuk pemilik pancingan Emas ke atas; 0 = tanpa VIP
  maxPonds:    [1, 1, 100],
  stepDiamonds: [10, 1, 1000000],
  requeueLikes: [100, 1, 100000],
  tourSeconds:   [12, 4, 60],
  sayaSeconds:   [6, 4, 30],
  joinSeconds:   [5, 4, 30],
  legendSeconds: [8, 4, 30],
  sayaCooldown:  [60, 0, 600],
  cardGapSeconds:   [20, 0, 300],
  upgradeSeconds:   [6, 4, 30],
  fiberDiamonds:    [10, 1, 1000000],
  goldDiamonds:     [100, 1, 1000000],
  legendDiamonds:   [250, 1, 1000000],
  boardMinutes:     [3, 0, 60],  // papan juara tampil tiap sekian menit; 0 = mati
  rainLikes:   [5000, 0, 10000000], // target like bersama untuk hujan rezeki; 0 = mati
  rainSeconds:      [60, 10, 600],
  bossMinutes:      [15, 0, 240],   // ikan bos muncul tiap sekian menit; 0 = mati
  bossLikes:   [2000, 10, 10000000], // tenaga ikan bos, dikurangi 1 per like
  bossSeconds:      [60, 20, 300],
  followCasts:         [3, 0, 50],      // lemparan gratis untuk yang follow (sekali per orang); 0 = mati
  shareCasts:          [1, 0, 50],      // lemparan gratis untuk yang share; 0 = mati
  giftCasts:           [1, 0, 100],       // lemparan tambahan per koin gift; 0 = mati
  giftCastsMax:       [50, 1, 1000],      // batas jatah dari gift per giliran; sisanya disimpan untuk giliran berikutnya
  treatDiamonds:      [50, 0, 10000000],  // gift sebanyak ini mentraktir semua pemancing yang duduk; 0 = mati
  treatCasts:          [2, 1, 50],        // lemparan untuk tiap orang saat ditraktir
  baitDiamonds:       [30, 0, 10000000],  // gift sebanyak ini memberi umpan emas (pasti Langka ke atas); 0 = mati
  petDiamonds:        [20, 0, 10000000],  // total gift selama siaran untuk memunculkan peliharaan; 0 = mati
  dewaDiamonds:     [500, 1, 10000000],  // total gift untuk Pancingan Dewa
  rainDiamonds:    [100, 0, 10000000],  // gift sebanyak ini memicu hujan rezeki; 0 = mati
  bossDiamonds:    [500, 0, 10000000],  // gift sebanyak ini memanggil ikan bos; 0 = mati
  mapLikes:    [10000, 0, 100000000], // like bersama untuk pindah map; 0 = tetap di map ini
  joinByLikes:       [1, 0, 1],       // 1 = kumpulkan like juga bisa masuk antre; 0 = hanya ketik "mancing"
  joinByComment:     [1, 0, 1],       // 1 = ketik "mancing" di komentar juga langsung ikut (selain kumpulkan like)
  autoTarget:        [1, 0, 1],       // 1 = angka like menyesuaikan keramaian
  contestMinutes:   [20, 0, 240],     // lomba ikan terberat tiap sekian menit; 0 = mati
  contestSeconds:  [180, 60, 900],
  sultanMinutes:     [7, 0, 240],     // papan sultan (pemberi gift terbanyak); 0 = mati
  safeTop:           [4, 0, 20],  // % layar yang tertutup tampilan TikTok di atas dan bawah
  safeBottom:       [18, 0, 35],
  musicVolume:     [35, 0, 100],
  sfxVolume:       [60, 0, 100],  // semua efek; di bawahnya volume tiap efek
  sfxCast:           [100, 0, 100],
  sfxPlop:           [100, 0, 100],
  sfxBite:           [100, 0, 100],
  sfxCatch:          [100, 0, 100],
  sfxJunk:           [100, 0, 100],
  sfxJoin:           [100, 0, 100],
  sfxBye:            [100, 0, 100],
  sfxUpgrade:        [100, 0, 100],
  sfxBoard:          [100, 0, 100]
};
const TICK_MS = 500;
const VIP_LIKE_X = 2;
const OUT_GRACE_MS = 6000;   // jatah habis: beri waktu melihat tangkapan terakhir sebelum kursi diberikan
const CHAT_CAST_MS = 20000;  // jeda antar tambahan lemparan dari ketikan "mancing"
const BITE_MIN_MS = 4000;
const BITE_MAX_MS = 9000;
const PULL_MS = 2300;          // lama adegan menarik joran setelah umpan digigit
const REST_MS = 2600;          // jeda setelah mengangkat ikan sebelum melempar lagi
const SAVE_EVERY_MS = 5000;
const VIRTUAL_SOCKET_PREFIX = 'fishing:';
const PETS = ['kucing', 'bebek', 'anjing', 'kelinci', 'pinguin', 'kura'];
const RAIN_LUCK = 3;           // pengali peluang ikan Langka ke atas selama hujan rezeki
const BOSS_POINTS = 200;       // hadiah tiap pemain yang ikut menarik ikan bos
const BOSS_BONUS = 500;        // tambahan untuk penyumbang like terbanyak
const BOSS_CASTS = 3;          // lemparan gratis untuk tiap pemain yang ikut
const SHARE_AGAIN_MS = 10 * 60000; // satu orang dapat bonus share lagi setelah jeda ini
const CONTEST_PRIZES = [500, 300, 150]; // poin juara 1-3 lomba ikan terberat
const RATE_WINDOW_MS = 180000; // keramaian dihitung dari like 3 menit terakhir
const RECALC_MS = 60000;

const nice = (n, lo, hi) => {
  const step = n < 200 ? 10 : n < 2000 ? 50 : 500;
  return Math.min(hi, Math.max(lo, Math.round(n / step) * step));
};

/** Target yang pas untuk `rate` like per menit dari semua penonton. */
export const targetsFor = (rate, bossSeconds = 60) => ({
  joinLikes: nice(rate * 0.3, 20, 500),
  castLikes: nice(rate * 0.12, 10, 50),
  requeueLikes: nice(rate * 0.2, 20, 100),
  rainLikes: nice(rate * 8, 500, 5000),        // kira-kira tiap 8 menit
  bossLikes: nice(rate * 0.7 * bossSeconds / 60, 80, 20000),
  mapLikes: nice(rate * 30, 3000, 50000)       // kira-kira pindah map tiap setengah jam
});

const cleanText = (v, max = 40) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);

export function cleanSettings(input = {}) {
  const out = {};
  for (const [key, [def, min, max]] of Object.entries(SETTING_RULES)) {
    const n = Math.round(Number(input[key]));
    out[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  }
  return out;
}

const FISH_IDS = new Set(CATCHES.filter(c => c.rarity !== 'junk').map(c => c.id));
const SECRET_IDS = new Set(CATCHES.filter(c => c.rarity === 'secret').map(c => c.id));
const LEGEND_IDS = new Set(CATCHES.filter(c => ['legendary', 'mythic', 'divine'].includes(c.rarity)).map(c => c.id));

// Title otomatis: dihitung dari catatan pemain (jadi pemain lama langsung dapat), yang tertinggi yang dipakai
export const TITLES = [
  { rank: 1, name: 'Pemancing Pemula', icon: '🎣', ok: (p) => p.fish >= 1 },
  { rank: 2, name: 'Anak Dermaga', icon: '⚓', ok: (p) => p.fish >= 25 },
  { rank: 3, name: 'Jago Kail', icon: '🐟', ok: (p) => p.fish >= 100 },
  { rank: 4, name: 'Kolektor', icon: '📚', ok: (p, ids) => ids.filter(id => FISH_IDS.has(id)).length >= 30 },
  { rank: 5, name: 'Legenda Kolam', icon: '🏆', ok: (p, ids) => ids.some(id => LEGEND_IDS.has(id)) },
  { rank: 6, name: 'Penakluk Secret', icon: '💎', ok: (p, ids) => ids.some(id => SECRET_IDS.has(id)) }
];
export function titleOf(p) {
  if (!p) return null;
  const ids = Object.keys(p.inventory || {});
  const t = TITLES.findLast(title => title.ok(p, ids));
  return t ? { rank: t.rank, name: t.name, icon: t.icon } : null;
}

// Bot penghibur: diawali "sim_" supaya ikut semua aturan bot (tidak disimpan, tidak masuk papan juara)
export const isAmbient = (id) => String(id).startsWith('sim_amb');
const AMBIENT_GAP_MS = 1500;   // jeda antar bot yang datang supaya masuknya tidak serentak

/** Pancingan bot baru: tingkat tetap, atau acak (kebanyakan biasa, sedikit yang jago). */
function pickRod(setting) {
  if (setting !== 'acak') return Number(setting) || 0;
  const r = Math.random();
  return r < 0.5 ? 0 : r < 0.78 ? 1 : r < 0.94 ? 2 : 3;
}

export class FishingGame {
  constructor({ settings = {}, key = '', players = {}, layout = 1, biome = 0, mapCount = 0, mapTarget = null, found = {} } = {}, emit = () => {}, clock = () => Date.now()) {
    // Data dari tata kolam lama: kapasitas bawaan 24 ikut naik ke 48 (angka pilihan sendiri dibiarkan)
    // Data lama: ukuran bawaan 24 naik ke 48 (layout 2), lalu 48 turun ke 12 kursi (layout 3: kursi sedikit, sisanya antre)
    const size = layout < 2 && Number(settings.pondSize) === 24 ? 48 : Number(settings.pondSize);
    // layout 4: dermaga dibuat lebih lega, jadi bawaan 12 (dan 48 yang lama) turun ke 8 kursi
    // layout 5: Dewa turun 2.000 -> 500, jadi Legendaris (dulu 500) turun ke 250 supaya tetap ada di bawahnya
    if (layout < 5) {
      settings = { ...settings };
      if (Number(settings.dewaDiamonds) === 2000) delete settings.dewaDiamonds;
      if (Number(settings.legendDiamonds) === 500) delete settings.legendDiamonds;
    }
    // layout 6: masuk lewat like kini menyala; pengaturan lama yang tersimpan mati ikut dinyalakan
    if (layout < 6) {
      settings = { ...settings };
      delete settings.joinByLikes;
    }
    this.settings = cleanSettings(layout < 4 && (size === 48 || size === 12) ? { ...settings, pondSize: 5 } : settings);
    this.key = key || crypto.randomBytes(16).toString('hex');
    this.players = new Map(Object.entries(players)); // progres tersimpan
    this.active = new Map();                         // sedang ada di kolam
    this.pending = new Map();                        // masih mengumpulkan like untuk join
    this.line = new Map();                           // sudah join, antre kursi (urut kedatangan)
    this.done = new Map();                           // selesai giliran -> sisa lemparan; antre lagi lebih murah
    this.lineText = '';
    this.log = [];
    this.seenMessages = new Set();
    this.emit = emit;
    this.clock = clock;
    this.dirty = false;
    this.pendingDirty = false;
    this.rainCount = 0;                              // like terkumpul menuju hujan rezeki
    this.rainUntil = 0;
    this.boss = null;
    this.bossAt = null;                              // kapan ikan bos berikutnya muncul
    this.bossEvery = 0;
    this.meterText = '';
    this.sharedAt = new Map();                       // id -> kapan terakhir dapat bonus share
    this.pets = new Map();                            // id -> peliharaan, berlaku selama siaran ini
    this.giftPool = new Map();                       // id -> { rain, boss } diamond menuju pemicu
    this.bossNext = null;                            // pemanggil ikan bos yang menunggu giliran
    this.champion = null;                            // pemegang mahkota: penyumbang terbanyak ikan bos terakhir
    this.biome = BIOMES[biome] ? Number(biome) : 0;
    this.mapCount = Math.max(0, Number(mapCount) || 0);
    this.found = found && typeof found === 'object' ? found : {}; // ikan Secret yang sudah pernah tertangkap: id -> { name, at } (untuk papan SECRET)
    this.mapTarget = Number(mapTarget) || null;  // dikunci sepanjang satu map supaya batangnya tidak lompat
    this.rainTarget = null;
    this.auto = {};                                   // target hasil penyesuaian keramaian
    this.likeBuckets = new Map();                     // blok 10 detik -> jumlah like
    this.likeSince = null;
    this.autoAt = 0;
    this.contest = null;
    this.contestAt = null;
    this.contestEvery = 0;
    this.sultanAt = null;
    this.botRod = 'acak';                             // pancingan bot simulasi baru: 'acak' atau 0..3
    this.camera = new CameraDirector(this);
  }

  /** Kursi kosong pertama; null kalau semua kolam yang diizinkan penuh. */
  freeSeat() {
    const used = new Set([...this.active.values()].map(a => `${a.pond}:${a.seat}`));
    for (let pond = 0; pond < this.settings.maxPonds; pond++) {
      for (let seat = 0; seat < this.settings.pondSize; seat++) {
        if (!used.has(`${pond}:${seat}`)) return { pond, seat };
      }
    }
    return null;
  }

  /** Kursi VIP kosong pertama (dermaga tengah); null kalau penuh atau tidak ada. */
  vipSeat() {
    const used = new Set([...this.active.values()].map(a => `${a.pond}:${a.seat}`));
    for (let k = 0; k < this.settings.vipSeats; k++) {
      if (!used.has(`0:${this.settings.pondSize + k}`)) return { pond: 0, seat: this.settings.pondSize + k, vip: true };
    }
    return null;
  }

  /** Pemilik pancingan Emas ke atas boleh duduk di kursi VIP. */
  canVip(id) { return this.rodTier(id) >= 2; }

  sit(id, place) {
    const a = this.line.get(id);
    this.line.delete(id);
    const { returning, ...angler } = a;
    // Waktu diam dihitung dari saat duduk, bukan dari aktivitas terakhir selama antre
    Object.assign(angler, place, { state: 'idle', sessionFish: 0, sessionPoints: 0, readyAt: this.clock() + 800, seatedAt: this.clock(), lastSeen: this.clock() });
    this.active.set(id, angler);
    this.emit('fish:join', { ...this.publicPlayer(id, angler), returning });
    if (!isAmbient(id)) this.camera.request('join', id);
  }

  /** Dudukkan antrean terdepan selama masih ada kursi; kursi VIP boleh melewati antrean. */
  fill() {
    // Yang sudah duduk di kursi biasa lalu mencapai tingkat VIP pindah ke kursi VIP yang kosong
    for (const [id, a] of [...this.active]) {
      if (a.vip || !this.canVip(id) || a.state !== 'idle') continue;
      const place = this.vipSeat();
      if (!place) break;
      this.leave(id, true);
      Object.assign(a, place, { readyAt: this.clock() + 800 });
      this.active.set(id, a);
      this.emit('fish:join', { ...this.publicPlayer(id, a), returning: true });
    }
    for (const id of [...this.line.keys()]) {
      if (!this.canVip(id)) continue;
      const place = this.vipSeat();
      if (!place) break;
      this.sit(id, place);
    }
    for (const id of [...this.line.keys()]) {
      const place = this.freeSeat();
      if (!place) return;
      this.sit(id, place);
    }
  }

  leave(id, silent = false) {
    const a = this.active.get(id);
    this.active.delete(id);
    // Hasil selama duduk kali ini, untuk animasi pamitan
    this.emit('fish:leave', { id, fish: a?.sessionFish || 0, points: a?.sessionPoints || 0, silent });
  }

  /**
   * Giliran dibatasi jatah lemparan (dari like dan ketikan "mancing"), bukan waktu.
   * Pemancing yang jatahnya habis dan sudah selesai menarik ikan pulang, kursinya dipakai antrean.
   */
  rotate(now) {
    const out = [];
    for (const [id, a] of this.active) {
      if (a.state !== 'idle' || a.casts > 0) { a.emptyAt = null; continue; }
      a.emptyAt ??= now;
      if (now - a.emptyAt >= OUT_GRACE_MS) out.push([id, a]);
    }
    for (const [id] of out) {
      this.done.set(id, 0);
      this.leave(id);
    }
  }

  /** Ada pemain (bukan bot penghibur) di kolam: acara berkala hanya jalan untuk mereka. */
  crowded() { return [...this.active.keys()].some(id => !isAmbient(id)); }

  /** Isi kursi biasa yang kosong dengan bot penghibur; begitu ada antrean, bot selesai dan memberi kursinya. */
  ambient(now) {
    const bots = [...this.active].filter(([id]) => isAmbient(id));
    const on = this.settings.ambientBots;
    let need = on ? this.line.size - bots.filter(([, a]) => a.kick).length : bots.length;
    for (const [id, a] of bots) {
      a.lastSeen = now;
      if (a.casts < 2) a.casts = 3; // memancing terus
      if (a.state !== 'idle') continue;
      if (a.kick || need > 0 || !on) {
        if (!a.kick) need--;
        this.dropAmbient(id);
      }
    }
    // Tidak ada bot yang sedang luang: yang lain pulang setelah ikannya mendarat
    for (const [id, a] of bots) {
      if (need <= 0) break;
      if (this.active.has(id) && !a.kick) { a.kick = true; need--; }
    }
    if (!on || this.line.size || now < (this.ambientAt || 0)) return;
    const place = this.freeSeat();
    if (!place) return;
    this.ambientAt = now + AMBIENT_GAP_MS;
    this.ambientNo = (this.ambientNo || 0) + 1;
    const id = `sim_amb${this.ambientNo}`;
    const name = ambientName(new Set(bots.map(([, a]) => a.name)));
    this.players.set(id, { name, username: id, fish: 0, points: 0, diamonds: Math.random() < 0.3 ? this.rodDiamonds(1) : 0, best: null, inventory: {}, updatedAt: now });
    this.line.set(id, { name, casts: 3, likes: 0, lastSeen: now });
    this.sit(id, place);
  }

  dropAmbient(id) {
    this.leave(id);
    this.players.delete(id);
    this.log = this.log.filter(e => e.playerId !== id);
  }

  queueInfo() {
    const first = [...this.line].slice(0, 30); // yang digambar melingkari kolam di overlay
    return {
      total: this.line.size,
      next: first.slice(0, 3).map(([, a]) => a.name),
      queue: first.map(([id, a]) => ({ id, name: a.name, rod: this.rodTier(id), champion: id === this.champion, rank: titleOf(this.players.get(id))?.rank || 0 }))
    };
  }

  announcePosition(id, rod = 0, steps = 0) {
    const a = this.line.get(id);
    const position = [...this.line.keys()].indexOf(id) + 1;
    this.emit('fish:position', { id, name: a.name, position, total: this.line.size, rod, steps, tier: this.rodTier(id) });
  }

  /** Gift saat antre: tiap `stepDiamonds` diamond maju satu urutan (sisa diamond disimpan). */
  overtake(id, diamonds) {
    const a = this.line.get(id);
    const step = this.settings.stepDiamonds;
    a.giftCredit = (a.giftCredit || 0) + diamonds;
    const steps = Math.floor(a.giftCredit / step);
    a.giftCredit %= step;
    const entries = [...this.line];
    const from = entries.findIndex(([key]) => key === id);
    const to = Math.max(0, from - steps);
    if (to === from) return 0;
    entries.splice(to, 0, ...entries.splice(from, 1));
    this.line = new Map(entries);
    return from - to;
  }

  occupiedPonds() {
    return [...new Set([...this.active.values()].map(a => a.pond))].sort((x, y) => x - y);
  }

  /** Susun ulang tempat duduk (setelah ukuran atau jumlah kolam diubah, atau bot dihapus). */
  reseat() {
    const all = [...this.active].sort((x, y) => x[1].seatedAt - y[1].seatedAt);
    const vips = all.filter(([, a]) => a.vip).slice(0, this.settings.vipSeats);
    vips.forEach(([, a], k) => { a.pond = 0; a.seat = this.settings.pondSize + k; });
    const seated = all.filter(entry => !vips.includes(entry));
    for (const [, a] of seated) delete a.vip;
    const overflow = seated.splice(this.settings.maxPonds * this.settings.pondSize);
    seated.forEach(([, a], i) => {
      a.pond = Math.floor(i / this.settings.pondSize);
      a.seat = i % this.settings.pondSize;
    });
    for (const [id, a] of overflow) {
      this.active.delete(id);
      delete a.pond;
      delete a.seat;
      Object.assign(a, { state: 'idle', catch: null });
    }
    // Yang tergeser dari kolam berdiri paling depan
    this.line = new Map([...overflow, ...this.line]);
    this.camera.reset();
    this.emit('fish:reset', this.snapshot());
    this.fill();
  }

  isDuplicate(msgId) {
    if (!msgId) return false;
    if (this.seenMessages.has(msgId)) return true;
    this.seenMessages.add(msgId);
    if (this.seenMessages.size > 5000) this.seenMessages.delete(this.seenMessages.values().next().value);
    return false;
  }

  profile(user) {
    let p = this.players.get(user.id);
    if (!p) {
      p = { name: user.name, username: user.username, fish: 0, points: 0, diamonds: 0, best: null, inventory: {}, updatedAt: 0 };
      this.players.set(user.id, p);
    }
    p.name = user.name;
    p.username = user.username;
    if (user.avatar) p.avatar = user.avatar;
    return p;
  }

  /** Tingkat pancingan 0..3 menurut total diamond penonton. */
  rodTier(id) {
    const d = this.players.get(id)?.diamonds || 0;
    const { fiberDiamonds, goldDiamonds, legendDiamonds, dewaDiamonds } = this.settings;
    return d >= dewaDiamonds ? 4 : d >= legendDiamonds ? 3 : d >= goldDiamonds ? 2 : d >= fiberDiamonds ? 1 : 0;
  }

  /** Jumlah jenis ikan (bukan sampah) yang pernah didapat pemain: untuk "11/51" di labelnya. */
  collected(p) {
    return Object.keys(p.inventory || {}).filter(key => FISH_IDS.has(key)).length;
  }

  publicPlayer(id, a) {
    const p = this.players.get(id) || {};
    return { id, name: a.name, pond: a.pond, seat: a.seat, casts: a.casts, state: a.state, rod: this.rodTier(id), fish: p.fish || 0, points: p.points || 0, avatar: p.avatar || '', coll: this.collected(p), collTotal: FISH_IDS.size, champion: id === this.champion, vip: !!a.vip, bait: p.bait || 0, pet: this.pets.get(id) || '', title: isAmbient(id) ? null : titleOf(this.players.get(id)) };
  }

  /** Angka yang sedang berlaku: hasil penyesuaian kalau aktif, kalau tidak dari pengaturan (0 tetap mati). */
  limit(name) {
    const set = this.settings[name];
    return this.settings.autoTarget && set !== 0 && this.auto[name] !== undefined ? this.auto[name] : set;
  }

  rainGoal() {
    const set = this.settings.rainLikes;
    return set && this.settings.autoTarget && this.rainTarget ? this.rainTarget : set;
  }

  mapGoal() {
    const set = this.settings.mapLikes;
    return set && this.settings.autoTarget && this.mapTarget ? this.mapTarget : set;
  }

  /** Pengaturan untuk overlay: angka like diganti dengan yang sedang berlaku. */
  publicSettings() {
    return { ...this.settings, joinLikes: this.limit('joinLikes'), castLikes: this.limit('castLikes'), requeueLikes: this.limit('requeueLikes') };
  }

  countRate(n) {
    const now = this.clock();
    const block = Math.floor(now / 10000);
    this.likeBuckets.set(block, (this.likeBuckets.get(block) || 0) + n);
    if (this.likeSince === null) this.likeSince = now;
  }

  calibrate(now) {
    if (!this.settings.autoTarget || now - this.autoAt < RECALC_MS) return;
    const oldest = Math.floor((now - RATE_WINDOW_MS) / 10000);
    let sum = 0;
    for (const [block, n] of this.likeBuckets) {
      if (block < oldest) this.likeBuckets.delete(block);
      else sum += n;
    }
    if (!sum) { this.likeSince = null; return; } // sepi: pakai angka terakhir
    const span = Math.min(RATE_WINDOW_MS, now - this.likeSince);
    if (span < RECALC_MS) return;
    this.autoAt = now;
    const before = JSON.stringify(this.publicSettings());
    this.auto = targetsFor(sum / span * 60000, this.settings.bossSeconds);
    this.rainTarget ||= this.auto.rainLikes;
    this.mapTarget ||= this.auto.mapLikes;
    if (JSON.stringify(this.publicSettings()) !== before) this.emit('fish:settings', this.publicSettings());
  }

  // ---------- Pindah map ----------
  mapInfo(index = this.biome) {
    const { id, name, icon } = BIOMES[index];
    return { index, id, name, icon };
  }

  advanceMap(n) {
    const goal = this.mapGoal();
    if (!goal) return;
    this.mapCount += n;
    this.dirty = true;
    if (this.mapCount >= goal) this.nextMap();
  }

  nextMap() {
    this.biome = (this.biome + 1) % BIOMES.length;
    this.mapCount = 0;
    this.mapTarget = this.auto.mapLikes || null;
    this.dirty = true;
    this.emit('fish:map', { biome: this.mapInfo(), catches: catalog(this.biome), secret: this.secretInfo() });
    this.emit('fish:meter', this.meter());
  }

  // ---------- Lomba ikan terberat ----------
  startContest() {
    if (this.contest) return;
    this.contest = { until: this.clock() + this.settings.contestSeconds * 1000, best: new Map() };
    this.emit('fish:contest', { seconds: this.settings.contestSeconds, prizes: CONTEST_PRIZES });
  }

  standings() {
    return [...(this.contest?.best || [])].filter(([id]) => !id.startsWith('sim_')).sort((x, y) => y[1].weight - x[1].weight);
  }

  endContest() {
    if (!this.contest) return;
    const winners = this.standings().slice(0, CONTEST_PRIZES.length).map(([id, w], i) => {
      const p = this.players.get(id);
      if (p) p.points += CONTEST_PRIZES[i];
      const a = this.active.get(id);
      if (a) a.sessionPoints = (a.sessionPoints || 0) + CONTEST_PRIZES[i];
      return { id, ...w, points: CONTEST_PRIZES[i] };
    });
    this.contest = null;
    this.contestAt = null;
    this.dirty = true;
    this.emit('fish:contest_end', { winners, top: this.leaderboard() });
  }

  contestTimer(now) {
    if (this.contest) { if (now >= this.contest.until) this.endContest(); return; }
    const every = this.settings.contestMinutes;
    if (every !== this.contestEvery) { this.contestEvery = every; this.contestAt = null; }
    if (!every || !this.crowded()) return;
    if (this.contestAt === null) this.contestAt = now + every * 60000;
    else if (now >= this.contestAt && !this.boss) this.startContest();
  }

  // ---------- Papan sultan ----------
  sultans() {
    return [...this.players]
      .filter(([id, p]) => p.diamonds > 0 && !id.startsWith('sim_'))
      .sort((x, y) => y[1].diamonds - x[1].diamonds)
      .slice(0, 3)
      .map(([id, p]) => ({ id, name: p.name, diamonds: p.diamonds, avatar: p.avatar || '', rod: this.rodTier(id) }));
  }

  /** Pemberi gift terbanyak sepanjang waktu (satu orang); tampil di singgasana sultan. */
  topGifter() { return this.sultans()[0] || null; }

  showSultans() {
    const list = this.sultans();
    if (list.length) this.emit('fish:sultan', list);
  }

  sultanTimer(now) {
    const every = this.settings.sultanMinutes;
    if (!every || !this.crowded()) { this.sultanAt = null; return; }
    if (this.sultanAt === null || this.sultanAt > now + every * 60000) this.sultanAt = now + every * 60000;
    else if (now >= this.sultanAt && !this.boss && !this.contest) { this.sultanAt = null; this.showSultans(); }
  }

  onLike(user, count = 1) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (!n) return;
    if (!user.id.startsWith('sim_')) { // like bot tidak menggeser target maupun progres map
      this.countRate(n);
      this.advanceMap(n);
    }
    this.feed(user, n);
    this.boost(user, n); // sesudah feed: like yang membuatnya join juga sudah dihitung sebagai pemain
  }

  feed(user, n) {
    const now = this.clock();
    const a = this.active.get(user.id);
    if (a) {
      a.lastSeen = now;
      this.addCastLikes(user.id, a, n);
      return;
    }
    const queued = this.line.get(user.id);
    if (queued) {
      queued.lastSeen = now;
      this.addCastLikes(user.id, queued, n); // ditabung, dipakai begitu dapat kursi
      return;
    }
    if (!this.settings.joinByLikes && !user.id.startsWith('sim_')) return; // masuk antre hanya lewat komentar "mancing"
    const w = this.pending.get(user.id) || { likes: 0 };
    w.name = user.name;
    w.username = user.username;
    w.likes += n;
    w.lastSeen = now;
    this.pending.set(user.id, w);
    this.pendingDirty = true;
    const need = this.joinNeed(user.id);
    if (w.likes >= need) this.join(user, w.likes - need);
  }

  // ---------- Hujan rezeki & ikan bos: like dari semua penonton digabung ----------
  boost(user, n) {
    if (this.boss) {
      const d = this.boss.damage.get(user.id) || { likes: 0 };
      d.name = user.name;
      d.likes += n;
      this.boss.damage.set(user.id, d);
      this.boss.hit += n;
      if (this.boss.hit >= this.boss.hp) this.endBoss(true);
    }
    const target = this.rainGoal();
    if (!target || this.raining()) return;
    this.rainCount += n;
    if (this.rainCount >= target) this.startRain();
  }

  raining() {
    return this.clock() < this.rainUntil;
  }

  startRain(by = '') {
    if (!by) { // hujan dari gift tidak menghanguskan like yang sudah terkumpul
      this.rainCount = 0;
      this.rainTarget = this.auto.rainLikes || null;
    }
    this.rainUntil = Math.max(this.clock(), this.rainUntil) + this.settings.rainSeconds * 1000;
    this.emit('fish:rain', { seconds: this.settings.rainSeconds, by });
  }

  luck(id) {
    return RODS[this.rodTier(id)].luck * (this.raining() ? RAIN_LUCK : 1);
  }

  spawnBoss(by = '') {
    if (this.boss) return;
    const bosses = BIOMES[this.biome].boss;
    const [fish, name] = bosses[Math.floor(Math.random() * bosses.length)];
    this.boss = { fish, name, hp: this.limit('bossLikes'), hit: 0, until: this.clock() + this.settings.bossSeconds * 1000, damage: new Map() };
    this.emit('fish:boss', { ...this.meter().boss, by });
  }

  endBoss(won) {
    const boss = this.boss;
    if (!boss) return;
    this.boss = null;
    this.bossAt = null;
    // Poin hanya untuk yang sudah ikut mancing (di kolam atau antre)
    const joined = won ? [...boss.damage].filter(([id]) => this.active.has(id) || this.line.has(id)).sort((x, y) => y[1].likes - x[1].likes) : [];
    const fresh = [];  // yang koleksinya bertambah karena ikan bos ini
    joined.forEach(([id, d], i) => {
      const p = this.profile({ id, name: d.name, username: this.players.get(id)?.username || '' });
      const points = BOSS_POINTS + (i ? 0 : BOSS_BONUS);
      p.points += points;
      // Ikan bos masuk koleksi semua yang ikut menarik
      if (!p.inventory[boss.fish] && FISH_IDS.has(boss.fish)) fresh.push(id);
      p.inventory[boss.fish] = (p.inventory[boss.fish] || 0) + 1;
      p.fish += 1;
      p.updatedAt = this.clock();
      const a = this.active.get(id);
      if (a) a.sessionPoints = (a.sessionPoints || 0) + points;
      this.dirty = true;
    });
    // Bonus lemparan untuk semua yang ikut; mahkota pindah ke penyumbang terbanyak
    const before = this.champion;
    if (joined.length) this.champion = joined[0][0];
    for (const [id] of joined) (this.active.get(id) || this.line.get(id)).casts += BOSS_CASTS;
    for (const id of new Set([before, ...joined.map(([id]) => id)])) {
      const a = this.active.get(id);
      if (a) this.emit('fish:update', this.publicPlayer(id, a));
    }
    this.emit('fish:boss_end', { won, fresh, fish: boss.fish, name: boss.name, count: joined.length, best: joined[0]?.[1].name || '', points: BOSS_POINTS, bonus: BOSS_BONUS, casts: BOSS_CASTS, top: this.leaderboard() });
  }

  /** Ikan bos datang berkala, hanya selama ada yang mancing. */
  bossTimer(now) {
    const every = this.settings.bossMinutes;
    if (this.boss) { if (now >= this.boss.until) this.endBoss(false); return; }
    if (this.bossNext) { // dipanggil gift saat bos sebelumnya masih ada
      const by = this.bossNext;
      this.bossNext = null;
      this.spawnBoss(by);
      return;
    }
    if (every !== this.bossEvery) { this.bossEvery = every; this.bossAt = null; }
    if (!every || !this.crowded()) return;
    if (this.bossAt === null) this.bossAt = now + every * 60000;
    else if (now >= this.bossAt && !this.contest) this.spawnBoss();
  }

  meter() {
    const now = this.clock();
    const left = (until) => Math.max(0, Math.ceil((until - now) / 1000));
    const b = this.boss;
    return {
      rain: { target: this.rainGoal(), count: this.rainCount, left: left(this.rainUntil) },
      map: { ...this.mapInfo(), next: this.mapInfo((this.biome + 1) % BIOMES.length), count: this.mapCount, target: this.mapGoal() },
      contest: this.contest ? { left: left(this.contest.until), leader: this.standings()[0]?.[1] || null } : null,
      boss: b ? { fish: b.fish, name: b.name, hp: b.hp, hit: Math.min(b.hit, b.hp), left: left(b.until) } : null
    };
  }

  joinNeed(id) {
    return this.limit(this.done.has(id) ? 'requeueLikes' : 'joinLikes');
  }

  addCastLikes(id, a, n) {
    const castLikes = this.limit('castLikes');
    a.likes += this.canVip(id) ? n * VIP_LIKE_X : n; // pemilik pancingan Emas ke atas: tiap like bernilai ganda
    const gained = Math.floor(a.likes / castLikes);
    if (!gained) return;
    a.likes %= castLikes;
    a.casts += gained; // jatah lemparan inilah yang membatasi giliran
    this.emit('fish:castgain', { id, casts: gained });
    if (this.active.has(id)) this.emit('fish:update', this.publicPlayer(id, a));
  }

  join(user, extraLikes = 0) {
    this.pending.delete(user.id);
    this.pendingDirty = true;
    const returning = this.players.has(user.id) && this.players.get(user.id).fish > 0;
    this.profile(user).updatedAt = this.clock();
    this.dirty = true;
    // Satu lemparan gratis supaya pemain baru langsung terlihat memancing; sisa giliran lalu ikut dikembalikan
    const casts = Math.max(1, this.done.get(user.id) || 0);
    this.done.delete(user.id);
    const a = { name: user.name, casts, likes: 0, lastSeen: this.clock(), returning };
    this.drawBank(user.id, a);
    this.line.set(user.id, a);
    if (extraLikes > 0) this.addCastLikes(user.id, a, extraLikes);
    this.fill();
  }

  onGift(user, diamonds = 0) {
    const d = Math.max(0, Math.floor(Number(diamonds) || 0));
    const a = this.active.get(user.id);
    const queued = this.line.get(user.id);
    if (a) a.lastSeen = this.clock();
    if (queued) queued.lastSeen = this.clock();
    if (!d) return;
    const profile = this.profile(user);
    const before = this.rodTier(user.id);
    profile.diamonds += d; // gift sebelum join tetap dihitung dan berlaku saat join
    const { giftCasts, baitDiamonds } = this.settings;
    if (giftCasts) profile.bank = (profile.bank || 0) + d * giftCasts;
    const pool = this.pool(user.id);
    let bait = 0;
    if (baitDiamonds) {
      pool.bait += d;
      bait = Math.floor(pool.bait / baitDiamonds);
      pool.bait %= baitDiamonds;
      if (bait) profile.bait = (profile.bait || 0) + bait;
    }
    const { petDiamonds } = this.settings;
    let pet = '';
    if (petDiamonds && !this.pets.has(user.id)) {
      pool.pet += d;
      if (pool.pet >= petDiamonds) {
        pet = PETS[[...user.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PETS.length];
        this.pets.set(user.id, pet);
        this.emit('fish:pets', this.petList());
      }
    }
    const seated = a || queued;
    const banked = profile.bank || 0; // untuk menghitung berapa yang benar-benar dipakai sekarang
    if (seated) this.drawBank(user.id, seated);
    this.dirty = true;
    if (!user.id.startsWith('sim_')) this.emit('fish:topgifter', this.topGifter());
    const rod = this.rodTier(user.id);
    this.giftPower(user, d);
    if (a && rod > before) {
      this.emit('fish:upgrade', this.publicPlayer(user.id, a));
      this.camera.request('upgrade', user.id, d);
    } else if (queued) {
      const steps = this.overtake(user.id, d);
      if (steps || rod > before) this.announcePosition(user.id, rod > before ? rod : 0, steps);
      if (rod > before) this.fill(); // pancingan Emas ke atas bisa langsung ke kursi VIP
    } else if (!a) {
      this.join(user, this.pending.get(user.id)?.likes || 0); // kirim gift = langsung ikut (VIP kalau totalnya cukup)
    }
    const now = this.active.get(user.id) || this.line.get(user.id);
    const casts = banked - (profile.bank || 0);
    if (this.active.has(user.id)) this.emit('fish:update', this.publicPlayer(user.id, now));
    if (casts > 0 || bait || pet) this.emit('fish:gift', { id: user.id, name: user.name, casts, saved: profile.bank || 0, bait, pet });
    this.treat(user, d);
  }

  /** Tabungan diamond tiap orang menuju hujan rezeki, ikan bos, traktiran, dan umpan emas. */
  pool(id) {
    let pool = this.giftPool.get(id);
    if (!pool) this.giftPool.set(id, pool = { rain: 0, boss: 0, treat: 0, bait: 0, pet: 0 });
    return pool;
  }

  /** Pindahkan lemparan dari gift ke giliran ini, sampai batas per giliran; sisanya tetap disimpan. */
  drawBank(id, a) {
    const p = this.players.get(id);
    const take = Math.min(p?.bank || 0, Math.max(0, this.settings.giftCastsMax - a.casts));
    if (!take) return;
    a.casts += take;
    p.bank -= take;
    this.dirty = true;
  }

  /** Traktiran: semua penonton yang sedang duduk mendapat lemparan, termasuk pentraktirnya. */
  treat(user, d) {
    const { treatDiamonds, treatCasts, giftCastsMax } = this.settings;
    if (!treatDiamonds) return;
    const pool = this.pool(user.id);
    pool.treat += d;
    const times = Math.floor(pool.treat / treatDiamonds);
    if (!times) return;
    pool.treat %= treatDiamonds;
    const casts = times * treatCasts;
    const ids = [];
    for (const [id, a] of this.active) {
      if (isAmbient(id)) continue;
      if (a.casts < giftCastsMax) ids.push(id); // yang jatahnya sudah penuh tidak diberi tulisan +lemparan
      a.casts = Math.max(a.casts, Math.min(a.casts + casts, giftCastsMax));
      this.emit('fish:update', this.publicPlayer(id, a));
    }
    this.emit('fish:treat', { name: user.name, casts, ids });
  }

  /** Diamond tiap orang ditabung: cukup untuk ikan bos memanggil bos, kalau belum, memicu hujan rezeki. */
  giftPower(user, d) {
    const { rainDiamonds, bossDiamonds } = this.settings;
    const pool = this.pool(user.id);
    pool.rain += d;
    pool.boss += d;
    if (bossDiamonds && pool.boss >= bossDiamonds) {
      pool.boss %= bossDiamonds;
      pool.rain = rainDiamonds ? pool.rain % rainDiamonds : 0; // gift ini sudah dipakai memanggil bos
      if (this.boss) this.bossNext = user.name;
      else this.spawnBoss(user.name);
    } else if (rainDiamonds && pool.rain >= rainDiamonds) {
      pool.rain %= rainDiamonds;
      this.startRain(user.name);
    }
  }

  // ---------- Bonus follow & share ----------
  onFollow(user) {
    const casts = this.settings.followCasts;
    if (!casts || this.players.get(user.id)?.followed) return;
    this.reward(user, casts, 'follow');
    this.players.get(user.id).followed = true;
    this.dirty = true;
  }

  onShare(user) {
    const casts = this.settings.shareCasts;
    const now = this.clock();
    if (!casts || now - (this.sharedAt.get(user.id) ?? -Infinity) < SHARE_AGAIN_MS) return;
    this.sharedAt.set(user.id, now);
    this.reward(user, casts, 'share');
  }

  /** Beri lemparan gratis; yang belum ikut langsung diajak bergabung. */
  reward(user, casts, type) {
    let a = this.active.get(user.id) || this.line.get(user.id);
    const joined = !a;
    if (joined) {
      this.join(user, this.pending.get(user.id)?.likes || 0);
      a = this.active.get(user.id) || this.line.get(user.id);
    }
    a.lastSeen = this.clock();
    a.casts += casts;
    if (this.active.has(user.id)) this.emit('fish:update', this.publicPlayer(user.id, a));
    this.emit('fish:bonus', { id: user.id, name: a.name, type, casts, joined });
  }

  onChat(user, text = '') {
    const a = this.active.get(user.id);
    if (a) a.lastSeen = this.clock();
    // Ketik "mancing" (atau "!mancing"): langsung ikut, tanpa menunggu like
    if (this.settings.joinByComment && !a && !this.line.has(user.id) && /^\s*!?mancing\b/i.test(String(text))) {
      this.join(user, this.pending.get(user.id)?.likes || 0);
      return;
    }
    // Pemancing yang duduk: ketik "mancing" menambah satu lemparan (dengan jeda supaya tidak diborong)
    if (a && /^\s*!?mancing\b/i.test(String(text)) && this.clock() - (a.chatCastAt ?? -Infinity) >= CHAT_CAST_MS) {
      a.chatCastAt = this.clock();
      a.casts++;
      this.emit('fish:update', this.publicPlayer(user.id, a));
    }
    const saya = /^\s*!saya\b/i.test(String(text));
    if (a && saya) this.camera.request('saya', user.id);
    const queued = this.line.get(user.id);
    if (queued) {
      queued.lastSeen = this.clock();
      const last = this.camera.lastSaya.get(user.id) ?? -Infinity;
      if (saya && this.clock() - last >= this.settings.sayaCooldown * 1000) {
        this.camera.lastSaya.set(user.id, this.clock());
        this.announcePosition(user.id);
      }
    }
    const w = this.pending.get(user.id);
    if (w) w.lastSeen = this.clock();
  }

  tick() {
    const now = this.clock();
    const idleMs = this.settings.idleMinutes * 60000;
    for (const [id, a] of this.active) {
      if (now - a.lastSeen > idleMs) this.leave(id);
      else if (a.kick && a.state === 'idle' && !isAmbient(id)) this.pushOut(id, a);
    }
    // Yang sudah antre tidak dikeluarkan karena diam: tunggunya bisa lebih lama dari batas diam
    this.rotate(now);
    this.fill();
    this.ambient(now);
    this.calibrate(now);
    this.contestTimer(now);
    this.bossTimer(now);
    this.sultanTimer(now);
    const meter = this.meter();
    const meterText = JSON.stringify(meter);
    if (meterText !== this.meterText) {
      this.meterText = meterText;
      this.emit('fish:meter', meter);
    }
    for (const [id, a] of this.active) {
      if (a.state === 'idle' && a.casts > 0 && now >= a.readyAt) {
        a.casts--;
        a.state = 'waiting';
        a.biteAt = now + (BITE_MIN_MS + Math.random() * (BITE_MAX_MS - BITE_MIN_MS)) * RODS[this.rodTier(id)].speed;
        this.emit('fish:cast', this.publicPlayer(id, a));
      } else if (a.state === 'waiting' && now >= a.biteAt) {
        a.baited = !isAmbient(id) && this.players.get(id)?.bait > 0; // umpan emas: pasti Langka ke atas
        this.bite(id, a, rollCatch(Math.random, this.luck(id), this.biome, a.baited));
      } else if (a.state === 'pulling' && now >= a.landAt) {
        this.land(id, a);
      }
    }
    this.camera.tick();
    const info = this.queueInfo();
    const lineText = `${info.total}|${info.queue.map(q => `${q.id}:${q.rod}:${q.champion}:${q.rank}:${q.name}`).join('|')}`;
    if (lineText !== this.lineText) {
      this.lineText = lineText;
      this.emit('fish:line', info);
    }
    for (const [id, w] of this.pending) {
      if (now - w.lastSeen > idleMs) { this.pending.delete(id); this.pendingDirty = true; }
    }
    if (this.pendingDirty) {
      this.pendingDirty = false;
      this.emit('fish:pending', this.pendingList());
    }
  }

  /** Umpan digigit. Hasilnya sudah diundi di sini supaya kamera sempat datang untuk ikan legenda. */
  bite(id, a, c) {
    a.state = 'pulling';
    a.catch = c;
    a.landAt = this.clock() + PULL_MS;
    this.emit('fish:bite', { id });
    if (!isAmbient(id) && ['legendary', 'mythic', 'divine', 'secret'].includes(c.rarity)) this.camera.request('legend', id);
  }

  land(id, a, c = a.catch || rollCatch(Math.random, this.luck(id), this.biome)) {
    a.catch = null;
    // Bot penghibur tidak membuka ikan Secret: papan itu hanya untuk tangkapan penonton
    while (isAmbient(id) && c.rarity === 'secret') c = rollCatch(Math.random, 1, this.biome);
    const p = this.players.get(id);
    const rankBefore = titleOf(p)?.rank || 0;
    if (a.baited) { p.bait--; a.baited = false; } // umpan baru habis setelah ikannya benar-benar terangkat
    p.fish += c.rarity === 'junk' ? 0 : 1;
    p.points += c.points;
    const newColl = !isAmbient(id) && !p.inventory[c.id] && FISH_IDS.has(c.id); // jenis ikan baru untuk pemain ini: koleksinya bertambah
    p.inventory[c.id] = (p.inventory[c.id] || 0) + 1;
    if (c.rarity !== 'junk' && (!p.best || c.points > p.best.points)) p.best = { id: c.id, name: c.name, weight: c.weight, points: c.points };
    p.updatedAt = this.clock();
    if (!isAmbient(id)) this.dirty = true;
    a.state = 'idle';
    a.readyAt = this.clock() + REST_MS;
    a.sessionFish = (a.sessionFish || 0) + 1;
    a.sessionPoints = (a.sessionPoints || 0) + c.points;
    const entry = { playerId: id, name: a.name, at: this.clock(), fish: c, newColl };
    this.log.push(entry);
    if (this.contest && c.rarity !== 'junk' && !(this.contest.best.get(id)?.weight >= c.weight)) {
      this.contest.best.set(id, { name: a.name, weight: c.weight, fish: c.name });
    }
    if (this.log.length > 30) this.log.shift();
    this.emit('fish:catch', { ...entry, player: this.publicPlayer(id, a) });
    const title = titleOf(p);
    // Title pertama (tangkapan pertama) tidak diumumkan supaya layar tidak penuh
    if (!isAmbient(id) && title && title.rank > rankBefore && title.rank > 1) this.emit('fish:title', { id, name: a.name, title });
    if (c.rarity === 'secret' && !this.found[c.id]) { // ikan rahasia terbuka untuk pertama kali (bot hanya sebagai contoh, tidak disimpan)
      if (id.startsWith('sim_')) this.emit('fish:secret', { list: this.secretInfo().map(x => (x.id === c.id ? { ...x, by: a.name } : x)), id: c.id, name: c.name, by: a.name });
      else {
        this.found[c.id] = { name: a.name, at: this.clock() };
        this.dirty = true;
        this.emit('fish:secret', { list: this.secretInfo(), id: c.id, name: c.name, by: a.name });
      }
    }
  }

  /** Ikan Secret map ini (tiga). `by` terisi kalau sudah pernah ada yang menangkapnya. */
  secretInfo() {
    return BIOMES[this.biome].fish.map(id => CATCHES.find(c => c.id === id)).filter(c => c?.rarity === 'secret')
      .map(fish => ({ id: fish.id, name: fish.name, by: this.found[fish.id]?.name || null }));
  }

  pendingList() {
    return [...this.pending]
      .sort((x, y) => y[1].likes - x[1].likes)
      .slice(0, 3)
      .map(([id, w]) => ({ name: w.name, likes: w.likes, need: this.joinNeed(id) }));
  }

  /** Daftar untuk halaman admin: yang di kolam, antre, dan sedang mengumpulkan like. */
  playerList() {
    const now = this.clock();
    const stateText = { idle: 'Siap melempar', waiting: 'Menunggu umpan', pulling: 'Menarik ikan' };
    const row = (id, a, where, extra) => {
      const p = this.players.get(id) || {};
      return { id, name: a.name, bot: id.startsWith('sim_'), where, rod: this.rodTier(id), casts: a.casts || 0, fish: p.fish || 0, points: p.points || 0, ...extra };
    };
    return [
      ...[...this.active].sort((x, y) => x[1].pond - y[1].pond || x[1].seat - y[1].seat).map(([id, a]) => row(id, a, 'kolam', {
        status: a.kick ? 'Akan keluar' : stateText[a.state] || a.state,
        seat: a.vip ? '⭐ Kursi VIP' : `Kolam ${a.pond + 1} · kursi ${a.seat + 1}`,
        minutes: Math.floor((now - a.seatedAt) / 60000), idle: Math.floor((now - a.lastSeen) / 60000), sessionFish: a.sessionFish || 0
      })),
      ...[...this.line].map(([id, a], i) => row(id, a, 'antre', { status: `Antre urutan ${i + 1}` })),
      ...[...this.pending].map(([id, w]) => row(id, w, 'join', { status: `Kumpul like ${w.likes}/${this.joinNeed(id)}`, casts: 0 }))
    ];
  }

  /** Keluarkan dari kolam (atau antrean) supaya harus antre lagi. Yang sedang menarik ikan keluar setelah ikannya mendarat. */
  kick(id) {
    const a = this.active.get(id);
    if (a) {
      if (a.state === 'idle') this.pushOut(id, a);
      else a.kick = true;
      return true;
    }
    const queued = this.line.get(id);
    if (queued) {
      this.done.set(id, queued.casts);
      this.line.delete(id);
      return true;
    }
    if (this.pending.delete(id)) { this.pendingDirty = true; return true; }
    return false;
  }

  pushOut(id, a) {
    this.done.set(id, a.casts);
    this.leave(id);
    this.fill();
  }

  /** Atur pancingan pemain simulasi (0 biasa, 1 fiber, 2 emas, 3 legendaris). */
  setRod(id, tier) {
    const p = this.players.get(id);
    if (!id.startsWith('sim_') || !p) return false;
    p.diamonds = this.rodDiamonds(tier);
    const a = this.active.get(id);
    if (a) this.emit('fish:update', this.publicPlayer(id, a));
    return true;
  }

  rodDiamonds(tier) {
    const { fiberDiamonds, goldDiamonds, legendDiamonds, dewaDiamonds } = this.settings;
    return [0, fiberDiamonds, goldDiamonds, legendDiamonds, dewaDiamonds][Math.max(0, Math.min(4, Math.floor(tier) || 0))];
  }

  leaderboard() {
    return [...this.players]
      .filter(([id, p]) => p.points > 0 && !id.startsWith('sim_'))
      .sort((x, y) => y[1].points - x[1].points)
      .slice(0, 5)
      .map(([id, p]) => ({ id, name: p.name, points: p.points, fish: p.fish, rod: this.rodTier(id), avatar: p.avatar || '', pet: this.pets.get(id) || '' }));
  }

  /** Peliharaan yang sedang jalan-jalan di depan podium (10 terbaru); tetap ada walau pemiliknya sudah pulang. */
  petList() {
    return [...this.pets].slice(-10).map(([id, kind]) => ({ id, kind, name: this.players.get(id)?.name || '' }));
  }

  snapshot() {
    return {
      pets: this.petList(),
      settings: this.publicSettings(),
      biome: this.mapInfo(),
      players: [...this.active].map(([id, a]) => this.publicPlayer(id, a)),
      pending: this.pendingList(),
      log: this.log.slice(-8),
      top: this.leaderboard(),
      secret: this.secretInfo(),
      topGifter: this.topGifter(),
      camera: this.camera.state(),
      line: this.queueInfo(),
      meter: this.meter()
    };
  }

  /** Data untuk disimpan. Pemain simulasi (id "sim_") tidak ikut tersimpan. */
  serialize() {
    return {
      settings: this.settings,
      key: this.key,
      layout: 6,
      biome: this.biome,
      mapCount: this.mapCount,
      mapTarget: this.mapTarget,
      found: this.found,
      players: Object.fromEntries([...this.players].filter(([id]) => !id.startsWith('sim_')))
    };
  }

  /** Hapus semua progres (pemain, poin, pancingan, antrean); aturan dan kunci overlay tetap. */
  resetAll() {
    for (const map of [this.active, this.line, this.done, this.pending, this.players, this.sharedAt, this.giftPool, this.pets]) map.clear();
    this.bossNext = null;
    this.log = [];
    this.rainCount = 0;
    this.rainUntil = 0;
    this.boss = null;
    this.bossAt = null;
    this.champion = null;
    this.biome = 0;
    this.mapCount = 0;
    this.found = {};
    this.mapTarget = this.auto.mapLikes || null;
    this.rainTarget = this.auto.rainLikes || null;
    this.contest = null;
    this.contestAt = null;
    this.sultanAt = null;
    this.lineText = '';
    this.meterText = '';
    this.dirty = true;
    this.pendingDirty = true;
    this.camera.reset();
    this.emit('fish:reset', { ...this.snapshot(), catches: catalog(this.biome) });
  }

  clearSimulated() {
    for (const map of [this.active, this.line, this.done, this.pending, this.sharedAt, this.giftPool, this.pets, this.players]) {
      for (const id of [...map.keys()]) {
        if (!id.startsWith('sim_')) continue;
        if (map === this.active) this.emit('fish:leave', { id, silent: true });
        map.delete(id);
      }
    }
    this.log = this.log.filter(e => !e.playerId.startsWith('sim_'));
    this.emit('fish:pets', this.petList());
    this.pendingDirty = true;
    // Like dari bot jangan terbawa ke permainan asli
    this.rainCount = 0;
    this.rainUntil = 0;
    this.bossAt = null;
    this.contest = null;
    this.contestAt = null;
    if (this.champion?.startsWith('sim_')) this.champion = null;
    this.bossNext = null;
    if (this.boss) { this.boss.damage.clear(); this.endBoss(false); }
    this.reseat();
  }
}

// Ambil identitas penonton dari data mentah TikTok
function tiktokUser(data) {
  const u = data?.user || {};
  const username = cleanText(u.displayId || '');
  const name = cleanText(u.nickname || username || 'Penonton');
  const id = String(u.id || username || name);
  const avatar = String(u.avatarThumb?.urlList?.[0] || '');
  return { id, name, username, avatar: avatar.startsWith('https://') ? avatar.slice(0, 400) : '' };
}

// Daftar tangkapan beserta rentang poinnya, untuk deretan berjalan di overlay
const catalog = (biome = 0) => BIOMES[biome].fish.map(id => CATCHES.find(c => c.id === id)).map(c => ({
  id: c.id, name: c.name, color: RARITIES[c.rarity].color, points: Math.round(RARITIES[c.rarity].points * BIOMES[biome].bonus)
}));

export function setupFishingGame(app, io, streamManager) {
  const saved = readJsonFile(FISHING_FILE, {});
  const games = new Map();   // username akun -> FishingGame
  const channels = new Map(); // username akun -> channel TikTok yang sedang dipakai

  const getGame = (owner) => {
    let game = games.get(owner);
    if (!game) {
      game = new FishingGame(saved[owner] || {}, (event, payload) => io.to(`fishing:${owner}`).emit(event, payload));
      games.set(owner, game);
      if (!saved[owner]) game.dirty = true; // simpan kunci overlay yang baru dibuat
    }
    return game;
  };

  const save = () => {
    let dirty = false;
    for (const [owner, game] of games) {
      if (!game.dirty) continue;
      saved[owner] = game.serialize();
      game.dirty = false;
      dirty = true;
    }
    if (dirty) writeJsonFile(FISHING_FILE, saved);
  };

  setInterval(() => { for (const game of games.values()) game.tick(); }, TICK_MS).unref();
  setInterval(save, SAVE_EVERY_MS).unref();
  process.on('exit', save); // aplikasi Electron ditutup lewat process.exit, bukan sinyal
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => { save(); process.exit(0); });
  }

  // ---------- Sambungan TikTok ----------
  const accountOf = (owner) => readJsonFile(USERS_FILE, {})[owner];
  const channelOf = (owner) => streamManager.parseTikTokInput(accountOf(owner)?.channels?.tiktok || '') || '';

  async function connect(owner, force = false) {
    const channel = channelOf(owner);
    const previous = channels.get(owner);
    const socketId = VIRTUAL_SOCKET_PREFIX + owner;
    if (previous && previous !== channel) {
      channels.delete(owner);
      await streamManager.unsubscribeTikTok(socketId, previous);
    }
    if (!channel) return;
    channels.set(owner, channel);
    const sessionId = getUserTikTokSessionId(accountOf(owner)) || process.env.TIKTOK_SESSION_ID || '';
    // "Socket" tiruan: cukup untuk menahan koneksi TikTok tetap hidup selama overlay game terbuka
    await streamManager.subscribeTikTok({ id: socketId, emit() {}, join() {}, leave() {} }, channel, force, sessionId, force);
  }

  async function disconnect(owner) {
    const channel = channels.get(owner);
    if (!channel) return;
    channels.delete(owner);
    await streamManager.unsubscribeTikTok(VIRTUAL_SOCKET_PREFIX + owner, channel, { graceMs: 60000 });
  }

  // ---------- Sambung ulang otomatis ----------
  // Percobaan bawaan berhenti setelah beberapa kali, dan sambungan bisa "terhubung" tanpa data masuk
  const lastData = new Map(); // channel -> kapan data terakhir masuk
  const retry = new Map();    // akun -> { tries, at }

  // Hitungan data dari TikTok dan catatan sambungan, untuk melacak "terhubung tapi like tidak masuk"
  const received = new Map(); // channel -> { like, chat, gift, follow, share }
  const logFile = path.join(path.dirname(FISHING_FILE), 'sambungan.log');
  const logged = new Map();   // channel -> baris terakhir yang dicatat
  const countsOf = (channel) => received.get(channel) || { like: 0, chat: 0, gift: 0, follow: 0, share: 0 };
  function logConnection() {
    for (const [owner, channel] of channels) {
      const pool = streamManager.tiktokPool.get(channel);
      const line = `@${channel} | ${pool?.status?.status || 'belum ada'} | ${pool?.status?.message || '-'} | ${JSON.stringify(countsOf(channel))} | overlay ${io.sockets.adapter.rooms.get(`fishing:${owner}`)?.size || 0}`;
      if (logged.get(channel) === line) continue;
      logged.set(channel, line);
      try {
        if (fs.existsSync(logFile) && fs.statSync(logFile).size > 200000) fs.renameSync(logFile, logFile + '.lama');
        fs.appendFileSync(logFile, `${new Date().toLocaleString('sv-SE')} ${line}\n`);
      } catch (e) { console.warn('[Fishing] Gagal menulis catatan sambungan:', e.message); }
    }
  }

  const statusText = (owner, pool) => {
    if (!pool?.status) return 'Belum tersambung (buka overlay game di OBS)';
    const fresh = Date.now() - (lastData.get(pool.channel) || 0) < 60000;
    if (pool.status.status === 'connected') return fresh ? 'Terhubung, data masuk ✓' : 'Tersambung, menunggu data dari TikTok…';
    return pool.status.message + (retry.get(owner)?.tries ? ' Menyambung ulang otomatis…' : '');
  };

  const watch = async () => {
    const now = Date.now();
    logConnection();
    for (const [owner, channel] of channels) {
      if (!io.sockets.adapter.rooms.get(`fishing:${owner}`)?.size) continue;
      const pool = streamManager.tiktokPool.get(channel);
      const state = pool?.status?.status;
      const r = retry.get(owner) || { tries: 0, at: now };
      retry.set(owner, r);
      if (state === 'connected' && now - (lastData.get(channel) || r.at) < 180000) {
        if (lastData.get(channel) > r.at) r.tries = 0;
        continue;
      }
      const wait = Math.min(60000 * 2 ** r.tries, 300000); // makin jarang selama masih gagal (mis. belum LIVE)
      if (now - r.at < wait) continue;
      r.tries++;
      r.at = now;
      try {
        await streamManager.unsubscribeTikTok(VIRTUAL_SOCKET_PREFIX + owner, channel);
        await connect(owner);
      } catch (e) { console.warn('[Fishing] Gagal menyambung ulang TikTok:', e.message); }
    }
  };
  setInterval(watch, 15000).unref();

  streamManager.onTikTokRaw((channel, type, data, extra) => {
    lastData.set(channel, Date.now());
    const counts = countsOf(channel);
    if (type in counts) counts[type] += type === 'like' ? Number(data?.count) || 1 : 1;
    received.set(channel, counts);
    for (const [owner, activeChannel] of channels) {
      if (activeChannel !== channel) continue;
      const game = getGame(owner);
      const msgId = data?.msgId || data?.common?.msgId;
      if (game.isDuplicate(msgId ? `${type}:${msgId}` : '')) continue;
      const user = tiktokUser(data);
      if (type === 'like') game.onLike(user, data.count || 1);
      else if (type === 'gift') game.onGift(user, extra?.diamonds);
      else if (type === 'follow') game.onFollow(user);
      else if (type === 'share') game.onShare(user);
      else game.onChat(user, data.content);
    }
  });

  io.on('connection', (socket) => {
    socket.on('fishing_watch', async (key, reply) => {
      if (typeof key !== 'string' || key.length < 16) return;
      const owner = OWNERS.find(o => getGame(o).key === key);
      if (!owner) return;
      socket.data.fishingOwner = owner;
      socket.join(`fishing:${owner}`);
      if (typeof reply === 'function') { const game = getGame(owner); reply({ ...game.snapshot(), catches: catalog(game.biome) }); }
      try { await connect(owner); } catch (e) { console.warn('[Fishing] Gagal menyambung TikTok:', e.message); }
    });
    socket.on('disconnect', async () => {
      const owner = socket.data.fishingOwner;
      if (owner && !io.sockets.adapter.rooms.get(`fishing:${owner}`)?.size) {
        try { await disconnect(owner); } catch (_) {}
      }
    });
  });

  // ---------- API ----------
  const ownerFromReq = (req) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    const name = String(user?.username || '').toLowerCase();
    return OWNERS.includes(name) ? name : '';
  };
  const router = express.Router();

  router.get('/access', (req, res) => res.json({ allowed: !!ownerFromReq(req) }));

  router.use((req, res, next) => {
    const owner = ownerFromReq(req);
    if (!owner) return res.status(403).json({ error: 'Menu ini hanya untuk akun pemilik game.' });
    req.owner = owner;
    next();
  });

  const status = (owner) => {
    const game = getGame(owner);
    const channel = channelOf(owner);
    const pool = streamManager.tiktokPool.get(channel);
    return {
      key: game.key,
      settings: game.settings,
      tiktok: channel,
      tiktokStatus: statusText(owner, pool),
      received: countsOf(channels.get(owner)),
      biome: game.mapInfo(),
      auto: game.settings.autoTarget && game.auto.joinLikes ? { ...game.publicSettings(), rainLikes: game.rainGoal(), bossLikes: game.limit('bossLikes'), mapLikes: game.mapGoal() } : null,
      overlays: io.sockets.adapter.rooms.get(`fishing:${owner}`)?.size || 0,
      active: game.active.size,
      ponds: game.occupiedPonds().length,
      waiting: game.pending.size,
      queued: game.line.size,
      players: game.players.size
    };
  };

  router.get('/catches', (req, res) => res.json(CATCHES.map(c => ({
    id: c.id, name: c.name, label: RARITIES[c.rarity].label, color: RARITIES[c.rarity].color, chance: RARITIES[c.rarity].weight,
    map: BIOMES.filter(b => b.fish.includes(c.id)).map(b => b.name).join(', ')
  }))));

  router.get('/config', (req, res) => { save(); res.json(status(req.owner)); });

  // Daftar pemain untuk halaman admin
  router.get('/players', (req, res) => {
    const game = getGame(req.owner);
    res.json({ players: game.playerList().slice(0, 300), botRod: game.botRod });
  });

  router.post('/kick', (req, res) => {
    const game = getGame(req.owner);
    if (!game.kick(String(req.body?.id || ''))) return res.status(404).json({ error: 'Pemain tidak ditemukan (mungkin sudah keluar).' });
    res.json({ ok: true });
  });

  router.post('/rod', (req, res) => {
    const game = getGame(req.owner);
    if (!game.setRod(String(req.body?.id || ''), Number(req.body?.rod))) return res.status(400).json({ error: 'Pancingan hanya bisa diatur untuk bot simulasi.' });
    res.json({ ok: true });
  });

  router.post('/config', (req, res) => {
    const game = getGame(req.owner);
    const { pondSize, maxPonds } = game.settings;
    game.settings = cleanSettings({ ...game.settings, ...(req.body || {}) });
    game.dirty = true;
    if (game.settings.pondSize !== pondSize || game.settings.maxPonds !== maxPonds) game.reseat();
    save();
    game.emit('fish:settings', game.publicSettings());
    res.json(status(req.owner));
  });

  router.post('/reconnect', async (req, res) => {
    if (!channelOf(req.owner)) return res.status(400).json({ error: 'Akun belum mengisi username TikTok.' });
    if (!io.sockets.adapter.rooms.get(`fishing:${req.owner}`)?.size) {
      return res.status(400).json({ error: 'Buka dulu overlay game (di OBS atau tombol "Buka overlay").' });
    }
    await connect(req.owner, true);
    res.json(status(req.owner));
  });

  // Reset semua progres; data lama disalin dulu ke folder cadangan supaya bisa dipulihkan
  router.post('/reset', (req, res) => {
    const game = getGame(req.owner);
    game.dirty = true;
    save();
    const backups = path.join(path.dirname(FISHING_FILE), 'cadangan');
    fs.mkdirSync(backups, { recursive: true });
    const backup = `sebelum-reset-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    fs.copyFileSync(FISHING_FILE, path.join(backups, backup));
    game.resetAll();
    save();
    res.json({ ...status(req.owner), backup });
  });

  // Simulasi untuk mencoba tanpa live
  router.post('/simulate', (req, res) => {
    const game = getGame(req.owner);
    const action = req.body?.action;
    const bot = (i) => ({ id: `sim_${i}`, name: botName(i), username: `sim_${i}` });
    const activeBots = [...game.active.keys()].filter(id => id.startsWith('sim_') && !isAmbient(id));
    const nextIndex = () => {
      let i = 1;
      while (game.active.has(`sim_${i}`) || game.line.has(`sim_${i}`) || game.pending.has(`sim_${i}`)) i++;
      return i;
    };
    // Bot baru: pancingannya menurut pilihan admin (acak = kebanyakan biasa, sedikit yang jago)
    const fresh = () => {
      const user = bot(nextIndex());
      if (!game.players.has(user.id)) game.profile(user).diamonds = game.rodDiamonds(pickRod(game.botRod));
      return user;
    };

    if (action === 'join') game.onLike(fresh(), game.limit('joinLikes'));
    else if (action === 'crowd') for (let n = 0; n < 12; n++) game.onLike(fresh(), game.limit('joinLikes'));
    else if (action === 'crowd100') for (let n = 0; n < 100; n++) game.onLike(fresh(), game.limit('joinLikes'));
    else if (action === 'saya') {
      const ids = [...activeBots, ...[...game.line.keys()].filter(id => id.startsWith('sim_'))].sort(() => Math.random() - 0.5).slice(0, 3);
      ids.forEach(id => game.onChat(bot(Number(id.slice(4))), '!saya'));
    }
    else if (action === 'gift') {
      // Naikkan satu tingkat untuk satu bot, dipilih dari kolam yang sedang tampil kalau ada
      const bots = [...game.active.keys()].filter(id => id.startsWith('sim_') && !isAmbient(id) && game.rodTier(id) < RODS.length - 1);
      const visible = bots.filter(id => game.active.get(id).pond === game.camera.shot?.pond);
      const pool = visible.length ? visible : bots;
      const id = pool[Math.floor(Math.random() * pool.length)];
      if (id) {
        const need = game.rodDiamonds(game.rodTier(id) + 1);
        game.onGift(bot(Number(id.slice(4))), need - game.players.get(id).diamonds);
      }
    }
    else if (action === 'rain') game.startRain();
    else if (action === 'follow') game.onFollow(fresh());
    else if (action === 'mapfill') game.advanceMap(Math.ceil((game.mapGoal() || 0) / 4));
    else if (action === 'mapnext') game.nextMap();
    else if (action === 'contest') {
      if (game.contest) game.endContest();
      else {
        if (!game.active.size) for (let n = 0; n < 12; n++) game.onLike(fresh(), game.limit('joinLikes'));
        game.startContest();
      }
    }
    else if (action === 'sultan') {
      if (!game.sultans().length) for (let n = 0; n < 3; n++) game.onGift(fresh(), 10 * (n + 1));
      game.showSultans();
    }
    else if (action === 'share') game.onShare(fresh());
    else if (['giftrain', 'giftboss', 'gifttreat', 'giftbait', 'giftcast', 'giftpet'].includes(action)) {
      const { rainDiamonds, bossDiamonds, treatDiamonds, baitDiamonds, petDiamonds } = game.settings;
      const amount = { giftrain: rainDiamonds, giftboss: bossDiamonds, gifttreat: treatDiamonds, giftbait: baitDiamonds, giftcast: 5, giftpet: petDiamonds }[action];
      const pick = action === 'giftpet' ? activeBots.find(id => !game.pets.has(id)) : activeBots[0]; // peliharaan: tiap tekan orangnya beda
      game.onGift(pick ? bot(Number(pick.slice(4))) : fresh(), amount);
    }
    else if (action === 'boss') {
      if (!game.active.size) for (let n = 0; n < 12; n++) game.onLike(fresh(), game.limit('joinLikes'));
      game.spawnBoss();
    }
    else if (action === 'board') game.emit('fish:board', game.leaderboard());
    else if (action === 'cut') {
      // Satu bot di barisan kirim gift dan maju 3 langkah
      const bots = [...game.line.keys()].slice(3, 20).filter(id => id.startsWith('sim_'));
      const id = bots[Math.floor(Math.random() * bots.length)];
      if (id) game.onGift(bot(Number(id.slice(4))), game.settings.stepDiamonds * 3);
    }
    else if (action === 'half') game.onLike(fresh(), Math.ceil(game.limit('joinLikes') / 2));
    else if (action === 'like') [...activeBots, ...[...game.line.keys()].filter(id => id.startsWith('sim_'))].forEach(id => game.onLike(bot(Number(id.slice(4))), game.limit('castLikes')));
    else if (action === 'catch') {
      // Paksa satu bot mendapat ikan tertentu (atau acak kelas langka ke atas) untuk mencoba tampilannya
      const rare = CATCHES.filter(c => BIOMES[game.biome].fish.includes(c.id) && ['rare', 'epic', 'legendary', 'mythic', 'divine', 'secret'].includes(c.rarity));
      const fish = CATCHES.find(c => c.id === req.body?.fish) || rare[Math.floor(Math.random() * rare.length)];
      if (!activeBots.length) game.onLike(fresh(), game.limit('joinLikes'));
      const bots = [...game.active.keys()].filter(id => id.startsWith('sim_') && !isAmbient(id));
      // Pilih bot di kolam yang sedang tampil supaya adegannya langsung terlihat
      const visible = bots.filter(id => game.active.get(id).pond === game.camera.shot?.pond);
      const pool = visible.length ? visible : bots;
      const id = pool[Math.floor(Math.random() * pool.length)];
      game.bite(id, game.active.get(id), makeCatch(fish));
    }
    else if (action === 'add') for (let n = 0; n < Math.max(1, Math.min(200, Math.floor(Number(req.body?.count)) || 1)); n++) game.onLike(fresh(), game.limit('joinLikes'));
    else if (action === 'botrod') game.botRod = req.body?.rod === 'acak' ? 'acak' : Math.max(0, Math.min(4, Math.floor(Number(req.body?.rod)) || 0));
    else if (action === 'clear') game.clearSimulated();
    else return res.status(400).json({ error: 'Aksi tidak dikenal.' });
    res.json(status(req.owner));
  });

  app.use('/api/fishing', router);
}
