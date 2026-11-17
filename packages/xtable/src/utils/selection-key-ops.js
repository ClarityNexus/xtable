import { getRowId } from './row';
import { getNodeCheckState, collectDescendants } from './tree';

/**
 * 在严格选择模式下仅增删目标行标识，不影响父子节点
 * @param {Array<string>} baseKeys - 原选择标识
 * @param {Array<string>} targetKeys - 待操作标识
 * @param {boolean} checked - 是否选中目标
 * @returns {Array<string>} 更新后的选择标识
 */
export function resolveStrictKeys(baseKeys, targetKeys, checked) {
  const set = new Set(baseKeys);

  if (checked) {
    targetKeys.forEach((k) => set.add(k));
  } else {
    targetKeys.forEach((k) => set.delete(k));
  }

  return [...set];
}

/**
 * 将节点及全部后代的标识同步为指定勾选状态
 * @param {Set<string>} selectedKeySet - 原地更新的选择标识集合
 * @param {object} node - 目标树节点
 * @param {{
 *   childrenKey: string,
 *   rowKey: string|((row: object) => string|number)
 * }} treeKeys - 子节点字段与行标识配置
 * @param {boolean} checked - 目标勾选状态
 */
export function syncDescendantKeys(selectedKeySet, node, treeKeys, checked) {
  const { childrenKey, rowKey } = treeKeys;

  const descendants = collectDescendants(node, childrenKey);

  const nodes = [node, ...descendants];

  if (checked) {
    for (const n of nodes) {
      selectedKeySet.add(getRowId(n, rowKey));
    }
  } else {
    for (const n of nodes) {
      selectedKeySet.delete(getRowId(n, rowKey));
    }
  }
}

/**
 * 沿父链重算节点勾选状态，仅将完全选中的祖先保留在选择集合中
 * @param {Set<string>} selectedKeySet - 原地更新的选择标识集合
 * @param {string} targetKey - 起始节点标识
 * @param {Map<string, object>} parentMap - 行标识到父节点的映射
 * @param {{
 *   childrenKey: string,
 *   rowKey: string|((row: object) => string|number)
 * }} treeKeys - 子节点字段与行标识配置
 */
export function syncAncestorKeys(
  selectedKeySet,
  targetKey,
  parentMap,
  treeKeys,
) {
  const { childrenKey, rowKey } = treeKeys;

  const memo = new Map();

  let curKey = targetKey;

  while (parentMap.has(curKey)) {
    const parent = parentMap.get(curKey);

    const pKey = getRowId(parent, rowKey);

    const state = getNodeCheckState({
      node: parent,
      childrenKey,
      rowKey,
      selectedKeys: selectedKeySet,
      memo,
    });

    if (state === 'checked') {
      selectedKeySet.add(pKey);
    } else {
      selectedKeySet.delete(pKey);
    }

    curKey = pKey;
  }
}

/**
 * 在可选行顺序中解析 Shift 锚点到目标行的闭区间
 * @param {string} anchorKey - 选择锚点标识
 * @param {string} targetKey - 目标行标识
 * @param {Array<object>} selectableData - 可选行列表
 * @param {string|((row: object) => string|number)} rowKeyProp - 行标识字段或取值函数
 * @returns {{
 *   rangeKeys: Array<string>,
 *   row: object
 * }|null} 范围标识及目标行，任一端不存在时返回 null
 */
export function resolveShiftRange(
  anchorKey,
  targetKey,
  selectableData,
  rowKeyProp,
) {
  let lastIndex = -1;

  let currentIndex = -1;

  for (let i = 0; i < selectableData.length; i += 1) {
    const key = getRowId(selectableData[i], rowKeyProp);

    if (key === anchorKey) lastIndex = i;

    if (key === targetKey) currentIndex = i;

    if (lastIndex !== -1 && currentIndex !== -1) break;
  }

  if (lastIndex === -1 || currentIndex === -1) return null;

  const start = Math.min(lastIndex, currentIndex);

  const end = Math.max(lastIndex, currentIndex);

  const rangeRows = selectableData.slice(start, end + 1);

  return {
    rangeKeys: rangeRows.map((r) => getRowId(r, rowKeyProp)),
    row: selectableData[currentIndex],
  };
}
