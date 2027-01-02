/* stats.js — recent results, per-mode totals and a shareable summary. All local. */
import { Store } from './storage.js';
import { Levels } from '../core/levels.js';

export const Stats = {
  /* one call per finished game; practice is not recorded */
  record(cfg, result) {
    if (cfg.kind === 'practice') return;
    const d = Store.data, m = d.modeStats[cfg.mode] || (d.modeStats[cfg.mode] = { games: 0, wins: 0, losses: 0, time: 0 });
    m.games++; m[result.won ? 'wins' : 'losses']++; m.time += result.seconds;
    d.history.push({ at: Date.now(), mode: cfg.mode, kind: cfg.kind, level: cfg.kind === 'level' ? cfg.id : 0,
      won: result.won, score: result.score, stars: result.stars || 0, seconds: result.seconds, moves: result.moves });
    if (d.history.length > 50) d.history.splice(0, d.history.length - 50);
  },
  title(e) {
    if (e.kind === 'level') return 'Level ' + e.level;
    return { daily: 'Daily', weekly: 'Weekly', event: 'Event', timed: 'Timed', endless: 'Endless' }[e.kind];
  },
  share(cfg, result) {
    const name = cfg.kind === 'daily' ? 'Daily ' + cfg.date : cfg.title;
    return ['NEON MIND · ' + name, Levels.INFO[cfg.mode].name,
      result.stars ? '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars) : '',
      result.score + ' pts · ' + result.seconds + ' s'].filter(Boolean).join(' · ');
  }
};
