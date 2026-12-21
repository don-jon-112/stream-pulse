// Nama bot simulasi yang meniru nama penonton sungguhan (tanpa angka di belakang).
// Pasangan (depan, belakang) dipilih dengan sisa bagi bilangan yang saling prima (61 dan 40),
// jadi tiap nomor bot punya nama berbeda sampai 2.440 bot dan nama berurutan tidak mirip.
const FIRST = ['Rizky', 'Dewi', 'Andi', 'Sari', 'Budi', 'Putri', 'Agus', 'Rina', 'Fajar', 'Nadia', 'Dimas', 'Wulan', 'Bayu', 'Citra', 'Eko',
  'Intan', 'Hendra', 'Maya', 'Yoga', 'Lestari', 'Reza', 'Ayu', 'Galih', 'Tiara', 'Arief', 'Nova', 'Bagas', 'Salsa', 'Ilham', 'Anisa',
  'Rangga', 'Dinda', 'Fikri', 'Mega', 'Joko', 'Sinta', 'Teguh', 'Laras', 'Hafiz', 'Cahya', 'Wahyu', 'Rani', 'Surya', 'Melati', 'Doni',
  'Vina', 'Aldi', 'Kiki', 'Gilang', 'Selvi', 'Farhan', 'Nabila', 'Rendi', 'Yuni', 'Adit', 'Zahra', 'Bima', 'Okta', 'Rafi', 'Tasya', 'Ucup'];
const LAST = ['Pratama', 'Saputra', 'Lestari', 'Wijaya', 'Kusuma', 'Hidayat', 'Putra', 'Santoso', 'Ramadhan', 'Permata', 'Nugroho', 'Maharani',
  'Setiawan', 'Rahayu', 'Firmansyah', 'Anggraini', 'Hakim', 'Utami', 'Prabowo', 'Cahyani', 'Syahputra', 'Fauzi', 'Aulia', 'Siregar', 'Ginting',
  'Harahap', 'Nasution', 'Lubis', 'Simanjuntak', 'Purnama', 'Wibowo', 'Susanti', 'Kurniawan', 'Maulana', 'Febrian', 'Handoko', 'Salsabila', 'Julian', 'Alamsyah', 'Oktaviani'];
const NICK = ['bang_jago', 'si_kancil', 'anak_senja', 'mancing_mania', 'kopi_hitam', 'raja_lele', 'ikan_asin', 'pecinta_alam', 'sultan_receh', 'nelayan_muda',
  'kang_ojol', 'bocah_kampung', 'mas_bro', 'bunda_rara', 'dek_manis', 'pak_haji', 'langit_biru', 'sang_juara', 'pemburu_ikan', 'anak_pantai', 'si_paling_sabar',
  'om_santuy', 'kak_nana', 'mbak_yuyun', 'gaskeun_bos', 'cah_ndeso', 'abang_sate', 'tukang_gabut', 'dunia_malam', 'racun_tiktok', 'jomblo_bahagia', 'bapak_kos',
  'ratu_drama', 'kapten_lele', 'wong_cilik', 'pejuang_subuh', 'king_umpan', 'anak_rantau', 'penjaga_senja', 'raja_iseng', 'kucing_oren', 'si_otong', 'nona_manis',
  'bro_santai', 'pawang_hujan', 'mas_gondrong', 'gadis_desa', 'jagoan_neon', 'abah_udin', 'tante_vivi', 'koko_ahong', 'mamang_bakso', 'ibu_negara', 'lele_lover',
  'yang_penting_happy', 'dari_hati', 'anak_kos', 'sobat_ngopi', 'si_bungsu', 'owner_umpan', 'kakek_zaman_now', 'pelaut_ulung', 'anak_mama'];

/** Nama bot nomor `i` (mulai dari 1). Contoh: "Rizky Pratama", "dewi_lestari", "anak_senja". */
export function botName(i) {
  const k = Math.max(0, Math.floor(i) - 1);
  if (k % 6 === 5 && Math.floor(k / 6) < NICK.length) return NICK[Math.floor(k / 6)];
  const first = FIRST[k % FIRST.length], last = LAST[k % LAST.length];
  switch (k % 4) {
    case 0: return `${first} ${last}`;
    case 1: return `${first.toLowerCase()}_${last.toLowerCase()}`;
    case 2: return `${first.toLowerCase()}.${last.toLowerCase()}`;
    default: return `${first}${last}`;
  }
}

// Nama khusus bot penghibur (yang masuk sendiri saat sepi): tidak ada yang sama dengan daftar bot simulasi di atas.
// Boleh diubah atau ditambah sesuka hati.
export const AMBIENT_NAMES = [
  'ujang_kail', 'Neng Sari Asih', 'mang_dadang', 'Pakde Karyo', 'bude.sumi', 'Cak Imron', 'ning_ayu', 'Kang Asep', 'teh_euis', 'Bli Made',
  'uda_rizal', 'Uni Fitri', 'bang_tigor', 'Daeng Aco', 'acil_banjar', 'Om Beni', 'tante.lusi', 'Mas Bagyo', 'mbah_surip', 'Kak Ros',
  'juragan_empang', 'ratu_cacing', 'pancing_patah', 'joran_sakti', 'kail_emas77', 'si_umpan_roti', 'anti_boncos', 'strike_terus', 'kurang_sabar', 'demen_nila',
  'pemburu_gabus', 'bakul_pelet', 'sendal_jepit', 'kopi_susu_sore', 'es_teh_anget', 'gorengan_hangat', 'nasi_uduk_pagi', 'tidur_siang', 'belum_gajian', 'healing_tipis',
  'Slamet Riyadi', 'Wati Ningsih', 'Darto', 'Iwan Gondes', 'Yayuk', 'Parjo', 'Tono Mancing', 'Lilis', 'Encep', 'Marni',
  'cempluk', 'gembul_88', 'si_jenggot', 'bocil_kail', 'sepuh_empang', 'anak_sungai', 'peri_rawa', 'jaring_bolong', 'ember_kosong', 'topi_miring'
];

/** Nama acak yang sedang tidak dipakai. */
export function ambientName(used = new Set()) {
  const free = AMBIENT_NAMES.filter(n => !used.has(n));
  const pool = free.length ? free : AMBIENT_NAMES;
  return pool[Math.floor(Math.random() * pool.length)];
}
