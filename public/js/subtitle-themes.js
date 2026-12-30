/* Daftar tema subtitle beserta nilai bawaannya. Dipakai overlay dan panel admin.
   color = warna teks, accent = warna sorotan atau isi balon (tergantung tema),
   words = batas kata per halaman (hanya untuk tema kata besar). */
window.SUBTITLE_THEMES = {
  cinema:   { name: 'Cinema',      color: '#ffffff', accent: '#000000', align: 'left',   lines: 2, bg: 60,  uppercase: false },
  kotak:    { name: 'Kotak Kata',  color: '#ffffff', accent: '#facc15', align: 'center', lines: 2, bg: 85,  uppercase: true,  font: 'Montserrat:wght@900' },
  sorot:    { name: 'Sorot Kotak', color: '#ffffff', accent: '#7c3aed', align: 'center', lines: 2, bg: 0,   uppercase: true,  words: 6, font: 'Montserrat:wght@900' },
  pop:      { name: 'Pop Kata',    color: '#ffffff', accent: '#facc15', align: 'center', lines: 1, bg: 0,   uppercase: true,  words: 3, font: 'Anton' },
  karaoke:  { name: 'Karaoke',     color: '#ffffff', accent: '#22d3ee', align: 'center', lines: 2, bg: 0,   uppercase: false, font: 'Poppins:wght@800' },
  neon:     { name: 'Neon',        color: '#ffffff', accent: '#e879f9', align: 'center', lines: 2, bg: 0,   uppercase: true,  font: 'Orbitron:wght@800' },
  bubble:   { name: 'Bubble',      color: '#111827', accent: '#ffffff', align: 'center', lines: 2, bg: 95,  uppercase: false, font: 'Nunito:wght@800' },
  manga:    { name: 'Manga',       color: '#111111', accent: '#fffdf5', align: 'center', lines: 2, bg: 100, uppercase: true,  font: 'Bangers' },
  retro:    { name: 'Retro 8-bit', color: '#4ade80', accent: '#facc15', align: 'left',   lines: 2, bg: 85,  uppercase: true,  font: 'Press+Start+2P' },
  sakura:   { name: 'Sakura',      color: '#9d174d', accent: '#fbcfe8', align: 'center', lines: 2, bg: 92,  uppercase: false, font: 'M+PLUS+Rounded+1c:wght@800' },
  animal:   { name: 'Animal',      color: '#3b2314', accent: '#fff8ee', align: 'center', lines: 2, bg: 100, uppercase: false, font: 'Fredoka:wght@600' },
  hantu:    { name: 'Hantu Gemoy', color: '#26215c', accent: '#eeedfe', align: 'center', lines: 2, bg: 100, uppercase: false, font: 'Fredoka:wght@600' },
  angkasa:  { name: 'Luar Angkasa', color: '#ffffff', accent: '#0b1b3a', align: 'center', lines: 2, bg: 100, uppercase: false, font: 'Fredoka:wght@600' },
  jajanan:  { name: 'Jajanan Pasar', color: '#3b2314', accent: '#fff8ee', align: 'center', lines: 2, bg: 100, uppercase: false, font: 'Fredoka:wght@600' },
  dino:     { name: 'Dino', color: '#173404', accent: '#f3f8e9', align: 'center', lines: 2, bg: 100, uppercase: false, font: 'Fredoka:wght@600' },
  struk:    { name: 'Struk Kasir', color: '#222222', accent: '#fdfcf7', align: 'left',   lines: 2, bg: 100, uppercase: false, history: 2, font: 'Courier+Prime:wght@400;700' },
  bandara:  { name: 'Papan Bandara', color: '#f5f5f5', accent: '#1c1c20', align: 'center', lines: 2, bg: 100, uppercase: true, tiles: true, font: 'Roboto+Mono:wght@700' },
  terminal: { name: 'Terminal',    color: '#4ade80', accent: '#02160c', align: 'left',   lines: 2, bg: 85,  uppercase: false, font: 'VT323' },
  glitch:   { name: 'Glitch',      color: '#ffffff', accent: '#ff2bd6', align: 'center', lines: 2, bg: 0,   uppercase: true,  font: 'Rubik:wght@900' },
  guntingan: { name: 'Guntingan',  color: '#111111', accent: '#e11d48', align: 'center', lines: 2, bg: 0,   uppercase: false, font: 'Abril+Fatface&family=Anton&family=Permanent+Marker' },
  gelombang: { name: 'Gelombang',  color: '#ffffff', accent: '#22d3ee', align: 'center', lines: 2, bg: 80,  uppercase: false, font: 'Sora:wght@800' },
  berantakan: { name: 'Berantakan', color: '#ffffff', accent: '#facc15', align: 'center', lines: 3, bg: 0,   uppercase: false, words: 8, font: 'Anton&family=Bangers&family=Caveat:wght@700&family=Abril+Fatface&family=Rubik+Mono+One' }
};
