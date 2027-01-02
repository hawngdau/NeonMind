/* ads.js — provider-independent AdManager. No provider ships with the game, so no ad UI appears.
   See docs/ADS.md for the adapter contract. Rewards are granted only from a completion result. */
import { Config } from '../config/config.js';
import { Store } from './storage.js';
import { Economy } from './economy.js';
import { Missions } from './missions.js';
import { Analytics } from './analytics.js';

let provider = null, busy = false, winsSinceAd = 0, lastInterstitial = 0;
const cfg = () => Config.ads;
const consented = () => Store.data.consent.ads === true;
const usedToday = () => Object.keys(Store.data.claims).filter(k => k.startsWith('ad:' + Missions.Clock.today() + ':')).length;
export const Ads = {
  register(adapter) {
    provider = adapter || null;
    if (provider && provider.init) { try { provider.init({ consent: consented() }); } catch (e) { provider = null; } }
  },
  configured: () => !!provider,
  consentChanged() { if (provider && provider.init) try { provider.init({ consent: consented() }); } catch (e) { /* keep playing */ } },
  /* false hides every "watch an ad" button */
  canReward() {
    if (!provider || !consented() || busy || usedToday() >= cfg().rewardedDailyCap) return false;
    try { return provider.isReady('rewarded') === true; } catch (e) { return false; }
  },
  /* grant() runs once, only if the provider reports a completed view with a unique id */
  async rewarded(placement, grant) {
    if (!this.canReward()) return { ok: false, reason: 'unavailable' };
    busy = true;
    try {
      const result = await provider.showRewarded(placement);
      if (!result || result.completed !== true || !result.id) return { ok: false, reason: 'not completed' };
      const key = 'ad:' + Missions.Clock.today() + ':' + String(result.id);
      if (Economy.claimed(key)) return { ok: false, reason: 'already rewarded' };
      Store.data.claims[key] = Date.now();
      grant(); Store.save();
      Analytics.track('ad_completed');
      return { ok: true };
    } catch (e) { return { ok: false, reason: 'failed to load' }; }
    finally { busy = false; }
  },
  /* call only between levels, never during play */
  async betweenLevels() {
    winsSinceAd++;
    if (!provider || busy || winsSinceAd < cfg().interstitialEvery || Store.data.stats.wins < cfg().interstitialAfterWins) return false;
    if (Date.now() - lastInterstitial < cfg().interstitialGapSeconds * 1000) return false;
    try {
      if (provider.isReady('interstitial') !== true) return false;
      busy = true; winsSinceAd = 0; lastInterstitial = Date.now();
      await provider.showInterstitial();
      return true;
    } catch (e) { return false; }
    finally { busy = false; }
  },
  banner(slot) {
    slot.hidden = true;
    if (!provider || !provider.showBanner) return;
    try { if (provider.isReady('banner') === true) { slot.hidden = false; provider.showBanner(slot); } } catch (e) { slot.hidden = true; }
  }
};
