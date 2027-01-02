# Upgrade plan for 3.0

| Phase | Work | Reason |
|---|---|---|
| 1 | Audit | See AUDIT.md |
| 2 | ES modules, one folder per puzzle, esbuild | Explicit dependencies and testable parts. Vite was considered: it would need plugins for the single-file build and the precache list, and a 50-line esbuild script does both. |
| 3 | Design tokens, home screen, bottom tabs, one icon set | Clearer hierarchy, less decoration |
| 4 | Tutorials, streak history and repair, per-puzzle statistics, result sharing, keyboard play | Fit the existing game and can be tested |
| 5 | No idle timers or background animation; game ticker only during a game | Battery |
| 6 | Remove unverified ad code, content security policy, save schema, cross-tab merge, recovery | Findings 1, 3, 5, 6 |
| 7 | Deployable PWA output and hosting config | Finding 4 |
| 8–10 | Tests, documents, packaging | |

Puzzle rules, generators, level data, seeds, prices and rewards are unchanged, so levels play as they did in 2.0.
