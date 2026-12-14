// Game memancing TikTok LIVE. Server yang menghitung permainan; overlay OBS hanya menampilkan.
// Menu dan API-nya hanya untuk akun pemilik game (default: joo_nathan, bisa diubah lewat FISHING_OWNERS).
import crypto from 'crypto';
import path from 'path';
import express from 'express';
import { readJsonFile, writeJsonFile, USERS_FILE } from './db.js';
import { getUserFromReq, getUserTikTokSessionId } from './security.js';
import { rollCatch, makeCatch, CATCHES, RARITIES, RODS } from './fishingData.js';
import { CameraDirector } from './fishingCamera.js';

const FISHING_FILE = path.join(path.dirname(USERS_FILE), 'fishing.json');
const OWNERS = String(process.env.FISHING_OWNERS || 'joo_nathan')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

// [default, minimum, maksimum]
const SETTING_RULES = {
  joinLikes:   [500, 1, 100000],
  castLikes:   [50, 1, 10000],
  idleMinutes: [5, 1, 120],
  pondSize:    [24, 4, 30],
  maxPonds:    [1, 1, 100],
  turnMinutes: [2, 1, 60],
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
  legendDiamonds:   [500, 1, 1000000],
  boardMinutes:     [3, 0, 60],  // papan juara tampil tiap sekian menit; 0 = mati
  musicVolume:     [35, 0, 100],
  sfxVolume:       [60, 0, 100]
};
const TICK_MS = 500;
const BITE_MIN_MS = 4000;
const BITE_MAX_MS = 9000;
const PULL_MS = 2300;          // lama adegan menarik joran setelah umpan digigit
const REST_MS = 2600;          // jeda setelah mengangkat ikan sebelum melempar lagi
const SAVE_EVERY_MS = 5000;
const VIRTUAL_SOCKET_PREFIX = 'fishing:';

const cleanText = (v, max = 40) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);

export function cleanSettings(input = {}) {
  const out = {};
  for (const [key, [def, min, max]] of Object.entries(SETTING_RULES)) {
    const n = Math.round(Number(input[key]));
    out[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  }
  return out;
}

export class FishingGame {
  constructor({ settings = {}, key = '', players = {} } = {}, emit = () => {}, clock = () => Date.now()) {
    this.settings = cleanSettings(settings);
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

  /** Dudukkan antrean terdepan selama masih ada kursi. */
  fill() {
    for (const [id, a] of this.line) {
      const place = this.freeSeat();
      if (!place) return;
      this.line.delete(id);
      const { returning, ...angler } = a;
      // Waktu diam dihitung dari saat duduk, bukan dari aktivitas terakhir selama antre
      Object.assign(angler, place, { state: 'idle', sessionFish: 0, sessionPoints: 0, readyAt: this.clock() + 800, seatedAt: this.clock(), lastSeen: this.clock() });
      this.active.set(id, angler);
      this.emit('fish:join', { ...this.publicPlayer(id, angler), returning });
      this.camera.request('join', id);
    }
  }

  leave(id) {
    const a = this.active.get(id);
    this.active.delete(id);
    // Hasil selama duduk kali ini, untuk animasi pamitan
    this.emit('fish:leave', { id, fish: a?.sessionFish || 0, points: a?.sessionPoints || 0 });
  }

  /** Giliran habis hanya berlaku kalau ada yang antre; menunggu adegan memancing selesai dulu. */
  rotate(now) {
    if (!this.line.size) return;
    const turnMs = this.settings.turnMinutes * 60000;
    [...this.active]
      .filter(([, a]) => a.state === 'idle' && now - a.seatedAt >= turnMs)
      .sort((x, y) => x[1].seatedAt - y[1].seatedAt)
      .slice(0, this.line.size)
      .forEach(([id, a]) => {
        this.done.set(id, a.casts);
        this.leave(id);
      });
  }

  queueInfo() {
    const first = [...this.line].slice(0, 30); // yang digambar melingkari kolam di overlay
    return {
      total: this.line.size,
      next: first.slice(0, 3).map(([, a]) => a.name),
      queue: first.map(([id, a]) => ({ id, name: a.name, rod: this.rodTier(id) }))
    };
  }

  /** Perkiraan menit sampai urutan ke-`position` mendapat kursi. */
  waitMinutes(position) {
    const now = this.clock();
    const turnMs = this.settings.turnMinutes * 60000;
    const seats = this.settings.maxPonds * this.settings.pondSize;
    const free = [...this.active.values()].map(a => Math.max(now, a.seatedAt + turnMs));
    while (free.length < seats) free.push(now);
    free.sort((x, y) => x - y);
    const k = position - 1;
    return Math.max(1, Math.ceil((free[k % seats] + Math.floor(k / seats) * turnMs - now) / 60000));
  }

  announcePosition(id, rod = 0, steps = 0) {
    const a = this.line.get(id);
    const position = [...this.line.keys()].indexOf(id) + 1;
    this.emit('fish:position', { id, name: a.name, position, total: this.line.size, minutes: this.waitMinutes(position), rod, steps, tier: this.rodTier(id) });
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
    const seated = [...this.active].sort((x, y) => x[1].seatedAt - y[1].seatedAt);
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
    return p;
  }

  /** Tingkat pancingan 0..3 menurut total diamond penonton. */
  rodTier(id) {
    const d = this.players.get(id)?.diamonds || 0;
    const { fiberDiamonds, goldDiamonds, legendDiamonds } = this.settings;
    return d >= legendDiamonds ? 3 : d >= goldDiamonds ? 2 : d >= fiberDiamonds ? 1 : 0;
  }

  publicPlayer(id, a) {
    const p = this.players.get(id) || {};
    return { id, name: a.name, pond: a.pond, seat: a.seat, casts: a.casts, state: a.state, rod: this.rodTier(id), fish: p.fish || 0, points: p.points || 0 };
  }

  onLike(user, count = 1) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (!n) return;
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

  joinNeed(id) {
    return this.done.has(id) ? this.settings.requeueLikes : this.settings.joinLikes;
  }

  addCastLikes(id, a, n) {
    const { castLikes } = this.settings;
    a.likes += n;
    const gained = Math.floor(a.likes / castLikes);
    if (!gained) return;
    a.likes %= castLikes;
    a.casts += gained; // tanpa batas: yang membatasi adalah lama giliran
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
    this.dirty = true;
    const rod = this.rodTier(user.id);
    if (a && rod > before) {
      this.emit('fish:upgrade', this.publicPlayer(user.id, a));
      this.camera.request('upgrade', user.id, d);
    } else if (queued) {
      const steps = this.overtake(user.id, d);
      if (steps || rod > before) this.announcePosition(user.id, rod > before ? rod : 0, steps);
    }
  }

  onChat(user, text = '') {
    const a = this.active.get(user.id);
    if (a) a.lastSeen = this.clock();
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
    }
    // Yang sudah antre tidak dikeluarkan karena diam: tunggunya bisa lebih lama dari batas diam
    this.rotate(now);
    this.fill();
    for (const [id, a] of this.active) {
      if (a.state === 'idle' && a.casts > 0 && now >= a.readyAt) {
        a.casts--;
        a.state = 'waiting';
        a.biteAt = now + (BITE_MIN_MS + Math.random() * (BITE_MAX_MS - BITE_MIN_MS)) * RODS[this.rodTier(id)].speed;
        this.emit('fish:cast', this.publicPlayer(id, a));
      } else if (a.state === 'waiting' && now >= a.biteAt) {
        this.bite(id, a, rollCatch(Math.random, RODS[this.rodTier(id)].luck));
      } else if (a.state === 'pulling' && now >= a.landAt) {
        this.land(id, a);
      }
    }
    this.camera.tick();
    const info = this.queueInfo();
    const lineText = `${info.total}|${info.queue.map(q => `${q.id}:${q.rod}:${q.name}`).join('|')}`;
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
    if (c.rarity === 'legendary' || c.rarity === 'mythic') this.camera.request('legend', id);
  }

  land(id, a, c = a.catch || rollCatch(Math.random, RODS[this.rodTier(id)].luck)) {
    a.catch = null;
    const p = this.players.get(id);
    p.fish += c.rarity === 'junk' ? 0 : 1;
    p.points += c.points;
    p.inventory[c.id] = (p.inventory[c.id] || 0) + 1;
    if (c.rarity !== 'junk' && (!p.best || c.points > p.best.points)) p.best = { id: c.id, name: c.name, weight: c.weight, points: c.points };
    p.updatedAt = this.clock();
    this.dirty = true;
    a.state = 'idle';
    a.readyAt = this.clock() + REST_MS;
    a.sessionFish = (a.sessionFish || 0) + 1;
    a.sessionPoints = (a.sessionPoints || 0) + c.points;
    const entry = { playerId: id, name: a.name, at: this.clock(), fish: c };
    this.log.push(entry);
    if (this.log.length > 30) this.log.shift();
    this.emit('fish:catch', { ...entry, player: this.publicPlayer(id, a) });
  }

  pendingList() {
    return [...this.pending]
      .sort((x, y) => y[1].likes - x[1].likes)
      .slice(0, 3)
      .map(([id, w]) => ({ name: w.name, likes: w.likes, need: this.joinNeed(id) }));
  }

  leaderboard() {
    return [...this.players]
      .filter(([, p]) => p.points > 0)
      .sort((x, y) => y[1].points - x[1].points)
      .slice(0, 5)
      .map(([id, p]) => ({ id, name: p.name, points: p.points, fish: p.fish }));
  }

  snapshot() {
    return {
      settings: this.settings,
      players: [...this.active].map(([id, a]) => this.publicPlayer(id, a)),
      pending: this.pendingList(),
      log: this.log.slice(-8),
      top: this.leaderboard(),
      camera: this.camera.state(),
      line: this.queueInfo()
    };
  }

  /** Data untuk disimpan. Pemain simulasi (id "sim_") tidak ikut tersimpan. */
  serialize() {
    return {
      settings: this.settings,
      key: this.key,
      players: Object.fromEntries([...this.players].filter(([id]) => !id.startsWith('sim_')))
    };
  }

  clearSimulated() {
    for (const map of [this.active, this.line, this.done, this.pending, this.players]) {
      for (const id of [...map.keys()]) {
        if (!id.startsWith('sim_')) continue;
        if (map === this.active) this.emit('fish:leave', { id, silent: true });
        map.delete(id);
      }
    }
    this.log = this.log.filter(e => !e.playerId.startsWith('sim_'));
    this.pendingDirty = true;
    this.reseat();
  }
}

// Ambil identitas penonton dari data mentah TikTok
function tiktokUser(data) {
  const u = data?.user || {};
  const username = cleanText(u.displayId || '');
  const name = cleanText(u.nickname || username || 'Penonton');
  const id = String(u.id || username || name);
  return { id, name, username };
}

// Daftar tangkapan beserta rentang poinnya, untuk deretan berjalan di overlay
const catalog = () => CATCHES.map(c => ({
  id: c.id, name: c.name, color: RARITIES[c.rarity].color, points: RARITIES[c.rarity].points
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

  streamManager.onTikTokRaw((channel, type, data, extra) => {
    for (const [owner, activeChannel] of channels) {
      if (activeChannel !== channel) continue;
      const game = getGame(owner);
      const msgId = data?.msgId || data?.common?.msgId;
      if (game.isDuplicate(msgId ? `${type}:${msgId}` : '')) continue;
      const user = tiktokUser(data);
      if (type === 'like') game.onLike(user, data.count || 1);
      else if (type === 'gift') game.onGift(user, extra?.diamonds);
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
      if (typeof reply === 'function') reply({ ...getGame(owner).snapshot(), catches: catalog() });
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
      tiktokStatus: pool?.status?.message || 'Belum tersambung (buka overlay game di OBS)',
      overlays: io.sockets.adapter.rooms.get(`fishing:${owner}`)?.size || 0,
      active: game.active.size,
      ponds: game.occupiedPonds().length,
      waiting: game.pending.size,
      queued: game.line.size,
      players: game.players.size
    };
  };

  router.get('/catches', (req, res) => res.json(CATCHES.map(c => ({
    id: c.id, name: c.name, label: RARITIES[c.rarity].label, color: RARITIES[c.rarity].color, chance: RARITIES[c.rarity].weight
  }))));

  router.get('/config', (req, res) => { save(); res.json(status(req.owner)); });

  router.post('/config', (req, res) => {
    const game = getGame(req.owner);
    const { pondSize, maxPonds } = game.settings;
    game.settings = cleanSettings({ ...game.settings, ...(req.body || {}) });
    game.dirty = true;
    if (game.settings.pondSize !== pondSize || game.settings.maxPonds !== maxPonds) game.reseat();
    save();
    game.emit('fish:settings', game.settings);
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

  // Simulasi untuk mencoba tanpa live
  router.post('/simulate', (req, res) => {
    const game = getGame(req.owner);
    const action = req.body?.action;
    const names = ['Budi', 'Sari', 'Agus', 'Rina', 'Dewi', 'Joko', 'Putri', 'Andi', 'Wati', 'Bayu', 'Citra', 'Dimas'];
    const bot = (i) => ({ id: `sim_${i}`, name: `${names[i % names.length]}_${i}`, username: `sim_${i}` });
    const activeBots = [...game.active.keys()].filter(id => id.startsWith('sim_'));
    const nextIndex = () => {
      let i = 1;
      while (game.active.has(`sim_${i}`) || game.line.has(`sim_${i}`) || game.pending.has(`sim_${i}`)) i++;
      return i;
    };

    if (action === 'join') game.onLike(bot(nextIndex()), game.settings.joinLikes);
    else if (action === 'crowd') for (let n = 0; n < 12; n++) game.onLike(bot(nextIndex()), game.settings.joinLikes);
    else if (action === 'crowd100') for (let n = 0; n < 100; n++) game.onLike(bot(nextIndex()), game.settings.joinLikes);
    else if (action === 'saya') {
      const ids = [...activeBots, ...[...game.line.keys()].filter(id => id.startsWith('sim_'))].sort(() => Math.random() - 0.5).slice(0, 3);
      ids.forEach(id => game.onChat(bot(Number(id.slice(4))), '!saya'));
    }
    else if (action === 'gift') {
      // Naikkan satu tingkat untuk satu bot, dipilih dari kolam yang sedang tampil kalau ada
      const bots = [...game.active.keys()].filter(id => id.startsWith('sim_') && game.rodTier(id) < RODS.length - 1);
      const visible = bots.filter(id => game.active.get(id).pond === game.camera.shot?.pond);
      const pool = visible.length ? visible : bots;
      const id = pool[Math.floor(Math.random() * pool.length)];
      if (id) {
        const need = [game.settings.fiberDiamonds, game.settings.goldDiamonds, game.settings.legendDiamonds][game.rodTier(id)];
        game.onGift(bot(Number(id.slice(4))), need - game.players.get(id).diamonds);
      }
    }
    else if (action === 'board') game.emit('fish:board', game.leaderboard());
    else if (action === 'cut') {
      // Satu bot di barisan kirim gift dan maju 3 langkah
      const bots = [...game.line.keys()].slice(3, 20).filter(id => id.startsWith('sim_'));
      const id = bots[Math.floor(Math.random() * bots.length)];
      if (id) game.onGift(bot(Number(id.slice(4))), game.settings.stepDiamonds * 3);
    }
    else if (action === 'half') game.onLike(bot(nextIndex()), Math.ceil(game.settings.joinLikes / 2));
    else if (action === 'like') [...activeBots, ...[...game.line.keys()].filter(id => id.startsWith('sim_'))].forEach(id => game.onLike(bot(Number(id.slice(4))), game.settings.castLikes));
    else if (action === 'catch') {
      // Paksa satu bot mendapat ikan tertentu (atau acak kelas langka ke atas) untuk mencoba tampilannya
      const rare = CATCHES.filter(c => ['rare', 'epic', 'legendary', 'mythic'].includes(c.rarity));
      const fish = CATCHES.find(c => c.id === req.body?.fish) || rare[Math.floor(Math.random() * rare.length)];
      if (!activeBots.length) game.onLike(bot(nextIndex()), game.settings.joinLikes);
      const bots = [...game.active.keys()].filter(id => id.startsWith('sim_'));
      // Pilih bot di kolam yang sedang tampil supaya adegannya langsung terlihat
      const visible = bots.filter(id => game.active.get(id).pond === game.camera.shot?.pond);
      const pool = visible.length ? visible : bots;
      const id = pool[Math.floor(Math.random() * pool.length)];
      game.bite(id, game.active.get(id), makeCatch(fish));
    }
    else if (action === 'clear') game.clearSimulated();
    else return res.status(400).json({ error: 'Aksi tidak dikenal.' });
    res.json(status(req.owner));
  });

  app.use('/api/fishing', router);
}
