/* node tests/economy.test.js — wallet, duplicate rewards, missions, login, achievements and ads. */
import { NM, ok, done } from '../harness.js';
const { Store, Economy: E, Missions: M, Analytics, Ads } = NM;
let day = new Date(2027, 2, 1, 12);
M.Clock.now = () => new Date(day);
const go = n => { day = new Date(2027, 2, 1 + n, 12); };
(async () => {
  Store.load(); const d = () => Store.data;
  ok(E.grant({ coins: 10 }, 't', 'k1') && !E.grant({ coins: 10 }, 't', 'k1') && d().coins === 210, 'keyed grant pays once');
  ok(!E.grant({ coins: -5 }, 't') && !E.grant({ coins: 1.5 }, 't') && !E.grant({ boosters: { nope: 1 } }, 't') && d().coins === 210, 'invalid rewards refused');
  ok(!E.spend({ coins: 9999 }, 't') && !E.spend({ coins: -50 }, 't') && !E.spend({}, 't') && d().coins === 210, 'cannot overspend or spend negatively');
  ok(E.buyBooster('hint') && d().coins === 180 && d().boosters.hint === 4, 'buy booster');
  d().coins = 0; ok(!E.buyBooster('bomb') && d().coins === 0, 'no purchase without coins');
  ok(!E.buyCosmetic('theme:void') && !E.equip('theme:void'), 'locked cosmetic cannot be equipped');
  d().gems = 40; ok(E.buyCosmetic('theme:void') && !E.buyCosmetic('theme:void') && d().gems === 10 && E.equip('theme:void'), 'cosmetic bought once');

  ok(M.claimLogin() && !M.claimLogin(), 'login once per day');
  Store.load(); ok(!M.claimLogin(), 'login not repeatable after reload');
  for (let i = 1; i < 7; i++) { go(i); ok(M.claimLogin().day === i + 1, 'login day ' + (i + 1)); }
  go(7); ok(M.claimLogin().day === 1 && d().login.streak === 8, 'calendar wraps, streak continues');
  go(3); ok(!M.claimLogin() && !M.freeGift(), 'turning the clock back gives nothing');
  go(20); ok(M.claimLogin().streak === 1, 'missed days reset the streak');
  ok(M.freeGift() && !M.freeGift(), 'one free booster a day');

  const first = M.list('d')[0];
  ok(!M.claim('d', first.id), 'unfinished mission cannot be claimed');
  for (let i = 0; i < first.goal; i++) M.report(first.event, first.goal > 100 ? first.goal : 1, first.event === 'mode' ? 'm' + i : undefined);
  const before = d().coins;
  ok(M.claim('d', first.id) && !M.claim('d', first.id) && d().coins === before + first.coins, 'mission claimed once');
  M.report('mode', 1, 'match'); M.report('mode', 1, 'match');
  ok((d().missions.w.modes8 || {}).n === new Set((d().missions.w.modes8 || {}).tags).size, 'distinct missions count each item once');
  go(21); ok(M.list('d').every(x => !x.claimed && x.have === 0), 'daily missions reset next day');

  d().stats.wins = 1; const a = NM.Achievements.check(), c = d().coins;
  ok(a.length >= 1 && NM.Achievements.check().length === 0 && d().coins === c, 'achievement pays once');
  for (let n = 1; n <= 100; n++) d().stars[n] = 3;
  ok(NM.Achievements.check().some(x => x.includes('Neon City')) && NM.Achievements.check().length === 0, 'world bonus once');

  ok(!Analytics.track('game_started', { level: 1 }), 'analytics off without consent');
  d().consent.analytics = true;
  Analytics.track('game_started', { level: 1 }); Analytics.track('level_failed', { level: 1 }); Analytics.track('level_completed', { level: 1, moves: 9, seconds: 30 });
  ok(Analytics.report().worlds[0].completionRate === 0.5 && Analytics.report().worlds[0].averageMoves === 9, 'balancing report');

  let grants = 0; const reward = () => grants++;
  ok(!Ads.canReward() && !(await Ads.rewarded('coins', reward)).ok && grants === 0, 'no provider: no ads, no reward');
  let result = { completed: false, id: 'a' }, ready = true, shown = 0;
  Ads.register({ isReady: () => ready, showRewarded: async () => { if (result === 'boom') throw new Error('x'); return result; }, showInterstitial: async () => { shown++; } });
  ok(!Ads.canReward(), 'no ads without consent'); d().consent.ads = true;
  await Ads.rewarded('coins', reward); ok(grants === 0, 'abandoned ad gives nothing');
  result = 'boom'; ok((await Ads.rewarded('coins', reward)).reason === 'failed to load' && grants === 0, 'load failure handled');
  result = { completed: true, id: 'b' }; await Ads.rewarded('coins', reward); await Ads.rewarded('coins', reward);
  ok(grants === 1, 'same completion rewards once');
  result = { completed: true, id: 'c' }; await Promise.all([Ads.rewarded('coins', reward), Ads.rewarded('coins', reward)]);
  ok(grants === 2, 'double tap rewards once');
  for (let i = 0; i < 20; i++) { result = { completed: true, id: 'd' + i }; await Ads.rewarded('coins', reward); }
  ok(grants === NM.Config.ads.rewardedDailyCap, 'daily cap');
  d().stats.wins = 50; for (let i = 0; i < 9; i++) await Ads.betweenLevels();
  ok(shown === 1, 'interstitials are frequency capped');
  done('economy');
})();
