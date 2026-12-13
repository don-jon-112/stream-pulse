// Pengatur kamera game memancing: menentukan kolam mana yang tampil di overlay.
// Tanpa permintaan, kamera berkeliling. Permintaan diantre menurut prioritas (angka kecil = lebih dulu).
const PRIORITY = { legend: 1, upgrade: 2, saya: 3, join: 4 };
const MIN_SHOT_MS = 4000;
const MAX_QUEUE = 20;
const STALE_MS = 90000;
const LEGEND_GAP_MS = 20000; // jeda minimal antar lompatan legenda, agar kamera tidak terus direbut
const MAX_STREAK = 4;   // setelah sekian permintaan berturut-turut, selipkan satu giliran keliling

export class CameraDirector {
  constructor(game) {
    this.game = game;
    this.reset();
    this.lastSaya = new Map();
  }

  reset() {
    this.queue = [];
    this.shot = null;
    this.streak = 0;
    this.tourCursor = -1;
    this.nextText = '';
    this.legendAllowedAt = 0;
  }

  /** Minta kamera ke kolam seorang pemain. Permintaan untuk kolam yang sama digabung. */
  request(type, id, diamonds = 0) {
    const a = this.game.active.get(id);
    if (!a) return false;
    const now = this.game.clock();
    if (type === 'saya') {
      if (now - (this.lastSaya.get(id) ?? -Infinity) < this.game.settings.sayaCooldown * 1000) return false;
      this.lastSaya.set(id, now);
    }
    if (type === 'legend') {
      if (now < this.legendAllowedAt) return false;
      this.legendAllowedAt = now + this.game.settings.legendSeconds * 1000 + LEGEND_GAP_MS;
    }
    const item = this.queue.find(q => q.pond === a.pond);
    if (item) {
      item.ids.add(id);
      item.diamonds = Math.max(item.diamonds || 0, diamonds);
      if (PRIORITY[type] < PRIORITY[item.type]) item.type = type;
      return true;
    }
    this.queue.push({ type, pond: a.pond, ids: new Set([id]), at: now, diamonds });
    if (this.queue.length > MAX_QUEUE) {
      this.sortQueue();
      this.queue.pop();
    }
    return true;
  }

  sortQueue() {
    // Gift lebih besar didahulukan di antara sesama upgrade
    this.queue.sort((x, y) => PRIORITY[x.type] - PRIORITY[y.type] || (y.diamonds || 0) - (x.diamonds || 0) || x.at - y.at);
  }

  duration(type) {
    const s = this.game.settings;
    return { legend: s.legendSeconds, upgrade: s.upgradeSeconds, saya: s.sayaSeconds, join: s.joinSeconds, tour: s.tourSeconds }[type] * 1000;
  }

  state() {
    const s = this.shot;
    if (!s) return { pond: 0, type: 'tour', ids: [], seconds: 0, next: [] };
    return { pond: s.pond, type: s.type, ids: [...s.ids], seconds: Math.max(0, (s.until - this.game.clock()) / 1000), next: this.nextNames() };
  }

  nextNames() {
    this.sortQueue();
    return this.queue.flatMap(q => [...q.ids]).slice(0, 3).map(id => this.game.active.get(id)?.name).filter(Boolean);
  }

  tick() {
    const now = this.game.clock();
    const occupied = this.game.occupiedPonds();
    // Buang permintaan basi dan pemain yang sudah pergi
    this.queue = this.queue.filter(q => {
      for (const id of q.ids) if (this.game.active.get(id)?.pond !== q.pond) q.ids.delete(id);
      return q.ids.size && (q.type === 'legend' || now - q.at <= STALE_MS);
    });

    const cur = this.shot;
    const legendWaiting = this.queue.some(q => q.type === 'legend');
    let change = !cur || now >= cur.until || (legendWaiting && cur.type !== 'legend');
    if (!change && now - cur.start >= MIN_SHOT_MS) {
      change = (cur.type === 'tour' && this.queue.length > 0) || (occupied.length > 0 && !occupied.includes(cur.pond));
    }
    if (change) this.choose(now, occupied);

    const next = this.nextNames();
    if (next.join('|') !== this.nextText) {
      this.nextText = next.join('|');
      this.game.emit('fish:next', next);
    }
  }

  choose(now, occupied) {
    const cur = this.shot;
    // Giliran yang baru sebentar lalu dipotong ikan legenda dikembalikan ke antrean
    if (cur && cur.type !== 'tour' && cur.type !== 'legend' && now < cur.until && now - cur.start < 3000) {
      this.queue.push({ type: cur.type, pond: cur.pond, ids: cur.ids, at: cur.at });
    }
    this.sortQueue();
    const urgent = this.queue[0]?.type === 'legend';
    let shot;
    if (this.queue.length && (urgent || this.streak < MAX_STREAK || occupied.length <= 1)) {
      const item = this.queue.shift();
      this.streak++;
      shot = { type: item.type, pond: item.pond, ids: item.ids, at: item.at };
    } else {
      const pond = occupied.find(p => p > this.tourCursor) ?? occupied[0] ?? 0;
      this.tourCursor = pond;
      this.streak = 0;
      shot = { type: 'tour', pond, ids: new Set(), at: now };
    }
    shot.start = now;
    shot.until = now + this.duration(shot.type);
    this.shot = shot;
    const same = cur && cur.pond === shot.pond && cur.type === 'tour' && shot.type === 'tour';
    if (!same) this.game.emit('fish:camera', this.state());
  }
}
