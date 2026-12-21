// Pengganti lib/db.js: data disimpan di folder data pengguna, bukan di folder aplikasi.
import fs from 'node:fs';
import path from 'node:path';

export const USERS_FILE = path.join(process.env.SHELTER_DATA, 'users.json');

export function readJsonFile(filePath, defaultValue) {
  try {
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    console.warn(`[DB] Gagal membaca ${filePath}:`, e.message);
  }
  return defaultValue;
}

export function writeJsonFile(filePath, data) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (e) {
    console.error(`[DB] Gagal menulis ${filePath}:`, e.message);
  }
}
