import { isInternalRowProp, getRowLevel } from '@claritynexus/shared';
import { getRowId } from './row';

/** 遍历回调用于跳过当前节点后代的返回标识 */
const TRAVERSE_SKIP = 'skip';

/**
 * 获取具有子节点或懒加载标记的树行展开状态
 * @param {object} options - 行数据、树模式、字段及展开标识配置
 * @param {object} options.row - 目标行
 * @param {boolean} options.isTreeMode - 是否处于树模式
 * @param {string} options.childrenKey - 子节点字段
 * @param {string} options.hasChildrenKey - 懒加载子节点标记字段
 * @param {Set<string>} options.expandedKeys - 展开标识集合
 * @param {string|((row: object) => string|number)} options.rowKey - 行标识配置
 * @returns {boolean|undefined} 树父行展开状态，非树行或叶子行不提供状态
 */
export function treeExpanded({
  row,
  isTreeMode,
  childrenKey,
  hasChildrenKey,
  expandedKeys,
  rowKey,
}) {
  if (!isTreeMode) return undefined;

  const children = row?.[childrenKey];

  const hasChildren =
    (Array.isArray(children) && children.length > 0) ||
    row?.[hasChildrenKey] === true;

  if (!hasChildren) return undefined;

  return expandedKeys.has(getRowId(row, rowKey));
}

// --- 勾选状态 ---
/**
 * 根据节点标识读取叶子勾选状态，并写入可选缓存
 * @param {object} options - 节点、行标识配置、选择集合及缓存
 * @param {object} options.node - 目标叶子节点
 * @param {string|((row: object) => string|number)} options.rowKey - 行标识配置
 * @param {Set<string>} options.selectedKeys - 选择标识集合
 * @param {Map<string, 'checked'|'unchecked'|'indeterminate'>|undefined} options.memo - 可选的状态缓存
 * @returns {string} checked 或 unchecked
 */
function resolveLeafState({ node, rowKey, selectedKeys, memo }) {
  const nodeKey = getRowId(node, rowKey);

  const state = selectedKeys.has(nodeKey) ? 'checked' : 'unchecked';

  memo?.set(nodeKey, state);

  return state;
}

/**
 * 递归解析树节点全选、未选或半选状态，严格模式仅判断自身标识
 * @param {object} options - 节点勾选上下文
 * @param {object} options.node - 目标节点
 * @param {string} options.childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} options.rowKey - 行标识配置
 * @param {Set<string>} options.selectedKeys - 已选标识集合
 * @param {boolean} [options.checkStrictly] - 是否不级联判断子节点，默认 false
 * @param {Map<string, 'checked'|'unchecked'|'indeterminate'>} [options.memo] - 节点状态缓存
 * @returns {string} checked、unchecked 或 indeterminate
 */
export function getNodeCheckState({
  node,
  childrenKey,
  rowKey,
  selectedKeys,
  checkStrictly = false,
  memo,
}) {
  if (checkStrictly)
    return selectedKeys.has(getRowId(node, rowKey)) ? 'checked' : 'unchecked';

  const nodeKey = getRowId(node, rowKey);

  if (memo?.has(nodeKey)) return memo.get(nodeKey);

  const children = node[childrenKey];

  if (!Array.isArray(children) || children.length === 0) {
    return resolveLeafState({ node, rowKey, selectedKeys, memo });
  }

  let checkedCount = 0;

  let indeterminateCount = 0;

  for (let i = 0; i < children.length; i += 1) {
    const s = getNodeCheckState({
      node: children[i],
      childrenKey,
      rowKey,
      selectedKeys,
      memo,
    });

    if (s === 'checked') {
      checkedCount += 1;
    } else if (s === 'indeterminate') {
      indeterminateCount += 1;
    }
  }

  let result = 'unchecked';

  if (checkedCount === children.length) {
    result = 'checked';
  } else if (checkedCount > 0 || indeterminateCount > 0) {
    result = 'indeterminate';
  }

  memo?.set(nodeKey, result);

  return result;
}

// --- 树遍历 & 映射收集 ---
/**
 * 以显式栈深度优先遍历树，回调返回 false 时停止，返回 skip 时跳过后代
 * @param {Array<object>} data - 根节点数组
 * @param {string} childrenKey - 子节点字段名
 * @param {(node: object, index: number, level: number, arr: Array<object>) => boolean|'skip'|void} visitor - 接收节点、同级索引、层级及所属数组的访问函数
 */
export function traverseTreeData(data, childrenKey, visitor) {
  if (!Array.isArray(data)) return;

  const idxMap = new Map();

  const stack = [{ arr: data, level: 0 }];

  while (stack.length > 0) {
    const { arr, level } = stack[stack.length - 1];

    if (!idxMap.has(arr)) idxMap.set(arr, 0);

    const idx = idxMap.get(arr);

    if (idx >= arr.length) {
      idxMap.delete(arr);
      stack.pop();
    } else {
      idxMap.set(arr, idx + 1);

      const node = arr[idx];

      const ret = visitor(node, idx, level, arr);

      if (ret === false) return;

      if (ret !== TRAVERSE_SKIP) {
        const children = node[childrenKey];

        if (Array.isArray(children) && children.length > 0) {
          stack.push({ arr: children, level: level + 1 });
        }
      }
    }
  }
}

/**
 * 深度优先收集节点的全部后代，不包含节点自身
 * @param {object} node - 起始节点
 * @param {string} childrenKey - 子节点字段名
 * @returns {Array<object>} 后代节点列表
 */
export function collectDescendants(node, childrenKey) {
  const result = [];

  const children = node[childrenKey];

  if (Array.isArray(children)) {
    traverseTreeData(children, childrenKey, (child) => {
      result.push(child);
    });
  }

  return result;
}

/**
 * 建立每个非根节点标识到直接父节点的映射
 * @param {Array<object>} data - 根节点数组
 * @param {string} childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 * @returns {Map<string, object>} 父节点映射
 */
export function resolveParentMap(data, childrenKey, rowKey) {
  const map = new Map();

  traverseTreeData(data, childrenKey, (node) => {
    const children = node[childrenKey];

    if (!Array.isArray(children)) return;

    for (let i = 0; i < children.length; i += 1) {
      map.set(getRowId(children[i], rowKey), node);
    }
  });

  return map;
}

/**
 * 建立整棵树的行标识到行对象映射
 * @param {Array<object>} data - 根节点数组
 * @param {string} childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 * @returns {Map<string, object>} 行对象索引
 */
export function resolveKeyRowMap(data, childrenKey, rowKey) {
  const map = new Map();

  traverseTreeData(data, childrenKey, (node) => {
    map.set(getRowId(node, rowKey), node);
  });

  return map;
}

/**
 * 按深度优先顺序收集树中全部行标识
 * @param {Array<object>} data - 根节点数组
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 * @param {string} [childrenKey] - 子节点字段名，默认 children
 * @returns {Array<string>} 行标识列表
 */
export function collectTreeKeys(data, rowKey, childrenKey = 'children') {
  const keys = [];

  traverseTreeData(data, childrenKey, (row) => {
    keys.push(getRowId(row, rowKey));
  });

  return keys;
}

// --- 树扁平化 ---
/**
 * 平铺全部树节点并浅复制行字段，移除每行的子节点字段
 * @param {Array<object>} [data] - 根节点数组，默认空数组
 * @param {string} [children] - 子节点字段名，默认 children
 * @returns {Array<object>} 不含子节点字段的平铺行副本
 */
export function flattenArrayWithChildren(data = [], children = 'children') {
  const result = [];

  traverseTreeData(data, children, (node) => {
    const { [children]: _, ...item } = node;

    result.push(item);
  });

  return result;
}

/**
 * 平铺树的可见节点，未展开节点的后代不进入结果
 * @param {Array<object>} data - 根节点数组
 * @param {string} childrenKey - 子节点字段名
 * @param {Set<string>} expandedRowKeys - 已展开行标识
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 * @returns {Array<object>} 按展开状态排列的可见行
 */
export function flattenTreeByExpanded(
  data,
  childrenKey,
  expandedRowKeys,
  rowKey,
) {
  const result = [];

  if (!Array.isArray(data)) return result;

  traverseTreeData(data, childrenKey, (node) => {
    result.push(node);

    const children = node[childrenKey];

    const expanded =
      Array.isArray(children) &&
      children.length > 0 &&
      expandedRowKeys.has(getRowId(node, rowKey));

    return expanded ? undefined : TRAVERSE_SKIP;
  });

  return result;
}

// --- 数据清理 ---
/**
 * 遍历树并对满足条件的节点执行原地更新
 * @param {Array<object>} data - 根节点数组
 * @param {string} childrenKey - 子节点字段名
 * @param {((node: object) => boolean)|null} predicate - 筛选函数，null 表示全部节点
 * @param {(node: object) => void} setter - 节点更新函数
 */
export function traverseAndSet(data, childrenKey, predicate, setter) {
  traverseTreeData(data, childrenKey, (node) => {
    if (predicate === null || predicate(node)) setter(node);
  });
}

/**
 * 递归浅拷贝数组与普通对象，剥离内部键（见 `isInternalRowProp`）。
 * 结构态已在旁路 WeakMap；此函数主要用于导出业务副本。
 * @param {*} data - 待清理数据
 * @returns {*} 导出用业务数据副本
 */
export function removeVirtualProperties(data) {
  /**
   * 复制非内部字段，数组递归映射，普通对象交给显式栈继续清理
   * @param {object} options - 字段名、源目标对象、遍历栈及节点清理函数
   * @param {string} options.key - 当前属性名
   * @param {object} options.src - 源对象
   * @param {object} options.dest - 输出对象
   * @param {Array<{
   *   src: Record<string, *>,
   *   dest: Record<string, *>
   * }>} options.stack - 待清理对象栈
   * @param {(node: *) => *} options.nodeMapper - 数组节点清理函数
   */
  function copyProperty({ key, src, dest, stack, nodeMapper }) {
    const val = src[key];

    if (Array.isArray(val)) {
      dest[key] = val.map(nodeMapper);
    } else if (val?.constructor === Object) {
      const nested = {};

      dest[key] = nested;
      stack.push({ src: val, dest: nested });
    } else {
      dest[key] = val;
    }
  }

  /**
   * 清理单个数组或普通对象节点，保留非普通对象身份
   * @param {*} node - 待清理节点
   * @returns {*} 清理后的节点
   */
  function cleanNode(node) {
    if (Array.isArray(node)) {
      return node.map(cleanNode);
    }

    if (node?.constructor === Object) {
      const stack = [{ src: node, dest: {} }];

      let root;

      while (stack.length > 0) {
        const { src, dest } = stack.pop();

        if (!root) root = dest;

        const keys = Object.keys(src);

        for (let i = 0; i < keys.length; i += 1) {
          const key = keys[i];

          if (!isInternalRowProp(key)) {
            copyProperty({ key, src, dest, stack, nodeMapper: cleanNode });
          }
        }
      }

      return root;
    }

    return node;
  }

  return cleanNode(data);
}

/**
 * 沿父节点索引判断行是否位于指定祖先之下
 * @param {object} row - 目标行
 * @param {string} ancestorKey - 祖先行标识
 * @param {Map<string, object>} parentOf - 父节点索引
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 * @returns {boolean} 是否为该祖先的后代
 */
function isUnderAncestor(row, ancestorKey, parentOf, rowKey) {
  let current = parentOf.get(getRowId(row, rowKey));

  while (current) {
    const id = getRowId(current, rowKey);

    if (id === ancestorKey) return true;

    current = parentOf.get(id);
  }

  return false;
}

/**
 * 将节点的直接子行及已展开后代按显示顺序追加到输出数组
 * @param {object} node - 起始节点
 * @param {Array<object>} out - 可见行输出数组
 * @param {{
 *   expanded: Set<string|number>,
 *   childrenKey: string,
 *   rowKey: string|((row: object) => string|number)
 * }} fields - 展开集合、子节点字段与行标识配置，允许携带其他索引字段
 */
function appendVisibleChildren(node, out, fields) {
  const { expanded, childrenKey, rowKey } = fields;

  const children = node[childrenKey];

  if (!Array.isArray(children)) return;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];

    out.push(child);

    if (expanded.has(getRowId(child, rowKey))) {
      appendVisibleChildren(child, out, fields);
    }
  }
}

/**
 * 从可见列表原地删除收起节点之后连续排列的全部后代
 * @param {Array<object>} rows - 可见行列表
 * @param {string} key - 收起节点标识
 * @param {Map<string, object>} parentOf - 父节点索引
 * @param {string|((row: object) => string|number)} rowKey - 行标识配置
 */
function removeCollapsedBranch(rows, key, parentOf, rowKey) {
  const index = rows.findIndex((row) => getRowId(row, rowKey) === key);

  if (index === -1) return;

  let end = index + 1;

  while (
    end < rows.length &&
    isUnderAncestor(rows[end], key, parentOf, rowKey)
  ) {
    end += 1;
  }

  if (end > index + 1) rows.splice(index + 1, end - index - 1);
}

/**
 * 在已可见的展开节点之后插入可见后代，避免重复插入已有分支
 * @param {Array<object>} rows - 可见行列表
 * @param {string} key - 展开节点标识
 * @param {{
 *   byKey: Map<string, object>,
 *   expanded: Set<string|number>,
 *   childrenKey: string,
 *   rowKey: string|((row: object) => string|number)
 * }} fields - 行索引、展开集合及树字段配置，业务行字段开放
 */
function insertExpandedBranch(rows, key, fields) {
  const { rowKey, byKey } = fields;

  const row = byKey.get(key);

  if (!row) return;

  const index = rows.findIndex((item) => getRowId(item, rowKey) === key);

  if (index === -1) return;

  const addition = [];

  appendVisibleChildren(row, addition, fields);

  const alreadyInserted =
    addition.length === 0 || rows[index + 1] === addition[0];

  if (alreadyInserted) return;

  rows.splice(index + 1, 0, ...addition);
}

/**
 * 在可见行副本上增量处理收起与展开分支，不重新平铺整棵树
 * @param {Array<object>} rows - 原可见行列表
 * @param {Array<string|number>} removedKeys - 新收起的行标识
 * @param {Array<string|number>} addedKeys - 新展开的行标识
 * @param {{
 *   byKey: Map<string, object>,
 *   parentOf: Map<string, object>,
 *   expanded: Set<string|number>,
 *   childrenKey: string,
 *   rowKey: string|((row: object) => string|number)
 * }} fields - 行及父节点索引、展开集合及树字段配置，业务行字段开放
 * @returns {Array<object>} 更新后的可见行副本
 */
export function patchExpandedFlat(rows, removedKeys, addedKeys, fields) {
  const next = rows.slice();

  const { parentOf, rowKey } = fields;

  for (let i = 0; i < removedKeys.length; i += 1) {
    removeCollapsedBranch(next, removedKeys[i], parentOf, rowKey);
  }

  for (let i = 0; i < addedKeys.length; i += 1) {
    insertExpandedBranch(next, addedKeys[i], fields);
  }

  return next;
}

/**
 * 读取懒加载树节点状态，供 load 第二参使用
 * @param {object} options - 树节点上下文
 * @param {object} options.row - 当前父行
 * @param {boolean} [options.expanded] - 是否已展开
 * @param {boolean} [options.loading] - 是否正在加载
 * @param {number} [options.indent] - 缩进像素
 * @returns {{
 *   expanded?: boolean,
 *   loading?: boolean,
 *   level: number,
 *   indent?: number,
 *   noLazyChildren?: boolean,
 *   display?: boolean
 * }} 树节点状态
 */
export function toLazyTreeNode({ row, expanded, loading, indent }) {
  return {
    expanded: !!expanded,
    loading: !!loading,
    level: getRowLevel(row),
    ...(indent != null && { indent }),
  };
}
