import {
  createScene,
  createSceneContract,
  validateSceneConfig,
  SCENE_SCHEMA_VERSION,
} from '@claritynexus/manufacturing-scenes';
import { createDocLineSubmission } from '@claritynexus/manufacturing-scenes';

const IDS = ['exception-board', 'doc-line', 'master-tree', 'pivot-ask'];

describe('versioned manufacturing scene pack', () => {
  it.each(IDS)('validates and isolates the %s contract', (id) => {
    const scene = createScene(id);
    expect(scene.contract.schemaVersion).toBe(SCENE_SCHEMA_VERSION);
    expect(scene.contract.sceneVersion).toBe('1.0.0');
    expect(scene.contract.provenance.kind).toBe('synthetic');
    const copy = validateSceneConfig(JSON.parse(JSON.stringify(scene)));
    expect(copy).toEqual(scene);
    copy.contract.fields.id = 'number';
    copy.data[0].id = 'changed';
    expect(scene.contract.fields.id).toBe('string');
    expect(createScene(id).data[0].id).not.toBe('changed');
  });

  it('accepts reordered object keys without relaxing the registered contract', () => {
    const scene = createScene('doc-line');
    scene.contract = Object.fromEntries(
      Object.entries(scene.contract).reverse(),
    );
    expect(validateSceneConfig(scene)).toEqual(scene);
  });

  it.each([
    (scene) => {
      scene.contract.schemaVersion = 2;
    },
    (scene) => {
      scene.contract.sceneVersion = '2.0.0';
    },
    (scene) => {
      scene.contract.supportedActions.push('patchCells');
    },
    (scene) => {
      scene.contract.permissions.edit = 'allow';
    },
    (scene) => {
      scene.contract.requiredPlugins = [];
    },
    (scene) => {
      scene.contract.provenance.kind = 'customer';
    },
    (scene) => {
      scene.unknown = true;
    },
    (scene) => {
      scene.data[0].quantity = '120';
    },
    (scene) => {
      scene.data[0].extra = true;
    },
    (scene) => {
      scene.data[1].id = scene.data[0].id;
    },
    (scene) => {
      scene.columns[0].prop = 'unknown';
    },
    (scene) => {
      scene.rules[0].field = 'unknown';
    },
  ])('rejects changed contracts or malformed source structure %#', (mutate) => {
    const scene = createScene('doc-line');
    mutate(scene);
    expect(() => validateSceneConfig(scene)).toThrow();
  });

  it('does not treat structural validity as submission approval', () => {
    const scene = validateSceneConfig(createScene('doc-line'));
    expect(scene.data[0].supplier).toBe('');
    expect(() => createDocLineSubmission(scene.data)).toThrow();
  });

  it('keeps lazy sources separate and checks parent and global key consistency', () => {
    const scene = createScene('master-tree');
    expect(scene.data[0].children).toBeUndefined();
    expect(scene.contract.supportedActions).toEqual([]);
    expect(scene.contract.permissions.selection.inheritOnLoad).toBe(false);
    scene.lazyChildren['BOM-100'][0].parentId = 'missing';
    expect(() => validateSceneConfig(scene)).toThrow(
      'Invalid lazy tree parent',
    );
    const duplicate = createScene('master-tree');
    duplicate.lazyChildren['BOM-100'][0].id = duplicate.data[0].id;
    expect(() => validateSceneConfig(duplicate)).toThrow('duplicate');
  });

  it('rejects pivot fields and question extensions outside registered templates', () => {
    const scene = createScene('pivot-ask');
    scene.pivot.values[0].field = 'secret';
    expect(() => validateSceneConfig(scene)).toThrow('Unregistered pivot');
    const question = createScene('pivot-ask');
    question.questions.push('SELECT * FROM outbound');
    expect(() => validateSceneConfig(question)).toThrow('Unregistered pivot');
  });

  it('rejects disconnected lazy branches rather than treating them as loaded data', () => {
    const scene = createScene('master-tree');
    scene.lazyChildren['BOM-999'] = [];
    expect(() => validateSceneConfig(scene)).toThrow('Unreachable');
  });

  it.each([
    undefined,
    NaN,
    Infinity,
    () => {},
    new Date(),
    Symbol('test'),
    [, 1],
    Object.assign([1], { extra: true }),
    JSON.parse('{"__proto__":{}}'),
  ])('rejects values that JSON would lose or reinterpret %#', (value) => {
    const scene = createScene('doc-line');
    scene.rules[0].extra = value;
    expect(() => validateSceneConfig(scene)).toThrow();
  });

  it('rejects getters without executing them, cycles and hidden properties', () => {
    const scene = createScene('doc-line');
    const getter = vi.fn(() => 1);
    Object.defineProperty(scene, 'extra', { get: getter, enumerable: true });
    expect(() => validateSceneConfig(scene)).toThrow('Unsafe');
    expect(getter).not.toHaveBeenCalled();
    const cyclic = createScene('doc-line');
    cyclic.rules[0].extra = cyclic;
    expect(() => validateSceneConfig(cyclic)).toThrow('JSON');
    const hidden = createScene('doc-line');
    Object.defineProperty(hidden, 'extra', { value: 1 });
    expect(() => validateSceneConfig(hidden)).toThrow('Unsafe');
  });

  it.each(['unknown', '__proto__', 'constructor', undefined])(
    'rejects unknown IDs %s',
    (id) => {
      expect(() => createSceneContract(id)).toThrow(
        'Unknown manufacturing scene',
      );
    },
  );
});
