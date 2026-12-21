// Aplikasi mandiri Mancing Bareng: jendela kontrol + jendela game (untuk ditangkap OBS).
import { app, BrowserWindow, Menu, dialog, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.MANCING_PORT) || 3777;
const GAME_TITLE = 'Mancing Bareng - Game';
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
    title: 'Mancing Bareng',
    icon: ICON,
    backgroundColor: '#0f1726',
    autoHideMenuBar: true,
    webPreferences
  });
  controlWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${baseUrl}/fishing-overlay?`)) openGame(url);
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
  // Selalu 1080x1920 piksel asli (sama dengan layar siaran) supaya tidak buram saat diperbesar.
  // Di monitor mendatar bagian bawahnya menjorok ke luar layar, tetapi tetap ikut tertangkap.
  const scale = screen.getPrimaryDisplay().scaleFactor;
  const width = Math.round(1080 / scale), height = Math.round(1920 / scale);
  gameWindow = new BrowserWindow({
    width,
    height,
    useContentSize: true,
    minimizable: false,            // jendela yang di-minimize tidak bisa ditangkap
    fullscreenable: false,
    backgroundColor: '#0b1622',
    title: GAME_TITLE,
    icon: ICON,
    autoHideMenuBar: true,
    webPreferences: { ...webPreferences, backgroundThrottling: false }
  });
  gameWindow.setContentSize(width, height); // Windows memotong tinggi saat jendela dibuat; diatur ulang sesudahnya
  gameWindow.setPosition(Math.max(0, Math.round((screen.getPrimaryDisplay().workAreaSize.width - width) / 2)), 0); // bilah judul tetap terjangkau
  gameWindow.setAspectRatio(9 / 16);
  // Judul tetap, supaya OBS selalu menemukan jendela yang sama
  gameWindow.on('page-title-updated', (event) => event.preventDefault());
  gameWindow.on('closed', () => { gameWindow = null; });
  gameWindow.loadURL(url);
}

async function backup() {
  const source = path.join(dataDir, 'fishing.json');
  if (!fs.existsSync(source)) return 'Belum ada data untuk dicadangkan.';
  const { canceled, filePath } = await dialog.showSaveDialog(controlWindow, {
    title: 'Cadangkan data game',
    defaultPath: path.join(app.getPath('documents'), `mancing-cadangan-${new Date().toISOString().slice(0, 10)}.json`),
    filters: [{ name: 'Data game', extensions: ['json'] }]
  });
  if (canceled || !filePath) return '';
  fs.copyFileSync(source, filePath);
  return `Tersimpan di ${filePath}`;
}

async function restore() {
  const { canceled, filePaths } = await dialog.showOpenDialog(controlWindow, {
    title: 'Pulihkan data game (fishing.json)',
    defaultPath: path.join(dataDir, 'cadangan'),
    properties: ['openFile'],
    filters: [{ name: 'Data game', extensions: ['json'] }]
  });
  if (canceled || !filePaths[0]) return '';
  let players;
  try {
    players = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'))?.joo_nathan?.players;
  } catch (_) {}
  if (!players) return 'File itu bukan data game memancing.';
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
  fs.copyFileSync(filePaths[0], path.join(dataDir, 'fishing.pulihkan.json'));
  app.relaunch();
  setTimeout(() => app.quit(), 500);
  return 'Membuka ulang aplikasi...';
}

// Tanpa ini, jendela game yang tertutup jendela lain berhenti digambar dan tangkapannya jadi putih
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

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
      dialog.showErrorBox('Mancing Bareng tidak bisa dibuka', e.code === 'EADDRINUSE' ? `Port ${PORT} sedang dipakai program lain.` : String(e.stack || e));
      app.quit();
    }
  });

  app.on('window-all-closed', () => app.quit());
}
