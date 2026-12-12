import express from 'express';
import crypto from 'crypto';
import { readJsonFile, writeJsonFile, THEMES_FILE, OVERLAYS_FILE, USERS_FILE } from '../lib/db.js';
import { checkAdminAuth } from '../lib/adminAuth.js';
import { BASE_THEMES, readThemes } from '../lib/customThemes.js';

// Semua endpoint di sini khusus admin: isi tema berjalan sebagai kode di overlay user.
const router = express.Router();

router.use('/admin/themes', (req, res, next) => {
  if (!checkAdminAuth(req)) return res.status(401).json({ error: 'Akses ditolak' });
  next();
});

router.get('/admin/themes', (req, res) => {
  res.json(Object.entries(readThemes()).map(([id, t]) => ({ id, ...t })));
});

router.post('/admin/themes', (req, res) => {
  const body = req.body || {};
  const themes = readThemes();
  if (body.id && !themes[body.id]) return res.status(404).json({ error: 'Tema tidak ditemukan' });

  const name = String(body.name || '').trim().slice(0, 40);
  if (!name) return res.status(400).json({ error: 'Nama tema wajib diisi' });
  const base = BASE_THEMES.includes(body.base) ? body.base : 'simple';

  let css = String(body.css || '');
  let js = String(body.js || '');
  const importId = String(body.importOverlayId || '').trim();
  if (importId) {
    const source = readJsonFile(OVERLAYS_FILE, {})[importId];
    if (!source) return res.status(400).json({ error: `Overlay "${importId}" tidak ditemukan` });
    css = css.trim() ? css : String(source.customCss || '');
    js = js.trim() ? js : String(source.customJs || '');
  }
  if (js.trim()) {
    try { new Function('config', 'socket', js); }
    catch (e) { return res.status(400).json({ error: `JavaScript tidak valid: ${e.message}` }); }
  }

  const registered = new Map(Object.keys(readJsonFile(USERS_FILE, {})).map(u => [u.toLowerCase(), u]));
  const wanted = String(body.users || '').split(',').map(u => u.trim()).filter(Boolean);
  const unknown = wanted.filter(u => !registered.has(u.toLowerCase()));
  if (unknown.length) return res.status(400).json({ error: `Username tidak terdaftar: ${unknown.join(', ')}` });
  const users = [...new Set(wanted.map(u => registered.get(u.toLowerCase())))];

  const id = body.id || `custom-${crypto.randomBytes(4).toString('hex')}`;
  themes[id] = { name, base, css, js, users, updatedAt: Date.now() };
  writeJsonFile(THEMES_FILE, themes);
  res.json({ success: true, theme: { id, ...themes[id] } });
});

router.delete('/admin/themes/:id', (req, res) => {
  const themes = readThemes();
  if (!themes[req.params.id]) return res.status(404).json({ error: 'Tema tidak ditemukan' });
  delete themes[req.params.id];
  writeJsonFile(THEMES_FILE, themes);
  res.json({ success: true });
});

export default router;
