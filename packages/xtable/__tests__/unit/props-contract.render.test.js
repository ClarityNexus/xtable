import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('renderProps', () => {
    it('formatter: { type: Function, default: null }', () => {
      expect(clarityTableProps.formatter.type).toBe(Function);
      expect(clarityTableProps.formatter.default).toBeNull();
    });

    it('cellEmptyText: { type: String, default: undefined }', () => {
      expect(clarityTableProps.cellEmptyText.type).toBe(String);
      expect(clarityTableProps.cellEmptyText.default).toBeUndefined();
    });

    it('emptyText: { type: String, default: undefined }', () => {
      expect(clarityTableProps.emptyText.type).toBe(String);
      expect(clarityTableProps.emptyText.default).toBeUndefined();
    });

    it('showOverflowTooltip: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.showOverflowTooltip.type).toBe(Boolean);
      expect(clarityTableProps.showOverflowTooltip.default).toBe(true);
    });

    it('tooltipEffect: { type: String, default: "dark", validator: "dark"/"light" }', () => {
      const p = clarityTableProps.tooltipEffect;

      expect(p.type).toBe(String);
      expect(p.default).toBe('dark');
      expect(p.validator('dark')).toBe(true);
      expect(p.validator('light')).toBe(true);
      expect(p.validator('other')).toBe(false);
    });

    it('tooltipOptions: { type: Object, default: null }', () => {
      expect(clarityTableProps.tooltipOptions.type).toBe(Object);
      expect(clarityTableProps.tooltipOptions.default).toBeNull();
    });

    it('tooltipFormatter: { type: Function, default: undefined }', () => {
      expect(clarityTableProps.tooltipFormatter.type).toBe(Function);
      expect(clarityTableProps.tooltipFormatter.default).toBeUndefined();
    });

    it('renderCell: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderCell.type).toBe(Function);
      expect(clarityTableProps.renderCell.default).toBeNull();
    });

    it('renderExpandIcon: { type: Function, default: null }', () => {
      expect(clarityTableProps.renderExpandIcon.type).toBe(Function);
      expect(clarityTableProps.renderExpandIcon.default).toBeNull();
    });

    it('rowProps: { type: Function, default: null }', () => {
      expect(clarityTableProps.rowProps.type).toBe(Function);
      expect(clarityTableProps.rowProps.default).toBeNull();
    });

    it('cellProps: { type: Function, default: null }', () => {
      expect(clarityTableProps.cellProps.type).toBe(Function);
      expect(clarityTableProps.cellProps.default).toBeNull();
    });

    it('spanMethod: { type: Function, default: null }', () => {
      expect(clarityTableProps.spanMethod.type).toBe(Function);
      expect(clarityTableProps.spanMethod.default).toBeNull();
    });
  });
});
