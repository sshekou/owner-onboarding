import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'peak-owner-preview-'));
const publicDir = join(work, 'public');
mkdirSync(publicDir);
for (const file of ['index.html', '404.html', 'app.mjs', 'schema.mjs', 'styles.css', '_headers', '_redirects', 'assets']) {
  cpSync(join(root, file), join(publicDir, file), { recursive: true });
}
cpSync(join(root, 'functions'), join(work, 'functions'), { recursive: true });
cpSync(join(root, 'schema.mjs'), join(work, 'schema.mjs'));
try {
  const key = execFileSync('doppler', ['secrets', 'get', 'APTLY_API_KEY', '--plain', '--project', 'peak-properties', '--config', 'prd'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (!key) throw new Error('Missing Peak Properties API key');
  writeFileSync(join(work, '.dev.vars'), 'APTLY_API_KEY=' + JSON.stringify(key) + '\n', { mode: 0o600 });
} catch {
  rmSync(work, { recursive: true, force: true });
  console.error('Could not load APTLY_API_KEY from Doppler peak-properties/prd. Check Doppler access.');
  process.exit(1);
}
console.log('Starting Peak Properties preview with local session storage and the live Peak Aptly API.');
const child = spawn('npx', ['--yes', 'wrangler@4.86.0', 'pages', 'dev', publicDir, '--ip', '127.0.0.1',
  '--port', process.env.PORT || '4174', '--d1', 'DB=peak-owner-portal-local',
  '--persist-to', resolve(root, '.wrangler/state'), '--compatibility-date', '2026-05-01'],
{ cwd: work, stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: join(work, 'wrangler.log'), WRANGLER_REGISTRY_PATH: join(work, 'registry'), CHOKIDAR_USEPOLLING: '1', CLOUDFLARE_CF_FETCH_ENABLED: 'false' } });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => { rmSync(work, { recursive: true, force: true }); process.exitCode = code || 0; });
