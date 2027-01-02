/* config.js — deployment settings, kept apart from game logic. No credentials ship with the game.
   With everything left null the game is fully playable offline with no ads and no network calls. */

export const Config = {
  version: '3.0.0',
  ads: { provider: null, interstitialEvery: 3, interstitialGapSeconds: 180, interstitialAfterWins: 8, rewardedDailyCap: 10 },
  analytics: { endpoint: null },
  api: { baseUrl: null }
};
