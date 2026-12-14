import { COLUMN_INDEX, COLUMN_KEY } from './constants/column.js';
export type {
  TableActionValue,
  TableAction,
  TableActionPlan,
  TableActionState,
  TableActionHost,
  TableActionContext,
  TableActionAuditEvent,
} from './table-action-plan';
export { THEME_SCOPE_KEY } from './constants/theme.js';
/**
 * 样式属性
 */
type CSSProperties = import('vue').CSSProperties;
/**
 * 可渲染内容
 */
type VNodeChild = import('vue').VNodeChild;

/** 右键菜单的公开属性 */
export interface ContextMenuProps {
  /** 是否显示 */
  visible?: boolean;
  /** 横向坐标 */
  x?: number;
  /** 纵向坐标 */
  y?: number;
  /** 最大高度 */
  maxHeight?: number;
  /** 菜单项列表 */
  items?: ContextMenuItem[];
  /**
   * 通知可用叶子菜单项被选择
   * @param item - 被选择的菜单项
   */
  onSelect?: (item: ContextMenuItem) => void;
  /** 请求关闭时通知 */
  onClose?: () => void;
}

/** 右键菜单组件 */
export type ContextMenuComponent = ComponentContract<ContextMenuProps>;

/** 标题文本的公开属性 */
export interface TypographyTitleProps extends TypographyProps {
  /** 标题级别 */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
}

/** 核心文本组件 */
export type TypographyComponent = ComponentContract<
  TypographyProps,
  {},
  { default?: () => VNodeChild }
>;
/** 标题文本组件 */
export type TypographyTitleComponent = ComponentContract<
  TypographyTitleProps,
  {},
  { default?: () => VNodeChild }
>;
/** 段落文本组件（与核心文本同契约） */
export type TypographyParagraphComponent = TypographyComponent;
/** 链接文本组件（与核心文本同契约） */
export type TypographyLinkComponent = TypographyComponent;
/** 行内文本组件（与核心文本同契约） */
export type TypographyTextComponent = TypographyComponent;
/**
 * 默认行数据
 */
export type RowData = Record<string, unknown>;
/**
 * 行标识
 */
export type RowKey = string | number;
/**
 * 排序状态
 */
export type SortOrder = 'ascending' | 'descending' | false;
/**
 * 数字格式
 */
export type NumberFormat = string | NumberFormatOptions;
/**
 * 数字格式配置
 */
type NumberFormatOptions = {
  /**
   * 格式类型
   */
  type?: string;
  /**
   * 小数位数
   */
  digits?: number;
  /**
   * 货币代码
   */
  currency?: string;
  /**
   * 格式模式
   */
  pattern?: string;
};
/** 从监听器属性提取 Vue 实例事件，保留事件名及参数类型 */
type ComponentEvents<P> = {
  [K in keyof P as K extends `on${infer Event}`
    ? NonNullable<P[K]> extends (...args: any[]) => any
      ? Uncapitalize<Event>
      : never
    : never]-?: Extract<NonNullable<P[K]>, (...args: any[]) => any>;
};

/** 关联组件属性、公开实例、事件与作用域插槽。 */
export type ComponentContract<
  P,
  B extends object = {},
  S extends object = {},
> = import('vue').DefineComponent<
  P,
  B,
  {},
  {},
  {},
  import('vue').ComponentOptionsMixin,
  import('vue').ComponentOptionsMixin,
  keyof ComponentEvents<P> extends never ? [] : ComponentEvents<P>,
  string,
  import('vue').PublicProps,
  Readonly<P>,
  {},
  import('vue').SlotsType<S>
>;

/** 可通过 app.use 安装的 Vue 组件。 */
export type InstallableComponent<
  P,
  E extends object = object,
  S extends object = {},
> = ComponentContract<P, E, S> & InstallableComponentOptions;
/**
 * 创建可安装组件实例。
 */
type InstallableComponentConstructor<
  P,
  E extends object = object,
> = new () => import('vue').ComponentPublicInstance<P> & E;
/**
 * 组件安装能力。
 */
type InstallableComponentOptions = {
  /**
   * 安装组件
   */
  install: (app: import('vue').App, name?: string) => void;
};
/**
 * 单元格渲染上下文。
 */
export interface CellContext<R extends object = RowData> {
  /**
   * 行数据
   */
  row: R;
  /**
   * 列配置
   */
  column: TableColumn<R>;
  /**
   * 行索引。插件钩子中含义见 `PluginCellOptions.dataIndex` 注释：
   * `cell.state` 为窗口渲染索引；多数渲染类钩子已规范为数据视图索引。
   */
  rowIndex: number;
  /**
   * 列索引
   */
  columnIndex: number;
  /**
   * 单元格值
   */
  value?: unknown;
}
/**
 * 列配置，允许插件通过接口合并扩展。
 */
type ColumnSymbols<R extends object = RowData> = {
  [COLUMN_INDEX]?: number;
  [COLUMN_KEY]?: string;
  'v-if'?: boolean;
};
/**
 * 列配置的公开字段。
 */
export interface TableColumn<R extends object = RowData>
  extends ColumnSymbols<R>,
    TableColumnOptions<R> {}
/**
 * 列配置选项。
 */
type TableColumnOptions<R extends object = RowData> = {
  /**
   * 数据字段
   */
  prop?: string;
  /**
   * 列标识
   */
  key?: string;
  /**
   * 表头内容
   */
  label?: string | ColumnLabel;
  /**
   * 特殊列类型
   */
  type?: 'selection' | 'radio' | 'index' | 'expand' | 'drag' | 'sparkline';
  /**
   * 迷你图列配置；完整别名见 `@claritynexus/plugin-sparkline` 的 `SparklineOptions`
   */
  sparkline?:
    | boolean
    | 'line'
    | 'bar'
    | 'area'
    | 'hbar'
    | 'winloss'
    | 'pie'
    | 'bullet'
    | {
        variant?:
          | 'line'
          | 'bar'
          | 'area'
          | 'hbar'
          | 'winloss'
          | 'pie'
          | 'bullet';
        width?: number;
        height?: number;
        domain?: [number, number];
        ariaLabel?: string;
        lineWidth?: number;
        color?: string;
        showMarkers?: boolean;
        markerRadius?: number;
        markerColor?: string;
        positiveColor?: string;
        negativeColor?: string;
        referenceLines?: Array<
          number | { value: number; color?: string; dash?: string }
        >;
        xField?: string;
        yField?: string;
        contextCallback?: (info: {
          row: R;
          column: TableColumn<R>;
          rowIndex: number;
          renderingOptions?: Record<string, unknown>;
        }) => Record<string, unknown> | null | undefined;
        fillOpacity?: number;
        series?: number[][];
        seriesColors?: string[];
        innerRadius?: number;
        targetWidth?: number;
      };
  /**
   * 子列
   */
  children?: TableColumn<R>[];
  /**
   * 列宽
   */
  width?: number | string;
  /**
   * 最小列宽
   */
  minWidth?: number | string;
  /**
   * 最大列宽
   */
  maxWidth?: number | string;
  /**
   * 弹性宽度权重
   */
  flex?: number;
  /**
   * 固定列位置
   */
  fixed?: boolean | 'left' | 'right';
  /**
   * 单元格对齐方式
   */
  align?: 'left' | 'center' | 'right';
  /**
   * 表头对齐方式
   */
  headerAlign?: 'left' | 'center' | 'right';
  /**
   * 是否允许调整列宽
   */
  resizable?: boolean;
  /**
   * 排序模式
   */
  sortable?: boolean | 'custom';
  /**
   * 排序状态顺序
   */
  sortOrders?: SortOrder[];
  /**
   * 行排序比较函数
   */
  sortMethod?: (a: R, b: R) => number;
  /**
   * 单元格排序比较函数
   */
  compare?: ColumnCompare<R>;
  /**
   * 排序取值字段或函数
   */
  sortBy?: string | string[] | ((row: R) => unknown);
  /**
   * 筛选选项
   */
  filters?: ColumnFilterOption[];
  /**
   * 选项值匹配函数；运行时为 `(value, row)`，与 filterMethod 的三参签名不同
   */
  filter?: (value: unknown, row: R) => boolean;
  /**
   * 筛选选项匹配函数
   */
  filterMethod?: ColumnFilterMethod<R>;
  /**
   * 是否允许多选筛选
   */
  filterMultiple?: boolean;
  /**
   * 已选筛选值
   */
  filteredValue?: unknown[];
  /**
   * 是否启用筛选
   */
  filterable?: boolean;
  /**
   * 单元格格式化函数
   */
  formatter?: ColumnFormatter<R>;
  /**
   * 单元格渲染函数
   */
  renderCell?: (context: CellContext<R>) => VNodeChild;
  /**
   * 表头渲染函数
   */
  renderHeader?: (context: ColumnHeaderContext<R>) => VNodeChild;
  /**
   * 数字格式
   */
  format?: NumberFormat;
  /**
   * 是否可编辑
   */
  editable?: boolean | ((row: R) => boolean);
  /**
   * 是否只读
   */
  readonly?: boolean | ((row: R) => boolean);
  /**
   * 是否必填
   */
  required?: boolean;
  /**
   * 校验或条件规则
   */
  rules?: (ValidationRule | CellRule)[];
  /**
   * 条件装饰规则
   */
  conditions?: CellRule[];
  /**
   * 是否提示溢出内容
   */
  showOverflowTooltip?: boolean;
  /**
   * 自定义溢出提示内容（优先于表级 `tooltipFormatter`）
   */
  tooltipFormatter?: (scope: {
    row: R;
    column: TableColumn<R>;
    cellValue: unknown;
  }) => VNodeChild;
  /**
   * 单元格类名
   */
  className?: string;
  /**
   * 表头类名
   */
  labelClassName?: string;
  /**
   * 是否显示列
   */
  vIf?: boolean;
  /**
   * 是否允许拖拽
   */
  drag?: boolean;
  /**
   * 行是否可选（selection 列）
   */
  selectable?: (row: R, rowIndex: number) => boolean;
  /**
   * EP 兼容字段；核心未读取。非受控勾选默认按 rowKey Set 跨数据源保留，
   * 不能靠此开关实现 EP「false 时刷新清空」策略。
   */
  reserveSelection?: boolean;
  /**
   * 聚合方式
   */
  aggregate?: 'sum' | 'avg' | 'count' | ColumnAggregate<R>;
};
/**
 * 对象形式的列标题。
 */
type ColumnLabel = {
  /**
   * 标题文本
   */
  title: string;
};
/**
 * 列筛选选项。
 */
type ColumnFilterOption = {
  /**
   * 显示文本
   */
  text: string;
  /**
   * 筛选值
   */
  value: unknown;
};
/**
 * 表头渲染上下文。
 */
type ColumnHeaderContext<R extends object = RowData> = {
  /**
   * 列配置
   */
  column: TableColumn<R>;
  /**
   * 列索引
   */
  $index: number;
};
/**
 * 比较单元格提取值；第三参为排序方向（与运行时 sortByField 一致）。
 */
type ColumnCompare<R extends object = RowData> = (
  a: unknown,
  b: unknown,
  order: 'ascending' | 'descending',
) => number;
/**
 * 判断行是否匹配列筛选值。
 */
type ColumnFilterMethod<R extends object = RowData> = (
  value: unknown,
  row: R,
  column: TableColumn<R>,
) => boolean;
/**
 * 格式化列单元格内容。
 */
type ColumnFormatter<R extends object = RowData> = (
  row: R,
  column: TableColumn<R>,
  value?: unknown,
  index?: number | undefined,
) => VNodeChild;
/**
 * 聚合指定列的行数据。
 */
type ColumnAggregate<R extends object = RowData> = (
  rows: R[],
  prop: string,
) => unknown;
/**
 * 自定义单元格校验。
 */
type CellValidator = (
  rule: ValidationRule,
  value: unknown,
  callback: (error?: Error | string) => void,
) => void | boolean | Error | Promise<void>;
/**
 * 异步校验单元格。
 */
type AsyncCellValidator = (
  rule: ValidationRule,
  value: unknown,
) => Promise<void>;
/**
 * 单元格校验规则。
 */
export interface ValidationRule {
  /**
   * 是否必填
   */
  required?: boolean;
  /**
   * 校验消息
   */
  message?: string;
  /**
   * 校验类型
   */
  type?: string;
  /**
   * 最小值
   */
  min?: number;
  /**
   * 最大值
   */
  max?: number;
  /**
   * 长度
   */
  len?: number;
  /**
   * 匹配模式
   */
  pattern?: RegExp;
  /**
   * 枚举值
   */
  enum?: unknown[];
  /**
   * 自定义校验
   */
  validator?: CellValidator;
  /**
   * 异步校验
   */
  asyncValidator?: AsyncCellValidator;
}
/**
 * 单元格条件规则。
 */
export interface CellRule {
  /**
   * 字段
   */
  field?: string;
  /**
   * 规则类型
   */
  type?:
    | 'greaterThan'
    | 'lessThan'
    | 'greaterThanOrEqual'
    | 'lessThanOrEqual'
    | 'between'
    | 'equal'
    | 'notEqual'
    | 'contains'
    | 'empty'
    | 'notEmpty'
    | 'duplicate'
    | 'colorScale'
    | 'dataBar';
  /**
   * 比较符
   */
  op?:
    | '>'
    | '>='
    | '<'
    | '<='
    | '='
    | '=='
    | '!='
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'eq'
    | 'neq';
  /**
   * 比较值
   */
  value?: unknown;
  /**
   * 最小值
   */
  min?: number;
  /**
   * 最大值
   */
  max?: number;
  /**
   * 样式
   */
  style?: CSSProperties;
  /**
   * 类名
   */
  className?: string;
  /**
   * 最小值颜色
   */
  minColor?: string;
  /**
   * 最大值颜色
   */
  maxColor?: string;
  /**
   * 颜色
   */
  color?: string;
}
/**
 * 插件扩展属性，保留接口合并能力。
 */
export interface TableFeatureProps<R extends object = RowData> {
  /**
   * 是否启用查找面板、快捷键和命中高亮
   */
  find?: boolean;
  /**
   * 自定义 CSV 单元格内容
   */
  getCsvCell?: (value: unknown, row: R, column: TableColumn<R>) => string;
  /**
   * 自定义 CSV 表头
   */
  getCsvHeader?: (column: TableColumn<R>) => string | { title: string };
  /**
   * 主从表配置
   */
  masterDetail?: object | null;
  /**
   * 选区能力
   */
  rangeSelection?: boolean | object;
  /**
   * 选区写入
   */
  rangeWrite?: object;
  /**
   * 选区图表
   */
  rangeChart?: boolean | object;
  /**
   * 选区统计
   */
  rangeStats?: boolean | object;
  /**
   * 选区填充
   */
  rangeFill?: boolean | object;
  /**
   * 透视配置
   */
  pivot?: object | null;
  /**
   * 配置栏模式
   */
  pivotPanel?: 'immediate' | 'draft' | false;
  /**
   * 表格级条件格式规则
   */
  cellRules?: CellRule[];
  /**
   * 透视指标条件格式规则
   */
  pivotCellRules?: Array<{
    valueId: string;
    type: 'colorScale' | 'dataBar' | 'iconSet';
    scope?: 'leaf' | 'subtotal' | 'total' | 'all';
    min?: number;
    max?: number;
    minColor?: string;
    maxColor?: string;
    scheme?: string;
    color?: string;
    icons?: string[];
    style?: import('vue').CSSProperties;
  }>;
}
export interface TableCapabilities {}
/**
 * 插件单元格上下文。
 */
export interface PluginCellContext extends CellContext, PluginCellOptions {}
/**
 * 插件单元格附加信息。
 */
type PluginCellOptions = {
  /**
   * 列标识
   */
  columnKey: string;
  /**
   * 完整数据视图零基索引（虚滚下与窗口 `rowIndex` 可能不同）。
   * `cell.state` 同时提供窗口 `rowIndex` 与本字段；选区 / 查找等请用 `dataIndex`。
   * `cell.renderer` 等渲染钩子中 `rowIndex` 与 `dataIndex` 均已规范为数据视图索引。
   */
  dataIndex?: number;
};
/**
 * 单元格状态。
 */
export interface CellState {
  /**
   * 单元格类名
   */
  class?: unknown;
  /**
   * 是否选中
   */
  selected?: boolean;
}
/**
 * 单元格装饰。
 */
export interface CellDecoration {
  /**
   * 单元格样式
   */
  style?: CSSProperties;
  /**
   * 单元格类名
   */
  className?: string;
  /**
   * 是否覆盖已有装饰
   */
  override?: boolean;
}
/**
 * 菜单上下文。
 */
export interface MenuContext {
  /**
   * 行数据
   */
  row: RowData;
  /**
   * 列配置
   */
  column: TableColumn | null;
  /**
   * 单元格元素
   */
  cell: HTMLElement;
  /**
   * 行元素
   */
  rowEl: HTMLElement;
  /**
   * 鼠标事件
   */
  event: MouseEvent;
  /**
   * 显示值
   */
  value: string;
}
/**
 * 菜单操作。
 */
export type MenuActions = Record<string, (context: MenuContext) => unknown>;
/**
 * 表格插件钩子签名。带点的键使用类型字面量，避免被解析为嵌套属性。
 */
export interface TablePluginHooks {
  'header.affordance': (context: PluginColumnContext) => VNodeChild;
  'header.click': HeaderClickHook;
  'cell.prefix': (context: PluginCellContext) => VNodeChild;
  'cell.renderer': (context: PluginCellContext) => VNodeChild;
  'cell.state': CellStateHook;
  'cell.decoration': CellDecorationHook;
  'cell.requiresContent': CellRequiresContentHook;
  'cell.displayContent': CellDisplayContentHook;
  'row.expandedContent': (context: ExpandedContentContext) => VNodeChild;
  'body.focusOverlay': (context: FocusOverlayContext) => VNodeChild;
  'menu.items': MenuItemsHook;
  'menu.actions': (actions: MenuActions) => MenuActions;
}
/**
 * 插件列上下文。
 */
type PluginColumnContext = {
  /**
   * 列配置
   */
  column: TableColumn;
};
/**
 * 展开行内容上下文。
 */
type ExpandedContentContext = {
  /**
   * 行数据
   */
  row: RowData;
  /**
   * 行索引
   */
  rowIndex: number;
  /**
   * 列配置
   */
  column: TableColumn;
};
/**
 * 焦点区域。
 */
type FocusBox = {
  /**
   * 起始行
   */
  rowStart: number;
  /**
   * 结束行
   */
  rowEnd: number;
  /**
   * 列标识
   */
  keys: string[];
  /**
   * 是否仅显示焦点
   */
  focusOnly: boolean;
};
/**
 * 焦点覆盖层上下文。
 */
type FocusOverlayContext = {
  /**
   * 宿主元素
   */
  hostRef: import('vue').Ref<HTMLElement | null>;
  /**
   * 焦点区域
   */
  focusBox: FocusBox | null;
};
/**
 * 菜单项钩子上下文。
 */
type MenuItemsContext = {
  /**
   * 翻译函数
   */
  t: (key: string) => string;
  /**
   * 菜单上下文
   */
  context: MenuContext;
};
/**
 * 装饰表头点击处理器。
 */
type HeaderClickHook = (
  handler: (column: TableColumn, event: MouseEvent) => void,
) => (column: TableColumn, event: MouseEvent) => void;
/**
 * 装饰单元格状态。
 */
type CellStateHook = (
  state: CellState,
  context: PluginCellContext,
) => CellState;
/**
 * 装饰单元格样式。
 */
type CellDecorationHook = (
  decoration: CellDecoration | null,
  context: PluginCellContext,
) => CellDecoration | null;
/**
 * 判断单元格是否需要基础内容。
 */
type CellRequiresContentHook = (
  required: boolean,
  context: PluginColumnContext,
) => boolean;
/**
 * 装饰单元格显示内容。
 */
type CellDisplayContentHook = (
  content: VNodeChild,
  context: Omit<PluginCellContext, 'columnIndex'>,
) => VNodeChild;
/**
 * 装饰菜单项。
 */
type MenuItemsHook = (
  items: MenuItem[],
  context: MenuItemsContext,
) => MenuItem[];
/**
 * 插件早期与晚期绑定上下文。
 */
export interface TablePluginContext {
  /**
   * 菜单操作
   */
  actions: Record<string, () => void | Promise<void>>;
  /**
   * 注册端口
   */
  register(name: string, impl: (...args: never[]) => unknown): void;
  /**
   * 调用端口
   */
  call: PluginHost['call'];
  /**
   * 查询端口
   */
  has: PluginHost['has'];
  /**
   * 注册钩子
   */
  hook: PluginHookRegistrar;
  /**
   * 注册插槽
   */
  slot(name: string, render: (props?: object) => unknown): void;
  /**
   * 暴露方法
   */
  expose(name: string, method: (...args: never[]) => unknown): void;
  /**
   * 提供依赖
   */
  provide: PluginHost['provide'];
  /**
   * 注入依赖
   */
  inject: PluginHost['inject'];
  /**
   * 上报错误
   */
  reportError(error: unknown): void;
  /**
   * 表格属性
   */
  props?: TableProps;
  /**
   * 事件触发器
   */
  emit?: (...args: never[]) => void;
  /**
   * 晚期绑定的表格能力
   */
  table?: PluginTable;
}
/**
 * 注册具名或自定义钩子；泛型重载保留钩子名与参数的关联。
 */
type PluginHookRegistrar = NamedPluginHookRegistrar & CustomPluginHookRegistrar;
/**
 * 注册已声明的具名钩子。
 */
type NamedPluginHookRegistrar = <K extends keyof TablePluginHooks>(
  name: K,
  fn: TablePluginHooks[K],
) => void;
/**
 * 注册自定义钩子。
 */
type CustomPluginHookRegistrar = (
  name: string,
  fn: (...args: never[]) => unknown,
) => void;
/**
 * 插件宿主端口与依赖能力。
 */
type PluginHost = {
  /**
   * 调用端口
   */
  call(name: string, ...args: unknown[]): unknown;
  /**
   * 查询端口
   */
  has(name: string): boolean;
  /**
   * 注入依赖
   */
  inject(key: string, fallback?: unknown): unknown;
  /**
   * 提供依赖
   */
  provide(key: string, value: unknown): void;
};
/**
 * 表格数据源。
 */
type TableDataSource<R extends object = RowData> = {
  /**
   * 行数据
   */
  data: R[];
  /**
   * 总行数
   */
  total: number;
};
/**
 * 插件设置的数据源。
 */
type PluginDataSource = {
  /**
   * 行数据
   */
  data: RowData[];
  /**
   * 总行数
   */
  total?: number;
};
/**
 * 表格视图状态。
 */
type TableViewState = {
  /**
   * 是否排序
   */
  sorting: boolean;
  /**
   * 是否筛选
   */
  filtering: boolean;
  /**
   * 是否远程模式
   */
  remote: boolean;
  /**
   * 是否使用覆盖结果
   */
  overlay: boolean;
};
/**
 * 插件晚期绑定的表格能力。
 */
type PluginTable = {
  /**
   * 表格属性
   */
  props: TableProps;
  /**
   * 表格列
   */
  tableColumns: import('vue').Ref<TableColumn[]>;
  /**
   * 数据源
   */
  dataSource: TableDataSource;
  /**
   * 筛选结果
   */
  filteredData: import('vue').Ref<RowData[]>;
  /**
   * 覆盖结果
   */
  overlayResult: import('vue').Ref<object | null>;
  /**
   * 分页结果
   */
  pagedData?: import('vue').Ref<RowData[]>;
  /**
   * 子节点字段
   */
  childrenKey?: import('vue').Ref<string>;
  /**
   * 设置数据源
   */
  setDataSource(source: PluginDataSource): void;
  /**
   * 保存整表快照
   */
  pushTableSnapshot?(): void;
  /**
   * 列配置
   */
  columns: import('vue').Ref<TableColumn[]>;
  /**
   * 叶子列
   */
  allLeafColumns: import('vue').Ref<TableColumn[]>;
  /**
   * 行变更版本
   */
  rowEpoch: import('vue').Ref<number>;
  /**
   * 表格元素
   */
  tableElRef: import('vue').Ref<HTMLElement | null>;
  /**
   * 当前行索引
   */
  activeRow: import('vue').Ref<number>;
  /**
   * 当前列标识
   */
  activeColumnKey: import('vue').Ref<string>;
  /**
   * 显示单元格
   */
  revealCell(rowIndex: number, columnKey: string): void;
  /**
   * 聚焦单元格
   */
  focusAt(rowIndex: number, columnKey: string): void;
  /**
   * 替换行字段
   */
  replaceRowValue(row: RowData, prop: string, value: unknown): RowData;
  /**
   * 执行编辑批次并返回回调结果
   */
  runEditBatch<T>(callback: () => T): T;
  /**
   * 执行插入批次并返回回调结果
   */
  runInsertRowsBatch<T>(rows: RowData[], callback: (rows: RowData[]) => T): T;
  /**
   * 获取源行
   */
  getSourceRows(): RowData[];
  /**
   * 获取视图状态
   */
  getViewState(): TableViewState;
  /**
   * 撤销编辑
   */
  undo(): boolean;
  /**
   * 重做编辑
   */
  redo(): boolean;
  /**
   * 插件宿主
   */
  host?: PluginHost;
};
/**
 * 执行编辑事务并保留回调返回类型。
 */
type EditBatch = <T>(callback: () => T) => T;
/**
 * 执行新增行事务并保留回调返回类型。
 */
type InsertRowsBatch = <T>(
  rows: RowData[],
  callback: (rows: RowData[]) => T,
) => T;
/**
 * 表格插件。
 */
export interface TablePlugin {
  /**
   * 插件名称
   */
  name: string;
  /**
   * API 版本
   */
  apiVersion: 1;
  /**
   * 安装插件
   */
  setup(context: TablePluginContext): void;
}
/**
 * 表格菜单项。
 */
export interface MenuItem {
  /**
   * 菜单标识
   */
  key: string;
  /**
   * 菜单文本
   */
  label?: string;
  /**
   * 是否禁用
   */
  disabled?: boolean | ((context: MenuContext) => boolean);
  /**
   * 是否隐藏
   */
  hidden?: boolean | ((context: MenuContext) => boolean);
  /**
   * 是否显示分隔线
   */
  divided?: boolean;
  /**
   * 是否要求具名操作
   */
  requiresAction?: boolean;
  /**
   * 子菜单
   */
  children?: MenuItem[];
  /**
   * 点击处理器
   */
  onClick?: (context: MenuContext) => void | Promise<void>;
  /**
   * 是否为分隔项
   */
  divider?: boolean;
  /**
   * 菜单操作
   */
  action?: () => void;
}
/**
 * 表格组件属性。
 */
export interface TableProps<R extends object = RowData>
  extends TableFeatureProps<R>,
    TablePropsOptions<R> {}
/**
 * 表格基础属性。
 */
type TablePropsOptions<R extends object = RowData> = {
  /**
   * 编辑历史回放通知
   */
  onEditHistoryChange?: (change: EditHistoryChange<R>) => void;
  /**
   * 插件列表
   */
  plugins?: TablePlugin[];
  /**
   * 列配置
   */
  columns?: TableColumn<R>[];
  /**
   * 行数据
   */
  data?: R[];
  /**
   * 总行数
   */
  total?: number;
  /**
   * 行标识字段或函数
   */
  rowKey?: string | ((row: R) => RowKey);
  /**
   * 尺寸
   */
  size?: 'default' | 'small' | 'large';
  /** 表格视觉主题 */
  theme?: 'default' | 'spreadsheet';
  /**
   * 高度
   */
  height?: number | string;
  /**
   * 最大高度
   */
  maxHeight?: number | string;
  /**
   * 最小高度
   */
  minHeight?: number | string;
  /**
   * 是否使用弹性高度
   */
  flexHeight?: boolean;
  /**
   * 是否适配容器宽度
   */
  fit?: boolean;
  /**
   * 表格布局
   */
  tableLayout?: 'fixed' | 'auto';
  /**
   * 是否显示表头
   */
  showHeader?: boolean;
  /**
   * 是否始终显示滚动条
   */
  scrollbarAlwaysOn?: boolean;
  /**
   * 是否反向放置横向滚动条
   */
  reverseHorizontalScrollbar?: boolean;
  /**
   * 是否显示边框
   */
  bordered?: boolean;
  /**
   * 是否显示斑马纹
   */
  stripe?: boolean;
  /**
   * 表头行类名
   */
  headerRowClassName?: string | ((context: HeaderRowContext<R>) => string);
  /**
   * 表头行样式
   */
  headerRowStyle?:
    | CSSProperties
    | ((context: HeaderRowContext<R>) => CSSProperties);
  /**
   * 表头单元格类名
   */
  headerCellClassName?: string | ((context: CellContext<R>) => string);
  /**
   * 表头单元格样式
   */
  headerCellStyle?:
    | CSSProperties
    | ((context: CellContext<R>) => CSSProperties);
  /**
   * 行类名
   */
  rowClassName?: string | ((context: RowContext<R>) => string);
  /**
   * 行样式
   */
  rowStyle?: CSSProperties | ((context: RowContext<R>) => CSSProperties);
  /**
   * 单元格类名
   */
  cellClassName?: string | ((context: CellContext<R>) => string);
  /**
   * 单元格样式
   */
  cellStyle?: CSSProperties | ((context: CellContext<R>) => CSSProperties);
  /**
   * 分组配置
   */
  groupBy?: string | string[] | ((row: R) => unknown) | TableGroupOptions<R>;
  /**
   * 展开分组标识
   */
  expandedGroupKeys?: RowKey[];
  /**
   * 是否加载中
   */
  loading?: boolean;
  /**
   * 是否高亮当前行
   */
  highlightCurrentRow?: boolean;
  /**
   * 当前行标识
   */
  currentRowKey?: RowKey;
  /**
   * 受控悬停行标识；未提供时由内部 mouseover 维护
   */
  hoverKey?: RowKey | null;
  /**
   * 是否启用键盘操作
   */
  keyboard?: boolean;
  /**
   * 是否启用单元格焦点
   */
  cellFocus?: boolean;
  /**
   * 是否允许调整行高
   */
  rowResize?: boolean;
  /**
   * 上下文菜单
   */
  contextMenu?:
    | boolean
    | MenuItem[]
    | ((context: CellContext<R>) => MenuItem[]);
  /**
   * 空单元格文本
   */
  cellEmptyText?: string;
  /**
   * 空表格文本
   */
  emptyText?: string;
  /**
   * 是否提示溢出内容
   */
  showOverflowTooltip?: boolean;
  /**
   * 提示主题
   */
  tooltipEffect?: 'dark' | 'light';
  /**
   * 提示配置
   */
  tooltipOptions?: Record<string, unknown>;
  /**
   * 自定义溢出提示内容；列级 `tooltipFormatter` 优先
   */
  tooltipFormatter?: (scope: {
    row: R;
    column: TableColumn<R>;
    cellValue: unknown;
  }) => VNodeChild;
  /**
   * 单元格格式化函数
   */
  formatter?: TableFormatter<R>;
  /**
   * 单元格渲染函数
   */
  renderCell?: (context: CellContext<R>) => VNodeChild;
  /**
   * 展开图标渲染函数
   */
  renderExpandIcon?: (context: ExpandIconContext<R>) => VNodeChild;
  /**
   * 行元素属性
   */
  rowProps?: (row: R, rowIndex: number) => Record<string, unknown>;
  /**
   * 单元格元素属性
   */
  cellProps?: TableCellProps<R>;
  /**
   * 单元格合并函数
   */
  spanMethod?: (context: CellContext<R>) => CellSpan | [number, number];
  /**
   * 分页显示模式
   */
  pager?: boolean | string;
  /**
   * 当前页
   */
  pageNo?: number;
  /**
   * 每页行数
   */
  pageSize?: number;
  /**
   * 可选每页行数
   */
  pageSizes?: number[];
  /**
   * 分页字段映射
   */
  fields?: PaginationFields;
  /**
   * 筛选后的分页策略
   */
  paginationBehaviorOnFilter?: 'first' | 'current';
  /**
   * 单页时是否显示分页
   */
  paginateSinglePage?: boolean;
  /**
   * 展开行标识
   */
  expandRowKeys?: RowKey[];
  /**
   * 默认展开行标识
   */
  defaultExpandedRowKeys?: RowKey[];
  /**
   * 是否默认展开所有行
   */
  defaultExpandAll?: boolean;
  /**
   * 是否允许展开行（表级）
   * 解析优先级：`column.expandable` → `rowExpandable` → `expandable`。
   */
  rowExpandable?: (row: R, rowIndex: number) => boolean;
  /**
   * 是否允许展开行（表级）
   * 与 `rowExpandable` 并存时以 `rowExpandable` 为准；列级仍用 `column.expandable`。
   */
  expandable?: (row: R, rowIndex: number) => boolean;
  /**
   * 是否固定展开内容
   */
  stickyExpanded?: boolean;
  /**
   * 是否启用行选择
   */
  rowSelection?: boolean;
  /**
   * 是否允许选择行
   */
  selectable?: (row: R, rowIndex: number) => boolean;
  /**
   * 已选行标识
   */
  checkedRowKeys?: RowKey[];
  /**
   * 默认已选行标识
   */
  defaultCheckedRowKeys?: RowKey[];
  /**
   * 半选时是否全选
   */
  selectOnIndeterminate?: boolean;
  /**
   * 编辑触发模式
   */
  editable?: 'ALL' | 'CLICK' | 'CLICK_ALL' | 'DBLCLICK' | 'DBLCLICK_ALL';
  /**
   * 是否保留源数据
   */
  keepSource?: boolean;
  /**
   * 是否只读
   */
  readonly?: boolean | ((row: R) => boolean);
  /**
   * 是否去除输入首尾空白
   */
  trim?: boolean;
  /**
   * 是否使用远程数据
   */
  remote?: boolean;
  /**
   * 筛选浮层属性
   */
  filterIconPopoverProps?: Record<string, unknown>;
  /**
   * 单选筛选值
   */
  filterOptionValue?: Record<string, unknown>;
  /**
   * 多选筛选值
   */
  filterOptionValues?: Record<string, unknown[]>;
  /**
   * 排序图标渲染函数
   */
  renderSorterIcon?: (context: SorterIconContext) => VNodeChild;
  /**
   * 列排序状态
   */
  sortOrders?: Record<string, SortOrder>;
  /**
   * 筛选图标渲染函数
   */
  renderFilterIcon?: (context: FilterIconContext) => VNodeChild;
  /**
   * 工作线程回退通知
   */
  workerFallback?: (context: WorkerFallbackContext) => void;
  /**
   * 工作线程启用阈值
   */
  workerThreshold?: number;
  /**
   * 是否启用虚拟化
   */
  virtualized?: boolean;
  /**
   * 是否启用横向虚拟滚动
   */
  virtualScrollX?: boolean;
  /**
   * 表头是否参与横向列虚拟化；仅在横向虚拟滚动开启时生效
   */
  headerVirtualScrollX?: boolean;
  /**
   * 是否启用纵向虚拟滚动
   */
  virtualScrollY?: boolean;
  /**
   * 行缓冲数量
   */
  buffer?: number;
  /**
   * 列缓冲数量
   */
  columnBuffer?: number;
  /**
   * 滚动节流间隔
   */
  throttle?: number;
  /**
   * 更新间隔
   */
  updateInterval?: number;
  /**
   * 行高估算策略
   */
  estimateRowHeight?: 'fixed' | 'average' | 'firstMeasured';
  /**
   * 表头高度
   */
  headerHeight?: number | string;
  /**
   * 是否启用无限滚动
   */
  infiniteScroll?: boolean;
  /**
   * 加载触发距离
   */
  infiniteDistance?: number;
  /**
   * 加载提示
   */
  infiniteLoadingText?: string;
  /**
   * 是否禁用无限滚动
   */
  infiniteDisabled?: boolean;
  /**
   * 树形配置
   */
  treeProps?: TableTreeOptions;
  /**
   * 树形缩进
   */
  indent?: number;
  /**
   * 是否显示树形序号
   */
  treeIndex?: boolean;
  /**
   * @deprecated 预留：未加载树节点是否可选；当前核心未读取该开关
   */
  allowCheckingNotLoaded?: boolean;
  /**
   * 是否懒加载子节点
   */
  lazy?: boolean;
  /**
   * 子节点加载函数
   */
  load?: TableTreeLoader<R>;
  /**
   * 是否显示汇总行
   */
  showSummary?: boolean;
  /**
   * 汇总文本
   */
  sumText?: string;
  /**
   * 汇总行位置
   */
  summaryPlacement?: 'top' | 'bottom';
  /**
   * 汇总函数
   */
  summaryMethod?: (context: SummaryContext<R>) => unknown[];
  /**
   * 是否允许拖拽行
   */
  rowDrag?: boolean;
  /**
   * 是否允许拖拽列
   */
  columnDrag?: boolean;
  /**
   * 拖拽配置
   */
  sortableOptions?: Record<string, unknown>;
  /**
   * 拖拽图标渲染函数
   */
  renderDragIcon?: (context: DragIconContext<R>) => VNodeChild;
};
/**
 * 表头行上下文。
 */
type HeaderRowContext<R extends object = RowData> = {
  /**
   * 表头列
   */
  row: TableColumn<R>[];
  /**
   * 行索引
   */
  rowIndex: number;
};
/**
 * 行上下文。
 */
type RowContext<R extends object = RowData> = {
  /**
   * 行数据
   */
  row: R;
  /**
   * 行索引
   */
  rowIndex: number;
};
/**
 * 表格分组配置。
 */
type TableGroupOptions<R extends object = RowData> = {
  /**
   * 分组字段或取值函数
   */
  keys: string | string[] | ((row: R) => unknown);
  /**
   * 是否默认展开
   */
  defaultExpandAll?: boolean;
  /**
   * 空值文本
   */
  emptyText?: string;
  /**
   * 是否显示分组页脚
   */
  footer?: boolean;
  /**
   * 分组标题渲染函数
   */
  label?: (context: GroupLabelContext<R>) => VNodeChild;
};
/**
 * 分组标题上下文。
 */
type GroupLabelContext<R extends object = RowData> = {
  /**
   * 分组值
   */
  value: unknown;
  /**
   * 分组字段
   */
  field: string;
  /**
   * 行数
   */
  count: number;
  /**
   * 分组层级
   */
  level: number;
  /**
   * 分组标识
   */
  key: string;
  /**
   * 默认文本
   */
  text: string;
  /**
   * 分组行数据
   */
  row: R;
};
/**
 * 格式化表格单元格内容；value 参数为必填，与列格式化函数不同。
 */
type TableFormatter<R extends object = RowData> = (
  row: R,
  column: TableColumn<R>,
  value: unknown,
  index?: number | undefined,
) => VNodeChild;
/**
 * 创建单元格元素属性。
 */
type TableCellProps<R extends object = RowData> = (
  row: R,
  column: TableColumn<R>,
  rowIndex: number,
  columnIndex: number,
) => Record<string, unknown>;
/**
 * 展开图标上下文。
 */
type ExpandIconContext<R extends object = RowData> = {
  /**
   * 是否展开
   */
  expanded: boolean;
  /**
   * 行数据
   */
  row: R;
  /**
   * 行索引
   */
  rowIndex: number;
};
/**
 * 单元格合并结果。
 */
type CellSpan = {
  /**
   * 跨行数量
   */
  rowspan: number;
  /**
   * 跨列数量
   */
  colspan: number;
};
/**
 * 分页字段映射。
 */
type PaginationFields = {
  /**
   * 页码字段
   */
  pageNo: string;
  /**
   * 每页行数字段
   */
  pageSize: string;
};
/**
 * 排序图标上下文。
 */
type SorterIconContext = {
  /**
   * 排序状态
   */
  order: SortOrder;
};
/**
 * 筛选图标上下文。
 */
type FilterIconContext = {
  /**
   * 是否启用筛选
   */
  active: boolean;
  /**
   * 是否显示浮层
   */
  show: boolean;
};
/**
 * 工作线程回退上下文。
 */
type WorkerFallbackContext = {
  /**
   * 回退原因
   */
  reasons: string[];
  /**
   * 行数
   */
  rowCount: number;
};
/**
 * 树形表格配置。
 */
type TableTreeOptions = {
  /**
   * 子节点字段
   */
  children?: string;
  /**
   * 子节点存在标记字段
   */
  hasChildren?: string;
  /**
   * 是否独立选择父子节点
   */
  checkStrictly?: boolean;
};
/**
 * 加载树形子节点。
 */
type TableTreeLoader<R extends object = RowData> = (
  row: R,
  treeNode: object,
  resolve: (rows: R[]) => void,
) => void;
/**
 * 汇总上下文。
 */
type SummaryContext<R extends object = RowData> = {
  /**
   * 行数据
   */
  data: R[];
  /**
   * 列配置
   */
  columns: TableColumn<R>[];
};
/**
 * 拖拽图标上下文。
 */
type DragIconContext<R extends object = RowData> = {
  /**
   * 行数据
   */
  row: R;
  /**
   * 列配置
   */
  column: TableColumn<R>;
  /**
   * 行索引
   */
  $index: number;
};
/**
 * 编辑历史回放结果，字段回放不提供整表快照。
 */
export interface EditHistoryChange<R extends object = RowData> {
  /**
   * 回放操作
   */
  operation: 'undo' | 'redo';
  /**
   * 整表回放快照
   */
  table?: EditHistoryTableChange<R>;
  /**
   * 变更单元格
   */
  changedCells: EditHistoryCellChange<R>[];
}
/**
 * 编辑历史整表快照。
 */
type EditHistoryTableChange<R extends object = RowData> = {
  /**
   * 回放前数据源
   */
  previous: TableDataSource<R>;
  /**
   * 回放后数据源
   */
  current: TableDataSource<R>;
};
/**
 * 编辑历史单元格变更。
 */
type EditHistoryCellChange<R extends object = RowData> = {
  /**
   * 行标识
   */
  id: string;
  /**
   * 字段
   */
  prop: string;
  /**
   * 回放前值
   */
  previousValue: unknown;
  /**
   * 回放后值
   */
  value: unknown;
  /**
   * 行数据
   */
  row: R;
};
/**
 * 表格实例公开方法，允许插件通过接口合并扩展。
 */
export interface TableInstance<R extends object = RowData> {
  /**
   * 数据源
   */
  dataSource: TableDataSource<R>;
  /**
   * 设置数据源
   */
  setDataSource(source: Partial<TableDataSource<R>>): void;
  /**
   * 更新字段
   */
  updateDataSource(prop: string, index: number, value: unknown): void;
  /**
   * 重置数据源
   */
  resetDataSource(): void;
  /**
   * 插入行
   */
  insertRow(reference: R | 0 | -1, ...items: (R | boolean)[]): void;
  /**
   * 移除行
   */
  removeRow(row?: R | R[]): void;
  /**
   * 更新行
   */
  updateRow(row: R, value: Partial<R>, customizer?: RowUpdateCustomizer): void;
  /**
   * 获取筛选排序结果
   */
  getFilteredAndSortedData(): R[];
  /**
   * 移除虚拟字段
   */
  removeVirtualProperties(rows: R[]): R[];
  /**
   * 设置排序
   */
  sort(
    prop: string,
    order: string | null,
    columns?: TableColumn<R>[],
  ): Promise<void> | undefined;
  /**
   * 处理排序变更
   */
  sortChange(options: TableSortChange<R>): void;
  /**
   * 清除排序
   */
  clearSort(): Promise<void> | undefined;
  /**
   * 设置筛选
   */
  filter(state: Record<string, unknown> | null): void;
  /**
   * 清除筛选
   */
  clearFilter(keys?: string[]): void;
  /**
   * 重置页码
   */
  resetPageNo(): void;
  /**
   * 设置页码
   */
  page(pageNo: number): void;
  /**
   * 清除选择
   */
  clearSelection(): void;
  /**
   * 切换行选择
   */
  toggleRowSelection(row: R, selected?: boolean): void;
  /**
   * 切换全选
   */
  toggleAllSelection(selected?: boolean): void;
  /**
   * 切换级联选择
   */
  toggleCascadeSelection(row: R, selected?: boolean): void;
  /**
   * 设置当前行
   */
  setCurrentRow(row?: R | null): void;
  /**
   * 处理当前行变更
   */
  onCurrentChange(row?: R | null, old?: R | null): void;
  /**
   * 设置编辑行
   */
  setCurrentEditingRow(row: R): void;
  /**
   * 校验行字段
   */
  validate(
    row?: R,
    key?: string | string[],
    scrollIntoView?: boolean,
  ): Promise<R[]>;
  /**
   * 清除校验结果
   */
  clearValidate(): void;
  /**
   * 定位下一处错误
   */
  locateNextError(): void;
  /**
   * 打开查找栏（由 find 插件接入时可用）
   */
  openFind?(field?: 'find' | 'replace'): void;
  /**
   * 关闭查找栏（由 find 插件接入时可用）
   */
  closeFind?(): void;
  /**
   * 定位下一命中（由 find 插件接入时可用）
   */
  findNext?(): void;
  /**
   * 定位上一命中（由 find 插件接入时可用）
   */
  findPrev?(): void;
  /** 下载 CSV（export 插件） */
  downloadCsv?(options?: {
    fileName?: string;
    keepOriginalData?: boolean;
  }): Promise<void>;
  /** 下载 XLSX（export 插件） */
  downloadXlsx?(options?: {
    fileName?: string;
    sheetName?: string;
    keepOriginalData?: boolean;
  }): Promise<void>;
  /** 导入 XLSX（export 插件） */
  importXlsx?(
    file: Blob | ArrayBuffer,
    options?: { sheet?: string | number; headerRows?: number },
  ): Promise<{ rows: Record<string, string | number>[]; sheetName: string }>;
  /** 打印（export 插件） */
  print?(options?: { title?: string; keepOriginalData?: boolean }): void;
  /** 展开详情行（master-detail 插件） */
  expandDetailRow?(row: R): Promise<void>;
  /** 收起详情行（master-detail 插件） */
  collapseDetailRow?(row: R): void;
  /** 切换详情行（master-detail 插件） */
  toggleDetailRow?(row: R): Promise<void>;
  /** 刷新详情行（master-detail 插件） */
  refreshDetailRow?(row: R): Promise<void>;
  /** 清除详情缓存（master-detail 插件） */
  clearDetailCache?(row?: R): void;
  /** 详情是否展开（master-detail 插件） */
  isDetailRowExpanded?(row: R): boolean;
  /** 详情是否加载中（master-detail 插件） */
  isDetailRowLoading?(row: R): boolean;
  /** 获取详情数据（master-detail 插件） */
  getDetailRowData?(row: R): unknown[] | null;
  /** 获取详情错误（master-detail 插件） */
  getDetailRowError?(row: R): unknown | null;
  /** 获取当前选区（range 插件） */
  getSelectionBox?(): object | null;
  /** 获取全部选区（range 插件） */
  getSelectionBoxes?(): object[];
  /** 复制选区（range 插件） */
  copySelection?(...args: any[]): any;
  /** 粘贴选区（range 插件） */
  pasteToSelection?(...args: any[]): any;
  /** 粘贴并返回结果（range 插件） */
  pasteToSelectionResult?(...args: any[]): any;
  /** 剪切选区（range 插件） */
  cutSelection?(...args: any[]): any;
  /** 设置选区（range 插件） */
  setSelectionBoxes?(...args: any[]): any;
  /** 重置选区（range 插件） */
  resetRangeSelection?(...args: any[]): any;
  /** 取消选区（range 插件） */
  cancelRangeSelection?(...args: any[]): any;
  /** 填充选区（range 插件） */
  fillSelection?(...args: any[]): any;
  /** 清空选区值（range 插件） */
  clearRangeValues?(): void;
  /** 获取选区统计（range 插件） */
  getSelectionStats?(): object;
  /**
   * 撤销编辑
   */
  undo(): boolean;
  /**
   * 重做编辑
   */
  redo(): boolean;
  /**
   * 获取差异行
   */
  getDifferenceSource(): R[];
  /**
   * 重置比较源
   */
  resetComparisonSource(): void;
  /**
   * 切换展开状态
   */
  onExpandChange(row: R): Promise<void>;
  /**
   * 滚动到行；数字为当前页零基索引，亦可传行对象 / rowid。
   * 第二参可为列目标或 `{ isAlignCenter }`；第三参为选项。
   */
  scrollToRow(
    rowOrIndex: number | R | string,
    fieldOrColumn?:
      | number
      | string
      | TableColumn<R>
      | { isAlignCenter?: boolean },
    options?: { isAlignCenter?: boolean },
  ): void;
  /**
   * 滚动到单元格；支持索引对或 `(row|rowid, field|column)`
   */
  scrollToCell(
    rowOrIndex: number | R | string,
    columnOrIndex: number | string | TableColumn<R>,
  ): void;
  /**
   * 设置滚动位置
   */
  scrollTo(options?: TableScrollOptions): void;
  /**
   * 获取当前可见叶子列；返回浅拷贝
   */
  getColumns(): TableColumn<R>[];
  /**
   * 获取全量列树（含分组与功能列）；返回浅拷贝
   */
  getFullColumns(): TableColumn<R>[];
  /**
   * 按字段、特殊列类型或规范化列键查找列配置
   */
  getColumnByField(field: string): TableColumn<R> | undefined;
  /**
   * 设置列可见性
   */
  setColumnVisible(field: string, visible: boolean): void;
  /**
   * 查询列可见性
   */
  getColumnVisible(field: string): boolean;
  /**
   * 重置列可见性
   */
  resetColumnVisible(): void;
  /** 应用叶子列顺序 */
  setColumnOrder(order: string[]): boolean;
  /**
   * 处理表头列宽拖拽
   */
  onHeaderDragend(
    newWidth: number,
    oldWidth: number,
    column: TableColumn<R>,
    event: MouseEvent,
  ): void;
  /**
   * 自动调整列宽
   */
  autoSizeColumn(field: string | TableColumn<R>): void;
  /**
   * 自动调整所有列宽
   */
  autoSizeAllColumns(): void;
  /**
   * 适配容器列宽
   */
  sizeColumnsToFit(): void;
  /**
   * 重置列宽
   */
  resetColumnWidths(): void;
  /**
   * 冻结列
   */
  freezeColumns(field: string): void;
  /**
   * 取消冻结列
   */
  unfreezeColumns(): void;
  /**
   * 插入列
   */
  insertColumn(field: string, side: 'before' | 'after'): string | undefined;
  /**
   * 删除列
   */
  deleteColumn(field: string): void;
  /**
   * 冻结行
   */
  freezeRows(index: number): void;
  /**
   * 取消冻结行
   */
  unfreezeRows(): void;
  /**
   * 重置表格
   */
  resetAll(): void;
  /**
   * 处理重置操作
   */
  onReset(): void;
  /**
   * 处理单元格点击
   */
  onCellClick(
    row: R,
    column: TableColumn<R>,
    cell: HTMLElement,
    event: MouseEvent,
  ): void;
  /**
   * 处理单元格双击
   */
  onCellDblClick(
    row: R,
    column: TableColumn<R>,
    cell: HTMLElement,
    event: MouseEvent,
  ): void;
  /**
   * 处理单元格菜单
   */
  onCellContextmenu(
    row: R,
    column: TableColumn<R>,
    cell: HTMLElement,
    event: MouseEvent,
  ): void;
  /**
   * 处理行点击
   */
  onRowClick(row: R, column: TableColumn<R>, event: MouseEvent): void;
  /**
   * 处理行双击
   */
  onRowDblClick(row: R, column: TableColumn<R>, event: MouseEvent): void;
  /**
   * 处理行菜单
   */
  onRowContextmenu(row: R, column: TableColumn<R>, event: MouseEvent): void;
}
/**
 * 自定义行字段更新。
 */
type RowUpdateCustomizer = (
  value: unknown,
  next: unknown,
  key: string,
  object: unknown,
  source: unknown,
  stack: unknown,
) => unknown;
/**
 * 排序变更参数。
 */
type TableSortChange<R extends object = RowData> = {
  /**
   * 列配置
   */
  column: TableColumn<R>;
  /**
   * 排序字段
   */
  prop: string;
  /**
   * 排序状态
   */
  order: string | null;
};
/**
 * 滚动定位参数。
 */
type TableScrollOptions = {
  /**
   * 横向位置
   */
  left?: number;
  /**
   * 纵向位置
   */
  top?: number;
  /**
   * 行索引
   */
  index?: number;
  /**
   * 对齐位置
   */
  position?: string;
};
/**
 * 选区。
 */
export interface SelectionBox {
  /**
   * 起始行
   */
  rowStart: number;
  /**
   * 结束行
   */
  rowEnd: number;
  /**
   * 起始列
   */
  columnStart?: number;
  /**
   * 结束列
   */
  columnEnd?: number;
  /**
   * 列标识
   */
  keys: string[];
  /**
   * 是否仅显示焦点
   */
  focusOnly?: boolean;
}
/**
 * 无限滚动选项。
 */
export interface InfiniteScrollOptions {
  /**
   * 是否启用
   */
  infiniteScroll?: import('vue').MaybeRef<boolean>;
  /**
   * 加载触发距离
   */
  infiniteDistance?: import('vue').MaybeRef<number>;
  /**
   * 是否禁用
   */
  infiniteDisabled?: import('vue').MaybeRef<boolean>;
  /**
   * 加载回调
   */
  onLoadMore?: () => unknown;
}
/**
 * 滚动位置。
 */
export interface VirtualScrollPosition {
  /**
   * 纵向位置
   */
  scrollTop: number;
  /**
   * 横向位置
   */
  scrollLeft: number;
  /**
   * 可视高度
   */
  clientHeight: number;
  /**
   * 可视宽度
   */
  clientWidth: number;
  /**
   * 滚动高度
   */
  scrollHeight: number;
}
/**
 * 虚拟滚动选项。
 */
export interface VirtualScrollOptions<R>
  extends InfiniteScrollOptions,
    VirtualScrollConfig<R> {}
/**
 * 虚拟滚动基础配置。
 */
type VirtualScrollConfig<R> = {
  /**
   * 容器元素
   */
  wrapperRef: import('vue').Ref<HTMLElement | null>;
  /**
   * 行数据
   */
  data: import('vue').Ref<R[]>;
  /**
   * 行变更版本
   */
  rowEpoch?: import('vue').Ref<number>;
  /** 结构或次序修订版本，原地重排时也须更新 */
  structureEpoch?: import('vue').MaybeRef<number>;
  /**
   * 是否纵向虚拟滚动
   */
  isVirtualScrollY: import('vue').MaybeRef<boolean>;
  /**
   * 是否横向虚拟滚动
   */
  isVirtualScrollX: import('vue').MaybeRef<boolean>;
  /**
   * 虚拟列宽
   */
  virtualColumnWidths?: import('vue').Ref<number[]>;
  /**
   * 行高
   */
  itemHeight?: import('vue').MaybeRef<number>;
  /**
   * 行缓冲配置，支持像素值、行数或上下独立配置
   */
  buffer?: import('vue').MaybeRef<
    | number
    | { top?: number; bottom?: number }
    | { topRows?: number; bottomRows?: number }
  >;
  /**
   * 列缓冲配置，支持列数或左右独立配置
   */
  columnBuffer?: import('vue').MaybeRef<
    number | { left?: number; right?: number }
  >;
  /**
   * 行高估算策略
   */
  estimateRowHeight?: import('vue').MaybeRef<
    'fixed' | 'firstMeasured' | 'average' | 'median'
  >;
  /**
   * 延迟间隔
   */
  delay?: import('vue').MaybeRef<number>;
  /**
   * 更新间隔
   */
  updateInterval?: import('vue').MaybeRef<number>;
  /**
   * 行标识取值函数
   */
  getRowKey?: (row: R) => string | number;
  /**
   * 跳过均匀行高检测
   */
  skipUniformRowKeys?: boolean;
  /**
   * 可见范围变化回调
   */
  onRangeChange?: (range: { startY: number; endY: number }) => void;
  /**
   * 行尺寸测量完成回调
   */
  onMeasure?: (measuredCount: number) => void;
  /**
   * 滚动容器选择器
   */
  scrollContainer: string;
  /**
   * 实际内容容器选择器
   */
  actualContainer: string;
  /**
   * 内容容器选择器（纵向用 relative top 偏移，避免 transform 破坏 sticky、margin 撑高滚动）
   */
  translateContainer: string;
  /**
   * 表内顶部钉住行数，偏移与 list 切片会跳过其高度
   */
  pinnedPrefixCount?: import('vue').MaybeRef<number>;
};
/**
 * 虚拟滚动公开状态与操作。
 */
export interface VirtualScrollState<R> {
  /**
   * 可见行
   */
  list: import('vue').ComputedRef<R[]>;
  /**
   * 起始行
   */
  startY: import('vue').Ref<number>;
  /**
   * 实际渲染切片起点（含钉住前缀）
   */
  listStartY: import('vue').ComputedRef<number>;
  /**
   * 起始列
   */
  startX: import('vue').Ref<number>;
  /**
   * 结束列
   */
  endX: import('vue').Ref<number>;
  /**
   * 总列宽
   */
  totalColumnWidth: import('vue').Ref<number>;
  /**
   * 是否滚动中
   */
  isScrolling: import('vue').Ref<boolean>;
  /**
   * 是否虚拟化
   */
  isVirtualized: import('vue').Ref<boolean>;
  /**
   * 是否加载中
   */
  isLoadingMore: import('vue').Ref<boolean>;
  /**
   * 滚动到行
   */
  scrollY(
    rowIndex: number,
    options?: {
      align?: 'start' | 'center' | 'end';
      alignCenter?: boolean;
      behavior?: 'auto' | 'smooth';
    },
  ): void;
  /**
   * 观察行元素
   */
  observeRowElement(element: Element | null): void;
  /**
   * 取消观察行元素
   */
  unobserveRowElement(element: Element | null): void;
  /**
   * 重置状态
   */
  resetState(): void;
  /**
   * 增量同步行数变更，避免全量重建
   */
  resyncRowCount(newLen: number, oldLen: number): void;
  /**
   * 更新尺寸
   */
  updateItemsSize(): void;
  /**
   * 同步滚动位置
   */
  syncScrollPositionFromDom(): void;
  /**
   * 重建列宽索引
   */
  rebuildColumnFT(): void;
  /**
   * 获取列左侧位置
   */
  getColumnLeft(columnIndex: number): number;
  /**
   * 处理虚拟滚动
   */
  onVirtualScroll(
    position: VirtualScrollPosition,
    options?: VirtualScrollUpdateOptions,
  ): void;
}
/**
 * 虚拟滚动更新选项。
 */
type VirtualScrollUpdateOptions = {
  /**
   * 是否跳过无限滚动
   */
  skipInfiniteScroll?: boolean;
};
/**
 * 共享上下文菜单项。
 */
export interface ContextMenuItem {
  /**
   * 菜单标识
   */
  key: string | number;
  /**
   * 菜单内容
   */
  label: VNodeChild;
  /**
   * 是否禁用
   */
  disabled?: boolean;
  /**
   * 是否显示分隔线
   */
  divided?: boolean;
  /**
   * 子菜单
   */
  children?: ContextMenuItem[];
}
/**
 * 浮层触发方式。
 */
export type PopperTrigger =
  | 'hover'
  | 'click'
  | 'focus'
  | 'manual'
  | 'contextmenu';
/**
 * 浮层组件属性。
 */
export interface PopperProps {
  /**
   * 是否显示
   */
  visible?: boolean;
  /**
   * 触发方式
   */
  trigger?: PopperTrigger | PopperTrigger[];
  /**
   * 放置位置
   */
  placement?: string;
  /**
   * 偏移量
   */
  offset?: number | [number, number];
  /**
   * 定位策略
   */
  strategy?: 'absolute' | 'fixed';
  /**
   * 是否禁用
   */
  disabled?: boolean;
  /**
   * 是否显示箭头
   */
  showArrow?: boolean;
  /**
   * 主题
   */
  effect?: 'dark' | 'light' | 'none';
  /**
   * 内容
   */
  content?: string | number;
  /**
   * 浮层类名
   */
  popperClass?: string | string[] | Record<string, boolean>;
  /**
   * 定位配置
   */
  popperOptions?: Partial<import('@popperjs/core').Options>;
  /**
   * 虚拟参考元素
   */
  virtualRef?: Element | import('@popperjs/core').VirtualElement | null;
  /**
   * 挂载位置
   */
  appendTo?: string | HTMLElement;
  /**
   * 是否允许鼠标进入
   */
  enterable?: boolean;
  /**
   * 显示延迟
   */
  showAfter?: number;
  /**
   * 隐藏延迟
   */
  hideAfter?: number;
  /**
   * 最大宽度
   */
  maxWidth?: boolean | string;
  /**
   * 层级
   */
  zIndex?: number;
  /**
   * 无障碍角色
   */
  role?: string;
  /**
   * 定位修饰器
   */
  modifiers?: Partial<
    import('@popperjs/core').Modifier<string, Record<string, unknown>>
  >[];
}
/**
 * 排版组件属性。
 */
export interface TypographyProps {
  /**
   * 元素标签
   */
  tag?: string;
  /**
   * 文本类型
   */
  type?: 'default' | 'secondary' | 'primary' | 'success' | 'warning' | 'danger';
  /**
   * 是否标记
   */
  mark?: boolean;
  /**
   * 是否保留空白
   */
  pre?: boolean;
  /**
   * 是否为代码
   */
  code?: boolean;
  /**
   * 是否为按键文本
   */
  keyboard?: boolean;
  /**
   * 是否下划线
   */
  underline?: boolean;
  /**
   * 是否删除线
   */
  delete?: boolean;
  /**
   * 是否加粗
   */
  strong?: boolean;
  /**
   * 是否斜体
   */
  italic?: boolean;
  /**
   * 省略配置
   */
  ellipsis?: boolean | TypographyEllipsisOptions;
  /**
   * 复制配置
   */
  copyable?: boolean | TypographyCopyOptions;
  /**
   * 文本内容
   */
  content?: string | number | boolean;
  /**
   * 提示位置
   */
  placement?: string;
  /**
   * 提示主题
   */
  effect?: 'dark' | 'light';
  /**
   * 提示类名
   */
  popperClass?: string;
  /**
   * 定位配置
   */
  popperOptions?: Partial<import('@popperjs/core').Options>;
  /**
   * 是否阻止冒泡
   */
  stopPropagation?: boolean;
  /**
   * 是否禁用
   */
  disabled?: boolean;
  /**
   * 点击处理器
   */
  onClick?: (event: MouseEvent) => void;
}
/**
 * 文本省略配置。
 */
type TypographyEllipsisOptions = {
  /**
   * 最大行数
   */
  rows?: number;
  /**
   * 保留尾部字符数
   */
  suffixCount?: number;
  /**
   * 提示内容
   */
  tooltip?: string;
  /**
   * 提示位置
   */
  placement?: import('@popperjs/core').Placement;
  /**
   * 提示主题
   */
  effect?: 'dark' | 'light';
  /**
   * 提示类名
   */
  popperClass?: string;
  /**
   * 定位配置
   */
  popperOptions?: Partial<import('@popperjs/core').Options>;
};
/**
 * 文本复制配置。
 */
type TypographyCopyOptions = {
  /**
   * 复制文本
   */
  text?: string;
};
/**
 * 语义化标签组件的公开实例契约。
 */
type A11yTagInstance = {
  /** 调用方可传入的属性。 */
  $props: {
    /** 渲染的原生标签名，默认为 span。 */
    tag?: string;
  };
  /** 组件插槽。 */
  $slots: {
    /** 标签内容。 */
    default?: () => import('vue').VNodeChild;
  };
};
/**
 * 选区外框组件的公开实例契约。
 */
type SelectionFrameInstance = {
  /** 调用方可传入的属性。 */
  $props: {
    /** 定位和滚动同步所依赖的宿主元素引用。 */
    hostRef?: import('vue').Ref<HTMLElement | null> | null;
    /** 多个选区矩形，优先于单个选区。 */
    boxes?: SelectionBox[];
    /** 单个选区矩形。 */
    box?: SelectionBox | null;
  };
  /** 组件插槽。 */
  $slots: {
    /** 自定义选区内容，context.active 表示当前是否存在选区。 */
    default?: (context: { active: boolean }) => import('vue').VNodeChild;
  };
};

/** 语义化标签组件。 */
export type A11yTagComponent = ComponentContract<
  A11yTagInstance['$props'],
  {},
  A11yTagInstance['$slots']
>;
/** 选区外框组件。 */
export type SelectionFrameComponent = ComponentContract<
  SelectionFrameInstance['$props'],
  {},
  SelectionFrameInstance['$slots']
>;

/** 空数据提示属性。 */
export interface EmptyProps {
  /** 提示文案。 */
  text?: string;
}
/** 空数据提示组件。 */
export type EmptyComponent = ComponentContract<EmptyProps>;

/** 双轴滚动条属性。 */
export interface ScrollbarProps {
  /** 滚动容器引用。 */
  containerRef?: import('vue').Ref<HTMLElement | null> | null;
  /** 需要观察的内容选择器。 */
  contentSelectors?: string[];
  /** 将横向滚动条放在顶部。 */
  reverseHorizontalScrollbar?: boolean;
}
/** 双轴滚动条组件。 */
export type ScrollbarComponent = ComponentContract<ScrollbarProps>;

/** 虚拟列表属性。 */
export interface VirtualListProps {
  /** 列表项（推荐）。与 data 同时传入时优先 items。 */
  items?: unknown[];
  /** 原始列表数据（兼容旧名，等价于 items）。 */
  data?: unknown[];
  /** 固定项高度，单位为像素，默认为 40。 */
  itemSize?: number;
  /** 视口高度，数字按像素处理，字符串作为 CSS 值，默认为 280。 */
  height?: number | string;
  /** 视口宽度，数字按像素处理，字符串作为 CSS 值，默认为 100%。 */
  width?: number | string;
  /** 可见窗口两侧的缓冲距离，单位为像素，默认为 200。 */
  buffer?: number;
  /** 首次挂载时的纵向滚动偏移，单位为像素，默认为 0。 */
  initScrollOffset?: number;
  /**
   * 获取列表项的稳定键。
   * @param item - 原始列表项
   * @param index - 全局零基索引
   * @returns 列表项键
   */
  itemKey?: (item: any, index: number) => string | number;
  /** 原地数据修订代数，递增后刷新同引用数据的可见窗口。 */
  rowEpoch?: number;
  /**
   * 通知纵向滚动位置变化。
   * @param state - 滚动偏移、方向及 API 请求标识
   */
  onScroll?: (state: {
    /** 纵向滚动偏移，单位为像素。 */
    scrollOffset: number;
    /** forward 表示向下，backward 表示向上。 */
    scrollDirection: 'forward' | 'backward';
    /** 是否由公开滚动 API 请求更新。 */
    updateRequested: boolean;
  }) => void;
  /**
   * 通知含缓冲及实际可见的项范围变化。
   * @param range - 零基索引范围，结束索引包含在范围内
   */
  onItemRendered?: (range: {
    /** 含缓冲范围的起始索引。 */
    start: number;
    /** 含缓冲范围的结束索引，空列表为 -1。 */
    end: number;
    /** 实际可见范围的起始索引。 */
    visibleStart: number;
    /** 实际可见范围的结束索引，无可见项时为 -1。 */
    visibleEnd: number;
  }) => void;
  /**
   * 通知滚动位置首次进入顶部或底部，初始化时不派发。
   * @param edge - 到达的纵向边界
   */
  onEndReached?: (edge: 'top' | 'bottom') => void;
}
/** 虚拟列表实例能力。 */
export interface VirtualListExposed {
  /**
   * 滚动到指定纵向像素偏移。
   * @param offset - 纵向滚动偏移，超出范围时限制到边界
   */
  scrollTo(offset: number): void;
  /**
   * 按对齐方式定位列表项。
   * @param index - 列表项的零基索引
   * @param alignment - 对齐方式，默认为 auto
   */
  scrollToItem(
    index: number,
    alignment?: 'auto' | 'start' | 'center' | 'end' | 'smart',
  ): void;
  /** 重置滚动窗口。 */
  reset(): void;
  /** 视口元素。 */
  viewportRef: HTMLElement | null;
  /** 是否正在滚动。 */
  isScrolling: boolean;
  /** 纵向偏移。 */
  scrollOffset: number;
}
/** 虚拟列表组件。 */
export type VirtualListComponent = ComponentContract<
  VirtualListProps,
  VirtualListExposed,
  {
    /** 渲染原始列表项及其全局索引。 */
    default?: (context: {
      /** 当前原始列表项。 */
      item: unknown;
      /** 完整列表数据。 */
      data: unknown[];
      /** 当前项的全局零基索引。 */
      index: number;
      /** 是否正在滚动。 */
      isScrolling: boolean;
    }) => VNodeChild;
  }
>;

/** 浮层可见性通知。 */
export interface PopperEvents {
  /**
   * 请求更新受控可见状态。
   * @param visible - 期望的可见状态
   */
  'onUpdate:visible'?: (visible: boolean) => void;
  /** 显示通知。 */
  onShow?: () => void;
  /** 隐藏通知。 */
  onHide?: () => void;
}
/** 浮层实例能力。 */
export interface PopperExposed {
  /** 显示浮层。 */
  show(): void;
  /** 隐藏浮层。 */
  hide(): void;
  /** 切换可见性。 */
  toggle(): void;
  /**
   * 请求浮层重新计算位置。
   * @returns 定位更新任务，无定位实例时为 undefined
   */
  update(): Promise<Partial<import('@popperjs/core').State>> | undefined;
  /** 显示浮层的别名。 */
  onOpen(): void;
}
/** 浮层组件。 */
export type PopperComponent = ComponentContract<
  PopperProps & PopperEvents,
  PopperExposed,
  { default?: () => VNodeChild; content?: () => VNodeChild }
>;
/** 提示组件属性。 */
export type TooltipProps = Omit<PopperProps, 'effect'> & {
  /** 提示皮肤，默认为 dark，不支持普通浮层的 none 皮肤。 */
  effect?: 'dark' | 'light';
};
/** 提示组件。 */
export type TooltipComponent = ComponentContract<
  TooltipProps & PopperEvents,
  Omit<PopperExposed, 'update'> & { update(): void },
  { default?: () => VNodeChild; content?: () => VNodeChild }
>;
