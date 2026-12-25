import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import {
  assertPeerContract,
  verifyPeerContract,
} from '../../verify/peer-contract.mjs';

/**
 * 创建最小运行时包 peer 契约夹具
 * @returns {Array<object>} 包清单
 */
function manifests() {
  return [
    {
      name: '@claritynexus/shared',
      version: '0.0.1',
      peerDependencies: { vue: '3.5.34' },
    },
    {
      name: '@claritynexus/xtable',
      version: '0.0.1',
      peerDependencies: { '@claritynexus/shared': '0.0.1', vue: '3.5.34' },
    },
    {
      name: '@claritynexus/plugin-pivot',
      version: '0.0.1',
      peerDependencies: { '@claritynexus/shared': '0.0.1', vue: '3.5.34' },
    },
  ];
}

describe('runtime peer contract', () => {
  it.skip('checks all current runtime package manifests including adapters and private plugins without building', () => {
    expect(verifyPeerContract(resolve(__dirname, '../../..'))).toBe(13);
  });

  it('includes private plugins, excludes scene packs, and rejects invalid private peers without rewriting manifests', () => {
    const root = mkdtempSync(resolve(tmpdir(), 'clarity-peer-contract-'));

    const packages = manifests();

    packages[2].private = true;
    packages[2].license = 'UNLICENSED';
    packages.push({
      name: '@claritynexus/manufacturing-scenes',
      private: true,
      version: '0.0.0',
    });

    try {
      for (const manifest of packages) {
        const directory = resolve(
          root,
          'packages',
          manifest.name.slice('@claritynexus/'.length),
        );

        mkdirSync(directory, { recursive: true });
        writeFileSync(
          resolve(directory, 'package.json'),
          JSON.stringify(manifest),
        );
      }

      const pluginPath = resolve(root, 'packages/plugin-pivot/package.json');

      const original = readFileSync(pluginPath, 'utf8');

      expect(verifyPeerContract(root)).toBe(3);
      expect(readFileSync(pluginPath, 'utf8')).toBe(original);
      packages[2].peerDependencies['@claritynexus/shared'] = '^0.0.1';
      const invalid = JSON.stringify(packages[2]);

      writeFileSync(pluginPath, invalid);
      expect(() => verifyPeerContract(root)).toThrow('must declare shared');
      expect(readFileSync(pluginPath, 'utf8')).toBe(invalid);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it.each(['0.0.2', '^0.0.1', 'workspace:*', undefined])(
    'rejects an untested shared peer %s',
    (version) => {
      const packages = manifests();

      packages[1].peerDependencies['@claritynexus/shared'] = version;
      expect(() => assertPeerContract(packages)).toThrow('must declare shared');
    },
  );

  it('checks optional internal peers against their actual release version', () => {
    const packages = manifests();

    packages[1].peerDependencies['@claritynexus/plugin-pivot'] = '0.0.2';
    packages[1].peerDependenciesMeta = {
      '@claritynexus/plugin-pivot': { optional: true },
    };
    expect(() => assertPeerContract(packages)).toThrow('tested');
    packages[1].peerDependencies['@claritynexus/plugin-pivot'] = '0.0.1';
    expect(assertPeerContract(packages)).toBe(3);
  });

  it('rejects missing shared, duplicate names, and unknown internal peers', () => {
    const packages = manifests();

    expect(() => assertPeerContract(packages.slice(1))).toThrow(
      'Missing shared',
    );
    expect(() => assertPeerContract([...packages, packages[1]])).toThrow(
      'Duplicate package names',
    );
    packages[1].peerDependencies['@claritynexus/unknown'] = '0.0.1';
    expect(() => assertPeerContract(packages)).toThrow('unknown internal peer');
  });

  it('rejects divergent Vue versions and duplicate shared runtime ownership', () => {
    const packages = manifests();

    packages[1].peerDependencies.vue = '^3.5.0';
    expect(() => assertPeerContract(packages)).toThrow('Vue');
    packages[1].peerDependencies.vue = '3.5.34';
    packages[1].dependencies = { '@claritynexus/shared': '0.0.1' };
    expect(() => assertPeerContract(packages)).toThrow('host runtime');
  });
});
