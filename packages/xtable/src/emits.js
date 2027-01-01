/** @type {Array<string>} */
export const clarityTableEmits = [
  /**
   * 插件异常通知
   * @param {*} error - 插件报告的异常
   */
  'plugin-error',
  // --- 数据 ---
  /**
   * 内部数据源引用变化通知，初始化时也派发
   * @param {object[]} val - 当前源行列表
   */
  'data-change',
  /**
   * 筛选条件变化通知：可枚举键为条件映射；
   * 另附非枚举 `datas` 为筛选结果行
   * @param {Record<string, Array<*>> & { datas?: Array<object> }} filters - 条件映射
   */
  'filter-change',

  // --- 排序 & 过滤（受控） ---
  /**
   * 排序条件变化通知
   * @param {{
   *   column: object,
   *   prop: string|null,
   *   order: 'ascending'|'descending'|null
   * }} payload - 排序条件载荷，column 保留业务及插件列扩展字段
   * @param {object} payload.column - 排序列配置，公开排序未匹配列时为含 prop 的对象
   * @param {string|null} payload.prop - 排序字段
   * @param {'ascending'|'descending'|null} payload.order - 排序方向，取消排序时为 null
   */
  'sort-change',
  /**
   * 请求更新受控排序状态
   * @param {{
   *   columnKey: string,
   *   order: 'ascending'|'descending',
   *   sorter: boolean|object|Function
   * }|null} sortStateVal - 新排序状态，取消排序时为 null
   * @param {string} sortStateVal.columnKey - 排序列字段
   * @param {'ascending'|'descending'} sortStateVal.order - 排序方向
   * @param {boolean|object|Function} sortStateVal.sorter - 列排序器或排序启用配置
   */
  'update:sorter',
  /**
   * 请求更新受控筛选状态
   * @param {{[field: string]: Array<unknown>}} filterState - 字段到筛选值列表的映射，重置字段保留空列表
   * @param {object} sourceCol - 本次操作列配置，未匹配列时为含 prop 的对象
   */
  'update:filters',

  // --- 分页 / 无限滚动 ---
  /**
   * 页码变化通知
   * @param {number} val - 目标页码，从 1 开始
   */
  'page-change',
  /**
   * 每页条数变化通知
   * @param {number} val - 新的每页条数
   */
  'size-change',
  /**
   * 请求更新受控页码
   * @param {number} val - 目标页码，从 1 开始
   */
  'update:page',
  /**
   * 请求更新受控每页条数
   * @param {number} val - 新的每页条数
   */
  'update:pageSize',
  /**
   * 表体接近底部时递增内部页码并请求加载更多数据
   */
  'infinite-load',

  // --- 选择 / 当前行 ---
  /**
   * 单行或范围选择变化通知
   * @param {object[]} selection - 操作后的已选行列表
   * @param {object} row - 操作目标行
   */
  'select',
  /**
   * 全选或取消全选通知
   * @param {object[]} selection - 操作后的已选行列表
   */
  'select-all',
  /**
   * 行选择集合变化通知
   * @param {object[]} selection - 操作后的已选行列表
   */
  'selection-change',
  /**
   * 当前行变化通知，始终派发两个位置参数
   * @param {object|null|undefined} current - 新当前行，清空时可为空
   * @param {object|null|undefined} old - 上一行，虚拟滚动时取内部保存的上一行
   */
  'current-change',
  /**
   * 请求更新选择键
   * @param {string[]} keys - 新的已选行键列表
   * @param {object[]} rows - 仍存在于行索引中的已选行
   * @param {{
   *   row: object|undefined,
   *   action: 'check'|'uncheck'|'checkAll'|'uncheckAll'
   * }} payload - 操作元信息，row 字段由业务数据模型决定
   * @param {object|undefined} payload.row - 操作目标行，全选或清空时为 undefined
   * @param {'check'|'uncheck'|'checkAll'|'uncheckAll'} payload.action - 选择操作名
   */
  'update:checkedRowKeys',

  // --- 编辑 ---
  /**
   * 编辑值提交通知
   * @param {{
   *   $prop: string,
   *   $index: number,
   *   [field: string]: unknown
   * }} payload - 已更新行与编辑元信息
   * @param {string} payload.$prop - 已修改字段，行中同名字段可覆盖此值
   * @param {number} payload.$index - 展示行索引，行中同名字段可覆盖此值
   * @param {object[]} filteredData - 当前筛选行列表
   * @param {object[]} differenceSource - 当前差异行列表
   */
  'values-change',
  /**
   * 区域插件批量写入提交通知，空变更不派发
   * @param {{
   *   source: 'range',
   *   operation: string,
   *   changedCells: Array<{
   *     value: *,
   *     prop: string,
   *     $index: number,
   *     row: object,
   *     source: 'range',
   *     previousValue: *
   *   }>
   * }} change - 批量写入载荷，row 字段由业务数据模型决定
   * @param {'range'} change.source - 写入来源
   * @param {string} change.operation - 写入操作名
   * @param {object[]} change.changedCells - 已提交的单元格变更列表
   * @param {*} change.changedCells[].value - 写入后的字段值
   * @param {string} change.changedCells[].prop - 已修改字段
   * @param {number} change.changedCells[].$index - 展示行零基索引
   * @param {object} change.changedCells[].row - 写入后的行引用
   * @param {'range'} change.changedCells[].source - 单元格变更来源
   * @param {*} change.changedCells[].previousValue - 写入前的字段值
   */
  'range-change',
  /**
   * 撤销重做完成通知，整表操作附带前后快照
   * @param {{
   *   operation: 'undo'|'redo',
   *   changedCells: Array<{
   *     id: string,
   *     prop: string,
   *     previousValue: *,
   *     value: *,
   *     row: object
   *   }>,
   *   table?: {
   *     previous: {
   *       data: Array<object>,
   *       total: number
   *     },
   *     current: {
   *       data: Array<object>,
   *       total: number
   *     }
   *   }
   * }} change - 历史操作载荷，快照和单元格中的业务行字段由数据模型决定
   * @param {'undo'|'redo'} change.operation - 历史操作方向
   * @param {Array<{
   *   id: string,
   *   prop: string,
   *   previousValue: *,
   *   value: *,
   *   row: object
   * }>} change.changedCells - 已变更单元格，整表操作为空列表
   * @param {{
   *   previous: {
   *     data: Array<object>,
   *     total: number
   *   },
   *   current: {
   *     data: Array<object>,
   *     total: number
   *   }
   * }} [change.table] - 整表操作的快照载荷
   * @param {{
   *   data: object[],
   *   total: number
   * }} change.table.previous - 操作前数据与总数快照
   * @param {{
   *   data: object[],
   *   total: number
   * }} change.table.current - 操作后数据与总数快照
   */
  'edit-history-change',

  // --- 树形展开 ---
  /**
   * 行展开变化通知
   * @param {object} row - 目标行
   * @param {object[]|boolean} expanded - 有展开列时为顶层展开行列表，否则为树行展开状态
   */
  'expand-change',
  /**
   * 请求更新受控的展开行键列表
   * @param {Array<string|number>} keys - 新的展开行键列表
   */
  'update:expandedRowKeys',

  // --- 行分组 ---
  /**
   * 分组展开或收起通知
   * @param {{
   *   row: object,
   *   expanded: boolean,
   *   expandedGroupKeys: Array<string>
   * }} payload - 分组展开载荷
   * @param {object} payload.row - 目标分组行
   * @param {boolean} payload.expanded - 新的展开状态
   * @param {string[]} payload.expandedGroupKeys - 操作后的展开分组键列表
   */
  'group-expand-change',
  /**
   * 请求更新受控的展开分组键列表
   * @param {string[]} list - 操作后的展开分组键列表
   */
  'update:expandedGroupKeys',

  // --- 单元格 / 行事件 ---
  /**
   * 单元格点击通知
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格元素
   * @param {MouseEvent} event - 原始点击事件
   */
  'cell-click',
  /**
   * 单元格双击通知
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格元素
   * @param {MouseEvent} event - 原始双击事件
   */
  'cell-dblclick',
  /**
   * 单元格右键通知
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格元素
   * @param {MouseEvent} event - 原始右键事件
   */
  'cell-contextmenu',
  /**
   * 鼠标进入单元格通知
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格元素
   * @param {MouseEvent} event - 原始鼠标事件
   */
  'cell-mouse-enter',
  /**
   * 鼠标离开单元格通知
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格元素
   * @param {MouseEvent} event - 原始鼠标事件
   */
  'cell-mouse-leave',
  /**
   * 行点击通知
   * @param {object} row - 行数据
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始点击事件
   */
  'row-click',
  /**
   * 行双击通知
   * @param {object} row - 行数据
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始双击事件
   */
  'row-dblclick',
  /**
   * 行右键通知
   * @param {object} row - 行数据
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始右键事件
   */
  'row-contextmenu',
  /**
   * 悬停行变化通知
   * @param {string|null} key - DOM 行键，离开时为 null
   */
  'update:hoverKey',

  // --- 表头事件 ---
  /**
   * 表头点击通知
   * @param {object} column - 列配置
   * @param {MouseEvent} event - 原始点击事件
   */
  'header-click',
  /**
   * 表头右键通知
   * @param {object} column - 列配置
   * @param {MouseEvent} event - 原始右键事件
   */
  'header-contextmenu',
  /**
   * 上下文菜单项选择通知
   * @param {string} key - 菜单操作键
   * @param {{
   *   row: object,
   *   column: object,
   *   cell: HTMLElement,
   *   rowEl: HTMLElement,
   *   event: MouseEvent,
   *   value: *
   * }} ctx - 菜单交互作用域，行列配置保留业务及插件扩展字段
   * @param {object} ctx.row - 行数据
   * @param {object} ctx.column - 列配置
   * @param {HTMLElement} ctx.cell - 单元格元素
   * @param {HTMLElement} ctx.rowEl - 行元素
   * @param {MouseEvent} ctx.event - 原始右键事件
   * @param {*} ctx.value - 单元格字段值
   */
  'menu-select',
  /**
   * 列宽拖拽提交通知
   * @param {number} newWidth - 新列宽
   * @param {number} oldWidth - 原列宽
   * @param {object} column - 列配置
   * @param {MouseEvent} event - 拖拽结束事件
   */
  'header-dragend',

  // --- 拖拽排序 ---
  /**
   * 行拖拽排序完成通知
   * @param {string} fromKey - 起始行键
   * @param {string} toKey - 目标行键
   * @param {boolean} placeAfter - 是否插入目标行之后
   */
  'row-drag-sort',
  /**
   * 列拖拽排序完成通知
   * @param {string} fromKey - 起始列键
   * @param {string} toKey - 目标列键
   */
  'column-drag-sort',
  /**
   * 列宽越界通知
   * @param {number} targetWidth - 原始目标列宽
   * @param {number} newWidth - 约束并取整后的列宽
   * @param {object} column - 目标列配置
   * @param {function(string): (number|string|undefined)} getWidth - 按列键读取原配置宽度的函数
   */
  'unstable-column-resize',

  // --- 滚动 ---
  /**
   * 表体滚动通知，按动画帧合并
   * @param {{ scrollLeft: number, scrollTop: number }} position - 滚动偏移
   * @param {number} position.scrollLeft - 横向像素偏移
   * @param {number} position.scrollTop - 纵向像素偏移
   */
  'scroll',

  /**
   * 透视插件交叉筛选条件变化通知
   * @param {{
   *   type: string,
   *   categoryKeys: Array<string>,
   *   keys: Array<string>,
   *   valueIds: Array<string>,
   *   labels: Array<string>,
   *   label: string
   * }|null} filter - 筛选条件，清除或无有效类别时为 null
   * @param {string} filter.type - 交叉筛选类型标识
   * @param {string[]} filter.categoryKeys - 类别键列表
   * @param {string[]} filter.keys - 类别键的兼容别名
   * @param {string[]} filter.valueIds - 指标标识列表
   * @param {string[]} filter.labels - 类别展示标签列表
   * @param {string} filter.label - 筛选说明标签
   */
  'pivot-cross-filter-change',

  // --- 主从（@claritynexus/plugin-master-detail） ---
  /**
   * 主从插件的明细行展开通知
   * @param {object} masterRow - 目标主行
   */
  'detail-row-expand',
  /**
   * 主从插件的明细行收起通知
   * @param {object} masterRow - 目标主行
   */
  'detail-row-collapse',
  /**
   * 主从插件的明细行加载失败通知
   * @param {object} masterRow - 目标主行
   * @param {*} error - 加载异常
   */
  'detail-row-error',

  // --- 预留 ---
  /**
   * 预留的搜索请求事件，核心表格无派发调用
   */
  'search',
  /**
   * 预留的重置请求事件，核心表格无派发调用
   */
  'reset',
];

/** 纯事件名列表：由 clarityTableEmits 派生，避免双维护漂移 */
export const TABLE_EMIT_NAMES = clarityTableEmits.filter(
  (item) => typeof item === 'string',
);

/**
 * emits 分区锁（与上方 `// --- … ---` 注释对齐）；物理拆文件前以此 + 单测锁定边界。
 * `plugin-error` 属根级，不进分区。
 */
export const clarityTableEmitPartitions = Object.freeze({
  data: ['data-change', 'filter-change'],
  sortFilter: ['sort-change', 'update:sorter', 'update:filters'],
  pagination: [
    'page-change',
    'size-change',
    'update:page',
    'update:pageSize',
    'infinite-load',
  ],
  selection: [
    'select',
    'select-all',
    'selection-change',
    'current-change',
    'update:checkedRowKeys',
  ],
  edit: ['values-change', 'range-change', 'edit-history-change'],
  treeExpand: ['expand-change', 'update:expandedRowKeys'],
  rowGroup: ['group-expand-change', 'update:expandedGroupKeys'],
  cellRow: [
    'cell-click',
    'cell-dblclick',
    'cell-contextmenu',
    'cell-mouse-enter',
    'cell-mouse-leave',
    'row-click',
    'row-dblclick',
    'row-contextmenu',
    'update:hoverKey',
  ],
  header: [
    'header-click',
    'header-contextmenu',
    'menu-select',
    'header-dragend',
  ],
  drag: ['row-drag-sort', 'column-drag-sort', 'unstable-column-resize'],
  scroll: ['scroll'],
  masterDetail: [
    'pivot-cross-filter-change',
    'detail-row-expand',
    'detail-row-collapse',
    'detail-row-error',
  ],
  reserved: ['search', 'reset'],
});

/** 运行时表格事件名与说明列表 */
export default clarityTableEmits;
