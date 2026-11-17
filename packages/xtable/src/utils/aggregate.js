/**
 * 读取列聚合规则，将未配置或显式禁用的规则归一为 null
 * @param {object} column - 列配置
 * @returns {*} 聚合规则或 null
 */
export function readAggregate(column) {
  const value = column?.aggregate;

  if (value == null || value === false || value === '') return null;

  return value;
}

/**
 * 收集同时配置字段和聚合规则的列，生成分组汇总规格
 * @param {Array<object>} columns - 待检查的列配置
 * @returns {Array<{
 *   prop: string,
 *   aggregate: 'sum'|'avg'|'count'|'min'|'max'|((rows: Array<object>, prop: string) => *)
 * }>} 字段与聚合规则组成的规格列表
 */
export function columnAggregates(columns) {
  const specs = [];

  if (!Array.isArray(columns)) return specs;

  for (let i = 0; i < columns.length; i += 1) {
    const column = columns[i];

    const aggregate = readAggregate(column);

    if (aggregate && column?.prop) {
      specs.push({ prop: column.prop, aggregate });
    }
  }

  return specs;
}

/**
 * 对叶子行执行计数、数值聚合或自定义聚合；无有效数值时极值与均值返回 null
 * @param {'sum'|'avg'|'count'|'min'|'max'|((rows: Array<object>, prop: string) => *)} aggregate - 聚合名称或自定义计算函数
 * @param {Array<object>} leaves - 参与计算的叶子行
 * @param {string} prop - 读取数值的字段名
 * @returns {*} 内置聚合的数值或 null，或自定义函数的结果
 */
export function reduceAggregate(aggregate, leaves, prop) {
  const rows = Array.isArray(leaves) ? leaves : [];

  if (typeof aggregate === 'function') return aggregate(rows, prop);

  if (aggregate === 'count') return rows.length;

  const numbers = [];

  for (let i = 0; i < rows.length; i += 1) {
    const num = Number(rows[i]?.[prop]);

    if (!Number.isNaN(num)) numbers.push(num);
  }

  if (aggregate === 'sum') {
    return numbers.reduce((sum, num) => sum + num, 0);
  }

  if (aggregate === 'avg') {
    if (!numbers.length) return null;

    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  }

  if (aggregate === 'min') {
    if (!numbers.length) return null;

    return Math.min(...numbers);
  }

  if (aggregate === 'max') {
    if (!numbers.length) return null;

    return Math.max(...numbers);
  }

  return null;
}
