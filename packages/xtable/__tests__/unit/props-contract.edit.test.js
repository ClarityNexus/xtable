import { clarityTableProps } from '../../src/interface';
import { EDITABLE_TYPE } from '../../src/constants/layout';

describe('clarityTableProps 属性定义', () => {
  describe('editProps', () => {
    it('editable: { type: String, default: undefined, validator: EDITABLE_TYPE }', () => {
      const p = clarityTableProps.editable;

      expect(p.type).toBe(String);
      expect(p.default).toBeUndefined();
      for (const v of EDITABLE_TYPE) {
        expect(p.validator(v)).toBe(true);
      }
      expect(p.validator('INVALID')).toBe(false);
    });

    it('keepSource: { type: Boolean, default: true }', () => {
      expect(clarityTableProps.keepSource.type).toBe(Boolean);
      expect(clarityTableProps.keepSource.default).toBe(true);
    });

    it('readonly: { type: [Boolean, Function], default: false }', () => {
      expect(clarityTableProps.readonly.type).toEqual([Boolean, Function]);
      expect(clarityTableProps.readonly.default).toBe(false);
    });

    it('trim: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.trim.type).toBe(Boolean);
      expect(clarityTableProps.trim.default).toBe(false);
    });
  });
});
