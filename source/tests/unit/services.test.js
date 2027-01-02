/* node tests/services.test.js — leaderboard: local records, and the remote adapter against a mock server. */
import { NM, ok, done } from '../harness.js';
(async () => {
  NM.Store.load(); NM.Store.data.high = { L1: 50, 'timed:laser': 900 };
  const local = await NM.Leaderboard.top('score');
  ok(NM.Leaderboard.scopes().join() === 'personal' && local[0].value === 900 && local[0].name === 'Laser Labyrinth Timed', 'personal records only without a server');
  ok(await NM.Leaderboard.submit({}) === false, 'nothing is sent without a server');
  const calls = [];
  globalThis.fetch = async (url, opt) => { calls.push([url, opt]); return { ok: true, json: async () => ({ entries: [{ name: 'mock', value: '7' }] }) }; };
  NM.Config.api.baseUrl = 'https://example.invalid/api'; /* mock server, test only */
  ok(NM.Leaderboard.scopes().includes('global'), 'online scopes appear when configured');
  const rows = await NM.Leaderboard.top('score', 'weekly');
  ok(rows[0].value === 7 && calls[0][0].endsWith('/leaderboards/score?scope=weekly'), 'reads the API');
  ok(await NM.Leaderboard.submit({ score: 1 }) && calls[1][1].method === 'POST', 'submits a run');
  done('services');
})();
