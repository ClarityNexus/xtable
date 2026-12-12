import { getNestedValue } from './row';

/**
 * 将字段筛选记录序列化为可侦听签名，包含数组中的各项值
 * @param {Record<string, *>|null|undefined} record - 字段到单值或值列表的记录，值由业务选项决定
 * @returns {string} 按当前字段顺序生成的签名
 */
export function filterRecordSignature(record) {
  if (!record) return '\0';

  const keys = Object.keys(record);

  let out = '';

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];

    const value = record[key];

    out += key;
    out += '=';
    out += Array.isArray(value) ? value.join('\0') : String(value ?? '');
    out += '\n';
  }

  return out;
}

/**
 * 使用列自定义筛选器或文本包含匹配，按字段的 and 或 or 模式合并条件
 * @param {object} item - 待匹配行
 * @param {string} field - 筛选字段
 * @param {Array} values - 筛选值列表
 * @param {{
 *   filterMode?: 'and'|'or',
 *   col?: object
 * }|undefined} ctx - 可选的列配置与筛选模式上下文，列保留业务和插件字段
 * @returns {boolean} 行是否满足该字段条件
 */
export function matchControlledField(item, field, values, ctx) {
  const { filterMode, col } = ctx ?? {};

  const mode = filterMode ?? 'or';

  let matchFn;

  if (col && typeof col.filter === 'function') {
    matchFn = (v) => col.filter(v, item);
  } else if (col && typeof col.filterMethod === 'function') {
    matchFn = (v) => col.filterMethod(v, item, col);
  } else {
    matchFn = (v) => {
      const cell =
        item != null && typeof item === 'object'
          ? getNestedValue(item, field)
          : item;

      return String(cell).indexOf(String(v)) !== -1;
    };
  }

  return mode === 'and' ? values.every(matchFn) : values.some(matchFn);
}

/**
 * 对所有受控字段条件取交集，支持预编译条目与字段值二元组
 * @param {Array<object>} data - 待筛选数据
 * @param {Array<{
 *   field: string,
 *   values: Array<*>,
 *   ctx: {
 *     filterMode?: 'and'|'or',
 *     col?: object
 *   }
 * }>|Array<[string, Array<*>]>} entries - 预编译条件或字段与值列表的二元组，值由业务选项决定
 * @param {(field: string) => { filterMode?: string, col?: object }|undefined} resolveField - 二元组格式下的字段上下文查询函数
 * @returns {Array<object>} 筛选结果，无条件时返回原数组
 */
export function filterByControlledValues(data, entries, resolveField) {
  if (!entries || entries.length === 0) return data;

  // 预编译格式：{ field, values, ctx } 对象数组，直接迭代
  if (entries[0] && typeof entries[0].field === 'string') {
    return data.filter((item) =>
      entries.every((e) =>
        matchControlledField(item, e.field, e.values, e.ctx),
      ),
    );
  }

  // 传统格式：[field, values][] + resolveField
  return data.filter((item) =>
    entries.every(([field, values]) => {
      const ctx = resolveField ? resolveField(field) : undefined;

      return matchControlledField(item, field, values, ctx);
    }),
  );
}

/**
 * 构造 filter-change 载荷：可枚举键为条件映射；非枚举 `rows`/`datas` 为筛选结果行
 * （`datas` 为历史别名，新代码优先读 `rows`）
 * @param {Record<string, Array<*>>|Map<string, Array<*>>} filters - 字段 → 筛选值
 * @param {Array<object>|undefined} rows - 筛选结果行（远程可为原数据）
 * @returns {Record<string, Array<*>> & { rows?: Array<object>, datas?: Array<object> }} 条件映射，附带 rows/datas
 */
export function toFilterChangePayload(filters, rows) {
  const payload =
    filters instanceof Map
      ? Object.fromEntries(filters)
      : { ...(filters || {}) };

  if (rows !== undefined) {
    const desc = {
      value: rows,
      enumerable: false,
      configurable: true,
      writable: true,
    };

    Object.defineProperty(payload, 'rows', desc);
    Object.defineProperty(payload, 'datas', desc);
  }

  return payload;
}
