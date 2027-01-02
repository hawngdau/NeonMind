/* node tests/storage.test.js — versioning, migration, backup, recovery and conflict rules. */
import { NM, ok, done, memory, schema, storageModule } from '../harness.js';
const S = NM.Store, KEY = 'neonmind.save.v2';
const reset = () => { memory.clear(); S.data = schema.defaults(); S.load(); };
reset(); ok(S.data.coins === 200 && S.data.unlocked === 1 && !S.recovered, 'fresh start');
S.data.coins = 321; S.save(); S.data.coins = 400; S.save();
S.load(); ok(S.data.coins === 400, 'round trip');
memory.set(KEY, '{broken'); S.load(); ok(S.data.coins === 321 && S.recovered === 'backup', 'corrupt save restored from backup');

memory.clear(); memory.set(KEY, '"nonsense"'); S.load();
ok(S.recovered === 'unreadable' && S.blocked, 'unreadable with no backup is reported');
ok(S.save() === false && memory.get(KEY) === '"nonsense"', 'unreadable save is never overwritten on its own');
ok(memory.get(KEY + '.corrupt') === '"nonsense"' && S.rawUnreadable() === '"nonsense"', 'damaged data can be copied out');
S.startOver(); ok(!S.blocked && JSON.parse(memory.get(KEY)).unlocked === 1, 'start over only when asked');

/* ---- every earlier save version ---- */
const v1 = { name: 'Old', unlocked: 37, current: 37, stars: { 1: 3, 36: 2 }, coins: 900, xp: 2500, login: { last: '2027-01-01', streak: 9 }, boosters: { hint: 7 }, high: { L1: 400 }, badges: { first: 1 }, settings: { sound: false } };
memory.clear(); memory.set('neonmind.save.v1', JSON.stringify(v1));
S.load();
ok(S.recovered === 'migrated' && S.data.unlocked === 37 && S.data.coins === 900 && S.data.stars[36] === 2 && S.data.login.day === 2 && S.data.v === 3, '1.0 save migrates');
ok(S.data.boosters.hint === 7 && S.data.boosters.undo === 3 && S.data.high.L1 === 400 && S.data.badges.first && S.data.settings.sound === false, '1.0 boosters, records, badges and settings kept');
ok(memory.get('neonmind.save.premigration') === JSON.stringify(v1), '1.0 original copied before migrating');
S.save(); ok(!!memory.get('neonmind.save.v1'), 'old save left in place');

const v2 = { v: 2, rev: 40, name: 'Mya', unlocked: 120, current: 118, stars: { 5: 3, 119: 1 }, coins: 4321, gems: 55, xp: 9000, high: { 'timed:laser': 800, daily: 300 }, badges: { fifty: 1 }, boosters: { hint: 9, shuffle: 1, freeze: 0, extra: 4, bomb: 5, undo: 6 }, daily: { last: '2027-01-01', streak: 4, best: 11 }, login: { last: '2027-01-01', streak: 12, day: 5 }, claims: { 'perfect:5': 1767200000000, 'boss:25': true }, ledger: [{ at: 1, reason: 'Level 5', coins: 30, gems: 0 }], events: { newyear: 2 }, missions: { day: '2027-01-01', week: 2975, d: { win3: { n: 2 } }, w: { modes8: { n: 2, tags: ['match', 'hex'], claimed: 1 } } }, stats: { wins: 130, losses: 20, games: 160, bosses: 4 }, activity: { '2027-01-01': { games: 4, wins: 3, time: 200 } }, fastest: { daily: 44 }, cosmetics: { theme: 'void', avatar: '🦊', title: 'Newcomer', owned: { 'theme:void': 1, 'avatar:🦊': 1 } }, settings: { sound: true, volume: 0.3, music: 0, motion: false }, consent: { analytics: true, ads: false }, seen: { match: 1 }, lastDay: '2027-01-01' };
memory.clear(); memory.set(KEY, JSON.stringify(v2)); S.load();
ok(S.recovered === 'upgraded', '2.0 save is recognised');
const lost = [];
(function compare(a, b, path) { for (const k in a) { if (k === 'v') continue; if (a[k] && typeof a[k] === 'object') compare(a[k], b && b[k], path + k + '.'); else if (!b || (b[k] !== a[k] && !(a[k] === true && b[k] === 1))) lost.push(path + k); } })(v2, S.data, '');
ok(lost.length === 0, '2.0 save keeps every field: ' + lost.join(', '));
ok(S.data.dailyLog['2027-01-01'] === 1, 'last daily appears in the streak history');
ok(memory.get('neonmind.save.premigration') === JSON.stringify(v2), '2.0 original copied before upgrading');
S.save(); S.load(); ok(!S.recovered && S.data.coins === 4321 && S.data.v === 3, 'upgrade happens once');

memory.clear(); memory.set(KEY, JSON.stringify({ v: 9, coins: 5, unlocked: 3 })); S.load();
ok(S.recovered === 'newer' && S.data.unlocked === 3 && !!memory.get('neonmind.save.premigration'), 'a newer save is copied before use');

/* ---- hostile or damaged values ---- */
memory.clear(); memory.set(KEY, JSON.stringify({ coins: 'x', gems: -4, unlocked: 99999, boosters: null, stars: { 2: 50 }, ledger: 'no', name: 'x'.repeat(99) }));
S.load(); ok(S.data.coins === 200 && S.data.unlocked === 1, 'a file without number balances is not treated as a save');
memory.clear(); memory.set(KEY, JSON.stringify({ coins: 1, unlocked: 99999, gems: -4, boosters: null, stars: { 2: 50 }, ledger: 'no', name: 'x'.repeat(99) }));
S.load(); ok(S.data.gems === 0 && S.data.unlocked === 500 && S.data.boosters.hint === 3 && !S.data.stars[2] && Array.isArray(S.data.ledger) && S.data.name.length === 16, 'bad fields repaired');
const evil = '<img src=x onerror=alert(1)>';
const bad = S.readBackup(JSON.stringify({ coins: 1, unlocked: 1, cosmetics: { avatar: evil, theme: evil }, ledger: [{ reason: 'r', coins: evil, boosters: { [evil]: 1 } }], high: { L1: evil }, fastest: { daily: evil }, history: [{ mode: evil }], stats: { wins: evil }, daily: { last: evil }, missions: { day: evil, d: { a: { n: evil } } } }));
ok(bad.cosmetics.avatar === '🤖' && bad.cosmetics.theme === 'default' && bad.history.length === 0 && bad.stats.wins === 0, 'unknown looks and history refused');
ok(!JSON.stringify(bad).includes('onerror'), 'no injected markup survives a restore');
memory.set(KEY, '{"coins":1,"unlocked":1,"__proto__":{"polluted":1},"claims":{"__proto__":{"x":1}}}'); S.load(); ok(({}).polluted === undefined, 'no prototype pollution');
ok(!S.importText('{}') && !S.importText('junk') && !S.importText('x'.repeat(600000)), 'import rejects nonsense');
reset(); S.data.coins = 55; S.save();
ok(S.importText(JSON.stringify({ coins: 10, unlocked: 4 })) && S.data.unlocked === 4 && JSON.parse(memory.get('neonmind.save.before-import')).coins === 55, 'restore keeps a copy of what it replaced');

/* ---- two tabs on one save ---- */
const other = Object.assign({}, S, { data: schema.defaults(), base: schema.defaults(), seen: null });
reset(); S.save(); other.load();
S.data.coins += 50; S.data.unlocked = 9; S.data.stars[1] = 2; S.save();
other.data.coins -= 30; other.data.boosters.hint -= 1; other.data.stars[2] = 3; other.save();
S.pull();
ok(S.data.coins === 220 && other.data.coins === 220, 'both tabs’ coin changes are applied');
ok(S.data.unlocked === 9 && S.data.stars[1] === 2 && S.data.stars[2] === 3 && S.data.boosters.hint === 2, 'progress from both tabs kept');
const same = S.data; S.data.coins += 1; S.save(); other.pull(); ok(same === S.data && other.data.coins === 221, 'data object is updated in place');
reset(); S.save(); other.load(); NM.Economy.grant({ coins: 40 }, 'gift', 'gift:x'); S.save();
other.pull(); ok(other.data.claims['gift:x'] && other.data.coins === 240, 'a claim made in one tab reaches the other');

(async () => {
  reset(); let pushed;
  await S.sync({ pull: async () => ({ rev: 0, coins: 0, unlocked: 12 }), push: async v => { pushed = v; } });
  ok(pushed.unlocked === 12 && S.data.unlocked === 12 && S.data.coins === 200, 'sync merges progress, keeps the newer balance');
  window.localStorage.setItem = () => { throw new Error('full'); }; S.save(); ok(!S.available, 'full or blocked storage does not crash');
  done('storage');
})();
