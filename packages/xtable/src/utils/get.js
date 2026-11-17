/**
 * 对象选项读取指定字段，原始值选项直接返回自身
 * @param {*} item - 选项对象或原始值
 * @param {string} [key] - 选项字段名，默认 value
 * @returns {*} 对应字段值或选项自身
 */
export function getOptionField(item, key = 'value') {
  return item !== null && typeof item === 'object' ? item[key] : item;
}

/**
 * 读取对象选项的标签字段，原始值作为自身标签
 * @param {*} item - 选项对象或原始值
 * @param {string} [key] - 标签字段名，默认 label
 * @returns {*} 选项标签
 */
export function getLabel(item, key = 'label') {
  return getOptionField(item, key);
}

/**
 * 建立选项值到标签的映射，同值选项使用最后一个标签
 * @param {Array<*|{
 *   value: *,
 *   label: *
 * }>} options - 选项对象或原始值列表，对象保留业务扩展字段
 * @returns {Map<*, *>} 选项值与标签映射，键和值均由业务选项定义
 */
export function resolveOptionsMap(options) {
  const map = new Map();

  for (let i = 0; i < options.length; i += 1) {
    map.set(getOptionField(options[i]), getLabel(options[i]));
  }

  return map;
}

/**
 * 将单值或多值映射为选项标签，多值按指定分隔符连接
 * @param {*} value - 单个值或值列表
 * @param {Array<*|{
 *   value: *,
 *   label: *
 * }>} [options] - 标签选项或原始值列表，默认空数组，对象保留业务扩展字段
 * @param {string} [joinSeparator] - 多值标签连接符，默认顿号
 * @returns {*} 单值标签或原值，或多值连接后的字符串
 */
export function getLabelsByOptions(value, options = [], joinSeparator = '、') {
  const map = resolveOptionsMap(options);

  if (Array.isArray(value)) {
    return value
      .map((v) => {
        const key = getOptionField(v);

        return map.has(key) ? map.get(key) : getLabel(v);
      })
      .join(joinSeparator);
  }

  return map.has(value) ? map.get(value) : value;
}

/**
 * 按开关修剪字符串两端空白，其他类型保持原值
 * @param {*} value - 待处理值
 * @param {boolean} [trim] - 是否启用修剪，默认 true
 * @returns {*} 修剪后的字符串或原值
 */
export function getTrimStringValue(value, trim = true) {
  return trim && typeof value === 'string' ? value.trim() : value;
}

/**
 * 将普通空格逐个替换为不换行空格，保留连续空格的显示宽度
 * @param {string} value - 原始文本
 * @returns {string} 替换空格后的文本
 */
export function replaceSpacesWithNbsp(value) {
  return value.replace(/ +/g, (match) => '\u00A0'.repeat(match.length));
}

/**
 * 为空值提供默认内容，非空字符串转换空格以保留显示间距
 * @param {*} value - 待显示值
 * @param {*} defaultValue - 空值时的默认内容
 * @returns {*} 默认内容、处理后的字符串或原值
 */
export function withDefault(value, defaultValue) {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }

  if (typeof value === 'string') {
    return replaceSpacesWithNbsp(value);
  }

  return value;
}
