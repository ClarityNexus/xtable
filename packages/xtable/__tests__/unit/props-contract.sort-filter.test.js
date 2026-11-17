import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('sortFilterProps', () => {
    it('remote: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.remote.type).toBe(Boolean);
      expect(clarityTableProps.remote.default).toBe(false);
    });

    it('filterIconPopoverProps: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterIconPopoverProps.type).toBe(Object);
      expect(clarityTableProps.filterIconPopoverProps.default).toBeNull();
    });

    it('renderFilterIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderFilterIcon.type).toBe(Function);
      expect(clarityTableProps.renderFilterIcon.default).toBeNull();
    });

    it('filterOptionValue: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterOptionValue.type).toBe(Object);
      expect(clarityTableProps.filterOptionValue.default).toBeNull();
    });

    it('filterOptionValues: { type: Object, default: null }', () => {
      expect(clarityTableProps.filterOptionValues.type).toBe(Object);
      expect(clarityTableProps.filterOptionValues.default).toBeNull();
    });

    it('sortOrders: { type: Object, default: null }', () => {
      expect(clarityTableProps.sortOrders.type).toBe(Object);
      expect(clarityTableProps.sortOrders.default).toBeNull();
    });

    it('workerFallback: { type: Function, default: null }', () => {
      expect(clarityTableProps.workerFallback.type).toBe(Function);
      expect(clarityTableProps.workerFallback.default).toBeNull();
    });

    it('workerThreshold: { type: Number, default: 5000 }', () => {
      expect(clarityTableProps.workerThreshold.type).toBe(Number);
      expect(clarityTableProps.workerThreshold.default).toBe(5000);
    });

    it('renderSorterIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderSorterIcon.type).toBe(Function);
      expect(clarityTableProps.renderSorterIcon.default).toBeNull();
    });
  });
});
