import { watch } from 'vue';
import {
  sortableModule,
  loadSortable,
  getRowKey,
  getTbody,
} from '../utils/drag-dom';

/**
 * 管理行拖拽会话，通过数据重排而非 Sortable DOM 重排提交变更
 * @param {object} options - 属性、事件、包装引用与行重排能力
 * @returns {{
 *   init: () => void,
 *   destroy: () => void
 * }} 行拖拽初始化与销毁接口
 */
export function useRowDrag(options) {
  const { props, emit, wrapperRef, reorderRows } = options;

  const session = {
    sortable: null,
    token: 0,
    fromKey: null,
    toKey: null,
    insertAfter: false,
  };

  // --- 方法 ---
  /**
   * 为主表体创建拖拽实例，记录目标后交由数据重排函数提交
   * @param {HTMLElement} tbody - 主表体节点
   * @returns {import('sortablejs').default|null} Sortable 实例，节点缺失时返回 null
   */
  function createRowSortable(tbody) {
    if (!tbody) return null;

    const { onEnd, onMove, onStart, ...sortableRest } =
      props.sortableOptions || {};

    return sortableModule.ctor.create(tbody, {
      animation: 0,
      handle: '.clarity-xtable--drag-handle',
      draggable: 'tr.clarity-xtable--row',
      ghostClass: 'clarity-xtable--row-ghost',
      chosenClass: 'clarity-xtable--row-chosen',
      dragClass: 'clarity-xtable--row-drag',
      ...sortableRest,
      /**
       * 保存起始行标识并重置落点
       * @param {import('sortablejs').SortableEvent} evt - Sortable 起始事件
       */
      onStart(evt) {
        session.fromKey = getRowKey(evt.item);
        session.toKey = null;
        session.insertAfter = false;
      },
      /**
       * 保存目标行与插入方向，阻止 Sortable 改动 DOM 顺序
       * @param {import('sortablejs').MoveEvent} evt - Sortable 移动事件
       * @returns {boolean} 始终返回 false 以阻止 DOM 重排
       */
      onMove(evt) {
        const targetKey = getRowKey(evt.related);

        if (targetKey && targetKey !== session.fromKey) {
          session.toKey = targetKey;
          session.insertAfter = !!evt.willInsertAfter;
        }

        return false;
      },
      /**
       * 清空行拖拽会话，提交有效落点并派发行重排事件
       */
      onEnd() {
        const { fromKey, toKey } = session;

        const placeAfter = session.insertAfter;

        session.fromKey = null;
        session.toKey = null;
        session.insertAfter = false;

        if (!fromKey || !toKey || fromKey === toKey) return;

        reorderRows?.(fromKey, toKey, placeAfter);

        emit('row-drag-sort', fromKey, toKey, placeAfter);
      },
    });
  }

  /**
   * 加载 Sortable 后绑定当前表体，忽略失效初始化并替换旧实例
   * @returns {Promise<void>} 行拖拽初始化任务
   */
  async function initRowDrag() {
    const token = session.token + 1;

    session.token = token;

    await loadSortable();

    if (!Object.is(token, session.token)) return;

    const tbody = getTbody(wrapperRef);

    if (!tbody) return;

    if (session.sortable) {
      if (session.sortable.el === tbody) return;

      session.sortable.destroy();
    }

    session.sortable = createRowSortable(tbody);
  }

  /**
   * 使在途初始化失效并销毁行拖拽实例
   */
  function destroyRowDrag() {
    session.token += 1;

    if (session.sortable) {
      session.sortable.destroy();
      session.sortable = null;
    }
  }

  // --- 侦听 ---
  watch(
    () => props.rowDrag,
    (val) => {
      if (val) {
        initRowDrag();
      } else {
        destroyRowDrag();
      }
    },
  );

  return { init: initRowDrag, destroy: destroyRowDrag };
}
