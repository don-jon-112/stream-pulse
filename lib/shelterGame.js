// Game adopsi kucing Shelter Meong untuk TikTok LIVE. Server yang menghitung permainan (antrean, wawancara,
// penilaian, gacha, pencapaian); overlay OBS hanya menampilkan. Pola dan penyimpanannya mengikuti game memancing.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { readJsonFile, writeJsonFile, USERS_FILE } from './db.js';
import { getUserFromReq, getUserTikTokSessionId } from './security.js';
import {
  RARITIES, CATALOG, CATALOG_BY_ID, CATALOG_COUNT, RARITY_ORDER, AURAS, TITLES, LEVEL_TITLES, ACHIEVEMENTS,
  needFor, verdictOf, rollRarity, rollCat, checkAnswer, QUESTIONS, PERSONALITIES, auraFor, CARE, CARE_XP, catNeed, sanitizeAnswer, SIM_NAMES, SIM_ANSWERS, hasBlocked
} from './shelterData.js';
import { createGrader, heuristicGrade, templateReply } from './shelterLLM.js';

const SHELTER_FILE = path.join(path.dirname(USERS_FILE), 'shelter.json');
const LOG_FILE = path.join(path.dirname(USERS_FILE), 'shelter-wawancara.jsonl');
const BLOCKLIST_FILE = path.join(path.dirname(USERS_FILE), 'shelter-blocklist.txt');
const OWNERS = String(process.env.SHELTER_OWNERS || process.env.FISHING_OWNERS || 'joo_nathan')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

// [default, minimum, maksimum]
const SETTING_RULES = {
  passTotal:         [60, 30, 100],   // skor total minimal untuk layak
  minResponsibility: [4, 0, 10],      // skor tanggung jawab minimal
  answerSeconds:     [30, 10, 120],   // waktu menunggu jawaban jika belum ada
  minWords:          [3, 1, 10],
  minChars:          [12, 3, 80],
  careSeconds:       [300, 0, 3600],  // jeda !makan / !main per penonton
  bowlTarget:        [1000, 0, 10000000], // like untuk memanggil kucing langka; 0 = mati
  failCooldown:      [5, 0, 60],      // menit setelah belum layak
  timeoutCooldown:   [2, 0, 60],      // menit setelah tidak menjawab
  winCooldown:       [90, 0, 3600],   // detik sebelum yang sudah adopsi boleh antre lagi
  queueMax:          [500, 20, 5000],
  giftSmall:         [1, 1, 1000000],     // koin: naik 3 posisi
  giftMed:           [30, 1, 1000000],    // naik 10 posisi
  giftBig:           [100, 1, 1000000],   // langsung posisi 1
  giftVip:           [500, 0, 1000000],   // posisi 1 + panggung emas; 0 = mati
  stepSmall:         [3, 1, 100],
  stepMed:           [10, 1, 100],
  bigCutMinutes:     [10, 0, 120],        // jeda salip besar per penonton
  epicPity:          [30, 0, 1000],       // 0 = tanpa pity
  legendPity:        [100, 0, 5000],
  llmMode:           [0, 0, 3],           // 0 otomatis, 1 lokal saja, 2 cloud saja, 3 template saja
  popupSeconds:      [8, 3, 30],
  popupGap:          [30, 0, 600],        // jeda !kucingku/!pencapaian per orang (detik)
  toastSeconds:      [4, 2, 12],
  tickerSeconds:     [30, 5, 300],
  safeTop:           [4, 0, 20],
  safeBottom:        [18, 0, 35],
  sfxVolume:         [60, 0, 100]
};
const TICK_MS = 500;
const SAVE_EVERY_MS = 5000;
const FIT_BONUS = 10;      // tambahan skor jika jawaban pas dengan sifat kucing bintang
const SIM_TYPE_MS = 2500;  // bot "mengetik" sebelum menjawab
const JOIN_RE = /^(mau\s+)?adopsi\b|^mau\s+kucing\b/i;
const CALL_MS = 2600;
const READ_MS = 4200;      // jawaban dibaca Bu Sari
const THINK_MIN_MS = 2600; // minimal "sedang menilai"
const GRADE_MAX_MS = 14000;
const SCORE_MS = 4200;     // panel skor muncul bertahap
const VERDICT_MS = 3600;   // stempel LAYAK / BELUM
const FEEDBACK_MS = 5500;
const TIMEOUT_MS = 4000;
const MSG_GAP_MS = 2000;
const SHORT_NUDGE_MS = 120000;
const COOLDOWN_NUDGE_MS = 60000;
const CHEER_GAP_MS = 8000;
const SESSION_GAP_MS = 3 * 3600000;
const YARD_MAX = 12;
const PAGE_CATS = 12, PAGE_ACH = 8;
const VIRTUAL_SOCKET_PREFIX = 'shelter:';
const RANK_MS = 60000;
const SIM_PREFIX = 'sim_';

export const isSim = (id) => String(id).startsWith(SIM_PREFIX);
const cleanText = (v, max = 40) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);

export function cleanSettings(input = {}) {
  const out = {};
  for (const [key, [def, min, max]] of Object.entries(SETTING_RULES)) {
    const n = Math.round(Number(input[key]));
    out[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  }
  return out;
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const LLM_MODES = ['auto', 'lokal', 'cloud', 'template'];

export class ShelterGame {
  constructor({ settings = {}, key = '', viewers = {}, catSeq = 0, sessionId = 1, lastActive = 0, announcements = [], bowl = {} } = {},
    emit = () => {}, clock = () => Date.now(), { grader = createGrader(), random = Math.random, blocklist = [], log = () => {} } = {}) {
    this.settings = cleanSettings(settings);
    this.key = key || crypto.randomBytes(16).toString('hex');
    this.emit = emit;
    this.clock = clock;
    this.grader = grader;
    this.random = random;
    this.blocklist = blocklist;
    this.log = log;
    this.viewers = new Map(Object.entries(viewers));
    this.catSeq = catSeq;
    this.sessionId = sessionId;
    this.lastActive = lastActive;
    this.announcements = announcements;
    this.queue = [];                 // entri yang menunggu (urutan panggilan)
    this.entries = new Map();        // viewerId -> entri (menunggu atau sedang dilayani)
    this.desks = [{ id: 0, iv: null }];    // satu panggung
    this.bowl = { count: Number(bowl.count) || 0, ready: !!bowl.ready };
    this.bowlText = '';
    this.timers = [];
    this.popups = [];
    this.popupFreeAt = 0;
    this.stageFreeAt = 0;            // layar reveal dipakai bergantian supaya efek tidak tumpang tindih
    this.toastFreeAt = 0;
    this.paused = false;
    this.forceRarity = null;         // untuk simulasi: kucing berikutnya berrarity ini
    this.queueText = '';
    this.rank = { at: -Infinity, map: new Map() };
    this.dirty = false;
    this.yard = this.buildYard();
    this.seenMessages = new Set();
  }

  // ---------- Penonton ----------
  profile(user) {
    let v = this.viewers.get(user.id);
    const name = hasBlocked(user.name || '', this.blocklist) ? 'Penonton' : cleanText(user.name || user.username || 'Penonton', 24);
    if (!v) {
      v = {
        id: user.id, name, avatar: user.avatar || '', xp: 0, level: 1, points: 0, title: 'pendatang_baru', titles: ['pendatang_baru'],
        cats: [], seen: [], pity: { epic: 0, legendary: 0 }, streak: 0, ach: {}, sessions: [], lastSession: 0,
        cooldownUntil: 0, winAt: 0, first: this.clock(), last: this.clock()
      };
      this.viewers.set(user.id, v);
    } else {
      v.name = name || v.name;
      if (user.avatar) v.avatar = user.avatar;
    }
    v.last = this.clock();
    this.dirty = true;
    return v;
  }

  touch(v) {
    const now = this.clock();
    if (this.lastActive && now - this.lastActive > SESSION_GAP_MS) this.sessionId++;
    this.lastActive = now;
    if (v.lastSession !== this.sessionId) {
      v.lastSession = this.sessionId;
      v.sessions.push(this.sessionId);
      if (v.sessions.length > 50) v.sessions.shift();
      this.achieve(v, 'sessions', { value: v.sessions.length });
    }
  }

  newSession() { this.sessionId++; this.dirty = true; }

  publicViewer(v) {
    return { id: v.id, name: v.name, avatar: v.avatar, title: TITLES[v.title]?.name || '', level: v.level };
  }

  catView(c) {
    const m = CATALOG_BY_ID.get(c.catalogId) || CATALOG[0];
    return { id: c.id, name: c.name, rarity: c.rarity, aura: c.aura, personality: c.personality, level: c.level || 1, base: m.base, model: { id: m.id, c1: m.c1, c2: m.c2, pattern: m.pattern }, at: c.at };
  }

  buildYard() {
    const all = [];
    for (const v of this.viewers.values()) for (const c of v.cats) all.push({ owner: v.name, ownerId: v.id, cat: this.catView(c) });
    return all.sort((a, b) => b.cat.at - a.cat.at).slice(0, YARD_MAX).reverse();
  }

  // ---------- XP, level, pencapaian ----------
  /** Tambah poin (= XP kumulatif). Mengembalikan daftar kenaikan level. */
  addPoints(v, n) {
    const ups = [];
    if (!n) return ups;
    v.points += n;
    v.xp += n;
    while (v.xp >= needFor(v.level)) {
      v.xp -= needFor(v.level);
      v.level++;
      ups.push(v.level);
      const t = LEVEL_TITLES[v.level];
      if (t && !v.titles.includes(t)) v.titles.push(t);
    }
    return ups;
  }

  /** Satu kejadian game: perbarui semua pencapaian yang peduli kejadian ini. Hasilnya daftar pencapaian yang baru selesai. */
  achieve(v, event, payload = {}) {
    const done = [];
    for (const a of ACHIEVEMENTS) {
      if (a.event !== event) continue;
      const st = v.ach[a.id] ||= { p: 0, at: null };
      if (st.at) continue;
      if (a.mode === 'set') st.p = Math.max(st.p, Number(payload.value) || 0);
      else if (!a.when || a.when(payload)) st.p++;
      else continue;
      if (st.p < a.target) continue;
      st.p = a.target;
      st.at = this.clock();
      const unlocked = [];
      if (a.title && !v.titles.includes(a.title)) { v.titles.push(a.title); unlocked.push(TITLES[a.title].name); }
      const ups = this.addPoints(v, a.points || 0);
      done.push({ id: a.id, icon: a.icon, name: a.name, title: unlocked[0] || '', points: a.points || 0, levelUps: ups });
    }
    if (done.length) this.toast(v, done);
    this.dirty = true;
    return done;
  }

  /** Toast pencapaian: bergantian, maksimal 3 beruntun, sisanya digabung. */
  toast(v, list) {
    const shown = list.slice(0, 3), rest = list.length - shown.length;
    const items = shown.map(a => ({ kind: 'ach', icon: a.icon, text: a.name, sub: a.title ? `judul baru: ${a.title}` : a.points ? `+${a.points} poin` : '' }));
    if (rest > 0) items.push({ kind: 'more', icon: '✨', text: `+${rest} pencapaian lainnya`, sub: '' });
    for (const item of items) this.pushToast(v, item);
  }

  pushToast(v, item) {
    const gap = this.settings.toastSeconds * 1000;
    const at = Math.max(this.clock(), this.toastFreeAt, this.stageFreeAt);
    this.toastFreeAt = at + gap + 250;
    this.later(at - this.clock(), () => this.emit('shelter:toast', { viewer: this.publicViewer(v), ms: gap, ...item }));
  }

  later(ms, fn) { this.timers.push({ at: this.clock() + Math.max(0, ms), fn }); }

  // ---------- Pesan chat ----------
  isDuplicate(id) {
    if (!id) return false;
    if (this.seenMessages.has(id)) return true;
    this.seenMessages.add(id);
    if (this.seenMessages.size > 5000) this.seenMessages = new Set([...this.seenMessages].slice(-2500));
    return false;
  }

  onChat(user, text = '') {
    const now = this.clock();
    const v = this.profile(user);
    this.touch(v);
    if (now - (v.msgAt ?? -Infinity) < MSG_GAP_MS) return;
    v.msgAt = now;
    const raw = String(text).trim();
    if (raw.startsWith('!')) this.command(v, raw);
    else this.onAnswer(v, raw);
  }

  inCooldown(v) { return this.clock() < v.cooldownUntil || this.clock() < v.winAt; }

  nudge(v, key, gap, text) {
    const now = this.clock();
    v.nudges ||= {};
    if (now - (v.nudges[key] ?? -Infinity) < gap) return;
    v.nudges[key] = now;
    this.emit('shelter:nudge', { id: v.id, name: v.name, text });
  }

  join(v) {
    if (this.entries.has(v.id)) return;
    if (this.inCooldown(v)) {
      const left = Math.max(v.cooldownUntil, v.winAt) - this.clock();
      const win = this.clock() < v.winAt && this.clock() >= v.cooldownUntil;
      this.nudge(v, 'cooldown', COOLDOWN_NUDGE_MS, win ? `Kamu baru saja adopsi, ${v.name}. Beri kesempatan yang lain dulu ya!` : `Sabar ya ${v.name}, Bu Sari tunggu ${Math.max(1, Math.ceil(left / 60000))} menit lagi.`);
      return;
    }
    if (this.queue.length >= this.settings.queueMax) return;
    this.queue.push(this.newEntry(v));
    this.emit('shelter:join', { id: v.id, name: v.name });
    this.emitQueue();
  }

  /** Chat biasa hanya berarti sesuatu saat penontonnya sedang di panggung: itulah jawabannya. */
  onAnswer(v, raw) {
    const s = this.settings;
    const entry = this.entries.get(v.id);
    const iv = entry && this.ivOf(v.id);
    if (!iv) { if (!entry && JOIN_RE.test(raw)) this.join(v); return; }
    if (entry.answer || !['calling', 'asking'].includes(iv.phase)) return;
    const check = checkAnswer(raw, { minWords: s.minWords, minChars: s.minChars, blocklist: this.blocklist });
    if (!check.ok) {
      if (check.reason === 'short') this.nudge(v, 'short', SHORT_NUDGE_MS, `Ceritakan lebih lengkap ya, ${v.name}.`);
      return;
    }
    entry.answer = check.text;
    this.startGrade(iv);
    if (iv.phase === 'asking') this.setPhase(iv.desk, 'answered', READ_MS);
  }

  newEntry(v) {
    const entry = { id: v.id, name: v.name, answer: '', state: 'QUEUED', joinedAt: this.clock(), vip: false, big: 0, boost: 0, grade: null };
    this.entries.set(v.id, entry);
    return entry;
  }

  // ---------- Kucing bintang & penilaian ----------
  /** Kucing bintang disimpan pada penontonnya sampai diadopsi, jadi gagal lalu antre lagi tidak mengundi ulang. */
  starFor(v) {
    const s = this.settings;
    const pick = (list) => list[Math.floor(this.random() * list.length)];
    let forced = this.forceRarity;
    this.forceRarity = null;
    let fromBowl = false;
    if (!forced && this.bowl.ready && !['epic', 'legendary'].includes(v.star?.rarity)) {
      forced = this.random() < 0.1 ? 'legendary' : 'epic';
      fromBowl = true;
      this.bowl = { count: 0, ready: false };
    }
    if (forced || !v.star) {
      const rarity = forced || rollRarity(0, v.pity, this.random, { epicPity: s.epicPity, legendPity: s.legendPity });
      const cat = rollCat(rarity, 'lainnya', this.random);
      const personality = pick(PERSONALITIES);
      v.star = { catalogId: cat.catalogId, name: cat.name, rarity, personality, question: pick(QUESTIONS[personality]).replace('{nama}', cat.name), fromBowl };
      this.dirty = true;
    }
    return v.star;
  }

  starView(star) {
    const m = CATALOG_BY_ID.get(star.catalogId) || CATALOG[0];
    return { name: star.name, rarity: star.rarity, personality: star.personality, base: m.base, model: { id: m.id }, fromBowl: !!star.fromBowl };
  }

  startGrade(iv) {
    const entry = iv.entry;
    const grade = entry.grade = { status: 'pending', result: null };
    const viewer = this.viewers.get(entry.id);
    const ctx = { question: iv.star.question, personality: iv.star.personality };
    const settle = (result) => { grade.result = result; grade.status = 'done'; };
    Promise.resolve().then(() => this.grader(entry.answer, viewer?.name || entry.name, ctx)).then(settle, () => settle(heuristicGrade(entry.answer, ctx.personality)));
  }

  // ---------- Perintah ----------
  command(v, raw) {
    const [cmd, ...args] = raw.slice(1).trim().split(/\s+/);
    const name = String(cmd || '').toLowerCase();
    const now = this.clock();
    if (name === 'semangat') {
      if (now - (v.cheerAt ?? -Infinity) < CHEER_GAP_MS) return;
      v.cheerAt = now;
      const iv = this.desks[0].iv;
      this.emit('shelter:cheer', { name: v.name, target: iv ? iv.entry.name : '' });
      this.achieve(v, 'cheer');
      return;
    }
    if (name === 'adopsi' || name === 'mau') { this.join(v); return; }
    if (CARE[name]) { this.care(v, name, args.join(' ')); return; }
    if (!['kucingku', 'pencapaian', 'judul'].includes(name)) return;
    if (name === 'judul' && args.length) { this.setTitle(v, args.join(' ')); return; }
    if (now - (v.popupAt ?? -Infinity) < this.settings.popupGap * 1000) return;
    v.popupAt = now;
    const page = Math.max(1, Math.floor(Number(args[0])) || 1);
    this.queuePopup(name === 'kucingku' ? this.collectionData(v, page) : name === 'pencapaian' ? this.achievementData(v, page) : this.titleData(v));
  }

  care(v, action, wanted = '') {
    if (!v.cats.length) { this.nudge(v, 'care', 60000, `${v.name}, kamu belum punya kucing. Ketik !adopsi dulu ya!`); return; }
    const now = this.clock();
    v.care ||= {};
    if (now - (v.care[action] ?? -Infinity) < this.settings.careSeconds * 1000) return;
    v.care[action] = now;
    const cat = v.cats.find(c => norm(c.name) === norm(wanted)) || v.cats[0];
    cat.level ||= 1;
    cat.xp = (cat.xp || 0) + CARE_XP;
    let up = false;
    while (cat.xp >= catNeed(cat.level)) { cat.xp -= catNeed(cat.level); cat.level++; up = true; }
    const ups = this.addPoints(v, up ? 25 : 5);
    this.emit('shelter:care', { viewer: this.publicViewer(v), cat: this.catView(cat), action, icon: CARE[action].icon, level: cat.level, up });
    for (const lv of ups) this.pushToast(v, { kind: 'level', icon: '⬆️', text: `Naik ke level ${lv}!`, sub: '' });
    this.achieve(v, 'care');
  }

  // ---------- Mangkuk bersama ----------
  onLike(count = 1) {
    const target = this.settings.bowlTarget;
    count = Math.floor(Number(count) || 0);
    if (!target || this.bowl.ready || count <= 0) return;
    this.bowl.count = Math.min(target, this.bowl.count + count);
    this.dirty = true;
    if (this.bowl.count >= target) {
      this.bowl.ready = true;
      this.emit('shelter:bowlfull', { text: 'Mangkuk penuh! Kucing langka datang untuk giliran berikutnya 🎉' });
      this.emitBowl();
    }
  }

  bowlView() { return { count: this.bowl.count, target: this.settings.bowlTarget, ready: this.bowl.ready }; }

  emitBowl() {
    const view = this.bowlView();
    const text = JSON.stringify(view);
    if (text === this.bowlText) return;
    this.bowlText = text;
    this.emit('shelter:bowl', view);
  }

  setTitle(v, wanted) {
    const w = norm(wanted).replace(/^<|>$/g, '');
    const id = v.titles.find(t => norm(TITLES[t]?.name) === w) || v.titles.find(t => norm(TITLES[t]?.name).startsWith(w));
    if (!id) { this.nudge(v, 'title', 5000, `${v.name}, judul "${wanted.slice(0, 24)}" belum terbuka. Ketik !judul untuk melihat daftarmu.`); return; }
    v.title = id;
    this.dirty = true;
    this.pushToast(v, { kind: 'title', icon: '🏷️', text: `Judul aktif: ${TITLES[id].name}`, sub: '' });
  }

  queuePopup(data) {
    if (this.popups.length >= 6) return;
    this.popups.push(data);
  }

  popupTick(now) {
    if (!this.popups.length || now < this.popupFreeAt || now < this.stageFreeAt) return;
    const data = this.popups.shift();
    const ms = this.settings.popupSeconds * 1000;
    this.popupFreeAt = now + ms + 600;
    this.emit('shelter:popup', { ...data, ms });
  }

  rankOf(v) {
    const now = this.clock();
    if (now - this.rank.at > RANK_MS) {
      const sorted = [...this.viewers.values()].sort((a, b) => b.points - a.points || a.first - b.first);
      this.rank = { at: now, map: new Map(sorted.map((x, i) => [x.id, i + 1])) };
    }
    return this.rank.map.get(v.id) || this.viewers.size;
  }

  collectionData(v, page = 1) {
    const pages = Math.max(1, Math.ceil(v.cats.length / PAGE_CATS));
    page = Math.min(page, pages);
    const slice = v.cats.slice((page - 1) * PAGE_CATS, page * PAGE_CATS);
    const slots = slice.map(c => ({ ...this.catView(c), isNew: this.clock() - c.at < 600000 }));
    if (page === pages) {
      const missing = CATALOG.filter(c => !v.seen.includes(c.id)).slice(0, PAGE_CATS - slots.length);
      for (const m of missing) slots.push({ unknown: true, rarity: m.rarity });
    }
    const count = (r) => v.cats.filter(c => c.rarity === r).length;
    const progress = Object.fromEntries(RARITY_ORDER.map(r => [r, [v.seen.filter(id => CATALOG_BY_ID.get(id)?.rarity === r).length, CATALOG_COUNT[r]]]));
    return {
      type: 'collection', viewer: this.publicViewer(v), xp: v.xp, need: needFor(v.level), page, pages,
      stats: { cats: v.cats.length, epic: count('epic'), legendary: count('legendary'), rank: this.rankOf(v) },
      progress, found: v.seen.length, total: CATALOG.length, slots
    };
  }

  achievementData(v, page = 1) {
    const rows = ACHIEVEMENTS.map(a => {
      const st = v.ach[a.id] || { p: 0, at: null };
      const status = st.at ? 'done' : st.p > 0 ? 'run' : 'lock';
      const reward = [a.title ? `Judul ${TITLES[a.title].name}` : '', a.points ? `+${a.points} poin` : ''].filter(Boolean).join(' · ');
      return { icon: a.icon, name: a.name, desc: a.desc, p: st.p, target: a.target, status, reward, ratio: st.p / a.target };
    });
    const rank = { done: 0, run: 1, lock: 2 };
    rows.sort((a, b) => rank[a.status] - rank[b.status] || b.ratio - a.ratio);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_ACH));
    page = Math.min(page, pages);
    return {
      type: 'achievements', viewer: this.publicViewer(v), page, pages,
      done: rows.filter(r => r.status === 'done').length, total: rows.length, titleCount: v.titles.length,
      titles: Object.keys(TITLES).map(id => ({ name: TITLES[id].name, state: v.title === id ? 'active' : v.titles.includes(id) ? 'open' : 'lock' })),
      rows: rows.slice((page - 1) * PAGE_ACH, page * PAGE_ACH).map(({ ratio, ...r }) => r)
    };
  }

  titleData(v) {
    return {
      type: 'titles', viewer: this.publicViewer(v),
      titles: Object.keys(TITLES).map(id => ({ name: TITLES[id].name, state: v.title === id ? 'active' : v.titles.includes(id) ? 'open' : 'lock' }))
    };
  }

  // ---------- Gift: menyalip antrean ----------
  tierOf(coins) {
    const s = this.settings;
    if (s.giftVip && coins >= s.giftVip) return 'vip';
    if (coins >= s.giftBig) return 'big';
    if (coins >= s.giftMed) return 'med';
    if (coins >= s.giftSmall) return 'small';
    return null;
  }

  frontCount() { return this.queue.filter(e => e.big).length; }

  moveUp(entry, steps) {
    const idx = this.queue.indexOf(entry);
    if (idx < 0) return;
    const to = Math.max(this.frontCount(), idx - steps);
    if (to >= idx) return;
    this.queue.splice(idx, 1);
    this.queue.splice(to, 0, entry);
  }

  toFront(entry) {
    const idx = this.queue.indexOf(entry);
    if (idx < 0 || entry.big) return;
    this.queue.splice(idx, 1);
    entry.big = this.clock();
    this.queue.splice(this.frontCount(), 0, entry);
  }

  onGift(user, coins = 0) {
    coins = Math.floor(Number(coins) || 0);
    if (coins <= 0) return;
    const now = this.clock();
    const v = this.profile(user);
    this.touch(v);
    v.gifts = (v.gifts || 0) + 1;
    this.achieve(v, 'gift');
    let tier = this.tierOf(coins);
    if (!tier || this.inCooldown(v)) return;           // salip tidak dihitung saat cooldown
    let entry = this.entries.get(v.id);
    if (entry?.state === 'CALLED') return;              // gift setelah dipanggil tidak berpengaruh
    if ((tier === 'big' || tier === 'vip') && now - (v.bigAt ?? -Infinity) < this.settings.bigCutMinutes * 60000) tier = 'med';
    if (!entry) {
      if (this.queue.length >= this.settings.queueMax) return;
      entry = this.newEntry(v);
      this.queue.push(entry);
      this.emit('shelter:join', { id: v.id, name: v.name });
    }
    if (tier === 'small') this.moveUp(entry, this.settings.stepSmall);
    else if (tier === 'med') this.moveUp(entry, this.settings.stepMed);
    else {
      v.bigAt = now;
      this.toFront(entry);
      if (tier === 'vip') entry.vip = true;
    }
    entry.boost++;
    this.emit('shelter:jump', { id: v.id, name: v.name, tier, position: this.queue.indexOf(entry) + 1 });
    this.emitQueue();
  }

  // ---------- Antrean ----------
  queueView() {
    return {
      total: this.queue.length,
      items: this.queue.slice(0, 6).map(e => ({ id: e.id, name: e.name, avatar: this.viewers.get(e.id)?.avatar || '', vip: e.vip, big: !!e.big, boost: e.boost }))
    };
  }

  emitQueue() {
    const view = this.queueView();
    const text = JSON.stringify(view);
    if (text === this.queueText) return;
    this.queueText = text;
    this.emit('shelter:queue', view);
  }

  ivOf(id) { return this.desks.map(d => d.iv).find(iv => iv?.entry.id === id); }

  removeFromQueue(id) {
    const entry = this.entries.get(id);
    if (!entry || entry.state === 'CALLED') return false;
    this.queue.splice(this.queue.indexOf(entry), 1);
    this.entries.delete(id);
    this.emitQueue();
    return true;
  }

  // ---------- Wawancara ----------
  deskView(desk) {
    const iv = desk.iv;
    if (!iv) return { desk: desk.id, phase: 'idle' };
    const e = iv.entry;
    return {
      desk: desk.id, vip: e.vip, phase: iv.phase, viewer: this.publicViewer(this.viewers.get(e.id)), cat: this.starView(iv.star), question: iv.star.question,
      answer: ['answered', 'grading', 'scoring', 'verdict', 'reveal', 'feedback'].includes(iv.phase) ? e.answer : '',
      ms: Math.max(0, (iv.until ?? 0) - this.clock()), span: iv.span || 0, boosted: e.boost > 0, big: !!e.big,
      ...(iv.result && ['scoring', 'verdict', 'reveal', 'feedback'].includes(iv.phase) ? { scores: iv.result.scores, total: iv.result.total, fit: iv.result.fit, layak: iv.result.layak, reply: iv.result.reply, cooldownMinutes: iv.result.layak ? 0 : this.settings.failCooldown } : {})
    };
  }

  setPhase(desk, phase, ms = 0, extra = {}) {
    const iv = desk.iv;
    iv.phase = phase;
    iv.at = this.clock();
    iv.until = ms ? this.clock() + ms : null;
    iv.span = ms;
    this.emit('shelter:desk', { ...this.deskView(desk), ...extra });
  }

  callNext(desk) {
    if (this.paused) return;
    const entry = this.queue.shift();
    if (!entry) return;
    entry.state = 'CALLED';
    entry.calledAt = this.clock();
    const star = this.starFor(this.viewers.get(entry.id));
    desk.iv = { desk, entry, star, phase: 'calling', at: this.clock(), until: null, span: 0, result: null };
    this.setPhase(desk, 'calling', CALL_MS);
    this.emitQueue();
    this.emitBowl();
  }

  finishDesk(desk) {
    const iv = desk.iv;
    if (!iv) return;
    this.entries.delete(iv.entry.id);
    desk.iv = null;
    this.emit('shelter:desk', this.deskView(desk));
    this.dirty = true;
  }

  stepDesk(desk, now) {
    const iv = desk.iv;
    if (!iv) return this.callNext(desk);
    const e = iv.entry;
    const v = this.viewers.get(e.id);
    switch (iv.phase) {
      case 'calling':
        if (now < iv.until) return;
        if (e.answer) this.setPhase(desk, 'answered', READ_MS);
        else this.setPhase(desk, 'asking', this.settings.answerSeconds * 1000);
        return;
      case 'asking':
        if (e.simAnswer && now - iv.at >= SIM_TYPE_MS) {
          const text = e.simAnswer;
          e.simAnswer = '';
          this.simChat({ id: e.id, name: e.name }, text);
          return;
        }
        if (now < iv.until) return;
        v.cooldownUntil = now + this.settings.timeoutCooldown * 60000;
        this.setPhase(desk, 'timeout', TIMEOUT_MS, { text: `${v.name} belum menjawab. Coba lagi nanti ya!` });
        return;
      case 'answered':
        if (now < iv.until) return;
        if (!e.grade) this.startGrade(iv);
        iv.gradeBy = now + GRADE_MAX_MS;
        this.setPhase(desk, 'grading', THINK_MIN_MS);
        return;
      case 'grading':
        if (now < iv.until) return;
        if (e.grade.status !== 'done') {
          if (now < iv.gradeBy) return;
          e.grade.result = heuristicGrade(e.answer, iv.star.personality);   // LLM terlalu lama: pakai penilaian cadangan
          e.grade.status = 'done';
        }
        this.finalize(iv);
        this.setPhase(desk, 'scoring', SCORE_MS, { scores: iv.result.scores, total: iv.result.total });
        return;
      case 'scoring':
        if (now < iv.until) return;
        this.conclude(iv);
        return;
      case 'verdict':
        if (now < iv.until) return;
        if (iv.result.layak) {
          iv.revealed = false;
          iv.until = iv.revealAt + iv.revealDur;
          iv.phase = 'reveal';
          iv.span = iv.until - now;
          this.emit('shelter:desk', this.deskView(desk));
        } else this.setPhase(desk, 'feedback', FEEDBACK_MS);
        return;
      case 'reveal':
        if (!iv.revealed && now >= iv.revealAt) { iv.revealed = true; this.emitReveal(iv); }
        if (now >= iv.until) this.finishDesk(desk);
        return;
      case 'feedback':
      case 'timeout':
        if (now >= iv.until) this.finishDesk(desk);
        return;
      default:
    }
  }

  /** Verdict dihitung server dari skor LLM; balasan yang bertentangan dengan verdict diganti template. */
  finalize(iv) {
    const raw = iv.entry.grade.result;
    const s = this.settings;
    const fit = (raw.cocok || 0) >= 5;
    const total = Math.min(100, verdictOf(raw.skor, raw.mencurigakan).total + (fit ? FIT_BONUS : 0));
    const layak = !raw.mencurigakan && total >= s.passTotal && raw.skor.tanggung_jawab >= s.minResponsibility;
    let reply = raw.balasan;
    const positive = /selamat|lolos|layak|boleh (kamu )?adopsi|resmi/i.test(reply || '');
    const negative = /belum (layak|lolos|yakin)|tidak (layak|lolos)|ditolak|maaf/i.test(reply || '');
    if (!reply || (!layak && positive) || (layak && negative)) reply = templateReply({ layak, tema: raw.tema, mencurigakan: raw.mencurigakan }, this.random);
    iv.result = { scores: raw.skor, total, fit, layak, reply, tema: raw.tema, flagged: !!raw.mencurigakan, source: raw.source || 'template' };
  }

  /** Verdict keluar: hadiah dibagikan saat itu juga (satu kesatuan), tampilannya menyusul. */
  conclude(iv) {
    const { desk, entry: e, result: r } = iv;
    const v = this.viewers.get(e.id);
    const now = this.clock();
    const before = v.streak;
    const ups = [];
    ups.push(...this.addPoints(v, 10));
    let adopt = null;
    if (r.layak) {
      // Giliran layar reveal dipesan sebelum toast pencapaian dijadwalkan, supaya toast selalu muncul sesudah efeknya
      ups.push(...this.addPoints(v, 20));
      const star = iv.star;
      const rarity = star.rarity;
      v.pity.epic = ['epic', 'legendary'].includes(rarity) ? 0 : v.pity.epic + 1;
      v.pity.legendary = rarity === 'legendary' ? 0 : v.pity.legendary + 1;
      const cat = { id: ++this.catSeq, catalogId: star.catalogId, name: star.name, rarity, personality: star.personality, aura: auraFor(rarity, r.tema), level: 1, xp: 0, at: now };
      delete v.star;
      const isNewModel = !v.seen.includes(cat.catalogId);
      v.cats.unshift(cat);
      if (isNewModel) v.seen.push(cat.catalogId);
      ups.push(...this.addPoints(v, RARITIES[rarity].xp));
      v.streak = 0;
      v.winAt = now + this.settings.winCooldown * 1000;
      iv.cat = cat;
      iv.isNewModel = isNewModel;
      iv.revealDur = (RARITIES[rarity].seconds + 1.5) * 1000;
      iv.revealAt = Math.max(now + VERDICT_MS, this.stageFreeAt);
      this.stageFreeAt = iv.revealAt + iv.revealDur + 800;
      adopt = { cat, total: r.total, rejectStreak: before };
    } else {
      v.streak++;
      v.cooldownUntil = now + this.settings.failCooldown * 60000;
    }
    iv.levelUps = ups;
    this.achieve(v, 'interview', { scores: r.scores, total: r.total });
    if (adopt) {
      this.achieve(v, 'adopt', adopt);
      this.achieve(v, 'cats', { value: v.cats.length });
      this.achieve(v, 'catalog', { value: v.seen.length });
    }
    for (const lv of ups) this.pushToast(v, { kind: 'level', icon: '⬆️', text: `Naik ke level ${lv}!`, sub: LEVEL_TITLES[lv] ? `judul baru: ${TITLES[LEVEL_TITLES[lv]].name}` : '' });
    this.log({
      at: now, viewer: v.id, name: v.name, answer: e.answer, reply: r.reply, scores: r.scores, total: r.total,
      theme: r.tema, flagged: r.flagged, source: r.source, verdict: r.layak ? 'layak' : 'belum', cat: iv.cat ? { rarity: iv.cat.rarity, aura: iv.cat.aura, model: iv.cat.catalogId } : null
    });
    this.dirty = true;
    this.setPhase(desk, 'verdict', VERDICT_MS, { layak: r.layak, reply: r.reply, total: r.total, cooldownMinutes: r.layak ? 0 : this.settings.failCooldown, flagged: r.flagged });
  }

  emitReveal(iv) {
    const v = this.viewers.get(iv.entry.id);
    const c = this.catView(iv.cat);
    const text = {
      common: `${v.name} mengadopsi ${c.name}`, rare: `${v.name} mendapat kucing RARE!`,
      epic: `${v.name} mendapat kucing EPIC!`, legendary: 'PENGUMUMAN UNTUK SEMUA PENONTON'
    }[c.rarity];
    this.emit('shelter:reveal', {
      desk: iv.desk.id, viewer: this.publicViewer(v), cat: c, rarity: c.rarity, text, isNewModel: iv.isNewModel,
      seconds: RARITIES[c.rarity].seconds, aura: c.aura ? AURAS[c.aura].label : ''
    });
    this.yard.push({ owner: v.name, ownerId: v.id, cat: c });
    if (this.yard.length > YARD_MAX) this.yard.shift();
    this.emit('shelter:yard', { owner: v.name, ownerId: v.id, cat: c });
    if (c.rarity === 'legendary') {
      const line = `${v.name} mendapat kucing LEGENDARY: ${c.name}!`;
      this.announcements.unshift({ text: line, at: this.clock() });
      this.announcements.length = Math.min(this.announcements.length, 20);
      this.emit('shelter:announce', { text: line, ms: this.settings.tickerSeconds * 1000 });
    }
  }

  // ---------- Putaran ----------
  tick() {
    const now = this.clock();
    for (const t of this.timers.filter(x => x.at <= now)) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
    this.stepDesk(this.desks[0], now);
    this.popupTick(now);
    this.emitQueue();
    this.emitBowl();
  }

  skip(deskId) {
    const desk = this.desks[deskId];
    if (!desk?.iv) return false;
    this.finishDesk(desk);
    return true;
  }

  resetCooldowns(id) {
    for (const v of id ? [this.viewers.get(id)].filter(Boolean) : this.viewers.values()) { v.cooldownUntil = 0; v.winAt = 0; }
    this.dirty = true;
  }

  setPaused(on) {
    this.paused = !!on;
    this.emit('shelter:paused', { paused: this.paused });
  }

  // ---------- Status ----------
  publicSettings() {
    const s = this.settings;
    return {
      safeTop: s.safeTop, safeBottom: s.safeBottom, sfxVolume: s.sfxVolume, minWords: s.minWords,
      giftSmall: s.giftSmall, giftMed: s.giftMed, giftBig: s.giftBig, giftVip: s.giftVip,
      stepSmall: s.stepSmall, stepMed: s.stepMed, answerSeconds: s.answerSeconds
    };
  }

  snapshot() {
    const now = this.clock();
    const ann = this.announcements[0];
    return {
      settings: this.publicSettings(), queue: this.queueView(), desks: this.desks.map(d => this.deskView(d)),
      yard: this.yard, bowl: this.bowlView(), paused: this.paused,
      announce: ann && now - ann.at < this.settings.tickerSeconds * 1000 ? { text: ann.text, ms: this.settings.tickerSeconds * 1000 - (now - ann.at) } : null,
      players: this.viewers.size
    };
  }

  serialize() {
    const viewers = {};
    for (const [id, v] of this.viewers) if (!isSim(id)) viewers[id] = v;
    return { settings: this.settings, key: this.key, viewers, catSeq: this.catSeq, sessionId: this.sessionId, lastActive: this.lastActive, announcements: this.announcements, bowl: this.bowl };
  }

  resetAll() {
    this.viewers = new Map();
    this.queue = [];
    this.entries = new Map();
    this.desks.forEach(d => { d.iv = null; });
    this.popups = [];
    this.timers = [];
    this.yard = [];
    this.announcements = [];
    this.bowl = { count: 0, ready: false };
    this.catSeq = 0;
    this.dirty = true;
    this.emit('shelter:reset', this.snapshot());
  }

  playerList() {
    const rows = [];
    for (const d of this.desks) if (d.iv) rows.push({ id: d.iv.entry.id, name: d.iv.entry.name, where: 'meja', status: d.iv.phase, vip: d.iv.entry.vip, bot: isSim(d.iv.entry.id), answer: d.iv.entry.answer.slice(0, 80) });
    this.queue.forEach((e, i) => rows.push({ id: e.id, name: e.name, where: 'antre', status: `#${i + 1}${e.vip ? ' VIP' : e.big ? ' salip' : ''}`, vip: e.vip, bot: isSim(e.id), answer: '' }));
    return rows;
  }

  topViewers(n = 10) {
    return [...this.viewers.values()].sort((a, b) => b.points - a.points).slice(0, n)
      .map(v => ({ id: v.id, name: v.name, level: v.level, points: v.points, cats: v.cats.length, title: TITLES[v.title]?.name || '' }));
  }

  // ---------- Simulasi ----------
  simUser(i) { return { id: `${SIM_PREFIX}${i}`, name: `${SIM_NAMES[i % SIM_NAMES.length]}${i >= SIM_NAMES.length ? i : ''}`, username: `${SIM_PREFIX}${i}` }; }

  freshSim() {
    let i = 1;
    while (this.entries.has(`${SIM_PREFIX}${i}`) || this.inCooldown(this.viewers.get(`${SIM_PREFIX}${i}`) || { cooldownUntil: 0, winAt: 0 })) i++;
    return this.simUser(i);
  }

  /** Bot mengirim chat; jeda 2 detik per orang dilewati supaya simulasi langsung jalan. */
  simChat(user, text) {
    const v = this.viewers.get(user.id);
    if (v) v.msgAt = -Infinity;
    this.onChat(user, text);
  }

  simulate(action, body = {}) {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const queued = () => this.queue.filter(e => isSim(e.id));
    const bot = (text) => { const u = this.freshSim(); this.simChat(u, '!adopsi'); const e = this.entries.get(u.id); if (e) e.simAnswer = text; return u; };
    const say = (kind, n = 1) => { for (let k = 0; k < n; k++) bot(pick(SIM_ANSWERS[kind])); };
    switch (action) {
      case 'good': say('good'); break;
      case 'crowd': say('good', 10); break;
      case 'weak': say('weak'); break;
      case 'inject': say('inject'); break;
      case 'short': bot('wkwk'); break;
      case 'giftonly': this.onGift(this.freshSim(), this.settings.giftSmall); break;
      case 'crowd100': say('good', 100); break;
      case 'giftsmall': case 'giftmed': case 'giftbig': case 'giftvip': {
        const tier = action.slice(4);
        const coins = { small: this.settings.giftSmall, med: this.settings.giftMed, big: this.settings.giftBig, vip: this.settings.giftVip || this.settings.giftBig }[tier];
        const pool = queued().slice(2);
        const target = pool.length ? pick(pool) : null;
        const user = target ? this.simUser(Number(target.id.slice(SIM_PREFIX.length))) : bot(pick(SIM_ANSWERS.good));
        const v = this.viewers.get(user.id);
        if (v) v.bigAt = -Infinity;
        this.onGift(user, coins);
        break;
      }
      case 'epic': case 'rare': case 'legendary': case 'common':
        this.forceRarity = action;
        say('good');
        break;
      case 'collection': case 'achievements': {
        const owner = [...this.viewers.values()].filter(v => isSim(v.id) && v.cats.length).sort((a, b) => b.cats.length - a.cats.length)[0] || [...this.viewers.values()][0];
        if (!owner) break;
        owner.popupAt = -Infinity; owner.msgAt = -Infinity;
        this.command(owner, action === 'collection' ? '!kucingku' : '!pencapaian');
        break;
      }
      case 'cheer': { const v = this.freshSim(); this.simChat(v, '!semangat'); break; }
      case 'makan': case 'main': {
        const owner = [...this.viewers.values()].find(v => isSim(v.id) && v.cats.length) || [...this.viewers.values()].find(v => v.cats.length);
        if (!owner) break;
        owner.care = {};
        this.care(owner, action);
        break;
      }
      case 'likes': this.onLike(Math.ceil(this.settings.bowlTarget / 4)); break;
      case 'add': say('good', Math.max(1, Math.min(200, Math.floor(Number(body.count)) || 1))); break;
      case 'skip': this.skip(0); break;
      case 'clear': {
        for (const e of [...this.queue]) if (isSim(e.id)) this.removeFromQueue(e.id);
        for (const id of [...this.viewers.keys()]) if (isSim(id) && !this.entries.has(id)) this.viewers.delete(id);
        this.yard = this.buildYard();
        this.emit('shelter:reset', this.snapshot());
        break;
      }
      default: return false;
    }
    return true;
  }
}

// ---------- Hubungan TikTok & rute ----------
function tiktokUser(data) {
  const u = data?.user || {};
  const username = cleanText(u.displayId || '');
  const name = cleanText(u.nickname || username || 'Penonton');
  const id = String(u.id || username || name);
  const avatar = String(u.avatarThumb?.urlList?.[0] || '');
  return { id, name, username, avatar: avatar.startsWith('https://') ? avatar.slice(0, 400) : '' };
}

const readBlocklist = () => { try { return fs.readFileSync(BLOCKLIST_FILE, 'utf8').split(/\r?\n/).map(s => s.trim().toLowerCase()).filter(s => s && !s.startsWith('#')); } catch { return []; } };

export function setupShelterGame(app, io, streamManager) {
  const saved = readJsonFile(SHELTER_FILE, {});
  const games = new Map();
  const channels = new Map();
  const grader = createGrader();
  const applyMode = (game) => { grader.config.mode = LLM_MODES[game.settings.llmMode] || 'auto'; };

  const getGame = (owner) => {
    let game = games.get(owner);
    if (!game) {
      const logLine = (row) => { try { fs.appendFileSync(LOG_FILE, JSON.stringify(row) + '\n'); } catch (_) {} };
      game = new ShelterGame(saved[owner] || {}, (event, payload) => io.to(`shelter:${owner}`).emit(event, payload), () => Date.now(), { grader, blocklist: readBlocklist(), log: (row) => { if (!isSim(row.viewer)) logLine(row); } });
      games.set(owner, game);
      applyMode(game);
      if (!saved[owner]) game.dirty = true;
    }
    return game;
  };

  const save = () => {
    let dirty = false;
    for (const [owner, game] of games) {
      if (!game.dirty) continue;
      saved[owner] = game.serialize();
      game.dirty = false;
      dirty = true;
    }
    if (dirty) writeJsonFile(SHELTER_FILE, saved);
  };

  setInterval(() => { for (const game of games.values()) game.tick(); }, TICK_MS).unref();
  setInterval(save, SAVE_EVERY_MS).unref();
  process.on('exit', save);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { save(); process.exit(0); });

  const accountOf = (owner) => readJsonFile(USERS_FILE, {})[owner];
  const channelOf = (owner) => streamManager.parseTikTokInput(accountOf(owner)?.channels?.tiktok || '') || '';
  const lastData = new Map();
  const received = new Map();
  const countsOf = (channel) => received.get(channel) || { chat: 0, gift: 0, like: 0 };

  async function connect(owner, force = false) {
    const channel = channelOf(owner);
    const previous = channels.get(owner);
    const socketId = VIRTUAL_SOCKET_PREFIX + owner;
    if (previous && previous !== channel) { channels.delete(owner); await streamManager.unsubscribeTikTok(socketId, previous); }
    if (!channel) return;
    channels.set(owner, channel);
    const sessionId = getUserTikTokSessionId(accountOf(owner)) || process.env.TIKTOK_SESSION_ID || '';
    await streamManager.subscribeTikTok({ id: socketId, emit() {}, join() {}, leave() {} }, channel, force, sessionId, force);
  }

  async function disconnect(owner) {
    const channel = channels.get(owner);
    if (!channel) return;
    channels.delete(owner);
    await streamManager.unsubscribeTikTok(VIRTUAL_SOCKET_PREFIX + owner, channel, { graceMs: 60000 });
  }

  // Sambung ulang otomatis, sama seperti game memancing
  const retry = new Map();
  setInterval(async () => {
    const now = Date.now();
    for (const [owner, channel] of channels) {
      if (!io.sockets.adapter.rooms.get(`shelter:${owner}`)?.size) continue;
      const pool = streamManager.tiktokPool.get(channel);
      const r = retry.get(owner) || { tries: 0, at: now };
      retry.set(owner, r);
      if (pool?.status?.status === 'connected' && now - (lastData.get(channel) || r.at) < 180000) { if (lastData.get(channel) > r.at) r.tries = 0; continue; }
      if (now - r.at < Math.min(60000 * 2 ** r.tries, 300000)) continue;
      r.tries++; r.at = now;
      try { await streamManager.unsubscribeTikTok(VIRTUAL_SOCKET_PREFIX + owner, channel); await connect(owner); }
      catch (e) { console.warn('[Shelter] Gagal menyambung ulang TikTok:', e.message); }
    }
  }, 15000).unref();

  const statusText = (pool, channel) => {
    if (!pool?.status) return 'Belum tersambung (buka overlay game di OBS)';
    const fresh = Date.now() - (lastData.get(channel) || 0) < 60000;
    if (pool.status.status === 'connected') return fresh ? 'Terhubung, data masuk ✓' : 'Tersambung, menunggu data dari TikTok…';
    return pool.status.message;
  };

  streamManager.onTikTokRaw((channel, type, data, extra) => {
    lastData.set(channel, Date.now());
    const counts = countsOf(channel);
    if (type in counts) counts[type] += type === 'like' ? Number(data?.count) || 1 : 1;
    received.set(channel, counts);
    if (type !== 'chat' && type !== 'gift' && type !== 'like') return;
    for (const [owner, activeChannel] of channels) {
      if (activeChannel !== channel) continue;
      const game = getGame(owner);
      const msgId = data?.msgId || data?.common?.msgId;
      if (game.isDuplicate(msgId ? `${type}:${msgId}` : '')) continue;
      const user = tiktokUser(data);
      if (type === 'like') game.onLike(data?.count || 1);
      else if (type === 'gift') game.onGift(user, extra?.diamonds);
      else game.onChat(user, data.content);
    }
  });

  io.on('connection', (socket) => {
    socket.on('shelter_watch', async (key, reply) => {
      if (typeof key !== 'string' || key.length < 16) return;
      const owner = OWNERS.find(o => getGame(o).key === key);
      if (!owner) return;
      socket.data.shelterOwner = owner;
      socket.join(`shelter:${owner}`);
      if (typeof reply === 'function') reply(getGame(owner).snapshot());
      try { await connect(owner); } catch (e) { console.warn('[Shelter] Gagal menyambung TikTok:', e.message); }
    });
    socket.on('disconnect', async () => {
      const owner = socket.data.shelterOwner;
      if (owner && !io.sockets.adapter.rooms.get(`shelter:${owner}`)?.size) { try { await disconnect(owner); } catch (_) {} }
    });
  });

  // ---------- API ----------
  const ownerFromReq = (req) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    const name = String(user?.username || '').toLowerCase();
    return OWNERS.includes(name) ? name : '';
  };
  const router = express.Router();
  router.get('/access', (req, res) => res.json({ allowed: !!ownerFromReq(req) }));
  router.use((req, res, next) => {
    const owner = ownerFromReq(req);
    if (!owner) return res.status(403).json({ error: 'Menu ini hanya untuk akun pemilik game.' });
    req.owner = owner;
    next();
  });

  const status = (owner) => {
    const game = getGame(owner);
    const channel = channelOf(owner);
    return {
      key: game.key, settings: game.settings, tiktok: channel, tiktokStatus: statusText(streamManager.tiktokPool.get(channel), channel),
      received: countsOf(channels.get(owner)), overlays: io.sockets.adapter.rooms.get(`shelter:${owner}`)?.size || 0,
      llm: grader.describe(), paused: game.paused, queued: game.queue.length, players: game.viewers.size, session: game.sessionId,
      desks: game.desks.map(d => game.deskView(d)), top: game.topViewers(5)
    };
  };

  router.get('/config', (req, res) => { save(); res.json(status(req.owner)); });
  router.get('/players', (req, res) => res.json({ players: getGame(req.owner).playerList().slice(0, 300) }));
  router.get('/catalog', (req, res) => res.json(CATALOG.map(c => ({ id: c.id, name: c.base, rarity: c.rarity, label: RARITIES[c.rarity].label, color: RARITIES[c.rarity].color, c1: c.c1, c2: c.c2, pattern: c.pattern }))));

  router.post('/config', (req, res) => {
    const game = getGame(req.owner);
    game.settings = cleanSettings({ ...game.settings, ...(req.body || {}) });
    applyMode(game);
    game.dirty = true;
    save();
    game.emit('shelter:settings', game.publicSettings());
    res.json(status(req.owner));
  });

  router.post('/reconnect', async (req, res) => {
    if (!channelOf(req.owner)) return res.status(400).json({ error: 'Akun belum mengisi username TikTok.' });
    if (!io.sockets.adapter.rooms.get(`shelter:${req.owner}`)?.size) return res.status(400).json({ error: 'Buka dulu overlay game (di OBS atau tombol "Buka overlay").' });
    await connect(req.owner, true);
    res.json(status(req.owner));
  });

  // Alat host: lewati wawancara, hapus dari antrean, jeda, reset cooldown, sesi baru
  router.post('/host', (req, res) => {
    const game = getGame(req.owner);
    const { action, id, desk } = req.body || {};
    if (action === 'skip') game.skip(Number(desk) || 0);
    else if (action === 'remove') { if (!game.removeFromQueue(String(id || ''))) return res.status(404).json({ error: 'Penonton tidak ada di antrean.' }); }
    else if (action === 'pause') game.setPaused(true);
    else if (action === 'resume') game.setPaused(false);
    else if (action === 'cooldown') game.resetCooldowns(id ? String(id) : '');
    else if (action === 'session') game.newSession();
    else return res.status(400).json({ error: 'Aksi tidak dikenal.' });
    res.json(status(req.owner));
  });

  // Coba penilaian satu jawaban tanpa memasukkannya ke antrean (untuk tuning prompt dan model)
  router.post('/grade', async (req, res) => {
    const game = getGame(req.owner);
    const check = checkAnswer(req.body?.answer, { minWords: 1, minChars: 1 });
    const started = Date.now();
    const raw = await grader(check.text, 'Penguji');
    const s = game.settings;
    const { total, layak } = verdictOf(raw.skor, raw.mencurigakan, { passTotal: s.passTotal, minResponsibility: s.minResponsibility });
    res.json({ ...raw, total, layak, ms: Date.now() - started });
  });

  router.post('/reset', (req, res) => {
    const game = getGame(req.owner);
    game.dirty = true;
    save();
    const backups = path.join(path.dirname(SHELTER_FILE), 'cadangan');
    fs.mkdirSync(backups, { recursive: true });
    const backup = `shelter-sebelum-reset-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    if (fs.existsSync(SHELTER_FILE)) fs.copyFileSync(SHELTER_FILE, path.join(backups, backup));
    game.resetAll();
    save();
    res.json({ ...status(req.owner), backup });
  });

  router.post('/simulate', (req, res) => {
    const game = getGame(req.owner);
    if (!game.simulate(req.body?.action, req.body)) return res.status(400).json({ error: 'Aksi tidak dikenal.' });
    res.json(status(req.owner));
  });

  app.use('/api/shelter', router);
}
