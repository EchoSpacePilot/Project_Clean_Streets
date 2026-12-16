import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { networkInterfaces } from 'node:os';
if (!existsSync('.env.local')) {
  console.error('Run npm run setup first.');
  process.exit(1);
}
process.loadEnvFile('.env.local');
const mode = process.env.APP_MODE ?? 'demo';
if (!['demo', 'supabase'].includes(mode))
  throw new Error('APP_MODE must be demo or supabase');
const lan = process.argv.includes('--lan');
if (lan) {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  process.env.ALLOWED_ORIGINS = [
    process.env.ALLOWED_ORIGINS ??
      'http://localhost:8081,http://127.0.0.1:8081,http://localhost:3000,http://127.0.0.1:3000',
    ...ips.flatMap((ip) => [`http://${ip}:8081`, `http://${ip}:3000`]),
  ].join(',');
}
const specs = [
  { args: ['scripts/model.mjs', 'dev'], cwd: process.cwd() },
  {
    args: [
      resolve('node_modules/next/dist/bin/next'),
      'dev',
      '--hostname',
      lan ? '0.0.0.0' : '127.0.0.1',
      '--port',
      '3000',
    ],
    cwd: resolve('apps/web'),
  },
  {
    args: [
      resolve('node_modules/expo/bin/cli'),
      'start',
      '--web',
      '--port',
      '8081',
      lan ? '--lan' : '--localhost',
    ],
    cwd: resolve('apps/mobile'),
  },
];
const children = specs.map(({ args, cwd }) =>
  spawn(process.execPath, args, {
    stdio: 'inherit',
    cwd,
    windowsHide: true,
    env: {
      ...process.env,
      EXPO_PUBLIC_APP_MODE: mode,
      NEXT_PUBLIC_APP_MODE: mode,
    },
  }),
);
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32')
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      });
    else child.kill();
  }
  process.exitCode = code;
}
for (const child of children) {
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on('exit', (code) => stop(code ?? 0));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
console.log(
  `Clean Streets (${mode}) — mobile preview http://localhost:8081 · review/API http://localhost:3000 · model http://localhost:8000/health`,
);
