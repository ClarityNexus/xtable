import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('virtualScrollProps', () => {
    it('virtualized: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualized.type).toBe(Boolean);
      expect(clarityTableProps.virtualized.default).toBe(false);
    });

    it('virtualScrollX: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualScrollX.type).toBe(Boolean);
      expect(clarityTableProps.virtualScrollX.default).toBe(false);
    });

    it('headerVirtualScrollX: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.headerVirtualScrollX.type).toBe(Boolean);
      expect(clarityTableProps.headerVirtualScrollX.default).toBe(true);
    });

    it('virtualScrollY: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.virtualScrollY.type).toBe(Boolean);
      expect(clarityTableProps.virtualScrollY.default).toBe(false);
    });

    it('buffer: { type: Number, default: 100 }', () => {
      expect(clarityTableProps.buffer.type).toBe(Number);
      expect(clarityTableProps.buffer.default).toBe(100);
    });

    it('columnBuffer: { type: Number, default: 2 }', () => {
      expect(clarityTableProps.columnBuffer.type).toBe(Number);
      expect(clarityTableProps.columnBuffer.default).toBe(2);
    });

    it('updateInterval: { type: Number, default: 0 }', () => {
      expect(clarityTableProps.updateInterval.type).toBe(Number);
      expect(clarityTableProps.updateInterval.default).toBe(0);
    });

    it('throttle: { type: Number, default: 100 }', () => {
      expect(clarityTableProps.throttle.type).toBe(Number);
      expect(clarityTableProps.throttle.default).toBe(100);
    });

    it('estimateRowHeight: { type: String, default: "fixed", validator: "fixed"/"average"/"firstMeasured" }', () => {
      const p = clarityTableProps.estimateRowHeight;

      expect(p.type).toBe(String);
      expect(p.default).toBe('fixed');
      expect(p.validator('fixed')).toBe(true);
      expect(p.validator('average')).toBe(true);
      expect(p.validator('firstMeasured')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });

    it('headerHeight: { type: [Number, String], default: undefined }', () => {
      expect(clarityTableProps.headerHeight.type).toEqual([Number, String]);
      expect(clarityTableProps.headerHeight.default).toBeUndefined();
    });
  });
});
