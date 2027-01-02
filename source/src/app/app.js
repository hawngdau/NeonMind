/* app.js — boot, navigation and input routing. Screens are in ../screens, game sessions in session.js. */
import { Store, KEYS } from '../services/storage.js';
import { Audio } from '../services/audio.js';
import { Levels } from '../core/levels.js';
import { Achievements } from '../services/achievements.js';
import { Missions } from '../services/missions.js';
import { Analytics } from '../services/analytics.js';
import { PWA } from '../services/pwa.js';
import { Game } from './session.js';
import { router } from './router.js';
import { FX } from '../components/fx.js';
import { $, $$, toast, modal, closeModal, btn, choose, has, hideToast, trapTab } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { home, homeActions } from '../screens/home.js';
import { campaign, levels, modes, challenges, playActions, view } from '../screens/play.js';
import { missions, rewards, achievements, records, profile, progressActions } from '../screens/progress.js';
import { shop, shopActions } from '../screens/shop.js';
import { settings, settingsActions, applyAccessibility, restoreDialog, copyText } from '../screens/settings.js';

const RENDER = { menu: home, campaign, levels, modes, challenges, missions, rewards, shop, profile, achievements, records, settings };
const data = () => Store.data;
/* which bottom tab is lit for each screen */
const TAB = { menu: 'menu', modes: 'menu', missions: 'menu', rewards: 'menu', campaign: 'campaign', levels: 'campaign', challenges: 'challenges', shop: 'shop', profile: 'profile', achievements: 'profile', records: 'profile', settings: 'profile' };

/* world colours tint the accent; a bought theme overrides them */
function theme() {
  const root = document.documentElement, session = Game.session;
  const index = router.screen === 'levels' ? view.world : session ? session.cfg.world : Levels.worldOf(data().current);
  document.body.dataset.theme = data().cosmetics.theme;
  root.style.setProperty('--hue', Levels.WORLDS[index].hue);
  root.style.setProperty('--alt', Levels.WORLDS[index].alt);
  document.body.dataset.world = index;
}
function show(name) {
  hideToast();
  if (router.screen === 'game' && name !== 'game') Game.end();
  router.screen = name;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + name));
  const tabs = $('#tabs');
  tabs.hidden = name === 'game' || name === 'splash';
  $$('#tabs [data-to]').forEach(b => { if (b.dataset.to === TAB[name]) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  document.body.classList.toggle('playing', name === 'game');
  closeModal(); theme();
  if (RENDER[name]) RENDER[name]();
  const sc = $('#s-' + name + ' .scroll'); if (sc) sc.scrollTop = 0;
}
router.show = show;
router.refreshTheme = theme;
router.rerender = () => {
  if (!RENDER[router.screen]) return;
  const sc = $('#s-' + router.screen + ' .scroll'), y = sc ? sc.scrollTop : 0;
  RENDER[router.screen](); if (sc) sc.scrollTop = y;
};

const ACTIONS = Object.assign({ nav: el => show(el.dataset.to), pause: () => Game.pause() },
  homeActions, playActions, progressActions, shopActions, settingsActions);

function loginPrompt() {
  const l = Missions.login();
  if (!l.available) return;
  modal('<h2>Daily reward</h2><p>Day ' + l.day + ' of 7 · streak ' + l.streak + '</p><p class="bigicon gold">' + icon('gift') + '</p>' + btn('ok', 'Collect', 'primary') + btn('no', 'Later'), {
    ok: () => { closeModal(); if (Missions.claimLogin()) { Audio.play('reward'); Achievements.check(); toast('Collected'); router.rerender(); } },
    no: closeModal
  });
}
function welcome() {
  modal('<h2>Welcome to NEON MIND</h2><p>Eight kinds of puzzle take turns across 500 levels. Each one explains itself the first time you meet it.</p><p class="note">Progress saves on this device. No account needed.</p>' +
    btn('go', 'Play level 1', 'primary') + btn('no', 'Look around'), {
    go: () => { data().seen.welcome = 1; Store.save(); closeModal(); Game.start(Levels.level(data().current)); },
    no: () => { data().seen.welcome = 1; Store.save(); closeModal(); }
  });
}
/* A save that cannot be read is never replaced until the player chooses. */
function recovery() {
  modal('<h2>Your save could not be read</h2><p>Nothing has been overwritten. You can copy the damaged data, restore a backup, or start again.</p>' +
    btn('copy', 'Copy damaged data') + btn('restore', 'Restore from backup') + btn('fresh', 'Start a new game', 'danger'), {
    copy: () => { copyText('Damaged save', Store.rawUnreadable()); },
    restore: restoreDialog,
    fresh: () => modal('<h2>Start a new game?</h2><p>The damaged data stays aside under a separate name, but the game will not use it.</p>' + btn('yes', 'Start new', 'danger') + btn('no', 'Go back', 'primary'),
      { yes: () => { Store.startOver(); closeModal(); router.rerender(); }, no: recovery })
  });
}

function bind() {
  let lastAct = 0;
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-m]');
    if (m) { choose(m.dataset.m); return; }
    const b = e.target.closest('.boost');
    if (b) return Game.useBooster(b.dataset.k);
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled || !ACTIONS[a.dataset.act]) return;
    if (e.timeStamp - lastAct < 250) return; /* ignore accidental double taps */
    lastAct = e.timeStamp;
    Audio.play('click'); ACTIONS[a.dataset.act](a);
  });
  document.addEventListener('pointerdown', () => Audio.unlock(), { once: true });
  document.addEventListener('keydown', () => Audio.unlock(), { once: true });
  document.addEventListener('keydown', e => {
    trapTab(e);
    if (e.key !== 'Escape') return;
    const stay = ['resume', 'go', 'no', 'ok'].find(has);
    if (stay) choose(stay); else if (router.screen === 'game') Game.pause(); else if (router.screen !== 'menu') show('menu');
  });
  let sessionStart = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (router.screen === 'game') Game.pause(); FX.clear(); Analytics.track('session', { seconds: Math.round((Date.now() - sessionStart) / 1000) }); Store.save(); }
    else { sessionStart = Date.now(); Store.pull(); Missions.refresh(); if (router.screen !== 'game') router.rerender(); }
    Audio.sync();
  });
  window.addEventListener('storage', e => {
    if (e.key === KEYS.main && Store.pull() && router.screen !== 'game') { applyAccessibility(); theme(); router.rerender(); }
  });
  let rz = 0;
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { FX.resize(); const s = Game.session; if (s && s.mode) s.mode.resize(); }); };
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe($('#stage'));
  PWA.onChange(() => { if (router.screen === 'menu') home(); });
}

export function boot() {
  Store.load(); FX.init($('#fx')); applyAccessibility();
  if (!Store.blocked) { Missions.refresh(); Achievements.check(); }
  bind(); PWA.start(); show('menu');
  if (Store.blocked) return recovery();
  if (Store.recovered === 'backup') toast('Your save was damaged, so the last backup was restored');
  if (Store.recovered === 'migrated') toast('Your version 1 progress has been carried over');
  if (Store.recovered === 'newer') toast('This save is from a newer version. A copy was kept.');
  if (!data().seen.welcome && !data().stats.games) welcome(); else { data().seen.welcome = 1; loginPrompt(); }
}
