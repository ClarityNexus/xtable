import { resolve } from 'node:path';
import {
  assertPeerContract,
  verifyPeerContract,
} from '../../verify/peer-contract.mjs';

function manifests() {
  return [
    {
      name: '@clarity/shared',
      version: '0.0.1',
      peerDependencies: { vue: '3.5.34' },
    },
    {
      name: '@clarity/xtable',
      version: '0.0.1',
      peerDependencies: { '@clarity/shared': '0.0.1', vue: '3.5.34' },
    },
    {
      name: '@clarity/plugin-pivot',
      version: '0.0.1',
      peerDependencies: { '@clarity/shared': '0.0.1', vue: '3.5.34' },
    },
  ];
}

describe('publishable peer contract', () => {
  it('checks all current package manifests without building', () => {
    expect(verifyPeerContract(resolve(__dirname, '../../..'))).toBe(9);
  });

  it.each(['0.0.2', '^0.0.1', 'workspace:*', undefined])(
    'rejects an untested shared peer %s',
    (version) => {
      const packages = manifests();
      packages[1].peerDependencies['@clarity/shared'] = version;
      expect(() => assertPeerContract(packages)).toThrow('must declare shared');
    },
  );

  it('checks optional internal peers against their actual release version', () => {
    const packages = manifests();
    packages[1].peerDependencies['@clarity/plugin-pivot'] = '0.0.2';
    packages[1].peerDependenciesMeta = {
      '@clarity/plugin-pivot': { optional: true },
    };
    expect(() => assertPeerContract(packages)).toThrow('tested');
    packages[1].peerDependencies['@clarity/plugin-pivot'] = '0.0.1';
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
    packages[1].peerDependencies['@clarity/unknown'] = '0.0.1';
    expect(() => assertPeerContract(packages)).toThrow('unknown internal peer');
  });

  it('rejects divergent Vue versions and duplicate shared runtime ownership', () => {
    const packages = manifests();
    packages[1].peerDependencies.vue = '^3.5.0';
    expect(() => assertPeerContract(packages)).toThrow('Vue');
    packages[1].peerDependencies.vue = '3.5.34';
    packages[1].dependencies = { '@clarity/shared': '0.0.1' };
    expect(() => assertPeerContract(packages)).toThrow('host runtime');
  });
});
