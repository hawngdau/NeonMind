/* analytics.js — optional, off until the player agrees. Keeps totals on the device only; no names,
   identifiers or free text. An endpoint in config.js would receive the same anonymous events. */
import { Config } from '../config/config.js';
import { Store } from './storage.js';
import { Levels } from '../core/levels.js';
import { Missions } from './missions.js';

const KEY = 'neonmind.analytics.v1';
const EVENTS = ['game_started', 'level_completed', 'level_failed', 'level_replayed', 'hint_used', 'booster_used', 'daily_completed', 'ad_completed', 'session'];
const empty = () => ({ counts: {}, levels: {}, boosters: {}, days: {}, seconds: 0 });
let store = null;
const allowed = () => Store.data.consent.analytics === true;
function load() {
  if (store) return store;
  try { store = Object.assign(empty(), JSON.parse(window.localStorage.getItem(KEY)) || {}); } catch (e) { store = empty(); }
  return store;
}
const persist = () => { try { window.localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* optional */ } };
export const Analytics = {
  EVENTS,
  track(name, p) {
    if (!allowed() || !EVENTS.includes(name)) return false;
    const s = load(), props = p || {};
    s.counts[name] = (s.counts[name] || 0) + 1;
    s.days[Missions.Clock.today()] = 1;
    if (props.level) {
      const l = s.levels[props.level] || (s.levels[props.level] = { starts: 0, wins: 0, fails: 0, moves: 0, seconds: 0, hints: 0 });
      if (name === 'game_started') l.starts++;
      if (name === 'level_completed') { l.wins++; l.moves += props.moves || 0; l.seconds += props.seconds || 0; }
      if (name === 'level_failed') l.fails++;
      if (name === 'hint_used') l.hints++;
    }
    if (props.booster) s.boosters[props.booster] = (s.boosters[props.booster] || 0) + 1;
    if (name === 'session') s.seconds += props.seconds || 0;
    persist();
    const url = Config.analytics.endpoint;
    if (url && navigator.sendBeacon) navigator.sendBeacon(url, JSON.stringify({ name, props }));
    return true;
  },
  report() {
    const s = load(), byWorld = Levels.WORLDS.map(w => ({ world: w.name, starts: 0, wins: 0, fails: 0, moves: 0, seconds: 0, hints: 0 }));
    for (const id in s.levels) { const w = byWorld[Levels.worldOf(+id)], l = s.levels[id]; for (const k in l) w[k] += l[k]; }
    const hardest = Object.entries(s.levels).filter(([, l]) => l.fails).sort((a, b) => b[1].fails - a[1].fails).slice(0, 5).map(([id, l]) => ({ level: +id, fails: l.fails, wins: l.wins }));
    return {
      daysPlayed: Object.keys(s.days).length, counts: s.counts, boosters: s.boosters, hardest,
      worlds: byWorld.map(w => ({ world: w.world, starts: w.starts, completionRate: w.wins + w.fails ? w.wins / (w.wins + w.fails) : null, averageMoves: w.wins ? w.moves / w.wins : null, averageSeconds: w.wins ? w.seconds / w.wins : null, hints: w.hints }))
    };
  },
  clear() { store = empty(); try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
};
