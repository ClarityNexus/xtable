import {
  assertSceneHost,
  createSceneRequirements,
} from '@claritynexus/manufacturing-scenes';

describe('manufacturing scene host requirements', () => {
  it.each(['exception-board', 'doc-line', 'master-tree', 'pivot-ask'])(
    'accepts explicitly declared capabilities for %s',
    (id) => {
      const host = createSceneRequirements(id);
      const result = assertSceneHost(id, host);
      expect(result).toEqual(host);
      result.packages.length = 0;
      expect(host.packages).toContain('@claritynexus/xtable');
      expect(createSceneRequirements(id).packages).toContain(
        '@claritynexus/shared',
      );
    },
  );

  it.each(['packages', 'plugins', 'actions', 'capabilities'])(
    'rejects missing %s instead of silently falling back',
    (key) => {
      const host = createSceneRequirements('pivot-ask');
      const missing = host[key].pop();
      expect(() => assertSceneHost('pivot-ask', host)).toThrow(
        `${key}:${missing}`,
      );
    },
  );

  it('does not require plugins or action runtime for a tree-only scene', () => {
    const host = createSceneRequirements('master-tree');
    expect(host.plugins).toEqual([]);
    expect(host.actions).toEqual([]);
    expect(host.capabilities).toEqual(['lazy-tree', 'controlled-selection']);
    expect(() => assertSceneHost('master-tree', host)).not.toThrow();
  });

  it('accepts a host with additional installed capabilities', () => {
    const host = createSceneRequirements('pivot-ask');
    host.capabilities.push('editing');
    expect(assertSceneHost('pivot-ask', host).capabilities).not.toContain(
      'editing',
    );
  });

  it.each([
    (host) => {
      delete host.packages;
    },
    (host) => {
      host.extra = [];
    },
    (host) => {
      host.plugins = 'pivot';
    },
    (host) => {
      host.actions.push('');
    },
    (host) => {
      host.packages.push(host.packages[0]);
    },
    (host) => {
      host.capabilities.push(() => true);
    },
  ])('rejects malformed host declarations %#', (mutate) => {
    const host = createSceneRequirements('pivot-ask');
    mutate(host);
    expect(() => assertSceneHost('pivot-ask', host)).toThrow();
  });
});
