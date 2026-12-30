// Canvas: banyak URL browser source digabung jadi satu overlay OBS.
import express from 'express';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { readJsonFile, writeJsonFile, CANVAS_FILE, USERS_FILE, OVERLAYS_FILE } from '../lib/db.js';
import { getUserFromReq, checkRateLimit } from '../lib/security.js';
import { getEntry as getSubtitle } from '../lib/subtitle.js';
import { customOverlaysOf } from './custom.js';
import { pngtuberKeyOf } from './pngtuber.js';

// Dari situs sendiri hanya halaman overlay yang boleh masuk canvas, bukan halaman pengaturan akun.
// Pola yang sama dipakai di public/canvas-overlay.html.
const OWN_OVERLAY = /^\/(?!(canvas|in-game)-)([a-z-]+-)?overlay(\.html)?\/?$/i;
const MAX_ITEMS = 20;

const privateNets = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16]]) {
  privateNets.addSubnet(ip, bits);
}
privateNets.addAddress('::', 'ipv6');
privateNets.addAddress('::1', 'ipv6');
privateNets.addSubnet('fc00::', 7, 'ipv6');
privateNets.addSubnet('fe80::', 10, 'ipv6');

const isLocalHost = (host) => {
  const name = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (name === 'localhost' || name.endsWith('.localhost') || name.endsWith('.local')) return true;
  const family = net.isIP(name);
  return family ? privateNets.check(name, family === 6 ? 'ipv6' : 'ipv4') : false;
};

// Halaman StreamPulse sendiri selalu boleh (termasuk saat dijalankan di PC sendiri)
function cleanUrl(value, ownHost) {
  let url;
  try { url = new URL(String(value || '').trim()); } catch (_) { return { error: 'URL tidak valid' }; }
  if (url.host === ownHost && /^https?:$/.test(url.protocol)) {
    return OWN_OVERLAY.test(url.pathname) ? { url: url.href } : { error: 'Dari StreamPulse hanya halaman overlay yang bisa masuk canvas' };
  }
  if (url.protocol !== 'https:') return { error: 'Hanya URL https:// yang bisa masuk canvas' };
  if (isLocalHost(url.hostname)) return { error: 'URL localhost / jaringan lokal tidak didukung' };
  if (url.href.length > 2000) return { error: 'URL terlalu panjang' };
  return { url: url.href };
}

const num = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

function cleanItem(raw, ownHost) {
  const { url, error } = cleanUrl(raw?.url, ownHost);
  if (error) return null;
  return {
    id: /^[a-zA-Z0-9_-]{1,32}$/.test(raw.id) ? raw.id : crypto.randomBytes(6).toString('hex'),
    name: String(raw.name || '').trim().slice(0, 40) || new URL(url).hostname,
    url,
    x: num(raw.x, -4000, 8000, 0),
    y: num(raw.y, -4000, 8000, 0),
    w: num(raw.w, 20, 8000, 600),
    h: num(raw.h, 20, 8000, 400),
    visible: raw.visible !== false,
    locked: raw.locked === true,
    volume: num(raw.volume, 0, 100, 100),
    frame: ['ok', 'blocked', 'unknown'].includes(raw.frame) ? raw.frame : 'unknown'
  };
}

// Cek header yang membuat sebuah halaman menolak dimuat di dalam iframe
async function checkFrame(startUrl, ownOrigin) {
  let url = new URL(startUrl);
  if (url.origin === ownOrigin) return 'ok';
  for (let hop = 0; hop < 5; hop++) {
    if (url.protocol !== 'https:' || isLocalHost(url.hostname)) return 'unknown';
    const addresses = await dns.lookup(url.hostname, { all: true });
    if (addresses.some(a => privateNets.check(a.address, a.family === 6 ? 'ipv6' : 'ipv4'))) return 'unknown';
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    res.body?.cancel().catch(() => {});
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    const ancestors = (res.headers.get('content-security-policy') || '')
      .split(/[;,]/).map(d => d.trim().split(/\s+/)).find(d => d[0].toLowerCase() === 'frame-ancestors');
    // frame-ancestors mengalahkan X-Frame-Options
    if (ancestors) return ancestors.slice(1).some(s => s === '*' || s === 'https:' || s === ownOrigin) ? 'ok' : 'blocked';
    if (res.headers.get('x-frame-options')) return 'blocked';
    return res.ok ? 'ok' : 'unknown';
  }
  return 'unknown';
}

// Pilihan sekali klik di editor. URL sengaja tidak memuat token akun, karena isi canvas bisa dibaca
// siapa pun yang memegang URL canvas.
function presetsFor(username, spotlight) {
  const user = readJsonFile(USERS_FILE, {})[username];
  const overlays = readJsonFile(OVERLAYS_FILE, {});
  const channel = encodeURIComponent(String(user.channels?.tiktok || '').replace(/^@/, ''));
  const list = [];
  const add = (name, path, w, h) => list.push({ name, path, w, h });

  for (const id of user.overlayIds || []) {
    add(user.overlayIds.length > 1 ? `Chat: ${overlays[id]?.name || id}` : 'Chat', `/overlay?id=${id}`, 480, 760);
  }
  add('Spotlight', `/spotlight-overlay?id=${spotlight.forUser(username).id}`, 650, 250);
  add('Subtitle', `/subtitle-overlay?id=${getSubtitle(username).id}`, 1920, 1080);
  if (user.socialRotatorId) add('Rotator Sosmed', `/social-rotator-overlay?id=${user.socialRotatorId}`, 500, 140);
  if (channel) {
    const tiktok = (name, query, w, h) => add(name, `/tiktok-overlay?widget=${query}&channel=${channel}`, w, h);
    tiktok('Alert TikTok', 'alerts', 600, 400);
    tiktok('Top Gifter', 'top-gifter', 400, 500);
    tiktok('Top Likes', 'top-likes', 400, 500);
    tiktok('Toples Gift', 'gift-jar', 400, 500);
    tiktok('Hujan Like', 'like-waterfall', 400, 700);
    tiktok('Goal Like', 'goals&goal_type=like', 500, 160);
  }
  const pngKey = pngtuberKeyOf(username);
  if (pngKey) add('PNGTuber', `/pngtuber-overlay?key=${pngKey}`, 500, 500);
  for (const o of customOverlaysOf(username)) add(`Custom: ${o.name}`, `/custom-overlay?id=${o.id}`, o.width, o.height);
  return list;
}

export function createCanvasRouter(io, spotlight) {
  const router = express.Router();

  // Dua canvas per akun: horizontal (entri utama) dan vertikal (di dalamnya), masing-masing punya URL sendiri
  const modeOf = (req) => req.query.mode === 'vertical' ? 'vertical' : 'horizontal';
  const bare = ({ vertical, ...canvas }) => canvas; // kunci canvas satunya tidak ikut terkirim
  const blank = (width, height) => ({ key: crypto.randomBytes(16).toString('hex'), width, height, items: [] });

  const loadCanvas = (username, mode) => {
    const all = readJsonFile(CANVAS_FILE, {});
    let entry = all[username];
    if (!entry?.vertical) {
      entry = all[username] = { ...(entry || blank(1920, 1080)), vertical: blank(1080, 1920) };
      writeJsonFile(CANVAS_FILE, all);
    }
    return mode === 'vertical' ? entry.vertical : bare(entry);
  };

  const saveCanvas = (username, mode, canvas) => {
    loadCanvas(username, mode);
    const all = readJsonFile(CANVAS_FILE, {});
    all[username] = mode === 'vertical'
      ? { ...all[username], vertical: canvas }
      : { ...canvas, vertical: all[username].vertical };
    writeJsonFile(CANVAS_FILE, all);
    io.to(`canvas:${canvas.key}`).emit('canvas_update', canvas);
  };

  const requireCanvasUser = (req, res, next) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) return res.status(401).json({ error: 'Login diperlukan' });
    req.username = user.username;
    next();
  };

  const ownHost = (req) => req.get('host');

  // Publik: dibaca browser source OBS lewat kunci acak
  router.get('/canvas/view/:key', (req, res) => {
    const canvas = Object.values(readJsonFile(CANVAS_FILE, {}))
      .flatMap(entry => [bare(entry), entry.vertical])
      .find(c => c?.key === req.params.key);
    if (!canvas) return res.status(404).json({ error: 'Canvas tidak ditemukan' });
    res.json(canvas);
  });

  router.get('/canvas/presets', requireCanvasUser, (req, res) => res.json(presetsFor(req.username, spotlight)));

  router.get('/canvas', requireCanvasUser, (req, res) => res.json(loadCanvas(req.username, modeOf(req))));

  router.put('/canvas', requireCanvasUser, (req, res) => {
    const current = loadCanvas(req.username, modeOf(req));
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length > MAX_ITEMS) return res.status(400).json({ error: `Maksimal ${MAX_ITEMS} URL` });
    const cleaned = items.map(item => cleanItem(item, ownHost(req)));
    if (cleaned.includes(null)) return res.status(400).json({ error: 'Ada URL yang tidak didukung' });
    const canvas = {
      key: current.key,
      width: num(req.body.width, 100, 7680, current.width),
      height: num(req.body.height, 100, 7680, current.height),
      items: cleaned
    };
    saveCanvas(req.username, modeOf(req), canvas);
    res.json(canvas);
  });

  // Perubahan kecil dari dock, supaya tidak menimpa susunan yang sedang diedit di web
  router.post('/canvas/item/:id', requireCanvasUser, (req, res) => {
    const canvas = loadCanvas(req.username, modeOf(req));
    const item = canvas.items.find(i => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Item tidak ditemukan' });
    if (typeof req.body?.visible === 'boolean') item.visible = req.body.visible;
    if (req.body?.volume !== undefined) item.volume = num(req.body.volume, 0, 100, item.volume);
    saveCanvas(req.username, modeOf(req), canvas);
    res.json(canvas);
  });

  router.post('/canvas/reload/:id', requireCanvasUser, (req, res) => {
    io.to(`canvas:${loadCanvas(req.username, modeOf(req)).key}`).emit('canvas_reload', req.params.id);
    res.json({ success: true });
  });

  router.post('/canvas/check', requireCanvasUser, async (req, res) => {
    // Server ikut membuka URL yang dicek, jadi jumlahnya dibatasi
    if (!checkRateLimit(`canvas_check_${req.username}`, 20, 60 * 1000).allowed) return res.status(429).json({ error: 'Terlalu sering mengecek URL. Coba lagi sebentar.' });
    const { url, error } = cleanUrl(req.body?.url, ownHost(req));
    if (error) return res.status(400).json({ error });
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const ownOrigin = `${secure ? 'https' : 'http'}://${ownHost(req)}`;
    const frame = await checkFrame(url, ownOrigin).catch(() => 'unknown');
    res.json({ url, frame });
  });

  return router;
}
