# Advertising integration

No ad network is connected, and no ad or ad button appears until you register one. The game is complete without it.

## Where the code is
- `src/services/ads.js` – the AdManager: consent, completion check, duplicate protection, daily cap, interstitial frequency.
- `src/config/config.js` – limits: interstitial every 3 wins, at least 180 s apart, none until 8 wins; 10 rewarded ads a day.

## Adapter contract
Add your own module (for example `src/services/ads-provider.js`), import it from `src/main.js`, and call:

```js
Ads.register({
  init({ consent }) {},                 // start the SDK; respect the consent flag
  isReady(type) { return false; },      // 'rewarded' | 'interstitial' | 'banner'
  showRewarded(placement) {},           // Promise<{ completed: boolean, id: string }>
  showInterstitial() {},                // Promise, resolves when closed
  showBanner(element) {}                // render into the element (menu only)
});
```
Resolve `completed: true` only from the network's own reward callback, with an id unique to that view. Never resolve it on click or on close.

Rewarded placements: `coins` (Rewards screen), `hint`, `extra`, `rescue` (after a loss), `double` (after a win).
Interstitials run only after you press a button on a results screen. Banners appear only on the main menu.

## Before you go live
- You need an account with a network that accepts HTML5 games (for example Google's H5 Games Ads or a game portal's SDK). Check their current eligibility rules.
- The ad consent switch in Settings appears once a provider is registered and is off by default. In the EEA, the UK and some other places you may also need a certified consent dialog from the provider.
- Publish a privacy policy. If children are a likely audience, additional rules apply.
- The build adds a content security policy that blocks every other host. Add the provider's exact hosts to `csp` in `scripts/build.mjs`. It will not load offline, which the game handles.
- Coins and claims live in the browser, so a determined player can edit them. Verify rewards on a server before anything of real value depends on them.

## Remove-ads or other purchases
Not implemented. A real purchase needs a payment provider and server-side receipt validation.
