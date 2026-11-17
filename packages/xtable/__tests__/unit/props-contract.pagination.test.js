import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('paginationProps', () => {
    it('pager: { type: [Boolean, String], default: true }', () => {
      expect(clarityTableProps.pager.type).toEqual([Boolean, String]);
      expect(clarityTableProps.pager.default).toBe(true);
    });

    it('pageNo: { type: Number, default: 1 }', () => {
      expect(clarityTableProps.pageNo.type).toBe(Number);
      expect(clarityTableProps.pageNo.default).toBe(1);
    });

    it('pageSize: { type: Number, default: 10 }', () => {
      expect(clarityTableProps.pageSize.type).toBe(Number);
      expect(clarityTableProps.pageSize.default).toBe(10);
    });

    it('pageSizes: { type: Array, default: () => [10, 20, 30, 40, 50, 100, 200] }', () => {
      expect(clarityTableProps.pageSizes.type).toBe(Array);
      expect(clarityTableProps.pageSizes.default()).toEqual([
        10, 20, 30, 40, 50, 100, 200,
      ]);
    });

    it('fields: { type: Object, default: () => ({ pageNo: "__page", pageSize: "__pagesize" }) }', () => {
      expect(clarityTableProps.fields.type).toBe(Object);
      expect(clarityTableProps.fields.default()).toEqual({
        pageNo: '__page',
        pageSize: '__pagesize',
      });
    });

    it('paginationBehaviorOnFilter: { type: String, default: "current", validator: "first"/"current" }', () => {
      const p = clarityTableProps.paginationBehaviorOnFilter;

      expect(p.type).toBe(String);
      expect(p.default).toBe('current');
      expect(p.validator('first')).toBe(true);
      expect(p.validator('current')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });

    it('paginateSinglePage: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.paginateSinglePage.type).toBe(Boolean);
      expect(clarityTableProps.paginateSinglePage.default).toBe(false);
    });
  });
});
