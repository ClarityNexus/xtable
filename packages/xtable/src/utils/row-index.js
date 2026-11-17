import { getRowId } from './row';
import { traverseTreeData } from './tree';

/**
 * 构建平铺行定位和选择索引，树专用映射在实际读取时才生成
 * @param {Array<object>} data - 平铺数据
 * @param {string|Function} rowKey - 行标识
 * @returns {object} 与树索引一致的索引结构
 */
export function resolveFlatIndex(data, rowKey) {
  const byKey = new Map();

  const pos = new Map();

  const flatRows = data.slice();

  const ids = new Array(data.length);

  let selectableRootSet;

  let selectableCount = 0;

  let rootOf;

  let rootSpans;

  let indexInParent;

  for (let i = 0; i < data.length; i += 1) {
    const row = data[i];

    const id = getRowId(row, rowKey);

    ids[i] = id;
    byKey.set(id, row);
    pos.set(id, i);

    selectableCount += 1;
  }

  return {
    byKey,
    pos,
    flatRows,
    selectableCount,
    hasTree: false,
    parentOf: new Map(),
    childrenByParent: new Map(),
    get selectableRootSet() {
      if (!selectableRootSet) {
        selectableRootSet = new Set();

        for (const id of ids) selectableRootSet.add(id);
      }

      return selectableRootSet;
    },
    get rootOf() {
      if (!rootOf) {
        rootOf = new Map();

        for (const id of ids) rootOf.set(id, id);
      }

      return rootOf;
    },
    get indexInParent() {
      if (!indexInParent) {
        indexInParent = new Map();

        for (const id of ids) {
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
  // 业务回调可能修改子行，保留原遍历中的调用与读取顺序。
  if (
    !canSelect &&
    typeof rowKey !== 'function' &&
    !data.some((row) => {
      const children = row[childrenKey];

      return Array.isArray(children) && children.length > 0;
    })
  )
    return resolveFlatIndex(data, rowKey);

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
