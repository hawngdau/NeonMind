/* Builds
     dist/web/            installable, offline-capable site for static hosting
     dist/neon-mind.html  one self-contained file (no install features)
   `--test` builds into dist-test/ and exposes window.NM for the browser tests. */
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './page.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const test = process.argv.includes('--test');
const dist = join(root, test ? 'dist-test' : 'dist'), web = join(dist, 'web');
const read = p => readFileSync(join(root, p), 'utf8');

const js = (await build({ entryPoints: [join(root, 'src/main.js')], bundle: true, format: 'iife', minify: !test, target: 'es2019', write: false,
  charset: 'utf8', define: { __TEST__: String(test) }, legalComments: 'none' })).outputFiles[0].text;
const css = (await transform(['font', 'tokens', 'base', 'screens', 'game', 'responsive'].map(n => read(`src/styles/${n}.css`)).join('\n'), { loader: 'css', minify: !test, charset: 'utf8' })).code;

/* Only our own files may load, and nothing may be sent elsewhere. */
const csp = script => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${script}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">\n`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(web, { recursive: true });

const inlineJs = js.replace(/<\/script/gi, '<\\/script');
const hash = `'sha256-${createHash('sha256').update(inlineJs).digest('base64')}'`;
writeFileSync(join(dist, 'neon-mind.html'), page({ head: csp(hash) + `<style>${css}</style>\n`, end: `<script>${inlineJs}</script>\n` }));

const pwaHead = csp("'self'") + '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n' +
  '<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<link rel="stylesheet" href="app.css">\n';
writeFileSync(join(web, 'index.html'), page({ head: pwaHead, end: '<script src="app.js"></script>\n' }));
writeFileSync(join(web, 'app.js'), js);
writeFileSync(join(web, 'app.css'), css);
cpSync(join(root, 'public/icons'), join(web, 'icons'), { recursive: true });
cpSync(join(root, 'public/manifest.webmanifest'), join(web, 'manifest.webmanifest'));
cpSync(join(root, 'public/OFL-Orbitron.txt'), join(web, 'OFL-Orbitron.txt'));

const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const files = walk(web).map(p => relative(web, p).replaceAll('\\', '/')).filter(f => !f.endsWith('.txt')).sort();
const digest = createHash('sha256');
files.forEach(f => digest.update(readFileSync(join(web, f))));
const version = digest.update(read('public/sw.js')).digest('hex').slice(0, 10);
writeFileSync(join(web, 'sw.js'), read('public/sw.js').replace('__VERSION__', version).replace('[/*FILES*/]', JSON.stringify(['./', ...files])));

const kb = p => (readFileSync(p).length / 1024).toFixed(1) + ' KB';
console.log(`${relative(root, dist)}: app.js ${kb(join(web, 'app.js'))}, app.css ${kb(join(web, 'app.css'))}, single file ${kb(join(dist, 'neon-mind.html'))}, cache ${version}, ${files.length} files`);
