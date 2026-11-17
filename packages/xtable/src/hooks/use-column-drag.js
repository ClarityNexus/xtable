import { watch } from 'vue';
import { resolveColumnIndex } from '../utils/column-tree';
import { resolveColumnKey } from '../utils/cell';
import {
  sortableModule,
  loadSortable,
  columnTreeKeys,
  columnRule,
  getHeaderRows,
} from '../utils/drag-dom';

/**
 * 管理多级表头列拖拽、列树背景提示及数据层列重排
 * @param {object} options - 属性、事件、包装引用、列配置与重排能力
 * @returns {{
 *   init: () => void,
 *   destroy: () => void
 * }} 列拖拽初始化与销毁接口
 */
export function useColumnDrag(options) {
  const { props, emit, wrapperRef, tableColumns, reorderColumns } = options;

  const session = {
    sortables: [],
    token: 0,
    draggingKey: null,
    columnIndex: null,
    draggingKeys: [],
    draggingKeySet: new Set(),
    prevTargetKey: null,
    insertAfter: false,
    styleEl: null,
    scope: '',
    scopeSeq: 0,
    draggingCss: '',
  };

  // --- 方法 ---
  /**
   * 懒创建并挂载当前表格专属的拖拽样式节点
   * @returns {HTMLStyleElement|null} 样式节点，包装节点缺失时返回 null
   */
  function ensureDragStyle() {
    const el = wrapperRef?.value;

    if (!el) return null;

    if (!session.styleEl) {
      session.styleEl = document.createElement('style');
      session.styleEl.setAttribute('data-clarity-xtable-col-drag', '');
    }

    if (session.styleEl.parentNode !== el) el.appendChild(session.styleEl);

    return session.styleEl;
  }

  /**
   * 同步被拖列与目标列树的背景提示规则
   */
  function syncDragStyle() {
    const styleEl = ensureDragStyle();

    if (!styleEl) return;

    let css = session.draggingCss;

    if (session.prevTargetKey) {
      css += columnRule(
        session.scope,
        columnTreeKeys(session.columnIndex, session.prevTargetKey),
        'var(--clarity-xtable-col-drop-bg)',
      );
    }

    styleEl.textContent = css;
  }

  /**
   * 移除拖拽作用域属性并清空动态样式与缓存
   */
  function clearDragStyle() {
    const el = wrapperRef?.value;

    if (el) el.removeAttribute('data-clarity-col-drag');

    if (session.styleEl) session.styleEl.textContent = '';

    session.scope = '';
    session.draggingCss = '';
  }

  /**
   * 清理列拖拽会话，并在数据重排成功后派发列拖拽事件
   */
  function finishColumnDrag() {
    const fromKey = session.draggingKey;

    const toKey = session.prevTargetKey;

    const placeAfter = session.insertAfter;

    const index = session.columnIndex;

    session.draggingKey = null;
    session.columnIndex = null;
    session.draggingKeys = [];
    session.draggingKeySet = new Set();
    session.prevTargetKey = null;
    session.insertAfter = false;

    clearDragStyle();

    if (!fromKey || !toKey || fromKey === toKey) return;

    const moved = reorderColumns?.(fromKey, toKey, placeAfter, index);

    if (moved) emit('column-drag-sort', fromKey, toKey);
  }

  /**
   * 为一层表头创建列拖拽实例，排除固定列、占位列及自身后代落点
   * @param {HTMLElement} tr - 表头行节点
   * @returns {import('sortablejs').default|null} Sortable 实例，节点缺失时返回 null
   */
  function createColumnSortable(tr) {
    if (!tr) return null;

    return sortableModule.ctor.create(tr, {
      animation: 0,
      group: 'clarity-xtable-columns',
      draggable: 'th.clarity-xtable--header-cell',
      handle: '.clarity-xtable--cell-content',
      filter:
        '.clarity-xtable--header-cell-fixed, .clarity-xtable--header-cell-spacer, .clarity-xtable--sort-icon',
      ghostClass: 'clarity-xtable--col-ghost',
      chosenClass: 'clarity-xtable--col-chosen',
      dragClass: 'clarity-xtable--col-drag',
      preventOnFilter: false,
      /**
       * 保存列树快照并创建本次拖拽的背景提示作用域
       * @param {import('sortablejs').SortableEvent} evt - Sortable 起始事件
       */
      onStart(evt) {
        const dragSnapshot = Array.from(tr.children).map((th) =>
          resolveColumnKey(th),
        );

        session.draggingKey = dragSnapshot[evt.oldIndex] ?? null;
        session.columnIndex = resolveColumnIndex(tableColumns?.value);
        session.draggingKeys = columnTreeKeys(
          session.columnIndex,
          session.draggingKey,
        );
        session.draggingKeySet = new Set(session.draggingKeys);
        session.scopeSeq += 1;
        session.scope = `c${session.scopeSeq}`;

        wrapperRef?.value?.setAttribute('data-clarity-col-drag', session.scope);

        session.prevTargetKey = null;
        session.insertAfter = false;
        session.draggingCss = columnRule(
          session.scope,
          session.draggingKeys,
          'var(--clarity-xtable-col-dragging-bg)',
        );

        syncDragStyle();
      },
      /**
       * 校验落点并更新目标列提示，始终禁止 Sortable 重排 DOM
       * @param {import('sortablejs').MoveEvent} evt - Sortable 移动事件
       * @returns {boolean} 始终返回 false
       */
      onMove(evt) {
        const { related } = evt;

        const isBlocked =
          !related ||
          related.classList?.contains('clarity-xtable--header-cell-fixed') ||
          related.classList?.contains('clarity-xtable--header-cell-spacer');

        const targetKey = isBlocked ? null : resolveColumnKey(related);

        const isInvalidTarget =
          !targetKey || session.draggingKeySet.has(targetKey);

        if (isInvalidTarget) {
          if (session.prevTargetKey) {
            session.prevTargetKey = null;
            session.insertAfter = false;
            syncDragStyle();
          }

          return false;
        }

        session.insertAfter = !!evt.willInsertAfter;

        if (targetKey === session.prevTargetKey) return false;

        session.prevTargetKey = targetKey;

        syncDragStyle();

        return false;
      },
      /**
       * 结束列拖拽并提交有效落点
       */
      onEnd() {
        finishColumnDrag();
      },
    });
  }

  /**
   * 使异步初始化失效，销毁表头拖拽实例并移除动态样式
   */
  function destroyColumnDrag() {
    session.token += 1;
    session.sortables.forEach((sortable) => sortable.destroy());
    session.sortables = [];
    clearDragStyle();

    if (session.styleEl) {
      session.styleEl.remove();
      session.styleEl = null;
    }
  }

  /**
   * 按需加载 Sortable 并为当前表头行集合重新绑定列拖拽
   * @returns {Promise<void>} 列拖拽初始化任务
   */
  async function initColumnDrag() {
    const token = session.token + 1;

    session.token = token;

    await loadSortable();

    if (!Object.is(token, session.token)) return;

    const trs = getHeaderRows(wrapperRef);

    if (trs.length === 0) return;

    const boundEls = new Set(session.sortables.map((sortable) => sortable.el));

    const currentEls = new Set(trs);

    const sameSet =
      boundEls.size === currentEls.size &&
      [...boundEls].every((el) => currentEls.has(el));

    if (sameSet) return;

    destroyColumnDrag();

    session.sortables = trs
      .map((tr) => createColumnSortable(tr))
      .filter(Boolean);
  }

  // --- 侦听 ---
  watch(
    () => props.columnDrag,
    (val) => {
      if (val) {
        initColumnDrag();
      } else {
        destroyColumnDrag();
      }
    },
  );

  return { init: initColumnDrag, destroy: destroyColumnDrag };
}
