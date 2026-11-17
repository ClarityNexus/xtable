import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('summaryProps', () => {
    it('showSummary: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.showSummary.type).toBe(Boolean);
      expect(clarityTableProps.showSummary.default).toBe(false);
    });

    it('sumText: { type: String, default: "Sum" }', () => {
      expect(clarityTableProps.sumText.type).toBe(String);
      expect(clarityTableProps.sumText.default).toBe('Sum');
    });

    it('summaryMethod: { type: Function, default: null }', () => {
      expect(clarityTableProps.summaryMethod.type).toBe(Function);
      expect(clarityTableProps.summaryMethod.default).toBeNull();
    });

    it('summaryPlacement: { type: String, default: "bottom", validator: "top"/"bottom" }', () => {
      const p = clarityTableProps.summaryPlacement;

      expect(p.type).toBe(String);
      expect(p.default).toBe('bottom');
      expect(p.validator('top')).toBe(true);
      expect(p.validator('bottom')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
    });
  });
});
