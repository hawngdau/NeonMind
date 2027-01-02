import { Levels } from '../core/levels.js';
import { Achievements } from '../services/achievements.js';
import { Economy } from '../services/economy.js';
import { Missions } from '../services/missions.js';
import { Streak } from '../services/streak.js';
import { Ads } from '../services/ads.js';
import { PWA } from '../services/pwa.js';
import { Game } from '../app/session.js';
import { icon } from '../components/icons.js';
import { $ } from '../components/ui.js';
import { data, today } from './common.js';

export function home() {
  const d = data(), l = Achievements.playerLevel(d.xp), lo = Achievements.xpFor(l), hi = Achievements.xpFor(l + 1);
  $('#m-avatar').textContent = d.cosmetics.avatar;
  $('#m-level').textContent = 'Level ' + l; $('#m-rank').textContent = Achievements.rankOf(d.xp);
  $('#m-coins').textContent = d.coins; $('#m-gems').textContent = d.gems;
  $('#m-xp').style.width = ((d.xp - lo) / (hi - lo) * 100) + '%';

  const cfg = Levels.level(d.current), w = Levels.WORLDS[cfg.world], cleared = Achievements.world(cfg.world).cleared;
  $('#m-world').textContent = w.name + ' · ' + cleared + '/100';
  $('#m-play').textContent = cfg.title + ' · ' + Levels.INFO[cfg.mode].name;
  $('#m-goal').textContent = cfg.goal;
  $('#m-mode').innerHTML = icon(cfg.mode);
  $('#m-worldbar').style.width = cleared + '%';

  const done = Economy.claimed('daily:' + today()), streak = Streak.current();
  $('#m-daily').textContent = done ? 'Done today. Come back tomorrow.' : 'Today’s puzzle: ' + Levels.INFO[Levels.daily(today()).mode].name;
  $('#m-streak').textContent = streak;
  $('#m-week').innerHTML = Streak.history(7).map(x => '<i class="' + x.state + '"></i>').join('');
  $('#m-week').setAttribute('aria-label', 'Daily streak ' + streak + ' days');

  const claims = Missions.claimable();
  $('#m-dot').hidden = !claims; $('#m-dot').textContent = claims;
  $('#m-install').hidden = !PWA.canInstall();
  $('#m-update').hidden = !PWA.updateReady();
  Ads.banner($('#adslot'));
}
export const homeActions = {
  play: () => Game.start(Levels.level(data().current)),
  install: () => PWA.install(),
  update: () => PWA.applyUpdate()
};
