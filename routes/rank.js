// Overlay Rank: rank, RR/bintang/poin, menang-kalah, streak, dan death counter yang diisi streamer sendiri.
// Angkanya disimpan terpisah per game.
// Tiap akun punya satu data dan satu ID overlay acak; URL overlay cuma bisa membaca.
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { readJsonFile, writeJsonFile, USERS_FILE } from '../lib/db.js';
import { getUserFromReq } from '../lib/security.js';

const FILE = path.join(path.dirname(USERS_FILE), 'rank.json');
const MAX_UNDO = 20;
// Rank awal tiap game saat pertama kali dipilih
const GAMES = { valorant: 'Gold 1', mlbb: 'Epic V', hok: 'Gold', pubgm: 'Gold V', ff: 'Gold I', lain: '' };
const PER_GAME = ['rank', 'points', 'win', 'lose', 'streak', 'delta', 'deaths'];
const THEMES = ['gelap', 'neon', 'terang', 'polos'];

// Urutan rank Valorant untuk naik/turun otomatis tiap 100 RR. Immortal ke atas RR-nya tidak dibatasi.
const VALORANT = ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ascendant']
  .flatMap(tier => [1, 2, 3].map(n => `${tier} ${n}`)).concat('Immortal 1');

const room = id => `rank:${id}`;
const int = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== '' && value !== null && value !== undefined
  ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;
const text = (value, fallback) => typeof value === 'string' ? value.trim().slice(0, 30) : fallback;
const pick = (value, list, fallback) => list.includes(value) ? value : fallback;
const flag = (value, fallback) => typeof value === 'boolean' ? value : fallback;

const DEFAULT = {
  game: 'valorant', rank: 'Gold 1', nickname: '', points: 0, win: 0, lose: 0, streak: 0, delta: 0, deaths: 0, deathLabel: 'MATI', showDeaths: false,
  theme: 'gelap', layout: 'kartu', showRecord: true, showWinrate: true, showStreak: true, showDelta: true
};

function clean(input = {}, old = DEFAULT) {
  return {
    game: pick(input.game, Object.keys(GAMES), old.game),
    deaths: int(input.deaths, 0, 99999, old.deaths),
    deathLabel: text(input.deathLabel, old.deathLabel),
    showDeaths: flag(input.showDeaths, old.showDeaths),
    rank: text(input.rank, old.rank),
    nickname: text(input.nickname, old.nickname),
    points: int(input.points, 0, 100000, old.points),
    win: int(input.win, 0, 9999, old.win),
    lose: int(input.lose, 0, 9999, old.lose),
    streak: int(input.streak, -9999, 9999, old.streak),
    delta: int(input.delta, -100000, 100000, old.delta),
    theme: pick(input.theme, THEMES, old.theme),
    layout: pick(input.layout, ['kartu', 'baris'], old.layout),
    showRecord: flag(input.showRecord, old.showRecord),
    showWinrate: flag(input.showWinrate, old.showWinrate),
    showStreak: flag(input.showStreak, old.showStreak),
    showDelta: flag(input.showDelta, old.showDelta)
  };
}

// Menang/kalah: amount = RR, bintang, atau poin yang didapat/hilang (selalu positif)
export function applyResult(state, won, amount) {
  const next = { ...state };
  const change = (won ? 1 : -1) * amount;
  if (won) next.win++;
  else next.lose++;
  next.streak = won ? Math.max(0, state.streak) + 1 : Math.min(0, state.streak) - 1;
  next.delta += change;
  next.points = state.points + change;

  const step = state.game === 'valorant' ? VALORANT.findIndex(r => r.toLowerCase() === state.rank.toLowerCase()) : -1;
  const top = VALORANT.length - 1;
  if (step >= 0 && step < top && next.points >= 100) {
    next.rank = VALORANT[step + 1];
    next.points -= 100;
  } else if (step > 0 && step < top && next.points < 0) {
    next.rank = VALORANT[step - 1];
    next.points += 100;
  }
  next.points = Math.max(0, next.points);
  return next;
}

// Ganti game: angka game lama disimpan, angka game baru dikembalikan (atau mulai dari nol)
function switchGame(entry, game) {
  const { state } = entry;
  entry.games = { ...entry.games, [state.game]: Object.fromEntries(PER_GAME.map(key => [key, state[key]])) };
  const fresh = { rank: GAMES[game], points: 0, win: 0, lose: 0, streak: 0, delta: 0, deaths: 0 };
  entry.state = { ...state, game, ...(entry.games[game] || fresh) };
  entry.history = []; // "Batalkan" tidak boleh menarik angka dari game lain
}

// Data milik akun yang sudah dihapus tidak diwariskan ke akun baru dengan username sama
function getOrCreate(username) {
  const createdAt = readJsonFile(USERS_FILE, {})[username].createdAt;
  const all = readJsonFile(FILE, {});
  let entry = Object.hasOwn(all, username) ? all[username] : null;
  if (!entry || entry.createdAt !== createdAt) {
    entry = { id: `rnk_${crypto.randomBytes(8).toString('hex')}`, createdAt, state: { ...DEFAULT }, history: [] };
    save(username, entry);
  }
  return entry;
}

function save(username, entry) {
  const all = readJsonFile(FILE, {});
  all[username] = entry;
  writeJsonFile(FILE, all);
}

function findById(id) {
  if (typeof id !== 'string' || !/^rnk_[a-f0-9]{16}$/.test(id)) return null;
  const users = readJsonFile(USERS_FILE, {});
  const found = Object.entries(readJsonFile(FILE, {})).find(([, entry]) => entry.id === id);
  return found && users[found[0]]?.createdAt === found[1].createdAt ? found[1] : null;
}

export const rankIdOf = username => getOrCreate(username).id;

export function createRankRouter(io) {
  const router = express.Router();

  const requireUser = (req, res, next) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) return res.status(401).json({ error: 'Login diperlukan' });
    req.username = user.username;
    req.entry = getOrCreate(user.username);
    next();
  };
  const view = entry => ({ id: entry.id, state: entry.state, canUndo: entry.history.length > 0 });

  // Simpan keadaan lama untuk "Batalkan", lalu kirim yang baru ke overlay yang sedang terbuka
  const commit = (req, res, state) => {
    req.entry.history = [...req.entry.history, req.entry.state].slice(-MAX_UNDO);
    req.entry.state = state;
    publish(req, res);
  };
  const publish = (req, res) => {
    save(req.username, req.entry);
    io.to(room(req.entry.id)).emit('rank_update', req.entry.state);
    res.json(view(req.entry));
  };

  // Publik: dibaca browser source lewat ID acak
  router.get('/rank/view/:id', (req, res) => {
    const entry = findById(req.params.id);
    if (!entry) return res.status(404).json({ error: 'Overlay tidak ditemukan' });
    res.json(entry.state);
  });

  router.get('/rank', requireUser, (req, res) => res.json(view(req.entry)));

  // Pengaturan dan koreksi manual; tidak masuk riwayat "Batalkan"
  router.put('/rank', requireUser, (req, res) => {
    const game = req.body?.game;
    if (Object.hasOwn(GAMES, game) && game !== req.entry.state.game) switchGame(req.entry, game);
    req.entry.state = clean(req.body, req.entry.state);
    publish(req, res);
  });

  router.post('/rank/result', requireUser, (req, res) => {
    const { result } = req.body || {};
    if (result !== 'win' && result !== 'lose') return res.status(400).json({ error: 'Hasil harus win atau lose' });
    commit(req, res, applyResult(req.entry.state, result === 'win', int(req.body.amount, 0, 1000, 0)));
  });

  // Death counter: +1, -1, atau 0 untuk mengulang dari nol. Tidak masuk riwayat "Batalkan".
  router.post('/rank/death', requireUser, (req, res) => {
    const change = int(req.body?.change, -1, 1, 1);
    req.entry.state.deaths = change ? Math.min(99999, Math.max(0, req.entry.state.deaths + change)) : 0;
    publish(req, res);
  });

  // Sesi baru: skor, streak, kematian, dan perubahan poin dinolkan; rank dan poin tetap
  router.post('/rank/reset', requireUser, (req, res) => {
    commit(req, res, { ...req.entry.state, win: 0, lose: 0, streak: 0, delta: 0, deaths: 0 });
  });

  router.post('/rank/undo', requireUser, (req, res) => {
    const previous = req.entry.history.pop();
    if (!previous) return res.status(400).json({ error: 'Tidak ada yang bisa dibatalkan' });
    // Hanya hasil pertandingan yang dikembalikan; tema dan tampilan yang sekarang dipertahankan
    const { rank, points, win, lose, streak, delta } = previous;
    req.entry.state = { ...req.entry.state, rank, points, win, lose, streak, delta };
    publish(req, res);
  });

  return router;
}
