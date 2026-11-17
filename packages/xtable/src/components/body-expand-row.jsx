import { getRowId, effectiveDataIndex } from '../utils/row';
import { gridRowAttrs, gridCellAttrs } from '../utils/grid-aria';
import { pickLayout, pickExpand } from '../utils/body-ctx';
import { useInjectedBodyCtx } from '../hooks/use-injected-body-ctx';

export default {
  name: 'BodyExpandRow',
  inheritAttrs: false,
  props: {
    /**
     * 展开内容对应的业务数据行，字段由调用方模型和展开渲染函数决定
     * @type {object}
     */
    row: { type: Object, required: true },
    /** 展开行在当前渲染窗口中的索引 */
    rowIndex: { type: Number, required: true },
    /** 完整数据视图零基索引；虚滚下优先传给展开渲染 */
    dataIndex: { type: Number, default: undefined },
  },
  setup(props) {
    const ctx = useInjectedBodyCtx();

    const layout = pickLayout(ctx);

    const expand = pickExpand(ctx);

    return () => {
      const { row, rowIndex, dataIndex } = props;

      const key = getRowId(row, ctx.shell.props.rowKey);

      const col = expand.expandColumn.value;

      if (!col) return null;

      let classes = 'clarity-xtable--row clarity-xtable--row-expand';

      if (ctx.shell.props.stickyExpanded)
        classes += ' clarity-xtable--row-expand-sticky';

      const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

      const content =
        ctx.shell.host?.runFirst?.('row.expandedContent', {
          row,
          rowIndex: effectiveRowIndex,
          dataIndex: effectiveRowIndex,
          column: col,
        }) ??
        col.render?.({
          row,
          column: col,
          rowIndex: effectiveRowIndex,
          $index: effectiveRowIndex,
        });

      const leafCount = layout.viewportLeafColumns.value.length;

      const head =
        ctx.shell.props.showHeader === false
          ? 0
          : layout.headerRenderRows.value.length;

      const viewIndex =
        typeof dataIndex === 'number' ? dataIndex : effectiveRowIndex;

      const expandBefore = expand.expandedBeforePrefix?.value?.[viewIndex] ?? 0;

      // 紧挨父行下方：父行 aria + 1（并计入之前展开行，保持连续）
      return (
        <tr
          key={`expand-${key}`}
          class={classes}
          {...gridRowAttrs({
            rowIndex: head + viewIndex + 1 + expandBefore + 1,
          })}
        >
          <td
            colspan={leafCount}
            class="clarity-xtable--body-cell clarity-xtable--body-cell-expand"
            {...gridCellAttrs({
              columnIndex: 1,
              colSpan: leafCount,
            })}
          >
            {content}
          </td>
        </tr>
      );
    };
  },
};
