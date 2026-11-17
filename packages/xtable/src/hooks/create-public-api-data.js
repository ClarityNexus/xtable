import { removeVirtualProperties } from '../utils/tree';

/**
 * 组装公开 API 的数据域表面
 * @param {object} api - 已装配的表格能力（字段名对齐 createPublicApi 入参）
 * @returns {Record<string, *>} 该域公开字段
 */
export function createPublicApiData(api) {
  // --- 方法 ---
  const {
    dataSource,
    setDataSource,
    updateDataSource,
    resetDataSource,
    insertRow,
    removeRow,
    updateRow,
    getFilteredAndSortedData,
    applySort,
    commitSortChange,
    clearAllSort,
    applyFilter,
    clearFilterByKeys,
    resetPageNo,
    setPageNo,
    clearSelection,
    toggleRowSelection,
    toggleAllSelection,
    toggleCascadeSelection,
    getSelectionRows,
    getHalfSelectionRows,
    setCurrentRow,
    onCurrentChange,
    setCurrentEditingRow,
    validate,
    clearValidate,
    locateNextError,
    undo,
    redo,
    getDifferenceSource,
    resetComparisonSource,
    onExpandChange,
    toggleRowExpansion,
    updateKeyChildren,
  } = api;

  return {
    /**
     * 当前响应式数据源，读取字段不调用函数
     * @type {{
     *   data: Array<object>,
     *   total: number
     * }}
     * @property {Array<object>} data - 当前源行列表
     * @property {number} total - 数据总数
     */
    dataSource,
    /**
     * 初始化并替换数据源，更新总数及失效的当前行
     * @param {{
     *   data?: Array<object>,
     *   total?: number
     * }} val - 数据源补丁，行字段由业务数据源决定
     * @param {Array<object>} [val.data] - 待初始化的源行列表
     * @param {number} [val.total] - 数据总数
     */
    setDataSource,
    /**
     * 按顶层行索引更新字段并记录编辑历史
     * @param {string} prop - 目标字段
     * @param {number} index - 顶层数据行的零基索引
     * @param {*} value - 新字段值
     */
    updateDataSource,
    /**
     * 清空数据源并将总数归零
     */
    resetDataSource,
    /**
     * 在目标行之前插入新行，支持顶层头尾插入
     * @param {object|number} row - 目标行，0 表示头部，-1 表示尾部
     * @param {...object|boolean} items - 新增行，末尾布尔值表示是否跳过比较快照
     */
    insertRow,
    /**
     * 按行标识移除目标行，未指定时清空源行列表
     * @param {object|Array<object>} [row] - 待移除行或行列表
     */
    removeRow,
    /**
     * 按行标识合并目标行字段并刷新数据引用
     * @param {object} row - 目标行
     * @param {object} value - 待合并字段
     * @param {(objValue: *, srcValue: *, key: string, object: object, source: object) => *} [customizer] - lodash 合并定制函数
     */
    updateRow,
    /**
     * 读取当前筛选排序结果
     * @returns {Array<object>} 当前结果行列表引用
     */
    getFilteredAndSortedData,
    /**
     * 递归复制数组和普通对象并剥离内部列 prop
     * @param {*} data - 待清理数据
     * @returns {*} 清理后的数据，其他类型保留原值
     */
    removeVirtualProperties,
    /**
     * 应用单列排序，异步管线完成后派发排序通知
     * @param {string} prop - 排序字段
     * @param {string|null} order - 排序方向，null 表示取消排序
     * @param {Array<object>} [columns] - 用于查找排序列配置的上下文列表
     * @returns {Promise<void>|undefined} 异步通知任务，同步路径返回 undefined
     */
    sort: applySort,
    /**
     * 更新单列或多列排序状态并重算结果，不直接派发排序通知
     * @param {{
     *   column: object,
     *   prop: string,
     *   order: string|null
     * }} params - 排序变更配置，列保留业务和插件字段
     * @param {object} params.column - 排序列配置
     * @param {string} params.prop - 排序字段
     * @param {string|null} params.order - 排序方向，null 表示取消排序
     */
    sortChange: commitSortChange,
    /**
     * 清空排序状态并重算（静默，不发 sort-change）
     * @returns {Promise<void>|undefined} 异步重算任务，同步路径返回 undefined
     */
    clearSort: clearAllSort,
    /**
     * 应用字段筛选状态并刷新结果
     * 不返回异步重算任务
     * @param {Record<string, *>|null} filterState - 字段到单值或值列表的映射，值由业务选项决定，null 清空筛选
     */
    filter: applyFilter,
    /**
     * 清除指定列筛选并刷新结果；接受单列字符串或列键数组，未指定时清空全部
     * 不返回异步重算任务
     * @param {string|Array<string>} [columnKeys] - 待清除筛选的列标识
     */
    clearFilter: clearFilterByKeys,
    /**
     * 恢复 props.pageNo 的有限值，否则使用第一页
     */
    resetPageNo,
    /**
     * 更新内部页码，不派发分页通知
     * @param {number} pageNo - 目标页码，从 1 开始
     */
    page: setPageNo,
    /**
     * 清空选择并派发选择更新通知；已空时不再通知
     */
    clearSelection,
    /**
     * 设置或切换目标行选择，不执行 Shift 范围交互；不发 select
     * @param {object} row - 目标行
     * @param {boolean} [selected] - 目标选择状态，未指定时取反
     * @param {boolean} [ignoreSelectable=true] - 为 false 时尊重 selectable
     */
    toggleRowSelection,
    /**
     * 设置全部选择或按表头半选策略切换
     * @param {boolean} [selected] - 目标选择状态，未指定时按当前状态切换
     */
    toggleAllSelection,
    /**
     * 将树节点选择交给行勾选逻辑级联处理
     * @param {object} node - 目标树节点
     * @param {boolean} [checked] - 目标勾选状态，未指定时取反
     */
    toggleCascadeSelection,
    /**
     * 返回当前已选行浅拷贝
     * @returns {Array<object>} 已选行列表
     */
    getSelectionRows,
    /**
     * 返回当前半选行浅拷贝
     * @returns {Array<object>} 半选行列表
     */
    getHalfSelectionRows,
    /**
     * 设置或清空当前行；变化时派发 current-change
     * @param {object|null} [row] - 当前行，未指定时清空
     */
    setCurrentRow,
    /**
     * 更新当前行并派发通知，虚拟滚动时使用状态保存的上一行
     * @param {object|null} [current] - 新当前行，未指定时清空
     * @param {object|null} [old] - 上一行，虚拟滚动时忽略此参数
     */
    onCurrentChange,
    /**
     * 按单选或多选模式开启目标行编辑并保存原始快照
     * @param {object} row - 目标行
     */
    setCurrentEditingRow,
    /**
     * 校验指定行和字段或全部数据，失败时保留错误定位信息
     * @param {object} [row] - 目标行，未指定时校验全部数据
     * @param {string|Array<string>} [key] - 目标字段，未指定时使用全部规则列
     * @param {boolean} [scrollIntoView=true] - 是否定位首个错误单元格
     * @returns {Promise<Array<object>>} 成功或取消时解析为开放业务行列表，失败时以含 errors、fields、$row_index、$column_index 的校验错误拒绝
     */
    validate,
    /**
     * 使当前校验失效并清空错误状态
     */
    clearValidate,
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
    /**
     * 读取已登记的差异行
     * @returns {Array<object>} 当前差异行列表引用
     */
    getDifferenceSource,
    /**
     * 清空原始数据比较快照，不清空差异行列表
     */
    resetComparisonSource,
    /**
     * 切换行展开状态（兼容旧名，等价于 toggleRowExpansion(row)）
     * @param {object} row - 目标行
     * @returns {Promise<void>} 展开切换及通知完成的任务
     */
    onExpandChange,
    /**
     * 设置或切换行展开状态；首次展开懒加载行时先加载子节点
     * @param {object} row - 目标行
     * @param {boolean} [expanded] - 目标展开状态，未指定时取反
     * @returns {Promise<void>} 展开切换及通知完成的任务
     */
    toggleRowExpansion,
    /**
     * 更新懒加载节点的子行，需配置 rowKey 与 lazy
     * @param {string|number} key - 行标识
     * @param {Array<object>} data - 新的子行列表
     */
    updateKeyChildren,
  };
}
