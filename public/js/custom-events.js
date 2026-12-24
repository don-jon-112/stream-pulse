// Daftar pemicu Custom Overlay dan variabel yang dimiliki tiap pemicu. Dipakai editor dan overlay.
const AVATAR = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"%3E%3Ccircle cx="5" cy="5" r="5" fill="%23818cf8"/%3E%3C/svg%3E';

export const COMMON = {
  name: 'Nama pengirim / pelaku',
  avatar: 'URL foto profil (lingkaran polos kalau tidak ada)',
  platform: 'twitch, youtube, atau tiktok',
  event: 'Jenis kejadian, misalnya raid atau gift',
  detail: 'Kalimat ringkas bawaan StreamPulse'
};

// value = variabel yang dibandingkan dengan "Minimal nilai"
const t = (label, vars, sample, value) => ({ label, vars, sample, value });
const chat = t('Chat', { message: 'Isi pesan', username: 'Username' }, { message: 'Halo, selamat malam!', username: 'penonton' });

export const TRIGGERS = {
  twitch: {
    raid: t('Raid', { viewers: 'Jumlah penonton yang dibawa' }, { name: 'SiPengraid', viewers: 125 }, 'viewers'),
    cheer: t('Bits', { bits: 'Jumlah bits', message: 'Pesan bits' }, { name: 'SiDermawan', bits: 500, message: 'Semangat!' }, 'bits'),
    follow: t('Follow (perlu Login Twitch)', {}, { name: 'PengikutBaru' }),
    subscription: t('Sub baru', { plan: 'Tier langganan', message: 'Pesan' }, { name: 'SubBaru', plan: 'Tier 1', message: 'Halo!' }),
    resub: t('Resub', { months: 'Total bulan', message: 'Pesan' }, { name: 'SiSetia', months: 7, message: 'Lanjut!' }, 'months'),
    subgift: t('Gift sub', { recipient: 'Penerima sub' }, { name: 'SiBaik', recipient: 'Beruntung' }),
    submysterygift: t('Gift sub massal', { count: 'Jumlah sub dibagikan' }, { name: 'SiSultan', count: 10 }, 'count'),
    redeem: t('Redeem Channel Points (perlu Login Twitch)', { reward: 'Nama reward', cost: 'Harga poin', message: 'Isian penonton' }, { name: 'Penukar', reward: 'Minum air', cost: 500, message: 'Minum dulu' }, 'cost'),
    chat
  },
  youtube: {
    superchat: t('Super Chat', { amount: 'Nominal (teks, mis. Rp20.000)', message: 'Pesan' }, { name: 'SiPemberi', amount: 'Rp20.000', message: 'Semangat!' }),
    supersticker: t('Super Sticker', { amount: 'Nominal (teks)', sticker: 'URL gambar stiker' }, { name: 'SiStiker', amount: 'Rp10.000', sticker: AVATAR }),
    jewels: t('Jewels', { amount: 'Jumlah Jewels (teks)', message: 'Pesan' }, { name: 'SiPermata', amount: '100 Jewels', message: 'Halo' }),
    member: t('Member', { message: 'Teks keanggotaan' }, { name: 'MemberBaru', message: 'Selamat bergabung' }),
    gift_member: t('Gift membership', { message: 'Teks hadiah' }, { name: 'SiBaik', message: 'Menghadiahkan 5 membership' }),
    chat
  },
  tiktok: {
    gift: t('Gift', { gift: 'Nama gift', giftImage: 'URL gambar gift', count: 'Jumlah dalam combo', diamonds: 'Total diamond' }, { name: 'SiSultan', gift: 'Rose', giftImage: AVATAR, count: 10, diamonds: 10 }, 'diamonds'),
    like: t('Like (dikumpulkan per 2,5 detik)', { likes: 'Jumlah like' }, { name: 'TukangTap', likes: 50 }, 'likes'),
    follow: t('Follow', { username: 'Username TikTok' }, { name: 'PengikutBaru', username: 'pengikut' }),
    share: t('Share', { username: 'Username TikTok' }, { name: 'SiPenyebar', username: 'penyebar' }),
    chat
  }
};

export const sampleData = (platform, event) => ({
  platform, event, avatar: AVATAR, detail: `${TRIGGERS[platform][event].label} (contoh)`, ...TRIGGERS[platform][event].sample
});

// Event mentah dari server -> { platform, event, data } dengan nama variabel yang seragam, atau null
export function normalize(raw, kind) {
  const platform = raw?.platform;
  const event = kind === 'chat' ? 'chat' : raw?.eventType;
  if (!TRIGGERS[platform]?.[event]) return null;
  // Gift yang ikut dikirim sebagai chat sudah ditangani oleh event gift
  if (kind === 'chat' && raw.isGift) return null;
  // Combo gift TikTok hanya dipicu sekali, saat combo selesai
  if (event === 'gift' && raw.streakActive) return null;

  const author = typeof raw.author === 'object' && raw.author ? raw.author : { name: raw.author };
  const data = {
    platform, event,
    name: author.name || 'Penonton',
    username: author.username || raw.authorUsername || author.name || '',
    avatar: author.avatar || raw.avatar || AVATAR,
    detail: raw.detail || raw.text || '',
    message: kind === 'chat' ? raw.text || '' : raw.message || ''
  };
  for (const key of ['viewers', 'bits', 'months', 'plan', 'recipient', 'count', 'reward', 'cost']) {
    if (raw[key] !== undefined) data[key] = raw[key];
  }
  if (platform === 'youtube') {
    data.amount = raw.detail || '';
    data.sticker = raw.stickerUrl || '';
  }
  if (event === 'gift') {
    data.gift = raw.giftName || 'Gift';
    data.giftImage = raw.giftPictureUrl || AVATAR;
    data.count = raw.streak || raw.count || 1;
    data.diamonds = raw.totalDiamonds ?? raw.diamonds ?? 0;
  }
  if (event === 'like') data.likes = raw.count || 0;
  return { platform, event, data };
}
