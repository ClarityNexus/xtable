import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { prepare } from './package-prepare.mjs';
import { verifyRuntime } from './package-runtime.mjs';
import { verifyBuild } from './package-build.mjs';
import { verifySize } from './package-size.mjs';
import { verifyPeerContract } from './peer-contract.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

const sizeOnly = process.argv.includes('--size-only');

assert.ok(
  process.argv.slice(2).every((argument) => argument === '--size-only'),
  'Only --size-only is supported',
);

const mode = sizeOnly ? 'size' : 'full';

verifyPeerContract(root);
const context = prepare({ root, mode });

if (mode === 'size') verifySize(context);

if (mode === 'full') {
  execFileSync('node', [resolve(root, 'devkit/verify/scene-package.mjs')], {
    cwd: root,
    stdio: 'inherit',
  });
  const cjsFailures = verifyRuntime(context);

  const sizes = verifySize(context);

  const builds = verifyBuild(context);

  const { consumer, pluginConsumer, sharedConsumer } = context;

  writeFileSync(
    resolve(consumer, 'verification.json'),
    JSON.stringify(
      {
        consumer,
        pluginConsumer,
        sharedConsumer,
        node: process.version,
        cjsFailures,
        builds,
        sizes,
      },
      null,
      2,
    ),
  );
  assert.equal(
    cjsFailures.length,
    0,
    `Direct Node CJS load failures: ${cjsFailures.map((item) => item.name).join(', ')}; see ${consumer}/verification.json`,
  );
  console.log(
    '[consumer] Nine tarballs, independent plugin consumer, ESM DOM/API, nine CJS loads, CSS, combinations, default/no-inline nested builds and Worker execution passed',
  );
}
