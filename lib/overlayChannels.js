// Channel akun pemilik adalah acuan untuk overlay miliknya (sama seperti dock).
// Mengembalikan null bila akun belum punya channel sama sekali, agar channel yang
// tersimpan di slot overlay tetap dipakai (data lama).
export function getOwnerChannels(user) {
  const c = user?.channels || {};
  const channels = {
    twitch: String(c.twitch || '').trim(),
    youtube: String(c.youtube || '').trim(),
    tiktok: String(c.tiktok || '').trim()
  };
  return channels.twitch || channels.youtube || channels.tiktok ? channels : null;
}
