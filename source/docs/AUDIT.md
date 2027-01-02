# Audit of the repository before version 3.0

Audited 2 January 2027, at commit `07abebf` ("Remove ad scripts from index.html").

## What was in the repository
| File | Finding |
|---|---|
| `index.html` | The 2.0 single-file build plus hand-added ad code and verification tags. This was the deployable page. |
| `neon-mind-2-source.zip` | The 2.0 source. The newest and only complete source. |
| `neon-mind-2-web.zip` | The installable web build. Identical to `dist/web` inside the source archive. |
| `README.md`, `REPORT.md` | README described version 1.0 (100 levels, five modes) and files that no longer existed. REPORT described 2.0. |

Apart from the ad code and meta tags, `index.html` matched the archive's `dist/neon-mind.html`.

## Problems found
1. **Third-party ad code was still live.** The last commit removed only EZmob and Qualiclicks. Remaining: scripts from `bauval.org` (banner, native, social bar), `abscloud.org` (popunder) and a link to `araplhn.org`, all labelled as Adsterra. Their ownership could not be verified.
2. **The ad footer covered the booster tray.** Measured at 360×800 with the ad hosts blocked: footer top 737 px, tray 736–800 px, and the element on top of the Hint button was the ad container.
3. **Script injection through "Restore from backup".** A save with markup in `cosmetics.avatar` ran script on the Profile screen (reproduced). Ledger values were also written unescaped.
4. **No offline play or install on the live page.** The repository had no `manifest.json` or `sw.js` at its root.
5. **Unreadable save replaced silently.** With no readable backup, 2.0 started a new game and saved over the damaged data (a copy was kept, with no way to get at it in the app).
6. **No cross-tab handling.** The last tab to save overwrote the other.
7. **Idle work.** Timers and CSS animations ran continuously; the menu kept the main thread about 24% busy with the CPU slowed 4×.
8. **Large files** mixed screens, rules and input (`app.js` 26 KB, `modes.js` 42 KB).

## Game modes found in the source
Neon Match, Block Master, Light Logic, Number Matrix, Memory Pulse, Hexa Flow, Quantum Shift (slide, circuit, sequence), Laser Labyrinth. All are implemented and playable; campaign, endless, timed, practice, daily, weekly and seasonal events use them.

## Earlier test claims
Rebuilt from the archive and rerun: levels 3930/0, economy 35/0, storage 13/0, services 5/0, balance 126/0, browser 242/0. They reproduce. None of them covered the deployed page with its ad code.

## Save versions
- 1.0: `neonmind.save.v1`, no `v` field.
- 2.0: `neonmind.save.v2`, `v: 2`, backup `.bak`.
- Analytics totals: `neonmind.analytics.v1`.
