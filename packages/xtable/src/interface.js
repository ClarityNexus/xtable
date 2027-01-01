import { EDITABLE_TYPE } from './constants/layout';

// --- 布局 ---
const layoutProps = {
  /** 表格与分页控件的尺寸规格 */
  size: { type: String, default: 'default' },
  /** 表格高度，数字按像素处理 */
  height: { type: [Number, String], default: undefined },
  /** 表格最大高度，数字按像素处理 */
  maxHeight: { type: [Number, String], default: undefined },
  /** 表格最小高度，数字按像素处理 */
  minHeight: { type: [Number, String], default: undefined },
  /** 是否填满父容器高度 */
  flexHeight: { type: Boolean, default: false },
  /** 是否将剩余视窗宽度分配给未指定宽度的列 */
  fit: { type: Boolean, default: false },
  /** 列宽布局模式，auto 启用内容宽度测量 */
  tableLayout: {
    type: String,
    default: 'fixed',
    /**
     * 检查表格布局是否为自动或固定布局
     * @param {string} v - 布局名称
     * @returns {boolean} 是否支持该布局
     */
    validator: (v) => ['auto', 'fixed'].includes(v),
  },
  /** 是否显示表头 */
  showHeader: { type: Boolean, default: true },
  /** 是否始终显示滚动条 */
  scrollbarAlwaysOn: { type: Boolean, default: false },
  /** 是否将横向滚动条置于表体顶部 */
  reverseHorizontalScrollbar: { type: Boolean, default: false },
};

// --- 外观 ---
const appearanceProps = {
  /** 表格主题风格，可选 'default' | 'spreadsheet' */
  theme: {
    type: String,
    default: 'default',
    validator: (v) => ['default', 'spreadsheet'].includes(v),
  },
  /** 是否显示单元格边框 */
  bordered: { type: Boolean, default: false },
  /** 是否交替显示数据行条纹背景 */
  stripe: { type: Boolean, default: false },
  /**
   * 设置表头行类名（函数仅收到 rowIndex）
   * @param {{ rowIndex: number }} scope - 表头行作用域
   * @param {number} scope.rowIndex - 表头行零基索引
   */
  headerRowClassName: { type: [Function, String], default: '' },
  /**
   * 设置表头行样式（函数仅收到 rowIndex）
   * @type {import('vue').CSSProperties|((scope: { rowIndex: number }) => import('vue').CSSProperties|null)|null}
   * @param {{ rowIndex: number }} scope - 表头行作用域
   * @param {number} scope.rowIndex - 表头行零基索引
   */
  headerRowStyle: { type: [Function, Object], default: null },
  /**
   * 设置表头单元格类名
   * @param {{
   *   row: Array<object>,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }} scope - 表头单元格作用域
   * @param {Array<object>} scope.row - 当前表头行的列配置列表
   * @param {object} scope.column - 当前列配置
   * @param {number} scope.rowIndex - 表头行零基索引
   * @param {number} scope.columnIndex - 当前表头行中的列零基索引
   */
  headerCellClassName: { type: [Function, String], default: '' },
  /**
   * 设置表头单元格样式
   * @type {import('vue').CSSProperties|((scope: {
   *   row: Array<object>,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }) => import('vue').CSSProperties|null)|null}
   * @param {{
   *   row: Array<object>,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }} scope - 表头单元格作用域
   * @param {Array<object>} scope.row - 当前表头行的列配置列表
   * @param {object} scope.column - 当前列配置
   * @param {number} scope.rowIndex - 表头行零基索引
   * @param {number} scope.columnIndex - 当前表头行中的列零基索引
   */
  headerCellStyle: { type: [Function, Object], default: null },
  /**
   * 设置数据行类名
   * @param {{
   *   row: object,
   *   rowIndex: number
   * }} scope - 数据行作用域
   * @param {object} scope.row - 当前数据行或分组行
   * @param {number} scope.rowIndex - 完整数据视图中的行零基索引（虚滚下为 dataIndex）
   */
  rowClassName: { type: [Function, String], default: '' },
  /**
   * 设置数据行样式
   * @type {import('vue').CSSProperties|((scope: {
   *   row: object,
   *   rowIndex: number
   * }) => import('vue').CSSProperties|null)|null}
   * @param {{
   *   row: object,
   *   rowIndex: number
   * }} scope - 数据行作用域
   * @param {object} scope.row - 当前数据行或分组行
   * @param {number} scope.rowIndex - 完整数据视图中的行零基索引（虚滚下为 dataIndex）
   */
  rowStyle: { type: [Function, Object], default: null },
  /**
   * 设置数据单元格类名
   * @param {{
   *   row: object,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }} scope - 数据单元格作用域
   * @param {object} scope.row - 当前数据行
   * @param {object} scope.column - 当前列配置
   * @param {number} scope.rowIndex - 完整数据视图中的行零基索引
   * @param {number} scope.columnIndex - 当前列的有效零基索引
   */
  cellClassName: { type: [Function, String], default: '' },
  /**
   * 设置数据单元格样式
   * @type {import('vue').CSSProperties|((scope: {
   *   row: object,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }) => import('vue').CSSProperties|null)|null}
   * @param {{
   *   row: object,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }} scope - 数据单元格作用域
   * @param {object} scope.row - 当前数据行
   * @param {object} scope.column - 当前列配置
   * @param {number} scope.rowIndex - 完整数据视图中的行零基索引
   * @param {number} scope.columnIndex - 当前列的有效零基索引
   */
  cellStyle: { type: [Function, Object], default: null },
};

// --- 数据 ---
const dataProps = {
  /**
   * 列树配置，子列遵循相同配置，额外字段由业务和插件扩展，vIf 也接受 v-if 别名
   * @type {Array<{
   *   prop?: string,
   *   key?: string,
   *   label?: string|{
   *     title?: string,
   *     name?: string
   *   },
   *   type?: string,
   *   children?: Array<object>,
   *   width?: number|string,
   *   minWidth?: number|string,
   *   maxWidth?: number|string,
   *   flex?: number,
   *   fixed?: boolean|'left'|'right',
   *   align?: 'left'|'center'|'right',
   *   headerAlign?: 'left'|'center'|'right',
   *   resizable?: boolean,
   *   sortable?: boolean|'custom',
   *   sorter?: boolean|'default'|((a: *, b: *) => number)|{
   *     compare?: (a: *, b: *, order: 'ascending'|'descending') => number
   *   },
   *   sortOrder?: 'ascending'|'descending'|null,
   *   sortOrders?: Array<'ascending'|'descending'|null>,
   *   sortMethod?: (a: object, b: object) => number,
   *   compare?: (a: *, b: *, order: 'ascending'|'descending') => number,
   *   sortBy?: string|Array<string>|((row: object, index?: number, array?: Array<object>) => *),
   *   customNextSortOrder?: (order: 'ascending'|'descending'|null) => 'ascending'|'descending'|null,
   *   filterable?: boolean,
   *   filterOptions?: Array<{
   *     label: import('vue').VNodeChild,
   *     value: *
   *   }>,
   *   filterOptionValue?: *,
   *   filterOptionValues?: Array<*>,
   *   filterMethod?: (value: *, row: object, column: object) => boolean,
   *   filter?: (value: *, row: object) => boolean,
   *   filterMultiple?: boolean,
   *   renderFilterMenu?: (scope: {
   *     hide: () => void
   *   }) => import('vue').VNodeChild,
   *   renderFilterIcon?: (scope: {
   *     active: boolean,
   *     show: boolean
   *   }) => import('vue').VNodeChild,
   *   renderSorter?: (scope: {
   *     order: 'ascending'|'descending'|null
   *   }) => import('vue').VNodeChild,
   *   renderSorterIcon?: (scope: {
   *     order: 'ascending'|'descending'|null
   *   }) => import('vue').VNodeChild,
   *   formatter?: (row: object, column: object, cellValue: *, index: number) => *,
   *   format?: string|object,
   *   render?: (scope: {
   *     row: object,
   *     column: object,
   *     $index: number
   *   }) => import('vue').VNodeChild,
   *   renderCell?: (scope: {
   *     row: object,
   *     column: object,
   *     $index: number
   *   }) => import('vue').VNodeChild,
   *   renderHeader?: (scope: {
   *     column: object,
   *     $index: number
   *   }) => import('vue').VNodeChild,
   *   index?: number|((index: number) => number),
   *   renderExpandIcon?: (scope: {
   *     expanded: boolean
   *   }) => import('vue').VNodeChild,
   *   renderDragIcon?: (scope: {
   *     row: object,
   *     column: object
   *   }) => import('vue').VNodeChild,
   *   options?: Array<object>|((scope: {
   *     row: object,
   *     column: object,
   *     $index: number
   *   }) => Array<object>),
   *   optionLabel?: string,
   *   joinSeparator?: string,
   *   editable?: 'ALL'|boolean|((row: object, column?: object, index?: number) => boolean),
   *   'readonly'?: boolean|((row: object) => boolean),
   *   component?: string|object|((scope: {row: object, column: object, $index: number, error?: string}) => string|object|null),
   *   trigger?: string|Array<string>,
   *   trim?: boolean|string|Function,
   *   required?: boolean|((row: object) => boolean),
   *   rules?: Array<object|((rule: object, value: *, callback: (error?: Error|string) => void) => void|boolean|Error|Promise<void>)>,
   *   conditions?: Array<object|((row: object, column: object) => boolean|object)>,
   *   ellipsis?: boolean|object,
   *   rows?: number,
   *   showOverflowTooltip?: boolean,
   *   tooltipFormatter?: (scope: {
   *     row: object,
   *     column: object,
   *     cellValue: *
   *   }) => string|import('vue').VNode,
   *   className?: string,
   *   labelClassName?: string|((column: object) => string),
   *   cellProps?: object|((row: object, column: object, rowIndex: number, columnIndex: number) => object),
   *   vIf?: boolean|((column: object) => boolean),
   *   drag?: boolean,
   *   selectable?: (row: object, index: number) => boolean,
   *   reserveSelection?: boolean,
   *   aggregate?: 'sum'|'avg'|'count'|'min'|'max'|((rows: Array<object>, prop: string) => *)
   * }>}
   * 列 `reserveSelection` 仅声明兼容，核心未读取；非受控勾选默认按 rowKey Set 跨数据源保留。
   */
  columns: { type: Array, default: () => [] },
  /**
   * 业务数据行列表，字段由调用方数据模型和 rowKey、treeProps 决定
   * @type {Array<object>}
   */
  data: { type: Array, default: () => [] },
  /** 分页使用的数据总数，未提供有效值时取内部数据量 */
  total: { type: Number, default: 0 },
  /**
   * 指定唯一行标识字段或行标识读取函数；字符串支持点分路径（如 user.info.id）
   * 未配置时不假定字段，缺失标识时生成旁路内部 id
   * @type {string|((row: object) => string|number)|undefined}
   * @param {object} row - 需要读取标识的数据行
   * @returns {string|number} 行标识
   */
  rowKey: { type: [Function, String], default: undefined },
  /**
   * 指定行分组字段、字段列表、取值函数或分组配置，函数作为分组键读取器
   * @type {string|((row: object) => *)|Array<string|((row: object) => *)>|{
   *   key?: string|((row: object) => *)|Array<string|((row: object) => *)>,
   *   keys?: Array<string|((row: object) => *)>,
   *   defaultExpandAll?: boolean,
   *   label?: (group: {
   *     key: *,
   *     rows: Array<object>
   *   }) => import('vue').VNodeChild,
   *   emptyText?: string,
   *   footer?: boolean
   * }|null}
   * @param {object} row - 需要读取分组值的业务行
   */
  groupBy: {
    type: [String, Array, Function, Object],
    default: null,
  },
  /**
   * 受控展开的分组路径标识列表，未提供时使用内部分组状态
   * @type {Array<string>|undefined}
   */
  expandedGroupKeys: { type: Array, default: undefined },
};

// --- 状态 ---
const stateProps = {
  /** 是否显示表格加载状态 */
  loading: { type: Boolean, default: false },
  /** 是否高亮当前行 */
  highlightCurrentRow: { type: Boolean, default: false },
  /** 指定高亮当前行的标识，优先于内部当前行状态 */
  currentRowKey: { type: [String, Number], default: undefined },
  /**
   * 受控悬停行标识；未提供时由内部 mouseover 直接写 hover class
   * @type {string|number|null|undefined}
   */
  hoverKey: { type: [String, Number], default: undefined },
  /** 是否启用键盘导航与行交互 */
  keyboard: { type: Boolean, default: true },
  /** 是否显示活动单元格的焦点框 */
  cellFocus: { type: Boolean, default: false },

  /** 是否允许拖拽数据行底边调整行高 */
  rowResize: { type: Boolean, default: false },
  /**
   * 设置上下文菜单开关、菜单项列表或菜单生成函数
   * 菜单子项递归使用同一结构，条件函数接收当前右键作用域
   * @typedef {{
   *   row: object,
   *   column: object,
   *   cell: HTMLElement,
   *   rowEl: HTMLElement,
   *   event: MouseEvent,
   *   value: *
   * }} ContextMenuScope
   * @type {boolean|Array<{
   *   key: string,
   *   label: import('vue').VNodeChild|((ctx: ContextMenuScope) => import('vue').VNodeChild),
   *   disabled?: boolean|((ctx: ContextMenuScope) => boolean),
   *   hidden?: boolean|((ctx: ContextMenuScope) => boolean),
   *   divided?: boolean,
   *   children?: Array<object>,
   *   onClick?: (ctx: ContextMenuScope) => void
   * }>|((ctx: ContextMenuScope) => Array<object>|boolean)}
   * @param {ContextMenuScope} ctx - 右键单元格作用域
   * @param {object} ctx.row - 当前数据行
   * @param {object} ctx.column - 当前列配置
   * @param {HTMLElement} ctx.cell - 右键命中的单元格元素
   * @param {HTMLElement} ctx.rowEl - 单元格所属行元素
   * @param {MouseEvent} ctx.event - 原始右键事件
   * @param {*} ctx.value - 单元格原始字段值
   */
  contextMenu: { type: [Boolean, Array, Function], default: true },
};

// --- 渲染 ---
const renderProps = {
  /** 单元格空值的默认显示文本 */
  cellEmptyText: { type: String, default: undefined },
  /** 无数据时的默认空状态文本 */
  emptyText: { type: String, default: undefined },
  /** 是否为溢出的单元格内容显示提示 */
  showOverflowTooltip: { type: Boolean, default: true },
  /** 单元格溢出提示的明亮或深色主题 */
  tooltipEffect: {
    type: String,
    default: 'dark',
    /**
     * 检查溢出提示主题是否为明亮或深色主题
     * @param {string} v - 主题名称
     * @returns {boolean} 是否支持该主题
     */
    validator: (v) => ['dark', 'light'].includes(v),
  },
  /**
   * 透传给溢出提示的 Popper 定位配置，不由表格限定第三方配置字段
   * @type {Partial<import('@popperjs/core').Options>|null}
   */
  tooltipOptions: { type: Object, default: null },
  /**
   * 自定义溢出提示内容；列级 tooltipFormatter 优先
   * @type {(scope: {
   *   row: object,
   *   column: object,
   *   cellValue: *
   * }) => string|import('vue').VNode}
   * @param {{
   *   row: object,
   *   column: object,
   *   cellValue: *
   * }} scope - 提示格式化作用域
   * @param {object} scope.row - 当前数据行
   * @param {object} scope.column - 当前列配置
   * @param {*} scope.cellValue - 单元格原始值
   * @returns {string|import('vue').VNode} 提示内容
   */
  tooltipFormatter: { type: Function, default: undefined },
  /**
   * 格式化单元格显示值，列级 formatter 优先
   * @type {(row: object, column: object, value: *, rowIndex?: number) => *}
   * @param {object} row - 当前数据行
   * @param {object} column - 当前列配置
   * @param {*} value - 单元格原始字段值
   * @param {number|undefined} rowIndex - 行零基索引，非表体调用可不提供
   */
  formatter: { type: Function, default: null },
  /**
   * 自定义表格级单元格内容
   * @type {(scope: {
   *   row: object,
   *   column: object,
   *   value: *
   * }) => import('vue').VNodeChild}
   * @param {{
   *   row: object,
   *   column: object,
   *   value: *
   * }} scope - 单元格渲染作用域
   * @param {object} scope.row - 当前数据行
   * @param {object} scope.column - 当前列配置
   * @param {*} scope.value - 格式化后的单元格值
   */
  renderCell: { type: Function, default: null },
  /**
   * 自定义行、树形节点和分组的展开图标
   * @type {(scope: { expanded: boolean }) => import('vue').VNodeChild}
   * @param {{expanded: boolean}} scope - 展开图标状态
   * @param {boolean} scope.expanded - 当前是否展开
   */
  renderExpandIcon: { type: Function, default: null },
  /**
   * 生成数据行的附加节点属性
   * @type {(row: object, rowIndex: number) => Record<string, *>}
   * @param {object} row - 当前数据行或分组行
   * @param {number} rowIndex - 当前可见列表中的行零基索引
   */
  rowProps: { type: Function, default: null },
  /**
   * 生成数据单元格的附加节点属性，列级属性优先
   * @type {(row: object, column: object, rowIndex: number, columnIndex: number) => Record<string, *>}
   * @param {object} row - 当前数据行
   * @param {object} column - 当前列配置
   * @param {number} rowIndex - 完整数据视图中的行零基索引
   * @param {number} columnIndex - 当前渲染列表中的列零基索引
   */
  cellProps: { type: Function, default: null },
  /**
   * 指定合并单元格跨度，返回 [rowspan, colspan] 或同名字段对象。
   * 合并索引按当前页整表构建（O(页行×叶列)）并按数据修订缓存，跨视窗按主单元格内容渲染片段；
   * 大页见开发环境告警与 README「合并单元格」节。
   * @type {(scope: {
   *   row: object,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }) => [number, number]|{ rowspan?: number, colspan?: number }|null|undefined}
   * @param {{
   *   row: object,
   *   column: object,
   *   rowIndex: number,
   *   columnIndex: number
   * }} scope - 单元格合并作用域
   * @param {object} scope.row - 当前数据行
   * @param {object} scope.column - 当前列配置
   * @param {number} scope.rowIndex - 完整数据视图中的行零基索引
   * @param {number} scope.columnIndex - 完整叶子列列表中的列零基索引
   */
  spanMethod: { type: Function, default: null },
};

// --- 分页 ---
const paginationProps = {
  /** 分页开关或逗号分隔的分页控件布局 */
  pager: { type: [Boolean, String], default: true },
  /** 当前页码，从 1 开始 */
  pageNo: { type: Number, default: 1 },
  /** 每页数据条数 */
  pageSize: { type: Number, default: 10 },
  /**
   * 可选的每页数据条数
   * @type {Array<number>}
   */
  pageSizes: { type: Array, default: () => [10, 20, 30, 40, 50, 100, 200] },
  /**
   * 分页变更事件中页码与每页条数使用的字段名
   * @type {{
   *   pageNo: string,
   *   pageSize: string
   * }}
   */
  fields: {
    type: Object,
    default: () => ({ pageNo: '__page', pageSize: '__pagesize' }),
  },
  /** 筛选后重置到首页或保留当前页的策略 */
  paginationBehaviorOnFilter: {
    type: String,
    default: 'current',
    /**
     * 检查筛选后的分页策略是否为首页或当前页
     * @param {string} v - 分页策略
     * @returns {boolean} 是否支持该策略
     */
    validator: (v) => ['first', 'current'].includes(v),
  },
  /** 是否在仅有一页数据时仍显示分页 */
  paginateSinglePage: { type: Boolean, default: false },
};

// --- 展开行 ---
const expandProps = {
  /**
   * 受控展开行标识，未提供时使用内部展开状态
   * @type {Array<string|number>|undefined}
   */
  expandRowKeys: { type: Array, default: undefined },
  /**
   * 非受控展开状态的初始行标识
   * @type {Array<string|number>}
   */
  defaultExpandedRowKeys: { type: Array, default: () => [] },
  /** 是否在初始化时展开全部行 */
  defaultExpandAll: { type: Boolean, default: false },
  /**
   * 判断数据行是否允许展开（表级）
   * 解析优先级：`column.expandable` → `rowExpandable` → `expandable`。
   * @type {(row: object, index: number) => boolean}
   * @param {object} row - 当前数据行
   * @param {number} index - 完整数据视图中的行零基索引
   * @returns {boolean} 是否允许展开
   */
  rowExpandable: { type: Function, default: undefined },
  /**
   * 判断数据行是否允许展开（表级）
   * 与 `rowExpandable` 并存时以 `rowExpandable` 为准；列级仍用 `column.expandable`。
   * @type {(row: object, rowIndex: number) => boolean}
   * @param {object} row - 当前数据行
   * @param {number} rowIndex - 完整数据视图中的行零基索引
   * @returns {boolean} 是否允许展开
   */
  expandable: { type: Function, default: null },
  /** 是否让展开内容在横向滚动时保持可见 */
  stickyExpanded: { type: Boolean, default: false },
};

// --- 行选择 ---
const selectionProps = {
  /** 是否启用行交互选择，缺少选择列时自动补入单选列 */
  rowSelection: { type: Boolean, default: false },
  /**
   * 判断数据行是否允许选择
   * @type {(row: object, rowIndex?: number) => boolean}
   * @param {object} row - 待检查的数据行
   * @param {number} [rowIndex] - 检查位置的行零基索引，部分选择检查仅传入行
   * @returns {boolean} 是否允许选择
   */
  selectable: { type: Function, default: null },
  /**
   * 受控复选行标识，null 表示使用内部选择状态
   * @type {Array<string|number>|null}
   */
  checkedRowKeys: { type: Array, default: null },
  /**
   * 非受控复选状态的初始行标识
   * @type {Array<string|number>}
   */
  defaultCheckedRowKeys: { type: Array, default: () => [] },
  /** 半选状态点击全选时是否选中全部行，否则清空选择 */
  selectOnIndeterminate: { type: Boolean, default: true },
};

// --- 编辑 ---
const editProps = {
  /** 表格编辑触发模式，未设置时禁用编辑 */
  editable: {
    type: String,
    default: undefined,
    /**
     * 检查编辑模式是否属于表格支持的模式集合
     * @param {string} value - 待校验的编辑模式
     * @returns {boolean} 是否支持该模式
     */
    validator(value) {
      return EDITABLE_TYPE.includes(value);
    },
  },
  /** 是否保存首次编辑前的行快照以跟踪数据差异 */
  keepSource: { type: Boolean, default: true },
  /**
   * 设置编辑只读开关或判断行与单元格是否只读
   * @type {boolean|((row: object, column?: object, rowIndex?: number) => boolean)}
   * @param {object} row - 当前数据行
   * @param {object} [column] - 当前列配置，行交互检查不提供
   * @param {number} [rowIndex] - 完整数据视图中的行零基索引，行交互检查不提供
   * @returns {boolean} 是否只读
   */
  readonly: { type: [Boolean, Function], default: false },
  /** 是否在编辑控件失焦时去除字符串首尾空格 */
  trim: { type: Boolean, default: false },
};

// --- 排序 / 筛选 ---
const sortFilterProps = {
  /** 是否跳过本地排序筛选，由调用方提供处理后的数据 */
  remote: { type: Boolean, default: false },
  /**
   * 透传给 UI 适配器筛选弹层的属性，字段由所注册的 Popover 组件决定
   * @type {object|null}
   */
  filterIconPopoverProps: { type: Object, default: null },
  /**
   * 按业务列字段保存单值筛选状态，键及值类型由业务列决定
   * @type {{[field: string]: *}|null}
   * @deprecated 新代码优先使用 `filterOptionValues`（多值）；二者均由管线签名监听
   */
  filterOptionValue: { type: Object, default: null },
  /**
   * 按业务列字段保存多值筛选状态，值类型由业务筛选选项决定（推荐）
   * @type {{[field: string]: Array<*>}|null}
   */
  filterOptionValues: { type: Object, default: null },
  /**
   * 自定义表头排序图标
   * @type {(scope: {
   *   order: 'ascending'|'descending'|null
   * }) => import('vue').VNodeChild}
   * @param {{order: 'ascending'|'descending'|null}} scope - 排序图标状态
   * @param {'ascending'|'descending'|null} scope.order - 当前排序方向，null 表示未排序
   */
  renderSorterIcon: { type: Function, default: null },
  /**
   * 按业务列字段保存受控排序方向，null 或空方向表示取消排序
   * @type {{[field: string]: 'ascending'|'descending'|null}|null}
   */
  sortOrders: { type: Object, default: null },
  /**
   * 自定义表头筛选图标
   * @type {(scope: {
   *   active: boolean,
   *   show: boolean
   * }) => import('vue').VNodeChild}
   * @param {{
   *   active: boolean,
   *   show: boolean
   * }} scope - 筛选图标状态
   * @param {boolean} scope.active - 当前筛选草稿是否包含选中值
   * @param {boolean} scope.show - 筛选弹层是否显示
   */
  renderFilterIcon: { type: Function, default: null },
  /**
   * 通知数据量达到阈值但无法启用 Worker 的回退情况
   * @type {(info: {
   *   reasons: Array<string>,
   *   rowCount: number
   * }) => void}
   * @param {{
   *   reasons: Array<string>,
   *   rowCount: number
   * }} info - Worker 回退信息
   * @param {Array<string>} info.reasons - 无法使用 Worker 的原因列表
   * @param {number} info.rowCount - 当前参与排序筛选的数据行数
   */
  workerFallback: { type: Function, default: null },
  /** 尝试使用 Worker 排序筛选的数据行数阈值 */
  workerThreshold: { type: Number, default: 5000 },
};

// --- 虚拟滚动 ---
const virtualScrollProps = {
  /** 是否同时启用横向和纵向虚拟滚动；为 true 时等价于同时开启纵/横虚滚开关 */
  virtualized: { type: Boolean, default: false },
  /** 是否启用横向列虚拟滚动 */
  virtualScrollX: { type: Boolean, default: false },
  /**
   * 表头是否参与横向列虚拟化
   * 仅在横向虚拟滚动开启时生效
   * 设为 false 时表头渲染全部列，表体仍按视窗列虚拟化
   */
  headerVirtualScrollX: { type: Boolean, default: true },
  /** 是否启用纵向行虚拟滚动 */
  virtualScrollY: { type: Boolean, default: false },
  /** 纵向虚拟视窗上下的缓冲像素数 */
  buffer: { type: Number, default: 100 },
  /** 横向虚拟视窗两侧的缓冲列数 */
  columnBuffer: { type: Number, default: 2 },
  /** 判定滚动停止的延迟，单位为毫秒 */
  throttle: { type: Number, default: 100 },
  /** 虚拟视窗更新的节流间隔，单位为毫秒 */
  updateInterval: { type: Number, default: 0 },
  /** 未测量行的高度估算策略 */
  estimateRowHeight: {
    type: String,
    default: 'fixed',
    /**
     * 检查虚拟滚动行高估算模式
     * @param {string} v - 行高估算模式
     * @returns {boolean} 是否支持该模式
     */
    validator: (v) => ['fixed', 'average', 'firstMeasured'].includes(v),
  },
  /** 表头区域高度，数字按像素处理 */
  headerHeight: { type: [Number, String], default: undefined },
};

// --- 无限滚动 ---
const infiniteScrollProps = {
  /** 是否在表体接近底部时请求加载更多数据 */
  infiniteScroll: { type: Boolean, default: false },
  /** 触发无限加载时距内容底部的像素阈值 */
  infiniteDistance: { type: Number, default: 80 },
  /** 无限加载进行中的默认提示文本 */
  infiniteLoadingText: { type: String, default: '' },
  /** 是否暂停无限滚动加载请求 */
  infiniteDisabled: { type: Boolean, default: false },
};

// --- 树形 ---
const treeProps = {
  /**
   * 树形行的子行字段、懒加载标记字段与父子复选策略
   * @type {{
   *   children?: string,
   *   hasChildren?: string,
   *   checkStrictly?: boolean
   * }}
   */
  treeProps: {
    type: Object,
    default: () => ({
      /** 保存子行列表的业务字段名 */
      children: 'children',
      /** 标记尚有未加载子行的业务字段名 */
      hasChildren: 'hasChildren',
      /** 是否禁用父子行之间的复选联动 */
      checkStrictly: false,
    }),
  },
  /** 树形子行每级缩进的像素数 */
  indent: { type: Number, default: 16 },
  /** 是否使用包含父级序号的树形行序号 */
  treeIndex: { type: Boolean, default: false },
  /**
   * @deprecated 预留：未加载树节点是否可选；当前核心未读取该开关
   */
  allowCheckingNotLoaded: { type: Boolean, default: false },
  /** 是否对标记有子行的树节点启用懒加载 */
  lazy: { type: Boolean, default: false },
  /**
   * 懒加载树形子行；可返回 `Promise<Array<object>>`，亦可调用 resolve
   * @type {(
   *   row: object,
   *   treeNode: {
   *     expanded?: boolean,
   *     loading?: boolean,
   *     level: number,
   *     indent?: number
   *   },
   *   resolve: (children: Array<object>) => void
   * ) => void|Promise<Array<object>|void>}
   * @param {object} row - 待加载子行的父行
   * @param {{
   *   expanded?: boolean,
   *   loading?: boolean,
   *   level: number,
   *   indent?: number
   * }} treeNode - 树节点状态
   * @param {(children: Array<object>) => void} resolve - 传入子行数组并写入 row 的 children 字段
   */
  load: { type: Function, default: null },
};

// --- 汇总行 ---
const summaryProps = {
  /** 是否显示列汇总行 */
  showSummary: { type: Boolean, default: false },
  /** 默认汇总行首列的标签文本 */
  sumText: { type: String, default: 'Sum' },
  /** 汇总行显示在表体顶部或底部 */
  summaryPlacement: {
    type: String,
    default: 'bottom',
    /**
     * 检查汇总行是否放置在顶部或底部
     * @param {string} v - 汇总行位置
     * @returns {boolean} 是否支持该位置
     */
    validator: (v) => ['top', 'bottom'].includes(v),
  },
  /**
   * 自定义一行或多行汇总值（支持一维数组或二维多行）
   * @type {(scope: {
   *   columns: Array<object>,
   *   data: Array<object>
   * }) => Array<*>|Array<Array<*>>}
   * @param {{
   *   columns: Array<object>,
   *   data: Array<object>
   * }} scope - 汇总计算作用域
   * @param {Array<object>} scope.columns - 完整叶子列配置列表（含 property 别名指向 prop）
   * @param {Array<object>} scope.data - 参与汇总的筛选排序后数据行
   * @returns {Array<*>|Array<Array<*>>} 单行或多数汇总单元格值
   */
  summaryMethod: { type: Function, default: null },
};

// --- 拖拽排序 ---
const dragProps = {
  /** 是否启用行拖拽排序 */
  rowDrag: { type: Boolean, default: false },
  /** 是否启用列拖拽排序 */
  columnDrag: { type: Boolean, default: false },
  /**
   * 透传给 Sortable 的拖拽配置，内部接管 onStart、onMove、onEnd
   * @type {import('sortablejs').Options|null}
   */
  sortableOptions: { type: Object, default: null },
  /**
   * 自定义行拖拽手柄图标
   * @type {(scope: {
   *   row: object,
   *   column: object
   * }) => import('vue').VNodeChild}
   * @param {{
   *   row: object,
   *   column: object
   * }} scope - 拖拽图标作用域
   * @param {object} scope.row - 当前数据行或分组行
   * @param {object} scope.column - 拖拽手柄所在列配置
   */
  renderDragIcon: { type: Function, default: null },
};

/**
 * props 分区锁：键集合与下方 spread 顺序须保持一致；物理拆 props/* 前以此 + 单测锁定边界。
 * @type {Readonly<{
 *   layout: object,
 *   appearance: object,
 *   data: object,
 *   state: object,
 *   sortFilter: object,
 *   pagination: object,
 *   selection: object,
 *   edit: object,
 *   expand: object,
 *   tree: object,
 *   virtualScroll: object,
 *   infiniteScroll: object,
 *   summary: object,
 *   drag: object,
 *   render: object
 * }>}
 */
export const clarityTablePropPartitions = Object.freeze({
  layout: layoutProps,
  appearance: appearanceProps,
  data: dataProps,
  state: stateProps,
  sortFilter: sortFilterProps,
  pagination: paginationProps,
  selection: selectionProps,
  edit: editProps,
  expand: expandProps,
  tree: treeProps,
  virtualScroll: virtualScrollProps,
  infiniteScroll: infiniteScrollProps,
  summary: summaryProps,
  drag: dragProps,
  render: renderProps,
});

export const clarityTableProps = {
  /**
   * 当前表格启用的插件实例列表，未提供时读取应用注入的插件
   * props 的键和运行时定义由各插件决定，setup 接收表格插件上下文
   * @type {Array<{
   *   name: string,
   *   apiVersion: number,
   *   props?: {[name: string]: import('vue').Prop<unknown>},
   *   setup: (ctx: object) => void|object
   * }>|undefined}
   */
  plugins: { type: Array, default: undefined },
  ...layoutProps,
  ...appearanceProps,
  ...dataProps,
  ...stateProps,
  ...sortFilterProps,
  ...paginationProps,
  ...selectionProps,
  ...editProps,
  ...expandProps,
  ...treeProps,
  ...virtualScrollProps,
  ...infiniteScrollProps,
  ...summaryProps,
  ...dragProps,
  ...renderProps,
};

/** 运行时表格 props 定义对象 */
export default clarityTableProps;
