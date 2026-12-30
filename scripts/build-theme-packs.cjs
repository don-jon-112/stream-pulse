// Membuat gambar maskot dan CSS untuk paket tema. Jalankan: node scripts/build-theme-packs.cjs
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'public');

const svg = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="${bg}"/>${body}</svg>\n`;
const eyes = (y, x1, x2, fill = '#222', r = 3.2) => [x1, x2].map(x => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${x + 1}" cy="${y - 1}" r="${r / 3}" fill="#fff"/>`).join('');
const smile = (y, color = '#222') => `<path d="M27 ${y}q5 5 10 0" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round"/>`;

// Gambar maskot Animal adalah pixel art PNG di images/animals (tidak dibuat di sini)
const art = {
  hantu: {
    pocong: svg('#3c3489', `<path d="M27 12l5-8 5 8z" fill="#fff"/><path d="M20 26q0-15 12-15t12 15l-2 34H22z" fill="#fff"/><ellipse cx="32" cy="27" rx="9" ry="10" fill="#ffe3c2"/>${eyes(26, 28, 36, '#222', 2.2)}${smile(31)}<path d="M23 45h18" stroke="#aaa" stroke-width="2"/>`),
    tuyul: svg('#9fe1cb', `<path d="M13 30L4 20l14 2zM51 30l9-10-14 2z" fill="#b3d9c9"/><circle cx="32" cy="34" r="20" fill="#cfeadf"/>${eyes(32, 24, 40, '#222', 5)}<path d="M25 43q7 8 14 0z" fill="#712b13"/>`),
    boo: svg('#26215c', `<path d="M14 54V30a18 18 0 0 1 36 0v24l-6-5-6 5-6-5-6 5-6-5z" fill="#eeedfe"/>${eyes(30, 25, 39, '#222', 3.6)}<circle cx="32" cy="40" r="3" fill="#d4537e"/>`),
    kunti: svg('#72243e', `<path d="M10 62V28q2-20 22-20t22 20v34z" fill="#1d1a22"/><ellipse cx="32" cy="32" rx="14" ry="17" fill="#f4eefa"/><path d="M18 30q4-18 18-14-4 8-18 14z" fill="#1d1a22"/>${eyes(34, 27, 38, '#222', 2.6)}${smile(41, '#a32d2d')}<path d="M20 62l4-10h16l4 10z" fill="#fff"/>`)
  },
  angkasa: {
    astronot: svg('#042c53', `<circle cx="32" cy="32" r="21" fill="#efefef"/><rect x="18" y="21" width="28" height="21" rx="10" fill="#185fa5"/><circle cx="26" cy="28" r="3.5" fill="#b5d4f4"/><path d="M20 52q12 8 24 0v12H20z" fill="#d1d1d1"/>`),
    alien: svg('#26215c', `<path d="M32 12q22 0 20 22-4 20-20 22-16-2-20-22-2-22 20-22z" fill="#97c459"/><ellipse cx="23" cy="33" rx="6" ry="9" transform="rotate(-30 23 33)" fill="#173404"/><ellipse cx="41" cy="33" rx="6" ry="9" transform="rotate(30 41 33)" fill="#173404"/>${smile(46, '#173404')}`),
    robot: svg('#0f6e56', `<path d="M32 18v-8" stroke="#d1d1d1" stroke-width="3"/><circle cx="32" cy="9" r="4" fill="#ef9f27"/><rect x="13" y="18" width="38" height="33" rx="9" fill="#d1d1d1"/>${eyes(32, 24, 40, '#185fa5', 5)}<rect x="23" y="42" width="18" height="4" rx="2" fill="#444"/>`),
    planet: svg('#3c3489', `<circle cx="32" cy="32" r="18" fill="#ef9f27"/><path d="M19 22q10 6 26 0" stroke="#fac775" stroke-width="4" fill="none"/>${eyes(31, 26, 38, '#412402', 3)}${smile(37, '#412402')}<ellipse cx="32" cy="40" rx="29" ry="8" fill="none" stroke="#b5d4f4" stroke-width="3" stroke-dasharray="70 36" stroke-dashoffset="-2"/>`)
  },
  jajanan: {
    klepon: svg('#faeeda', `<circle cx="32" cy="35" r="20" fill="#639922"/><path d="M15 26q4-14 17-13t17 13l-7-3-5 4-6-5-6 5-5-3z" fill="#fff"/>${eyes(37, 25, 39, '#173404')}${smile(44, '#173404')}`),
    onde: svg('#e1f5ee', `<circle cx="32" cy="34" r="21" fill="#ba7517"/><g fill="#faeeda"><circle cx="24" cy="20" r="2"/><circle cx="36" cy="18" r="2"/><circle cx="45" cy="27" r="2"/><circle cx="17" cy="32" r="2"/><circle cx="46" cy="43" r="2"/><circle cx="20" cy="46" r="2"/><circle cx="33" cy="50" r="2"/></g>${eyes(33, 25, 39, '#412402')}${smile(40, '#412402')}`),
    lapis: svg('#fbeaf0', `<rect x="14" y="15" width="36" height="37" rx="8" fill="#ed93b1"/><path d="M14 24h36v8H14zM14 43h36v4H14z" fill="#fff"/>${eyes(37, 25, 39, '#4b1528', 2.8)}${smile(40, '#4b1528')}`),
    dadar: svg('#faece7', `<rect x="10" y="20" width="44" height="26" rx="13" fill="#97c459" transform="rotate(-8 32 33)"/><ellipse cx="49" cy="30" rx="6" ry="11" fill="#854f0b" transform="rotate(-8 49 30)"/>${eyes(33, 22, 35, '#173404')}<path d="M24 40q5 4 10-1" stroke="#173404" stroke-width="2" fill="none" stroke-linecap="round"/>`)
  }
};
for (const [pack, items] of Object.entries(art)) {
  fs.mkdirSync(path.join(root, 'images', pack), { recursive: true });
  for (const [name, content] of Object.entries(items)) fs.writeFileSync(path.join(root, 'images', pack, `${name}.svg`), content);
}

const star = 'M12 2l3 7 7 .6-5.4 4.7 1.7 7.2L12 17.6 5.700 21.500l1.700-7.200L2 9.600 9 9z';
const paw = `<ellipse cx='12' cy='16' rx='6' ry='5'/><circle cx='4' cy='10' r='2.6'/><circle cx='9' cy='5' r='2.8'/><circle cx='15' cy='5' r='2.8'/><circle cx='20' cy='10' r='2.6'/>`;
// line = bingkai, bg = latar kartu, soft = latar baris, text/name = warna teks, accent = lencana
const packs = {
  animal: { dir: 'animals', ext: 'png', first: 'cat', names: ['cat', 'dog', 'bunny', 'panda', 'fox', 'bear', 'frog', 'koala'], lines: ['#f2994a', '#c68a4e', '#afa9ec', '#5dbb85'], bg: '#fff8ee', soft: '#ffe9cc', text: '#3b2314', name: '#9a4f12', accent: '#f2994a', onAccent: '#3b2314', mark: paw },
  hantu: { dir: 'hantu', first: 'pocong', names: ['pocong', 'tuyul', 'boo', 'kunti'], lines: ['#afa9ec', '#5dcaa5', '#eeedfe', '#d4537e'], bg: '#eeedfe', soft: '#dcd9fb', text: '#26215c', name: '#3c3489', accent: '#afa9ec', onAccent: '#1d1838', mark: `<path d='M4 22V11a8 8 0 0 1 16 0v11l-3-2.5-2.5 2.5-2.5-2.5L9.500 22 7 19.500z'/>` },
  angkasa: { dir: 'angkasa', first: 'astronot', names: ['astronot', 'alien', 'robot', 'planet'], lines: ['#378add', '#97c459', '#5dcaa5', '#ef9f27'], bg: '#0b1b3a', soft: '#16294f', text: '#ffffff', name: '#85b7eb', accent: '#378add', onAccent: '#04122b', mark: `<path d='${star}'/>` },
  jajanan: { dir: 'jajanan', first: 'klepon', names: ['klepon', 'onde', 'lapis', 'dadar'], lines: ['#639922', '#ba7517', '#d4537e', '#97c459'], bg: '#fff8ee', soft: '#f1ecd2', text: '#3b2314', name: '#3b6d11', accent: '#97c459', onAccent: '#173404', mark: `<circle cx='7' cy='8' r='3.5'/><circle cx='17' cy='11' r='3.5'/><circle cx='10' cy='18' r='3.5'/>` },
  dino: { dir: 'dino', ext: 'png', first: 'trex', names: ['trex', 'bronto', 'trike', 'stego', 'ptero', 'ankylo', 'raptor', 'telur'], lines: ['#4e8a2a', '#2f78c4', '#d9701c', '#7a4fb0'], bg: '#f3f8e9', soft: '#dfeeca', text: '#173404', name: '#3b6d11', accent: '#97c459', onAccent: '#173404', mark: `<ellipse cx='12' cy='17' rx='4' ry='5'/><path d='M10 13L3 4l8 6zM12 12l0-11 2 11zM14 13l7-9-5 11z'/>` }
};

const img = (p, name) => `url('/images/${p.dir}/${name}.${p.ext || 'svg'}')`;
const mark = p => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${p.accent}'>${p.mark}</svg>`).replace(/'/g, '%27')}")`;

// Overlay chat: satu berkas per paket, tiap paket punya bentuk kartu sendiri
const uri = (w, h, body, extra = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' ${extra}>${body}</svg>`).replace(/'/g, '%27')}")`;
// ---- Tema Animal: telinga, ekor, dan warna kartu bergaya pixel untuk tiap hewan ----
// Satu huruf = satu piksel 3x3; o = garis tepi, a = warna utama, b = dalam, c = ujung, w = putih, k = mata
function pixels(rows, colors, mirror = false) {
  const w = Math.max(...rows.map(r => r.length));
  const rects = rows.flatMap((row, y) => [...row].map((ch, x) => colors[ch] ? `<rect x='${mirror ? w - 1 - x : x}' y='${y}' width='1' height='1' fill='${colors[ch]}'/>` : ''));
  return uri(w, rows.length, rects.join(''), `width='${w * 3}' height='${rows.length * 3}' shape-rendering='crispEdges'`);
}
const EAR = {
  point: ['..oo......', '.occo.....', '.ocbcoo...', '.oabbaao..', 'oaabbbaao.', 'oaabbbbaao', 'oaaaaaaaaa'],
  flop: ['...oooooo.', '..oaaaaaao', '.oaaaaaaao', '.oaaaoooo.', 'oaaao.....', 'oaaao.....', '.ooo......'],
  long: ['.oooo.....', 'oaaaao....', 'oabbao....', 'oabbbao...', '.oabbao...', '.oabbaao..', '..oabbao..', '..oabbaao.', '..oaaaaao.', '..oaaaaaao'],
  round: ['...oooo...', '.ooaaaaoo.', '.oaabbaao.', 'oaabbbbaao', 'oaabbbbaao', 'oaaaaaaaao'],
  eye: ['..ooooo...', '.oaaaaao..', 'oaawwwaao.', 'oawwkkwao.', 'oawwkkwao.', 'oaaaaaaaao']
};
const TAIL = {
  long: ['.....ooo..', '....oaaao.', '....oaao..', '....oaao..', '.....oaao.', '.....oaaao', '......oaao', '......oaao', '.....oaaao', 'oooooaaao.', 'oaaaaaao..', 'ooooooo...'],
  wag: ['.......oo.', '......oaao', '.....oaaao', '....oaaao.', '...oaaao..', 'oooaaao...', 'oaaaao....', 'ooooo.....'],
  puff: ['..oooo....', '.oaaaao...', 'oaaaaaao..', 'oaaaaaao..', 'oaaaaaao..', '.oaaaao...', '..oooo....'],
  bush: ['.....oo...', '....owwo..', '...owwwwo.', '..oawwwwao', '.oaawwaaao', '.oaaaaaaao', 'oaaaaaaao.', 'oaaaaaaao.', 'oaaaaaao..', 'oaaaaao...', 'ooooo.....'],
  leaf: ['......oooo', '....ooaaao', '...oaaaaao', '..oaabaaao', '.oaabaaao.', '.oabaaao..', 'oobaaoo...', 'oooooo....']
};
const ANIMALS = {
  cat: { line: '#e8862e', bg: '#ffe9cc', ear: 'point', tail: 'long', a: '#f59a3c', b: '#ffb3b3' },
  dog: { line: '#a9713f', bg: '#f6e3cd', ear: 'flop', tail: 'wag', a: '#9a5f34' },
  bunny: { line: '#e47fa3', bg: '#ffe4ee', ear: 'long', tail: 'puff', a: '#ffffff', b: '#ffadc0' },
  panda: { line: '#4b5563', bg: '#eef1f4', ear: 'round', tail: 'puff', a: '#3a333c', b: '#5a515e' },
  fox: { line: '#d95f27', bg: '#ffd9c4', ear: 'point', tail: 'bush', a: '#ee6f26', b: '#fff1dc', c: '#4a2618' },
  bear: { line: '#8b5a34', bg: '#ecd9c6', ear: 'round', tail: 'puff', a: '#9b623b', b: '#eec08a' },
  frog: { line: '#4f9a3a', bg: '#dff3cf', ear: 'eye', tail: 'leaf', a: '#8cc63f', b: '#4f9a3a' },
  koala: { line: '#6f7f99', bg: '#e1e6ee', ear: 'round', tail: 'puff', a: '#9ea3ad', b: '#ffd0d6' }
};
const animalArt = Object.fromEntries(Object.entries(ANIMALS).map(([name, v]) => {
  const colors = { o: '#3b1f12', a: v.a, b: v.b || v.a, c: v.c || v.a, w: '#ffffff', k: '#2b1a12' };
  return [name, { ...v, earL: pixels(EAR[v.ear], colors), earR: pixels(EAR[v.ear], colors, true), tailArt: pixels(TAIL[v.tail], colors) }];
}));
const cat = animalArt.cat;
const earBg = `var(--earL, ${cat.earL}) left bottom / 30px auto no-repeat, var(--earR, ${cat.earR}) right bottom / 30px auto no-repeat`;
const tailBg = `var(--tail, ${cat.tailArt}) left bottom / contain no-repeat`;
const animalVars = v => `--line: ${v.line}; --abg: ${v.bg}; --earL: ${v.earL}; --earR: ${v.earR}; --tail: ${v.tailArt};`;
// Kartu ikut hewan pemiliknya (atribut data-animal dipasang js/theme-packs.js)
const chatAnimals = Object.entries(animalArt).map(([name, v]) => `body.theme-animal .overlay-item[data-animal="${name}"] { ${animalVars(v)} }`).join('\n');
// ---- Tema Dino: tiap jenis punya siluet sendiri (hiasan atas, bawah, dan samping) ----
const TOP = {
  bumps: ['...oooo...', '..oaaaao..', '.oaabbaao.', 'oaaaaaaaao'],
  neck: ['....oooooooo....', '..ooaaaaaaaaoo..', '.oaaabbaabbaaao.', 'oaaaaaaaaaaaaaao'],
  horn: ['oo........', 'owo.......', 'owwo......', '.owwo.....', '.owwwo....', '..owwwo...', '..owwwwo..', '.oaaaaaao.'],
  frill: ['...oo...', '..obbo..', '.oaaaao.', 'oaaaaaao'],
  plate: ['.....oo.....', '....obbo....', '...obbbbo...', '..obbbbbbo..', '.obbbbbbbbo.', 'obbbbbbbbbbo', '.obbbbbbbbo.', '..oobbbboo..'],
  wing: ['oo..........', 'oaoo........', 'oabaoo......', 'oabbbaooo...', 'oaabbbbaaoo.', 'oaoabbaobbao', 'oo.oaao.oaao', '....oo...oo.'],
  knob: ['..oooo..', '.owwbbo.', '.obbbbo.', 'obbbbbbo', 'oaaaaaao'],
  feather: ['.oo.......', 'oaao..oo..', 'oabao.oao.', '.oabaooabo', '.oaabaabao', '..oaabbaao', '...oaaaaao'],
  shell: ['....oo....', '...owwo...', '..owwwwo..', '.owwwwwwo.', 'owwwbwwwwo', 'owwwwwwbwo']
};
const BOTTOM = {
  teeth: ['owwwwo', '.owwo.', '..oo..'],
  feet: ['.oaaaao.............', '.oaaaao.............', '.owowoo.............'],
  shell: ['owwwwwwwwo', '.owwo.owo.', '..oo...o..']
};
const SIDE = {
  tail: ['oooo........', 'oaaaoo......', 'oaaaaaoo....', 'obbaaaaaoo..', 'obbbbaaaaaoo', 'oooooooooooo'],
  club: ['.......oooo.', '......owbbbo', 'ooooooobbbbo', 'oaaaaaabbbbo', 'ooooooobbbbo', '......obbbbo', '.......oooo.'],
  spike: ['.......oo...', '......obo...', 'oooo.obo.oo.', 'oaaaoobooobo', 'oaaaaaaaaoo.', 'oooooooooo..']
};
const DINOS = {
  trex: { line: '#4e8a2a', bg: '#e4f3cf', a: '#7cb342', b: '#c5e1a5', top: 'bumps', bottom: 'teeth', side: 'tail' },
  bronto: { line: '#2f78c4', bg: '#dcefff', a: '#4a9be0', b: '#a9d3f7', top: 'neck', bottom: 'feet', side: 'tail' },
  trike: { line: '#d9701c', bg: '#ffe8cc', a: '#f59130', b: '#ffd59a', top: 'frill', corner: 'horn', bottom: 'feet', side: 'tail' },
  stego: { line: '#7a4fb0', bg: '#ecdff9', a: '#9c6fd0', b: '#e0524c', top: 'plate', bottom: 'feet', side: 'spike' },
  ptero: { line: '#d9574a', bg: '#ffe0da', a: '#ee7263', b: '#ffc08a', corner: 'wing', side: 'tail' },
  ankylo: { line: '#8a5a34', bg: '#f2e1cc', a: '#a9743f', b: '#e3c393', top: 'knob', bottom: 'feet', side: 'club' },
  raptor: { line: '#1f8c86', bg: '#d6f3ef', a: '#2fa8a0', b: '#9be0d8', corner: 'feather', bottom: 'feet', side: 'tail' },
  telur: { line: '#c99a1e', bg: '#fff4bf', a: '#f5cf4a', b: '#d9d3c4', top: 'shell', bottom: 'shell' }
};
const none = 'linear-gradient(transparent, transparent)';
const dinoArt = Object.fromEntries(Object.entries(DINOS).map(([name, v]) => {
  const colors = { o: '#3b1f12', a: v.a, b: v.b, w: '#fffaf0' };
  const size = v.corner && TOP[v.corner].length * (name === 'ptero' ? 4 : 3);
  const corners = v.corner && `${pixels(TOP[v.corner], colors)} left bottom / auto ${size}px no-repeat, ${pixels(TOP[v.corner], colors, true)} right bottom / auto ${size}px no-repeat`;
  const row = v.top && `${pixels(TOP[v.top], colors)} center bottom / auto ${TOP[v.top].length * 3}px repeat-x`;
  return [name, {
    ...v,
    topArt: [corners, row].filter(Boolean).join(', '),
    bottomArt: v.bottom ? `${pixels(BOTTOM[v.bottom], colors)} center top / auto 9px repeat-x` : none,
    sideArt: v.side ? `${pixels(SIDE[v.side], colors)} left bottom / contain no-repeat` : none
  }];
}));
const trex = dinoArt.trex;
const dinoVars = v => `--line: ${v.line}; --abg: ${v.bg}; --top: ${v.topArt}; --bottom: ${v.bottomArt}; --side: ${v.sideArt};`;
const topBg = `var(--top, ${trex.topArt})`;
const sideBg = `var(--side, ${trex.sideArt})`;
const chatDinos = Object.entries(dinoArt).map(([name, v]) => `body.theme-dino .overlay-item[data-animal="${name}"] { ${dinoVars(v)} }`).join('\n');
const featureOwners = (theme, list, vars) => Object.entries(list).map(([name, v], i) => {
  const cards = [`.spotlight-card.theme-${theme}[data-animal="${name}"]`, `.tt-alert-card.theme-${theme}[data-animal="${name}"]`];
  const pill = i < 4 ? `.theme-${theme} .platform-pill.${['total', 'twitch', 'youtube', 'tiktok'][i]}` : null;
  return [
    `${[...cards, pill].filter(Boolean).join(', ')} { ${vars(v)} }`,
    `${cards.join(', ')} { background: ${v.bg} !important; border-color: ${v.line} !important; }`,
    pill ? `${pill} { border-color: ${v.line} !important; }` : ''
  ].join('\n');
}).join('\n');
const featureAnimals = featureOwners('animal', animalArt, animalVars);
const featureDinos = featureOwners('dino', dinoArt, dinoVars);
// Kepala pixel tidak boleh dipotong bulat: telinganya ada di sudut gambar
const spriteRule = (scope, dir = 'animals') => `${scope} img[src*="/images/${dir}/"] { border: 0 !important; border-radius: 0 !important; box-shadow: none !important; background: none !important; object-fit: contain !important; }`;

const wave = uri(32, 14, `<path d='M0 0h32v2q-8 22-16 6Q8 24 0 2z'/>`);
const flame = uri(34, 60, `<path d='M34 2H20L6 0l12 20h16zM34 58H20L6 60l12-20h16z' fill='#d85a30'/><path d='M34 16L0 30l34 14z' fill='#ef9f27'/><path d='M34 23L14 30l20 7z' fill='#fac775'/>`, "preserveAspectRatio='none'");

// Warna overlay chat yang berbeda dari warna paket di fitur lain
const chatColors = {};

const shapes = {
  animal: t => `/* Telinga di atas dan ekor di samping, mengikuti hewan tiap penonton */
${t} #overlayChatContainer { gap: 34px; }
${t} .overlay-item { --card: var(--bg-custom, var(--abg, #fff8ee)); margin: 26px 30px 0 0; border: 3px solid var(--line, #e8862e); border-radius: 30px; background: var(--card); filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3)); }
${t} .overlay-item::before { content: ''; position: absolute; left: 14px; right: 14px; top: -31px; height: 30px; background: ${earBg}; }
${t} .overlay-item::after { content: ''; position: absolute; right: -30px; bottom: 2px; width: 30px; height: 36px; background: ${tailBg}; }
${spriteRule(t)}
${t} img.overlay-avatar[src*="/images/animals/"] { width: 46px !important; height: 46px !important; }
${chatAnimals}`,
  hantu: t => `/* Kain hantu: kubah di atas, ujung bawah bergelombang */
${t} #overlayChatContainer { gap: 22px; }
${t} .overlay-item { margin-bottom: 14px; padding: 14px 26px 6px 18px; border: 0; border-radius: 44px 44px 0 0; background: var(--card); filter: drop-shadow(0 0 7px rgba(175, 169, 236, 0.9)); }
${t} .overlay-item::after { content: ''; position: absolute; left: 0; right: 0; top: calc(100% - 1px); height: 14px; background: var(--card); -webkit-mask: ${wave} left top / 32px 14px repeat-x; mask: ${wave} left top / 32px 14px repeat-x; }`,
  angkasa: t => `/* Roket: hidung bulat di kanan, sirip dan api di kiri */
${t} #overlayChatContainer { gap: 14px; }
${t} .overlay-item { margin-left: 30px; padding: 10px 14px; padding-right: 50px !important; border: 3px solid #378add; border-left-width: 8px; border-radius: 8px 46px 46px 8px; background: var(--card); filter: drop-shadow(0 0 8px rgba(55, 138, 221, 0.55)); }
${t} .overlay-item::before { content: ''; position: absolute; right: calc(100% + 8px); top: -3px; bottom: -3px; width: 28px; background: ${flame} center / 100% 100% no-repeat; }
${t} #overlayChatContainer.direction-horizontal .overlay-item { padding-right: 46px !important; }
${t} .overlay-item::after { content: ''; position: absolute; right: 18px; top: 50%; width: 16px; height: 16px; margin-top: -11px; border: 3px solid #378add; border-radius: 50%; background: #b5d4f4; }`,
  jajanan: t => `/* Daun pisang berisi kertas alas kue */
${t} #overlayChatContainer { gap: 14px; }
${t} .overlay-item { margin: 0 14px; padding: 10px 16px; border: 3px solid #3b6d11; border-radius: 38px 6px 38px 6px; background: repeating-linear-gradient(62deg, transparent 0 16px, rgba(192, 221, 151, 0.55) 16px 18px), #639922; filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3)); }
${t} .overlay-item::before, ${t} .overlay-item::after { content: ''; position: absolute; top: 50%; width: 20px; height: 6px; margin-top: -3px; border-radius: 3px; background: #3b6d11; }
${t} .overlay-item::before { right: 100%; }
${t} .overlay-item::after { left: 100%; }
${t} .overlay-body { padding: 5px 12px; border-radius: 8px; background: var(--card); }`,
  dino: t => `/* Tiap dino punya siluet sendiri: hiasan atas, gigi atau kaki di bawah, ekor di samping */
${t} #overlayChatContainer { gap: 40px; }
${t} .overlay-item { --card: var(--bg-custom, var(--abg, #e4f3cf)); margin: 32px 46px 10px 0; border: 3px solid var(--line, #4e8a2a); border-radius: 14px; background: var(--card); filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3)); }
${t} .overlay-item::before { content: ''; position: absolute; left: 10px; right: 10px; bottom: calc(100% + 1px); height: 32px; background: ${topBg}; }
${t} .overlay-item::after { content: ''; position: absolute; left: calc(100% + 2px); bottom: 2px; width: 46px; height: 30px; background: ${sideBg}; }
${t} .overlay-body::before { content: ''; position: absolute; left: 16px; right: 16px; top: calc(100% + 1px); height: 9px; background: var(--bottom, ${trex.bottomArt}); }
${spriteRule(t, 'dino')}
${t} img.overlay-avatar[src*="/images/dino/"] { width: 46px !important; height: 46px !important; }
${chatDinos}`
};

for (const [id, base] of Object.entries(packs)) {
  const p = { ...base, ...chatColors[id] };
  const t = `body.theme-${id}`;
  fs.writeFileSync(path.join(root, 'css', 'themes', `${id}.css`), `/* Dibuat oleh scripts/build-theme-packs.cjs - jangan disunting langsung */
/* Warna teks bawaan paket; warna pilihan pengguna (inline di <html>) tetap menang */
html:not([style*="--text-custom"]) ${t} { --text-custom: ${p.text}; }
${t} .overlay-item {
  --card: var(--bg-custom, ${p.bg});
  position: relative;
  align-items: center;
  gap: 10px;
  color: var(--text-custom, ${p.text});
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  font-family: 'Fredoka', sans-serif;
  overflow: visible;
}
${t} .overlay-item.overlay-event,
${t} .overlay-item.highlighted,
${t} .overlay-item.is-redeem { --card: ${p.soft}; }
${t} .overlay-body { position: static; overflow: visible; min-width: 0; }
${t} .overlay-text,
${t} .overlay-message-content,
${t} .overlay-event-title { color: var(--text-custom, ${p.text}) !important; text-shadow: none; }
${t} .overlay-author-name { color: var(--author-custom, ${p.name}) !important; text-shadow: none; }
${t} .overlay-avatar { border: 0; border-radius: 50%; box-shadow: none; flex-shrink: 0; }
${shapes[id](t)}
`);
}

// Fitur lain: satu berkas berisi semua paket
const shared = Object.entries(packs).map(([id, p]) => {
  const t = `.theme-${id}`;
  const card = `.spotlight-card${t}`;
  const tt = [`.widget-gifter-wrap${t}`, `.widget-likes-wrap${t}`, `.widget-goals-wrap${t}`, `.tt-alert-card${t}`].join(', ');
  const has = list => list.map(c => `${t} ${c}`).join(', ');
  return `/* ===== ${id} ===== */
/* Sorotan komentar */
${card} { background: ${p.bg}; border: 3px solid ${p.accent}; border-radius: 24px; color: ${p.text}; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35); }
${card} .spotlight-tag { background: ${p.accent}; color: ${p.onAccent}; }
${card} .author-name { color: ${p.name} !important; }
${card} .author-handle, ${card} .spotlight-text { color: ${p.text}; text-shadow: none; }
${card} .timer-fill { background: ${p.accent}; }
${card} .spotlight-avatar { width: 56px; height: 56px; border: 0; background: none; }

/* Jumlah penonton */
${t} .viewers-widget, ${t} .platform-pill { background: ${p.bg}; border: 3px solid ${p.accent}; color: ${p.text}; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); }
${has(['.viewer-label', '.total-num', '.pill-num'])} { color: ${p.text}; }
${t} .platform-mini-dots { border-left-color: ${p.accent}; }
${t}:not(.layout-pills):not(.layout-minimal) .viewers-widget::before,
${t}.layout-minimal .viewers-widget::before,
${t} .platform-pill::before { content: ''; width: 30px; height: 30px; flex: none; background: ${img(p, p.first)} center / contain no-repeat; }
${t}.layout-card .viewers-widget::before { align-self: center; }
${['total', 'twitch', 'youtube', 'tiktok'].map((k, i) => `${t} .platform-pill.${k}::before { background-image: ${img(p, p.names[i])}; }`).join('\n')}

/* Subtitle */
${t} #subtitle { font-family: 'Fredoka', sans-serif; font-weight: 600; }
${t} #text { display: inline-block; position: relative; margin-left: 1.2em; background: var(--fill); border: 0.1em solid ${p.accent}; border-radius: 1.2em; padding: 0.35em 1em 0.35em 1.7em; box-shadow: 0 0.15em 0.5em rgba(0, 0, 0, 0.35); }
${t} #text::before { content: ''; position: absolute; left: -1em; top: 50%; translate: 0 -50%; width: 2.3em; height: 2.3em; background: ${img(p, p.first)} center / contain no-repeat; }
${t} .w.now { color: var(--a-now, ${p.name}); }

/* Rotator sosial media */
${t} .social-card { position: relative; margin-right: 26px; background: ${p.bg}; border: 3px solid ${p.accent}; border-radius: 9999px; color: ${p.text}; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3); }
${t} .social-label { color: ${p.name}; }
${t} .social-handle { color: ${p.text}; text-shadow: none; }
${t} .social-card::after { content: ''; position: absolute; right: -24px; top: -16px; width: 48px; height: 48px; background: ${img(p, p.first)} center / contain no-repeat; }

/* Widget TikTok */
${tt} { background: ${p.bg} !important; border: 3px solid ${p.accent} !important; border-radius: 24px !important; color: ${p.text} !important; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.3) !important; }
${has(['.widget-title', '.podium-name', '.gifter-item-name', '.gifter-item-rank', '.alert-title', '.alert-user', '.alert-detail', '.goal-title-text', '.goal-footer', '.goal-count-display', '.empty-state div'])} { color: ${p.text} !important; text-shadow: none !important; }
${has(['.podium-score', '.gifter-item-score', '.like-item-score', '.goal-pct-display'])} { color: ${p.name} !important; }
${has(['.widget-badge', '.goal-badge'])} { background: ${p.accent} !important; color: ${p.onAccent} !important; border-color: ${p.accent} !important; }
${has(['.gifter-item', '.like-item'])} { background: ${p.soft} !important; border-color: ${p.accent} !important; }
${t} .podium-block { background: ${p.soft} !important; color: ${p.name} !important; border-color: ${p.accent} !important; }
${t} .goal-bar-bg { background: ${p.soft} !important; }
${t} .goal-bar-fill { background: ${p.accent} !important; }
${has(['.gifter-item-avatar', '.podium-avatar', '.alert-avatar'])} { background: none; box-shadow: none; }
`;
}).join('\n');
// ---- Bentuk khas di fitur selain chat ----
const flameR = uri(34, 60, `<path d='M0 2h14l14-2-12 20H0zM0 58h14l14 2-12-20H0z' fill='#d85a30'/><path d='M0 16l34 14L0 44z' fill='#ef9f27'/><path d='M0 23l20 7-20 7z' fill='#fac775'/>`, "preserveAspectRatio='none'");

// acc: pseudo untuk hiasan utama; flame: sisi api roket; big: kartu besar (hiasan dan margin lebih lega)
function shape(id, p, T, { acc = '::before', extra = null, big = false, flame: side = 'left' } = {}) {
  const A = `${T}${acc}`;
  const on = (sel, css) => `${sel} { content: ''; position: absolute; display: block; flex: none; margin: 0; padding: 0; border: 0; border-radius: 0; transform: none; translate: none; animation: none; pointer-events: none; -webkit-mask: none; mask: none; box-shadow: none; inset: auto; ${css} }`;
  const box = css => `${T} { overflow: visible !important; ${css} }`;
  const w = big ? 3 : 2;
  if (id === 'animal') return [
    box(`border: 3px solid var(--line, #e8862e) !important; border-radius: ${big ? 34 : 30}px !important; margin-top: 30px !important;`),
    on(A, `left: 16px; right: 16px; bottom: calc(100% + 1px); height: 30px; background: ${earBg};`),
    extra && on(`${T}${extra}`, `left: calc(100% - 1px); bottom: 4px; width: 30px; height: 36px; background: ${tailBg};`)
  ];
  if (id === 'hantu') return [
    box(`border: 0 !important; border-radius: ${big ? '54px 54px' : '30px 30px'} 0 0 !important; margin-bottom: 16px !important; filter: drop-shadow(0 0 7px rgba(175, 169, 236, 0.9));`),
    on(A, `left: 0; right: 0; top: calc(100% - 1px); height: 14px; background: ${p.bg}; -webkit-mask: ${wave} left top / 32px 14px repeat-x; mask: ${wave} left top / 32px 14px repeat-x;`)
  ];
  if (id === 'angkasa') return [
    box(`border: 3px solid #378add !important; border-${side}-width: 8px !important; border-radius: ${side === 'left' ? '8px 46px 46px 8px' : '46px 8px 8px 46px'} !important; margin-${side}: 34px !important; padding-${side === 'left' ? 'right' : 'left'}: ${big ? 34 : 26}px !important; filter: drop-shadow(0 0 8px rgba(55, 138, 221, 0.55));`),
    on(A, `${side === 'left' ? 'right: calc(100% + 8px)' : 'left: calc(100% + 8px)'}; top: 50%; height: ${big ? 90 : 44}px; margin-top: -${big ? 45 : 22}px; width: 28px; background: ${side === 'left' ? flame : flameR} center / 100% 100% no-repeat;`),
    extra && on(`${T}${extra}`, `right: 16px; top: -11px; width: 16px; height: 16px; border: 3px solid #378add; border-radius: 50%; background: #b5d4f4;`)
  ];
  if (id === 'jajanan') return [
    box(`border: ${big ? 9 : 5}px solid #639922 !important; outline: 2px solid #3b6d11; outline-offset: -2px; border-radius: ${big ? '46px 8px 46px 8px' : '28px 5px 28px 5px'} !important; margin-left: 18px !important; margin-right: 18px !important; filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3));`),
    on(A, `right: calc(100% + ${big ? 8 : 4}px); top: 50%; width: 18px; height: 6px; margin-top: -3px; border-radius: 3px; background: #3b6d11;`),
    extra && on(`${T}${extra}`, `left: calc(100% + 8px); top: 50%; width: 18px; height: 6px; margin-top: -3px; border-radius: 3px; background: #3b6d11;`)
  ];
  return [
    box(`border: ${big ? 4 : 3}px solid var(--line, #4e8a2a) !important; border-radius: ${big ? 18 : 12}px !important; margin-top: 34px !important;${extra && big ? ' margin-right: 48px !important;' : ''} filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3));`),
    on(A, `left: 12px; right: 12px; bottom: calc(100% + 1px); height: 32px; background: ${topBg};`),
    extra && on(`${T}${extra}`, `left: calc(100% + 2px); bottom: 6px; width: 46px; height: 30px; background: ${sideBg};`)
  ];
}

const featureShapes = Object.entries(packs).map(([id, p]) => {
  const t = `.theme-${id}`;
  const add = (T, opts) => shape(id, p, T, opts).filter(Boolean).join('\n');
  return [
    `/* ===== bentuk ${id} ===== */`,
    add(`.spotlight-card${t}`, { acc: '::before', extra: '::after', big: true }),
    `.spotlight-card${t} .spotlight-timer-bar { left: 30px; right: 30px; width: auto; }`,
    add(`${t} .viewers-widget`, { acc: '::after' }),
    add(`${t} .platform-pill`, { acc: '::after' }),
    `${t}.layout-pills .viewers-widget { border: 0 !important; margin: 0 !important; filter: none; }\n${t}.layout-pills .viewers-widget::after { content: none; }\n${t} .viewers-widget, ${t} .platform-pill { position: relative; }`,
    add(`${t} #text`, { acc: '::after', flame: 'right' }),
    `${t} #text { margin-left: 1.2em !important; padding-left: 1.7em !important; }`,
    `${t}.layout-pills .viewers-widget { outline: 0; }`,
    `.tt-alert-card${t}, .widget-gifter-wrap${t}, .widget-likes-wrap${t}, .widget-goals-wrap${t} { max-width: min(420px, calc(100% - 68px)); margin-left: auto !important; margin-right: auto !important; }`,
    id === 'animal' || id === 'dino' ? `.spotlight-card${t} { margin-right: 32px !important; max-width: calc(100% - 40px); }` : '',
    `${t}.layout-minimal .viewers-widget { background: ${p.bg} !important; padding: 6px 16px; }`,
    `${t}.layout-minimal .viewers-widget * { text-shadow: none !important; }`,
    id === 'angkasa' ? `.spotlight-card${t}, .tt-alert-card${t}, .widget-gifter-wrap${t}, .widget-likes-wrap${t}, .widget-goals-wrap${t} { margin-top: 16px !important; }` : '',
    add(`${t} .social-card`, { acc: '::before' }),
    add(`.tt-alert-card${t}`, { acc: '::before', extra: '::after', big: true }),
    add(`.widget-gifter-wrap${t}`, { acc: '::before', extra: '::after', big: true }),
    add(`.widget-likes-wrap${t}`, { acc: '::before', extra: '::after', big: true }),
    add(`.widget-goals-wrap${t}`, { acc: '::before', extra: '::after', big: true }),
    `.widget-gifter-wrap${t}, .widget-likes-wrap${t}, .widget-goals-wrap${t}, .tt-alert-card${t} { position: relative; }`
  ].join('\n');
}).join('\n');

fs.writeFileSync(path.join(root, 'css', 'theme-packs.css'), `/* Dibuat oleh scripts/build-theme-packs.cjs - jangan disunting langsung */\n${shared}\n${featureShapes}\n${featureAnimals}\n${featureDinos}\n${spriteRule('.theme-animal')}\n${spriteRule('.theme-dino', 'dino')}\n`);

// Daftar maskot untuk dipakai overlay
fs.writeFileSync(path.join(root, 'js', 'theme-packs.js'), `// Dibuat oleh scripts/build-theme-packs.cjs. Maskot dipilih tetap berdasarkan nama penonton.
window.ThemePacks = (function () {
  const packs = ${JSON.stringify(Object.fromEntries(Object.entries(packs).map(([id, p]) => [id, { dir: p.dir, ext: p.ext || 'svg', names: p.names }])))};
  function index(name, count = 4) {
    let hash = 0;
    for (const ch of String(name || '').toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return hash % count;
  }
  const has = theme => Object.prototype.hasOwnProperty.call(packs, theme);
  const src = (theme, name) => {
    const pack = packs[theme];
    return \`/images/\${pack.dir}/\${pack.names[index(name, pack.names.length)]}.\${pack.ext}\`;
  };

  // Tandai kartu dengan hewan pemilik gambarnya, supaya telinga, ekor, dan warnanya ikut
  const mark = img => {
    const card = img.closest('.overlay-item, .spotlight-card, .tt-alert-card');
    if (!card) return;
    const found = /\\/images\\/(?:animals|dino)\\/([a-z]+)\\.png/.exec(img.getAttribute('src') || '');
    if (found) card.dataset.animal = found[1];
    else if (/avatar/i.test(img.className)) delete card.dataset.animal;
  };
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') { if (change.target.tagName === 'IMG') mark(change.target); continue; }
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'IMG') mark(node);
        else node.querySelectorAll('img').forEach(mark);
      }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

  return { has, index, src };
})();
`);
console.log('paket dibuat:', Object.keys(packs).join(', '));
