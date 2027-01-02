# Architecture

Plain JavaScript (ES modules), no runtime dependencies. One development dependency: esbuild.

```
src/
  main.js            boot (test builds also expose window.NM)
  app/               app.js (navigation, input), session.js (one game: timer, boosters, rewards), router.js
  screens/           one file per group of screens
  games/             <mode>/rules.js (pure, no DOM) and board.js (drawing and input); kit.js, help.js
  core/              levels.js (500 levels, daily, weekly, events), rng.js
  services/          storage, schema, economy, missions, achievements, stats, streak,
                     audio, analytics, ads, leaderboard, pwa
  components/        dialog and toast (ui.js), icons.js, particles (fx.js)
  styles/            tokens, base, screens, game, responsive, embedded Orbitron font
scripts/             build.mjs, page.mjs (the HTML), serve.mjs
public/              manifest, service worker, icons
tests/               unit/, gameplay/, browser/
```

## Interfaces
- **Board:** `factory(session)` returns `{ busy, save, restore, hint, shuffle, bomb, disarm, resize, destroy }`.
- **Session** (given to a board): `cfg`, `rand`, `moves`, `addScore`, `useMove`, `mistake`, `checkpoint`, `progress`, `wait`, `win`, `outOfMoves`, `stuck`, `locked`.
- **Router:** sessions call `router.show(name)`; they do not import screens.
- **Storage:** everything reads `Store.data`. It is updated in place, including when another tab saves.
- **Balances** change only through `Economy.grant`, `spend`, `use` and `buyBooster` (rewarded ads add to boosters through the AdManager callback).

## Save format
Key `neonmind.save.v2` (kept so progress carries over), `v: 3`. `schema.js` rebuilds every save from recognised, type-checked fields. Added in 3: `history`, `modeStats`, `dailyLog`, `weekly`, `settings.contrast`, `settings.largeText`. Before an older save is rewritten, its original text is copied to `neonmind.save.premigration`.

Going back to 2.0 keeps levels, coins and records, but 2.0 drops the fields added in 3.

## Timing
Days are the device's local calendar days. If the clock is set earlier than the last day played, dated rewards pause.
