import { shallowRef, watch, onBeforeUnmount } from 'vue';
import {
  escapeCssAttr,
  getCssVariable,
  VIRTUAL_ROW_KEY_ATTR,
} from '@claritynexus/shared';
import { closestBodyRow, resolveRowKey } from '../utils/cell';
import { queryAllCached } from '../utils/dom-query-cache';

/** 行高拖拽允许的最小像素高度 */
const MIN_ROW_HEIGHT = 24;

/** 行底边可触发行高拖拽的像素范围 */
const EDGE = 6;

/** 不应触发行高拖拽的交互控件选择器 */
const IGNORE =
  'button, a, input, textarea, select, label, .clarity-xtable--fill-handle';

/** 行高拖拽辅助线的类名 */
const CLS_ROW_GUIDE = 'clarity-xtable--row-resize-guide';

/** 行高拖拽期间文档根节点的状态类名 */
const CLS_RESIZING_ROW = 'clarity-xtable-resizing-row';

/**
 * 从主题变量读取拖拽最小行高，并限制为有效像素下限
 * @param {Element} root - 表格根节点
 * @returns {number} 最小行高，单位为像素
 */
function minimumRowHeight(root) {
  const raw = root ? getCssVariable(root, '--clarity-xtable-row-height') : '';

  const parsed = parseFloat(raw);

  if (!Number.isFinite(parsed)) return MIN_ROW_HEIGHT;

  return Math.max(MIN_ROW_HEIGHT, Math.round(parsed));
}

/**
 * 判断鼠标是否位于普通数据行的可拖拽底边，排除交互控件与分组行
 * @param {MouseEvent} event - 鼠标事件
 * @returns {HTMLElement|null} 可拖拽行节点，未命中时返回 null
 */
function edgeRow(event) {
  if (event.target?.closest?.(IGNORE)) return null;

  const row = closestBodyRow(event.target);

  if (!row || row.getAttribute('data-v-group') === 'true') return null;

  const fromBottom = row.getBoundingClientRect().bottom - event.clientY;

  if (fromBottom < -1 || fromBottom > EDGE) return null;

  return row;
}

/**
 * 查找同一行标识的全部渲染节点，以同步固定区与主表行高
 * @param {Element} root - 表格根节点
 * @param {string} rowId - 行标识
 * @returns {Array<HTMLElement>} 对应行节点列表
 */
function rowsByKey(root, rowId) {
  if (!root || !rowId) return [];

  return queryAllCached(
    root,
    `tr[${VIRTUAL_ROW_KEY_ATTR}="${escapeCssAttr(rowId)}"]`,
  );
}

/**
 * 将行高辅助线移动到当前行底部并更新像素读数
 * @param {Element} root - 表格根节点
 * @param {HTMLElement} row - 正在调整的行节点
 * @param {number} height - 当前行高，单位为像素
 */
function placeRowGuide(root, row, height) {
  const guide = root?.querySelector(`.${CLS_ROW_GUIDE}`);

  if (!guide) return;

  const rowRect = row.getBoundingClientRect();

  const rootRect = root.getBoundingClientRect();

  const bottom = rowRect.bottom - rootRect.top;

  guide.style.transform = `translateY(${Math.round(bottom) - 1}px)`;

  const readout = guide.querySelector('.clarity-xtable--resize-readout');

  if (readout) readout.textContent = String(height);
}

/**
 * 管理行底边拖拽、辅助线、行高缓存及双击恢复默认行高
 * @param {object} options - 行高拖拽依赖
 * @param {import('vue').Ref<HTMLElement>} options.bodyWrapperRef - 表体容器引用
 * @param {import('vue').Ref<HTMLElement>} options.tableElRef - 表格根节点引用
 * @param {object} options.props - 表格属性
 * @returns {{heights: import('vue').ShallowRef<Record<string, number>>}} 按行标识保存的响应式行高缓存
 */
export function useRowResize({ bodyWrapperRef, tableElRef, props }) {
  // --- 状态 ---
  const heights = shallowRef({});

  let listeners = null;

  let edged = null;

  let rafId = 0;

  let pending = null;

  // --- 方法 ---
  /**
   * 清理行底边悬停状态及辅助线悬停类
   */
  function clearEdge() {
    edged?.classList.remove('clarity-xtable--row-edge');
    edged = null;
    tableElRef.value
      ?.querySelector(`.${CLS_ROW_GUIDE}`)
      ?.classList.remove(`${CLS_ROW_GUIDE}-hover`);
  }

  /**
   * 切换当前悬停底边行，并定位辅助线
   * @param {HTMLElement|null} row - 当前底边行
   */
  function markEdge(row) {
    if (edged === row) return;

    clearEdge();
    edged = row;

    if (!edged) return;

    edged.classList.add('clarity-xtable--row-edge');
    tableElRef.value
      ?.querySelector(`.${CLS_ROW_GUIDE}`)
      ?.classList.add(`${CLS_ROW_GUIDE}-hover`);
    placeRowGuide(tableElRef.value, edged, edged.offsetHeight);
  }

  /**
   * 为同一行标识的所有渲染节点设置内联行高
   * @param {string} rowId - 行标识
   * @param {number} height - 行高，单位为像素
   */
  function paint(rowId, height) {
    const px = `${height}px`;

    rowsByKey(tableElRef.value, rowId).forEach((node) => {
      node.style.height = px;
    });
  }

  /**
   * 记录同一行各渲染节点开始拖拽前的内联高度
   * @param {string} rowId - 行标识
   * @returns {string[]} 各渲染节点原有的内联高度
   */
  function captureInlineHeights(rowId) {
    return rowsByKey(tableElRef.value, rowId).map((node) => node.style.height);
  }

  /**
   * 恢复取消拖拽前的内联高度
   * @param {string} rowId - 行标识
   * @param {string[]} originalHeights - 各渲染节点原有的内联高度
   */
  function restoreInlineHeights(rowId, originalHeights) {
    rowsByKey(tableElRef.value, rowId).forEach((node, index) => {
      node.style.height = originalHeights[index] ?? originalHeights[0] ?? '';
    });
  }

  /**
   * 停止拖拽帧与全局监听，可选择提交待定行高到缓存
   * @param {boolean} commit - 是否提交当前行高
   */
  function stop(commit) {
    cancelAnimationFrame(rafId);
    rafId = 0;

    if (!listeners) return;

    document.removeEventListener('mousemove', listeners.move);
    document.removeEventListener('mouseup', listeners.up);
    document.documentElement.classList.remove(CLS_RESIZING_ROW);

    if (pending) {
      if (commit) {
        paint(pending.rowId, pending.height);
        heights.value = {
          ...heights.value,
          [pending.rowId]: pending.height,
        };
      } else {
        restoreInlineHeights(pending.rowId, pending.originalHeights);
      }
    }

    tableElRef.value
      ?.querySelector(`.${CLS_ROW_GUIDE}`)
      ?.classList.remove(`${CLS_ROW_GUIDE}-active`);

    listeners = null;
    pending = null;
    clearEdge();
  }

  /**
   * 保存拖拽起点并注册全局移动、结束监听
   * @param {MouseEvent} event - 起始鼠标事件
   * @param {HTMLElement} row - 待调整行
   */
  function begin(event, row) {
    const rowId = resolveRowKey(row);

    if (!rowId) return;

    stop(false);

    const startY = event.clientY;

    const minHeight = minimumRowHeight(tableElRef.value);

    const startHeight = Math.max(minHeight, row.offsetHeight);

    pending = {
      rowId,
      height: startHeight,
      row,
      originalHeights: captureInlineHeights(rowId),
    };

    document.documentElement.classList.add(CLS_RESIZING_ROW);

    tableElRef.value
      ?.querySelector(`.${CLS_ROW_GUIDE}`)
      ?.classList.add(`${CLS_ROW_GUIDE}-active`);

    placeRowGuide(tableElRef.value, row, startHeight);

    /**
     * 按鼠标位移计算行高，并在动画帧中同步行节点和辅助线
     * @param {MouseEvent} moveEvent - 拖拽移动事件
     */
    const move = (moveEvent) => {
      const height = Math.max(
        minHeight,
        Math.round(startHeight + moveEvent.clientY - startY),
      );

      pending = { ...pending, height };

      if (rafId) return;

      rafId = requestAnimationFrame(() => {
        rafId = 0;

        if (!pending) return;

        paint(pending.rowId, pending.height);
        placeRowGuide(tableElRef.value, pending.row, pending.height);
      });
    };

    /**
     * 提交行高并结束当前鼠标拖拽
     */
    const up = () => {
      stop(true);
    };

    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    listeners = { move, up };
  }

  /**
   * 未拖拽时更新鼠标命中的行底边提示
   * @param {MouseEvent} event - 鼠标移动事件
   */
  function onHover(event) {
    if (listeners) return;

    markEdge(edgeRow(event));
  }

  /**
   * 在左键命中行底边时阻止普通行交互并开始调整行高
   * @param {MouseEvent} event - 鼠标按下事件
   */
  function onDown(event) {
    const row = edgeRow(event);

    if (!row || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();
    begin(event, row);
  }

  /**
   * 双击行底边时清除自定义行高缓存与内联高度
   * @param {MouseEvent} event - 双击事件
   */
  function onDblClick(event) {
    const row = edgeRow(event);

    const rowId = resolveRowKey(row);

    if (!rowId || heights.value[rowId] == null) return;

    event.preventDefault();
    event.stopPropagation();

    const next = { ...heights.value };

    delete next[rowId];
    heights.value = next;
    rowsByKey(tableElRef.value, rowId).forEach((node) => {
      node.style.height = '';
    });
  }

  /**
   * 单纯滚动时收起行高辅助线；拖拽过程中保留
   */
  function onScroll() {
    if (listeners) return;

    clearEdge();
  }

  /**
   * 从旧表体解绑监听，并为新表体注册行高交互监听
   * @param {HTMLElement|null} el - 新表体容器
   * @param {HTMLElement|null} prev - 旧表体容器
   */
  function bindWrapper(el, prev) {
    if (prev) {
      prev.removeEventListener('mousemove', onHover);
      prev.removeEventListener('mouseleave', clearEdge);
      prev.removeEventListener('scroll', onScroll);
      prev.removeEventListener('mousedown', onDown, true);
      prev.removeEventListener('dblclick', onDblClick, true);
    }

    if (!el) return;

    el.addEventListener('mousemove', onHover);
    el.addEventListener('mouseleave', clearEdge);
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('mousedown', onDown, true);
    el.addEventListener('dblclick', onDblClick, true);
  }

  // --- 侦听 ---
  watch(
    () => (props?.rowResize ? bodyWrapperRef.value : null),
    (el, prev) => {
      // 关闭开关表示结束本次调整，保留当前预览高度
      const commitPreview = !props?.rowResize && Boolean(prev);

      if (!el) stop(commitPreview);

      bindWrapper(el, prev);
    },
    { immediate: true },
  );

  // --- 生命周期 ---
  onBeforeUnmount(() => {
    stop(false);
    bindWrapper(null, bodyWrapperRef.value);
  });

  return { heights };
}
