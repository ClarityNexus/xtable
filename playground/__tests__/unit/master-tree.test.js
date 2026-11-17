import {
  createMasterTreeScene,
  flattenMasterTree,
  isMasterTreeSelectable,
  updateMasterTreeSelection,
} from '../../../packages/manufacturing-scenes/src/master-tree';

describe('BOM loaded-only selection', () => {
  function loadedScene() {
    const scene = createMasterTreeScene();
    scene.data[0].children = scene.lazyChildren['BOM-100'];
    scene.data[0].children[0].children = scene.lazyChildren['BOM-110'];
    return scene;
  }

  it.each([
    ['生效', true, true],
    ['生效', false, false],
    ['停用', true, false],
    ['待审核', true, false],
    ['unknown', true, false],
    ['生效', undefined, false],
  ])(
    'checks status %s and explicit authorization %s',
    (status, canSelect, expected) => {
      expect(isMasterTreeSelectable({ status, canSelect })).toBe(expected);
    },
  );

  it('selects only a loaded root before expansion', () => {
    const scene = createMasterTreeScene();
    expect(
      updateMasterTreeSelection(scene.data, [], {
        keys: ['BOM-100'],
        row: scene.data[0],
        action: 'check',
      }),
    ).toEqual(['BOM-100']);
    expect(scene.data[0].children).toBeUndefined();
  });

  it('cascades authorized loaded descendants but never forbidden nodes', () => {
    const scene = loadedScene();
    const keys = updateMasterTreeSelection(scene.data, [], {
      keys: ['BOM-100'],
      row: scene.data[0],
      action: 'check',
    });
    expect(keys).toEqual(['BOM-100', 'BOM-110', 'BOM-111']);
    expect(
      updateMasterTreeSelection(scene.data, keys, {
        keys: ['BOM-110', 'BOM-111'],
        row: scene.data[0],
        action: 'uncheck',
      }),
    ).toEqual([]);
  });

  it('filters header and range selection including unknown identifiers', () => {
    const scene = loadedScene();
    const keys = flattenMasterTree(scene.data).map((row) => row.id);
    expect(
      updateMasterTreeSelection(scene.data, [], {
        keys: [...keys, 'unknown'],
        action: 'checkAll',
      }),
    ).toEqual(['BOM-100', 'BOM-110', 'BOM-111']);
  });

  it('rejects direct forbidden-node changes and drops revoked keys', () => {
    const scene = loadedScene();
    expect(
      updateMasterTreeSelection(scene.data, ['BOM-100', 'BOM-120'], {
        keys: ['BOM-120'],
        row: scene.data[0].children[1],
        action: 'check',
      }),
    ).toEqual(['BOM-100']);
  });

  it('does not mutate source or proposed selection', () => {
    const scene = loadedScene();
    const before = JSON.stringify(scene);
    const keys = ['BOM-100'];
    updateMasterTreeSelection(scene.data, [], {
      keys,
      row: scene.data[0],
      action: 'check',
    });
    expect(JSON.stringify(scene)).toBe(before);
    expect(keys).toEqual(['BOM-100']);
  });

  it.each(['duplicate', 'parent', 'children'])(
    'rejects malformed %s tree data',
    (kind) => {
      const scene = loadedScene();
      if (kind === 'duplicate') scene.data[0].children[0].id = 'BOM-100';
      if (kind === 'parent') scene.data[0].children[0].parentId = null;
      if (kind === 'children') scene.data[0].children = {};
      expect(() => flattenMasterTree(scene.data)).toThrow('BOM');
    },
  );
});
