# Security and privacy

## External resources
The game loads nothing from other hosts. The browser tests record the requests of the hosted build and find none.

Removed in 3.0 (labelled Adsterra; ownership not verified): scripts from `bauval.org` and `abscloud.org` (banner, native banner, social bar, popunder) and a sponsored link to `araplhn.org`. EZmob and Qualiclicks code had already been removed by an earlier commit and stays out. **This ends that ad income** until a verified integration is added (docs/ADS.md).

Kept: the Google site verification, AdSense account and adsbitvex verification meta tags. They are text only and load nothing. Delete any you no longer use in `scripts/page.mjs`.

## Content security policy
`default-src 'none'`; scripts only from the game itself (by hash in the single file); no connections to other hosts. Styles allow inline attributes. `frame-ancestors` cannot be set in a meta tag; `vercel.json` sends `X-Frame-Options` instead.

## Input
- Saves from disk or from a pasted backup are rebuilt field by field from known types and values. Restoring shows what will be replaced and keeps a copy of the current save.
- Player name and other stored text are escaped before they reach the page.
- The only message listener is the service worker's `skip-waiting`.

## Limits you should know
- **Coins, gems, progress and claims are stored on the device and can be edited.** Nothing here is secure currency. Anything of real value needs a server that holds the authoritative state.
- Anyone with the device can read the save. It holds a display name and game progress, no passwords or keys.

## Privacy
No account, cookies or tracking. Gameplay statistics are off until the player turns them on, and stay on the device (no endpoint is configured). The hosting provider still sees ordinary web requests.

Reporting a problem: open an issue in the repository.
