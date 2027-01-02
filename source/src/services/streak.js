/* streak.js — daily-challenge streak. Days are the device's local calendar days; a clock moved
   backwards pauses dated rewards (see missions.js). One missed day can be repaired with gems. */
import { Store } from './storage.js';
import { Missions } from './missions.js';
import { Economy } from './economy.js';

const REPAIR_GEMS = 5;
const day = offset => Missions.Clock.today(offset);

export const Streak = {
  REPAIR_GEMS,
  current() {
    const d = Store.data.daily;
    return d.last === day() || d.last === day(-1) ? d.streak : 0;
  },
  /* oldest first; state: 'done', 'repaired', 'today' (still open) or 'missed' */
  history(days) {
    const log = Store.data.dailyLog;
    return Array.from({ length: days || 14 }, (_, i) => {
      const date = day(i - (days || 14) + 1);
      return { date, state: log[date] === 1 ? 'done' : log[date] === 2 ? 'repaired' : i === (days || 14) - 1 ? 'today' : 'missed' };
    });
  },
  complete(date) {
    Store.data.dailyLog[date] = 1;
    const keys = Object.keys(Store.data.dailyLog).sort();
    keys.slice(0, -60).forEach(k => delete Store.data.dailyLog[k]);
  },
  canRepair() {
    const d = Store.data.daily;
    return Missions.Clock.trusted() && d.streak > 0 && d.last === day(-2) && !Economy.claimed('repair:' + day(-1));
  },
  repair() {
    if (!this.canRepair() || !Economy.spend({ gems: REPAIR_GEMS }, 'Streak repair')) return false;
    const d = Store.data, yesterday = day(-1);
    d.claims['repair:' + yesterday] = Date.now();
    d.daily.last = yesterday; d.dailyLog[yesterday] = 2;
    Store.save();
    return true;
  }
};
