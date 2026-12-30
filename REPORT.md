# Test and performance report — 30 December 2026

## Executed, all passing
| Suite | Checks | Covers |
|---|---|---|
| levels | 3930 | 500 levels deterministic; logic, hex, matrix, shift and laser boards solved or shown deducible; 400 daily, weekly, event and practice setups |
| economy | 35 | wallet validation, once-only rewards, login calendar, clock rollback, missions, achievements, ad callbacks (fake provider) |
| storage | 13 | round trip, backup, corrupt data, 1.0 migration, field repair, sync conflict rule, blocked storage |
| services | 5 | leaderboard, local and against a mock server |
| balance | 126 levels | every match and blocks level simulated (see BALANCE.md) |
| browser | 242 | headless Chromium with touch: all 8 modes won through the real controls, later mechanics, boosters, rewards, timers, reload, recovery, 320×568, 360×800, 390×844, 780×360, 820×1180, 1280×800, manifest, installability, offline, update |

Match and Block Master levels are checked by simulation, not proven winnable.

## Performance (desktop Chromium, CPU slowed 4×, 360×800)
DOM ready 148 ms. Menu and a match cascade held 61 fps (95th percentile frame 17 ms). Over 240 game sessions: heap 3.0–3.1 MB, 205 elements and 34 event listeners, unchanged. Single file 213 KB.

## Not tested
Real Android phones (TECNO or other), iPhone or Safari, Firefox, Edge, actual installation from a home screen, how the sound and music sound, vibration, any real ad network or server, and how hard the game feels to people.

## Features
**Working:** 500 levels in 5 worlds with bosses every 25 and challenge levels; 8 modes; campaign, endless, timed, practice, daily, weekly and seasonal events; XP, ranks, titles, statistics, achievements, daily and weekly missions, 7-day calendar; coins, earned-only gems, boosters, cosmetics, history; versioned save with backup; offline install; music and effects.

**Needs something external:** ads (a network account and adapter), global/weekly/friends rankings and accounts and cloud sync (a server), real-money purchases (a payment provider; not built), analytics collection across players (an endpoint; statistics stay on the device).

## Known limitations
- Rewards and saves live on the device and can be edited by a determined player.
- 341 of the 500 level setups are distinct in their rules; the rest share rules and differ in the board.
- With eight modes in rotation, a level number holds a different puzzle than in 1.0. Stars, coins and unlocks carry over.
- Seasonal events follow fixed yearly dates built into the game.
