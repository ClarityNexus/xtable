import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('appearanceProps', () => {
    it('theme accepts only default and spreadsheet', () => {
      expect(clarityTableProps.theme.default).toBe('default');
      expect(clarityTableProps.theme.validator('default')).toBe(true);
      expect(clarityTableProps.theme.validator('spreadsheet')).toBe(true);
      expect(clarityTableProps.theme.validator('unknown')).toBe(false);
    });
    it('bordered: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.bordered.type).toBe(Boolean);
      expect(clarityTableProps.bordered.default).toBe(false);
    });

    it('stripe: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.stripe.type).toBe(Boolean);
      expect(clarityTableProps.stripe.default).toBe(false);
    });

    it('headerRowClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.headerRowClassName.type).toEqual([
        Function,
        String,
      ]);
      expect(clarityTableProps.headerRowClassName.default).toBe('');
    });

    it('headerRowStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.headerRowStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.headerRowStyle.default).toBeNull();
    });

    it('headerCellClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.headerCellClassName.type).toEqual([
        Function,
        String,
      ]);
      expect(clarityTableProps.headerCellClassName.default).toBe('');
    });

    it('headerCellStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.headerCellStyle.type).toEqual([
        Function,
        Object,
      ]);
      expect(clarityTableProps.headerCellStyle.default).toBeNull();
    });

    it('rowClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.rowClassName.type).toEqual([Function, String]);
      expect(clarityTableProps.rowClassName.default).toBe('');
    });

    it('rowStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.rowStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.rowStyle.default).toBeNull();
    });

    it('cellClassName: { type: [Function, String], default: "" }', () => {
      expect(clarityTableProps.cellClassName.type).toEqual([Function, String]);
      expect(clarityTableProps.cellClassName.default).toBe('');
    });

    it('cellStyle: { type: [Function, Object], default: null }', () => {
      expect(clarityTableProps.cellStyle.type).toEqual([Function, Object]);
      expect(clarityTableProps.cellStyle.default).toBeNull();
    });
  });
});
