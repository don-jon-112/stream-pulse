// Aplikasi mandiri Shelter Meong: jendela kontrol + jendela game (untuk ditangkap OBS).
import { app, BrowserWindow, Menu, dialog, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.SHELTER_PORT) || 3778;
const GAME_TITLE = 'Shelter Meong - Game';
const ICON = path.join(here, 'app', 'icon.png');

let controlWindow = null;
let gameWindow = null;
let dataDir = '';
let baseUrl = '';

const webPreferences = { nodeIntegration: false, contextIsolation: true, spellcheck: false };

function openControl(token) {
  controlWindow = new BrowserWindow({
    width: 760,
    height: Math.min(900, screen.getPrimaryDisplay().workAreaSize.height - 40),
    minWidth: 520,
    title: 'Shelter Meong',
    icon: ICON,
    backgroundColor: '#1d1626',
    autoHideMenuBar: true,
    webPreferences
  });
  controlWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${baseUrl}/shelter-overlay?`)) openGame(url);
    else if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Menutup jendela kontrol menutup seluruh aplikasi
  controlWindow.on('closed', () => app.quit());
  controlWindow.loadURL(`${baseUrl}/kontrol#${token}`);
}

// Jendela vertikal 9:16 untuk ditangkap OBS / TikTok LIVE Studio lewat Window Capture
function openGame(url) {
  if (gameWindow && !gameWindow.isDestroyed()) {
    if (gameWindow.webContents.getURL() !== url) gameWindow.loadURL(url);
    gameWindow.show();
    gameWindow.focus();
    return;
  }
  // Setinggi mungkin di layar ini, supaya hasil tangkapan setajam mungkin
  const height = Math.min(screen.getPrimaryDisplay().workAreaSize.height - 40, 1920);
  gameWindow = new BrowserWindow({
    width: Math.round(height * 9 / 16),
    height,
    useContentSize: true,
    minimizable: false,            // jendela yang di-minimize tidak bisa ditangkap
    fullscreenable: false,
    backgroundColor: '#f6e7cf',
    title: GAME_TITLE,
    icon: ICON,
    autoHideMenuBar: true,
    webPreferences: { ...webPreferences, backgroundThrottling: false }
  });
  gameWindow.setAspectRatio(9 / 16);
  // Judul tetap, supaya OBS selalu menemukan jendela yang sama
  gameWindow.on('page-title-updated', (event) => event.preventDefault());
  gameWindow.on('closed', () => { gameWindow = null; });
  gameWindow.loadURL(url);
}

async function backup() {
  const source = path.join(dataDir, 'shelter.json');
  if (!fs.existsSync(source)) return 'Belum ada data untuk dicadangkan.';
  const { canceled, filePath } = await dialog.showSaveDialog(controlWindow, {
    title: 'Cadangkan data game',
    defaultPath: path.join(app.getPath('documents'), `shelter-cadangan-${new Date().toISOString().slice(0, 10)}.json`),
    filters: [{ name: 'Data game', extensions: ['json'] }]
  });
  if (canceled || !filePath) return '';
  fs.copyFileSync(source, filePath);
  return `Tersimpan di ${filePath}`;
}

async function restore() {
  const { canceled, filePaths } = await dialog.showOpenDialog(controlWindow, {
    title: 'Pulihkan data game (shelter.json)',
    defaultPath: path.join(dataDir, 'cadangan'),
    properties: ['openFile'],
    filters: [{ name: 'Data game', extensions: ['json'] }]
  });
  if (canceled || !filePaths[0]) return '';
  let players;
  try {
    players = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'))?.joo_nathan?.viewers;
  } catch (_) {}
  if (!players) return 'File itu bukan data Shelter Meong.';
  const { response } = await dialog.showMessageBox(controlWindow, {
    type: 'warning',
    buttons: ['Batal', 'Pulihkan'],
    cancelId: 0,
    defaultId: 0,
    message: `Ganti data sekarang dengan data berisi ${Object.keys(players).length} penonton?`,
    detail: 'Data sekarang dicadangkan dulu, lalu aplikasi dibuka ulang.'
  });
  if (response !== 1) return '';
  // Dipasang saat aplikasi dibuka lagi, supaya tidak tertimpa data yang masih di memori
  fs.copyFileSync(filePaths[0], path.join(dataDir, 'shelter.pulihkan.json'));
  app.relaunch();
  setTimeout(() => app.quit(), 500);
  return 'Membuka ulang aplikasi...';
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!controlWindow) return;
    if (controlWindow.isMinimized()) controlWindow.restore();
    controlWindow.focus();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    dataDir = path.join(app.getPath('userData'), 'data');
    try {
      const { token, warning, url } = await startServer({ dataDir, port: PORT, onBackup: backup, onRestore: restore });
      baseUrl = url;
      openControl(token);
      if (warning) dialog.showMessageBox(controlWindow, { type: 'warning', message: warning });
    } catch (e) {
      dialog.showErrorBox('Shelter Meong tidak bisa dibuka', e.code === 'EADDRINUSE' ? `Port ${PORT} sedang dipakai program lain.` : String(e.stack || e));
      app.quit();
    }
  });

  app.on('window-all-closed', () => app.quit());
}
