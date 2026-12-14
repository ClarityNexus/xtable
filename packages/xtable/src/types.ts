/**
 * 对外 TypeScript 契约真源（消费端 import `@claritynexus/xtable` 类型）。
 * Runtime props 定义见 `interface.js`；emits 运行时列表见 `emits.js`。
 * 变更事件签名时请同步三处，避免 d.ts 与运行时漂移。
 */
import type {
  ComponentOptionsMixin,
  DefineComponent,
  EmitsToProps,
  PublicProps,
  SlotsType,
  VNodeChild,
} from 'vue';
import type {
  InstallableComponent,
  MenuContext,
  RowData,
  TableColumn,
  TableInstance,
  TableProps,
} from '@claritynexus/shared/types';

/**
 * filter-change 载荷：可枚举键为字段→筛选值；另附非枚举筛选结果行
 * - `rows`：推荐读取
 * - `datas`：历史别名，与 `rows` 指向同一数组
 */
export type FilterChangePayload<R extends object = RowData> = Record<
  string,
  unknown[]
> & {
  rows?: R[];
  /** @deprecated 请使用 `rows`；运行时与 `rows` 为同一引用 */
  datas?: R[];
};

/**
 * 根组件事件参数，业务行字段由消费端指定。
 * 事件名列表运行时见 `emits.js` 的 `TABLE_EMIT_NAMES` / `clarityTableEmits`。
 */
export type TableEvents<R extends object = RowData> = {
  'plugin-error': (error: unknown) => void;
  'data-change': (rows: R[]) => void;
  'filter-change': (payload: FilterChangePayload<R>) => void;
  'sort-change': (payload: {
    column: TableColumn<R>;
    prop: string | null;
    order: 'ascending' | 'descending' | null;
  }) => void;
  'update:sorter': (
    state: {
      columnKey: string;
      order: 'ascending' | 'descending';
      sorter: boolean | object | ((a: R, b: R) => number);
    } | null,
  ) => void;
  'update:filters': (
    state: Record<string, unknown[]>,
    column: TableColumn<R>,
  ) => void;
  'page-change': (page: number) => void;
  'size-change': (size: number) => void;
  'update:page': (page: number) => void;
  'update:pageSize': (size: number) => void;
  'infinite-load': () => void;
  select: (rows: R[], row: R) => void;
  'select-all': (rows: R[]) => void;
  'selection-change': (rows: R[]) => void;
  'current-change': (
    current: R | null | undefined,
    previous: R | null | undefined,
  ) => void;
  'update:checkedRowKeys': (
    keys: string[],
    rows: R[],
    payload: {
      row: R | undefined;
      action: 'check' | 'uncheck' | 'checkAll' | 'uncheckAll';
    },
  ) => void;
  'values-change': (
    payload: Omit<{ $prop: string; $index: number }, keyof R> & R,
    filteredData: R[],
    differenceSource: R[],
  ) => void;
  'range-change': (payload: {
    source: 'range';
    operation: string;
    changedCells: {
      value: unknown;
      prop: string;
      $index: number;
      row: R;
      source: 'range';
      previousValue: unknown;
    }[];
  }) => void;
  'edit-history-change': (payload: {
    operation: 'undo' | 'redo';
    changedCells: {
      id: string;
      prop: string;
      previousValue: unknown;
      value: unknown;
      row: R;
    }[];
    table?: {
      previous: TableInstance<R>['dataSource'];
      current: TableInstance<R>['dataSource'];
    };
  }) => void;
  'expand-change': (row: R, expanded: R[] | boolean) => void;
  'update:expandedRowKeys': (keys: (string | number)[]) => void;
  'group-expand-change': (payload: {
    row: RowData;
    expanded: boolean;
    expandedGroupKeys: string[];
  }) => void;
  'update:expandedGroupKeys': (keys: string[]) => void;
  'cell-click': (
    row: R,
    column: TableColumn<R>,
    cell: HTMLElement,
    event: MouseEvent,
  ) => void;
  'cell-dblclick': TableEvents<R>['cell-click'];
  'cell-contextmenu': TableEvents<R>['cell-click'];
  'cell-mouse-enter': TableEvents<R>['cell-click'];
  'cell-mouse-leave': TableEvents<R>['cell-click'];
  'row-click': (row: R, column: TableColumn<R>, event: MouseEvent) => void;
  'row-dblclick': TableEvents<R>['row-click'];
  'row-contextmenu': TableEvents<R>['row-click'];
  'update:hoverKey': (key: string | null) => void;
  'header-click': (column: TableColumn<R>, event: MouseEvent) => void;
  'header-contextmenu': TableEvents<R>['header-click'];
  'menu-select': (
    key: string,
    context: Omit<MenuContext, 'row' | 'column'> & {
      row: R;
      column: TableColumn<R> | null;
    },
  ) => void;
  'header-dragend': (
    width: number,
    previousWidth: number,
    column: TableColumn<R>,
    event: MouseEvent,
  ) => void;
  'row-drag-sort': (
    fromKey: string,
    toKey: string,
    placeAfter: boolean,
  ) => void;
  'column-drag-sort': (fromKey: string, toKey: string) => void;
  'unstable-column-resize': (
    targetWidth: number,
    width: number,
    column: TableColumn<R>,
    getWidth: (key: string) => number | string | undefined,
  ) => void;
  scroll: (position: {
    scrollTop: number;
    scrollLeft: number;
    scrollWidth: number;
    scrollHeight: number;
    clientWidth: number;
    clientHeight: number;
  }) => void;
  'pivot-cross-filter-change': (
    filter: {
      type: string;
      categoryKeys: string[];
      keys: string[];
      valueIds: string[];
      labels: string[];
      label: string;
    } | null,
  ) => void;
  'detail-row-expand': (row: R) => void;
  'detail-row-collapse': (row: R) => void;
  'detail-row-error': (row: R, error: unknown) => void;
  search: () => void;
  reset: () => void;
};

/** TableEvents 键名，应与 `TABLE_EMIT_NAMES` 对齐 */
export type TableEventName = keyof TableEvents;

/** 根组件支持的无作用域插槽，不包含插件宿主内部插槽 */
export type TableSlots = {
  header?: () => VNodeChild;
  footer?: () => VNodeChild;
  loading?: () => VNodeChild;
  empty?: () => VNodeChild;
  append?: () => VNodeChild;
  pagination?: () => VNodeChild;
};

/** 监听器属性沿用 Vue 的事件名映射规则 */
export type TableListenerProps<R extends object = RowData> = EmitsToProps<
  TableEvents<R>
>;

/** 可安装的根组件，包含公开实例、事件与插槽约束 */
export type TableComponent = DefineComponent<
  TableProps,
  TableInstance,
  {},
  {},
  {},
  ComponentOptionsMixin,
  ComponentOptionsMixin,
  TableEvents,
  string,
  PublicProps,
  Readonly<TableProps> & TableListenerProps,
  {},
  SlotsType<TableSlots>
> &
  Pick<InstallableComponent<TableProps>, 'install'>;
export type * from '@claritynexus/shared/types';

declare const groupNodeBrand: unique symbol;

/**
 * 分组树节点品牌类型：运行时为空壳对象 `{}`，
 * 分组键 / 层级 / 子节点 / 聚合等经 `getGroupKey`、`getGroupChildren` 等 row-meta helpers 读取，
 * 不落在行自有可枚举字段上。`T` 表示叶子业务行类型。
 */
export type GroupNode<_T = unknown> = {
  readonly [groupNodeBrand]?: never;
};
