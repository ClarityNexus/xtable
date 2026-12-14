import {
  Typography,
  INDEX_KEY,
  CHECKBOX_KEY,
  EXPAND_KEY,
  useUI,
  stopPropagation,
} from '@claritynexus/shared';
import { isColumnSortable } from '../utils/column-capability';
import SortTrigger from './header-sort-trigger';
import FilterTrigger from './header-filter-trigger';

/** 标示必填列的星号节点 */
const RequiredAsterisk = (
  <span
    aria-hidden="true"
    class="mr-1"
    style="color: var(--clarity-xtable-color-danger)"
  >
    *
  </span>
);

/** 表头全选复选框，转发 select-all */
const HeaderSelection = {
  name: 'HeaderSelection',
  inheritAttrs: false,
  props: {
    /** 全选控件是否选中 */
    isChecked: { type: Boolean, default: false },
    /** 全选控件是否处于半选状态 */
    isIndeterminate: { type: Boolean, default: false },
    /** 是否禁用全选控件 */
    disabled: { type: Boolean, default: false },
  },
  emits: [
    /**
     * 通知全选控件状态变化
     * @param {boolean} checked - 目标全选状态
     */
    'select-all',
  ],
  setup(props, { emit }) {
    const UI = useUI();

    /**
     * 发送新的全选状态
     * @param {boolean} checked - 全选控件的新状态
     */
    function onSelectAllChange(checked) {
      emit('select-all', checked);
    }

    return () => (
      <UI.Checkbox
        modelValue={props.isChecked}
        indeterminate={props.isIndeterminate}
        disabled={props.disabled}
        onClick={stopPropagation}
        onChange={onSelectAllChange}
      />
    );
  },
};

/**
 * 按特殊列类型、自定义表头或标题缓存渲染内容，并补充必填标记
 * @param {{
 *   selection: {
 *     isChecked: import('vue').ComputedRef<boolean>,
 *     isIndeterminate: import('vue').ComputedRef<boolean>,
 *     toggleAllSelection: Function
 *   },
 *   layout: {
 *     labelTextCache: import('vue').ComputedRef<Map<string, string>>,
 *     headerEllipsisPropsCache: import('vue').ComputedRef<Map<string, {
 *       ellipsis: false|object,
 *       stopPropagation: false,
 *       disabled?: boolean,
 *       tooltipFormatter?: Function
 *     }>>
 *   }
 * }} ctx - 表头结构化领域袋
 * @param {{
 *   type?: string,
 *   renderHeader?: Function,
 *   required?: boolean,
 *   [key: string]: unknown
 * }} column - 特殊列类型、自定义表头与必填配置
 * @param {number} columnIndex - 列索引
 * @param {*} columnKey - 列标识
 * @returns {*} 标题内容、选择控件或空节点
 */
export function renderThContent(ctx, column, columnIndex, columnKey) {
  if (column.type === INDEX_KEY) return '#';

  if (column.type === CHECKBOX_KEY) {
    const { selection } = ctx;

    return (
      <HeaderSelection
        isChecked={selection.isChecked.value}
        isIndeterminate={selection.isIndeterminate.value}
        onSelect-all={selection.toggleAllSelection}
      />
    );
  }

  if (column.type === EXPAND_KEY) return null;

  if (column.renderHeader) {
    return column.renderHeader({
      column,
      $index: columnIndex,
    });
  }

  const { layout } = ctx;

  const labelText = layout.labelTextCache.value.get(columnKey);

  const ellipsisPropsObj = layout.headerEllipsisPropsCache.value.get(columnKey);

  let contentVNode = <span class="select-text">{labelText}</span>;

  if (labelText != null) {
    const {
      tooltipFormatter: _tooltipFormatter,
      ellipsis,
      ...ellipsisTextProps
    } = ellipsisPropsObj || {};

    contentVNode = (
      <Typography
        {...ellipsisTextProps}
        ellipsis={ellipsis}
        content={labelText}
      />
    );
  }

  return (
    <>
      {column.required && RequiredAsterisk}
      {contentVNode}
    </>
  );
}

/**
 * 读取首个插件提供的表头辅助操作节点
 * @param {{ shell: { host?: { runFirst?: Function } } }} ctx - 表头结构化领域袋
 * @param {object} column - 列配置
 * @returns {*} 插件操作节点，未提供时为 null
 */
export function renderThAffordance(ctx, column) {
  return (
    ctx.shell.host?.runFirst?.('header.affordance', {
      column,
    }) ?? null
  );
}

/**
 * 为可排序列渲染排序触发器并连接排序状态
 * @param {{
 *   shell: { props: { renderSorterIcon?: Function } },
 *   interaction: {
 *     getColumnSortOrder: Function,
 *     onSortClick: Function
 *   }
 * }} ctx - 表头结构化领域袋
 * @param {{
 *   sortable?: boolean|string,
 *   sorter?: boolean|string|Function|object,
 *   sortMethod?: Function,
 *   sortBy?: string|Array<string>|Function,
 *   sortOrder?: 'ascending'|'descending'|null,
 *   prop?: string,
 *   [key: string]: unknown
 * }} column - 排序能力与透传列配置
 * @returns {import('vue').VNode|null} 排序触发器，不可排序时为 null
 */
export function renderThSortIcon(ctx, column) {
  if (!isColumnSortable(column)) return null;

  const { shell, interaction } = ctx;

  return (
    <SortTrigger
      column={column}
      order={interaction.getColumnSortOrder(column)}
      renderSorterIcon={shell.props.renderSorterIcon}
      onSort={interaction.onSortClick}
    />
  );
}

/**
 * 为配置筛选的列渲染筛选弹层并连接已应用值与操作
 * @param {{
 *   shell: {
 *     props: {
 *       renderFilterIcon?: Function,
 *       filterIconPopoverProps?: object
 *     }
 *   },
 *   interaction: {
 *     controlledFilterMap: Map<string, Array<unknown>>,
 *     onFilterConfirm: Function,
 *     onFilterReset: Function
 *   }
 * }} ctx - 表头结构化领域袋
 * @param {{
 *   prop?: string,
 *   filter?: Function,
 *   filters?: Array<object>,
 *   filterOptions?: Array<{
 *     label: import('vue').VNodeChild,
 *     value: unknown
 *   }>,
 *   [key: string]: unknown
 * }} column - 筛选候选项、回调与透传列配置
 * @returns {import('vue').VNode|null} 筛选触发器，无筛选配置时为 null
 */
export function renderThFilterNode(ctx, column) {
  if (!column.filter && !column.filters && !column.filterOptions?.length)
    return null;

  const { shell, interaction } = ctx;

  return (
    <FilterTrigger
      column={column}
      appliedValues={interaction.controlledFilterMap.get(column.prop)}
      renderFilterIcon={shell.props.renderFilterIcon}
      popoverProps={shell.props.filterIconPopoverProps}
      onConfirm={interaction.onFilterConfirm}
      onReset={interaction.onFilterReset}
    />
  );
}
