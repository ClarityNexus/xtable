import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('expandProps', () => {
    it('expandRowKeys: { type: Array, default: undefined }', () => {
      expect(clarityTableProps.expandRowKeys.type).toBe(Array);
      expect(clarityTableProps.expandRowKeys.default).toBeUndefined();
    });

    it('defaultExpandedRowKeys: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.defaultExpandedRowKeys.type).toBe(Array);
      expect(clarityTableProps.defaultExpandedRowKeys.default()).toEqual([]);
    });

    it('defaultExpandAll: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.defaultExpandAll.type).toBe(Boolean);
      expect(clarityTableProps.defaultExpandAll.default).toBe(false);
    });

    it('rowExpandable: { type: Function, default: undefined }', () => {
      expect(clarityTableProps.rowExpandable.type).toBe(Function);
      expect(clarityTableProps.rowExpandable.default).toBeUndefined();
    });

    it('expandable: { type: Function, default: null }（表级；与 rowExpandable 并存时后者优先）', () => {
      expect(clarityTableProps.expandable.type).toBe(Function);
      expect(clarityTableProps.expandable.default).toBeNull();
    });

    it('stickyExpanded: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.stickyExpanded.type).toBe(Boolean);
      expect(clarityTableProps.stickyExpanded.default).toBe(false);
    });
  });
});
