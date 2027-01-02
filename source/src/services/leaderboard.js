/* leaderboard.js — service interface. Ships with personal records only. Global, weekly and friends
   boards appear only when config.api.baseUrl points at a server that validates scores. */
import { Config } from '../config/config.js';
import { Store } from './storage.js';
import { Levels } from '../core/levels.js';
import { Achievements } from './achievements.js';

const BOARDS = { score: 'Highest scores', levels: 'Levels completed', fastest: 'Fastest challenge wins' };
const label = key => {
  if (key[0] === 'L') return 'Level ' + key.slice(1);
  const [kind, mode] = key.split(':');
  const name = mode && Levels.INFO[mode] ? Levels.INFO[mode].name + ' ' : '';
  return name + ({ daily: 'Daily', weekly: 'Weekly', timed: 'Timed', endless: 'Endless', event: 'Event' }[kind] || kind);
};
const local = {
  scopes: ['personal'],
  async top(board) {
    const d = Store.data;
    if (board === 'levels') return Levels.WORLDS.map((w, i) => ({ name: w.name, value: Achievements.world(i).cleared + ' / 100' }));
    if (board === 'fastest') return Object.entries(d.fastest).sort((a, b) => a[1] - b[1]).slice(0, 10).map(([k, v]) => ({ name: label(k), value: v + ' s' }));
    return Object.entries(d.high).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => ({ name: label(k), value: v }));
  },
  async submit() { return false; }
};
const remote = base => ({
  scopes: ['personal', 'global', 'weekly', 'friends'],
  async top(board, scope) {
    if (scope === 'personal') return local.top(board);
    const res = await fetch(base + '/leaderboards/' + encodeURIComponent(board) + '?scope=' + encodeURIComponent(scope), { credentials: 'include' });
    if (!res.ok) throw new Error('leaderboard ' + res.status);
    return (await res.json()).entries.map(e => ({ name: String(e.name), value: Number(e.value) }));
  },
  /* the server must replay or bounds-check the run; the client's number is only a claim */
  async submit(run) {
    try { return (await fetch(base + '/runs', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(run) })).ok; }
    catch (e) { return false; }
  }
});
const service = () => Config.api.baseUrl ? remote(Config.api.baseUrl) : local;
export const Leaderboard = { BOARDS, label, scopes: () => service().scopes, top: (b, s) => service().top(b, s || 'personal'), submit: run => service().submit(run) };
