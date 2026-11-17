import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 校验仓库内发布包的精确 peer 契约，不将 workspace 链接视为发布兼容证明
 * @param {Array<object>} manifests - 发布包清单
 * @returns {number} 已校验的包数量
 */
export function assertPeerContract(manifests) {
  const packages = new Map(
    manifests.map((manifest) => [manifest.name, manifest]),
  );

  const shared = packages.get('@clarity/shared');

  assert.ok(shared, 'Missing shared package');
  assert.equal(packages.size, manifests.length, 'Duplicate package names');
  for (const manifest of manifests) {
    const peers = manifest.peerDependencies ?? {};

    if (manifest.name !== shared.name) {
      assert.equal(
        peers[shared.name],
        shared.version,
        `${manifest.name} must declare shared ${shared.version}`,
      );
      assert.equal(
        manifest.dependencies?.[shared.name],
        undefined,
        `${manifest.name} must share the host runtime through a peer`,
      );
    }

    assert.equal(
      peers.vue,
      shared.peerDependencies.vue,
      `${manifest.name} must declare the tested Vue version`,
    );
    for (const [name, version] of Object.entries(peers)) {
      if (name.startsWith('@clarity/')) {
        assert.ok(
          packages.has(name),
          `${manifest.name} declares unknown internal peer ${name}`,
        );
        assert.equal(
          version,
          packages.get(name).version,
          `${manifest.name} must declare the tested ${name} release version`,
        );
      }
    }
  }

  return manifests.length;
}

/**
 * 从包目录读取清单并执行依赖门禁，不生成发布产物或改写版本
 * @param {string} root - 仓库根目录
 * @returns {number} 已校验的包数量
 */
export function verifyPeerContract(root) {
  const directory = resolve(root, 'packages');

  const manifests = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) =>
      JSON.parse(
        readFileSync(resolve(directory, entry.name, 'package.json'), 'utf8'),
      ),
    )
    .filter((manifest) => !manifest.private);

  return assertPeerContract(manifests);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const count = verifyPeerContract(
    fileURLToPath(new URL('../..', import.meta.url)),
  );

  console.log(`[peer-contract] ${count} package manifests passed`);
}
