# Deployment

Requires Node 20 or newer.

```
npm ci
npm run build      # dist/web (installable site) and dist/neon-mind.html (one file)
npm run serve      # http://localhost:8080
```

Publish the contents of **`dist/web/`**. It must be served over HTTPS for install and offline play.

- **Vercel:** `vercel.json` sets the build command and output folder. Import the repository; if the project has custom build settings, reset them to default.
- **Netlify:** build command `npm run build`, publish directory `dist/web`. Or drag the built `web` folder onto app.netlify.com/drop.
- **Cloudflare Pages:** same command and directory.
- **GitHub Pages:** publish `dist/web` with a Pages action, or copy its contents to the branch Pages serves.

The old repository served `index.html` from its root. That file is gone, so **check the host's output folder before you merge**, or the site will show nothing.

## Keep the same address
Saves belong to the web address. A new domain starts empty; players can move with Settings → Copy save backup, then Restore.

## Updates
Each build gets a new cache name. Players with the game open or installed see "New version ready: reload" on the home screen. Do not cache `sw.js` for long.

## Configuration
`src/config/config.js`: version, ad limits, analytics endpoint (null), API base URL (null). No keys or secrets belong in it.
