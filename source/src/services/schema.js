/* schema.js — the shape of a save. Every field from disk or from a pasted backup is checked here,
   so nothing unexpected ever reaches the screen. */
export const VERSION = 3;
export const BOOSTER_KINDS = ['hint', 'shuffle', 'freeze', 'extra', 'bomb', 'undo'];
const THEMES = ['default', 'ember', 'aurora', 'void'];
const AVATARS = ['🤖', '🐱', '⭐', '🦊', '🐉', '👾', '🧠'];
const OWNABLE = ['theme:ember', 'theme:aurora', 'theme:void', 'avatar:🦊', 'avatar:🐉', 'avatar:👾', 'avatar:🧠'];
const MODE_IDS = ['match', 'blocks', 'logic', 'matrix', 'memory', 'hex', 'shift', 'laser'];
const MAX = Number.MAX_SAFE_INTEGER; /* claim and ledger entries hold millisecond timestamps */

export const defaults = () => ({
  v: VERSION, rev: 0, name: 'Player', current: 1, unlocked: 1, stars: {}, coins: 200, gems: 0, xp: 0,
  high: {}, badges: {}, boosters: { hint: 3, shuffle: 2, freeze: 2, extra: 2, bomb: 2, undo: 3 },
  daily: { last: '', streak: 0, best: 0 }, login: { last: '', streak: 0, day: 0 },
  claims: {}, ledger: [], events: {}, weekly: { last: 0 },
  missions: { day: '', week: 0, d: {}, w: {} },
  stats: { wins: 0, losses: 0, games: 0, perfect: 0, moves: 0, playtime: 0, lines: 0, bestCombo: 0, dailies: 0, weeklies: 0, bosses: 0 },
  activity: {}, fastest: {}, history: [], modeStats: {}, dailyLog: {},
  cosmetics: { theme: 'default', avatar: '🤖', title: 'Newcomer', owned: {} },
  settings: { sound: true, volume: 0.7, sfx: 1, music: 0.35, vibration: true, motion: true, tips: true, contrast: false, largeText: false },
  consent: { analytics: false, ads: false }, seen: {}, lastDay: ''
});

export const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const safeKey = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && /^[\w:.\-\u00C0-\uFFFF]{1,60}$/.test(k);
const int = (v, fallback, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max || MAX, Math.floor(v)) : fallback;
const signed = v => typeof v === 'number' && Number.isFinite(v) ? Math.max(-MAX, Math.min(MAX, Math.trunc(v))) : 0;
const text = (v, fallback, len) => typeof v === 'string' ? v.slice(0, len) : fallback;
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const bool = (v, fallback) => typeof v === 'boolean' ? v : fallback;
const unit = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
const oneOf = (v, list, fallback) => list.includes(v) ? v : fallback;
function map(v, value, keyOk) {
  const out = {};
  if (!isObj(v)) return out;
  for (const k of Object.keys(v)) {
    if (!safeKey(k) || (keyOk && !keyOk(k))) continue;
    const x = value(v[k]);
    if (x !== undefined) out[k] = x;
  }
  return out;
}
const count = v => int(v, undefined);
const flag = v => v ? int(v, 1) || 1 : undefined;
const fields = (v, base) => { const out = {}; for (const k in base) out[k] = int(isObj(v) ? v[k] : undefined, base[k]); return out; };
const level = k => /^[1-9]\d{0,2}$/.test(k) && +k <= 500;

function ledgerEntry(e) {
  if (!isObj(e)) return null;
  const boosters = map(e.boosters, count, k => BOOSTER_KINDS.includes(k));
  return Object.assign({ at: int(e.at, 0), reason: text(e.reason, '', 80), coins: signed(e.coins), gems: signed(e.gems) }, Object.keys(boosters).length ? { boosters } : {});
}
function historyEntry(e) {
  if (!isObj(e) || !MODE_IDS.includes(e.mode)) return null;
  return { at: int(e.at, 0), mode: e.mode, kind: oneOf(e.kind, ['level', 'daily', 'weekly', 'event', 'timed', 'endless'], 'level'), level: int(e.level, 0, 500),
    won: !!e.won, score: int(e.score, 0), stars: int(e.stars, 0, 3), seconds: int(e.seconds, 0), moves: int(e.moves, 0) };
}
const mission = v => isObj(v) ? Object.assign({ n: int(v.n, 0) }, v.claimed ? { claimed: 1 } : {}, Array.isArray(v.tags) ? { tags: v.tags.filter(t => typeof t === 'string').slice(0, 12) } : {}) : undefined;
const list = (v, fn, max) => Array.isArray(v) ? v.map(fn).filter(Boolean).slice(-max) : [];

/* Returns a complete, well-typed save built only from recognised values of `raw`. */
export function sanitize(raw) {
  const r = isObj(raw) ? raw : {}, d = defaults();
  const sub = k => isObj(r[k]) ? r[k] : {};
  d.rev = int(r.rev, 0);
  d.name = text(r.name, '', 16).trim() || 'Player';
  d.unlocked = Math.max(1, int(r.unlocked, 1, 500));
  d.current = Math.max(1, Math.min(d.unlocked, int(r.current, 1, 500)));
  d.coins = int(r.coins, d.coins); d.gems = int(r.gems, 0); d.xp = int(r.xp, 0);
  d.stars = map(r.stars, v => v >= 1 && v <= 3 ? Math.floor(v) : undefined, level);
  d.high = map(r.high, count); d.fastest = map(r.fastest, count); d.events = map(r.events, count);
  d.badges = map(r.badges, flag); d.claims = map(r.claims, flag); d.seen = map(r.seen, flag);
  for (const k of BOOSTER_KINDS) d.boosters[k] = int(sub('boosters')[k], d.boosters[k], 999);
  d.daily = { last: date(sub('daily').last), streak: int(sub('daily').streak, 0), best: int(sub('daily').best, 0) };
  d.login = { last: date(sub('login').last), streak: int(sub('login').streak, 0), day: int(sub('login').day, 0, 7) };
  d.weekly = { last: int(sub('weekly').last, 0) };
  d.ledger = list(r.ledger, ledgerEntry, 60);
  d.history = list(r.history, historyEntry, 50);
  const m = sub('missions');
  d.missions = { day: date(m.day), week: int(m.week, 0), d: map(m.d, mission), w: map(m.w, mission) };
  d.stats = fields(r.stats, d.stats);
  d.activity = map(r.activity, v => fields(v, { games: 0, wins: 0, time: 0 }), k => !!date(k));
  d.modeStats = map(r.modeStats, v => fields(v, { games: 0, wins: 0, losses: 0, time: 0 }), k => MODE_IDS.includes(k));
  d.dailyLog = map(r.dailyLog, v => v === 1 || v === 2 ? v : undefined, k => !!date(k));
  const c = sub('cosmetics');
  d.cosmetics = { theme: oneOf(c.theme, THEMES, 'default'), avatar: oneOf(c.avatar, AVATARS, '🤖'), title: text(c.title, 'Newcomer', 24),
    owned: map(c.owned, flag, k => OWNABLE.includes(k)) };
  const s = sub('settings');
  for (const k in d.settings) d.settings[k] = typeof d.settings[k] === 'boolean' ? bool(s[k], d.settings[k]) : unit(s[k], d.settings[k]);
  d.consent = { analytics: sub('consent').analytics === true, ads: sub('consent').ads === true };
  d.lastDay = date(r.lastDay);
  return d;
}

/* Bring any known save to the current version. 1.0 had no `v`; 2.0 was v 2. */
export function migrate(raw) {
  const d = sanitize(raw);
  if (raw.v === undefined && d.login.streak && !raw.login.day) d.login.day = (d.login.streak - 1) % 7 + 1;
  if (!(raw.v >= 3) && d.daily.last) d.dailyLog[d.daily.last] = 1;
  return d;
}
