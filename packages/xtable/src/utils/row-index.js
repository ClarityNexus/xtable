import { getRowId } from './row';
import { traverseTreeData } from './tree';

/**
 * 解析平铺行标识（空值 / 分组回退 getRowId）
 * @param {object} row - 行
 * @param {string|Function} rowKey - 行键
 * @param {boolean} simpleKey - 是否为无点号的普通字符串键
 * @returns {string} 行标识
 */
function resolveFlatRowId(row, rowKey, simpleKey) {
  if (simpleKey) {
    const rid = row[rowKey];

    if (rid !== undefined && rid !== null && rid !== '') return String(rid);
  }

  return getRowId(row, rowKey);
}

/**
 * 由已收集的平铺行与标识构建懒物化索引
 * @param {Array<object>} flatRows - 平铺行
 * @param {Array<string>} ids - 与 flatRows 对齐的行标识快照
 * @returns {object} 与树索引字段对齐的平铺索引
 */
function createFlatIndex(flatRows, ids) {
  let byKey;

  let pos;

  let mapsReady = false;

  let selectableRootSet;

  let rootOf;

  let rootSpans;

  let indexInParent;

  /**
   * 物化 byKey / pos；增量写入路径首次触达时也会走到这里
   */
  function ensureMaps() {
    if (mapsReady) return;

    mapsReady = true;
    byKey = new Map();
    pos = new Map();

    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];

      byKey.set(id, flatRows[i]);
      pos.set(id, i);
    }
  }

  return {
    get byKey() {
      ensureMaps();

      return byKey;
    },
    get pos() {
      ensureMaps();

      return pos;
    },
    flatRows,
    selectableCount: flatRows.length,
    hasTree: false,
    parentOf: new Map(),
    childrenByParent: new Map(),
    get selectableRootSet() {
      if (!selectableRootSet) {
        selectableRootSet = new Set();

        for (let i = 0; i < ids.length; i += 1) selectableRootSet.add(ids[i]);
      }

      return selectableRootSet;
    },
    get rootOf() {
      if (!rootOf) {
        rootOf = new Map();

        for (let i = 0; i < ids.length; i += 1) {
          const id = ids[i];

          rootOf.set(id, id);
        }
      }

      return rootOf;
    },
    get indexInParent() {
      if (!indexInParent) {
        indexInParent = new Map();

        for (let i = 0; i < ids.length; i += 1) {
          const id = ids[i];

          if (!indexInParent.has(id)) indexInParent.set(id, indexInParent.size);
        }
      }

      return indexInParent;
    },
    get rootSpans() {
      if (!rootSpans) {
        rootSpans = new Map();

        let previous = null;

        for (let i = 0; i < ids.length; i += 1) {
          const id = ids[i];

          if (!rootSpans.has(id)) {
            if (previous !== null) rootSpans.get(previous).end = i;

            rootSpans.set(id, { start: i, end: ids.length });
            previous = id;
          }
        }
      }

      return rootSpans;
    },
  };
}

/**
 * 构建平铺行定位和选择索引；byKey/pos 等映射首次读取时再物化
 * @param {Array<object>} data - 平铺数据
 * @param {string|Function} rowKey - 行标识
 * @param {string} [childrenKey] - 若提供，构建中发现非空子节点则返回 null，由调用方走树路径
 * @returns {object|null} 与树索引一致的索引结构；发现树形子节点时返回 null
 */
export function resolveFlatIndex(data, rowKey, childrenKey) {
  const size = data.length;

  // flatRows 会被原地追加；发现树结构时提前返回
  const flatRows = new Array(size);

  // 行键在构建时快照，避免首次读 selectableRootSet 时读到后续被改写的字段
  const ids = new Array(size);

  const sniffTree = childrenKey != null && childrenKey !== '';

  const simpleKey =
    typeof rowKey === 'string' &&
    rowKey !== '' &&
    rowKey !== '$v_id' &&
    rowKey.indexOf('.') === -1;

  for (let i = 0; i < size; i += 1) {
    const row = data[i];

    if (sniffTree) {
      const children = row[childrenKey];

      if (Array.isArray(children) && children.length > 0) return null;
    }

    flatRows[i] = row;
    ids[i] = resolveFlatRowId(row, rowKey, simpleKey);
  }

  return createFlatIndex(flatRows, ids);
}

/**
 * 遍历树数据，建立行定位、父子关系、根节点范围及可选行索引
 * @param {Array<object>} data - 根行数据
 * @param {string} childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识字段或取值函数
 * @param {((row: object, index: number) => boolean)|null} canSelect - 行可选性判断函数
 * @returns {{
 *   byKey: Map<string, object>,
 *   parentOf: Map<string, object>,
 *   childrenByParent: Map<string, Array<string>>,
 *   rootOf: Map<string, string>,
 *   rootSpans: Map<string, {
 *     start: number,
 *     end: number
 *   }>,
 *   flatRows: Array<object>,
 *   pos: Map<string, number>,
 *   indexInParent: Map<string, number>,
 *   selectableRootSet: Set<string>,
 *   selectableCount: number,
 *   hasTree: boolean
 * }} 行关系、平铺数据及选择统计索引
 */
/**
 * 遍历树数据构建完整行索引（含父子关系与可选统计）
 * @param {Array<object>} data - 根行数据
 * @param {string} childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识字段或取值函数
 * @param {((row: object, index: number) => boolean)|null} canSelect - 行可选性判断函数
 * @returns {object} 行关系、平铺数据及选择统计索引
 */
function resolveTreeIndex(data, childrenKey, rowKey, canSelect) {
  // 业务回调可能修改子行，保留原遍历中的调用与读取顺序。
  const byKey = new Map();

  const parentOf = new Map();

  const childrenByParent = new Map();

  const rootOf = new Map();

  const rootSpans = new Map();

  const flatRows = [];

  const pos = new Map();

  const indexInParent = new Map();

  const selectableRootSet = new Set();

  let selectableCount = 0;

  let hasTree = false;

  let currentRoot = '';

  let rootIndex = 0;

  /**
   * 登记尚未归属根节点的行，并结束上一根节点的平铺范围
   * @param {string} id - 行标识
   */
  function registerRoot(id) {
    if (rootOf.has(id)) return;

    if (currentRoot) rootSpans.get(currentRoot).end = flatRows.length;

    currentRoot = id;
    rootOf.set(id, id);
    rootSpans.set(id, { start: flatRows.length, end: flatRows.length });
    indexInParent.set(id, rootIndex);
    rootIndex += 1;
  }

  /**
   * 为直接子节点登记父行、根节点及同级位置
   * @param {object} node - 父行数据
   * @param {Array<object>} children - 直接子节点
   */
  function linkChildren(node, children) {
    const id = getRowId(node, rowKey);

    const rootId = rootOf.get(id);

    const childIds = [];

    for (let i = 0; i < children.length; i += 1) {
      const childId = getRowId(children[i], rowKey);

      parentOf.set(childId, node);
      rootOf.set(childId, rootId);
      indexInParent.set(childId, i);
      childIds.push(childId);
    }

    childrenByParent.set(id, childIds);
  }

  traverseTreeData(data, childrenKey, (node) => {
    const id = getRowId(node, rowKey);

    registerRoot(id);

    byKey.set(id, node);
    const index = flatRows.length;

    pos.set(id, index);
    flatRows.push(node);

    // selectable(row, index)：index 为零基平铺序号（每行只调用一次）
    if (!canSelect || canSelect(node, index)) {
      selectableCount += 1;
      if (rootOf.get(id) === id) selectableRootSet.add(id);
    }

    const children = node[childrenKey];

    if (!Array.isArray(children) || children.length === 0) return;

    hasTree = true;
    linkChildren(node, children);
  });

  if (currentRoot) rootSpans.get(currentRoot).end = flatRows.length;

  return {
    byKey,
    parentOf,
    childrenByParent,
    rootOf,
    rootSpans,
    flatRows,
    pos,
    indexInParent,
    selectableRootSet,
    selectableCount,
    hasTree,
  };
}

/**
 * 遍历树数据，建立行定位、父子关系、根节点范围及可选行索引
 * @param {Array<object>} data - 根行数据
 * @param {string} childrenKey - 子节点字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识字段或取值函数
 * @param {((row: object, index: number) => boolean)|null} canSelect - 行可选性判断函数
 * @returns {{
 *   byKey: Map<string, object>,
 *   parentOf: Map<string, object>,
 *   childrenByParent: Map<string, Array<string>>,
 *   rootOf: Map<string, string>,
 *   rootSpans: Map<string, {
 *     start: number,
 *     end: number
 *   }>,
 *   flatRows: Array<object>,
 *   pos: Map<string, number>,
 *   indexInParent: Map<string, number>,
 *   selectableRootSet: Set<string>,
 *   selectableCount: number,
 *   hasTree: boolean
 * }} 行关系、平铺数据及选择统计索引
 */
export function resolveRowIndex(data, childrenKey, rowKey, canSelect) {
  if (!canSelect && typeof rowKey !== 'function') {
    const flat = resolveFlatIndex(data, rowKey, childrenKey);

    if (flat) return flat;
  }

  return resolveTreeIndex(data, childrenKey, rowKey, canSelect);
}
