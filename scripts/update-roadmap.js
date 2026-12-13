// Mengisi bagian "Selesai" di halaman /features sekaligus.
//   node scripts/update-roadmap.js                 -> hanya menampilkan rencana perubahan
//   node scripts/update-roadmap.js --apply         -> simpan (data lama dicadangkan dulu)
//   tambahkan --subtitle-done bila fitur subtitle sudah dicoba; tanpa itu masuk "Sedang Dikerjakan"
// Aman dijalankan berulang: judul yang sudah ada tidak ditambahkan lagi.
import fs from 'fs';
import { readJsonFile, writeJsonFile, FEEDBACK_FILE } from '../lib/db.js';

const apply = process.argv.includes('--apply');
const subtitleStatus = process.argv.includes('--subtitle-done') ? 'done' : 'in_progress';

// Entri lama yang isinya sudah tidak sesuai: [judul lama, judul baru, deskripsi baru]
const FIXES = [
  ['Manajemen Kuota 3 Slot Overlay Cloud & Fitur Overwrite', '5 Slot Overlay Cloud',
    'Simpan hingga 5 overlay OBS per akun, bisa diberi nama, disalin, diduplikat, dan dihapus.'],
  ['Custom CSS & JS Editor untuk OBS Overlay', 'Tema Khusus per Streamer',
    'Tema overlay buatan khusus yang hanya muncul di akun pemiliknya. Editor JS sudah dihapus demi keamanan.'],
  ['Tiktok Overlay', 'Widget TikTok LIVE Suite',
    'Top Gifter, Top Like, Gift Jar, Like Waterfall, Alert, dan Goal Bar, masing-masing dengan pilihan tema.']
];

const NEW = [
  ['core', 'Dashboard MultiChat 3 Platform', 'Chat Twitch, YouTube, dan TikTok dalam satu layar, dengan filter, pencarian, dan mode ringkas.'],
  ['core', 'Log Event & Ekspor Data', 'Catatan gift, Super Chat, sub, dan bits, bisa diunduh sebagai CSV atau JSON.'],
  ['core', 'Hemat RAM & Layar Anti-Tidur', 'Batas jumlah chat, avatar bisa dimatikan, dan layar tetap menyala.'],
  ['overlay', 'OBS Custom Browser Dock', 'Panel chat di dalam OBS, dengan balas chat Twitch langsung dari dock.'],
  ['overlay', 'Chat Spotlight', 'Sorot satu chat ke layar stream dengan pilihan animasi, gaya, dan durasi.'],
  ['overlay', '16 Tema Chat Overlay', 'Termasuk Retro 8-bit, Manga, dan Sakura, dengan pratinjau langsung.'],
  ['overlay', 'Live Viewers Counter', 'Jumlah penonton gabungan tiga platform sebagai widget OBS.'],
  ['overlay', 'Social Media Rotator', 'Akun sosial media tampil bergantian dengan animasi.'],
  ['overlay', 'In-Game HUD Overlay', 'Chat mengambang di atas game, tembus klik, transparansi bisa diatur.'],
  ['general', 'Aplikasi Windows & Android', 'StreamPulse versi desktop portable dan APK Android.'],
  ['core', 'Lupa Password via Email', 'Reset password dengan kode OTP yang dikirim ke email.'],
  ['general', 'Mode Gelap & Terang', 'Pilihan tampilan yang tersimpan di browser.'],
  ['overlay', 'Subtitle Live 12 Tema', 'Ucapan streamer jadi subtitle di OBS, dengan URL dan pengaturan per akun.', 'subtitle'],
  ['overlay', 'Terjemahan Subtitle', 'Terjemahan ke English, Indonesia, Jepang, Korea, dan Mandarin (Chrome 138 ke atas).', 'subtitle']
];

const list = readJsonFile(FEEDBACK_FILE, null);
// File rusak atau tidak ada: berhenti, jangan sampai daftar lama tertimpa
if (!Array.isArray(list)) {
  console.error(`Tidak bisa membaca ${FEEDBACK_FILE}. Tidak ada yang diubah.`);
  process.exit(1);
}

const now = Date.now();
const byTitle = title => list.find(x => String(x.title).trim().toLowerCase() === title.toLowerCase());
let changes = 0;

for (const [oldTitle, title, description] of FIXES) {
  const item = byTitle(oldTitle);
  if (!item || byTitle(title)) continue;
  console.log(`UBAH    ${oldTitle}  ->  ${title}`);
  Object.assign(item, { title, description, updatedAt: now });
  changes++;
}

NEW.forEach(([category, title, description, group], i) => {
  const status = group === 'subtitle' ? subtitleStatus : 'done';
  const item = byTitle(title);
  if (item) {
    // Subtitle yang tadinya "dikerjakan" bisa dipindahkan ke "selesai" dengan --subtitle-done
    if (group === 'subtitle' && status === 'done' && item.status === 'in_progress') {
      console.log(`SELESAI ${title}`);
      Object.assign(item, { status, updatedAt: now });
      changes++;
    }
    return;
  }
  console.log(`TAMBAH  [${status}] ${title}`);
  list.push({
    id: `req_${now}_${i}`,
    title,
    description,
    category,
    author: 'joo_nathan',
    status,
    adminNote: '',
    pinned: false,
    upvotes: 0,
    createdAt: now
  });
  changes++;
});

if (!changes) {
  console.log('Tidak ada yang perlu diubah.');
} else if (!apply) {
  console.log(`\n${changes} perubahan. Belum disimpan; jalankan lagi dengan --apply.`);
} else {
  const backup = `${FEEDBACK_FILE}.backup-${now}`;
  fs.copyFileSync(FEEDBACK_FILE, backup);
  writeJsonFile(FEEDBACK_FILE, list);
  console.log(`\n${changes} perubahan disimpan. Cadangan: ${backup}`);
}
