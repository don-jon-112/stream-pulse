// Server lokal di dalam aplikasi: menyajikan game, menghitung permainan, dan menyambung TikTok.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';

const here = path.dirname(fileURLToPath(import.meta.url));
const OWNER = 'joo_nathan';
process.env.SHELTER_OWNERS = OWNER;
const KEEP_BACKUPS = 7;

/**
 * Amankan data sebelum game membacanya: pasang pulihan yang tertunda, sisihkan file rusak
 * (supaya tidak tertimpa data kosong), dan buat cadangan harian.
 */
function prepareData(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'shelter.json');
  const pending = path.join(dataDir, 'shelter.pulihkan.json');
  const backups = path.join(dataDir, 'cadangan');
  fs.mkdirSync(backups, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');

  if (fs.existsSync(pending)) {
    if (fs.existsSync(file)) fs.copyFileSync(file, path.join(backups, `sebelum-dipulihkan-${stamp}.json`));
    fs.renameSync(pending, file);
  }
  if (!fs.existsSync(file)) return '';
  try {
    JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    const broken = path.join(dataDir, `shelter.rusak-${stamp}.json`);
    fs.renameSync(file, broken);
    return `Data game tidak bisa dibaca dan disisihkan ke:\n${broken}\n\nPulihkan dari folder "cadangan" lewat tombol Pulihkan.`;
  }
  fs.copyFileSync(file, path.join(backups, `harian-${stamp.slice(0, 10)}.json`));
  const daily = fs.readdirSync(backups).filter(n => n.startsWith('harian-')).sort();
  for (const old of daily.slice(0, -KEEP_BACKUPS)) fs.rmSync(path.join(backups, old));
  return '';
}

export async function startServer({ dataDir, port, onBackup, onRestore }) {
  const warning = prepareData(dataDir);
  const token = crypto.randomBytes(24).toString('hex');
  process.env.SHELTER_DATA = dataDir;
  process.env.SHELTER_TOKEN = token;

  // Pengaturan penilai jawaban (Ollama lokal / kunci Anthropic) disimpan di folder data, dibaca sebelum game dimuat
  const judgeFile = path.join(dataDir, 'penilai.json');
  const readJudge = () => { try { return JSON.parse(fs.readFileSync(judgeFile, 'utf8')); } catch (_) { return {}; } };
  const judge = readJudge();
  if (judge.ollamaModel) process.env.SHELTER_OLLAMA_MODEL = String(judge.ollamaModel);
  if (judge.ollamaUrl) process.env.SHELTER_OLLAMA_URL = String(judge.ollamaUrl);
  if (judge.anthropicKey) process.env.ANTHROPIC_API_KEY = String(judge.anthropicKey);

  // Diimpor setelah lokasi data ditentukan
  const { readJsonFile, writeJsonFile, USERS_FILE } = await import('./app/lib/db.js');
  const { StreamManager } = await import('./app/lib/streamManager.js');
  const { setupShelterGame } = await import('./app/lib/shelterGame.js');

  const account = () => readJsonFile(USERS_FILE, {})[OWNER] || { username: OWNER, channels: {} };
  if (!fs.existsSync(USERS_FILE)) writeJsonFile(USERS_FILE, { [OWNER]: account() });

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);
  app.use(express.json({ limit: '20kb' }));

  app.get('/kontrol', (req, res) => res.sendFile(path.join(here, 'ui', 'control.html')));
  app.get('/shelter-overlay', (req, res) => res.sendFile(path.join(here, 'app', 'public', 'shelter-overlay.html')));
  app.use(express.static(path.join(here, 'app', 'public'), { index: false }));

  const onlyApp = (req, res, next) => (req.headers['x-user-token'] === token ? next() : res.status(403).json({ error: 'Ditolak.' }));

  app.post('/app/username', onlyApp, (req, res) => {
    const username = StreamManager.prototype.parseTikTokInput(String(req.body?.username || '')) || '';
    const user = account();
    user.channels = { ...user.channels, tiktok: username };
    writeJsonFile(USERS_FILE, { [OWNER]: user });
    res.json({ username });
  });
  app.get('/app/penilai', onlyApp, (req, res) => {
    const j = readJudge();
    res.json({ ollamaModel: j.ollamaModel || '', ollamaUrl: j.ollamaUrl || '', hasKey: !!j.anthropicKey });
  });
  app.post('/app/penilai', onlyApp, (req, res) => {
    const old = readJudge();
    const b = req.body || {};
    const next = {
      ollamaModel: String(b.ollamaModel || '').trim().slice(0, 80),
      ollamaUrl: String(b.ollamaUrl || '').trim().slice(0, 200),
      anthropicKey: b.clearKey ? '' : (String(b.anthropicKey || '').trim().slice(0, 300) || old.anthropicKey || '')
    };
    fs.writeFileSync(judgeFile, JSON.stringify(next, null, 2), 'utf8');
    res.json({ message: 'Tersimpan. Tutup lalu buka lagi aplikasi agar penilai baru dipakai.' });
  });
  app.post('/app/backup', onlyApp, async (req, res) => res.json({ message: await onBackup() }));
  app.post('/app/restore', onlyApp, async (req, res) => res.json({ message: await onRestore() }));

  // Hanya TikTok yang dipakai; bagian Twitch tidak perlu menghubungi internet
  StreamManager.prototype.initGlobalTwitchBadges = async () => {};
  setupShelterGame(app, io, new StreamManager(io));

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { token, warning, url: `http://localhost:${port}` };
}
