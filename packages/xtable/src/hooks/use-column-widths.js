import { ref, shallowRef, computed, watch } from 'vue';
import { SPECIAL_TYPE_KEYS, useResizeObserver } from '@claritynexus/shared';
import { IS_FIXED } from '../constants/column';
import { readColumnKey } from '../utils/column-tree';
import {
  getColumnRenderWidth,
  resolveColumnWidthBounds,
} from '../utils/column-width';
import { fitWidths } from '../utils/column-autosize';
import { useResolvedColumnLengths } from './use-resolved-column-lengths';

/**
 * 单遍收集伸缩分配所需的列键、宽度、权重与像素边界
 * @param {Array<object>} cols - 当前叶子列
 * @param {object} options - 布局覆盖与用户宽度状态
 * @param {boolean} options.implicitFit - 是否按基础宽度比例填充
 * @param {Record<string, number>} options.overrides - 当前布局覆盖
 * @param {Record<string, number>} options.measuredWidths - 内容测量宽度
 * @param {Record<string, number>} options.committedWidths - 已提交宽度
 * @param {Record<string, number>} options.previewedWidths - 拖拽预览宽度
 * @returns {{keys: Array<string>, flex: Array<boolean>, min: Array<number>, max: Array<number>, widths: Array<number>, weights: Array<number>}} 伸缩分配输入
 */
function collectFitInputs(
  cols,
  { implicitFit, overrides, measuredWidths, committedWidths, previewedWidths },
) {
  const inputs = {
    keys: new Array(cols.length),
    flex: new Array(cols.length),
    min: new Array(cols.length),
    max: new Array(cols.length),
    widths: new Array(cols.length),
    weights: new Array(cols.length),
  };

  const layoutWidthOf = (key) => overrides[key];

  for (let index = 0; index < cols.length; index += 1) {
    const col = cols[index];

    const key = readColumnKey(col, index);

    const bound = resolveColumnWidthBounds(col, {
      measuredWidth: measuredWidths[key] || 0,
    });

    const isFlex =
      (implicitFit
        ? col.width == null
        : Number.isFinite(col.flex) && col.flex > 0) &&
      !col.fixed &&
      !col[IS_FIXED] &&
      !SPECIAL_TYPE_KEYS.has(col.type) &&
      committedWidths[key] == null &&
      previewedWidths[key] == null;

    inputs.keys[index] = key;
    inputs.flex[index] = isFlex;
    inputs.max[index] = bound.max;
    inputs.min[index] = Math.min(
      bound.max,
      implicitFit ? getColumnRenderWidth(col, key, layoutWidthOf) : bound.min,
    );
    inputs.widths[index] =
      isFlex && !implicitFit
        ? inputs.min[index]
        : getColumnRenderWidth(col, key, layoutWidthOf);
    inputs.weights[index] = implicitFit ? inputs.widths[index] : col.flex || 1;
  }

  return inputs;
}

/**
 * 浅比较两份列键 → 宽度映射
 * @param {Record<string, number>} next - 新映射
 * @param {Record<string, number>|null} previous - 缓存映射
 * @returns {boolean} 是否等价
 */
function sameWidthMap(next, previous) {
  if (!previous) return false;

  if (next === previous) return true;

  const nextKeys = Object.keys(next);

  const previousKeys = Object.keys(previous);

  if (nextKeys.length !== previousKeys.length) return false;

  for (let i = 0; i < nextKeys.length; i += 1) {
    const key = nextKeys[i];

    if (next[key] !== previous[key]) return false;
  }

  return true;
}

/**
 * 合并测量/提交/预览与相对长度、特殊列边界，不分配 flex
 * @param {object} options - 列与三类宽度状态
 * @param {Array<object>} options.cols - 像素化后的叶子列
 * @param {Array<object>} options.sourceLeafCols - 原始叶子列
 * @param {Record<string, number>} options.measuredWidths - 内容测宽
 * @param {Record<string, number>} options.committedWidths - 已提交宽
 * @param {Record<string, number>} options.previewedWidths - 预览宽
 * @returns {Record<string, number>} 基础布局覆盖
 */
function buildBaseLayoutWidths({
  cols,
  sourceLeafCols,
  measuredWidths,
  committedWidths,
  previewedWidths,
}) {
  const overrides = {
    ...measuredWidths,
    ...committedWidths,
    ...previewedWidths,
  };

  cols.forEach((col, index) => {
    if (col === sourceLeafCols[index]) return;

    const key = readColumnKey(col, index);

    overrides[key] = getColumnRenderWidth(
      col,
      key,
      (columnKey) => overrides[columnKey],
    );
  });

  cols.forEach((col, index) => {
    if (!SPECIAL_TYPE_KEYS.has(col.type)) return;

    const key = readColumnKey(col, index);

    const { min, max } = resolveColumnWidthBounds(col, {
      measuredWidth: measuredWidths[key] || 0,
    });

    overrides[key] = Math.max(
      min,
      Math.min(
        max,
        getColumnRenderWidth(
          col,
          key,
          (columnKey) =>
            previewedWidths[columnKey] ?? committedWidths[columnKey],
        ),
      ),
    );
  });

  return overrides;
}

/**
 * 在容器内对可伸缩列做 fit/flex 分配；无 fit 且无 flex 配置时直接返回
 * @param {object} options - 列、容器与覆盖
 * @param {Array<object>} options.cols - 叶子列
 * @param {Record<string, number>} options.overrides - 可就地写入的布局覆盖
 * @param {number} options.containerWidth - 表体可用宽度
 * @param {object} options.props - 表格属性（fit）
 * @param {Record<string, number>} options.measuredWidths - 内容测宽
 * @param {Record<string, number>} options.committedWidths - 已提交宽
 * @param {Record<string, number>} options.previewedWidths - 预览宽
 */
function applyContainerFit({
  cols,
  overrides,
  containerWidth,
  props,
  measuredWidths,
  committedWidths,
  previewedWidths,
}) {
  if (!containerWidth || !cols.length) return;

  const hasFlexProp = cols.some(
    (col) => Number.isFinite(col.flex) && col.flex > 0,
  );

  // 无 fit、也无显式 flex 时跳过分配输入收集
  if (!props?.fit && !hasFlexProp) return;

  const implicitFit = !!props?.fit && !hasFlexProp;

  const { keys, flex, min, max, widths, weights } = collectFitInputs(cols, {
    implicitFit,
    overrides,
    measuredWidths,
    committedWidths,
    previewedWidths,
  });

  if (!flex.some(Boolean)) return;

  const next = fitWidths(widths, containerWidth, {
    min,
    max,
    flex,
    weights,
  });

  for (let index = 0; index < cols.length; index += 1) {
    if (flex[index]) overrides[keys[index]] = next[index];
  }
}

/**
 * 合并测量/提交/预览宽度，并按容器分配 flex；结果与缓存相同时复用引用
 * @param {object} options - 列、容器与三类宽度状态
 * @param {Array<object>} options.cols - 像素化后的叶子列
 * @param {Array<object>} options.sourceLeafCols - 原始叶子列（引用相等时跳过相对长度覆盖）
 * @param {Record<string, number>} options.measuredWidths - 内容测宽
 * @param {Record<string, number>} options.committedWidths - 已提交宽
 * @param {Record<string, number>} options.previewedWidths - 预览宽
 * @param {number} options.containerWidth - 表体可用宽度
 * @param {object} options.props - 表格属性（fit）
 * @param {Record<string, number>|null} options.cachedLayoutWidths - 上一轮布局映射
 * @returns {{widths: Record<string, number>, cache: Record<string, number>}} 布局映射与更新后的缓存
 */
function mergeLayoutWidths({
  cols,
  sourceLeafCols,
  measuredWidths,
  committedWidths,
  previewedWidths,
  containerWidth,
  props,
  cachedLayoutWidths,
}) {
  const overrides = buildBaseLayoutWidths({
    cols,
    sourceLeafCols,
    measuredWidths,
    committedWidths,
    previewedWidths,
  });

  applyContainerFit({
    cols,
    overrides,
    containerWidth,
    props,
    measuredWidths,
    committedWidths,
    previewedWidths,
  });

  if (sameWidthMap(overrides, cachedLayoutWidths)) {
    return { widths: cachedLayoutWidths, cache: cachedLayoutWidths };
  }

  return { widths: overrides, cache: overrides };
}

/**
 * 派生虚拟列宽数组，源引用不变时复用结果
 * @param {object} options - 叶子列与布局宽度
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列
 * @param {import('vue').ComputedRef<Record<string, number>>} options.layoutWidths - 布局宽度
 * @returns {import('vue').ComputedRef<Array<number>>} 虚拟列宽列表
 */
function createVirtualColumnWidths({ leafColumns, layoutWidths }) {
  let cachedSource = null;

  let cachedCols = null;

  let cachedResult = null;

  return computed(() => {
    const widths = layoutWidths.value;

    const cols = leafColumns.value;

    if (widths === cachedSource && cols === cachedCols && cachedResult) {
      return cachedResult;
    }

    const result = cols.map((col, index) => {
      const columnKey = readColumnKey(col, index);

      return getColumnRenderWidth(col, columnKey, (key) => widths[key]);
    });

    cachedSource = widths;
    cachedCols = cols;
    cachedResult = result;

    return result;
  });
}

/**
 * 在需要伸缩分配时测量表体容器宽度
 * @param {object} options - 容器引用与开关
 * @param {import('vue').Ref} options.bodyWrapperRef - 表体容器
 * @param {import('vue').Ref<number>} options.containerWidth - 容器宽度状态
 * @param {import('vue').ComputedRef<boolean>} options.needsContainerWidth - 是否需要容器宽
 */
function observeContainerWidth({
  bodyWrapperRef,
  containerWidth,
  needsContainerWidth,
}) {
  const measure = () => {
    containerWidth.value = needsContainerWidth.value
      ? bodyWrapperRef.value?.clientWidth || 0
      : 0;
  };

  watch(bodyWrapperRef, measure, { flush: 'post' });
  // flush:sync：needsContainerWidth 打开时须立刻写入 containerWidth，供同 tick layoutWidths computed 分配伸缩列；post 会出现一帧宽度为 0
  watch(needsContainerWidth, measure, { flush: 'sync' });

  useResizeObserver(bodyWrapperRef, measure);
}

/**
 * 合并内容测量、用户调整和拖拽预览列宽，并按容器宽度分配伸缩列
 * @param {object} [options] - 列状态、表体引用与自动测量宽度，默认空对象
 * @param {object} [options.props] - 表格伸缩布局属性
 * @param {import('vue').Ref<Array<object>>} [options.leafColumns] - 当前叶子列
 * @param {import('vue').Ref} [options.bodyWrapperRef] - 表体容器引用
 * @param {import('vue').Ref<Record<string, number>>} [options.autoWidths] - 内容测量宽度映射
 * @param {import('vue').Ref<number>} [options.layoutRevision] - 显式布局重测版本
 * @returns {{
 *   resizableWidths: import('vue').Ref<Record<string, number>>,
 *   layoutWidths: import('vue').ComputedRef<Record<string, number>>,
 *   getLayoutWidth: (key: string) => (number|undefined),
 *   setPreviewWidth: (key: string|null, width: number) => void,
 *   virtualColumnWidths: import('vue').ComputedRef<Array<number>>|null,
 *   getResizableWidth: (key: string) => (number|undefined),
 *   getMinimumWidth: (key: string) => number,
 *   commitColumnWidth: (key: string, width: number) => void,
 *   resetColumnWidths: () => void
 * }} 列宽状态、虚拟列宽与读写重置接口
 */
export function useColumnWidths({
  props,
  leafColumns,
  bodyWrapperRef,
  autoWidths,
  layoutRevision,
} = {}) {
  // --- 状态 ---
  const resizableWidths = shallowRef({});

  const previewWidths = shallowRef({});

  const containerWidth = ref(0);

  let cachedLayoutWidths = null;

  const pixelColumns = bodyWrapperRef
    ? useResolvedColumnLengths({
        leafColumns,
        bodyWrapperRef,
        layoutRevision,
        props,
      })
    : leafColumns;

  // --- 派生 ---
  const needsContainerWidth = computed(
    () =>
      !!props?.fit ||
      !!leafColumns?.value.some(
        (col) => Number.isFinite(col.flex) && col.flex > 0,
      ),
  );

  const columnsByKey = computed(
    () =>
      new Map(
        (pixelColumns?.value || []).map((column, index) => [
          readColumnKey(column, index),
          column,
        ]),
      ),
  );

  const layoutWidths = computed(() => {
    const { widths, cache } = mergeLayoutWidths({
      cols: pixelColumns?.value || [],
      sourceLeafCols: leafColumns?.value || [],
      measuredWidths: autoWidths?.value || {},
      committedWidths: resizableWidths.value,
      previewedWidths: previewWidths.value,
      containerWidth: containerWidth.value,
      props,
      cachedLayoutWidths,
    });

    cachedLayoutWidths = cache;

    return widths;
  });

  const virtualColumnWidths = leafColumns
    ? createVirtualColumnWidths({ leafColumns, layoutWidths })
    : null;

  // --- 侦听 ---
  if (bodyWrapperRef) {
    observeContainerWidth({
      bodyWrapperRef,
      containerWidth,
      needsContainerWidth,
    });
  }

  return {
    resizableWidths,
    layoutWidths,
    getLayoutWidth: (columnKey) => layoutWidths.value[columnKey],
    getMinimumWidth: (columnKey) =>
      resolveColumnWidthBounds(columnsByKey.value.get(columnKey) || {}, {
        measuredWidth: autoWidths?.value?.[columnKey] || 0,
      }).min,
    setPreviewWidth: (columnKey, width) => {
      if (columnKey != null && (!Number.isFinite(width) || width < 0)) return;

      previewWidths.value = columnKey == null ? {} : { [columnKey]: width };
    },
    virtualColumnWidths,
    // 仅表示用户已提交宽；布局几何请用 getLayoutWidth
    getResizableWidth: (columnKey) => resizableWidths.value[columnKey],
    commitColumnWidth: (columnKey, width) => {
      if (columnKey == null || !Number.isFinite(width) || width < 0) return;

      resizableWidths.value = {
        ...resizableWidths.value,
        [columnKey]: width,
      };
      previewWidths.value = {};
    },
    resetColumnWidths: () => {
      resizableWidths.value = {};
      previewWidths.value = {};
    },
  };
}
