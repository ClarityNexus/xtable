import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('stateProps', () => {
    it('loading: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.loading.type).toBe(Boolean);
      expect(clarityTableProps.loading.default).toBe(false);
    });

    it('highlightCurrentRow: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.highlightCurrentRow.type).toBe(Boolean);
      expect(clarityTableProps.highlightCurrentRow.default).toBe(false);
    });

    it('currentRowKey: { type: [String, Number], default: undefined }', () => {
      expect(clarityTableProps.currentRowKey.type).toEqual([String, Number]);
      expect(clarityTableProps.currentRowKey.default).toBeUndefined();
    });

    it('keyboard: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.keyboard.type).toBe(Boolean);
      expect(clarityTableProps.keyboard.default).toBe(true);
    });

    it('cellFocus: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.cellFocus.type).toBe(Boolean);
      expect(clarityTableProps.cellFocus.default).toBe(false);
    });

    it('contextMenu: { type: [Boolean, Array, Function], default: true }', () => {
      expect(clarityTableProps.contextMenu.type).toEqual([
        Boolean,
        Array,
        Function,
      ]);
      expect(clarityTableProps.contextMenu.default).toBe(true);
    });
  });
});
