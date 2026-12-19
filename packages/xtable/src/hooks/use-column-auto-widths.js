import { ref, watch, onScopeDispose, nextTick } from 'vue';
import { INDEX_KEY, SPECIAL_TYPE_KEYS } from '@claritynexus/shared';
import { readColumnKey } from '../utils/column-tree';
import { isPxWidth } from '../utils/column-width';
import {
  measureColumnWidths,
  leafColumnMeasureFingerprint,
  canProbeIndexDigits,
  estimateIndexColumnWidth,
} from '../utils/column-measure';

/** 自动列宽测量的去抖间隔（毫秒），避免滚动等高频变更触发重复测量 */
export const MEASURE_DEBOUNCE_MS = 100;

/**
 * 在视图更新后测量特殊列与自动布局内容列，依赖变化时取消旧测量任务，测量结果写入 autoWidths。
 *
 * 体验约定：
 * - 默认序号列按当前页行数位数同步估算，树形序号按当前页最长层级文案估算；
 * - 估算在初始化与行数变化时执行，不走 DOM 去抖，也不订阅虚滚窗口；
 * - 显式像素 width 的特殊列不参与自动测宽（宽度配置优先）；
 * - 自定义 index 函数仍 DOM 取样，特殊列宽只增不减直至结构依赖重置；
 * - 内容自动列仍随横纵向窗口重测。
 * @param {object} options - 表格属性、元素、行列视图与自动宽度状态
 * @param {object} options.props - 表格布局与单元格渲染属性
 * @param {import('vue').Ref} options.tableElRef - 表格根元素引用
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 待测量的叶子列
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前分页行数据
 * @param {import('vue').Ref<Record<string, number>>} options.autoWidths - 自动测量列宽的输出状态
 * @param {import('vue').Ref<number>} [options.rowEpoch] - 行内容修改版本
 * @param {import('vue').Ref<number>} [options.dataRevision] - 数据结构修改版本
 * @param {import('vue').Ref<number>} [options.listStartY] - 纵向渲染切片起点（含冻结钉住前缀）
 * @param {import('vue').Ref<number>} [options.startX] - 横向窗口起点
 * @param {import('vue').Ref<number>} [options.endX] - 横向窗口终点
 * @param {import('vue').Ref<number>} [options.layoutRevision] - 显式布局重测版本
 */
export function useColumnAutoWidths({
  props,
  tableElRef,
  leafColumns,
  pagedData,
  autoWidths,
  rowEpoch,
  dataRevision,
  listStartY,
  startX,
  endX,
  layoutRevision,
}) {
  // --- 状态 ---
  const resourceRevision = ref(0);

  let measureTimer = 0;

  let measureRevision = 0;

  /** 特殊列允许收缩的结构代数；窗口取样重测时保持只增不减 */
  let specialFloorRevision = '';

  // --- 方法 ---
  /**
   * 参与自动宽度的列：显式像素 width 的特殊列排除（配置优先）
   * @returns {Array<object>} 需要自动测宽或估算的叶子列
   */
  const eligibleColumns = () =>
    leafColumns.value.filter((col) => {
      // 序号列写了像素 width 则完全尊重配置，不参与自动宽
      if (col.type === INDEX_KEY && isPxWidth(col.width)) return false;

      if (SPECIAL_TYPE_KEYS.has(col.type)) return true;

      return col.width == null && !col.flex && props.tableLayout === 'auto';
    });

  const isContentAutoColumn = (col) =>
    !SPECIAL_TYPE_KEYS.has(col.type) &&
    col.width == null &&
    !col.flex &&
    props.tableLayout === 'auto';

  /**
   * 位数探针无法覆盖的序号列需要纵向窗口样本（自定义 index 函数）
   * @param {object} col - 叶子列
   * @returns {boolean} 是否需要订阅纵向虚滚窗口
   */
  const specialNeedsViewportY = (col) =>
    col.type === INDEX_KEY && !canProbeIndexDigits(col, props.treeIndex);

  const isProbeableIndexColumn = (col) =>
    canProbeIndexDigits(col, props.treeIndex);

  /**
   * 主题、行数、列指纹等结构变化时允许特殊列收缩重算
   * @returns {string} 结构依赖拼接成的代数标识
   */
  const buildSpecialFloorRevision = () =>
    [
      props.tableLayout,
      pagedData.value?.length,
      dataRevision?.value,
      resourceRevision.value,
      layoutRevision?.value,
      props.size,
      props.theme,
      props.showHeader,
      props.showSummary,
      props.summaryPlacement,
      props.treeIndex,
      leafColumnMeasureFingerprint(leafColumns.value),
    ].join('\0');

  /**
   * 默认同步写入可探针序号列宽；返回已估算的列键集合
   * @returns {Set<string>} 本次写入估算宽度的列键
   */
  const applyIndexEstimates = () => {
    const columns = eligibleColumns();

    const rows = pagedData.value || [];

    const rowCount = rows.length;

    const prevWidths = autoWidths.value;

    const estimated = {};

    columns.forEach((col, index) => {
      if (!isProbeableIndexColumn(col)) return;

      const key = readColumnKey(col, index);

      estimated[key] = estimateIndexColumnWidth(col, rowCount, {
        size: props.size,
        theme: props.theme,
        treeIndex: props.treeIndex,
        rows,
      });
    });

    const estimatedKeys = Object.keys(estimated);

    if (!estimatedKeys.length) return new Set();

    const nextWidths = { ...prevWidths, ...estimated };

    if (
      estimatedKeys.some((key) => prevWidths[key] !== estimated[key]) ||
      Object.keys(nextWidths).length !== Object.keys(prevWidths).length
    )
      autoWidths.value = nextWidths;

    return new Set(estimatedKeys);
  };

  /**
   * 合并 DOM 测宽与已同步的序号估算；滚动取样时特殊列只增不减
   * @param {Array<object>} columns - 待 DOM 测量的列
   * @param {Set<string>} estimatedKeys - 已同步估算的序号列键
   */
  const commitMeasuredWidths = (columns, estimatedKeys) => {
    const measured = measureColumnWidths(
      tableElRef.value,
      columns,
      pagedData.value.length,
      { treeIndex: props.treeIndex, rows: pagedData.value },
    );

    const floor = buildSpecialFloorRevision();

    const resetSpecialFloor = floor !== specialFloorRevision;

    const prevWidths = autoWidths.value;

    const nextWidths = {};

    columns.forEach((col, index) => {
      const key = readColumnKey(col, index);

      if (estimatedKeys.has(key)) {
        if (prevWidths[key] != null) nextWidths[key] = prevWidths[key];

        return;
      }

      let width = measured[key] ?? prevWidths[key];

      if (
        width != null &&
        SPECIAL_TYPE_KEYS.has(col.type) &&
        !resetSpecialFloor
      ) {
        const prev = prevWidths[key];

        if (prev != null) width = Math.max(prev, width);
      }

      if (width != null) nextWidths[key] = width;
    });

    // 保留其它已估算序号键（当本次 DOM 列集合不含它们时）
    estimatedKeys.forEach((key) => {
      if (nextWidths[key] == null && prevWidths[key] != null)
        nextWidths[key] = prevWidths[key];
    });

    if (
      Object.keys(nextWidths).length !== Object.keys(prevWidths).length ||
      Object.entries(nextWidths).some(
        ([key, width]) => prevWidths[key] !== width,
      )
    )
      autoWidths.value = nextWidths;

    specialFloorRevision = floor;
  };

  /**
   * 去抖调度 DOM 列宽测量；可探针序号已同步估算，不依赖本次 DOM
   */
  const scheduleMeasure = () => {
    const estimatedKeys = applyIndexEstimates();

    measureRevision += 1;

    const revision = measureRevision;

    if (measureTimer) clearTimeout(measureTimer);

    const columns = eligibleColumns();

    const domColumns = columns.filter((col) => !isProbeableIndexColumn(col));

    if (!columns.length) {
      if (Object.keys(autoWidths.value).length) autoWidths.value = {};

      specialFloorRevision = '';

      return;
    }

    if (!domColumns.length) {
      // 仅有同步序号估算：收拢 autoWidths，去掉过期键
      const nextWidths = {};

      columns.forEach((col, index) => {
        const key = readColumnKey(col, index);

        if (estimatedKeys.has(key) && autoWidths.value[key] != null)
          nextWidths[key] = autoWidths.value[key];
      });

      if (
        Object.keys(nextWidths).length !==
          Object.keys(autoWidths.value).length ||
        Object.entries(nextWidths).some(
          ([key, width]) => autoWidths.value[key] !== width,
        )
      )
        autoWidths.value = nextWidths;

      specialFloorRevision = buildSpecialFloorRevision();

      return;
    }

    measureTimer = setTimeout(async () => {
      measureTimer = 0;

      await nextTick();

      if (revision !== measureRevision) return;

      if (!tableElRef.value) return;

      commitMeasuredWidths(eligibleColumns(), applyIndexEstimates());
    }, MEASURE_DEBOUNCE_MS);
  };

  // --- 侦听 ---
  watch(
    tableElRef,
    (root, _, onCleanup) => {
      if (!root) return;

      let active = true;

      const handleResourceLoad = (event) => {
        if (event.target?.closest('.clarity-xtable--grid') !== root) return;

        resourceRevision.value += 1;
      };

      const handleFontsLoaded = () => {
        if (active) resourceRevision.value += 1;
      };

      root.addEventListener('load', handleResourceLoad, true);
      document.fonts?.addEventListener('loadingdone', handleFontsLoaded);
      document.fonts?.ready?.then(handleFontsLoaded);

      onCleanup(() => {
        active = false;
        root.removeEventListener('load', handleResourceLoad, true);
        document.fonts?.removeEventListener('loadingdone', handleFontsLoaded);
      });
    },
    { immediate: true, flush: 'post' },
  );

  watch(
    () => {
      const columns = eligibleColumns();

      const fingerprint = leafColumnMeasureFingerprint(leafColumns.value);

      if (!columns.length) return [props.tableLayout, fingerprint];

      const base = [
        props.tableLayout,
        tableElRef.value,
        pagedData.value?.length,
        dataRevision?.value,
        resourceRevision.value,
        layoutRevision?.value,
        props.size,
        props.theme,
        props.showHeader,
        props.showSummary,
        props.summaryPlacement,
        props.treeIndex,
        fingerprint,
      ];

      // 仅内容自适应列才订阅 rowEpoch / 视口，避免就地编辑拖动整表测宽
      if (columns.some(isContentAutoColumn)) {
        return [
          ...base,
          rowEpoch?.value,
          listStartY?.value,
          startX?.value,
          endX?.value,
        ];
      }

      if (columns.some(specialNeedsViewportY))
        return [...base, listStartY?.value];

      return base;
    },
    () => scheduleMeasure(),
    // pre：序号估算赶在首屏布局前写入，避免特殊列先以 0 宽绘制再跳动
    { immediate: true, flush: 'pre' },
  );

  // --- 生命周期 ---
  onScopeDispose(() => {
    if (measureTimer) clearTimeout(measureTimer);
  });
}
