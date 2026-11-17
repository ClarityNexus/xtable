import { clarityTableProps } from '../../src/interface';

describe('clarityTableProps 属性定义', () => {
  describe('infiniteScrollProps', () => {
    it('infiniteScroll: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.infiniteScroll.type).toBe(Boolean);
      expect(clarityTableProps.infiniteScroll.default).toBe(false);
    });

    it('infiniteDistance: { type: Number, default: 80 }', () => {
      expect(clarityTableProps.infiniteDistance.type).toBe(Number);
      expect(clarityTableProps.infiniteDistance.default).toBe(80);
    });

    it('infiniteLoadingText: { type: String, default: "" }', () => {
      expect(clarityTableProps.infiniteLoadingText.type).toBe(String);
      expect(clarityTableProps.infiniteLoadingText.default).toBe('');
    });

    it('infiniteDisabled: { type: Boolean, default: false }', () => {
      expect(clarityTableProps.infiniteDisabled.type).toBe(Boolean);
      expect(clarityTableProps.infiniteDisabled.default).toBe(false);
    });
  });
});
