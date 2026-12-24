import crypto from 'crypto';
import { readJsonFile, writeJsonFile, SPOTLIGHT_FILE, USERS_FILE } from './db.js';

// Chat Spotlight per akun. Tiap akun punya ID overlay sendiri dan pin hanya dikirim ke overlay serta
// dock akun itu. URL lama tanpa ID hanya menampilkan pin akun LEGACY_OWNER.
const LEGACY_OWNER = 'joo_nathan';
const ID_PATTERN = /^spl_[a-f0-9]{16}$/;

const room = id => `spotlight:${id}`;
const readUsers = () => readJsonFile(USERS_FILE, {});

export function findUserByToken(token) {
  if (!token || typeof token !== 'string') return null;
  return Object.values(readUsers()).find(u => u.token === token) || null;
}

// ID milik akun; dibuat saat pertama kali dipakai
function idFor(username) {
  const users = readUsers();
  if (!Object.hasOwn(users, username)) return null;
  const data = readJsonFile(SPOTLIGHT_FILE, {});
  let entry = data[username];
  // createdAt berbeda = akun lama sudah dihapus; pemakai username yang sama tidak boleh mewarisi URL-nya
  if (!entry || entry.createdAt !== users[username].createdAt) {
    entry = data[username] = { id: `spl_${crypto.randomBytes(8).toString('hex')}`, createdAt: users[username].createdAt };
    writeJsonFile(SPOTLIGHT_FILE, data);
  }
  return entry.id;
}

export function createSpotlight(io) {
  const pins = new Map(); // id -> { data, timer }

  const current = id => pins.get(id)?.data ?? null;

  function clear(username) {
    const id = idFor(username);
    if (!id) return;
    clearTimeout(pins.get(id)?.timer);
    pins.delete(id);
    io.to(room(id)).emit('spotlight_clear');
  }

  function set(username, data) {
    const id = idFor(username);
    if (!id) return;
    clearTimeout(pins.get(id)?.timer);
    const seconds = parseInt(data?.duration, 10) || 0;
    pins.set(id, { data, timer: seconds > 0 ? setTimeout(() => clear(username), seconds * 1000) : null });
    io.to(room(id)).emit('spotlight_chat', data);
  }

  const forUser = username => {
    const id = idFor(username);
    return id ? { id, spotlight: current(id) } : null;
  };

  // Untuk overlay: ID harus ada bentuknya, tanpa ID berarti URL lama
  function watch(socket, id) {
    const target = id ? (ID_PATTERN.test(id) ? id : null) : idFor(LEGACY_OWNER);
    if (!target) return null;
    socket.join(room(target));
    return target;
  }

  io.on('connection', (socket) => {
    socket.on('watch_spotlight', (id) => {
      const target = watch(socket, typeof id === 'string' ? id : '');
      if (!target) return;
      const data = current(target);
      if (data) socket.emit('spotlight_active', data);
      else socket.emit('spotlight_clear'); // setelah sambung ulang, jangan biarkan pin basi
    });

    // Halaman overlay versi lama yang masih terbuka di OBS hanya mengirim get_spotlight
    socket.on('get_spotlight', (callback) => {
      if (typeof callback !== 'function') return;
      const target = watch(socket, '');
      callback(target ? current(target) : null);
    });

    // Dock: butuh token akun, dibalas dengan ID overlay dan pin yang sedang tampil
    socket.on('watch_spotlight_owner', (data, callback) => {
      const user = findUserByToken(data?.userToken);
      const own = user && forUser(user.username);
      if (!own) return;
      socket.join(room(own.id));
      if (typeof callback === 'function') callback(own);
    });

    // Token hanya untuk mengenali pemilik, tidak ikut disiarkan
    socket.on('spotlight_chat', (data) => {
      const user = findUserByToken(data?.userToken);
      if (!user) return;
      const { userToken, ...safeData } = data;
      set(user.username, safeData);
    });

    socket.on('spotlight_clear', (data) => {
      const user = findUserByToken(data?.userToken);
      if (user) clear(user.username);
    });
  });

  return { set, clear, current, forUser };
}
