import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('dragProps', () => {
    it('rowDrag: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.rowDrag.type).toBe(Boolean);
      expect(clarityTableProps.rowDrag.default).toBe(false);
    });

    it('columnDrag: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.columnDrag.type).toBe(Boolean);
      expect(clarityTableProps.columnDrag.default).toBe(false);
    });

    it('sortableOptions: { type: Object, default: null }', () => {
      expect(clarityTableProps.sortableOptions.type).toBe(Object);
      expect(clarityTableProps.sortableOptions.default).toBeNull();
    });

    it('renderDragIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderDragIcon.type).toBe(Function);
      expect(clarityTableProps.renderDragIcon.default).toBeNull();
    });
  });
});
