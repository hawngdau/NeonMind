/* Test harness: a fake window and storage, then the real modules. */
export const memory = new Map();
export const storage = { getItem: k => memory.has(k) ? memory.get(k) : null, setItem: (k, v) => memory.set(k, String(v)), removeItem: k => memory.delete(k) };
globalThis.window = { localStorage: storage };
const src = p => import('../src/' + p);
const rules = await src('games/rules.js');
export const NM = {
  Logic: rules,
  Levels: (await src('core/levels.js')).Levels,
  Config: (await src('config/config.js')).Config,
  Store: (await src('services/storage.js')).Store,
  Economy: (await src('services/economy.js')).Economy,
  Achievements: (await src('services/achievements.js')).Achievements,
  Missions: (await src('services/missions.js')).Missions,
  Analytics: (await src('services/analytics.js')).Analytics,
  Ads: (await src('services/ads.js')).Ads,
  Leaderboard: (await src('services/leaderboard.js')).Leaderboard,
  Stats: (await src('services/stats.js')).Stats,
  Streak: (await src('services/streak.js')).Streak
};
export const schema = await src('services/schema.js');
export const storageModule = await src('services/storage.js');
let passed = 0, failed = 0;
export function ok(cond, msg) { if (cond) passed++; else if (++failed <= 25) console.log('FAIL', msg); }
export function done(name) { console.log(`${name}: ${passed} checks passed, ${failed} failed`); if (failed) process.exitCode = 1; }
