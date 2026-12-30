import { readJsonFile, THEMES_FILE } from './db.js';

// Tema Khusus: CSS + JS yang hanya bisa ditulis admin, lalu dibagikan ke username tertentu.
export const BASE_THEMES = ['simple', 'glitch', 'bubbles', 'classic', 'compact', 'high-contrast', 'glass',
  'minimal-outline', 'neon', 'paper', 'glass-v2', 'bubbles-v2', 'paper-v2', 'retro-8bit', 'manga', 'sakura',
  'terminal', 'sticky', 'esports', 'rpg', 'batik',
  'wayang', 'songket', 'angkringan', 'becak', 'janur',
  'kristal', 'hud', 'balok', 'kartu', 'arcade',
  'papan', 'struk', 'kafe', 'akuarium', 'senja',
  'vaporwave', 'brutalist', 'koran', 'blueprint', 'clay', 'animal', 'hantu', 'angkasa', 'jajanan', 'dino', 'denyut'];

export function readThemes() {
  return readJsonFile(THEMES_FILE, {});
}

/** Tema yang boleh dipakai overlay milik `owner`, dikunci per ID tema. */
export function getThemesForUser(owner) {
  const name = String(owner || '').toLowerCase();
  const result = {};
  if (!name) return result;
  for (const [id, t] of Object.entries(readThemes())) {
    if ((t.users || []).some(u => u.toLowerCase() === name)) {
      result[id] = { name: t.name, base: t.base, css: t.css || '', js: t.js || '' };
    }
  }
  return result;
}
