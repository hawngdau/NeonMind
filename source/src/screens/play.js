import { Levels } from '../core/levels.js';
import { Achievements } from '../services/achievements.js';
import { Economy } from '../services/economy.js';
import { Missions } from '../services/missions.js';
import { Streak } from '../services/streak.js';
import { Store } from '../services/storage.js';
import { Game } from '../app/session.js';
import { router } from '../app/router.js';
import { icon } from '../components/icons.js';
import { helpHtml } from '../games/help.js';
import { $, esc, toast, modal, closeModal, btn } from '../components/ui.js';
import { data, today, meter, act, celebrate } from './common.js';

export const view = { world: 0, difficulty: 0 };

export function campaign() {
  $('#worldlist').innerHTML = Levels.WORLDS.map((w, i) => {
    const p = Achievements.world(i), open = data().unlocked > i * 100;
    return '<button type="button" class="card world' + (open ? '' : ' locked') + '" data-act="world" data-w="' + i + '" style="--hue:' + w.hue + ';--alt:' + w.alt + '">' +
      '<span class="orb">' + (open ? i + 1 : icon('lock')) + '</span><span class="grow"><b>' + w.name + '</b><small>Levels ' + (i * 100 + 1) + '–' + (i * 100 + 100) + ' · ' + w.intro + '</small>' + meter(p.cleared, 100) + '<small>' + p.cleared + '% complete · ' + p.stars + ' / 300 stars</small></span></button>';
  }).join('');
}
export function levels() {
  const d = data(), w = Levels.WORLDS[view.world];
  $('#levelhead').textContent = w.name;
  let html = '';
  for (let start = view.world * 100 + 1; start <= view.world * 100 + 100; start += 25) {
    let cells = '';
    for (let n = start; n < start + 25; n++) {
      const mode = Levels.MODES[(n - 1) % 8], st = d.stars[n] || 0, open = n <= d.unlocked, boss = Levels.isBoss(n), special = Levels.specialOf(n);
      cells += '<button type="button" class="lvl' + (open ? '' : ' locked') + (n === d.current ? ' cur' : '') + (boss ? ' boss' : special ? ' special' : '') + '" data-act="level" data-n="' + n + '" aria-label="Level ' + n + ', ' + Levels.INFO[mode].name + (open ? ', ' + st + ' stars' : ', locked') + (boss ? ', boss' : '') + '"><b>' + n + '</b>' + icon(open ? mode : 'lock') + '<small>' + '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i></small></button>';
    }
    html += '<h3>Sector ' + ((start - 1) % 100 / 25 + 1) + ' <small>' + start + '–' + (start + 24) + '</small></h3><div class="lvlgrid">' + cells + '</div>';
  }
  $('#levellist').innerHTML = html;
}
export function modes() {
  const h = data().high, ms = data().modeStats;
  $('#modelist').innerHTML = '<div class="segment" role="group" aria-label="Practice difficulty">' +
    Levels.DIFFICULTY.map((x, i) => '<button type="button" data-act="difficulty" data-i="' + i + '" aria-pressed="' + (i === view.difficulty) + '">' + x[0] + '</button>').join('') +
    '</div><p class="note center">The difficulty applies to Practice: free boosters, no rewards.</p>' +
    Levels.MODES.map(m => {
      const i = Levels.INFO[m], s = ms[m];
      return '<article class="card mode"><div class="micon">' + icon(m) + '</div><div class="grow"><h3>' + i.name + '</h3><p class="note">' + i.blurb + '</p><p class="note">Endless best ' + (h['endless:' + m] || 0) + ' · Timed best ' + (h['timed:' + m] || 0) + (s ? ' · ' + s.wins + ' wins' : '') + '</p></div>' +
        '<button type="button" class="icon ghost" data-act="howto" data-mode="' + m + '" aria-label="How to play ' + i.name + '">' + icon('help') + '</button>' +
        '<div class="row">' + act('endless', 'Endless', 'data-mode="' + m + '"', 'primary') + act('timed', 'Timed 90s', 'data-mode="' + m + '"') + act('practice', 'Practice', 'data-mode="' + m + '"') + '</div></article>';
    }).join('');
}
export function challenges() {
  const d = data(), day = today(), dc = Levels.daily(day), wc = Levels.weekly(day), ev = Levels.activeEvent(day);
  const dDone = Economy.claimed('daily:' + day), wDone = Economy.claimed('weekly:' + wc.week);
  const streak = Streak.current();
  const card = (cfg, title, reward, extra) => '<section class="card challenge"><div class="head"><div class="micon">' + icon(cfg.mode) + '</div><div class="grow"><h3>' + title + '</h3><p class="note">' + Levels.INFO[cfg.mode].name + ' · ' + esc(cfg.goal) + '</p></div></div><p class="gold">' + reward + '</p>' + extra + '</section>';
  const dots = Streak.history(14).map(x => '<i class="' + x.state + '" title="' + x.date + ': ' + x.state + '"><span>' + +x.date.slice(8) + '</span></i>').join('');
  let html = card(dc, 'Daily challenge', dDone ? 'Reward claimed. New puzzle tomorrow.' : (80 + 10 * Math.min(7, streak + 1)) + ' coins and 120 XP',
    act('daily', dDone ? 'Play again' : 'Start daily', '', 'primary') +
    '<div class="streak"><p><b>' + icon('flame') + ' ' + streak + '-day streak</b><span class="note">Best ' + d.daily.best + '</span></p><div class="days" aria-label="Last 14 days">' + dots + '</div></div>' +
    (Streak.canRepair() ? '<p class="note">You missed yesterday. Repair it to keep your ' + d.daily.streak + '-day streak.</p>' + act('repair', 'Repair for ' + Streak.REPAIR_GEMS + ' gems', d.gems < Streak.REPAIR_GEMS ? 'disabled' : '') : '')) +
    card(wc, 'Weekly challenge', wDone ? 'Reward claimed. New puzzle next Monday.' : '400 coins, 10 gems and 400 XP', act('weekly', wDone ? 'Play again' : 'Start weekly', '', 'primary'));
  if (ev) {
    const done = d.events[ev.key] || 0;
    html += '<section class="card challenge event"><h3>' + ev.name + '</h3><p class="note">Seasonal event, open until ' + ev.ends + '</p><div class="row">' +
      [0, 1, 2, 3, 4].map(i => act('event', (i < done ? '✓ ' : '') + (i + 1), 'data-s="' + i + '" aria-label="Stage ' + (i + 1) + '"' + (i > done ? ' disabled' : ''), i === done ? 'primary' : '')).join('') +
      '</div><p class="gold">Each stage pays once. Stage 5 adds 10 gems.</p></section>';
  } else {
    const n = Levels.nextEvent(day);
    html += '<section class="card challenge"><h3>No event right now</h3><p class="note">Next: ' + n.name + ', from ' + n.from[1] + '/' + n.from[0] + ' (day/month)</p></section>';
  }
  $('#challengebody').innerHTML = html + (Missions.Clock.trusted() ? '' : '<p class="note center">Your device date is earlier than your last visit, so dated rewards are paused.</p>');
}
export const playActions = {
  world: el => { const w = +el.dataset.w; if (data().unlocked <= w * 100) return toast('Clear level ' + (w * 100) + ' to open this world'); view.world = w; router.show('levels'); },
  level: el => { const n = +el.dataset.n; if (n > data().unlocked) return toast('Clear level ' + data().unlocked + ' first'); data().current = n; Store.save(); Game.start(Levels.level(n)); },
  difficulty: el => { view.difficulty = +el.dataset.i; router.rerender(); },
  howto: el => modal('<h2>' + Levels.INFO[el.dataset.mode].name + '</h2>' + helpHtml(el.dataset.mode) + btn('ok', 'Got it', 'primary'), { ok: closeModal }),
  endless: el => Game.start(Levels.free(el.dataset.mode, 'endless')),
  timed: el => Game.start(Levels.free(el.dataset.mode, 'timed')),
  practice: el => Game.start(Levels.practice(el.dataset.mode, view.difficulty, el.dataset.mode === 'shift' ? Math.floor(Math.random() * 3) : 0)),
  daily: () => Game.start(Levels.daily(today())),
  weekly: () => Game.start(Levels.weekly(today())),
  event: el => { const ev = Levels.activeEvent(today()), s = +el.dataset.s; if (ev && s <= (data().events[ev.key] || 0)) Game.start(Levels.eventStage(ev, s)); },
  repair: () => { if (Streak.repair()) celebrate('Streak repaired'); else toast('The streak cannot be repaired now'); }
};
