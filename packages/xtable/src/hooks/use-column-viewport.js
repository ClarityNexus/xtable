import {
  ref,
  computed,
  shallowRef,
  triggerRef,
  watch,
  onScopeDispose,
  onMounted,
} from 'vue';
import { flattenLeafColumns, useResizeObserver } from '@clarity/shared';
import { calcFixedOffsets } from '../utils/column-fixed';
import { moveColumnNode } from '../utils/column-tree';
import {
  resolveLeafColumns,
  sortLeafColumns,
  rebuildGroupedColumns,
  resolveOrderedLeaves,
  indexViewportColumns,
  bucketColumns,
  columnShapeSig,
  copyBucketWidths,
} from '../utils/column-viewport-window';
import {
  isCompatibleShadowStructure,
  rebuildShadowMap as rebuildShadowEntries,
  updateBoundaryShadows,
} from '../utils/column-shadows';

/**
 * 读取有效表体的横向滚动几何，未完成布局时返回空值
 * @param {import('vue').Ref<HTMLElement|null>} bodyWrapperRef - 表体容器
 * @returns {object|null} 横向滚动位置、内容宽度与容器宽度
 */
function readDomScrollState(bodyWrapperRef) {
  const el = bodyWrapperRef?.value;

  if (!el || !el.clientWidth) return null;

  return {
    scrollLeft: el.scrollLeft,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  };
}

/**
 * 叶子列 width/minWidth/maxWidth 指纹（无数组分配，避免 watch 源每次 map 产生 GC）
 * @param {Array<object>} cols - 叶子列
 * @returns {number} 整数指纹
 */
function leafColumnWidthFingerprint(cols) {
  let hash = cols.length | 0;

  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i];

    hash = (Math.imul(hash, 31) + (Number(col.width) || 0)) | 0;
    hash = (Math.imul(hash, 31) + (Number(col.minWidth) || 0)) | 0;
    hash = (Math.imul(hash, 31) + (Number(col.maxWidth) || 0)) | 0;
  }

  return hash;
}

/**
 * 维护固定列阴影映射与滚动边界同步
 * @param {{
 *   cellShadowMap: import('vue').ShallowRef<Map<string, string>>,
 *   allLeafColumns: import('vue').ComputedRef<Array<object>>,
 *   fixedOffsets: import('vue').ComputedRef<object>,
 *   scrollLeft: import('vue').Ref<number>,
 *   scrollRight: import('vue').Ref<number>
 * }} deps - 阴影同步依赖
 * @returns {{
 *   rebuildShadowMap: () => void,
 *   syncShadowsAfterScroll: (flags: {
 *     leftChanged: boolean,
 *     rightChanged: boolean
 *   }) => void
 * }} 阴影重建与滚动同步
 */
function createColumnShadowSync({
  cellShadowMap,
  allLeafColumns,
  fixedOffsets,
  scrollLeft,
  scrollRight,
}) {
  let shadowColumns = null;

  let shadowOffsets = null;

  /**
   * 全量扫描叶子列，同步阴影映射并清理失效键
   */
  function rebuildShadowMap() {
    const cols = allLeafColumns.value;

    const offsets = fixedOffsets.value;

    shadowColumns = cols;
    shadowOffsets = offsets;

    const changed = rebuildShadowEntries({
      map: cellShadowMap.value,
      cols,
      offsets,
      scrollLeft: scrollLeft.value,
      scrollRight: scrollRight.value,
    });

    if (changed) triggerRef(cellShadowMap);
  }

  /**
   * 仅更新左右固定边界列阴影
   * @returns {boolean} 是否有可见阴影类变化
   */
  function syncBoundaryShadows() {
    return updateBoundaryShadows({
      map: cellShadowMap.value,
      cols: allLeafColumns.value,
      offsets: fixedOffsets.value,
      scrollLeft: scrollLeft.value,
      scrollRight: scrollRight.value,
    });
  }

  /**
   * 滚动边界更新后同步阴影
   * @param {{ leftChanged: boolean, rightChanged: boolean }} flags - 左右滚动激活是否变化
   */
  function syncShadowsAfterScroll({ leftChanged, rightChanged }) {
    const cols = allLeafColumns.value;

    const offsets = fixedOffsets.value;

    const identityChanged = shadowColumns !== cols || shadowOffsets !== offsets;

    if (identityChanged) {
      if (
        !isCompatibleShadowStructure(
          shadowColumns,
          cols,
          shadowOffsets,
          offsets,
        )
      ) {
        rebuildShadowMap();

        return;
      }

      shadowColumns = cols;
      shadowOffsets = offsets;
    }

    if (!leftChanged && !rightChanged && !identityChanged) return;

    if (leftChanged || rightChanged || identityChanged) {
      if (syncBoundaryShadows()) triggerRef(cellShadowMap);
    }
  }

  return { rebuildShadowMap, syncShadowsAfterScroll };
}

/**
 * 列顺序变更（拖拽重排与批量设序）
 * @param {import('vue').Ref<Array<object>>} tableColumns - 可写完整列树
 * @returns {{
 *   reorderColumns: (
 *     fromKey: *,
 *     toKey: *,
 *     insertAfter?: boolean,
 *     columnIndex?: Map|null
 *   ) => boolean,
 *   setColumnOrder: (order: Array<string>) => boolean
 * }} 列排序接口
 */
function createColumnOrderActions(tableColumns) {
  /**
   * 按源与目标键移动列节点
   * @param {*} fromKey - 源列键
   * @param {*} toKey - 目标列键
   * @param {boolean} [insertAfter] - 是否插入目标后方
   * @param {Map|null} [columnIndex] - 可复用列定位索引
   * @returns {boolean} 是否成功移动
   */
  function reorderColumns(
    fromKey,
    toKey,
    insertAfter = false,
    columnIndex = null,
  ) {
    const cols = tableColumns?.value;

    if (!cols?.length) return false;

    const next = moveColumnNode(cols, fromKey, toKey, {
      insertAfter,
      columnIndex,
    });

    if (!next) return false;

    tableColumns.value = next;

    return true;
  }

  /**
   * 应用叶子列顺序
   * @param {Array<string>} order - 列键顺序
   * @returns {boolean} 是否成功应用顺序
   */
  function setColumnOrder(order) {
    if (!Array.isArray(order) || !order.length) return false;

    const cols = tableColumns?.value;

    if (!cols?.length) return false;

    const leaves = flattenLeafColumns(cols);

    const ordered = resolveOrderedLeaves(leaves, order);

    if (!ordered) return false;

    const hasGroups = cols.some((col) => col.children);

    tableColumns.value = hasGroups
      ? rebuildGroupedColumns(cols, ordered)
      : [...ordered];

    return true;
  }

  return { reorderColumns, setColumnOrder };
}

/**
 * 监听表体尺寸与列宽变化，合并同帧后回读 DOM 滚动几何
 * @param {{
 *   bodyWrapperRef: import('vue').Ref<HTMLElement|null>,
 *   allLeafColumns: import('vue').ComputedRef<Array<object>>,
 *   fixedOffsets: import('vue').ComputedRef<object>,
 *   layoutWidths?: import('vue').ComputedRef<Record<string, number>>,
 *   updateScrollPosition: (position: {
 *     scrollLeft: number,
 *     scrollWidth: number,
 *     clientWidth: number
 *   }) => void
 * }} deps - 观察依赖
 */
function attachColumnViewportObserve({
  bodyWrapperRef,
  allLeafColumns,
  fixedOffsets,
  layoutWidths,
  updateScrollPosition,
}) {
  let resizeFrame = null;

  let disposed = false;

  /** 合并同帧布局变化，下一帧读取已应用的 DOM 几何 */
  function measureScrollAfterResize() {
    if (disposed || !bodyWrapperRef?.value || resizeFrame !== null) return;

    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;

      const domState = readDomScrollState(bodyWrapperRef);

      if (domState) updateScrollPosition(domState);
    });
  }

  watch([allLeafColumns, fixedOffsets], measureScrollAfterResize);

  watch(
    () => [
      layoutWidths?.value,
      leafColumnWidthFingerprint(allLeafColumns.value),
    ],
    measureScrollAfterResize,
  );

  useResizeObserver(bodyWrapperRef, measureScrollAfterResize);

  onMounted(measureScrollAfterResize);

  onScopeDispose(() => {
    disposed = true;

    if (resizeFrame === null) return;

    cancelAnimationFrame(resizeFrame);
    resizeFrame = null;
  });
}

/**
 * 维护列顺序、横向虚拟视窗、固定偏移与阴影
 * @param {object} options - 列树、视窗索引、虚拟开关、宽度读取能力与滚动容器
 * @param {import('vue').Ref<HTMLElement|null>} [options.bodyWrapperRef] - 表体滚动容器
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 可写完整列树
 * @param {import('vue').Ref<number>} options.startX - 横向视窗起始列索引
 * @param {import('vue').Ref<number>} options.endX - 横向视窗结束列索引
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟滚动开关
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 布局宽度读取
 * @param {import('vue').ComputedRef<Record<string, number>>} [options.layoutWidths] - 布局宽度覆盖
 * @returns {object} 完整与可见列、固定偏移、阴影与列排序接口
 */
export function useColumnViewport({
  bodyWrapperRef,
  tableColumns,
  startX,
  endX,
  isVirtualScrollX,
  leafColumns,
  getLayoutWidth,
  layoutWidths,
}) {
  // --- 状态 ---
  const scrollLeft = ref(0);

  const scrollRight = ref(0);

  const cellShadowMap = shallowRef(new Map());

  let cachedBucket = null;

  let cachedBucketSig = '';

  let cachedBucketSource = null;

  const emptyFixedOffsets = {
    leftMap: {},
    rightMap: {},
    rightmostLeftFixedKey: null,
    leftmostRightFixedKey: null,
  };

  // --- 派生 ---
  const fixedOffsets = computed(() => {
    if (!leafColumns) return emptyFixedOffsets;

    return calcFixedOffsets(leafColumns.value, getLayoutWidth);
  });

  const allLeafColumns = computed(() => {
    const cols = leafColumns?.value
      ? leafColumns.value
      : resolveLeafColumns(tableColumns);

    return sortLeafColumns(cols);
  });

  const viewportColumnIndex = computed(() =>
    indexViewportColumns(allLeafColumns.value, getLayoutWidth),
  );

  const virtualScrollColumns = computed(() => {
    const withIndex = allLeafColumns.value;

    const start = startX.value;

    const end = endX.value;

    if (
      (start === 0 && end === 0) ||
      Number.isNaN(start) ||
      Number.isNaN(end)
    ) {
      cachedBucket = null;
      cachedBucketSource = null;

      return withIndex;
    }

    const next = bucketColumns(viewportColumnIndex.value, start, end);

    const sig = columnShapeSig(next);

    if (
      cachedBucket &&
      cachedBucketSource === withIndex &&
      cachedBucketSig === sig
    ) {
      copyBucketWidths(cachedBucket, next);

      return cachedBucket;
    }

    cachedBucket = next;
    cachedBucketSig = sig;
    cachedBucketSource = withIndex;

    return next;
  });

  const viewportLeafColumns = computed(() =>
    isVirtualScrollX.value ? virtualScrollColumns.value : allLeafColumns.value,
  );

  const { syncShadowsAfterScroll } = createColumnShadowSync({
    cellShadowMap,
    allLeafColumns,
    fixedOffsets,
    scrollLeft,
    scrollRight,
  });

  const { reorderColumns, setColumnOrder } =
    createColumnOrderActions(tableColumns);

  // --- 方法 ---
  /**
   * 记录左右滚动边界的激活变化，并同步固定列阴影
   * @param {{
   *   scrollLeft: number,
   *   scrollWidth: number,
   *   clientWidth: number
   * }} position - 横向滚动几何
   */
  function updateScrollPosition({
    scrollLeft: nextLeft,
    scrollWidth,
    clientWidth,
  }) {
    const domState =
      clientWidth > 0 ? null : readDomScrollState(bodyWrapperRef);

    const left = domState ? domState.scrollLeft : nextLeft;

    const totalWidth = domState ? domState.scrollWidth : scrollWidth;

    const viewWidth = domState ? domState.clientWidth : clientWidth;

    const nextRight = Math.max(0, totalWidth - left - viewWidth);

    const leftActive = left > 0;

    const rightActive = nextRight > 0;

    const leftChanged = leftActive !== scrollLeft.value > 0;

    const rightChanged = rightActive !== scrollRight.value > 0;

    scrollLeft.value = left;
    scrollRight.value = nextRight;

    syncShadowsAfterScroll({ leftChanged, rightChanged });
  }

  // --- 侦听 / 生命周期 ---
  if (bodyWrapperRef) {
    attachColumnViewportObserve({
      bodyWrapperRef,
      allLeafColumns,
      fixedOffsets,
      layoutWidths,
      updateScrollPosition,
    });
  }

  return {
    scrollLeft,
    scrollRight,
    allLeafColumns,
    viewportLeafColumns,
    reorderColumns,
    setColumnOrder,
    fixedOffsets,
    cellShadowMap,
    updateScrollPosition,
  };
}
