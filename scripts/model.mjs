import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync('.local/uv-cache', { recursive: true });
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const action = process.argv[2] ?? 'dev';
const args = [
  '--cache-dir',
  resolve('.local/uv-cache'),
  'run',
  '--project',
  'services/model',
];
if (action === 'setup') args.splice(2, 1, 'sync');
else if (action === 'test')
  args.push('pytest', '-c', 'services/model/pyproject.toml');
else if (action === 'lint')
  args.push('ruff', 'check', 'services/model/app', 'services/model/tests');
else
  args.push(
    'uvicorn',
    'app.main:app',
    '--app-dir',
    'services/model',
    '--host',
    '127.0.0.1',
    '--port',
    '8000',
    '--reload',
    '--reload-dir',
    'services/model/app',
  );
const child = spawn('uv', args, {
  stdio: 'inherit',
  env: { ...process.env, UV_PYTHON: '3.12' },
});
child.on('error', () => {
  console.error(
    'Install uv from https://docs.astral.sh/uv/getting-started/installation/ then run npm run setup.',
  );
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
process.on('SIGINT', () => child.kill('SIGINT'));
