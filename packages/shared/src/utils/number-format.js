/**
 * 将格式名称或配置归一化为格式化选项
 * @param {string|{
 *   type?: string,
 *   digits?: number,
 *   currency?: string,
 *   pattern?: string
 * }|boolean|null|undefined} format - 格式名称或配置
 * @returns {{
 *   type: string,
 *   digits: number,
 *   currency: string,
 *   pattern: string
 * }|null} 归一化配置，无有效格式时返回 null
 */
function readFormat(format) {
  if (format == null || format === false || format === '') return null;

  if (typeof format === 'string') {
    return { type: format, digits: 2, currency: 'CNY', pattern: format };
  }

  if (typeof format !== 'object') return null;

  return {
    type: format.type || format.pattern || 'number',
    digits: format.digits ?? 2,
    currency: format.currency || 'CNY',
    pattern: format.pattern || format.type || '',
  };
}

/**
 * 按年月日和时分秒占位符格式化本地日期
 * @param {Date} date - 待格式化的日期
 * @param {string} pattern - 日期模板
 * @returns {string} 替换日期占位符后的文本
 */
function formatDate(date, pattern) {
  const map = {
    YYYY: String(date.getFullYear()),
    MM: String(date.getMonth() + 1).padStart(2, '0'),
    DD: String(date.getDate()).padStart(2, '0'),
    HH: String(date.getHours()).padStart(2, '0'),
    mm: String(date.getMinutes()).padStart(2, '0'),
    ss: String(date.getSeconds()).padStart(2, '0'),
  };

  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => map[token]);
}

/**
 * 为数值添加千分位分隔符并保留指定小数位
 * @param {number} value - 待格式化的数值
 * @param {number} digits - 保留的小数位数
 * @returns {string} 带千分位分隔符的数值文本
 */
function groupNumber(value, digits) {
  const text = value.toFixed(digits);

  const [whole, fraction] = text.split('.');

  const sign = whole.startsWith('-') ? '-' : '';

  const body = sign ? whole.slice(1) : whole;

  const parts = [];

  for (let index = body.length; index > 0; index -= 3) {
    parts.unshift(body.slice(Math.max(0, index - 3), index));
  }

  const grouped = sign + parts.join(',');

  return fraction != null ? `${grouped}.${fraction}` : grouped;
}

/**
 * 根据包含零占位符的模板输出数值、货币或百分比文本
 * @param {number} value - 待格式化的数值
 * @param {string} pattern - 数值模板
 * @returns {string|null} 格式化文本，不支持的模板返回 null
 */
function formatPattern(value, pattern) {
  if (typeof pattern !== 'string' || !pattern.includes('0')) return null;

  const percent = pattern.includes('%');

  const currency = pattern.match(/^[^\d#.,]+/)?.[0] || '';

  const number = percent ? value * 100 : value;

  const fraction = pattern.split('.')[1]?.replace('%', '').length || 0;

  const body = pattern.includes(',')
    ? groupNumber(number, fraction)
    : number.toFixed(fraction);

  return `${currency}${body}${percent ? '%' : ''}`;
}

/**
 * 将可转换的数值格式化为千分位文本，空值和非有限数值保持原样
 * @param {*} value - 待格式化的值
 * @param {number} [digits] - 保留的小数位数，默认为零
 * @returns {*} 格式化文本或未转换的原值
 */
export function numberFormat(value, digits = 0) {
  if (value == null || value === '') return value;

  const numeric = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(numeric)) return value;

  const places = Number.isFinite(digits) ? digits : 0;

  return groupNumber(places ? numeric : Math.round(numeric), places);
}

/**
 * 按配置格式化数字或日期，不适用的输入保持原样
 * @param {*} value - 待格式化的值
 * @param {string|{
 *   type?: string,
 *   digits?: number,
 *   currency?: string,
 *   pattern?: string
 * }|boolean|null|undefined} format - 格式名称或配置
 * @returns {*} 格式化文本或未转换的原值
 */
export function formatNumber(value, format) {
  const spec = readFormat(format);

  if (!spec || value == null || value === '') return value;

  if (spec.type === 'date') {
    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    const pattern = spec.pattern === 'date' ? 'YYYY-MM-DD' : spec.pattern;

    return formatDate(date, pattern || 'YYYY-MM-DD');
  }

  const numeric = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(numeric)) return value;

  if (spec.type === 'integer') return groupNumber(Math.round(numeric), 0);

  if (spec.type === 'percent')
    return `${(numeric * 100).toFixed(spec.digits)}%`;

  if (spec.type === 'currency') {
    return `¥${groupNumber(numeric, spec.digits)}`.replace(
      '¥',
      spec.currency === 'USD' ? '$' : '¥',
    );
  }

  if (spec.type === 'number') return groupNumber(numeric, spec.digits);

  return formatPattern(numeric, spec.pattern) ?? value;
}
