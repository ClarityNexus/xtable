/**
 * 自定义单元格渲染边界
 * 将业务 `render` / `renderCell` 留在独立组件内，父级虚窗或表头重渲时，
 * 若 row / column / $index 未变则跳过业务渲染函数。
 * props 必须拆开，不能只传 scope：调用方常每次新建 scope 对象，整包传入会让浅比较失效。
 * 与仓库其余 JSX 组件一致，使用 Options API 对象。
 */
export const RenderCell = {
  name: 'RenderCell',
  inheritAttrs: false,
  props: {
    /** 列级或业务自定义渲染函数 */
    renderer: { type: Function, required: true },
    /** 当前行数据 */
    row: { type: Object, required: true },
    /** 当前列配置 */
    column: { type: Object, required: true },
    /** 完整数据视图零基行索引 */
    index: { type: Number, required: true },
  },
  setup(props) {
    return () =>
      props.renderer.call(props.column, {
        row: props.row,
        column: props.column,
        $index: props.index,
      });
  },
};
