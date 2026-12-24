// Local preview built from the labelled TEST data (tests/fixtures/data), behind the password lock. Password: local-test-pass
import { spawnSync, spawn } from 'node:child_process';
const env = { ...process.env, DATA_DIR: 'tests/fixtures/data' };
const b = spawnSync('npx', ['astro', 'build'], { env, stdio: 'inherit', shell: true });
if (b.status !== 0) process.exit(b.status ?? 1);
spawn('npx', ['wrangler', 'dev', '--port', '8789', '--var', 'SITE_PASSWORD:local-test-pass', '--var', 'SESSION_SECRET:local-test-secret-0123456789'], { env, stdio: 'inherit', shell: true });
