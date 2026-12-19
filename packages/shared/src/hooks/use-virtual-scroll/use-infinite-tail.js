import { unref, watch, nextTick } from 'vue';

/**
 * 监听数据引用变化，协调行数增减、等长替换与触底加载后的窗口刷新
 * 监听由当前作用域管理
 * @param {object} options - 数据尾部同步配置
 * @param {import('vue').Ref<Array<object>>} options.data - 行数据引用，记录字段由业务定义
 * @param {import('vue').Ref<number>} [options.rowEpoch] - 行内容修订代数；仅内容变时刷新窗口
 * @param {import('vue').Ref<number>|number} [options.structureEpoch] - 结构/次序修订代数；等长换引用时仅在其变化时全量 rebuild
 * @param {boolean|import('vue').Ref<boolean>} options.infiniteScroll - 触底加载开关
 * @param {{
 *   startY: import('vue').Ref<number>,
 *   isVirtualized: import('vue').Ref<boolean>,
 *   rowFT: {
 *     n: number,
 *     tree: Float64Array,
 *     _highestBit: number,
 *     update: function(number, number): void,
 *     query: function(number): number,
 *     range: function(number, number): number,
 *     find: function(number): number,
 *     rebuild: function(Array<number>): void
 *   },
 *   rowHeights: Array<number>,
 *   getDefaultRowHeight: () => number,
 *   getMinItemSize: () => number,
 *   calcVisibleRowRange: (scrollTop: number, clientHeight: number) => {
 *     start: number,
 *     end: number
 *   },
 *   updateActualHeight: () => void,
 *   updateTranslateY: (start: number) => void,
 *   initRowFT: () => void,
 *   attachRowResizeObserver: (reapplyWindow: () => void, onMeasurementsReady?: () => void) => void,
 *   observeRows: () => void,
 *   observeRowElement: (el: Element|null|undefined) => void,
 *   unobserveRowElement: (el: Element|null|undefined) => void,
 *   scrollY: (rowIndex: number) => void,
 *   updateItemsSize: (reapplyWindow: () => void) => void,
 *   resetEstimateState: () => void,
 *   disconnectRowObserver: () => void
 * }} options.rowVirtual - 行虚拟化能力
 * @param {import('vue').Ref<boolean>} options.isLoadingMore - 加载锁引用
 * @param {{
 *   top: number,
 *   left: number,
 *   height: number,
 *   width: number
 * }} options.lastScrollSnapshot - 最近滚动位置与尺寸快照
 * @param {() => Element|null} options.getScrollEl - 获取滚动容器的函数
 * @param {() => boolean} options.getIsDestroyed - 查询销毁状态的函数
 * @param {() => void} options.refreshVisibleWindow - 刷新可见窗口的函数
 * @param {() => void} options.refreshWindowAfterAppend - 追加数据后刷新窗口的函数
 * @param {() => void} options.resetState - 空数据时重置状态的函数
 * @returns {{
 *   applyRowCountChange: (newLen: number, oldLen: number) => void
 * }} 供同引用改长度时走增量路径的接口
 */
export function useInfiniteTail({
  data,
  rowEpoch,
  structureEpoch,
  infiniteScroll,
  rowVirtual,
  isLoadingMore,
  lastScrollSnapshot,
  getScrollEl,
  getIsDestroyed,
  refreshVisibleWindow,
  refreshWindowAfterAppend,
  resetState,
}) {
  /**
   * 数据减少后限制滚动位置不超过新总高度，并刷新窗口
   */
  function handleDataReduction() {
    const scrollEl = getScrollEl();

    if (scrollEl) {
      const totalHeight =
        rowVirtual.rowFT.n > 0 ? rowVirtual.rowFT.query(rowVirtual.rowFT.n) : 0;

      const maxScrollTop = Math.max(0, totalHeight - lastScrollSnapshot.height);

      if (scrollEl.scrollTop > maxScrollTop) {
        scrollEl.scrollTop = maxScrollTop;
        lastScrollSnapshot.top = maxScrollTop;
      }
    }

    refreshVisibleWindow();
  }

  /**
   * 为追加行填充默认高度并扩展行高前缀和
   * @param {number} appendCount - 新增行数
   * @param {number} defaultRowHeight - 新增行的估算高度
   */
  function handleDataAppend(appendCount, defaultRowHeight) {
    for (let i = 0; i < appendCount; i += 1) {
      rowVirtual.rowHeights.push(defaultRowHeight);
    }

    rowVirtual.rowFT.append(rowVirtual.rowHeights);
  }

  /**
   * 等长结构替换后重建行高索引，并在渲染完成后刷新窗口
   */
  function refreshSameLengthRows() {
    rowVirtual.initRowFT();
    rowVirtual.updateActualHeight();
    nextTick(refreshVisibleWindow);
  }

  /**
   * 仅内容修订：刷新可见窗口，禁止全量 initRowFT
   */
  function refreshContentOnly() {
    nextTick(refreshVisibleWindow);
  }

  /**
   * 根据行数变化重建或追加尺寸索引，并在渲染后恢复观察与窗口
   * @param {number} newLen - 新行数
   * @param {number} oldLen - 原行数
   * @param {boolean} [structureChanged] - 旧前缀是否可能变化
   */
  function applyRowCountChange(newLen, oldLen, structureChanged = false) {
    let isAppend = false;

    if (structureChanged || newLen < (oldLen ?? 0) || !unref(infiniteScroll)) {
      rowVirtual.initRowFT();
      rowVirtual.updateActualHeight();

      const isDecrease = newLen < (oldLen ?? Infinity);

      if (isDecrease) handleDataReduction();
    } else {
      isAppend = true;

      const defaultRowHeight = rowVirtual.getDefaultRowHeight();

      const currentLen = rowVirtual.rowHeights.length;

      handleDataAppend(newLen - currentLen, defaultRowHeight);

      rowVirtual.updateActualHeight();
    }

    // 行数有反馈（含空页/失败后等长或缩短）即释放加载锁，避免永久卡住
    if (isLoadingMore.value) isLoadingMore.value = false;

    nextTick(() => {
      if (getIsDestroyed()) return;

      rowVirtual.observeRows();

      if (isAppend) {
        refreshWindowAfterAppend();
      } else {
        refreshVisibleWindow();
      }
    });
  }

  /**
   * 判断新数组是否仅在旧前缀后追加（先首尾快检再扫中间）
   * @param {{
   *   prevRows: Array<object>|undefined,
   *   rows: Array<object>,
   *   oldLen: number,
   *   newLen: number,
   *   struct?: number,
   *   prevStruct?: number
   * }} change - 变更前后行、长度与结构代数
   * @returns {boolean} 是否为尾部追加
   */
  function isVerifiedTailAppend({
    prevRows,
    rows,
    oldLen,
    newLen,
    struct,
    prevStruct,
  }) {
    if (newLen <= oldLen || !unref(infiniteScroll) || !prevRows) return false;

    if (oldLen === 0) return true;

    const last = oldLen - 1;

    if (prevRows[0] !== rows[0] || prevRows[last] !== rows[last]) return false;

    // 结构代数未变时，宿主已声明次序未重排，跳过整段旧前缀扫描
    if (structureEpoch != null && struct === prevStruct) return true;

    for (let i = 1; i < last; i += 1) {
      if (prevRows[i] !== rows[i]) return false;
    }

    return true;
  }

  /**
   * 处理等长换引用：按结构协议选择全量或内容刷新，并释放加载锁
   * @param {number} struct - 当前结构代数
   * @param {number} prevStruct - 上一结构代数
   */
  function handleSameLengthReplace(struct, prevStruct) {
    if (structureEpoch == null || struct !== prevStruct) {
      refreshSameLengthRows();
    } else {
      refreshContentOnly();
    }

    if (isLoadingMore.value) isLoadingMore.value = false;
  }

  watch(
    () => [
      data.value,
      rowEpoch ? rowEpoch.value : 0,
      structureEpoch != null ? unref(structureEpoch) : 0,
    ],
    ([rows, epoch, struct], prev) => {
      const prevRows = prev?.[0];

      const prevEpoch = prev?.[1] ?? 0;

      const prevStruct = prev?.[2] ?? 0;

      const newLen = rows?.length ?? 0;

      const oldLen = prevRows?.length ?? 0;

      // 同引用结构修订需重建；纯长度变化由调用方走 applyRowCountChange。
      if (rows === prevRows) {
        if (struct !== prevStruct) refreshSameLengthRows();
        else if (epoch !== prevEpoch) refreshContentOnly();

        return;
      }

      if (newLen === 0) {
        resetState();

        return;
      }

      if (prevRows && newLen === oldLen) {
        handleSameLengthReplace(struct, prevStruct);

        return;
      }

      applyRowCountChange(
        newLen,
        oldLen,
        !isVerifiedTailAppend({
          prevRows,
          rows,
          oldLen,
          newLen,
          struct,
          prevStruct,
        }),
      );
    },
  );

  return { applyRowCountChange };
}
