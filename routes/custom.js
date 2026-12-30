import express from 'express';
import crypto from 'crypto';
import { readJsonFile, writeJsonFile, CUSTOM_FILE, USERS_FILE } from '../lib/db.js';
import { getUserFromReq } from '../lib/security.js';

// Custom Overlay: HTML/CSS/JS buatan sendiri yang muncul saat ada event. Kode hanya bisa diubah
// pemiliknya dan di overlay dijalankan dalam iframe terisolasi (tanpa akses ke data akun).
const MAX_OVERLAYS = 5;
const MAX_CODE = 20000;

const int = (value, min, max, fallback) => Number.isFinite(Number(value)) && value !== '' && value !== null
  ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback;
const text = (value, fallback, limit) => typeof value === 'string' ? value.slice(0, limit) : fallback;

function clean(input = {}, old = {}) {
  const triggers = Array.isArray(input.triggers)
    ? input.triggers.filter(t => /^(always|(twitch|youtube|tiktok):[a-z_]{3,20})$/.test(t)).slice(0, 30)
    : old.triggers || [];
  return {
    id: old.id,
    name: text(input.name, old.name, 60)?.trim() || 'Overlay baru',
    width: int(input.width, 50, 1920, old.width || 800),
    height: int(input.height, 50, 1920, old.height || 300),
    duration: int(input.duration, 1, 120, old.duration || 8),
    volume: int(input.volume, 0, 100, old.volume ?? 100),
    minValue: int(input.minValue, 0, 1000000000, old.minValue || 0),
    triggers,
    html: text(input.html, old.html || '', MAX_CODE),
    css: text(input.css, old.css || '', MAX_CODE),
    js: text(input.js, old.js || '', MAX_CODE),
    updatedAt: Date.now()
  };
}

// Entri milik akun yang sudah dihapus tidak diwariskan ke akun baru dengan username sama
function listFor(username) {
  const user = readJsonFile(USERS_FILE, {})[username];
  const entry = readJsonFile(CUSTOM_FILE, {})[username];
  return user && entry && entry.createdAt === user.createdAt ? entry.overlays : [];
}

function saveFor(username, overlays) {
  const all = readJsonFile(CUSTOM_FILE, {});
  all[username] = { createdAt: readJsonFile(USERS_FILE, {})[username].createdAt, overlays };
  writeJsonFile(CUSTOM_FILE, all);
}

export const customOverlaysOf = listFor;

export function findCustomOverlay(id) {
  if (typeof id !== 'string' || !/^cst_[a-f0-9]{16}$/.test(id)) return null;
  // Kedua berkas dibaca sekali saja, bukan sekali untuk tiap akun
  const users = readJsonFile(USERS_FILE, {});
  for (const [username, entry] of Object.entries(readJsonFile(CUSTOM_FILE, {}))) {
    if (!users[username] || entry.createdAt !== users[username].createdAt) continue;
    const overlay = entry.overlays.find(o => o.id === id);
    if (overlay) return { owner: username, overlay };
  }
  return null;
}

export function createCustomRouter(io) {
  const router = express.Router();
  const room = id => `custom:${id}`;

  const requireOwner = (req, res, next) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) return res.status(401).json({ error: 'Login diperlukan' });
    req.username = user.username;
    next();
  };

  // Publik: dibaca browser source lewat ID acak
  router.get('/custom/view/:id', (req, res) => {
    const found = findCustomOverlay(req.params.id);
    if (!found) return res.status(404).json({ error: 'Overlay tidak ditemukan' });
    res.json(found.overlay);
  });

  router.get('/custom', requireOwner, (req, res) => res.json(listFor(req.username)));

  router.post('/custom', requireOwner, (req, res) => {
    const overlays = listFor(req.username);
    if (overlays.length >= MAX_OVERLAYS) return res.status(400).json({ error: `Maksimal ${MAX_OVERLAYS} overlay` });
    const overlay = clean(req.body, { id: `cst_${crypto.randomBytes(8).toString('hex')}` });
    saveFor(req.username, [...overlays, overlay]);
    res.json(overlay);
  });

  // Semua rute di bawah hanya untuk overlay milik sendiri
  const own = (req, res, next) => {
    req.overlays = listFor(req.username);
    req.index = req.overlays.findIndex(o => o.id === req.params.id);
    if (req.index < 0) return res.status(404).json({ error: 'Overlay tidak ditemukan' });
    next();
  };

  router.put('/custom/:id', requireOwner, own, (req, res) => {
    const overlay = req.overlays[req.index] = clean(req.body, req.overlays[req.index]);
    saveFor(req.username, req.overlays);
    io.to(room(overlay.id)).emit('custom_update', overlay);
    res.json(overlay);
  });

  router.delete('/custom/:id', requireOwner, own, (req, res) => {
    req.overlays.splice(req.index, 1);
    saveFor(req.username, req.overlays);
    io.to(room(req.params.id)).emit('custom_update', null);
    res.json({ success: true });
  });

  // Tes langsung ke overlay yang sedang terbuka di OBS
  router.post('/custom/:id/test', requireOwner, own, (req, res) => {
    const data = {};
    for (const [key, value] of Object.entries(req.body?.data || {}).slice(0, 30)) {
      if (/^[a-zA-Z]{1,20}$/.test(key)) data[key] = String(value).slice(0, 500);
    }
    io.to(room(req.params.id)).emit('custom_test', data);
    res.json({ success: true });
  });

  return router;
}
