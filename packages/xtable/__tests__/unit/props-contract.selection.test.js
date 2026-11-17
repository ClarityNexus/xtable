import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('selectionProps', () => {
    it('rowSelection: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowSelection.type).toBe(Boolean);
      expect(clarityTableProps.rowSelection.default).toBe(false);
    });

    it('selectable: { type: Function, default: null }', () => {
      expect(clarityTableProps.selectable.type).toBe(Function);
      expect(clarityTableProps.selectable.default).toBeNull();
    });

    it('checkedRowKeys: { type: Array, default: null }', () => {
      expect(clarityTableProps.checkedRowKeys.type).toBe(Array);
      expect(clarityTableProps.checkedRowKeys.default).toBeNull();
    });

    it('defaultCheckedRowKeys: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.defaultCheckedRowKeys.type).toBe(Array);
      expect(clarityTableProps.defaultCheckedRowKeys.default()).toEqual([]);
    });

    it('selectOnIndeterminate: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.selectOnIndeterminate.type).toBe(Boolean);
      expect(clarityTableProps.selectOnIndeterminate.default).toBe(true);
    });
  });
});
