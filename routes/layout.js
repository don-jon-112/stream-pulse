import express from 'express';
import crypto from 'crypto';
import { readJsonFile, writeJsonFile, LAYOUT_FILE, USERS_FILE } from '../lib/db.js';
import { getUserFromReq } from '../lib/security.js';

// Overlay Gabungan: widget StreamPulse dalam satu halaman. Layout hanya menyimpan letak widget dan
// ID profilnya (ref); tema dan isi tetap diatur di halaman masing-masing overlay.
const LAYOUT_USERS = ['joo_nathan']; // fitur masih tertutup
export const STAGE = { width: 1920, height: 1080 };

const DEFAULTS = [
  { type: 'chat', x: 24, y: 300, w: 480, h: 756, z: 1 },
  { type: 'subtitle', x: 520, y: 820, w: 880, h: 240, z: 2 },
  { type: 'rotator', x: 1416, y: 940, w: 480, h: 116, z: 3 },
  { type: 'spotlight', x: 635, y: 32, w: 650, h: 250, z: 4 }
];

const int = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== '' && value !== null
  ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;

// Selalu menghasilkan tepat satu entri per jenis widget, dengan nilai yang masuk akal
function cleanWidgets(input, previous) {
  const find = (list, type) => Array.isArray(list) ? list.find(w => w?.type === type) : null;
  return DEFAULTS.map(base => {
    const old = { visible: true, locked: false, ref: '', ...base, ...find(previous, base.type) };
    const next = { ...old, ...find(input, base.type) };
    return {
      type: base.type,
      x: int(next.x, -STAGE.width, STAGE.width, old.x),
      y: int(next.y, -STAGE.height, STAGE.height, old.y),
      w: int(next.w, 40, STAGE.width, old.w),
      h: int(next.h, 40, STAGE.height, old.h),
      z: int(next.z, 0, 100, old.z),
      visible: next.visible !== false,
      locked: next.locked === true,
      ref: /^[a-zA-Z0-9_-]{0,64}$/.test(next.ref || '') ? next.ref || '' : old.ref
    };
  });
}

export function createLayoutRouter(io) {
  const router = express.Router();
  const publicLayout = entry => ({ ...STAGE, widgets: entry.widgets });

  // Dibuat saat pertama kali dipakai; createdAt berbeda berarti akun lama sudah dihapus
  const load = (user) => {
    const all = readJsonFile(LAYOUT_FILE, {});
    let entry = all[user.username];
    if (!entry || entry.createdAt !== user.createdAt) {
      entry = all[user.username] = { key: crypto.randomBytes(16).toString('hex'), createdAt: user.createdAt, widgets: cleanWidgets() };
      writeJsonFile(LAYOUT_FILE, all);
    }
    return entry;
  };

  const requireOwner = (req, res) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) { res.status(401).json({ error: 'Login diperlukan' }); return null; }
    if (!LAYOUT_USERS.includes(user.username)) { res.status(403).json({ error: 'Fitur ini belum dibuka' }); return null; }
    return user;
  };

  // Dipakai halaman overlay di OBS: hanya membaca, dikenali dari kunci acak
  router.get('/layout/view/:key', (req, res) => {
    const entry = Object.values(readJsonFile(LAYOUT_FILE, {})).find(e => e.key === req.params.key);
    if (!entry) return res.status(404).json({ error: 'Layout tidak ditemukan' });
    res.json(publicLayout(entry));
  });

  router.get('/layout', (req, res) => {
    const user = requireOwner(req, res);
    if (!user) return;
    const entry = load(user);
    res.json({ key: entry.key, ...publicLayout(entry) });
  });

  router.put('/layout', (req, res) => {
    const user = requireOwner(req, res);
    if (!user) return;
    load(user);
    const all = readJsonFile(LAYOUT_FILE, {});
    const entry = all[user.username];
    entry.widgets = cleanWidgets(req.body?.widgets, entry.widgets);
    writeJsonFile(LAYOUT_FILE, all);
    io.to(`layout:${entry.key}`).emit('layout_update', publicLayout(entry));
    res.json({ key: entry.key, ...publicLayout(entry) });
  });

  return router;
}
