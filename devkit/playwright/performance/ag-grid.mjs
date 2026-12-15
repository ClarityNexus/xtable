import {
  createGrid,
  ModuleRegistry,
  AllCommunityModule,
  themeQuartz,
} from 'ag-grid-community';

/**
 * AG Grid 使用客户端行模型及公开行高回调，不启用企业模块。
 * @param {{ data: Array<object>, columns: Array<{ key: string }>, dynamic?: boolean }} props - 行数据、列定义与是否动态行高
 * @returns {{ unmount: () => void }} 卸载句柄
 */
export function mount(props) {
  ModuleRegistry.registerModules([AllCommunityModule]);
  const root = document.createElement('div');
  root.className = 'comparison-root';
  root.style.height = '480px';
  document.querySelector('#native-host').append(root);
  const api = createGrid(root, {
    theme: themeQuartz.withParams({ headerHeight: 40, rowHeight: 45 }),
    rowData: props.data,
    columnDefs: props.columns.map((column) => ({
      colId: column.key,
      headerName: column.key,
      field: 'value',
      width: 120,
    })),
    defaultColDef: { sortable: false, resizable: false },
    rowHeight: 45,
    getRowHeight: props.dynamic
      ? ({ node }) => 53 + (node.rowIndex % 5) * 16
      : undefined,
    rowBuffer: 5,
    animateRows: false,
    suppressCellFocus: true,
    getRowId: ({ data }) => data.id,
  });
  return {
    unmount() {
      api.destroy();
      root.remove();
    },
  };
}
