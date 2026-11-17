import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('layoutProps', () => {
    it('fit 默认关闭', () => {
      expect(clarityTableProps.fit.type).toBe(Boolean);
      expect(clarityTableProps.fit.default).toBe(false);
    });
    it('size: { type: String, default: "default" }', () => {
      const p = clarityTableProps.size;

      expect(p.type).toBe(String);
      expect(p.default).toBe('default');
    });

    it('height: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.height;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('maxHeight: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.maxHeight;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('minHeight: { type: [Number, String], default: undefined }', () => {
      const p = clarityTableProps.minHeight;

      expect(p.type).toEqual([Number, String]);
      expect(p.default).toBeUndefined();
    });

    it('flexHeight: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.flexHeight;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('tableLayout: { type: String, default: "fixed", validator: "auto"/"fixed" }', () => {
      const p = clarityTableProps.tableLayout;

      expect(p.type).toBe(String);
      expect(p.default).toBe('fixed');
      expect(p.validator).toBeDefined();
      expect(p.validator('auto')).toBe(true);
      expect(p.validator('fixed')).toBe(true);
      expect(p.validator('invalid')).toBe(false);
      expect(p.validator('')).toBe(false);
      expect(p.validator(null)).toBe(false);
    });

    it('reverseHorizontalScrollbar: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.reverseHorizontalScrollbar;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('scrollbarAlwaysOn: { type: Boolean, default: false }', () => {
      const p = clarityTableProps.scrollbarAlwaysOn;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(false);
    });

    it('showHeader: { type: Boolean, default: true }', () => {
      const p = clarityTableProps.showHeader;

      expect(p.type).toBe(Boolean);
      expect(p.default).toBe(true);
    });
  });
});
