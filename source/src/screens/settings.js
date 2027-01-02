import { Config } from '../config/config.js';
import { Store } from '../services/storage.js';
import { Audio } from '../services/audio.js';
import { Analytics } from '../services/analytics.js';
import { Ads } from '../services/ads.js';
import { router } from '../app/router.js';
import { $, $$, esc, toast, modal, closeModal, btn, applyMotion, reducedMotion } from '../components/ui.js';
import { data, act } from './common.js';

export function applyAccessibility() {
  document.documentElement.classList.toggle('large', data().settings.largeText);
  document.body.classList.toggle('contrast', data().settings.contrast);
  applyMotion();
}
export function settings() {
  const s = data().settings, c = data().consent;
  const toggle = (k, label, on, extra) => '<div class="card line"><div class="grow">' + label + (extra ? '<small>' + extra + '</small>' : '') + '</div><button type="button" class="switch" role="switch" aria-checked="' + on + '" aria-label="' + label + '" data-act="toggle" data-k="' + k + '"><i></i></button></div>';
  const slider = (k, label) => '<label for="' + k + '">' + label + '</label><input id="' + k + '" data-k="' + k + '" type="range" min="0" max="1" step="0.05" value="' + s[k] + '">';
  $('#settingsbody').innerHTML = '<h3>Sound</h3>' + toggle('sound', 'Sound', s.sound, 'Off mutes music and effects') +
    '<div class="card">' + slider('volume', 'Master volume') + slider('music', 'Music volume') + slider('sfx', 'Effects volume') + '</div>' +
    toggle('vibration', 'Vibration', s.vibration, navigator.vibrate ? '' : 'This device or browser does not support it') +
    '<h3>Comfort</h3>' +
    toggle('motion', 'Animations and screen shake', s.motion, reducedMotion() ? 'Your device asks for reduced motion, so effects stay off' : '') +
    toggle('contrast', 'High contrast', s.contrast) + toggle('largeText', 'Larger text', s.largeText) +
    toggle('tips', 'How-to-play tips', s.tips) +
    '<h3>Privacy</h3><p class="note">The game makes no requests to other companies and needs no account. Your name and progress stay in this browser.</p>' +
    toggle('analytics', 'Gameplay statistics', c.analytics, 'Totals kept on this device to help balance levels') +
    (Ads.configured() ? toggle('ads', 'Allow advertising', c.ads, 'Needed before any ad is shown') : '') +
    (c.analytics ? '<div class="card">' + act('report', 'View gameplay report') + '</div>' : '') +
    '<h3>Your data</h3><div class="card">' + act('export', 'Copy save backup') + act('import', 'Restore from backup') + '</div>' +
    '<div class="card line"><div class="grow">Saved progress<small>' + (Store.available ? 'Saved automatically in this browser' : 'Storage is blocked or full: progress lasts until you close the page') + '</small></div>' + act('reset', 'Reset', '', 'danger') + '</div>' +
    '<p class="note center">Coins and progress are stored on your device, so they are not protected against editing.</p>' +
    '<p class="note center">NEON MIND ' + Config.version + '</p>';
  $$('#settingsbody input[type=range]').forEach(r => r.addEventListener('change', () => { data().settings[r.dataset.k] = +r.value; Store.save(); Audio.sync(); Audio.play('reward'); }));
}
export function restoreDialog() {
  modal('<h2>Restore backup</h2><p>Paste your backup text.</p><textarea id="backup" aria-label="Backup text"></textarea>' + btn('ok', 'Check backup', 'primary') + btn('no', 'Cancel'), {
    ok: () => {
      const text = $('#backup').value, next = Store.readBackup(text);
      if (!next) return toast('That is not a NEON MIND backup');
      modal('<h2>Replace your progress?</h2><p>The backup is at level ' + next.unlocked + ' with ' + next.coins + ' coins. You are at level ' + data().unlocked + ' with ' + data().coins + ' coins.</p>' + btn('yes', 'Restore', 'primary') + btn('no', 'Keep current'),
        { yes: () => { Store.importText(text); closeModal(); applyAccessibility(); router.show('menu'); toast('Progress restored'); }, no: closeModal });
    },
    no: closeModal
  });
}
export function copyText(title, value) {
  const manual = () => modal('<h2>' + title + '</h2><p>Select all of this text and keep it somewhere safe.</p><textarea id="backup" readonly aria-label="Backup text">' + esc(value) + '</textarea>' + btn('ok', 'Close', 'primary'), { ok: closeModal });
  if (navigator.clipboard) navigator.clipboard.writeText(value).then(() => toast('Copied. Paste it somewhere safe.'), manual); else manual();
}
export const settingsActions = {
  toggle: el => {
    const k = el.dataset.k, d = data();
    if (k === 'analytics') { d.consent.analytics = !d.consent.analytics; if (!d.consent.analytics) Analytics.clear(); }
    else if (k === 'ads') { d.consent.ads = !d.consent.ads; Ads.consentChanged(); }
    else d.settings[k] = !d.settings[k];
    Store.save(); applyAccessibility(); Audio.sync(); router.rerender();
    const again = $('#settingsbody [data-k="' + k + '"]'); if (again) again.focus({ preventScroll: true });
  },
  report: () => {
    const r = Analytics.report(), pct = v => v === null ? '–' : Math.round(v * 100) + '%', num = v => v === null ? '–' : Math.round(v);
    modal('<h2>Gameplay report</h2><p>Days played: ' + r.daysPlayed + '</p>' + r.worlds.map(w => '<p class="note"><b>' + w.world + '</b><br>' + w.starts + ' starts · ' + pct(w.completionRate) + ' completed · ' + num(w.averageMoves) + ' moves · ' + num(w.averageSeconds) + ' s · ' + w.hints + ' hints</p>').join('') +
      '<p class="note">Boosters: ' + esc(Object.entries(r.boosters).map(([k, v]) => k + ' ' + v).join(', ') || 'none') + '</p>' + btn('ok', 'Close', 'primary'), { ok: closeModal });
  },
  export: () => copyText('Save backup', Store.exportText()),
  import: restoreDialog,
  reset: () => modal('<h2>Erase everything?</h2><p>Levels, coins and records on this device will be deleted. This cannot be undone.</p>' + btn('yes', 'Erase progress', 'danger') + btn('no', 'Cancel', 'primary'),
    { yes: () => { Store.reset(); Analytics.clear(); applyAccessibility(); router.show('menu'); toast('Progress reset'); }, no: closeModal })
};
