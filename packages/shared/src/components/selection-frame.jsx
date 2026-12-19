import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  resolveColumnKey,
  resolveRowDataIndex,
  VIRTUAL_SPAN_ROW_ATTR,
  VIRTUAL_COL_KEY_ATTR,
} from '../utils/dom-attr';
import { rAF, cAF } from '../utils/raf';

/**
 * 合并选区中已渲染单元格的矩形，并换算为宿主相对定位样式
 * @param {Element} host - 选区框宿主元素
 * @param {NodeList|Array<Element>} cells - 可参与测量的单元格集合
 * @param {{
 *   rowStart: number,
 *   rowEnd: number,
 *   keys: Array<string>,
 *   columnStart?: number,
 *   columnEnd?: number,
 *   anchorRow?: number,
 *   anchorKey?: string,
 *   keyEnd?: string,
 *   focusOnly?: boolean
 * }} current - 行范围、列键与焦点规则组成的选区
 * @returns {{
 *   top: string,
 *   left: string,
 *   width: string,
 *   height: string
 * }|null} 合并矩形的 CSS 样式，无匹配单元格时为 null
 */
function unionRect(host, cells, current) {
  const keys = new Set(current.keys);

  const hostRect = host.getBoundingClientRect();

  let top = Infinity;

  let left = Infinity;

  let right = -Infinity;

  let bottom = -Infinity;

  let found = false;

  cells.forEach((td) => {
    const row = resolveRowDataIndex(td.closest('tr'));

    const key = resolveColumnKey(td);

    const inRow = td.hasAttribute(VIRTUAL_SPAN_ROW_ATTR)
      ? Number(td.dataset.vSpanRow) <= current.rowEnd &&
        Number(td.dataset.vSpanEndRow) > current.rowStart
      : row >= current.rowStart && row <= current.rowEnd;

    const inColumn =
      current.columnStart != null &&
      td.hasAttribute('data-v-span-col') &&
      Number(td.dataset.vSpanCol) <= current.columnEnd &&
      Number(td.dataset.vSpanEndCol) > current.columnStart;

    const focusedCell =
      current.focusOnly &&
      td.classList.contains('clarity-xtable--body-cell-focused');

    if (!inRow || (!keys.has(key) && !inColumn && !focusedCell)) return;

    const rect = td.getBoundingClientRect();

    found = true;
    top = Math.min(top, rect.top);
    left = Math.min(left, rect.left);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  });

  if (!found) return null;

  return {
    top: `${top - hostRect.top}px`,
    left: `${left - hostRect.left}px`,
    width: `${right - left}px`,
    height: `${bottom - top}px`,
  };
}

export default {
  name: 'SelectionFrame',
  props: {
    /**
     * 选区测量与滚动监听使用的宿主元素引用
     * @type {import('vue').Ref<HTMLElement|null>|null}
     */
    hostRef: { type: Object, default: null },
    /**
     * 选区边界列表，最后一项为活动选区，焦点框可省略列边界与锚点
     * @type {Array<{
     *   rowStart: number,
     *   rowEnd: number,
     *   keys: Array<string>,
     *   columnStart?: number,
     *   columnEnd?: number,
     *   anchorRow?: number,
     *   anchorKey?: string,
     *   keyEnd?: string,
     *   focusOnly?: boolean
     * }>}
     */
    boxes: { type: Array, default: () => [] },
    /**
     * 单选区边界，boxes 为空时使用，focusOnly 允许焦点单元格参与合并测量
     * @type {{
     *   rowStart: number,
     *   rowEnd: number,
     *   keys: Array<string>,
     *   columnStart?: number,
     *   columnEnd?: number,
     *   anchorRow?: number,
     *   anchorKey?: string,
     *   keyEnd?: string,
     *   focusOnly?: boolean
     * }|null}
     */
    box: { type: Object, default: null },
  },
  setup(props, { slots }) {
    const styles = ref([]);

    let boundHost = null;

    let destroyed = false;

    /** @type {NodeList|Array<Element>|null} */
    let cellsCache = null;

    let cellsHost = null;

    /** @type {number|ReturnType<typeof setTimeout>|0} */
    let scrollRaf = 0;

    /**
     * 优先读取多选区配置，否则将单选区转换为列表
     * @returns {Array<{
     *   rowStart: number,
     *   rowEnd: number,
     *   keys: Array<string>,
     *   columnStart?: number,
     *   columnEnd?: number,
     *   anchorRow?: number,
     *   anchorKey?: string,
     *   keyEnd?: string,
     *   focusOnly?: boolean
     * }>} 当前选区列表
     */
    function frameBoxes() {
      if (props.boxes?.length) return props.boxes;

      if (props.box) return [props.box];

      return [];
    }

    /** 丢弃单元格 NodeList 缓存（结构或宿主变化后失效） */
    function invalidateCells() {
      cellsCache = null;
      cellsHost = null;
    }

    /**
     * 读取可测量单元格；虚滚窗口变化时须 refresh
     * @param {Element} host - 选区宿主
     * @param {boolean} [refresh] - 是否强制重新 query
     * @returns {NodeList|Array<Element>} 当前可见单元格
     */
    function readCells(host, refresh = false) {
      if (!refresh && cellsCache && cellsHost === host) return cellsCache;

      cellsHost = host;
      cellsCache = host.querySelectorAll(`tbody td[${VIRTUAL_COL_KEY_ATTR}]`);

      return cellsCache;
    }

    /**
     * 测量各选区矩形，并隐藏当前编辑状态下的单格边框
     * @param {{ refreshCells?: boolean }} [options] - 测量选项
     */
    function measure(options = {}) {
      if (destroyed) return;

      const host = props.hostRef?.value;

      const current = frameBoxes();

      if (!host || !current.length) {
        styles.value = [];
        invalidateCells();

        return;
      }

      const editing = host.querySelector(
        'td.clarity-xtable--body-cell-focused:has(input:focus, textarea:focus, select:focus)',
      );

      const cells = readCells(host, options.refreshCells === true);

      styles.value = current.map((item) => {
        if (
          editing &&
          item.rowStart === item.rowEnd &&
          item.keys?.length === 1
        ) {
          return null;
        }

        if (!item?.keys?.length) return null;

        return unionRect(host, cells, item);
      });
    }

    /** 取消未执行的滚动合并帧 */
    function cancelScrollRaf() {
      if (!scrollRaf) return;

      cAF(scrollRaf);
      scrollRaf = 0;
    }

    /**
     * 滚动路径：passive + rAF 合并，并刷新虚滚窗口下的单元格集合
     */
    function onScroll() {
      if (destroyed || scrollRaf) return;

      scrollRaf = rAF(() => {
        scrollRaf = 0;
        measure({ refreshCells: true });
      });
    }

    /**
     * 在下一次渲染完成后测量选区，卸载后停止调度
     */
    function schedule() {
      if (destroyed) return;

      invalidateCells();
      cancelScrollRaf();
      nextTick(() => measure({ refreshCells: true }));
    }

    /**
     * 切换宿主的滚动与焦点监听，空宿主表示解除绑定
     * @param {Element|null} host - 新宿主元素
     */
    function bindHost(host) {
      if (boundHost === host) return;

      if (boundHost) {
        boundHost.removeEventListener('scroll', onScroll, true);
        boundHost.removeEventListener('focusin', schedule);
        boundHost.removeEventListener('focusout', schedule);
      }

      boundHost = host;
      invalidateCells();
      cancelScrollRaf();

      if (host) {
        host.addEventListener('scroll', onScroll, {
          capture: true,
          passive: true,
        });
        host.addEventListener('focusin', schedule);
        host.addEventListener('focusout', schedule);
      }
    }

    watch(() => [props.box, props.boxes], schedule);

    watch(
      () => props.hostRef?.value,
      (host) => {
        bindHost(host ?? null);
        schedule();
      },
    );

    onMounted(() => {
      bindHost(props.hostRef?.value ?? null);
      schedule();
    });

    onBeforeUnmount(() => {
      destroyed = true;
      cancelScrollRaf();
      invalidateCells();
      bindHost(null);
    });

    return () => {
      const frames = frameBoxes();

      if (!styles.value.some(Boolean)) return null;

      return frames.map((item, index) => {
        const style = styles.value[index];

        if (!style) return null;

        const active = index === frames.length - 1;

        return (
          <div
            key={`${item.rowStart}-${item.columnStart}-${item.rowEnd}-${item.columnEnd}`}
            class={[
              'clarity-xtable--selection-frame',
              !active && 'clarity-xtable--selection-frame-quiet',
            ]}
            style={style}
          >
            {slots.default?.({ active })}
          </div>
        );
      });
    };
  },
};
