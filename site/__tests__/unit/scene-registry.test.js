import { createScene } from '@claritynexus/manufacturing-scenes';
import { scenes } from '@clarity-site/optional-scenes';

describe('manufacturing scene registry', () => {
  it.each(['exception-board', 'doc-line', 'master-tree', 'pivot-ask'])(
    'creates independent JSON configurations for %s',
    (id) => {
      const scene = createScene(id);
      expect(scene.id).toBe(id);
      expect(JSON.parse(JSON.stringify(scene))).toEqual(scene);
      scene.data[0].id = 'changed';
      scene.columns[0].label = 'changed';
      scene.rules.length = 0;
      expect(createScene(id).data[0].id).not.toBe('changed');
      expect(createScene(id).columns[0].label).not.toBe('changed');
      expect(createScene(id).rules.length).toBeGreaterThan(0);
    },
  );

  it.each(['unknown', '__proto__', 'constructor', undefined])(
    'rejects unimplemented or inherited names %s',
    (id) =>
      expect(() => createScene(id)).toThrow('Unknown manufacturing scene'),
  );

  it('lists only implemented scenes with lazy page components', () => {
    expect(scenes.map((scene) => scene.id)).toEqual([
      'exception-board',
      'doc-line',
      'master-tree',
      'pivot-ask',
      'exception-import',
    ]);
    for (const scene of scenes) {
      expect(scene.group).toBe('scene');
      expect(scene.component.__asyncLoader).toBeTypeOf('function');
    }
  });
});
