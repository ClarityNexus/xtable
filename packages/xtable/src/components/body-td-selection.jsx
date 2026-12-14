import { inject } from 'vue';
import { RADIO_KEY, useUI, stopPropagation } from '@claritynexus/shared';
import { resolveRowSelectable } from '../utils/column-capability';
import { getRowId, effectiveDataIndex } from '../utils/row';
import {
  MERGED_CHECKED_KEY_SET,
  MERGED_INDETERMINATE_KEY_SET,
} from '../constants/inject';
import { RenderCell } from './body-td-render-cell';

/** 显示当前行复选与半选状态，并按选择许可禁用控件 */
const BodyCheckbox = {
  name: 'BodyCheckbox',
  inheritAttrs: false,
  props: {
    /** 行选择列配置，额外字段由业务与插件扩展 */
    column: { type: Object, required: true },
    /** 当前业务数据行 */
    row: { type: Object, required: true },
    /** 窗口内渲染行索引；虚滚下不等于数据视图索引 */
    rowIndex: { type: Number, default: 0 },
    /** 完整数据视图零基索引；虚滚下优先用于 selectable */
    dataIndex: { type: Number, default: undefined },
    /** 行标识字段或读取函数 */
    rowKey: { type: [String, Function], default: undefined },
    /** 行是否允许复选；列级函数优先 */
    selectable: { type: Function, default: null },
  },
  emits: [
    /**
     * 通知当前行复选状态变化
     * @param {object} row - 当前数据行
     * @param {boolean} checked - 新的选中状态
     * @param {Event|undefined} event - 选择控件转发的原始事件
     */
    'select',
  ],
  setup(props, { emit }) {
    const UI = useUI();

    const mergedCheckedRowKeySet = inject(MERGED_CHECKED_KEY_SET, null);

    const mergedIndeterminateRowKeySet = inject(
      MERGED_INDETERMINATE_KEY_SET,
      null,
    );

    // --- 方法 ---
    /**
     * 将当前行和复选框状态转发为行选择事件
     * @param {boolean} checked - 新的选中状态
     * @param {Event} event - 选择控件原始事件
     */
    function onCheckboxChange(checked, event) {
      emit('select', props.row, checked, event);
    }

    return () => {
      const rowId = getRowId(props.row, props.rowKey);

      const isChecked = mergedCheckedRowKeySet
        ? mergedCheckedRowKeySet.value.has(rowId)
        : false;

      const isIndeterminate = mergedIndeterminateRowKeySet
        ? mergedIndeterminateRowKeySet.value.has(rowId)
        : false;

      const isSelectable = resolveRowSelectable(
        props.column,
        props.row,
        effectiveDataIndex(props.rowIndex, props.dataIndex),
        props.selectable,
      );

      return (
        <UI.Checkbox
          modelValue={isChecked}
          indeterminate={isIndeterminate}
          disabled={!isSelectable}
          onClick={stopPropagation}
          onChange={onCheckboxChange}
        />
      );
    };
  },
};

/** 显示当前行单选状态，并在允许选择时请求切换当前行 */
const BodyRadio = {
  name: 'BodyRadio',
  inheritAttrs: false,
  props: {
    /** 当前业务数据行 */
    row: { type: Object, required: true },
    /** 单选列配置，额外字段由业务与插件扩展 */
    column: { type: Object, default: null },
    /** 当前选中行；未选中时为 null */
    currentRow: { type: Object, default: null },
    /** 行标识字段或读取函数 */
    rowKey: { type: [Function, String], required: true },
    /** 窗口内渲染行索引；虚滚下不等于数据视图索引 */
    rowIndex: { type: Number, default: undefined },
    /** 完整数据视图零基索引；虚滚下优先用于 selectable */
    dataIndex: { type: Number, default: undefined },
    /** 行是否允许单选；列级函数优先 */
    selectable: { type: Function, default: null },
  },
  emits: [
    /**
     * 请求更换当前行
     * @param {object} row - 通过选择许可检查的目标行
     */
    'current-change',
  ],
  setup(props, { emit }) {
    const UI = useUI();

    // --- 方法 ---
    /**
     * 解析 selectable 使用的数据视图索引
     * @returns {number|undefined} 完整数据视图零基索引
     */
    function selectableIndex() {
      return effectiveDataIndex(props.rowIndex, props.dataIndex);
    }

    /**
     * 阻止行点击冒泡，通过选择许可后发送当前行变更
     * @param {MouseEvent} e - 单选框点击事件
     */
    function onRadioClick(e) {
      stopPropagation(e);

      if (
        !resolveRowSelectable(
          props.column,
          props.row,
          selectableIndex(),
          props.selectable,
        )
      )
        return;

      emit('current-change', props.row);
    }

    return () => {
      const rowId = getRowId(props.row, props.rowKey);

      const currentRowId = props.currentRow
        ? getRowId(props.currentRow, props.rowKey)
        : undefined;

      const isSelectable = resolveRowSelectable(
        props.column,
        props.row,
        selectableIndex(),
        props.selectable,
      );

      return (
        <UI.Radio
          modelValue={currentRowId}
          value={rowId}
          disabled={!isSelectable}
          onClick={onRadioClick}
        />
      );
    };
  },
};

// --- 方法 ---
/**
 * 按选择列类型渲染行单选框或复选框，并连接相应事件
 * @param {{
 *   ctx: {
 *     currentRow: import('vue').Ref<object|undefined>,
 *     props: {
 *       rowKey: string|Function,
 *       selectable?: Function
 *     },
 *     onCurrentChange: Function
 *   },
 *   row: object,
 *   column: {
 *     type?: string,
 *     selectable?: Function,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   dataIndex?: number,
 *   onSelect: Function
 * }} options - 表体上下文、当前行列及复选事件处理函数；dataIndex 为完整数据视图零基索引（虚滚下优先）
 * @returns {import('vue').VNode} 自定义渲染节点或行选择控件节点
 */
export function renderSelectionCell({
  ctx,
  row,
  column,
  rowIndex,
  dataIndex,
  onSelect,
}) {
  const index = effectiveDataIndex(rowIndex, dataIndex);

  if (typeof column.render === 'function') {
    return (
      <RenderCell
        renderer={column.render}
        row={row}
        column={column}
        index={index}
      />
    );
  }

  if (typeof column.renderCell === 'function') {
    return (
      <RenderCell
        renderer={column.renderCell}
        row={row}
        column={column}
        index={index}
      />
    );
  }

  if (column.type === RADIO_KEY) {
    return (
      <BodyRadio
        row={row}
        column={column}
        rowIndex={rowIndex}
        dataIndex={dataIndex}
        currentRow={ctx.selection.currentRow.value}
        rowKey={ctx.shell.props.rowKey}
        selectable={ctx.shell.props.selectable}
        onCurrentChange={ctx.selection.onCurrentChange}
      />
    );
  }

  return (
    <BodyCheckbox
      row={row}
      column={column}
      rowIndex={rowIndex}
      dataIndex={dataIndex}
      rowKey={ctx.shell.props.rowKey}
      selectable={ctx.shell.props.selectable}
      onSelect={onSelect}
    />
  );
}
