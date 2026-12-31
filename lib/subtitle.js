import crypto from 'crypto';
import path from 'path';
import { readJsonFile, writeJsonFile, ADMIN_FILE, USERS_FILE } from './db.js';
import { checkAdminAuth, checkAdminPassword } from './adminAuth.js';
import { getClientIp, getUserFromReq, isRateLimited, recordFailedAttempt } from './security.js';

// Subtitle live. Suara diolah di browser pemilik akun; server hanya meneruskan teksnya ke overlay
// miliknya dan tidak menyimpannya. URL overlay cuma bisa membaca, tidak bisa mengirim.
// Pemilik = username, atau '' untuk subtitle uji coba di panel admin.
const FILE = path.join(path.dirname(ADMIN_FILE), 'subtitle.json');
const MAX_LENGTH = 2000;
const MAX_PER_SECOND = 30;
const RECHECK_MS = 30 * 1000;

const newId = () => `sub_${crypto.randomBytes(8).toString('hex')}`;
const readData = () => readJsonFile(FILE, {});
const getUser = username => {
  const users = readJsonFile(USERS_FILE, {});
  return Object.hasOwn(users, username) ? users[username] : null;
};

// Nilai dari luar dibatasi ke bentuk yang dikenal karena diteruskan ke overlay
function cleanStyle(input) {
  const s = input && typeof input === 'object' ? input : {};
  const number = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== '' && value !== null && value !== undefined
    ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;
  const pick = (value, list) => list.includes(value) ? value : list[0];
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  return {
    theme: /^[a-z]{3,12}$/.test(s.theme || '') ? s.theme : 'cinema',
    size: number(s.size, 50, 200, 100),
    color: color(s.color, '#ffffff'),
    accent: color(s.accent, '#000000'),
    position: pick(s.position, ['bottom', 'middle', 'top']),
    offset: number(s.offset, -60, 60, 0), // geser vertikal dalam % tinggi layar; positif = naik
    align: pick(s.align, ['left', 'center']),
    lines: number(s.lines, 1, 6, 2),
    stack: pick(s.stack, ['', 'down', 'up']), // satu kata per baris: kata baru di bawah / di atas
    hide: number(s.hide, 2, 15, 5),
    uppercase: s.uppercase === true,
    bg: number(s.bg, 0, 100, 60)
  };
}

// Data subtitle milik satu pemilik; dibuat saat pertama kali dipakai
export function getEntry(owner) {
  const data = readData();
  if (!owner) {
    if (!data.id) {
      data.id = newId();
      writeJsonFile(FILE, data);
    }
    return { id: data.id, style: cleanStyle(data.style) };
  }
  const user = getUser(owner);
  if (!user) return null;
  let entry = data.users?.[owner];
  // createdAt berbeda = akun lama sudah dihapus; pemakai username yang sama tidak boleh mewarisi URL-nya
  if (!entry || entry.createdAt !== user.createdAt) {
    entry = { id: newId(), createdAt: user.createdAt };
    data.users = { ...data.users, [owner]: entry };
    writeJsonFile(FILE, data);
  }
  return { id: entry.id, style: cleanStyle(entry.style) };
}

function saveStyle(owner, input) {
  const { id } = getEntry(owner);
  const data = readData();
  const style = cleanStyle(input);
  if (owner) data.users[owner].style = style;
  else data.style = style;
  writeJsonFile(FILE, data);
  return { id, style };
}

function ownerOfOverlay(id) {
  if (typeof id !== 'string' || !/^sub_[a-f0-9]{16}$/.test(id)) return null;
  const data = readData();
  if (id === data.id) return '';
  const found = Object.entries(data.users || {}).find(([, entry]) => entry.id === id);
  if (!found) return null;
  const [username, entry] = found;
  return getUser(username)?.createdAt === entry.createdAt ? username : null;
}

// Kunci khusus mikrofon: hanya bisa mengirim subtitle, tidak bisa membuka akun.
// Diturunkan dari password dan token akun, jadi ikut tidak berlaku saat salah satunya diganti.
function getMicKey(user) {
  const data = readData();
  if (!data.secret) {
    data.secret = crypto.randomBytes(32).toString('hex');
    writeJsonFile(FILE, data);
  }
  const hmac = crypto.createHmac('sha256', data.secret).update(`${user.username}:${user.password}:${user.token}`).digest('hex');
  return `mic.${user.username}.${hmac}`;
}

// Kunci pengirim -> pemiliknya. null berarti ditolak.
function ownerOfKey(key) {
  if (typeof key !== 'string' || !key || key.length > 300) return null;
  if (checkAdminPassword(key)) return '';
  if (key.startsWith('mic.')) {
    const user = getUser(key.split('.')[1]);
    return user && crypto.timingSafeEqual(
      crypto.createHash('sha256').update(key).digest(),
      crypto.createHash('sha256').update(getMicKey(user)).digest()
    ) ? user.username : null;
  }
  const users = readJsonFile(USERS_FILE, {});
  return Object.values(users).find(u => u.token === key)?.username ?? null;
}

// Pemilik kunci mikrofon subtitle (bukan password admin atau token akun). Dipakai juga oleh PNGTuber.
export function subtitleKeyOwner(key) {
  return typeof key === 'string' && key.startsWith('mic.') ? ownerOfKey(key) : null;
}

export function setupSubtitle(app, io) {
  const room = id => `subtitle:${id}`;

  // Rute yang sama untuk panel admin dan akun user; bedanya hanya cara mengenali pemiliknya
  function addRoutes(base, identify) {
    app.get(base, (req, res) => {
      const owner = identify(req);
      if (owner === null) return res.status(401).json({ error: 'Akses ditolak' });
      res.json(getEntry(owner));
    });

    app.post(`${base}/style`, (req, res) => {
      const owner = identify(req);
      if (owner === null) return res.status(401).json({ error: 'Akses ditolak' });
      const { id, style } = saveStyle(owner, req.body);
      io.to(room(id)).emit('subtitle_style', style);
      res.json({ style });
    });
  }

  const userOf = req => getUserFromReq(req, readJsonFile(USERS_FILE, {}));
  addRoutes('/api/admin/subtitle', req => checkAdminAuth(req) ? '' : null);
  addRoutes('/api/subtitle', req => userOf(req)?.username ?? null);

  app.post('/api/subtitle/key', (req, res) => {
    const user = userOf(req);
    if (!user) return res.status(401).json({ error: 'Akses ditolak' });
    res.json({ key: getMicKey(user), username: user.username });
  });

  // Satu halaman mikrofon per akun, supaya teks tidak dobel
  const senders = new Map();

  io.on('connection', (socket) => {
    let claim = null; // { owner, room, key, checkedAt }
    let windowStart = 0;
    let count = 0;

    socket.on('watch_subtitle', (id) => {
      const owner = ownerOfOverlay(id);
      if (owner === null) return;
      socket.join(room(id));
      socket.emit('subtitle_style', getEntry(owner).style);
    });

    const release = () => {
      if (!claim) return;
      if (senders.get(claim.owner) === socket) {
        senders.delete(claim.owner);
        io.to(claim.room).emit('subtitle_show', { clear: true });
      }
      claim = null;
    };

    socket.on('subtitle_start', (data, reply) => {
      if (typeof reply !== 'function') return;
      const limitKey = `subtitle_socket_${getClientIp(socket.request)}`;
      if (!isRateLimited(limitKey, 10).allowed) return reply({ ok: false });
      const owner = ownerOfKey(data?.key);
      if (owner === null) {
        recordFailedAttempt(limitKey, 10, 15 * 60 * 1000);
        return reply({ ok: false });
      }
      if (claim && claim.owner !== owner) release();
      const previous = senders.get(owner);
      if (previous && previous !== socket) previous.emit('subtitle_taken');
      senders.set(owner, socket);
      claim = { owner, room: room(getEntry(owner).id), key: data.key, checkedAt: Date.now() };
      reply({ ok: true });
    });

    // Cek bersama untuk semua kiriman: harus pemegang mik, tidak membanjiri, dan kuncinya masih berlaku
    const maySend = () => {
      if (!claim || senders.get(claim.owner) !== socket) return false;
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        count = 0;
      }
      if (++count > MAX_PER_SECOND) return false;
      // Password diganti atau akun dihapus selagi mengirim: hentikan
      if (now - claim.checkedAt > RECHECK_MS) {
        if (ownerOfKey(claim.key) !== claim.owner) {
          release();
          socket.emit('subtitle_denied');
          return false;
        }
        claim.checkedAt = now;
      }
      return true;
    };

    socket.on('subtitle_text', (data) => {
      if (typeof data?.done !== 'string' || typeof data?.live !== 'string' || !maySend()) return;
      // Dipotong dari belakang: awalan teks harus tetap agar halaman di overlay tidak bergeser
      io.to(claim.room).emit('subtitle_show', { done: data.done.slice(0, MAX_LENGTH), live: data.live.slice(0, MAX_LENGTH) });
    });

    // Terjemahan dikerjakan di browser pengirim; server hanya meneruskan hasilnya
    socket.on('subtitle_translation', (data) => {
      if (typeof data?.text !== 'string' || !maySend()) return;
      io.to(claim.room).emit('subtitle_show', { translation: data.text.slice(0, 500) });
    });

    socket.on('subtitle_stop', release);
    socket.on('disconnect', release);
  });
}
