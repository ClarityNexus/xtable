import { unref } from 'vue';

/**
 * 行高前缀和索引：等高快路径重建、按键复用测量、增量更新
 * @param {object} options - 可变几何状态与读取器
 * @param {import('vue').Ref<Array<object>>} options.data - 当前表格行数据
 * @param {((row: object, index: number) => string)|null|undefined} options.getRowKey - 行稳定键读取器
 * @param {import('vue').MaybeRefOrGetter<boolean>|boolean} options.skipUniformRowKeys - 等高时是否跳过行键测量缓存
 * @param {import('vue').MaybeRefOrGetter<string>|string} options.estimateStrategy - 行高估算策略
 * @param {number[]} options.rowHeights - 按索引缓存的行高数组
 * @param {Set<number>} options.measuredSet - 已测量行索引集合
 * @param {Map<string, { height: number, index: number }>} options.measuredByKey - 按行键缓存的测量值
 * @param {{ n: number, rebuild: (heights: number[]) => void, update: (i: number, delta: number) => void }} options.rowFT - 行高前缀和索引
 * @param {() => number} options.getResolvedItemHeight - 读取当前解析后的默认行高
 * @param {(value: boolean) => void} options.setHasVariableHeights - 标记是否出现变高行
 * @param {() => number} options.getMinItemSize - 读取当前最小行高
 * @param {(value: number) => void} options.setMinItemSize - 更新最小行高
 * @param {() => void} options.clearVisibleRange - 清空可见行窗口缓存
 * @param {(maxCache?: number) => void} options.trimMeasuredCache - 按上限裁剪测量缓存
 * @param {() => (() => void)|undefined} options.getPendingAnchorReset - 获取待应用锚点重置回调
 * @returns {{
 *   resetRowGeometry: () => void,
 *   updateHeightBounds: (height: number) => void,
 *   getMeasuredHeight: (key: *, index: number) => number|undefined,
 *   rebuildUniformRows: (n: number, h: number) => boolean,
 *   initRowFT: () => void,
 *   applyRowHeightUpdate: (index: number, newH: number) => boolean
 * }} 行高索引维护方法集合
 */
export function createRowHeightIndex({
  data,
  getRowKey,
  skipUniformRowKeys,
  estimateStrategy,
  rowHeights,
  measuredSet,
  measuredByKey,
  rowFT,
  getResolvedItemHeight,
  setHasVariableHeights,
  getMinItemSize,
  setMinItemSize,
  clearVisibleRange,
  trimMeasuredCache,
  getPendingAnchorReset,
}) {
  /** 重置行高边界和待应用锚点，不丢弃稳定行键缓存 */
  function resetRowGeometry() {
    setHasVariableHeights(false);
    setMinItemSize(getResolvedItemHeight());
    getPendingAnchorReset()?.();
  }

  /**
   * 更新当前行高边界和等高快速路径状态
   * @param {number} height - 有效行高
   */
  function updateHeightBounds(height) {
    if (Math.abs(height - getResolvedItemHeight()) >= 0.5) {
      setHasVariableHeights(true);
    }

    if (height < getMinItemSize()) setMinItemSize(height);
  }

  /**
   * 读取稳定行键的测量值，并同步当前数据位置用于缓存淘汰
   * @param {*} key - 行稳定键
   * @param {number} index - 当前数据中的行索引
   * @returns {number|undefined} 已缓存的行高，未命中时为 undefined
   */
  function getMeasuredHeight(key, index) {
    const measurement = measuredByKey.get(key);

    if (!measurement) return undefined;

    measurement.index = index;

    return measurement.height;
  }

  /**
   * 等高缓存下直接构建尺寸索引
   * @param {number} n - 当前行数
   * @param {number} h - 统一行高
   * @returns {boolean} 是否已走等高快路径并完成重建
   */
  function rebuildUniformRows(n, h) {
    if (
      getRowKey &&
      unref(skipUniformRowKeys) &&
      (unref(estimateStrategy) ?? 'fixed') === 'fixed' &&
      Array.from(measuredByKey.values()).every(({ height }) => height === h)
    ) {
      rowHeights.length = n;
      rowHeights.fill(h);
      measuredSet.clear();
      trimMeasuredCache();
      rowFT.rebuild(rowHeights);
      clearVisibleRange();

      return true;
    }

    return false;
  }

  /**
   * 为单行填充初始高度：优先稳定键测量，其次旧索引测量，否则用估算高
   * @param {number} index - 行索引
   * @param {number} oldLength - 重建前 rowHeights 长度
   * @param {number} resolvedItemHeight - 当前估算行高
   * @param {Set<number>} newMeasuredSet - 本轮仍保留测量值的行索引
   */
  function seedRowHeight(index, oldLength, resolvedItemHeight, newMeasuredSet) {
    const key = getRowKey ? getRowKey(data.value[index], index) : null;

    const measuredHeight = getRowKey
      ? getMeasuredHeight(key, index)
      : undefined;

    if (measuredHeight !== undefined) {
      rowHeights[index] = measuredHeight;
      newMeasuredSet.add(index);
    } else if (!getRowKey && index < oldLength && measuredSet.has(index)) {
      newMeasuredSet.add(index);
    } else {
      rowHeights[index] = resolvedItemHeight;
    }

    updateHeightBounds(rowHeights[index]);
  }

  /**
   * 按当前数据重建行高索引，优先复用行键或原索引的测量值
   */
  function initRowFT() {
    const n = data.value.length;

    const resolvedItemHeight = getResolvedItemHeight();

    resetRowGeometry();

    if (rebuildUniformRows(n, resolvedItemHeight)) return;

    const oldLength = rowHeights.length;

    const newMeasuredSet = new Set();

    for (let i = 0; i < n; i += 1) {
      seedRowHeight(i, oldLength, resolvedItemHeight, newMeasuredSet);
    }

    trimMeasuredCache();

    rowHeights.length = n;

    measuredSet.clear();

    for (const idx of newMeasuredSet) measuredSet.add(idx);

    rowFT.rebuild(rowHeights);

    clearVisibleRange();
  }

  /**
   * 缓存有效测量行高，并在差值达到阈值时增量更新尺寸索引
   * @param {number} index - 目标行索引
   * @param {number} newH - 新测量行高
   * @returns {boolean} 是否触发了前缀和与可见窗口的增量更新
   */
  function applyRowHeightUpdate(index, newH) {
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= rowFT.n ||
      !Number.isFinite(newH) ||
      newH <= 0
    )
      return false;

    const oldH = rowHeights[index] ?? getResolvedItemHeight();

    measuredSet.add(index);

    const dataRow = data.value[index];

    if (dataRow != null && getRowKey) {
      measuredByKey.set(getRowKey(dataRow, index), { height: newH, index });
    }

    if (Math.abs(newH - oldH) < 0.5) return false;

    updateHeightBounds(newH);
    rowFT.update(index + 1, newH - oldH);
    rowHeights[index] = newH;
    clearVisibleRange();

    return true;
  }

  return {
    resetRowGeometry,
    updateHeightBounds,
    getMeasuredHeight,
    rebuildUniformRows,
    initRowFT,
    applyRowHeightUpdate,
  };
}
