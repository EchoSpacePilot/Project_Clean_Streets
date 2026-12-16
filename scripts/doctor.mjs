import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
const commands = [
  ['Node', process.execPath, ['--version']],
  ['Python/uv', 'uv', ['--version']],
  ['Docker', 'docker', ['info', '--format', '{{.ServerVersion}}']],
];
for (const [label, command, args] of commands) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 10000 });
  console.log(
    `${label}: ${result.status === 0 ? result.stdout.trim() : 'unavailable'}`,
  );
}
console.log(
  `Environment: ${existsSync('.env.local') ? 'ready' : 'run npm run setup'}`,
);
console.log(
  'Demo mode works without Docker. Supabase mode requires a running local Supabase stack or your own hosted development project.',
);
