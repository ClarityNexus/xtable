import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('treeProps', () => {
    it('treeProps: { type: Object, default: () => ({ children: "children", hasChildren: "hasChildren", checkStrictly: false }) }', () => {
      expect(clarityTableProps.treeProps.type).toBe(Object);
      expect(clarityTableProps.treeProps.default()).toEqual({
        children: 'children',
        hasChildren: 'hasChildren',
        checkStrictly: false,
      });
    });

    it('indent: { type: Number, default: 16 }', () => {
      expect(clarityTableProps.indent.type).toBe(Number);
      expect(clarityTableProps.indent.default).toBe(16);
    });

    it('treeIndex: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.treeIndex.type).toBe(Boolean);
      expect(clarityTableProps.treeIndex.default).toBe(false);
    });

    it('load: { type: Function, default: null }', () => {
      expect(clarityTableProps.load.type).toBe(Function);
      expect(clarityTableProps.load.default).toBeNull();
    });

    it('allowCheckingNotLoaded: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.allowCheckingNotLoaded.type).toBe(Boolean);
      expect(clarityTableProps.allowCheckingNotLoaded.default).toBe(false);
    });

    it('lazy: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.lazy.type).toBe(Boolean);
      expect(clarityTableProps.lazy.default).toBe(false);
    });
  });
});
