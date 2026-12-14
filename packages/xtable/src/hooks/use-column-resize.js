import { unref, watch, onScopeDispose, nextTick } from 'vue';
import { onAppStateChange } from '@claritynexus/shared';
import { getColumnByKey } from '../utils/column-tree';
import { clampWidth, resolveColumnWidthBounds } from '../utils/column-width';
import { resolveColumnKey } from '../utils/cell';
import {
  ATTR_COL_KEY,
  ATTR_RESIZABLE,
  CLS_COL_GUIDE,
  CLS_RESIZING_COL,
  applyColumnWidth,
  createResizeCtx,
  getColumnNodes,
  placeColumnGuide,
  restoreColumnSnapshots,
} from '../utils/column-resize-dom';

/**
 * 计算松开鼠标时的受约束列宽，提交调整并报告超出边界的原始宽度
 * @param {object} options - 拖拽状态、松开事件与列宽提交能力
 * @param {{startX: number, startW: number, col: object, thEl: HTMLElement, liveCols: Array<HTMLElement>, columnMin: number, columnMax: number, snapshots: Array<{node: HTMLElement, width: string}>}} options.ctx - 起始坐标、列配置、列宽边界及节点快照，列配置保留扩展字段
 * @param {MouseEvent} options.upEvt - 鼠标松开事件
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {(newWidth: number, oldWidth: number, column: object, event: MouseEvent) => void} options.onHeaderDragend - 列宽提交处理函数
 * @param {(column: object, width: number) => void} options.onResizeWidth - 列宽预览更新函数
 */
function commitFinalWidth({
  ctx,
  upEvt,
  props,
  emit,
  onHeaderDragend,
  onResizeWidth,
}) {
  const targetWidth = ctx.startW + upEvt.clientX - ctx.startX;

  const { columnMin, columnMax } = ctx;

  const clamped = clampWidth(targetWidth, columnMin, columnMax);

  const newWidth = Math.round(clamped);

  if (!onResizeWidth) applyColumnWidth(ctx.liveCols, newWidth);

  ctx.snapshots = [];

  if (targetWidth !== clamped) {
    emit('unstable-column-resize', targetWidth, newWidth, ctx.col, (key) => {
      return getColumnByKey(props.columns, key)?.width;
    });
  }

  onHeaderDragend?.(newWidth, ctx.startW, ctx.col, upEvt);
}

/**
 * 管理列宽拖拽预览、提交与取消，并显示表头悬停边缘引导线
 * @param {object} options - 表格属性、DOM 引用及宽度事件能力
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点引用
 * @param {import('vue').Ref<HTMLElement|null>} options.headerRef - 表头节点引用
 * @param {(newWidth: number, oldWidth: number, column: object, event: MouseEvent) => void} options.onHeaderDragend - 列宽提交处理函数
 * @param {(column: object, width: number) => void} options.onResizeWidth - 列宽预览更新函数
 * @param {(key: string) => number} options.getMinimumWidth - 内容与配置下限查询函数
 * @returns {{onResizeStart: (payload: { event: MouseEvent, column: object, thEl: HTMLElement }) => void}} 列宽拖拽开始接口
 */
export function useColumnResize({
  props,
  emit,
  tableElRef,
  headerRef,
  onHeaderDragend,
  onResizeWidth,
  getMinimumWidth,
}) {
  let rafId = 0;

  let pendingWidth = null;

  let activeListeners = null;

  let boundHeaderEl = null;

  let boundTableEl = null;

  let ctx = createResizeCtx();

  // --- 方法 ---
  /**
   * 合并列宽预览到下一动画帧，并在布局更新后移动引导线与数值提示
   * @param {number} width - 待显示的列宽
   */
  function schedulePaint(width) {
    pendingWidth = width;
    if (rafId) return;

    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (pendingWidth == null) return;

      if (onResizeWidth)
        onResizeWidth(resolveColumnKey(ctx.thEl), pendingWidth);
      else applyColumnWidth(ctx.liveCols, pendingWidth);

      const paintedWidth = pendingWidth;

      nextTick(() => {
        placeColumnGuide(unref(tableElRef), ctx.thEl, paintedWidth);
      });

      pendingWidth = null;
    });
  }

  /**
   * 移除拖拽监听器与提示，按开关提交宽度或恢复原始样式
   * @param {boolean} commit - 是否提交本次调整
   * @param {MouseEvent|null} upEvt - 提交时的鼠标松开事件
   */
  function stopResize(commit, upEvt) {
    cancelAnimationFrame(rafId);
    rafId = 0;
    pendingWidth = null;

    if (activeListeners) {
      document.removeEventListener('mousemove', activeListeners.onMove);
      document.removeEventListener('mouseup', activeListeners.onUp);
      activeListeners = null;
    }

    document.documentElement.classList.remove(CLS_RESIZING_COL);

    const root = unref(tableElRef);

    root
      ?.querySelector(`.${CLS_COL_GUIDE}`)
      ?.classList.remove(`${CLS_COL_GUIDE}-active`, `${CLS_COL_GUIDE}-hover`);

    if (commit && ctx.col && upEvt) {
      commitFinalWidth({
        ctx,
        upEvt,
        props,
        emit,
        onHeaderDragend,
        onResizeWidth,
      });
    } else {
      restoreColumnSnapshots(ctx.snapshots);
      ctx.snapshots = [];
    }

    onResizeWidth?.(null);

    ctx = createResizeCtx();
  }

  /**
   * 保存初始列宽和节点快照，绑定鼠标移动与松开监听器启动拖拽
   * @param {MouseEvent} evt - 鼠标按下事件
   * @param {object} col - 待调整列配置
   * @param {HTMLElement} thEl - 表头单元格元素
   */
  function onResizeStart(evt, col, thEl) {
    if (activeListeners) stopResize(false, null);

    evt.preventDefault();

    const root = unref(tableElRef);

    const columnKey = resolveColumnKey(thEl);

    const liveCols = getColumnNodes(root, columnKey);

    const { min: columnMin, max: columnMax } = resolveColumnWidthBounds(col, {
      measuredWidth: getMinimumWidth?.(columnKey) || 0,
    });

    ctx = {
      startX: evt.clientX,
      startW: thEl.offsetWidth,
      col,
      thEl,
      liveCols,
      columnMin,
      columnMax,
      snapshots: liveCols.map((node) => ({
        node,
        width: node.style.width,
      })),
    };

    root
      ?.querySelector(`.${CLS_COL_GUIDE}`)
      ?.classList.add(`${CLS_COL_GUIDE}-active`);
    document.documentElement.classList.add(CLS_RESIZING_COL);
    schedulePaint(ctx.startW);

    /**
     * 根据鼠标横向位移计算受约束的预览列宽
     * @param {MouseEvent} moveEvt - 鼠标移动事件
     */
    const onMove = (moveEvt) => {
      const rawWidth = ctx.startW + moveEvt.clientX - ctx.startX;

      schedulePaint(Math.round(clampWidth(rawWidth, columnMin, columnMax)));
    };

    /**
     * 松开鼠标后结束拖拽并提交列宽
     * @param {MouseEvent} upEvt - 鼠标松开事件
     */
    const onUp = (upEvt) => {
      stopResize(true, upEvt);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    activeListeners = { onMove, onUp };
  }

  /**
   * 清除列宽引导线的悬停状态和关联列标识
   */
  function clearEdge() {
    const guide = unref(tableElRef)?.querySelector(`.${CLS_COL_GUIDE}`);

    if (guide) {
      guide.classList.remove(`${CLS_COL_GUIDE}-hover`);
      delete guide.dataset.edgeCol;
    }
  }

  /**
   * 将引导线定位到目标表头右边缘，空目标时清除悬停状态
   * @param {HTMLElement|null} th - 目标表头单元格
   */
  function markEdge(th) {
    if (!th) {
      clearEdge();

      return;
    }

    const root = unref(tableElRef);

    const guide = root?.querySelector(`.${CLS_COL_GUIDE}`);

    const key = resolveColumnKey(th);

    if (!guide || guide.dataset.edgeCol === key) return;

    clearEdge();
    guide.dataset.edgeCol = key;
    guide.classList.add(`${CLS_COL_GUIDE}-hover`);

    placeColumnGuide(root, th, th.offsetWidth);
  }

  /**
   * 非拖拽状态下检查悬停调整手柄，标记允许调整的列边缘
   * @param {MouseEvent} event - 表头鼠标移动事件
   */
  function onHover(event) {
    if (activeListeners) return;

    const handle = event.target?.closest?.(
      '.clarity-xtable--column-resize-handle',
    );

    const th = handle ? handle.closest(`th[${ATTR_COL_KEY}]`) : null;

    markEdge(th?.getAttribute(ATTR_RESIZABLE) !== 'false' ? th : null);
  }

  /**
   * 切换表头与表格悬停监听器，解除旧元素绑定
   * @param {HTMLElement|null} el - 新表头元素，null 表示解除绑定
   */
  function bindHeaderEvents(el) {
    if (boundHeaderEl) {
      boundHeaderEl.removeEventListener('mousemove', onHover);
      boundHeaderEl.removeEventListener('mouseleave', clearEdge);
    }

    if (boundTableEl) boundTableEl.removeEventListener('mouseleave', clearEdge);

    if (el) {
      el.addEventListener('mousemove', onHover);
      el.addEventListener('mouseleave', clearEdge);

      boundHeaderEl = el;

      const tableEl = unref(tableElRef);

      if (tableEl) {
        tableEl.addEventListener('mouseleave', clearEdge);
        boundTableEl = tableEl;
      }
    } else {
      boundHeaderEl = null;
      boundTableEl = null;
    }
  }

  // --- 侦听 ---
  watch(headerRef, (el) => bindHeaderEvents(el), { immediate: true });

  onAppStateChange((state) => {
    if (state === 'afterhidden') stopResize(false, null);
  });

  // --- 生命周期 ---
  onScopeDispose(() => {
    cancelAnimationFrame(rafId);
    stopResize(false, null);
    bindHeaderEvents(null);
  });

  return { onResizeStart };
}
