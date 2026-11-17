import { shallowRef, watch, onBeforeUnmount } from 'vue';
import { measureTextByDom, measureTextByCanvas } from '../utils/measure';
import { useSharedResizeObserver } from './use-resize-observer';

/**
 * 文本测量时为复制按钮预留的宽度，单位为像素
 * @type {number}
 */
export const TYPOGRAPHY_COPY_BUTTON_WIDTH = 16;

/**
 * 在保留后缀的省略模式下观察父容器尺寸并计算截断内容
 *
 * 监听父元素而非文本自身：截断后文本会按内容收缩，自身宽度不再跟随列宽，
 * 父级（如表格 cell-content）才是列宽约束盒。
 * @param {object} options - 文本测量上下文
 * @param {import('vue').Ref<HTMLElement|null>} options.tRef - 文本元素引用
 * @param {import('vue').ComputedRef<false|{
 *   rows: number,
 *   suffixCount: number,
 *   tooltip: string,
 *   placement: string,
 *   effect: string,
 *   popperClass: string,
 *   popperOptions: Partial<import('@popperjs/core').Options>|null
 * }>} options.ellipsis - 省略配置引用
 * @param {import('vue').ComputedRef<string>} options.children - 文本内容引用
 * @param {import('vue').ComputedRef<false|{text: string}>} options.copyable - 复制配置引用
 * @param {import('vue').ComputedRef<boolean>} options.isMeasureMode - 测量模式开关引用
 * @returns {{
 *   ellipsis: import('vue').ShallowRef<boolean>,
 *   content: import('vue').ShallowRef<string>,
 *   suffix: import('vue').ShallowRef<string>
 * }} 省略状态、截断内容与后缀
 */
export function useTypographyMeasure({
  tRef,
  ellipsis,
  children,
  copyable,
  isMeasureMode,
}) {
  const { observe, unobserve } = useSharedResizeObserver();

  const isEllipsis = shallowRef(false);

  const content = shallowRef('');

  const suffix = shallowRef('');

  let resizeRafId = null;

  /** @type {{ width: number, height: number }|null} */
  let pendingSize = null;

  /**
   * 扣除复制按钮占位后测量文本，并保存截断前缀与保留后缀
   * @param {number} width - 可见宽度
   * @param {number} height - 可见高度
   */
  function runMeasure(width, height) {
    if (!tRef.value || !ellipsis.value) return;

    // 元素隐藏时（display:none 等）width/height 均为 0，跳过；
    // ResizeObserver 会在元素可见后重新触发
    if (width === 0 && height === 0) return;

    const { rows, suffixCount } = ellipsis.value;

    const margin = copyable.value ? TYPOGRAPHY_COPY_BUTTON_WIDTH : 0;

    const suffixContent = children.value.slice(-suffixCount);

    const measureFn = rows === 1 ? measureTextByCanvas : measureTextByDom;

    const { ellipsis: bool, content: measured } = measureFn(
      tRef.value,
      children.value,
      suffixContent,
      { width: width - margin, height },
    );

    isEllipsis.value = bool;
    content.value = measured;
    suffix.value = suffixContent;
  }

  /**
   * 按父容器客户区尺寸重新测量
   */
  function remeasureFromParent() {
    const parent = tRef.value?.parentElement;

    if (!parent) return;

    runMeasure(parent.clientWidth, parent.clientHeight);
  }

  /**
   * 将父容器尺寸变化合并到下一动画帧，始终使用最新宽高再测量
   * @param {ResizeObserverEntry} entry - 父容器的尺寸观察记录
   */
  function onResize(entry) {
    const { width, height } = entry.contentRect;

    pendingSize = { width, height };

    if (resizeRafId != null) return;

    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = null;

      const size = pendingSize;

      pendingSize = null;

      if (!size) return;

      runMeasure(size.width, size.height);
    });
  }

  // 测量开关与宿主节点：挂/卸父级 ResizeObserver
  watch(
    [isMeasureMode, tRef],
    (_value, _prev, onCleanup) => {
      if (!isMeasureMode.value) return;

      const parent = tRef.value?.parentElement;

      if (parent) observe(parent, onResize);

      onCleanup(() => {
        if (parent) unobserve(parent, onResize);

        if (resizeRafId != null) {
          cancelAnimationFrame(resizeRafId);
          resizeRafId = null;
          pendingSize = null;
        }
      });
    },
    { flush: 'post' },
  );

  // 文案 / 省略配置变化时重测（与 observer 拆开，依赖显式）
  watch(
    [
      isMeasureMode,
      children,
      () => (ellipsis.value ? ellipsis.value.rows : 0),
      () => (ellipsis.value ? ellipsis.value.suffixCount : 0),
      copyable,
    ],
    () => {
      if (!isMeasureMode.value) return;

      remeasureFromParent();
    },
    { flush: 'post' },
  );

  onBeforeUnmount(() => {
    if (resizeRafId != null) {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
      pendingSize = null;
    }
  });

  return { ellipsis: isEllipsis, content, suffix };
}
