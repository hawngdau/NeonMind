/* achievements.js — player level, ranks, titles, achievements and world completion. */
import { Store } from './storage.js';
import { Levels } from '../core/levels.js';
import { Economy } from './economy.js';

const data = () => Store.data;
const playerLevel = xp => Math.floor(Math.sqrt(xp / 100)) + 1;
const xpFor = level => 100 * (level - 1) * (level - 1);
const RANKS = [['Beginner', 1], ['Advanced', 8], ['Expert', 18], ['Master', 32], ['Legendary', 50]];
const rankOf = xp => RANKS.filter(r => playerLevel(xp) >= r[1]).pop()[0];
const starTotal = d => Object.values(d.stars).reduce((a, b) => a + b, 0);
function world(w) {
  let cleared = 0, stars = 0;
  for (let n = w * 100 + 1; n <= w * 100 + 100; n++) { const s = data().stars[n] || 0; if (s) cleared++; stars += s; }
  return { cleared, stars, percent: cleared };
}
const BADGES = [
  ['first', 'First spark', 'Win your first level', d => d.stats.wins >= 1],
  ['ten', 'Warming up', 'Clear level 10', d => !!d.stars[10]],
  ['fifty', 'Circuit runner', 'Clear level 50', d => !!d.stars[50]],
  ['hundred', 'City lights', 'Clear level 100', d => !!d.stars[100]],
  ['l250', 'Halfway mind', 'Clear level 250', d => !!d.stars[250]],
  ['l500', 'Neon mind', 'Clear level 500', d => !!d.stars[500]],
  ['boss', 'Boss breaker', 'Beat a boss level', d => d.stats.bosses >= 1],
  ['boss10', 'Boss hunter', 'Beat 10 boss levels', d => d.stats.bosses >= 10],
  ['perfect', 'Flawless', '3 stars with no boosters', d => d.stats.perfect >= 1],
  ['perfect10', 'Precision', '10 perfect wins', d => d.stats.perfect >= 10],
  ['stars', 'Star collector', 'Earn 60 stars', d => starTotal(d) >= 60],
  ['stars600', 'Constellation', 'Earn 600 stars', d => starTotal(d) >= 600],
  ['combo', 'Chain reaction', 'Reach a ×4 combo', d => d.stats.bestCombo >= 4],
  ['lines', 'Line cleaner', 'Clear 50 lines', d => d.stats.lines >= 50],
  ['rich', 'Treasurer', 'Hold 1,000 coins', d => d.coins >= 1000],
  ['daily', 'Daily player', 'Finish a daily challenge', d => d.stats.dailies >= 1],
  ['streak', 'On a roll', '3-day daily streak', d => d.daily.best >= 3],
  ['weekly', 'Week warrior', 'Finish a weekly challenge', d => d.stats.weeklies >= 1],
  ['login7', 'Regular', 'Log in 7 days in a row', d => d.login.streak >= 7],
  ['rank', 'Rising mind', 'Reach player level 5', d => playerLevel(d.xp) >= 5]
];
const TITLES = [
  ['Newcomer', 'Where everyone starts', () => true],
  ['Puzzler', 'Win 10 games', d => d.stats.wins >= 10],
  ['Strategist', 'Reach the Advanced rank', d => playerLevel(d.xp) >= 8],
  ['Boss Breaker', 'Beat 5 bosses', d => d.stats.bosses >= 5],
  ['Perfectionist', '25 perfect wins', d => d.stats.perfect >= 25],
  ['Grandmaster', 'Reach the Master rank', d => playerLevel(d.xp) >= 32],
  ['Neon Legend', 'Clear level 500', d => !!d.stars[500]]
];
/* Returns the names of anything newly earned and pays it out once. */
function check() {
  const d = data(), got = [];
  for (let w = 0; w < 5; w++) {
    if (world(w).cleared === 100 && Economy.grant({ coins: 500, gems: 20 }, 'World complete: ' + Levels.WORLDS[w].name, 'world:' + w))
      got.push(Levels.WORLDS[w].name + ' complete (+500 coins, +20 gems)');
  }
  /* world bonuses come first because their coins can unlock a badge */
  BADGES.forEach(([id, name, , test]) => {
    if (d.badges[id] || !test(d)) return;
    d.badges[id] = Date.now();
    if (Economy.grant({ coins: 50 }, 'Achievement: ' + name, 'badge:' + id)) got.push(name + ' (+50 coins)');
  });
  return got;
}
export const Achievements = { BADGES, TITLES, RANKS, playerLevel, xpFor, rankOf, world, starTotal, check };
