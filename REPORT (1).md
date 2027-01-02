# Test and performance report – version 3.0.0, 2 January 2027

## Executed, all passing
| Command | Checks | Covers |
|---|---|---|
| `npm test` | storage 30, economy 35, streak and statistics 12, services 5 | migration from 1.0 and 2.0, recovery, hostile input, two-tab merge, once-only rewards, clock rollback |
| `npm run test:gameplay` | levels 3930, balance 126 | 500 levels deterministic; path, matrix, shift and laser boards solved or shown deducible; match and blocks simulated |
| `npm run test:browser` | 324 | headless Chromium with touch: all eight modes won through the controls, boosters, timers, results, tutorials, keyboard, restore, recovery, two tabs, 320×568, 360×800, 390×844, 412×915, 780×360, 820×1180, 1280×800, manifest, installability, offline, update, no outside requests |

Both production builds were also opened and a game started, with no console errors under the content security policy.

Neon Match and Block Master levels are checked by simulation, not proven winnable. The browser tests run on a test build (unminified, with test hooks).

## Performance
Desktop Chromium, CPU slowed 4×, 360×800, single-file builds. The 2.0 figures were measured the same way.

| | 2.0 | 3.0 |
|---|---|---|
| Main thread busy on the idle home screen | 23.7% | 0.0% |
| Menu / match cascade frame rate | 61 / 60 fps | 61 / 61 fps |
| DOM ready (test build) | 153 ms | 216 ms |
| Heap after 240 games | 3.1 MB | 3.3 MB |
| Elements / listeners after 240 games | 205 / 34, flat | 253 / 35, flat |

DOM ready was measured on the unminified test build and was slower than 2.0 in this run. Production size: app.js about 127 KB and app.css 35 KB (2.0 single file: 213 KB).

## Not tested
Real Android phones or iPhones, Safari, Firefox, Edge, installing to a real home screen, how audio sounds, vibration, screen readers, a deployment on Vercel or any other host, any ad network or server, and how difficulty feels to people.

## Known limitations
- Saves and balances can be edited on the device.
- 341 of the 500 level setups are distinct in their rules; the rest differ in the board only.
- No online rankings, accounts, cloud sync, ads or purchases.
