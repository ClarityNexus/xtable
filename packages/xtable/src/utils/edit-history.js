import { getRowId } from './row';

/**
 * 深度遍历行树，按规范化后的行标识查找编辑目标
 * @param {Array<object>} nodes - 根行列表
 * @param {string|number} id - 目标行标识
 * @param {string} childrenKey - 子行字段名
 * @param {string|((row: object) => string|number)} rowKey - 行标识字段或读取函数
 * @returns {object|null} 匹配的行，未找到时返回 null
 */
export function findRowById(nodes, id, childrenKey, rowKey) {
  const stack = Array.isArray(nodes) ? nodes.slice() : [];

  while (stack.length) {
    const node = stack.pop();

    if (node && getRowId(node, rowKey) === String(id)) return node;

    const children = node?.[childrenKey];

    if (Array.isArray(children)) {
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]);
    }
  }

  return null;
}

/**
 * 管理单元格编辑的撤销、重做和同步批次，失败时回滚已写入的数据
 * @param {object} options - 行读取、字段替换和历史转移通知能力
 * @param {(id: string) => object|null|undefined} options.getRow - 按行标识读取当前行
 * @param {(row: object, prop: string, value: unknown) => object|null|undefined} options.replace - 替换行字段的值
 * @param {(kind: 'undo'|'redo', entry: object) => void} [options.onTransfer] - 撤销或重做完成后的通知函数
 * @returns {{
 *   push: (entry: object) => void,
 *   undo: () => boolean,
 *   redo: () => boolean,
 *   runBatch: (callback: () => unknown, structure?: { undo: () => void, redo: () => void }) => unknown
 * }} 历史入栈、撤销、重做和批次执行接口
 */
export function createEditHistory({ getRow, replace, onTransfer }) {
  const undoStack = [];

  const redoStack = [];

  let lock = false;

  let batch = null;

  /**
   * 按相反顺序恢复变更前的值，跳过已不存在的行
   * @param {Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>} entries - 待回滚的字段变更，值由业务数据决定
   */
  function restore(entries) {
    entries
      .slice()
      .reverse()
      .forEach((entry) => {
        const row = getRow(entry.id);

        if (row && !Object.is(row[entry.prop], entry.prev))
          replace(row, entry.prop, entry.prev);
      });
  }

  /**
   * 将变更加入当前批次或撤销栈；重放期间不记录历史
   * @param {{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }|Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>|{
   *   entries: Array<{
   *     id: string,
   *     prop: string,
   *     prev: *,
   *     next: *
   *   }>,
   *   structure: {
   *     undo: () => void,
   *     redo: () => void
   *   }
   * }} entry - 单条变更、变更批次或结构变更记录，值由业务数据决定
   * @returns {boolean} 是否实际加入撤销栈并清空重做栈
   */
  function push(entry) {
    if (lock || !entry) return false;

    if (batch) {
      batch.push(entry);

      return false;
    }

    undoStack.push(entry);
    redoStack.length = 0;

    return true;
  }

  /**
   * 重放字段和可选结构变更，写入未被接受时恢复数据并抛出错误
   * @param {Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>} entries - 字段变更记录，值由业务数据决定
   * @param {{
   *   undo: () => void,
   *   redo: () => void
   * }|undefined} structure - 可选的结构撤销与重做能力
   * @param {string} field - 读取记录中的 prev 或 next 值
   * @returns {Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>} 本次实际写入的字段变更，值由业务数据决定
   */
  function replay(entries, structure, field) {
    const changes = [];

    let structureApplied = false;

    try {
      if (structure && field === 'next') {
        structure.redo();
        structureApplied = true;
      }

      if (entries.some((item) => !getRow(item.id)))
        throw new Error('Edit history row is missing');

      const ordered = field === 'prev' ? entries.slice().reverse() : entries;

      ordered.forEach((item) => {
        const row = getRow(item.id);

        const previous = row[item.prop];

        changes.push({
          id: item.id,
          prop: item.prop,
          prev: previous,
          next: item[field],
        });

        replace(row, item.prop, item[field]);
        if (!Object.is(getRow(item.id)?.[item.prop], item[field]))
          throw new Error('Edit history write was not accepted');
      });

      if (structure && field === 'prev') structure.undo();
    } catch (error) {
      restore(changes);

      if (structureApplied) structure.undo();

      throw error;
    }

    return changes;
  }

  /**
   * 重放来源栈顶部记录并转移到目标栈，成功后发送变更通知
   * @param {Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }|Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>|{
   *   entries: Array<{
   *     id: string,
   *     prop: string,
   *     prev: *,
   *     next: *
   *   }>,
   *   structure: {
   *     undo: () => void,
   *     redo: () => void
   *   }
   * }>} from - 来源历史栈，字段值由业务数据源决定
   * @param {Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }|Array<{
   *   id: string,
   *   prop: string,
   *   prev: *,
   *   next: *
   * }>|{
   *   entries: Array<{
   *     id: string,
   *     prop: string,
   *     prev: *,
   *     next: *
   *   }>,
   *   structure: {
   *     undo: () => void,
   *     redo: () => void
   *   }
   * }>} to - 目标历史栈，字段值由业务数据源决定
   * @param {string} field - 重放 prev 或 next 值
   * @returns {boolean} 是否成功转移历史记录
   */
  function transfer(from, to, field) {
    const entry = from[from.length - 1];

    if (!entry || batch || lock) return false;

    const { structure } = entry;

    let entries = Array.isArray(entry) ? entry : [entry];

    if (structure) entries = entry.entries;

    if (
      (field === 'prev' || !structure) &&
      entries.some((item) => !getRow(item.id))
    )
      return false;

    let changes;

    lock = true;

    try {
      changes = replay(entries, structure, field);
    } finally {
      lock = false;
    }

    from.pop();
    to.push(entry);

    onTransfer?.({
      operation: field === 'prev' ? 'undo' : 'redo',
      changedCells: changes.map(({ id, prop, prev, next }) => ({
        id,
        prop,
        previousValue: prev,
        value: next,
        row: getRow(id),
      })),
    });

    return true;
  }

  /**
   * 撤销最近一次编辑或编辑批次
   * @returns {boolean} 是否成功撤销
   */
  function undo() {
    return transfer(undoStack, redoStack, 'prev');
  }

  /**
   * 重做最近一次已撤销的编辑或编辑批次
   * @returns {boolean} 是否成功重做
   */
  function redo() {
    return transfer(redoStack, undoStack, 'next');
  }

  let history;

  /**
   * 执行同步编辑批次并保留回调返回类型
   * @param {() => unknown} callback - 无参数同步编辑回调，不允许返回 Promise
   * @param {{
   *   undo: () => void,
   *   redo: () => void
   * }} [structure] - 可选的结构撤销与重做能力
   * @returns {*} 执行结果，由编辑回调决定
   */
  function runBatch(callback, structure) {
    if (batch || lock) throw new Error('Nested edit batches are not supported');

    const entries = [];

    batch = entries;

    try {
      const result = callback();

      if (result?.then) throw new TypeError('Edit batches must be synchronous');

      batch = null;

      if (entries.length || structure)
        history.push(structure ? { entries, structure } : entries);

      return result;
    } catch (error) {
      lock = true;

      try {
        restore(entries);

        structure?.undo();
      } finally {
        lock = false;
      }

      throw error;
    } finally {
      batch = null;
    }
  }

  history = { push, undo, redo, runBatch };

  return history;
}
