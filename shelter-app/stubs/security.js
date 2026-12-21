// Pengganti lib/security.js: tidak ada akun. Hanya jendela aplikasi ini yang tahu token-nya,
// jadi situs lain yang dibuka di browser tidak bisa mengendalikan game.
export function getUserFromReq(req, usersData) {
  const token = process.env.SHELTER_TOKEN;
  if (!token || req.headers['x-user-token'] !== token) return null;
  return Object.values(usersData || {})[0] || { username: 'joo_nathan' };
}

export function getUserTikTokSessionId() {
  return '';
}
