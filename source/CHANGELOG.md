# Changelog

## 3.0.0 – January 2027
### Added
- New home screen with Continue and Daily cards, bottom navigation, one icon set, design tokens.
- How-to steps for each puzzle, a note the first time a mechanic appears, "How to play" in Pause and Puzzle modes.
- 14-day streak history; one missed day can be repaired for 5 gems.
- Per-puzzle statistics, last 50 results, shareable result text.
- Keyboard play on the Match, Blocks, path and Laser boards; focus stays in dialogs.
- High contrast and larger text.
- Recovery dialog for an unreadable save; changes from another tab are merged.

### Changed
- Source split into ES modules and built with esbuild (was `build.py`).
- No splash delay, background particles or looping background animation.
- The ticker runs only during a game.

### Fixed
- The ad footer covered the booster buttons (ad code removed).
- Restoring a crafted backup could run script.
- An unreadable save was replaced without asking.
- Enter on a focused Number Matrix key pressed OK instead.

### Removed
- Third-party ad scripts and sponsored link (see SECURITY.md).
- Old ZIP archives and the hand-edited root `index.html` (they remain in Git history).
