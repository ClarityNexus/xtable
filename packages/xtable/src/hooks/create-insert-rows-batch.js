import { getNestedValue, getRowId } from '../utils/row';

/**
 * 创建同步追加行事务：校验本地平表约束、写入历史结构并支持 undo/redo
 * @param {object} options - 数据源与历史依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {{ data: Array<object>, total: number }} options.dataSource - 浅响应数据源
 * @param {import('vue').ComputedRef<string>} options.childrenKey - 子节点字段
 * @param {import('vue').ComputedRef<string>} options.hasChildrenKey - hasChildren 字段
 * @param {import('vue').ShallowRef<Map<string, object>>} options.comparisonRowMap - 比较快照
 * @param {import('vue').Ref<Array<object>>} options.differenceSource - 差异行列表
 * @param {() => boolean|*} options.overlayActive - 覆盖层是否激活
 * @param {(rows: Array<object>) => Array<object>} options.initRowData - 行预处理
 * @param {(rows: Array<object>) => void} options.insertComparisonSource - 登记比较快照
 * @param {{ runBatch: Function }} options.history - 编辑历史（含结构 undo/redo）
 * @param {{ get: () => boolean, set: (v: boolean) => void }} options.insertLock - 嵌套事务锁
 * @returns {(rows: Array<object>, callback: (data: Array<object>) => unknown) => unknown} 同步追加行事务执行函数
 */
export function createInsertRowsBatch({
  props,
  dataSource,
  childrenKey,
  hasChildrenKey,
  comparisonRowMap,
  differenceSource,
  overlayActive,
  initRowData,
  insertComparisonSource,
  history,
  insertLock,
}) {
  // --- 方法 ---
  /**
   * 验证批量插入仅用于可写本地平表，且新增行具有唯一稳定标识
   * @param {Array<object>} rows - 待插入行
   * @throws {Error} 数据源、行结构或行标识不满足事务约束时抛出
   */
  function assertInsertRows(rows) {
    if (!Array.isArray(rows) || !rows.length)
      throw new TypeError('Row insertion requires new rows');

    if (
      props.lazy ||
      props.treeIndex ||
      dataSource.data.some(
        (row) => row[childrenKey.value]?.length || row[hasChildrenKey.value],
      ) ||
      props.request ||
      props.remote ||
      props.readonly ||
      overlayActive()
    )
      throw new Error(
        'Row insertion requires a writable local flat data source',
      );

    /**
     * 按配置读取行的业务标识，不生成内部标识
     * @param {object} row - 目标行
     * @returns {*} 配置字段或回调给出的行标识
     */
    const keyOf = (row) =>
      typeof props.rowKey === 'function'
        ? props.rowKey(row)
        : getNestedValue(row, String(props.rowKey));

    const keys = new Set(dataSource.data.map((row) => String(keyOf(row))));

    rows.forEach((row) => {
      const key = row && keyOf(row);

      if (
        !row ||
        typeof row !== 'object' ||
        key == null ||
        key === '' ||
        (typeof key === 'number' && !Number.isFinite(key)) ||
        !['string', 'number'].includes(typeof key) ||
        keys.has(String(key))
      )
        throw new Error('Inserted rows require unique stable row keys');

      if (row[childrenKey.value]?.length || row[hasChildrenKey.value])
        throw new Error('Row insertion requires flat rows');

      keys.add(String(key));
    });
  }

  /**
   * 执行同步追加行事务并保留回调返回类型
   * @param {Array<object>} rows - 待追加行
   * @param {(data: Array<object>) => unknown} callback - 同步回调
   * @returns {*} 执行结果，由追加行回调决定
   */
  return function runInsertRowsBatch(rows, callback) {
    if (insertLock.get())
      throw new Error('Nested row insertion transactions are not supported');

    assertInsertRows(rows);

    const previous = dataSource.data.slice();

    const previousTotal = dataSource.total;

    const comparison = new Map(comparisonRowMap.value);

    const differences = differenceSource.value.slice();

    let appended = initRowData(rows.map((row) => ({ ...row })));

    const ids = appended.map((row) => getRowId(row, props.rowKey));

    let present = false;

    const structure = {
      /**
       * 确认原数据结构未变化后重新追加事务行
       * @throws {Error} 数据结构已变化时抛出
       */
      redo() {
        const current = dataSource.data;

        if (
          current.length !== previous.length ||
          current.some(
            (row, index) =>
              getRowId(row, props.rowKey) !==
              getRowId(previous[index], props.rowKey),
          )
        )
          throw new Error('Row insertion history structure has changed');

        dataSource.data = [...current, ...appended];
        dataSource.total = previousTotal + appended.length;
        present = true;
      },
      /**
       * 移除事务追加行，并恢复总数、比较快照与差异记录
       * @throws {Error} 追加行位置或标识已变化时抛出
       */
      undo() {
        if (!present) return;

        const current = dataSource.data;

        if (
          current.length !== previous.length + ids.length ||
          ids.some(
            (id, index) =>
              getRowId(current[previous.length + index], props.rowKey) !== id,
          )
        )
          throw new Error('Row insertion history structure has changed');

        appended = current.slice(previous.length);
        dataSource.data = current.slice(0, previous.length);
        dataSource.total = previousTotal;
        comparisonRowMap.value = new Map(comparison);
        differenceSource.value = differences.slice();
        present = false;
      },
    };

    try {
      insertLock.set(true);

      return history.runBatch(() => {
        structure.redo();
        insertComparisonSource(appended);

        const result = callback(dataSource.data);

        if (result?.then)
          throw new TypeError('Row insertion transactions must be synchronous');

        if (result === false)
          throw new Error('Row insertion transaction was not committed');

        return result;
      }, structure);
    } catch (error) {
      dataSource.data = previous;
      dataSource.total = previousTotal;
      comparisonRowMap.value = new Map(comparison);
      differenceSource.value = differences.slice();

      throw error;
    } finally {
      insertLock.set(false);
    }
  };
}
