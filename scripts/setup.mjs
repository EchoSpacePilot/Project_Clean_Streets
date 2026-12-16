import { existsSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

mkdirSync('.local', { recursive: true });
const token = randomBytes(32).toString('hex');
if (!existsSync('.env.local')) {
  writeFileSync(
    '.env.local',
    `APP_MODE=demo\nMODEL_SERVICE_URL=http://127.0.0.1:8000\nMODEL_SERVICE_TOKEN=${token}\nMODEL_BACKEND=unconfigured\n`,
  );
}
if (!existsSync('apps/mobile/.env.local')) {
  copyFileSync('apps/mobile/.env.example', 'apps/mobile/.env.local');
}
if (!existsSync('apps/web/.env.local')) {
  copyFileSync('apps/web/.env.example', 'apps/web/.env.local');
}
console.log(
  'Local environment files are ready. Existing files were preserved.',
);
const result = spawnSync(process.execPath, ['scripts/model.mjs', 'setup'], {
  stdio: 'inherit',
});
process.exitCode = result.status ?? 1;
