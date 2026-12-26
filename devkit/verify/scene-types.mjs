import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isWorkspacePackagePresent } from '../optional-packages.mjs';

if (!isWorkspacePackagePresent('manufacturing-scenes')) {
  console.log(
    '[scene-types] skipped: manufacturing-scenes is not in this workspace',
  );
  process.exit(0);
}

const result = spawnSync(
  'tsc',
  [
    '--noEmit',
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'ESNext',
    '--moduleResolution',
    'Bundler',
    '__tests__/types/scene-pack.ts',
  ],
  {
    cwd: fileURLToPath(new URL('../../site', import.meta.url)),
    stdio: 'inherit',
  },
);

if (result.error) throw result.error;

process.exit(result.status || 0);
