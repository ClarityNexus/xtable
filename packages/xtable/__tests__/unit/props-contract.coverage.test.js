import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  it('is an object', () => {
    expect(typeof clarityTableProps).toBe('object');
    expect(clarityTableProps).not.toBeNull();
  });

  describe('coverage', () => {
    it('plugins defaults to application-level resolution rather than an implicit list', () => {
      expect(clarityTableProps.plugins.type).toBe(Array);
      expect(clarityTableProps.plugins.default).toBeUndefined();
    });

    it.each([
      'columns',
      'data',
      'pageSizes',
      'fields',
      'defaultExpandedRowKeys',
      'defaultCheckedRowKeys',
      'treeProps',
    ])('%s default factories isolate mutable instance state', (name) => {
      const factory = clarityTableProps[name].default;
      const first = factory();
      const second = factory();
      expect(first).toEqual(second);
      expect(first).not.toBe(second);
      if (Array.isArray(first)) first.push('changed');
      else first.changed = true;
      expect(factory()).toEqual(second);
    });

    it('contains exactly 107 properties', () => {
      expect(Object.keys(clarityTableProps)).toHaveLength(107);
    });

    it('declares controlled hoverKey', () => {
      expect(clarityTableProps.hoverKey.type).toEqual([String, Number]);
      expect(clarityTableProps.hoverKey.default).toBeUndefined();
    });

    it('rowResize: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowResize.type).toBe(Boolean);
      expect(clarityTableProps.rowResize.default).toBe(false);
    });

    it('every property has a type field', () => {
      for (const [_, def] of Object.entries(clarityTableProps)) {
        expect(def.type).toBeDefined();
      }
    });

    it('every property has a default field (including undefined/null)', () => {
      for (const key of Object.keys(clarityTableProps)) {
        expect(clarityTableProps[key]).toHaveProperty('default');
      }
    });
  });
});
