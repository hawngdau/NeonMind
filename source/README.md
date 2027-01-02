# NEON MIND

A neon puzzle game for phones: 500 levels in five worlds, eight puzzle types, daily, weekly and seasonal challenges. Plain JavaScript, no backend, plays offline.

Neon Match · Block Master · Light Logic · Number Matrix · Memory Pulse · Hexa Flow · Quantum Shift · Laser Labyrinth

## Quick start
```
npm ci
npm run build
npm run serve      # http://localhost:8080
```
`dist/neon-mind.html` is a single file you can open directly (no install or offline features, and saves in local files are unreliable on some phones).

## Tests
```
npm test                 # unit: storage and migration, economy, streak, services
npm run test:gameplay    # all levels and setups solved or checked; match/blocks bots
npm run test:browser     # plays the game in Chromium (needs Python and Playwright)
```

## Documents
[Deployment](DEPLOYMENT.md) · [Architecture](ARCHITECTURE.md) · [Security and privacy](SECURITY.md) · [Test and performance report](REPORT.md) · [Changelog](CHANGELOG.md) · [Audit](docs/AUDIT.md) · [Ads](docs/ADS.md) · [Server](docs/BACKEND.md)

## Limits
- Progress is stored in the browser and can be edited by the player.
- No online leaderboards, accounts, cloud save, ads or purchases are connected.
- Not yet tested on real phones, Safari or Firefox.

Orbitron font: SIL Open Font License (`public/OFL-Orbitron.txt`).
