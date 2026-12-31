import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { readJsonFile, writeJsonFile, USERS_FILE } from '../lib/db.js';
import { getUserFromReq } from '../lib/security.js';
import { subtitleKeyOwner } from '../lib/subtitle.js';

// PNGTuber: avatar gambar yang bergerak saat mic berbunyi. Suara diolah di browser pemilik akun;
// server hanya meneruskan status "bicara/diam" ke overlay miliknya.
const PNGTUBER_USERS = ['joo_nathan']; // fitur masih tertutup
const FILE = path.join(path.dirname(USERS_FILE), 'pngtuber.json');
const IMAGE_DIR = path.join(path.dirname(USERS_FILE), 'pngtuber');
const SLOTS = ['idle', 'talk', 'idleBlink', 'talkBlink'];
const MAX_AVATARS = 5;
const MAX_IMAGE = '500kb';

const newId = (prefix, bytes = 8) => `${prefix}_${crypto.randomBytes(bytes).toString('hex')}`;
const room = (key) => `png:${key}`;
const int = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== '' && value !== null
  ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;

// Jenis file ditentukan dari isinya, bukan dari nama atau header kiriman. SVG sengaja ditolak.
function imageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('latin1', 0, 4) === 'GIF8') return 'gif';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

function cleanSettings(input = {}, old = {}) {
  return {
    threshold: int(input.threshold, 1, 99, old.threshold ?? 35),
    hold: int(input.hold, 0, 1500, old.hold ?? 200),
    effect: ['bounce', 'shake', 'none'].includes(input.effect) ? input.effect : old.effect || 'bounce',
    dim: typeof input.dim === 'boolean' ? input.dim : old.dim ?? true,
    flip: typeof input.flip === 'boolean' ? input.flip : old.flip ?? false
  };
}

// Data milik akun yang sudah dihapus tidak diwariskan ke akun baru dengan username sama
function entryFor(username) {
  const user = readJsonFile(USERS_FILE, {})[username];
  if (!user) return null;
  const entry = readJsonFile(FILE, {})[username];
  return entry && entry.createdAt === user.createdAt ? entry : null;
}

function save(username, entry) {
  const all = readJsonFile(FILE, {});
  all[username] = entry;
  writeJsonFile(FILE, all);
}

function getOrCreate(username) {
  let entry = entryFor(username);
  if (!entry) {
    const avatar = { id: newId('av'), name: 'Avatar 1', images: {} };
    entry = {
      createdAt: readJsonFile(USERS_FILE, {})[username].createdAt,
      key: newId('png', 16),
      active: avatar.id,
      settings: cleanSettings(),
      avatars: [avatar]
    };
    save(username, entry);
  }
  // Kunci mini app hanya bisa mengirim status bicara, tidak bisa membuka atau mengubah akun
  if (!entry.micKey) {
    entry.micKey = newId('mic', 16);
    save(username, entry);
  }
  return entry;
}

function ownerOfMicKey(micKey) {
  if (typeof micKey !== 'string' || !/^mic_[a-f0-9]{32}$/.test(micKey)) return null;
  return Object.keys(readJsonFile(FILE, {}))
    .find((name) => PNGTUBER_USERS.includes(name) && entryFor(name)?.micKey === micKey) || null;
}

const findByKey = (key) => {
  if (typeof key !== 'string' || !/^png_[a-f0-9]{32}$/.test(key)) return null;
  for (const username of Object.keys(readJsonFile(FILE, {}))) {
    const entry = entryFor(username);
    if (entry?.key === key) return { owner: username, entry };
  }
  return null;
};

export const pngtuberOwnerOfKey = (key) => findByKey(key)?.owner || null;
export const pngtuberKeyOf = (username) => entryFor(username)?.key || null;

// Yang boleh dilihat overlay: hanya avatar yang sedang dipakai
const viewOf = (entry) => ({
  settings: entry.settings,
  images: (entry.avatars.find((a) => a.id === entry.active) || entry.avatars[0])?.images || {}
});

const removeImage = (url) => {
  const name = url?.split('/').pop();
  if (name) fs.rmSync(path.join(IMAGE_DIR, path.basename(name)), { force: true });
};

// Status bicara dikirim dari mini app (kunci mic), jendela Subtitle Live (kunci subtitle), atau
// halaman /pngtuber (login). Selama mini app atau jendela subtitle aktif, kiriman dari halaman
// /pngtuber diabaikan supaya dua mic tidak saling menimpa.
export function attachPngtuberSocket(io, socket) {
  socket.on('watch_pngtuber', (key) => {
    if (typeof key === 'string' && /^png_[a-f0-9]{32}$/.test(key)) socket.join(room(key));
  });
  socket.on('png_talk', (data, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const fromSubtitle = Boolean(data?.subKey);
    const fromApp = Boolean(data?.micKey) || fromSubtitle;
    let username = null;
    if (fromSubtitle) username = subtitleKeyOwner(data.subKey);
    else if (fromApp) username = ownerOfMicKey(data.micKey);
    else if (data?.userToken) username = Object.values(readJsonFile(USERS_FILE, {})).find((u) => u.token === data.userToken)?.username;
    const allowed = username && PNGTUBER_USERS.includes(username);
    // Akun yang belum pernah membuka PNGTuber Manager belum punya data; dibuatkan saat pertama dipakai
    const entry = allowed ? (fromSubtitle ? getOrCreate(username) : entryFor(username)) : null;
    const key = entry?.key;
    if (!key) return reply(false);
    if (fromSubtitle) {
      // Ikut menerima perubahan sensitivitas dari PNGTuber Manager
      socket.join(room(key));
      const ok = { ok: true, settings: entry.settings };
      // Jendela ini hanya boleh mengubah sensitivitas dan lama tahan
      if (data.settings) {
        entry.settings = cleanSettings({ threshold: data.settings.threshold, hold: data.settings.hold }, entry.settings);
        save(username, entry);
        io.to(room(key)).emit('png_config', viewOf(entry));
        return reply({ ok: true, settings: entry.settings });
      }
      if (data.probe === true) return reply(ok);
      if (data.stop === true) {
        socket.leave(`pngapp:${key}`);
        delete socket.data.pngKey;
        io.to(room(key)).emit('png_talk', false);
        return reply(ok);
      }
      socket.join(`pngapp:${key}`);
      socket.data.pngKey = key;
      io.to(room(key)).emit('png_talk', data.talking === true);
      return reply(ok);
    }
    if (fromApp) socket.join(`pngapp:${key}`);
    else if (io.sockets.adapter.rooms.get(`pngapp:${key}`)?.size) return reply(true);
    socket.data.pngKey = key;
    io.to(room(key)).emit('png_talk', data.talking === true);
    reply(true);
  });
  // Tab mic ditutup saat sedang bicara: mulut avatar jangan tertinggal terbuka
  socket.on('disconnect', () => {
    if (socket.data.pngKey) io.to(room(socket.data.pngKey)).emit('png_talk', false);
  });
}

export function createPngtuberRouter(io) {
  const router = express.Router();

  const requireOwner = (req, res, next) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) return res.status(401).json({ error: 'Login diperlukan' });
    if (!PNGTUBER_USERS.includes(user.username)) return res.status(403).json({ error: 'Fitur ini belum dibuka' });
    req.username = user.username;
    req.entry = getOrCreate(user.username);
    next();
  };
  const withAvatar = (req, res, next) => {
    req.avatar = req.entry.avatars.find((a) => a.id === req.params.id);
    if (!req.avatar) return res.status(404).json({ error: 'Avatar tidak ditemukan' });
    next();
  };
  // Setiap perubahan disimpan lalu langsung dikirim ke overlay yang terbuka
  const commit = (req, res) => {
    save(req.username, req.entry);
    io.to(room(req.entry.key)).emit('png_config', viewOf(req.entry));
    res.json(req.entry);
  };

  // Publik: dibaca browser source lewat kunci acak
  router.get('/pngtuber/view/:key', (req, res) => {
    const found = findByKey(req.params.key);
    if (!found) return res.status(404).json({ error: 'Overlay tidak ditemukan' });
    res.json(viewOf(found.entry));
  });
  router.get('/pngtuber/image/:file', (req, res) => {
    const file = path.basename(req.params.file);
    if (!/^img_[a-f0-9]{24}\.(png|gif|webp)$/.test(file)) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // nama file selalu baru
    res.sendFile(path.join(IMAGE_DIR, file), (error) => { if (error && !res.headersSent) res.status(404).end(); });
  });

  router.get('/pngtuber', requireOwner, (req, res) => res.json(req.entry));

  router.put('/pngtuber/settings', requireOwner, (req, res) => {
    req.entry.settings = cleanSettings(req.body, req.entry.settings);
    commit(req, res);
  });

  router.post('/pngtuber/avatars', requireOwner, (req, res) => {
    const { avatars } = req.entry;
    if (avatars.length >= MAX_AVATARS) return res.status(400).json({ error: `Maksimal ${MAX_AVATARS} avatar` });
    const avatar = { id: newId('av'), name: `Avatar ${avatars.length + 1}`, images: {} };
    avatars.push(avatar);
    req.entry.active = avatar.id;
    commit(req, res);
  });

  router.put('/pngtuber/avatars/:id', requireOwner, withAvatar, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    if (name) req.avatar.name = name;
    if (req.body?.active === true) req.entry.active = req.avatar.id;
    commit(req, res);
  });

  router.delete('/pngtuber/avatars/:id', requireOwner, withAvatar, (req, res) => {
    if (req.entry.avatars.length === 1) return res.status(400).json({ error: 'Minimal harus ada satu avatar' });
    Object.values(req.avatar.images).forEach(removeImage);
    req.entry.avatars = req.entry.avatars.filter((a) => a !== req.avatar);
    if (req.entry.active === req.avatar.id) req.entry.active = req.entry.avatars[0].id;
    commit(req, res);
  });

  const upload = express.raw({ type: ['image/png', 'image/gif', 'image/webp'], limit: MAX_IMAGE });
  router.put('/pngtuber/avatars/:id/images/:slot', requireOwner, withAvatar, upload, (req, res) => {
    if (!SLOTS.includes(req.params.slot)) return res.status(404).json({ error: 'Slot gambar tidak dikenal' });
    const type = imageType(req.body);
    if (!type) return res.status(400).json({ error: 'Gambar harus PNG, GIF, atau WEBP' });
    const file = `${newId('img', 12)}.${type}`;
    fs.mkdirSync(IMAGE_DIR, { recursive: true });
    fs.writeFileSync(path.join(IMAGE_DIR, file), req.body);
    removeImage(req.avatar.images[req.params.slot]);
    req.avatar.images[req.params.slot] = `/api/pngtuber/image/${file}`;
    commit(req, res);
  });

  router.delete('/pngtuber/avatars/:id/images/:slot', requireOwner, withAvatar, (req, res) => {
    if (!SLOTS.includes(req.params.slot)) return res.status(404).json({ error: 'Slot gambar tidak dikenal' });
    removeImage(req.avatar.images[req.params.slot]);
    delete req.avatar.images[req.params.slot];
    commit(req, res);
  });

  router.use('/pngtuber', (error, req, res, next) => {
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Gambar maksimal 500 KB' });
    next(error);
  });

  return router;
}
