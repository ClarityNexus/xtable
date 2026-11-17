import {
  isNil,
  isNaN,
  isString,
  isNumber,
  isArray,
  isObject,
  isEmpty,
  isEqual,
} from 'lodash-es';

/**
 * 将 null、undefined、NaN 和空字符串、数组、对象判定为空值
 * @param {*} val - 待判断值
 * @returns {boolean} 是否为空值
 */
export function isEmptyValue(val) {
  if (isNil(val)) return true;

  if (isNumber(val)) return isNaN(val);

  // isEmpty 对 string / array / object 均有效，数字/布尔等类型已在上方提前返回
  if (isString(val) || isArray(val)) return isEmpty(val);

  if (isObject(val)) return isEmpty(val);

  return false;
}

/**
 * 将空值视为等价，并兼容可转为相同数值的字符串与数值，其他值深比较
 * @param {*} a - 第一个待比较值
 * @param {*} b - 第二个待比较值
 * @returns {boolean} 是否按单元格内容规则等价
 */
export function isValueEqual(a, b) {
  if (isEmptyValue(a) && isEmptyValue(b)) return true;

  if ((isString(a) && a !== '') || (isString(b) && b !== '')) {
    const aNumber = Number(a);

    const bNumber = Number(b);

    if (!isNaN(aNumber) && !isNaN(bNumber)) return aNumber === bNumber;
  }

  return isEqual(a, b);
}
