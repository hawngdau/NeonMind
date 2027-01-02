import { Store } from '../services/storage.js';
import { Missions } from '../services/missions.js';
import { Economy } from '../services/economy.js';
import { Achievements } from '../services/achievements.js';
import { Audio } from '../services/audio.js';
import { FX } from '../components/fx.js';
import { toast } from '../components/ui.js';
import { router } from '../app/router.js';

export const data = () => Store.data;
export const today = () => Missions.Clock.today();
export const stat = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
export const meter = (have, goal) => '<div class="meter"><i style="width:' + Math.min(100, have / goal * 100) + '%"></i></div>';
export const act = (name, label, attrs, cls) => '<button type="button" class="btn small ' + (cls || '') + '" data-act="' + name + '" ' + (attrs || '') + '>' + label + '</button>';
export const rewardText = r => [r.coins && r.coins + ' coins', r.gems && r.gems + ' gems', ...Object.entries(r.boosters || {}).map(([k, n]) => n + ' ' + Economy.BOOSTERS[k].name)].filter(Boolean).join(' + ');
export const duration = s => s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' h';
export const empty = (title, body, action) => '<div class="empty"><h3>' + title + '</h3><p>' + body + '</p>' + (action || '') + '</div>';
export const celebrate = message => {
  Audio.play('reward'); FX.burst(window.innerWidth / 2, window.innerHeight / 2, '#FFC857', 50);
  Achievements.check(); toast(message); Store.save(); router.rerender();
};
