import {
  isGroupRow,
  isGroupFooter,
  getGroupKey,
  getGroupCount,
  getGroupChildren,
  getGroupAggregates,
  setGroupAggregates,
  createGroupRow,
  createGroupFooterRow,
} from '@claritynexus/shared';
import { reduceAggregate } from './aggregate';
import { getNestedValue, getRowId } from './row';

export { isGroupRow, isGroupFooter, getGroupKey, getGroupChildren };

/**
 * 规范化字段、函数、数组或对象形式的分组配置，过滤无效分组键
 * @param {string|((row: object) => string|number)|Array<string|((row: object) => string|number)>|{
 *   key?: string|((row: object) => string|number)|Array<string|((row: object) => string|number)>,
 *   keys?: Array<string|((row: object) => string|number)>,
 *   defaultExpandAll?: boolean,
 *   label?: ((group: { key: *, rows: Array<object> }) => import('vue').VNodeChild),
 *   emptyText?: string,
 *   footer?: boolean
 * }|boolean|null|undefined} groupBy - 分组配置
 * @returns {{
 *   keys: Array<string|((row: object) => string|number)>,
 *   defaultExpandAll: boolean,
 *   label: ((group: { key: *, rows: Array<object> }) => import('vue').VNodeChild)|null,
 *   emptyText: string|null,
 *   footer?: boolean
 * }|null} 规范化分组规则，无有效规则时返回 null
 */
export function resolveGroupSpec(groupBy) {
  if (groupBy == null || groupBy === false || groupBy === '') return null;

  if (typeof groupBy === 'function' || typeof groupBy === 'string') {
    return {
      keys: [groupBy],
      defaultExpandAll: true,
      label: null,
      emptyText: null,
    };
  }

  if (Array.isArray(groupBy)) {
    const keys = groupBy.filter(
      (key) => typeof key === 'string' || typeof key === 'function',
    );

    if (!keys.length) return null;

    return { keys, defaultExpandAll: true, label: null, emptyText: null };
  }

  if (typeof groupBy === 'object') {
    const raw = groupBy.keys ?? groupBy.key;

    let list = [];

    if (Array.isArray(raw)) list = raw;
    else if (raw != null) list = [raw];

    const keys = list.filter(
      (key) => typeof key === 'string' || typeof key === 'function',
    );

    if (!keys.length) return null;

    return {
      keys,
      defaultExpandAll: groupBy.defaultExpandAll !== false,
      label: typeof groupBy.label === 'function' ? groupBy.label : null,
      emptyText: groupBy.emptyText ?? null,
      footer: groupBy.footer === true,
    };
  }

  return null;
}

/**
 * 使用回调或嵌套字段路径读取分组值
 * @param {object} row - 业务行
 * @param {string|((row: object) => string|number)} key - 分组字段或取值函数
 * @returns {*} 分组值
 */
function readGroupValue(row, key) {
  if (typeof key === 'function') return key(row);

  return getNestedValue(row, key);
}

/**
 * 为函数式分组键生成字段标识，字符串键保持原值
 * @param {string|((row: object) => string|number)} key - 分组键
 * @param {number} index - 分组层级
 * @returns {string} 分组字段标识
 */
function fieldName(key, index) {
  return typeof key === 'string' ? key : `group${index}`;
}

/**
 * 汇总直接业务行与子分组已记录的叶子行数量
 * @param {Array<object>} nodes - 子分组或业务行
 * @returns {number} 业务叶子行总数
 */
function countLeaves(nodes) {
  let count = 0;

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];

    count += isGroupRow(node) ? getGroupCount(node) : 1;
  }

  return count;
}

/**
 * 按当前层分组值建立有序桶，并递归生成后续层级的分组节点
 * @param {Array<object>} rows - 业务行
 * @param {Array<string|((row: object) => string|number)>} keys - 分组键列表
 * @param {number} level - 当前分组层级
 * @param {Array<string>} path - 祖先分组路径
 * @returns {Array<object>} 当前层分组节点
 */
function groupLevel(rows, keys, level, path) {
  const key = keys[level];

  const field = fieldName(key, level);

  const order = [];

  const buckets = new Map();

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];

    if (row && !isGroupRow(row)) {
      const value = readGroupValue(row, key);

      const id = value == null || value === '' ? '' : String(value);

      if (!buckets.has(id)) {
        buckets.set(id, { value, rows: [] });
        order.push(id);
      }

      buckets.get(id).rows.push(row);
    }
  }

  return order.map((id) => {
    const bucket = buckets.get(id);

    const nextPath = path.concat(`${field}:${id}`);

    const groupKey = `g:${nextPath.join('/')}`;

    const children =
      level + 1 < keys.length
        ? groupLevel(bucket.rows, keys, level + 1, nextPath)
        : bucket.rows;

    return createGroupRow({
      key: groupKey,
      field,
      value: bucket.value,
      count: countLeaves(children),
      level,
      children,
    });
  });
}

/**
 * 根据分组键从业务行生成分组树，未启用分组时保留原数据
 * @param {Array<object>} rows - 业务行
 * @param {Array<string|((row: object) => string|number)>} keys - 分组键列表
 * @returns {Array<object>} 分组树或原业务行
 */
export function resolveGroupedTree(rows, keys) {
  if (!Array.isArray(rows) || !keys?.length) return rows || [];

  return groupLevel(rows, keys, 0, []);
}

/**
 * 遍历分组树收集所有分组标识，不收集业务行标识
 * @param {Array<object>} nodes - 分组树
 * @returns {Array<string>} 分组标识列表
 */
export function collectGroupKeys(nodes) {
  const keys = [];

  const stack = Array.isArray(nodes) ? nodes.slice() : [];

  while (stack.length) {
    const node = stack.pop();

    if (isGroupRow(node)) {
      keys.push(getGroupKey(node));

      const children = getGroupChildren(node);

      if (Array.isArray(children)) {
        for (let i = children.length - 1; i >= 0; i -= 1) {
          stack.push(children[i]);
        }
      }
    }
  }

  return keys;
}

/**
 * 按展开集合平铺分组树，可在展开且存在聚合值的分组后追加尾行
 * @param {Array<object>} nodes - 分组树
 * @param {Set<string>} expanded - 展开分组标识
 * @param {boolean} [withFooter] - 是否生成分组尾行，默认 false
 * @returns {Array<object>} 可见分组、尾行与业务行
 */
export function flattenGroupRows(nodes, expanded, withFooter = false) {
  const result = [];

  if (!Array.isArray(nodes)) return result;

  const stack = [];

  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    stack.push(nodes[i]);
  }

  while (stack.length) {
    const node = stack.pop();

    if (isGroupFooter(node)) {
      result.push(node);
    } else if (!isGroupRow(node)) {
      if (node) result.push(node);
    } else {
      result.push(node);

      const opened = expanded?.has(getGroupKey(node));

      const children = opened ? getGroupChildren(node) : null;

      if (withFooter && opened && getGroupAggregates(node)) {
        stack.push(createGroupFooterRow(node));
      }

      if (Array.isArray(children)) {
        for (let i = children.length - 1; i >= 0; i -= 1) {
          stack.push(children[i]);
        }
      }
    }
  }

  return result;
}

/**
 * 递归将分组的全部业务叶子行追加到输出数组
 * @param {object} node - 分组节点
 * @param {Array<object>} out - 业务行输出数组
 */
function collectLeaves(node, out) {
  const children = getGroupChildren(node);

  if (!Array.isArray(children)) return;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];

    if (isGroupRow(child)) collectLeaves(child, out);
    else if (child) out.push(child);
  }
}

/**
 * 递归计算各分组业务叶子的聚合值，并写入分组旁路表
 * @param {Array<object>} nodes - 分组树
 * @param {Array<{
 *   prop: string,
 *   aggregate: string|((rows: Array<object>, field?: string) => *)
 * }>} specs - 聚合字段及聚合方法配置
 */
export function attachAggregates(nodes, specs) {
  if (!Array.isArray(nodes) || !specs?.length) return;

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];

    if (isGroupRow(node)) {
      attachAggregates(getGroupChildren(node), specs);

      const leaves = [];

      collectLeaves(node, leaves);

      const values = {};

      for (let specIndex = 0; specIndex < specs.length; specIndex += 1) {
        const spec = specs[specIndex];

        values[spec.prop] = reduceAggregate(spec.aggregate, leaves, spec.prop);
      }

      setGroupAggregates(node, values);
    }
  }
}

/**
 * 按分组标识查找分组树中的节点
 * @param {Array<object>} nodes - 分组树
 * @param {string} key - 分组标识
 * @returns {object|null} 对应分组节点
 */
function findGroupNode(nodes, key) {
  const stack = Array.isArray(nodes) ? nodes.slice() : [];

  while (stack.length) {
    const node = stack.pop();

    if (isGroupRow(node)) {
      if (getGroupKey(node) === key) return node;

      const children = getGroupChildren(node);

      if (Array.isArray(children)) {
        for (let i = children.length - 1; i >= 0; i -= 1) {
          stack.push(children[i]);
        }
      }
    }
  }

  return null;
}

/**
 * 按对象身份判断目标是否位于分组的后代中
 * @param {object} node - 祖先分组
 * @param {object} target - 目标节点
 * @returns {boolean} 是否包含目标
 */
function groupContains(node, target) {
  const children = getGroupChildren(node);

  if (!Array.isArray(children)) return false;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];

    if (child === target) return true;

    if (isGroupRow(child) && groupContains(child, target)) return true;
  }

  return false;
}

/**
 * 保留不属于移动块的业务行，维持原始顺序
 * @param {Array<object>} rows - 原业务行
 * @param {Set<object>} moving - 待移动业务行集合
 * @returns {Array<object>} 排除移动块后的行数组
 */
function rowsWithout(rows, moving) {
  const rest = [];

  for (let i = 0; i < rows.length; i += 1) {
    if (!moving.has(rows[i])) rest.push(rows[i]);
  }

  return rest;
}

/**
 * 根据目标业务行或分组边界定位移动块的插入位置
 * @param {Array<object>} rest - 排除移动块后的行数组
 * @param {object|null} toGroup - 目标分组节点
 * @param {{
 *   toKey?: string|number,
 *   insertAfter?: boolean,
 *   rowKey?: string|((row: object) => string|number)
 * }} target - 目标标识、插入方向与行标识配置
 * @returns {number} 插入位置，未找到目标时为 -1
 */
function resolveInsertIndex(rest, toGroup, target) {
  const { toKey, insertAfter, rowKey } = target;

  let at = -1;

  if (toGroup) {
    const toLeaves = [];

    collectLeaves(toGroup, toLeaves);

    const edge = insertAfter ? toLeaves[toLeaves.length - 1] : toLeaves[0];

    at = rest.indexOf(edge);
  } else {
    at = rest.findIndex((row) => getRowId(row, rowKey) === String(toKey));
  }

  if (at < 0) return -1;

  return insertAfter ? at + 1 : at;
}

/**
 * 将源分组的全部业务叶子作为连续块移动，拒绝自身与后代落点
 * @param {Array<object>} rows - 原业务行顺序
 * @param {Array<string|((row: object) => string|number)>} keys - 分组键列表
 * @param {string} fromKey - 源分组标识
 * @param {{
 *   toKey?: string|number,
 *   insertAfter?: boolean,
 *   rowKey?: string|((row: object) => string|number)
 * }} [target] - 目标标识、插入方向与行标识配置，默认空对象
 * @returns {Array<object>|null} 移动后的新数组，无有效移动时返回 null
 */
export function moveGroupBlock(rows, keys, fromKey, target = {}) {
  const { toKey } = target;

  if (!Array.isArray(rows) || !fromKey || !toKey || fromKey === toKey)
    return null;

  const tree = resolveGroupedTree(rows, keys);

  const from = findGroupNode(tree, fromKey);

  if (!from) return null;

  const toGroup = findGroupNode(tree, toKey);

  if (toGroup && (toGroup === from || groupContains(from, toGroup))) {
    return null;
  }

  const leaves = [];

  collectLeaves(from, leaves);

  if (!leaves.length) return null;

  const rest = rowsWithout(rows, new Set(leaves));

  const index = resolveInsertIndex(rest, toGroup, target);

  if (index < 0) return null;

  const next = rest.slice();

  next.splice(index, 0, ...leaves);

  return next;
}

/**
 * 按指定对象顺序原地排列匹配行，保持非匹配行位置不变
 * @param {Array<object>} list - 待重排数据
 * @param {Array<object>} ordered - 目标对象顺序
 */
export function applyRowOrder(list, ordered) {
  if (!Array.isArray(list) || !Array.isArray(ordered)) return;

  const rank = new Map();

  for (let i = 0; i < ordered.length; i += 1) rank.set(ordered[i], i);

  const indexes = [];

  for (let i = 0; i < list.length; i += 1) {
    if (rank.has(list[i])) indexes.push(i);
  }

  const placed = indexes
    .map((index) => list[index])
    .sort((left, right) => rank.get(left) - rank.get(right));

  for (let i = 0; i < indexes.length; i += 1) {
    list[indexes[i]] = placed[i];
  }
}

/**
 * 按业务标识将单行移动到目标之前或之后，不修改原数组
 * @param {Array<object>} rows - 原行数组
 * @param {(row: object) => string|number} keyFn - 行标识取值函数
 * @param {string} fromKey - 源行标识
 * @param {{
 *   toKey?: string,
 *   insertAfter?: boolean
 * }} [target] - 目标行标识与插入方向，默认空对象
 * @returns {Array<object>|null} 移动后的新数组，无有效移动时返回 null
 */
export function moveRow(rows, keyFn, fromKey, target = {}) {
  const { toKey, insertAfter } = target;

  if (!Array.isArray(rows) || !fromKey || !toKey || fromKey === toKey)
    return null;

  let fromIndex = -1;

  let toIndex = -1;

  for (let i = 0; i < rows.length; i += 1) {
    const k = keyFn(rows[i]);

    if (k === fromKey) fromIndex = i;
    else if (k === toKey) toIndex = i;

    if (fromIndex >= 0 && toIndex >= 0) break;
  }

  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return null;

  const next = rows.slice();

  const [item] = next.splice(fromIndex, 1);

  const adjustedTo = toIndex > fromIndex ? toIndex - 1 : toIndex;

  next.splice(adjustedTo + (insertAfter ? 1 : 0), 0, item);

  return next;
}
