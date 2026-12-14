import { ref, watch, h } from 'vue';
import { getPropValue } from '@claritynexus/shared';
import { isCellInEditMode, createEditHandlers } from '../utils/edit-handlers';
import { resolveErrorKey, effectiveDataIndex } from '../utils/row';
import { pickEdit } from '../utils/body-ctx';

/**
 * 单元格编辑草稿会话：本地 draft 绑定输入，聚焦期间忽略父级 modelValue 回写，避免光标跳动。
 * 透传 attrs 中的 trigger 事件（如 onBlur）；有 trigger=blur 时失焦不走 commit，
 * 改由外层校验 handler 硬提交，以便拿到 flush 后的存活行。
 * 与仓库其余 JSX 组件一致，使用 Options API 对象（不用 defineComponent）。
 */
const EditDraft = {
  name: 'EditDraft',
  inheritAttrs: false,
  props: {
    /** 当前单元格已落库值 */
    modelValue: { type: null, default: undefined },
    /** 列解析后的编辑器组件 */
    editor: { type: [Object, String, Function], required: true },
    /** 是否禁用编辑 */
    disabled: { type: Boolean, default: false },
  },
  emits: [
    /**
     * 输入过程中的草稿值（外层以 deferIdentity 就地落库）
     * @param {*} value - 编辑器当前草稿
     */
    'draft',
    /**
     * 失焦或硬提交时的定稿值（外层 flush 延迟身份）
     * @param {*} value - 本次会话最终值
     */
    'commit',
  ],
  setup(props, { emit, attrs }) {
    // --- 状态 ---
    const draft = ref(props.modelValue);

    /** 是否处于本次聚焦编辑会话 */
    const session = ref(false);

    /** 上次已 commit 的值，用于幂等跳过 */
    let lastCommitted = props.modelValue;

    // --- 侦听 ---
    watch(
      () => props.modelValue,
      (value) => {
        if (!session.value) {
          draft.value = value;
          lastCommitted = value;
        }
      },
    );

    // --- 方法 ---
    /**
     * 更新本地草稿并通知外层就地写值（deferIdentity）
     * @param {*} value - 编辑器新值
     */
    function onUpdate(value) {
      session.value = true;
      draft.value = value;
      emit('draft', value);
    }

    /**
     * 结束会话并提交当前草稿（幂等）；无 trigger 失焦路径调用以 flush 延迟身份
     */
    function commit() {
      if (!session.value && Object.is(draft.value, lastCommitted)) return;

      session.value = false;
      lastCommitted = draft.value;
      emit('commit', draft.value);
    }

    return () => {
      const {
        onBlur: prevBlur,
        onFocus: prevFocus,
        onFocusout: prevFocusout,
        'onUpdate:modelValue': triggerUpdate,
        ...rest
      } = attrs;

      return h(props.editor, {
        ...rest,
        modelValue: draft.value,
        disabled: props.disabled,
        onFocus: (event) => {
          session.value = true;
          prevFocus?.(event);
        },
        onBlur: (event) => {
          // trigger=blur 时由外层 handler 硬提交并校验（需拿到 flush 后的新行）；
          // 否则在此 commit 以 flush 延迟身份
          if (prevBlur) {
            session.value = false;
            lastCommitted = draft.value;
            prevBlur(event);
          } else {
            commit();
          }
        },
        onFocusout: (event) => {
          if (prevFocusout) {
            session.value = false;
            lastCommitted = draft.value;
            prevFocusout(event);
          } else if (!prevBlur) {
            commit();
          }
        },
        'onUpdate:modelValue': triggerUpdate
          ? [onUpdate, triggerUpdate]
          : onUpdate,
      });
    };
  },
};

/**
 * 检查编辑模式与只读状态，解析列编辑组件并连接字段更新
 * @param {{
 *   ctx: {
 *     props: {
 *       'readonly'?: boolean|Function,
 *       editable?: string|boolean,
 *       trim?: boolean|string|Function,
 *       rowKey: string|Function
 *     },
 *     validateErrorMap: import('vue').Ref<Record<string, string|undefined>>,
 *     pagedData: import('vue').Ref<Array<object>>,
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
 *     component?: string|object|Function,
 *     prop?: string,
 *     trigger?: string|Array<string>,
 *     trim?: boolean|string|Function,
 *     help?: string,
 *     extra?: string,
 *     showMessage?: boolean,
 *     editable?: 'ALL'|boolean|((row: object, column?: object, index?: number) => boolean),
 *     'readonly'?: boolean|Function,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   dataIndex: number
 * }} options - 表体上下文、当前行列及数据索引
 * @returns {import('vue').VNode|null} 编辑组件节点，非编辑状态时返回 null
 */
export function renderEditableCell({ ctx, row, column, rowIndex, dataIndex }) {
  if (!column.component) return null;

  const edit = pickEdit(ctx);

  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  const isReadonly = getPropValue(
    [ctx.shell.props.readonly, column.readonly],
    row,
    column,
    effectiveRowIndex,
  );

  if (
    !isCellInEditMode({
      props: ctx.shell.props,
      row,
      column,
      dataIndex: effectiveRowIndex,
    })
  )
    return null;

  const errorMsg =
    edit.validateErrorMap.value[
      resolveErrorKey(row, ctx.shell.props.rowKey, column.prop)
    ];

  const { component, prop } = column;

  const resolvedComponent = getPropValue(component, {
    row,
    column,
    $index: effectiveRowIndex,
    error: errorMsg,
  });

  if (!resolvedComponent) return null;

  const { handleDraft, handleCommit, handlers } = createEditHandlers({
    ctx,
    row,
    column,
    prop,
    effectiveRowIndex,
    isReadonly,
  });

  const hasError = !!errorMsg;

  const showMessage = hasError && column.showMessage !== false;

  const messageText = column.help ?? errorMsg;

  const editorChildren = [
    h(EditDraft, {
      modelValue: row[prop],
      editor: resolvedComponent,
      disabled: !!isReadonly,
      ...handlers,
      onDraft: handleDraft,
      onCommit: handleCommit,
    }),
  ];

  if (showMessage) {
    editorChildren.push(
      h(
        'div',
        {
          class: 'clarity-xtable--cell-editor-msg',
          role: 'alert',
        },
        messageText,
      ),
    );
  }

  return h(
    'div',
    {
      class: [
        'clarity-xtable--cell-editor',
        { 'clarity-xtable--cell-editor-error': hasError },
      ],
      'aria-invalid': hasError ? 'true' : undefined,
      title: hasError && showMessage ? messageText : column.extra,
    },
    editorChildren,
  );
}
