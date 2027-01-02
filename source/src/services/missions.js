/* missions.js — calendar handling, daily and weekly missions, the seven-day login calendar. */
import { Store } from './storage.js';
import { Levels } from '../core/levels.js';
import { Economy } from './economy.js';

const data = () => Store.data;
const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const Clock = {
  now: () => new Date(),
  today(offset) { const d = this.now(); d.setDate(d.getDate() + (offset || 0)); return fmt(d); },
  /* false when the device date has been moved back past a day already played */
  trusted() { return this.today() >= data().lastDay; },
  touch() { if (this.today() > data().lastDay) data().lastDay = this.today(); }
};
const DAILY = [
  { id: 'win3', text: 'Win 3 games', goal: 3, event: 'win', coins: 60 },
  { id: 'play5', text: 'Play 5 games', goal: 5, event: 'start', coins: 50 },
  { id: 'stars6', text: 'Earn 6 stars', goal: 6, event: 'stars', coins: 70 },
  { id: 'score', text: 'Score 5,000 points', goal: 5000, event: 'score', coins: 60 },
  { id: 'modes3', text: 'Play 3 different puzzle types', goal: 3, event: 'mode', coins: 70 },
  { id: 'boost', text: 'Use 2 boosters', goal: 2, event: 'booster', coins: 40 }
];
const WEEKLY = [
  { id: 'win20', text: 'Win 20 games', goal: 20, event: 'win', coins: 250, gems: 5 },
  { id: 'stars30', text: 'Earn 30 stars', goal: 30, event: 'stars', coins: 250, gems: 5 },
  { id: 'daily3', text: 'Finish 3 daily challenges', goal: 3, event: 'daily', coins: 300, gems: 8 },
  { id: 'boss2', text: 'Beat 2 boss levels', goal: 2, event: 'boss', coins: 300, gems: 8 },
  { id: 'modes8', text: 'Play all 8 puzzle types', goal: 8, event: 'mode', coins: 300, gems: 8 },
  { id: 'score50', text: 'Score 50,000 points', goal: 50000, event: 'score', coins: 250, gems: 5 }
];
const pick = (pool, seed) => [0, 1, 2].map(i => pool[(seed + i * (pool.length === 6 ? 2 : 1)) % pool.length]);
const LOGIN = [
  { coins: 30 }, { coins: 40, boosters: { hint: 1 } }, { coins: 50 }, { coins: 60, boosters: { shuffle: 1 } },
  { coins: 80 }, { coins: 100, boosters: { undo: 2 } }, { coins: 150, gems: 5, boosters: { bomb: 2 } }
];
export const Missions = {
  DAILY, WEEKLY, LOGIN, Clock,
  refresh() {
    const m = data().missions;
    if (!Clock.trusted()) return;
    const day = Clock.today(), week = Levels.weekNumber(day);
    if (m.day !== day) { m.day = day; m.d = {}; }
    if (m.week !== week) { m.week = week; m.w = {}; }
    Clock.touch();
  },
  list(scope) {
    this.refresh();
    const m = data().missions, daily = scope === 'd';
    const set = daily ? pick(DAILY, Levels.dayNumber(m.day || Clock.today())) : pick(WEEKLY, m.week);
    return set.map(def => {
      const st = m[scope][def.id] || { n: 0 };
      return Object.assign({}, def, { have: Math.min(def.goal, st.n), done: st.n >= def.goal, claimed: !!st.claimed });
    });
  },
  /* report(event, amount, tag): tag makes distinct-item missions count each item once */
  report(event, amount, tag) {
    this.refresh();
    const m = data().missions;
    [['d', DAILY], ['w', WEEKLY]].forEach(([scope, pool]) => pool.forEach(def => {
      if (def.event !== event) return;
      const st = m[scope][def.id] || (m[scope][def.id] = { n: 0 });
      if (tag) { st.tags = st.tags || []; if (st.tags.includes(tag)) return; st.tags.push(tag); }
      st.n += amount === undefined ? 1 : amount;
    }));
  },
  claim(scope, id) {
    const item = this.list(scope).find(x => x.id === id), m = data().missions;
    if (!item || !item.done || item.claimed || !Clock.trusted()) return false;
    const key = 'mission:' + scope + ':' + (scope === 'd' ? m.day : m.week) + ':' + id;
    if (!Economy.grant({ coins: item.coins, gems: item.gems || 0, xp: scope === 'd' ? 40 : 150 }, 'Mission: ' + item.text, key)) return false;
    m[scope][id].claimed = 1; Store.save(); return true;
  },
  login() {
    const l = data().login;
    const available = Clock.trusted() && l.last !== Clock.today() && !Economy.claimed('login:' + Clock.today());
    const streak = l.last === Clock.today(-1) ? l.streak + 1 : l.last === Clock.today() ? l.streak : 1;
    const day = available ? (streak - 1) % 7 + 1 : l.day;
    return { available, streak, day, reward: LOGIN[Math.max(0, day - 1)] };
  },
  claimLogin() {
    const s = this.login(), l = data().login;
    if (!s.available || !Economy.grant(s.reward, 'Daily login, day ' + s.day, 'login:' + Clock.today())) return false;
    l.last = Clock.today(); l.streak = s.streak; l.day = s.day; Clock.touch(); Store.save(); return s;
  },
  freeGift() {
    const key = 'gift:' + Clock.today();
    if (!Clock.trusted()) return false;
    const kinds = Object.keys(Economy.BOOSTERS), kind = kinds[Levels.dayNumber(Clock.today()) % kinds.length];
    if (!Economy.grant({ boosters: { [kind]: 1 } }, 'Daily free booster', key)) return false;
    Store.save(); return kind;
  },
  claimable() {
    return (this.login().available ? 1 : 0) + ['d', 'w'].reduce((n, s) => n + this.list(s).filter(x => x.done && !x.claimed).length, 0);
  }
};
