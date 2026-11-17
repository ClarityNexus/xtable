import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('dataProps', () => {
    it('columns: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.columns.type).toBe(Array);
      expect(clarityTableProps.columns.default()).toEqual([]);
    });

    it('data: { type: Array, default: () => [] }', () => {
      expect(clarityTableProps.data.type).toBe(Array);
      expect(clarityTableProps.data.default()).toEqual([]);
    });

    it('total: { type: Number, default: 0 }', () => {
      expect(clarityTableProps.total.type).toBe(Number);
      expect(clarityTableProps.total.default).toBe(0);
    });

    it('rowKey: { type: [Function, String], default: undefined }', () => {
      expect(clarityTableProps.rowKey.type).toEqual([Function, String]);
      expect(clarityTableProps.rowKey.default).toBeUndefined();
    });

    it('groupBy: { type: [String, Array, Function, Object], default: null }', () => {
      expect(clarityTableProps.groupBy.type).toEqual([
        String,
        Array,
        Function,
        Object,
      ]);
      expect(clarityTableProps.groupBy.default).toBeNull();
    });

    it('expandedGroupKeys: { type: Array, default: undefined }', () => {
      expect(clarityTableProps.expandedGroupKeys.type).toBe(Array);
      expect(clarityTableProps.expandedGroupKeys.default).toBeUndefined();
    });
  });
});
