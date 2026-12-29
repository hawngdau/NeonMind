# NEON MIND – Ultimate Puzzle Adventure

A puzzle game in plain HTML, CSS and JavaScript. No backend, no libraries, no installation.

## Play on Android
1. Save `dist/neon-mind.html` to your phone (Downloads folder).
2. Open it from your file manager and choose Chrome.
3. If Android will not open local files in Chrome, use a hosted copy (below). Then tap Chrome's ⋮ menu and **Add to Home screen**.

Progress is stored per address. A local file and a hosted copy keep separate saves, and some phone browsers do not keep saves for local files at all. A hosted copy is the reliable option.

## Deploy (static hosting)
Upload `dist/neon-mind.html` renamed to `index.html`, or the whole source folder.
- **Netlify:** drag the folder onto app.netlify.com/drop.
- **GitHub Pages:** push the files to a repository, then Settings → Pages → deploy from the main branch.
- **Cloudflare Pages:** create a project with direct upload and drop in the folder.

## How it plays
- 100 levels in five tiers. The five modes take turns (level 1 Match, 2 Blocks, 3 Logic, 4 Matrix, 5 Memory, and so on).
- Each mode also has Endless and Timed (90 s). There is one daily challenge per date.
- Boosters: Hint, Shuffle, Freeze (timed games only), Extra (games with a limit), Bomb, Undo.
- Levels 28 and up that are multiples of 7 have a countdown.

## Architecture
| File | Role |
|---|---|
| `index.html` | Screen structure |
| `style.css` | Theme, responsive layouts, animations |
| `storage.js` | Save and load with validation and an in-memory fallback |
| `audio.js` | Synthesised sound effects |
| `levels.js` | 100 level definitions, daily, timed and endless settings |
| `logic.js` | Pure puzzle rules and generators (no DOM) |
| `modes.js` | Board UI and input for the five modes |
| `game.js` | Screens, sessions, timer, boosters, rewards, achievements, particles |
| `build.py` | Builds the single-file version |

A *session* (in `game.js`) owns score, move limit, timer and undo history. Each mode exposes `save, restore, hint, shuffle, bomb, resize, destroy`, so boosters work the same way everywhere. One ticker drives game delays and countdowns, so pause stops both.

Solvability: Light Logic boards are cut from a path covering the whole grid, so a solution always exists. Number Matrix only hides a number if it can still be deduced. Neon Match reshuffles when no move remains. Block Master deals at least one shape that fits whenever any shape can.

Levels are generated from fixed seeds, so a level starts the same way on every attempt. Shuffle changes it.

## Tests
    node tests/balance.js                        # generators and difficulty bots
    python3 tests/browser.py index.html          # full play-through (needs Playwright)

## Testing checklist
Automated in headless Chromium with a phone-sized touch screen:
- [x] Each of the five modes played to a win
- [x] All 100 levels open; level unlocking
- [x] Touch drag (blocks), mouse drag (logic), taps
- [x] Boosters, including undo, and the shop
- [x] Pause, resume, restart, game over and rescue
- [x] Coins and login reward; save survives reload; damaged save handled
- [x] Endless and Timed start in every mode; daily challenge opens
- [x] Layout at 320×568, 780×360, 820×1180 and 1280×800

Still to check by hand:
- [ ] A real Android phone and an iPhone (Safari)
- [ ] How the sounds actually sound
- [ ] Frame rate on a mid-range phone
- [ ] Difficulty, especially Neon Match from level 66 (a simple bot wins about 35–55% there without boosters)
