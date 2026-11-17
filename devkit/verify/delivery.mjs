import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../..', import.meta.url));

const steps = [
  ['pnpm', ['verify:boundaries']],
  ['pnpm', ['build']],
  ['pnpm', ['test']],
  ['node', ['devkit/verify/package.mjs']],
  ['pnpm', ['--filter', '@clarity/playground', 'build']],
  ['pnpm', ['verify:browser']],
  ['node', ['devkit/verify/delivery-audit.mjs']],
  ['pnpm', ['verify:release-approval']],
];

for (const [command, args] of steps) {
  console.log(`[delivery] ${command} ${args.join(' ')}`);

  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });

  if (result.error) throw result.error;

  if (result.status !== 0) process.exit(result.status || 1);
}

console.log(
  '[delivery] Engineering verification passed; publication approvals remain separate and pending.',
);
