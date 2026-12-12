import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { readJsonFile, writeJsonFile, OVERLAYS_FILE, THEMES_FILE, USERS_FILE } from './db.js';
import { BASE_THEMES } from './customThemes.js';

// CSS yang isinya cuma komentar atau aturan kosong (contoh bawaan) tidak perlu dipindah
const meaningful = css => String(css || '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/[^{}]*\{\s*\}/g, '')
  .trim().length > 0;

/**
 * Custom CSS milik user dipindahkan menjadi Tema Khusus (hanya admin yang bisa mengubah).
 * Tema langsung dipilih di overlay asalnya agar tampilan di OBS tidak berubah.
 * Aman dijalankan berulang: overlay yang sudah dipindah tidak punya customCss lagi.
 * JavaScript lama sengaja tidak dipindah otomatis; admin memeriksanya dulu.
 */
export function migrateCustomCss() {
  const overlays = readJsonFile(OVERLAYS_FILE, {});
  const users = readJsonFile(USERS_FILE, {});
  const themes = readJsonFile(THEMES_FILE, {});
  const moved = [];

  for (const [overlayId, overlay] of Object.entries(overlays)) {
    if (!overlay?.owner || !users[overlay.owner] || !meaningful(overlay.customCss)) continue;

    const current = themes[overlay.theme];
    const base = current ? current.base : (BASE_THEMES.includes(overlay.theme) ? overlay.theme : 'simple');
    const id = `custom-${crypto.randomBytes(4).toString('hex')}`;
    themes[id] = {
      name: `CSS lama - ${overlay.name || overlayId}`.slice(0, 40),
      base,
      css: current?.css ? `${current.css}\n${overlay.customCss}` : overlay.customCss,
      js: current?.js || '',
      users: [overlay.owner],
      updatedAt: Date.now()
    };
    moved.push({ overlayId, themeId: id });
  }
  if (!moved.length) return 0;

  const backup = path.join(path.dirname(OVERLAYS_FILE), 'overlays.before-css-migration.json');
  if (!fs.existsSync(backup)) fs.copyFileSync(OVERLAYS_FILE, backup);

  writeJsonFile(THEMES_FILE, themes);
  // CSS asli baru dihapus setelah tema barunya benar-benar tersimpan
  const saved = readJsonFile(THEMES_FILE, {});
  for (const { overlayId, themeId } of moved) {
    if (!saved[themeId]) throw new Error('Tema hasil pemindahan gagal disimpan');
    overlays[overlayId].theme = themeId;
    delete overlays[overlayId].customCss;
  }
  writeJsonFile(OVERLAYS_FILE, overlays);
  console.log(`[Migrasi] ${moved.length} Custom CSS dipindahkan ke Tema Khusus`);
  return moved.length;
}
