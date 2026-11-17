/**
 * 将表格管线依赖整理为插件绑定上下文，连接数据、焦点、滚动与编辑能力
 * @param {object} deps - 表格状态、DOM 引用和业务操作依赖
 * @returns {{
 *   pipeline: object,
 *   emit: (event: string, ...args: Array<unknown>) => void,
 *   reportError: (error: unknown) => void,
 *   actions: Record<string, (ctx: object) => void|Promise<void>>,
 *   selectionBridge: {current: () => *},
 *   expose: (methodName: string, method: (...args: Array<*>) => *) => void,
 *   table: {
 *     props: Record<string, *>,
 *     tableColumns: import('vue').Ref<Array<object>>,
 *     dataSource: {
 *       data: Array<object>,
 *       total: number
 *     },
 *     filteredData: import('vue').Ref<Array<object>>,
 *     overlayResult: import('vue').Ref<*>,
 *     pagedData: import('vue').Ref<Array<object>>,
 *     childrenKey: import('vue').Ref<string>,
 *     pushTableSnapshot: () => void,
 *     setDataSource: (val: {
 *       data?: Array<object>,
 *       total?: number
 *     }) => void,
 *     host: object,
 *     tableElRef: import('vue').Ref<HTMLElement|null>,
 *     columns: import('vue').Ref<Array<object>>,
 *     allLeafColumns: import('vue').Ref<Array<object>>,
 *     scrollY: (rowIndex: number) => void,
 *     revealCell: (row: number, key: string) => void,
 *     activeRow: import('vue').Ref<number>,
 *     activeColumnKey: import('vue').Ref<string>,
 *     focusAt: (row: number, key: string) => void,
 *     replaceRowValue: (
 *       row: object|null|undefined,
 *       prop: string,
 *       value: unknown,
 *       options?: { deferIdentity?: boolean }
 *     ) => object|null|undefined,
 *     runEditBatch: (callback: () => unknown, structure?: {
 *       undo: () => void,
 *       redo: () => void
 *     }) => unknown,
 *     runInsertRowsBatch: (rows: Array<object>, callback: (data: Array<object>) => unknown) => unknown,
 *     getSourceRows: () => Array<object>,
 *     getViewState: () => {
 *       sorting: boolean,
 *       filtering: boolean,
 *       remote: boolean,
 *       overlay: boolean
 *     },
 *     onValuesChange: (value: unknown, field: string, context: {
 *       row: object,
 *       $index: number
 *     }) => void,
 *     emit: (event: string, ...args: Array<unknown>) => void,
 *     rowEpoch: import('vue').Ref<number>,
 *     scroll: {
 *       bodyWrapperRef: import('vue').Ref<HTMLElement|null>,
 *       isVirtualized: import('vue').Ref<boolean>,
 *       scrollY: (rowIndex: number) => void,
 *       isVirtualScrollX: import('vue').Ref<boolean>,
 *       startX: import('vue').Ref<number>,
 *       endX: import('vue').Ref<number>,
 *       getColumnLeft: (columnIndex: number) => number,
 *       onScroll: (position: {
 *         scrollTop: number,
 *         scrollLeft: number,
 *         scrollWidth: number,
 *         scrollHeight: number,
 *         clientWidth: number,
 *         clientHeight: number
 *       }) => void
 *     },
 *     locateNextError: () => void,
 *     undo: () => boolean,
 *     redo: () => boolean,
 *     actions: Record<string, (ctx: object) => void|Promise<void>>,
 *     frozenRowCount: import('vue').Ref<number>
 *   }
 * }} 插件绑定阶段使用的上下文及 table 能力集合
 */
export function createPluginBindContext(deps) {
  const {
    pipeline,
    pluginEmit,
    emit,
    actions,
    selectionBridge,
    host,
    props,
    tableColumns,
    dataSource,
    filteredData,
    overlayResult,
    pagedData,
    childrenKey,
    pushTableSnapshot,
    setDataSource,
    tableElRef,
    allLeafColumns,
    scrollY,
    cellNav,
    replaceRowValue,
    runEditBatch,
    runInsertRowsBatch,
    getViewState,
    onValuesChange,
    bodyWrapperRef,
    isVirtualized,
    isVirtualScrollX,
    startX,
    endX,
    getColumnLeft,
    onScroll,
    locateNextError,
    undo,
    redo,
    rowEpoch,
    frozenRowCount,
  } = deps;

  /**
   * 将插件异常转发为表格的 plugin-error 事件
   * @param {*} error - 插件上报的异常
   */
  function reportError(error) {
    emit('plugin-error', error);
  }

  return {
    pipeline,
    emit: pluginEmit,
    /**
     * 将插件异常转发为表格的 plugin-error 事件
     * @param {*} error - 插件上报的异常
     * @returns {*} 事件发送函数的返回值
     */
    reportError,
    actions,
    selectionBridge,
    /**
     * 注册插件公开方法，由 createPublicApi 汇集到表格实例
     * 非法或重复名称由宿主抛出错误
     * @param {string} methodName - 公开方法名称
     * @param {(...args: Array<*>) => *} method - 方法实现，参数与返回值遵循该实现
     */
    expose: host.expose,
    table: {
      props,
      tableColumns,
      dataSource,
      filteredData,
      overlayResult,
      pagedData,
      childrenKey,
      /**
       * 保存整表结构与总数快照并登记撤销操作
       */
      pushTableSnapshot,
      /**
       * 初始化并替换核心数据源，插入事务期间不允许调用
       * @param {{
       *   data?: Array<object>,
       *   total?: number
       * }} val - 数据源补丁，行字段由业务数据源决定
       * @param {Array<object>} [val.data] - 新源行列表
       * @param {number} [val.total] - 数据总数
       */
      setDataSource,
      host,
      tableElRef,
      columns: allLeafColumns,
      allLeafColumns,
      scrollY,
      /**
       * 显示目标单元格但不改变 DOM 焦点
       * @param {number} row - 展示行零基索引
       * @param {string} key - 列标识
       */
      revealCell: cellNav.revealAt,
      activeRow: cellNav.activeRow,
      activeColumnKey: cellNav.activeColumnKey,
      /**
       * 启用键盘导航时聚焦目标单元格
       * @param {number} row - 展示行零基索引
       * @param {string} key - 列标识
       */
      focusAt: cellNav.focusAt,
      /**
       * 不可变更新字段并登记原始快照和编辑历史
       * @param {object|null|undefined} row - 原行对象，空值原样返回
       * @param {string} prop - 目标字段
       * @param {*} value - 新字段值
       * @returns {object|null|undefined} 更新后的行对象，值未变化时返回原行，业务行字段保持开放
       */
      replaceRowValue,
      /**
       * 将同步编辑合并为一条历史，异常时回滚
       * @param {() => unknown} callback - 同步编辑回调，不允许返回 Promise
       * @param {{
       *   undo: () => void,
       *   redo: () => void
       * }} [structure] - 结构撤销和重做能力
       * @returns {*} 回调返回值
       */
      runEditBatch,
      /**
       * 在可写本地平表执行追加行与编辑事务，失败时回滚
       * @param {Array<object>} rows - 待追加行，需有唯一稳定行标识
       * @param {(data: Array<object>) => unknown} callback - 接收追加后源行列表的同步回调，不允许返回 Promise 或 false
       * @returns {*} 事务回调返回值
       */
      runInsertRowsBatch,
      /**
       * 读取当前核心数据源的行列表
       * 无参数
       * @returns {Array<object>} 当前数据源行列表
       */
      getSourceRows: () => dataSource.data,
      /**
       * 读取限制插件数据操作的视图状态
       * @returns {{
       *   sorting: boolean,
       *   filtering: boolean,
       *   remote: boolean,
       *   overlay: boolean
       * }} 排序、筛选、远程与覆盖层激活状态
       */
      getViewState,
      /**
       * 登记差异行并派发值变更通知，不执行字段写入
       * @param {*} value - 已提交字段值，保留编辑回调签名
       * @param {string} field - 已修改字段
       * @param {{
       *   row: object,
       *   $index: number
       * }} context - 编辑行上下文，行字段由业务数据源决定
       * @param {object} context.row - 已更新行对象
       * @param {number} context.$index - 展示行零基索引
       */
      onValuesChange,
      /**
       * 优先调用透传监听器，否则派发组件已声明的插件事件
       * @param {string} event - 事件名称
       * @param {...*} args - 按该事件契约排列的载荷参数
       */
      emit: pluginEmit,
      rowEpoch,
      scroll: {
        bodyWrapperRef,
        isVirtualized,
        scrollY,
        isVirtualScrollX,
        startX,
        endX,
        getColumnLeft,
        onScroll,
      },
      /**
       * 循环定位下一条已记录的校验错误
       */
      locateNextError,
      /**
       * 撤销最近的单元格批次或整表变更
       * @returns {boolean} 是否完成撤销
       */
      undo,
      /**
       * 重做最近撤销的单元格批次或整表变更
       * @returns {boolean} 是否完成重做
       */
      redo,
      actions,
      frozenRowCount,
    },
  };
}
