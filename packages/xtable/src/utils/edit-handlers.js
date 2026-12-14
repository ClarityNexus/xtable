import {
  isColumnAlwaysEditable,
  isRowMarkedEditable,
} from '@claritynexus/shared';
import { getTrimStringValue } from './get';
import { getRowId } from './row';
import { pickEdit } from './body-ctx';

/**
 * 当前单元格是否处于可编辑展示/提交条件（表级 ALL、行编辑态或列级始终可编）
 * @param {{
 *   props: {
 *     editable?: string|boolean
 *   },
 *   row: {
 *     [key: string]: unknown
 *   },
 *   column: {
 *     editable?: boolean|string|((row: object, column?: object, index?: number) => boolean),
 *     [key: string]: unknown
 *   },
 *   dataIndex?: number
 * }} options - 表属性、行、列与可选行索引
 * @returns {boolean} 是否应按编辑态处理该单元格
 */
export function isCellInEditMode({ props, row, column, dataIndex }) {
  return (
    props?.editable === 'ALL' ||
    isRowMarkedEditable(row) ||
    isColumnAlwaysEditable(column, row, dataIndex)
  );
}

/**
 * 解析单元格校验触发时机：优先列级 `trigger`，否则收集 `rules[].trigger`；皆无则即时校验
 * @param {{
 *   trigger?: string|Array<string>,
 *   rules?: import('async-validator').RuleItem|Array<import('async-validator').RuleItem>
 * }} column - 列配置
 * @returns {string[]} 归一化后的事件名列表（如 blur、change）
 */
export function resolveColumnTriggers(column) {
  if (column?.trigger !== undefined) {
    return [column.trigger].flat().filter(Boolean);
  }

  let rules = [];

  if (Array.isArray(column?.rules)) {
    rules = column.rules;
  } else if (column?.rules) {
    rules = [column.rules];
  }

  return [
    ...new Set(
      rules.flatMap((rule) =>
        rule?.trigger != null ? [rule.trigger].flat().filter(Boolean) : [],
      ),
    ),
  ];
}

/**
 * 组装草稿写入、失焦提交与 trigger 校验回调
 * @param {{
 *   ctx: {
 *     props: {
 *       trim?: boolean|string|Function,
 *       rowKey: string|Function
 *     },
 *     pagedData?: import('vue').Ref<Array<object>>,
 *     replaceRowValue?: (
 *       row: object,
 *       prop: string,
 *       value: unknown,
 *       options?: { deferIdentity?: boolean }
 *     ) => object,
 *     onValuesChange?: (
 *       value: unknown,
 *       prop: string,
 *       meta: { row: object, $index: number }
 *     ) => void,
 *     validateCell?: (row: object, prop: string) => Promise<boolean>
 *   },
 *   row: object,
 *   column: {
 *     trigger?: string|Array<string>,
 *     rules?: import('async-validator').RuleItem|Array<import('async-validator').RuleItem>,
 *     trim?: boolean|string|Function
 *   },
 *   prop: string,
 *   effectiveRowIndex: number,
 *   isReadonly: boolean
 * }} options - 编辑上下文
 * @returns {{
 *   handleDraft: (value: *) => void,
 *   handleCommit: (value: *) => void,
 *   handlers: Record<string, Function>
 * }} 编辑回调；handlers 键为 trigger 对应的 Vue 事件名（如 onBlur）
 */
export function createEditHandlers({
  ctx,
  row,
  column,
  prop,
  effectiveRowIndex,
  isReadonly,
}) {
  const edit = pickEdit(ctx);

  const triggers = resolveColumnTriggers(column);

  /**
   * 在 pagedData 中解析当前行身份，避免重复 blur 仍拿 flush 前闭包行去校验
   * @param {object} seed - replace / flush 返回的行
   * @returns {object} 索引中的存活行，找不到时回退 seed
   */
  function resolveLiveRow(seed) {
    if (!seed) return seed;

    const id = getRowId(seed, ctx.shell.props.rowKey);

    const rows = ctx.shell.pagedData?.value;

    if (!Array.isArray(rows)) return seed;

    return (
      rows.find((entry) => getRowId(entry, ctx.shell.props.rowKey) === id) ??
      seed
    );
  }

  /**
   * 输入草稿：就地写字段并派发变更，不换行身份；无 trigger 时即时校验
   * @param {*} value - 编辑组件的新值
   */
  function handleDraft(value) {
    if (isReadonly) return;

    const next = edit.replaceRowValue
      ? edit.replaceRowValue(row, prop, value, { deferIdentity: true })
      : row;

    edit.onValuesChange?.(value, prop, {
      row: next,
      $index: effectiveRowIndex,
    });

    if (triggers.length === 0) edit.validateCell?.(next, prop);
  }

  /**
   * 失焦/硬提交：仅 flush 延迟身份与历史；值变更已由 draft 派发，此处不再重复 onValuesChange
   * @param {*} value - 当前草稿值
   */
  function handleCommit(value) {
    if (isReadonly) return;

    edit.replaceRowValue?.(row, prop, value);
  }

  /**
   * 按配置的控件事件提交去空格后的当前值并校验字段。
   * 仅当 trim 后相对当前字段确有变化时再派发；身份 flush 本身不重复事件。
   * flush 后以 pagedData 存活行为准，避免重复 blur 用旧行被 byKey 取消。
   */
  function handleValidationTrigger() {
    if (isReadonly) return;

    const previous = row[prop];

    const value = getTrimStringValue(
      previous,
      column.trim ?? ctx.shell.props.trim,
    );

    const next = edit.replaceRowValue?.(row, prop, value) ?? row;

    if (!Object.is(value, previous))
      edit.onValuesChange?.(value, prop, {
        row: next,
        $index: effectiveRowIndex,
      });

    edit.validateCell?.(resolveLiveRow(next), prop);
  }

  const handlers = {};

  for (const trigger of triggers) {
    const event = trigger.startsWith('on')
      ? trigger
      : `on${trigger[0].toUpperCase()}${trigger.slice(1)}`;

    handlers[event] = handleValidationTrigger;
  }

  return { handleDraft, handleCommit, handlers };
}
