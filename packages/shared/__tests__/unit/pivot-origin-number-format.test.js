import { formatNumber, numberFormat } from '@claritynexus/shared';

describe('数字格式', () => {
  it('按类型格式化数字、百分比和日期', () => {
    expect(formatNumber(1234.5, { type: 'number', digits: 2 })).toBe(
      '1,234.50',
    );
    expect(formatNumber(0.25, 'percent')).toBe('25.00%');
    expect(formatNumber(new Date(2024, 2, 8), 'date')).toBe('2024-03-08');
  });

  it('识别千分位样式', () => {
    expect(formatNumber(1234.5, '#,##0.00')).toBe('1,234.50');
  });

  it('numberFormat 默认取整并加千分位', () => {
    expect(numberFormat(1234.4)).toBe('1,234');
    expect(numberFormat(1234.5, 2)).toBe('1,234.50');
  });
});
