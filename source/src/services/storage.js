/* storage.js — load, save, migration, recovery, cross-tab merging and backups.
   The key keeps its 2.0 name so existing players keep their progress. */
import { VERSION, BOOSTER_KINDS, defaults, isObj, sanitize, migrate } from './schema.js';

export const KEYS = {
  main: 'neonmind.save.v2', bak: 'neonmind.save.v2.bak', bad: 'neonmind.save.v2.corrupt', v1: 'neonmind.save.v1',
  pre: 'neonmind.save.premigration', imported: 'neonmind.save.before-import'
};
const ls = () => window.localStorage;
const clone = o => JSON.parse(JSON.stringify(o));
function parse(textValue) {
  if (!textValue) return null;
  try { const o = JSON.parse(textValue); return isObj(o) ? o : null; } catch (e) { return null; }
}
const looksLikeSave = o => !!o && typeof o.coins === 'number' && typeof o.unlocked === 'number';

const maxInto = (out, other) => { for (const k of Object.keys(other)) out[k] = Math.max(out[k] || 0, other[k]); return out; };
/* Three-way merge. `base` is what this tab last saw, `mine` what it holds now, `theirs` what another tab wrote.
   Spendable values apply this tab's change on top of theirs; progress only grows. */
export function merge3(base, mine, theirs) {
  const out = clone(theirs);
  const delta = (b, m, t) => Math.max(0, t + (m - b));
  for (const k of ['coins', 'gems', 'xp']) out[k] = delta(base[k], mine[k], theirs[k]);
  for (const k of BOOSTER_KINDS) out.boosters[k] = delta(base.boosters[k], mine.boosters[k], theirs.boosters[k]);
  for (const k in out.stats) out.stats[k] = k === 'bestCombo' ? Math.max(mine.stats[k], theirs.stats[k]) : delta(base.stats[k], mine.stats[k], theirs.stats[k]);
  out.unlocked = Math.max(mine.unlocked, theirs.unlocked);
  if (mine.current !== base.current) out.current = mine.current;
  maxInto(out.stars, mine.stars); maxInto(out.high, mine.high); maxInto(out.events, mine.events); maxInto(out.dailyLog, mine.dailyLog);
  for (const k in mine.fastest) out.fastest[k] = out.fastest[k] ? Math.min(out.fastest[k], mine.fastest[k]) : mine.fastest[k];
  for (const k of ['badges', 'claims', 'seen']) out[k] = Object.assign({}, mine[k], out[k]);
  out.cosmetics.owned = Object.assign({}, mine.cosmetics.owned, out.cosmetics.owned);
  for (const k of ['theme', 'avatar', 'title']) if (mine.cosmetics[k] !== base.cosmetics[k]) out.cosmetics[k] = mine.cosmetics[k];
  for (const k in mine.settings) if (mine.settings[k] !== base.settings[k]) out.settings[k] = mine.settings[k];
  for (const k in mine.consent) if (mine.consent[k] !== base.consent[k]) out.consent[k] = mine.consent[k];
  if (mine.name !== base.name) out.name = mine.name;
  const newer = (list, seen) => { const known = new Set(seen.map(e => JSON.stringify(e))); return list.filter(e => !known.has(JSON.stringify(e))); };
  out.ledger = out.ledger.concat(newer(mine.ledger, base.ledger.concat(out.ledger))).slice(-60);
  out.history = out.history.concat(newer(mine.history, base.history.concat(out.history))).slice(-50);
  if (mine.daily.last > out.daily.last) out.daily = Object.assign({}, mine.daily, { best: Math.max(mine.daily.best, out.daily.best) });
  if (mine.login.last > out.login.last) out.login = clone(mine.login);
  if (mine.lastDay > out.lastDay) out.lastDay = mine.lastDay;
  return out;
}

export const Store = {
  available: true,
  recovered: '',      /* '', 'backup', 'migrated', 'upgraded', 'unreadable', 'newer' */
  blocked: false,     /* true while an unreadable save is on disk: nothing is overwritten without the player's say-so */
  data: defaults(),
  base: defaults(),
  seen: null,         /* exact text this tab last read or wrote */
  load() {
    this.recovered = ''; this.blocked = false; this.seen = null;
    try {
      const store = ls(), main = store.getItem(KEYS.main);
      let raw = parse(main), source = main;
      if (raw && !looksLikeSave(raw)) raw = null;
      if (!raw) {
        if (main) this.keep(KEYS.bad, main);
        source = store.getItem(KEYS.bak);
        raw = parse(source);
        if (raw && main) this.recovered = 'backup';
        if (!raw) {
          source = store.getItem(KEYS.v1);
          raw = parse(source);
          if (raw) this.recovered = 'migrated';
        }
        if (!raw && main) { this.recovered = 'unreadable'; this.blocked = true; }
      }
      this.available = true;
      if (raw && raw.v !== VERSION) {
        /* untouched copy of the old save, kept once, before anything is rewritten */
        if (!store.getItem(KEYS.pre)) this.keep(KEYS.pre, source);
        if (raw.v > VERSION) this.recovered = 'newer';
        else if (!this.recovered) this.recovered = 'upgraded';
      }
      this.data = raw ? migrate(raw) : defaults();
      this.seen = main;
    } catch (e) { this.data = defaults(); this.available = false; }
    this.base = clone(this.data);
    return this.data;
  },
  keep(key, value) { try { ls().setItem(key, value); return true; } catch (e) { return false; } },
  /* Pick up what another tab saved. Changes `data` in place so existing references stay valid. */
  pull() {
    if (!this.available || this.blocked) return false;
    try {
      const current = ls().getItem(KEYS.main);
      if (current === this.seen) return false;
      const raw = parse(current);
      if (!raw || !looksLikeSave(raw)) return false;
      const theirs = migrate(raw), merged = merge3(this.base, this.data, theirs);
      Object.assign(this.data, merged);
      this.base = theirs; this.seen = current;
      return true;
    } catch (e) { return false; }
  },
  save() {
    if (this.blocked) return false;
    try {
      this.pull();
      const store = ls(), previous = store.getItem(KEYS.main);
      this.data.rev++;
      const clean = sanitize(this.data), out = JSON.stringify(clean);
      if (parse(previous)) this.keep(KEYS.bak, previous); /* only a readable save becomes the backup */
      try { store.setItem(KEYS.main, out); }
      catch (quota) {
        /* free our own spare copies, then try once more */
        store.removeItem(KEYS.bad); store.removeItem(KEYS.imported); store.removeItem(KEYS.bak);
        store.setItem(KEYS.main, out);
      }
      this.seen = out; this.base = clean; this.available = true;
      return true;
    } catch (e) { this.available = false; return false; }
  },
  /* the player chose to abandon an unreadable save (a copy stays under the .corrupt key) */
  startOver() { this.blocked = false; this.recovered = ''; this.seen = null; try { ls().removeItem(KEYS.main); } catch (e) { /* ignore */ } this.data = defaults(); this.base = defaults(); this.save(); },
  rawUnreadable() { try { return ls().getItem(KEYS.bad) || ls().getItem(KEYS.main) || ''; } catch (e) { return ''; } },
  reset() {
    try { Object.values(KEYS).forEach(k => ls().removeItem(k)); } catch (e) { /* ignore */ }
    this.data = defaults(); this.base = defaults(); this.seen = null; this.blocked = false; this.recovered = '';
    this.save();
  },
  exportText() { return JSON.stringify(this.data); },
  /* returns the save that would be restored, or null if the text is not one */
  readBackup(value) {
    if (typeof value !== 'string' || value.length > 500000) return null;
    const raw = parse(value.trim());
    return looksLikeSave(raw) ? migrate(raw) : null;
  },
  importText(value) {
    const next = this.readBackup(value);
    if (!next) return false;
    this.keep(KEYS.imported, JSON.stringify(this.data));
    try { ls().removeItem(KEYS.main); } catch (e) { /* ignore */ }
    this.blocked = false; this.recovered = ''; this.seen = null;
    this.data = next; this.base = clone(next); this.save();
    return true;
  },
  /* For a future account system: adapter = { pull(): Promise<save|null>, push(save): Promise }.
     A server must treat balances it receives as claims, not facts. */
  async sync(adapter) {
    const remote = await adapter.pull();
    if (remote && looksLikeSave(remote)) {
      const theirs = migrate(remote), newer = theirs.rev > this.data.rev ? theirs : this.data;
      const merged = merge3(newer, newer, newer === theirs ? this.data : theirs);
      for (const k of ['coins', 'gems', 'boosters']) merged[k] = clone(newer[k]);
      merged.xp = Math.max(theirs.xp, this.data.xp); merged.unlocked = Math.max(theirs.unlocked, this.data.unlocked);
      for (const k in merged.stats) merged.stats[k] = Math.max(theirs.stats[k], this.data.stats[k]);
      Object.assign(this.data, merged);
    }
    this.save();
    await adapter.push(clone(this.data));
    return this.data;
  }
};
