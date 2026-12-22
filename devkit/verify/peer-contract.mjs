import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 校验运行时包的精确 peer 契约，包含私有插件，不代表发布许可或兼容证明
 * @param {Array<object>} manifests - 运行时包清单
 * @returns {number} 已校验的包数量
 */
export function assertPeerContract(manifests) {
  const packages = new Map(
    manifests.map((manifest) => [manifest.name, manifest]),
  );

  const shared = packages.get('@claritynexus/shared');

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
      if (name.startsWith('@claritynexus/')) {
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
 * 从包目录读取核心与插件清单并执行依赖门禁，不按发布权限筛选或改写版本
 * @param {string} root - 仓库根目录
 * @returns {number} 已校验的包数量
 */
export function verifyPeerContract(root) {
  const directory = resolve(root, 'packages');

  /**
   * 读取一层或 `ui/` 分组下的包清单
   * @param {string} folder - 待扫描目录
   * @returns {object[]} 包清单
   */
  function readManifests(folder) {
    return readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => {
        const packageRoot = resolve(folder, entry.name);

        const manifest = resolve(packageRoot, 'package.json');

        if (existsSync(manifest))
          return [JSON.parse(readFileSync(manifest, 'utf8'))];

        return readManifests(packageRoot);
      });
  }

  const manifests = readManifests(directory).filter(
    (manifest) =>
      manifest.name === '@claritynexus/shared' ||
      manifest.name === '@claritynexus/xtable' ||
      manifest.name.startsWith('@claritynexus/ui-') ||
      manifest.name.startsWith('@claritynexus/plugin-'),
  );

  return assertPeerContract(manifests);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const count = verifyPeerContract(
    fileURLToPath(new URL('../..', import.meta.url)),
  );

  console.log(`[peer-contract] ${count} runtime package manifests passed`);
}
