import { createEditHistory, findRowById } from '../utils/edit-history';

/**
 * 统一单元格 / 整表撤销重做栈，封装 createEditHistory 的 push 包装与表快照转移
 * @param {object} options - 数据源与差异回调
 * @param {object} options.props - 表格属性（rowKey）
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发
 * @param {{ data: Array<object>, total: number }} options.dataSource - 浅响应数据源
 * @param {import('vue').ComputedRef<string>} options.childrenKey - 子节点字段
 * @param {(row: object) => void} options.setDifferenceSource - 登记差异行
 * @param {(val: { data?: Array<object>, total?: number }) => void} options.setDataSource - 替换数据源
 * @param {(
 *   row: object|null|undefined,
 *   prop: string,
 *   value: unknown,
 *   options?: { deferIdentity?: boolean }
 * ) => object|null|undefined} options.replaceRowValue - 单元格写入（可循环引用，须先于本工厂赋值）
 * @returns {{
 *   history: ReturnType<typeof createEditHistory>,
 *   pushTableSnapshot: () => void,
 *   undoEdit: () => boolean,
 *   redoEdit: () => boolean
 * }} 编辑历史实例与统一 undo/redo 操作
 */
export function createTableHistoryStacks({
  props,
  emit,
  dataSource,
  childrenKey,
  setDifferenceSource,
  setDataSource,
  replaceRowValue,
}) {
  const actionUndo = [];

  const actionRedo = [];

  const tableUndo = [];

  const tableRedo = [];

  const history = createEditHistory({
    /**
     * 按稳定标识查找当前数据树中的编辑行
     * @param {string} id - 行标识
     * @returns {object|null} 匹配行，缺失时为 null
     */
    getRow: (id) =>
      findRowById(dataSource.data, id, childrenKey.value, props.rowKey),
    replace: (...args) => replaceRowValue(...args),
    /**
     * 同步统一撤销重做栈、差异记录与历史变更事件
     * @param {{
     *   operation: 'undo'|'redo',
     *   changedCells: Array<{
     *     id: string,
     *     prop: string,
     *     previousValue: *,
     *     value: *,
     *     row: object|null
     *   }>
     * }} change - 历史转移方向与已变更单元格
     */
    onTransfer: (change) => {
      const from = change.operation === 'undo' ? actionUndo : actionRedo;

      const to = change.operation === 'undo' ? actionRedo : actionUndo;

      to.push(from.pop());

      const rows = new Set(
        change.changedCells.map((cell) => cell.row).filter(Boolean),
      );

      rows.forEach(setDifferenceSource);

      emit('data-change', dataSource.data);
      emit('edit-history-change', change);
    },
  });

  const pushCell = history.push.bind(history);

  /**
   * 将成功入栈的单元格历史纳入统一操作栈，并清空重做分支
   * @param {*} entry - 单条变更、变更批次或结构变更记录
   */
  history.push = (entry) => {
    if (!pushCell(entry)) return;

    actionUndo.push('cell');
    actionRedo.length = 0;
    tableRedo.length = 0;
  };

  // --- 方法 ---
  /**
   * 递归复制树行与子节点数组，保留其他字段值引用
   * @param {Array<object>} rows - 待复制行数组
   * @returns {Array<object>} 用于整表历史的结构快照
   */
  function cloneRows(rows) {
    return (rows || []).map((row) => {
      const copy = { ...row };

      const key = childrenKey.value;

      if (Array.isArray(row[key])) copy[key] = cloneRows(row[key]);

      return copy;
    });
  }

  /**
   * 保存整表结构和总数快照，并登记统一撤销操作
   */
  function pushTableSnapshot() {
    tableUndo.push({
      data: cloneRows(dataSource.data),
      total: dataSource.total,
    });
    actionUndo.push('table');
    actionRedo.length = 0;
    tableRedo.length = 0;
  }

  /**
   * 在整表撤销与重做栈之间转移快照并派发历史变更事件
   * @param {'undo'|'redo'} operation - 历史操作方向
   * @returns {boolean} 成功完成快照转移时返回 true
   */
  function transferTable(operation) {
    const undo = operation === 'undo';

    const from = undo ? tableUndo : tableRedo;

    const to = undo ? tableRedo : tableUndo;

    const previous = {
      data: cloneRows(dataSource.data),
      total: dataSource.total,
    };

    const snapshot = from[from.length - 1];

    setDataSource(snapshot);
    from.pop();
    to.push(previous);
    (undo ? actionUndo : actionRedo).pop();
    (undo ? actionRedo : actionUndo).push('table');

    emit('edit-history-change', {
      operation,
      changedCells: [],
      table: {
        previous: { data: cloneRows(previous.data), total: previous.total },
        current: { data: cloneRows(dataSource.data), total: dataSource.total },
      },
    });

    return true;
  }

  /**
   * 按统一操作栈撤销最近的单元格批次或整表变更
   * @returns {boolean} 是否完成撤销
   */
  function undoEdit() {
    const kind = actionUndo[actionUndo.length - 1];

    if (!kind) return false;

    if (kind === 'cell') return history.undo();

    return transferTable('undo');
  }

  /**
   * 按统一操作栈重做最近撤销的单元格批次或整表变更
   * @returns {boolean} 是否完成重做
   */
  function redoEdit() {
    const kind = actionRedo[actionRedo.length - 1];

    if (!kind) return false;

    if (kind === 'cell') return history.redo();

    return transferTable('redo');
  }

  return {
    history,
    pushTableSnapshot,
    undoEdit,
    redoEdit,
  };
}
