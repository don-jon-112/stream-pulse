import { app, BrowserWindow, Tray, Menu, nativeImage, shell, ipcMain, globalShortcut, screen } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Start the Express & Socket.io backend server
import '../server.js';

// === Chromium & V8 Low-Memory Optimization Switches ===
// Batasi V8 Heap agar agresif membersihkan memori dan tidak menahan RAM ratusan MB
app.commandLine.appendSwitch('js-flags', '--expose-gc --max-old-space-size=64');

// Nonaktifkan proses renderer cadangan Chromium (menghemat 40-60MB RAM)
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,CalculateNativeWinOcclusion,InterestFeedContentSuggestions');
app.commandLine.appendSwitch('renderer-process-limit', '2');

// Matikan modul-modul Chromium yang tidak dipakai
app.commandLine.appendSwitch('disable-breakpad');                  // Crash reporter
app.commandLine.appendSwitch('disable-component-update');          // Updater internal
app.commandLine.appendSwitch('disable-print-preview');             // Modul print
app.commandLine.appendSwitch('disable-speech-api');                // Speech recognition
app.commandLine.appendSwitch('disable-background-networking');     // Background network sync
app.commandLine.appendSwitch('disable-sync');                      // Chrome sync
app.commandLine.appendSwitch('disable-domain-reliability');        // Telemetry
app.commandLine.appendSwitch('disable-client-side-phishing-detection');
app.commandLine.appendSwitch('disable-default-apps');
app.commandLine.appendSwitch('no-default-browser-check');
app.commandLine.appendSwitch('disable-dev-shm-usage');

// Nonaktifkan audio hardware sepenuhnya (Mode Hening)
app.commandLine.appendSwitch('mute-audio');

let mainWindow = null;
let overlayWindow = null;
let gameWindow = null;
const GAME_TITLE = 'Mancing Bareng - Game';
let isOverlayLocked = false;
let tray = null;
let isQuitting = false;

const PORT = process.env.PORT || 3000;
const APP_URL = `http://localhost:${PORT}`;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'public', 'icons', 'icon-512.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 420,
    minHeight: 600,
    backgroundColor: '#06080d',
    title: 'StreamPulse MultiChat - Livestream Monitor',
    icon: iconPath,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,             // Nonaktifkan kamus spellcheck (menghemat 30-50MB RAM!)
      devTools: false,
      backgroundThrottling: true,     // Turunkan penggunaan CPU/RAM saat window diminimize
      enableWebSQL: false
    }
  });

  // Mute audio di level browser webContents
  mainWindow.webContents.setAudioMuted(true);

  // Bersihkan cache agar selalu memuat versi terbaru (penyimpanan dibiarkan supaya tetap login)
  try {
    mainWindow.webContents.session.clearCache();
  } catch (_) {}

  // Load the web app
  mainWindow.loadURL(APP_URL);

  mainWindow.once('ready-to-show', () => {
    mainWindow.webContents.setAudioMuted(true);
    mainWindow.show();
  });

  // Open external links in default browser, but open HUD overlay in Electron's transparent window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${APP_URL}/fishing-overlay?`)) {
      createGameWindow(url);
      return { action: 'deny' };
    }
    if (url.includes('/in-game-overlay') || url.includes('/hud') || url.includes('/game-overlay')) {
      createOverlayWindow();
      return { action: 'deny' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Tutup dan matikan total seluruh proses aplikasi saat jendela utama ditutup
  mainWindow.on('closed', () => {
    mainWindow = null;
    isQuitting = true;
    app.quit();
    process.exit(0);
  });
}

// Jendela game vertikal (9:16) untuk ditangkap OBS / TikTok LIVE Studio lewat Window Capture
function createGameWindow(url) {
  if (gameWindow && !gameWindow.isDestroyed()) {
    if (gameWindow.webContents.getURL() !== url) gameWindow.loadURL(url);
    gameWindow.show();
    gameWindow.focus();
    return;
  }

  // Setinggi mungkin di layar ini, supaya hasil tangkapan setajam mungkin
  const frameAllowance = 40;
  const height = Math.min(screen.getPrimaryDisplay().workAreaSize.height - frameAllowance, 1920);

  gameWindow = new BrowserWindow({
    width: Math.round(height * 9 / 16),
    height,
    useContentSize: true,
    minimizable: false,              // jendela yang di-minimize tidak bisa ditangkap
    fullscreenable: false,
    backgroundColor: '#0b1622',
    title: GAME_TITLE,
    icon: path.join(__dirname, '..', 'public', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
      devTools: false,
      backgroundThrottling: false    // tetap bergerak walau tertutup jendela lain
    }
  });

  gameWindow.setAspectRatio(9 / 16);
  // Judul tetap, supaya OBS selalu menemukan jendela yang sama
  gameWindow.on('page-title-updated', (event) => event.preventDefault());
  gameWindow.on('closed', () => { gameWindow = null; });
  gameWindow.loadURL(url);
}

function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.show();
    overlayWindow.focus();
    return;
  }

  const iconPath = path.join(__dirname, '..', 'public', 'icons', 'icon-512.png');
  const preloadPath = path.join(__dirname, 'preload-overlay.cjs');

  overlayWindow = new BrowserWindow({
    width: 380,
    height: 520,
    minWidth: 240,
    minHeight: 280,
    x: 40,
    y: 80,
    transparent: true,
    frame: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    title: 'StreamPulse - In-Game HUD Overlay',
    icon: iconPath,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
      devTools: false,
      backgroundThrottling: false
    }
  });

  // Level prioritas tertinggi agar melayang di depan game borderless / fullscreen
  overlayWindow.setAlwaysOnTop(true, 'screen-saver', 1);

  // Mute audio
  overlayWindow.webContents.setAudioMuted(true);

  // Izinkan popup OAuth (Twitch / YouTube / Google) terbuka sebagai jendela otentikasi
  overlayWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.includes('/auth/twitch') || url.includes('id.twitch.tv') || url.includes('/auth/youtube') || url.includes('accounts.google.com')) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 720,
          autoHideMenuBar: true,
          alwaysOnTop: true,
          title: 'StreamPulse - Otentikasi OAuth',
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        }
      };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  overlayWindow.loadURL(`${APP_URL}/in-game-overlay`);

  overlayWindow.on('closed', () => {
    overlayWindow = null;
    isOverlayLocked = false;
    // Jika window utama tidak ada / tertutup, tutup total aplikasi
    if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) {
      isQuitting = true;
      app.quit();
      process.exit(0);
    }
  });
}

function toggleOverlayLock() {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    createOverlayWindow();
    return;
  }
  isOverlayLocked = !isOverlayLocked;

  if (isOverlayLocked) {
    // Mode Lock (Mouse tembus game)
    overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    overlayWindow.webContents.send('overlay-toggle-lock', true);
  } else {
    // Mode Edit (Mouse bisa menggeser & mengatur overlay)
    overlayWindow.setIgnoreMouseEvents(false);
    overlayWindow.webContents.send('overlay-toggle-lock', false);
    overlayWindow.focus();
  }
}

function toggleOverlayVisibility() {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    createOverlayWindow();
    return;
  }
  if (overlayWindow.isVisible()) {
    overlayWindow.hide();
  } else {
    overlayWindow.show();
    if (!isOverlayLocked) {
      overlayWindow.focus();
    }
  }
}

// IPC Handlers untuk In-Game Overlay
ipcMain.on('overlay-ignore-mouse-events', (event, { ignore, forward }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    isOverlayLocked = !!ignore;
    win.setIgnoreMouseEvents(ignore, { forward: !!forward });
  }
});

ipcMain.on('overlay-toggle-lock-request', () => {
  toggleOverlayLock();
});

ipcMain.on('overlay-toggle-visibility-request', () => {
  toggleOverlayVisibility();
});

ipcMain.on('overlay-close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.close();
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) {
    isQuitting = true;
    app.quit();
    process.exit(0);
  }
});

ipcMain.on('overlay-minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.minimize();
});

ipcMain.on('open-in-game-overlay', () => {
  createOverlayWindow();
});

function createTray() {
  try {
    const iconPath = path.join(__dirname, '..', 'public', 'icons', 'icon-192.png');
    const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });

    tray = new Tray(trayIcon);
    tray.setToolTip('StreamPulse MultiChat - Aktif di Background');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Tampilkan StreamPulse',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        }
      },
      {
        label: '🎮 Buka In-Game HUD Overlay',
        click: () => {
          createOverlayWindow();
        }
      },
      {
        label: '🔒 Lock/Unlock Overlay (Ctrl+Shift+X)',
        click: () => {
          toggleOverlayLock();
        }
      },
      {
        label: 'Pin Always on Top (Tetap di Atas)',
        type: 'checkbox',
        checked: false,
        click: (item) => {
          if (mainWindow) {
            mainWindow.setAlwaysOnTop(item.checked);
          }
        }
      },
      { type: 'separator' },
      {
        label: 'Buka di Browser',
        click: () => {
          shell.openExternal(APP_URL);
        }
      },
      { type: 'separator' },
      {
        label: 'Keluar (Quit)',
        click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) {
          mainWindow.focus();
        } else {
          mainWindow.show();
        }
      }
    });
  } catch (err) {
    console.warn('Tray creation warning:', err);
  }
}

// Single instance lock (prevent multiple instances opening)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const startOverlayOnly = process.argv.includes('--overlay') || process.argv.includes('--hud');

    if (startOverlayOnly) {
      createOverlayWindow();
    } else {
      createWindow();
    }
    createTray();

    // Daftarkan Global Shortcut untuk Lock/Unlock & Mati/Nyalakan Overlay saat bermain game
    const registerKey = (accel, fn, label) => {
      try {
        const success = globalShortcut.register(accel, fn);
        console.log(`[Electron] Shortcut ${label} (${accel}): ${success ? 'ACTIVE' : 'FAILED/CONFLICT'}`);
      } catch (err) {
        console.warn(`[Electron] Error register ${accel}:`, err.message);
      }
    };

    // 1. Lock / Unlock (Mouse Tembus Game <-> Mode Edit): F8, Ctrl+Shift+X, Ctrl+Shift+Z
    registerKey('CommandOrControl+Shift+X', toggleOverlayLock, 'Lock/Unlock');
    registerKey('F8', toggleOverlayLock, 'Lock/Unlock');
    registerKey('CommandOrControl+Shift+Z', toggleOverlayLock, 'Lock/Unlock');

    // 2. Mati / Nyalakan Tampilan (Hide / Show): F9, Ctrl+Shift+H
    registerKey('F9', toggleOverlayVisibility, 'Hide/Show');
    registerKey('CommandOrControl+Shift+H', toggleOverlayVisibility, 'Hide/Show');

    // Jalankan Garbage Collector berkala (tiap 60 detik) untuk membebaskan memori yang tidak dipakai
    setInterval(() => {
      if (typeof global.gc === 'function') {
        try {
          global.gc();
        } catch (_) {}
      }
    }, 60000);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      } else if (mainWindow) {
        mainWindow.show();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    try {
      globalShortcut.unregisterAll();
    } catch (_) {}
  });

  app.on('window-all-closed', () => {
    isQuitting = true;
    app.quit();
    process.exit(0);
  });
}
