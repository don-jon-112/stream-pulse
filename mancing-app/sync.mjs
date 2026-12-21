// Menyusun folder app/ dari kode game di proyek induk, supaya logika game hanya ada di satu tempat.
// Login dan lokasi data diganti dengan versi aplikasi (folder stubs/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const out = path.join(here, 'app');

const FILES = [
  'lib/fishingGame.js',
  'lib/fishingData.js',
  'lib/fishingCamera.js',
  'lib/botNames.js',
  'lib/streamManager.js',
  'lib/tiktokConfig.js',
  'lib/emoteManager.js',
  'public/fishing-overlay.html',
  'public/js/fishing-models.js',
  'public/js/fishing-fx.js',
  'public/js/fishing-audio.js',
  'public/js/fishing-players.js',
  'public/models',
  'public/audio/sapa',
  'public/vendor/three'
];

fs.rmSync(out, { recursive: true, force: true });
for (const file of FILES) fs.cpSync(path.join(root, file), path.join(out, file), { recursive: true });
fs.cpSync(path.join(here, 'stubs'), path.join(out, 'lib'), { recursive: true });
fs.copyFileSync(path.join(root, 'public/icons/icon-512.png'), path.join(out, 'icon.png'));
console.log('[sync] folder app/ diperbarui');
