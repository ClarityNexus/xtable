import { COLUMN_KEY, getColumnKey } from '@claritynexus/shared';

// --- 类型定义 ---
/**
 * 列定位索引中单个节点的描述
 * @typedef {{
 *   node: object,
 *   parentKey: string|null,
 *   index: number,
 *   keyPath: Array<string>,
 *   descendantKeys: Array<string>,
 *   descendantSet: Set<string>
 * }} ColumnIndexEntry
 */

/**
 * 列标识到节点定位描述的索引
 * @typedef {Map<string, ColumnIndexEntry>} ColumnIndex
 */

// --- 私有辅助 ---
/**
 * 复制列节点并替换子列，同时保留节点上的 Symbol 字段
 * @param {object} col - 原列节点
 * @param {Array<object>} children - 新子列列表
 * @returns {{children: Array<object>}} 列节点副本，保留原列的业务、插件扩展和 Symbol 字段
 */
function cloneColumnWithChildren(col, children) {
  const next = { ...col, children };

  const symbols = Object.getOwnPropertySymbols(col);

  for (let i = 0; i < symbols.length; i += 1) {
    next[symbols[i]] = col[symbols[i]];
  }

  return next;
}

/**
 * 复制受移动操作影响的祖先数组与分组节点，其他节点保持引用
 * @param {Array<object>} cols - 当前层级列列表
 * @param {Set} ancestors - 需要复制的祖先键集合
 * @returns {Array<object>} 复制后的列列表
 */
function cloneColumnLists(cols, ancestors) {
  const next = cols.slice();

  for (let i = 0; i < next.length; i += 1) {
    const col = next[i];

    const key = getColumnKey(col, i);

    if (col.children?.length && ancestors.has(key)) {
      next[i] = cloneColumnWithChildren(
        col,
        cloneColumnLists(col.children, ancestors),
      );
    }
  }

  return next;
}

/**
 * 沿父键链将指定列的祖先键加入集合
 * @param {ColumnIndex} index - 列树定位索引，节点保留原列字段
 * @param {*} columnKey - 起始列键
 * @param {Set} ancestors - 输出祖先集合
 */
function addAncestorKeys(index, columnKey, ancestors) {
  let parentKey = index.get(columnKey)?.parentKey ?? null;

  while (parentKey) {
    ancestors.add(parentKey);
    parentKey = index.get(parentKey)?.parentKey ?? null;
  }
}

/**
 * 沿列键路径定位节点及其所属数组位置
 * @param {Array<object>} root - 根列树
 * @param {Array<string>} keyPath - 目标节点键路径
 * @returns {{
 *   node: object,
 *   list: Array<object>,
 *   index: number
 * }|null} 节点、所属数组与索引，路径失效时为 null
 */
function locateByKeyPath(root, keyPath) {
  let list = root;

  for (let depth = 0; depth < keyPath.length; depth += 1) {
    const key = keyPath[depth];

    let found = -1;

    for (let i = 0; i < list.length; i += 1) {
      if (getColumnKey(list[i], i) === key) {
        found = i;
        break;
      }
    }

    if (found < 0) return null;

    if (depth === keyPath.length - 1) {
      return { node: list[found], list, index: found };
    }

    list = list[found].children;

    if (!list?.length) return null;
  }

  return null;
}

/**
 * 移动列后沿父链删除空分组，遇到非空或失效节点时停止；
 * 结果原地写入传入的列树副本
 * @param {Array<object>} root - 待更新的列树副本
 * @param {ColumnIndex} index - 原列树定位索引，节点保留原列字段
 * @param {*} parentKey - 起始父节点键
 */
function detachEmptyAncestors(root, index, parentKey) {
  let key = parentKey;

  while (key) {
    const entry = index.get(key);

    const loc = entry ? locateByKeyPath(root, entry.keyPath) : null;

    if (!loc || loc.node.children?.length) return;

    loc.list.splice(loc.index, 1);

    key = entry.parentKey ?? null;
  }
}

// --- 列扁平化 & 列查找 ---
/**
 * 读取列标识，优先使用归一化后的 COLUMN_KEY
 * @param {object} col - 列配置
 * @param {number} [index] - 回退索引
 * @returns {*} 列标识
 */
export function readColumnKey(col, index) {
  return col[COLUMN_KEY] ?? getColumnKey(col, index);
}

/**
 * 按对象引用或列标识查找目标列在列表中的位置
 * @param {Array<object>} cols - 列列表
 * @param {object} target - 目标列
 * @returns {number} 列索引，未找到时为 -1
 */
export function getColumnIndex(cols, target) {
  const targetKey = readColumnKey(target);

  return cols.findIndex(
    (c, i) => c === target || readColumnKey(c, i) === targetKey,
  );
}

/**
 * 按规范化列标识查找列表中的首个匹配列
 * @param {Array<object>} cols - 列列表
 * @param {*} key - 列标识
 * @returns {object|undefined} 匹配列
 */
export function getColumnByKey(cols, key) {
  return cols.find((c, i) => readColumnKey(c, i) === key);
}

/**
 * 将叶子列列表建为「列键 → 列配置」映射，供事件/菜单按 data-v-col-key 反查
 * @param {Array<object>|null|undefined} columns - 叶子列配置
 * @returns {Map<string, object>} 列键映射；空输入时为空白 Map
 */
export function buildColumnKeyMap(columns) {
  const map = new Map();

  if (!columns?.length) return map;

  for (let i = 0; i < columns.length; i += 1) {
    map.set(readColumnKey(columns[i], i), columns[i]);
  }

  return map;
}

/**
 * 为列树建立包含父键、路径和后代键集合的定位索引
 * @param {Array<object>} columns - 列树
 * @returns {ColumnIndex} 列标识到节点定位描述的索引，节点保留业务与插件扩展列字段
 */
export function resolveColumnIndex(columns) {
  const byKey = new Map();

  /**
   * 递归登记当前层级节点，并收集包含自身的全部后代键
   * @param {Array<object>} cols - 当前层级列列表
   * @param {*} parentKey - 父节点键
   * @param {Array<string>} keyPath - 当前祖先路径，遍历时临时入栈与出栈
   * @returns {Array<string>} 当前层级及后代节点键列表
   */
  function walk(cols, parentKey, keyPath) {
    const keys = [];

    for (let i = 0; i < cols.length; i += 1) {
      const col = cols[i];

      const key = getColumnKey(col, i);

      const descendantKeys = [key];

      const descendantSet = new Set(descendantKeys);

      keyPath.push(key);

      byKey.set(key, {
        node: col,
        parentKey,
        index: i,
        keyPath: keyPath.slice(),
        descendantKeys,
        descendantSet,
      });

      keys.push(key);

      if (col.children?.length) {
        const nested = walk(col.children, key, keyPath);

        for (let j = 0; j < nested.length; j += 1) {
          descendantKeys.push(nested[j]);
          descendantSet.add(nested[j]);
          keys.push(nested[j]);
        }
      }

      keyPath.pop();
    }

    return keys;
  }

  if (columns?.length) walk(columns, null, []);

  return byKey;
}

/**
 * 将源列节点移动到目标节点旁并清理空分组，不允许移动到自身后代旁
 * @param {Array<object>} columns - 原始列树
 * @param {*} fromKey - 源列标识
 * @param {*} toKey - 目标列标识
 * @param {{
 *   insertAfter?: boolean,
 *   columnIndex?: ColumnIndex|null
 * }} [options] - 插入方向和可复用列索引，默认空对象，节点保留原列配置字段
 * @param {boolean} [options.insertAfter] - 是否插入目标节点之后，默认 false
 * @param {ColumnIndex|null} [options.columnIndex] - 可复用的原列树定位索引，默认重新建立
 * @returns {Array<object>|null} 新列树，移动条件无效时返回 null
 */
export function moveColumnNode(columns, fromKey, toKey, options = {}) {
  const { insertAfter = false, columnIndex = null } = options;

  if (!columns?.length || !fromKey || !toKey || fromKey === toKey) return null;

  const index = columnIndex ?? resolveColumnIndex(columns);

  const from = index.get(fromKey);

  const to = index.get(toKey);

  if (!from || !to) return null;

  if (from.descendantSet.has(toKey)) return null;

  const ancestors = new Set();

  addAncestorKeys(index, fromKey, ancestors);
  addAncestorKeys(index, toKey, ancestors);

  const next = cloneColumnLists(columns, ancestors);

  const source = locateByKeyPath(next, from.keyPath);

  if (!source) return null;

  const [node] = source.list.splice(source.index, 1);

  detachEmptyAncestors(next, index, from.parentKey);

  const target = locateByKeyPath(next, to.keyPath);

  if (!target) return null;

  target.list.splice(target.index + (insertAfter ? 1 : 0), 0, node);

  return next;
}

// --- 树结构变更（locator / freeze / insert / remove） ---
/**
 * 按字段、显式键和特殊列类型的优先级读取列定位标识
 *
 * 注意：该顺序与 `getColumnKey`（内部键 → 显式键 → 字段）不同，仅用于「按用户声明的
 * 字段/键定位列」的场景。需要与渲染、缓存、排序逻辑一致的列身份时必须使用 `getColumnKey`。
 * @param {object} column - 列配置
 * @returns {*} 列定位标识，未配置时为 undefined
 */
export function getColumnLocator(column) {
  return column?.prop ?? column?.key ?? column?.type;
}

/**
 * 将目标叶子列及其之前的非右固定列设为左固定，保留右固定列
 * @param {Array<object>} columns - 原始列树
 * @param {*} field - 目标列定位标识
 * @returns {Array<object>} 新列树，未找到目标时返回原始 columns
 */
export function freezeThrough(columns, field) {
  let passed = false;

  let found = false;

  /**
   * 递归更新叶子列固定状态，并根据子列状态同步分组列
   * @param {Array<object>} cols - 当前层级列列表
   * @returns {Array<object>} 更新固定状态后的列列表
   */
  function walk(cols) {
    return cols.map((col) => {
      if (col.children?.length) {
        const children = walk(col.children);

        const left =
          children.length > 0 &&
          children.every(
            (item) => item.fixed === 'left' || item.fixed === true,
          );

        let fixed = false;

        if (left) fixed = 'left';
        else if (col.fixed === 'right') fixed = 'right';

        return { ...col, children, fixed };
      }

      if (col.fixed === 'right') return col;

      if (passed) return { ...col, fixed: false };

      const next = { ...col, fixed: 'left' };

      if (getColumnLocator(col) === field) {
        passed = true;
        found = true;
      }

      return next;
    });
  }

  const next = walk(columns || []);

  return found ? next : columns;
}

/**
 * 取消列树的左固定状态，保留右固定列
 * @param {Array<object>} columns - 原始列树
 * @returns {Array<object>} 取消左固定后的新列树
 */
export function unfreezeLeft(columns) {
  /**
   * 递归复制列树并清除非右固定列的固定标记
   * @param {Array<object>} cols - 当前层级列列表
   * @returns {Array<object>} 清除左固定标记后的列列表
   */
  function walk(cols) {
    return cols.map((col) => {
      if (col.children?.length) {
        return {
          ...col,
          children: walk(col.children),
          fixed: col.fixed === 'right' ? 'right' : false,
        };
      }

      if (col.fixed === 'right') return col;

      return { ...col, fixed: false };
    });
  }

  return walk(columns || []);
}

/**
 * 在首个匹配叶子列的前方或后方插入新列，不修改原列树
 * @param {Array<object>} columns - 原始列树
 * @param {*} field - 目标列定位标识
 * @param {string} side - 插入方向 before 或 after
 * @param {object} fresh - 待插入的列配置
 * @returns {Array<object>} 插入后的新列树
 */
export function insertBeside(columns, field, side, fresh) {
  let done = false;

  /**
   * 递归查找目标叶子列，并仅执行一次相邻插入
   * @param {Array<object>} cols - 当前层级列列表
   * @returns {Array<object>} 插入后的当前层级列列表
   */
  function walk(cols) {
    const next = [];

    cols.forEach((col) => {
      if (col.children?.length) {
        next.push({ ...col, children: walk(col.children) });

        return;
      }

      const hit = !done && getColumnLocator(col) === field;

      if (hit && side === 'before') next.push(fresh);

      next.push(col);

      if (hit && side === 'after') next.push(fresh);

      if (hit) done = true;
    });

    return next;
  }

  return walk(columns || []);
}

/**
 * 移除匹配的叶子列及因此变空的分组列
 * @param {Array<object>} columns - 原始列树
 * @param {*} field - 待移除的列定位标识
 * @returns {Array<object>} 移除后的新列树
 */
export function removeColumn(columns, field) {
  /**
   * 递归剔除匹配叶子列和空分组，保留其他节点
   * @param {Array<object>} cols - 当前层级列列表
   * @returns {Array<object>} 保留的列列表
   */
  function walk(cols) {
    return cols.flatMap((col) => {
      if (col.children?.length) {
        const children = walk(col.children);

        if (!children.length) return [];

        return [{ ...col, children }];
      }

      if (getColumnLocator(col) === field) return [];

      return [col];
    });
  }

  return walk(columns || []);
}

/**
 * 统计列树中的叶子列数量
 * @param {Array<object>} columns - 待统计的列树
 * @returns {number} 叶子列数量
 */
export function leafCount(columns) {
  let count = 0;

  /**
   * 遍历当前层级并累加叶子列计数
   * @param {Array<object>} cols - 当前层级列列表
   */
  function walk(cols) {
    cols.forEach((col) => {
      if (col.children?.length) walk(col.children);
      else count += 1;
    });
  }

  walk(columns || []);

  return count;
}

/**
 * 深度遍历列树并返回首个满足条件的节点
 * @param {Array<object>} items - 列树
 * @param {(column: object) => boolean} predicate - 列匹配条件
 * @returns {object|undefined} 匹配列，未找到时为 undefined
 */
export function getColumnDeep(items, predicate) {
  for (let i = 0; i < items?.length; i += 1) {
    const item = items[i];

    if (predicate(item)) return item;

    if (item?.children?.length) {
      const found = getColumnDeep(item.children, predicate);

      if (found) return found;
    }
  }

  return undefined;
}
