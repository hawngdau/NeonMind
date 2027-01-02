/* Runs each unit test file in its own process and fails if any fails. */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const dir = new URL('./unit/', import.meta.url);
let bad = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.test.js')).sort()) {
  const r = spawnSync(process.execPath, [new URL(f, dir).pathname], { stdio: 'inherit' });
  if (r.status !== 0) bad++;
}
process.exit(bad ? 1 : 0);
