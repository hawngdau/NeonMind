import { boot } from './app/app.js';
import { router } from './app/router.js';
import { Game } from './app/session.js';
import { Levels } from './core/levels.js';
import * as Logic from './games/rules.js';
import { Store } from './services/storage.js';
import { Missions } from './services/missions.js';
import { Audio } from './services/audio.js';
import { Ads } from './services/ads.js';
import { Analytics } from './services/analytics.js';
import * as UI from './components/ui.js';

boot();
/* Only in test builds (node scripts/build.mjs --test). */
if (__TEST__) {
  window.NM = { Store, Levels, Logic, Game, Missions, Audio, Ads, Analytics, UI, App: { show: n => router.show(n) },
    debug: { get session() { return Game.session; } } };
}
