import { Levels } from '../core/levels.js';
import { Achievements } from '../services/achievements.js';
import { Economy } from '../services/economy.js';
import { Missions } from '../services/missions.js';
import { Leaderboard } from '../services/leaderboard.js';
import { Ads } from '../services/ads.js';
import { Store } from '../services/storage.js';
import { Stats } from '../services/stats.js';
import { router } from '../app/router.js';
import { icon } from '../components/icons.js';
import { $, esc, toast } from '../components/ui.js';
import { data, today, stat, meter, act, rewardText, duration, empty, celebrate } from './common.js';

const view = { board: 'score', scope: 'personal' };

export function missions() {
  const block = (s, title) => '<h3>' + title + '</h3>' + Missions.list(s).map(m => '<div class="card line"><div class="grow">' + m.text + meter(m.have, m.goal) + '<small>' + m.have + ' / ' + m.goal + ' · ' + m.coins + ' coins' + (m.gems ? ' + ' + m.gems + ' gems' : '') + '</small></div>' +
    (m.claimed ? '<span class="note">Claimed</span>' : act('claim', 'Claim', 'data-s="' + s + '" data-id="' + m.id + '"' + (m.done ? '' : ' disabled'), m.done ? 'primary' : '')) + '</div>').join('');
  $('#missionbody').innerHTML = block('d', 'Today') + block('w', 'This week');
}
export function rewards() {
  const l = Missions.login(), giftTaken = Economy.claimed('gift:' + today());
  const calendar = Missions.LOGIN.map((r, i) => {
    const n = i + 1, state = n < l.day || (n === l.day && !l.available) ? 'got' : n === l.day ? 'now' : '';
    return '<div class="day ' + state + (n === 7 ? ' big' : '') + '"><b>Day ' + n + '</b><small>' + rewardText(r) + '</small>' + (state === 'got' ? '<em>✓</em>' : '') + '</div>';
  }).join('');
  $('#rewardbody').innerHTML = '<div class="card center"><h3>Login calendar</h3><p class="note">' + (l.available ? 'Day ' + l.day + ' is ready' : 'Streak ' + data().login.streak + '. Come back tomorrow.') + '</p><div class="calendar">' + calendar + '</div>' +
    act('login', l.available ? 'Claim day ' + l.day : 'Claimed today', l.available ? '' : 'disabled', 'primary') + '</div>' +
    '<div class="card line"><div class="grow">Daily free booster<small>One a day, a different kind each time</small></div>' + act('gift', giftTaken ? 'Claimed' : 'Claim', giftTaken ? 'disabled' : '', 'primary') + '</div>' +
    (Ads.canReward() ? '<div class="card line"><div class="grow">Watch an ad<small>Earn 40 coins</small></div>' + act('adcoins', 'Watch') + '</div>' : '') +
    '<h3>Reward history</h3>' + (data().ledger.length ? '<div class="card"><dl>' + data().ledger.slice().reverse().slice(0, 25).map(e => stat(esc(e.reason), (e.coins ? (e.coins > 0 ? '+' : '') + e.coins + ' coins ' : '') + (e.gems ? (e.gems > 0 ? '+' : '') + e.gems + ' gems ' : '') + (e.boosters ? rewardText({ boosters: e.boosters }) : ''))).join('') + '</dl></div>'
      : empty('Nothing yet', 'Rewards and purchases will be listed here.'));
}
export function achievements() {
  const d = data(), got = Object.keys(d.badges).length;
  $('#badgelist').innerHTML = '<div class="card">' + got + ' of ' + Achievements.BADGES.length + ' earned · 50 coins each' + meter(got, Achievements.BADGES.length) + '</div>' +
    Achievements.BADGES.map(([id, name, desc]) => '<div class="card line badge' + (d.badges[id] ? ' got' : '') + '"><span class="micon">' + icon(d.badges[id] ? 'trophy' : 'lock') + '</span><div class="grow">' + name + '<small>' + desc + '</small></div></div>').join('');
}
export async function records() {
  const scopes = Leaderboard.scopes(), body = $('#recordbody'), d = data();
  const chips = (name, list, current) => '<div class="chips">' + list.map(([k, v]) => '<button type="button" class="chip' + (k === current ? ' on' : '') + '" aria-pressed="' + (k === current) + '" data-act="' + name + '" data-k="' + k + '">' + v + '</button>').join('') + '</div>';
  const head = chips('board', Object.entries(Leaderboard.BOARDS).concat([['modes', 'By puzzle'], ['recent', 'Recent games']]), view.board) +
    (scopes.length > 1 ? chips('scope', scopes.map(s => [s, s]), view.scope) : '<p class="note center">Your own records on this device. Online rankings need a server, which is not set up.</p>');
  let html;
  if (view.board === 'modes') {
    const used = Levels.MODES.filter(m => d.modeStats[m]);
    html = used.length ? used.map(m => { const s = d.modeStats[m]; return '<div class="card"><h3>' + Levels.INFO[m].name + '</h3><dl>' + stat('Games', s.games) + stat('Wins', s.wins) + stat('Win rate', Math.round(s.wins / Math.max(1, s.games) * 100) + '%') + stat('Playtime', duration(s.time)) + '</dl></div>'; }).join('')
      : empty('No games yet', 'Play a puzzle and its numbers appear here.');
  } else if (view.board === 'recent') {
    html = d.history.length ? '<div class="card"><dl>' + d.history.slice().reverse().map(e => stat((e.won ? '' : 'Lost · ') + Stats.title(e) + ' · ' + Levels.INFO[e.mode].name, e.score + (e.stars ? ' · ' + '★'.repeat(e.stars) : '') + ' · ' + duration(e.seconds))).join('') + '</dl></div>'
      : empty('No games yet', 'Your last 50 results appear here.');
  } else {
    let rows;
    try { rows = await Leaderboard.top(view.board, view.scope); }
    catch (e) { body.innerHTML = head + empty('Rankings could not be loaded', 'Check your connection and try again.'); return; }
    if (router.screen !== 'records') return;
    html = rows.length ? '<div class="card"><dl>' + rows.map(r => stat(esc(r.name), esc(r.value))).join('') + '</dl></div>' : empty('No records yet', 'Win a game to set one.');
  }
  body.innerHTML = head + html;
}
export function profile() {
  const d = data(), l = Achievements.playerLevel(d.xp), s = d.stats;
  const best = Object.values(d.high).reduce((a, b) => Math.max(a, b), 0);
  const days = [...Array(7)].map((_, i) => { const key = Missions.Clock.today(i - 6); return { key, games: (d.activity[key] || {}).games || 0 }; });
  const top = Math.max(1, ...days.map(x => x.games));
  $('#profilebody').innerHTML = '<div class="card center"><div class="avatar">' + esc(d.cosmetics.avatar) + '</div><h3>' + esc(d.cosmetics.title) + '</h3><p class="note">' + Achievements.rankOf(d.xp) + ' · Level ' + l + '</p>' + meter(d.xp - Achievements.xpFor(l), Achievements.xpFor(l + 1) - Achievements.xpFor(l)) + '<small>' + d.xp + ' / ' + Achievements.xpFor(l + 1) + ' XP</small></div>' +
    '<div class="row">' + act('nav', 'Achievements', 'data-to="achievements"') + act('nav', 'Records', 'data-to="records"') + act('nav', 'Settings', 'data-to="settings"') + '</div>' +
    '<div class="card"><label for="name">Player name</label><input id="name" maxlength="16" autocomplete="off" value="' + esc(d.name) + '"><label for="titlepick">Title</label><select id="titlepick">' +
    Achievements.TITLES.map(([t, how, test]) => '<option value="' + t + '"' + (t === d.cosmetics.title ? ' selected' : '') + (test(d) ? '' : ' disabled') + '>' + t + (test(d) ? '' : ' (' + how + ')') + '</option>').join('') + '</select></div>' +
    '<div class="card"><dl>' + [['Games played', s.games], ['Victories', s.wins], ['Defeats', s.losses], ['Moves made', s.moves], ['Best score', best], ['Playtime', duration(s.playtime)], ['Levels cleared', Object.keys(d.stars).length + ' / 500'], ['Stars', Achievements.starTotal(d) + ' / 1500'], ['Perfect wins', s.perfect], ['Bosses beaten', s.bosses], ['Achievements', Object.keys(d.badges).length + ' / ' + Achievements.BADGES.length], ['Login streak', d.login.streak]].map(r => stat(r[0], r[1])).join('') + '</dl></div>' +
    '<div class="card"><h3>Last 7 days</h3><div class="chart">' + days.map(x => '<div><i style="height:' + (x.games / top * 60 + 2) + 'px"></i><small>' + x.key.slice(8) + '</small><small>' + x.games + '</small></div>').join('') + '</div></div>' +
    '<div class="card"><h3>Worlds</h3><dl>' + Levels.WORLDS.map((w, i) => stat(w.name, Achievements.world(i).percent + '%')).join('') + '</dl></div>';
  $('#name').addEventListener('change', e => { d.name = e.target.value.trim().slice(0, 16) || 'Player'; Store.save(); });
  $('#titlepick').addEventListener('change', e => { d.cosmetics.title = e.target.value; Store.save(); router.rerender(); });
}
export const progressActions = {
  claim: el => { if (Missions.claim(el.dataset.s, el.dataset.id)) celebrate('Mission reward claimed'); },
  login: () => { const r = Missions.claimLogin(); if (r) celebrate('Day ' + r.day + ': ' + rewardText(r.reward)); },
  gift: () => { const k = Missions.freeGift(); if (k) celebrate('Free booster: ' + Economy.BOOSTERS[k].name); },
  adcoins: async () => { const r = await Ads.rewarded('coins', () => Economy.grant({ coins: 40 }, 'Rewarded ad')); if (r.ok) celebrate('+40 coins'); else toast('No reward: the ad did not finish'); },
  board: el => { view.board = el.dataset.k; records(); },
  scope: el => { view.scope = el.dataset.k; records(); }
};
