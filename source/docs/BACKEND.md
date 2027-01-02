# Connecting a server later (not included)

Set `api.baseUrl` in `src/config/config.js`. The client then shows Global, Weekly and Friends tabs and calls:

- `GET  {base}/leaderboards/{score|levels|fastest}?scope={global|weekly|friends}` → `{ "entries": [{ "name": "…", "value": 123 }] }`
- `POST {base}/runs` with `{ key, seed, score, seconds, moves }`

The server must authenticate players and treat every submitted number as a claim: rate-limit, bounds-check, and ideally replay the move list against the level seed (the client would need to start recording moves).

Cloud save: `Store.sync(adapter)` takes `{ pull(), push(save) }`. It keeps the best progress from both sides and the balances of the newer save. Accounts, sign-in and the adapter itself are not built. Do not keep passwords or tokens in localStorage; use an HttpOnly session cookie.

The content security policy only allows same-origin requests. Serve the API from the game's own host, or add its host to `connect-src` in `scripts/build.mjs`.
