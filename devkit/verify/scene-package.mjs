import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

const directory = resolve(root, 'packages/manufacturing-scenes');

const metadata = JSON.parse(
  readFileSync(resolve(directory, 'package.json'), 'utf8'),
);

const consumer = mkdtempSync(resolve(tmpdir(), 'clarity-scene-consumer-'));

assert.equal(metadata.private, true, 'Scene release approval is still pending');
assert.equal(metadata.license, 'SEE LICENSE IN LICENSE');
assert.deepEqual(Object.keys(metadata.exports), ['.']);
for (const field of [
  'dependencies',
  'peerDependencies',
  'optionalDependencies',
]) {
  assert.deepEqual(
    Object.keys(metadata[field] ?? {}),
    [],
    'Pure scenes must stay independent',
  );
}

const [packed] = JSON.parse(
  execFileSync(
    'npm',
    ['pack', '--ignore-scripts', '--json', '--pack-destination', consumer],
    { cwd: directory, encoding: 'utf8' },
  ),
);

assert.deepEqual(packed.files.map((file) => file.path).sort(), [
  'LICENSE',
  'README.md',
  'dist/index.cjs',
  'dist/index.cjs.map',
  'dist/index.d.ts',
  'dist/index.mjs',
  'dist/index.mjs.map',
  'package.json',
]);
writeFileSync(
  resolve(consumer, 'package.json'),
  JSON.stringify({
    name: 'clarity-scene-consumer',
    private: true,
    type: 'module',
    dependencies: {
      [metadata.name]: `file:${resolve(consumer, packed.filename)}`,
    },
    devDependencies: { typescript: '5.9.3', vite: '5.4.19' },
  }),
);
execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], {
  cwd: consumer,
  stdio: 'inherit',
});
writeFileSync(
  resolve(consumer, 'smoke.mjs'),
  `
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as esm from '@claritynexus/manufacturing-scenes';
const require=createRequire(import.meta.url);
const cjs=require('@claritynexus/manufacturing-scenes');
assert.deepEqual(Object.keys(esm).sort(),Object.keys(cjs).sort());
for(const id of ['vue','@claritynexus/shared','@claritynexus/xtable','@claritynexus/plugin-pivot']) {
 assert.throws(()=>require.resolve(id),{code:'MODULE_NOT_FOUND'});
}
for(const path of ['src/index.js','src/doc-line','dist/index.mjs']) {
 assert.throws(()=>require.resolve('@claritynexus/manufacturing-scenes/'+path),{code:'ERR_PACKAGE_PATH_NOT_EXPORTED'});
}
for(const api of [esm,cjs]) {
 assert.equal(api.SCENE_SCHEMA_VERSION,1);
 for(const id of ['exception-board','doc-line','master-tree','pivot-ask']) {
  const scene=api.createScene(id);
  assert.deepEqual(api.validateSceneConfig(JSON.parse(JSON.stringify(scene))),scene);
  assert.deepEqual(api.assertSceneHost(id,api.createSceneRequirements(id)),api.createSceneRequirements(id));
  scene.data[0].material='changed';assert.notEqual(api.createScene(id).data[0].material,'changed');
 }
 const doc=api.createScene('doc-line');
 assert.throws(()=>api.createDocLineSubmission(doc.data));
 doc.data[0].supplier='Supplier A';doc.data[0].quantity=100;
 assert.equal(api.createDocLineSubmission(doc.data).length,4);
 assert.equal(api.isDocLineReadonly(doc.data[0],{prop:'quantity'}),false);
 assert.equal(api.isDocLineReadonly(doc.data[2],{prop:'quantity'}),true);
 assert.equal(api.validateDocLineField(doc.data[0],'quantity'),null);
 const tree=api.createScene('master-tree');
 assert.deepEqual(api.updateMasterTreeSelection(tree.data,[],{keys:['BOM-100','BOM-200','BOM-300']}),['BOM-100']);
 assert.equal(api.flattenMasterTree(tree.data).length,3);
 const pivot=api.createScene('pivot-ask');
 assert.equal(api.validatePivotQuestionSource(pivot.data).length,5);
 assert.equal(api.isPivotQuestionConfig(api.createPivotQuestionConfig(pivot.questions[0])),true);
 assert.equal(api.createPivotQuestionPlan(pivot.questions[0]).actions[0].type,'setPivot');
 assert.equal(api.createExceptionViewPlan(api.createScene('exception-board'),'shortage').actions.length,3);
 assert.throws(()=>api.createScene('unknown'));
 const unsafe=api.createScene('doc-line');unsafe.contract.schemaVersion=2;
 assert.throws(()=>api.validateSceneConfig(unsafe));
}
console.log('[scene-consumer] Independent ESM/CJS configurations and business helpers passed');
`,
);
execFileSync('node', ['smoke.mjs'], { cwd: consumer, stdio: 'inherit' });
writeFileSync(
  resolve(consumer, 'scene-pack.ts'),
  readFileSync(
    resolve(root, 'site/__tests__/types/scene-pack.ts'),
    'utf8',
  ),
);
execFileSync(
  'pnpm',
  [
    'exec',
    'tsc',
    '--noEmit',
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'ESNext',
    '--moduleResolution',
    'Bundler',
    'scene-pack.ts',
  ],
  {
    cwd: consumer,
    stdio: 'inherit',
  },
);
writeFileSync(
  resolve(consumer, 'bundle.mjs'),
  "export { createScene } from '@claritynexus/manufacturing-scenes';",
);
writeFileSync(
  resolve(consumer, 'vite.config.mjs'),
  "export default {build:{lib:{entry:'bundle.mjs',formats:['es','cjs'],fileName:format=>'bundle.'+(format==='es'?'mjs':'cjs')}}};",
);
execFileSync('pnpm', ['exec', 'vite', 'build'], {
  cwd: consumer,
  stdio: 'inherit',
});
writeFileSync(
  resolve(consumer, 'verification.json'),
  JSON.stringify(
    {
      consumer,
      package: metadata.name,
      version: metadata.version,
      private: true,
      esm: true,
      cjs: true,
      types: true,
      bundle: true,
    },
    null,
    2,
  ),
);
console.log(
  `[scene-consumer] Tarball, public types and independent build passed: ${consumer}`,
);
