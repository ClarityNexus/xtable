import { shallowRef, computed, watch, onScopeDispose, onMounted } from 'vue';
import { useResizeObserver } from '@clarity/shared';
import { readColumnKey } from '../utils/column-tree';
import { toPxWidth } from '../utils/column-width';

/**
 * 判断是否需要浏览器解析的 CSS 长度，不将内在尺寸关键字作为确定列宽
 * @param {*} value - 宽度配置
 * @returns {boolean} 是否为受支持的非像素长度
 */
function isCssLength(value) {
  return (
    typeof value === 'string' &&
    !toPxWidth(value).endsWith('px') &&
    !/^(?:auto|none|initial|inherit|unset|revert|revert-layer|max-content|min-content|fit-content)$/i.test(
      value.trim(),
    ) &&
    typeof CSS !== 'undefined' &&
    CSS.supports('width', value)
  );
}

/**
 * 在滚动容器内批量解析相对长度，百分比以容器可用宽度为基准，不依赖虚拟列 DOM
 * @param {object} options - 列配置、容器与显式布局请求
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 全量叶子列
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 滚动容器
 * @param {import('vue').Ref<number>} [options.layoutRevision] - 显式重测版本
 * @param {object} [options.props] - 主题和密度配置
 * @returns {import('vue').ComputedRef<Array<object>>} 相对长度转换为像素后的内部列配置
 */
export function useResolvedColumnLengths({
  leafColumns,
  bodyWrapperRef,
  layoutRevision,
  props,
}) {
  // --- 状态 ---
  const resolved = shallowRef({});

  let disposed = false;

  // --- 派生 ---
  const candidates = computed(() =>
    (leafColumns?.value || []).flatMap((column, index) => {
      const fields = ['width', 'minWidth', 'maxWidth'].filter((field) =>
        isCssLength(column[field]),
      );

      return fields.length
        ? [{ column, key: readColumnKey(column, index), fields }]
        : [];
    }),
  );

  // --- 方法 ---
  /**
   * 浅比较两份 key → field → 像素宽度映射，避免 stringify 热路径分配
   * @param {Record<string, Record<string, number>>} next - 新解析结果
   * @param {Record<string, Record<string, number>>} previous - 当前状态
   * @returns {boolean} 是否等价
   */
  function sameResolvedWidths(next, previous) {
    const nextKeys = Object.keys(next);

    const previousKeys = Object.keys(previous);

    if (nextKeys.length !== previousKeys.length) return false;

    for (const key of nextKeys) {
      const nextFields = next[key];

      const previousFields = previous[key];

      if (!previousFields) return false;

      const fields = Object.keys(nextFields);

      if (fields.length !== Object.keys(previousFields).length) return false;

      for (const field of fields) {
        if (nextFields[field] !== previousFields[field]) return false;
      }
    }

    return true;
  }

  /** 使用一次写入批次和一次读取批次解析长度，结果相同时不发布状态。 */
  function measure() {
    if (disposed) return;

    const container = bodyWrapperRef?.value;

    const entries = candidates.value;

    if (!entries.length) {
      if (Object.keys(resolved.value).length) resolved.value = {};

      return;
    }

    if (!container?.clientWidth) return;

    const host = document.createElement('div');

    host.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;contain:strict;box-sizing:content-box;width:${container.clientWidth}px;height:0;overflow:hidden;`;
    const probes = [];

    entries.forEach(({ column, key, fields }) => {
      fields.forEach((field) => {
        const probe = document.createElement('div');

        probe.style.cssText =
          'box-sizing:content-box;padding:0;border:0;margin:0;height:0;min-width:0;max-width:none;';
        probe.style.width = column[field];
        host.appendChild(probe);
        probes.push({ key, field, probe });
      });
    });
    container.appendChild(host);
    const next = {};

    try {
      probes.forEach(({ key, field, probe }) => {
        const width = parseFloat(getComputedStyle(probe).width);

        if (Number.isFinite(width))
          (next[key] ||= {})[field] = Math.max(0, width);
      });
    } finally {
      host.remove();
    }
    if (!sameResolvedWidths(next, resolved.value)) resolved.value = next;
  }

  // --- 侦听 ---
  watch(
    () => [
      candidates.value,
      bodyWrapperRef?.value,
      layoutRevision?.value,
      props?.theme,
      props?.size,
    ],
    measure,
    { flush: 'post' },
  );
  useResizeObserver(bodyWrapperRef, measure);
  // --- 生命周期 ---
  onScopeDispose(() => {
    disposed = true;
    window.removeEventListener('resize', measure);
    document.fonts?.removeEventListener('loadingdone', measure);
  });
  onMounted(() => {
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.addEventListener('loadingdone', measure);
  });

  return computed(() => {
    const cols = leafColumns?.value || [];

    if (!candidates.value.length) return cols;

    const map = resolved.value;

    if (!Object.keys(map).length) return cols;

    return cols.map((column, index) => {
      const widths = map[readColumnKey(column, index)];

      return widths ? { ...column, ...widths } : column;
    });
  });
}
