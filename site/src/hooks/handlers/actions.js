import { collectTreeKeys } from '@claritynexus/xtable/utils/tree';
import { COL_KEYS } from '../../constants/column-keys';
import { makeRow } from '../state/data-generator';

/**
 * 读取表格当前内部数据源，避免 API 替换后继续使用初始示例数据
 * @param {{
 *   tableRef: import('vue').Ref<{dataSource: {data: Array<object>}}|null>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   dataSize: import('vue').Ref<string>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>
 * }} state - 表格示例的响应式状态，行字段由当前数据源决定
 * @returns {Array<object>} 当前表格行数据，未挂载时为空数组
 */
function resolveTableData(state) {
  return state.tableRef.value?.dataSource.data || [];
}

/**
 * 创建选择 API 的示例操作并记录操作结果
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     toggleAllSelection: (selected?: boolean) => void,
 *     clearSelection: () => void,
 *     toggleRowSelection: (row: object, selected?: boolean) => void,
 *     dataSource: {
 *       data: Array<object>,
 *       total?: number
 *     }
 *   }|null>,
 *   checkedRowKeys: import('vue').Ref<Array<string|number>>
 * }} state - 表格引用与选择状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleCheckAll: () => void,
 *   handleUncheckAll: () => void,
 *   handleGetChecked: () => void,
 *   handleClearSelection: () => void,
 *   handleToggleAllSelection: () => void,
 *   handleToggleRowSelection: () => void
 * }} 选择操作处理函数
 */
export function createSelectionActions(state, log) {
  return {
    /**
     * 调用表格 API 选中全部行
     */
    handleCheckAll() {
      state.tableRef.value?.toggleAllSelection(true);
      log('check all');
    },

    /**
     * 调用表格 API 取消全部行的选择
     */
    handleUncheckAll() {
      state.tableRef.value?.toggleAllSelection(false);
      log('uncheck all');
    },

    /**
     * 将当前选中的行键写入日志
     */
    handleGetChecked() {
      log(`checked keys: ${state.checkedRowKeys.value.join(', ')}`);
    },

    /**
     * 清除表格选择状态并记录操作
     */
    handleClearSelection() {
      state.tableRef.value?.clearSelection();
      log('clear selection');
    },

    /**
     * 切换表格的全选状态
     */
    handleToggleAllSelection() {
      state.tableRef.value?.toggleAllSelection();
      log('toggle all selection');
    },

    /**
     * 存在首行数据时切换该行的选择状态
     */
    handleToggleRowSelection() {
      const row = state.tableRef.value?.dataSource?.data?.[0];

      if (!row) return;

      state.tableRef.value.toggleRowSelection(row);
      log(`toggle row selection: #${row[COL_KEYS.ID]}`);
    },
  };
}

/**
 * 创建树节点展开与当前行高亮的示例操作
 * @param {{
 *   tableRef: import('vue').Ref<{setCurrentRow: (row?: object|null) => void}|null>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>,
 *   rowKey: import('vue').ComputedRef<string|Function>,
 *   expandedRowKeys: import('vue').Ref<Array<string|number>>,
 *   defaultExpandAll: import('vue').Ref<boolean>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   dataSize: import('vue').Ref<string>
 * }} state - 表格引用、树展开及数据状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleExpandAll: () => void,
 *   handleCollapseAll: () => void,
 *   handleSetCurrentRow: () => void,
 *   handleClearCurrentRow: () => void
 * }} 展开与高亮操作处理函数
 */
export function createExpandHighlightActions(state, log) {
  return {
    /**
     * 收集树节点键并启用全部展开
     */
    handleExpandAll() {
      const allKeys = collectTreeKeys(
        resolveTableData(state),
        state.rowKey.value,
        'children',
      );

      state.expandedRowKeys.value = allKeys;
      state.defaultExpandAll.value = true;
      log(`expand all: ${allKeys.length} nodes`);
    },

    /**
     * 关闭默认全部展开并清空展开节点键
     */
    handleCollapseAll() {
      state.defaultExpandAll.value = false;
      state.expandedRowKeys.value = [];
      log('collapse all');
    },

    /**
     * 从当前模式数据中随机选择一行设为当前行
     */
    handleSetCurrentRow() {
      const rows = resolveTableData(state);

      if (rows.length === 0) return;

      const randomRow = rows[Math.floor(Math.random() * rows.length)];

      state.tableRef.value?.setCurrentRow(randomRow);
      log(`set current row: #${randomRow[COL_KEYS.ID]}`);
    },

    /**
     * 清除表格当前行高亮
     */
    handleClearCurrentRow() {
      state.tableRef.value?.setCurrentRow();
      log('clear current row');
    },
  };
}

/**
 * 创建指定行、单元格定位与无限数据重置操作
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     scrollToRow: (index: number) => void,
 *     scrollToCell: (index: number, columnIndex: number) => void,
 *     scrollTo: (params?: {
 *       left?: number,
 *       top?: number,
 *       index?: number,
 *       position?: string
 *     }) => void
 *   }|null>,
 *   infiniteRows: import('vue').Ref<Array<object>>
 * }} state - 表格引用与无限滚动数据状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleScrollToRow: () => void,
 *   handleScrollToCell: () => void,
 *   handleScrollToCenter: () => void,
 *   handleResetInfinite: () => void
 * }} 滚动操作处理函数
 */
export function createScrollActions(state, log) {
  return {
    /**
     * 将表格滚动到索引为 25 的行
     */
    handleScrollToRow() {
      state.tableRef.value?.scrollToRow(25);
      log('scroll to row 25');
    },

    /**
     * 将表格滚动到行索引 10、列索引 5 的单元格
     */
    handleScrollToCell() {
      state.tableRef.value?.scrollToCell(10, 5);
      log('scroll to cell (10, 5)');
    },

    /**
     * 将索引为 30 的行定位到视口中部
     */
    handleScrollToCenter() {
      state.tableRef.value?.scrollTo({ index: 30, position: 'center' });
      log('scrollTo index=30 center');
    },

    /**
     * 将无限滚动数据重建为最初的 20 行
     */
    handleResetInfinite() {
      state.infiniteRows.value = Array.from({ length: 20 }, (_, i) =>
        makeRow(i),
      );
      log('reset infinite');
    },
  };
}

/**
 * 创建排序与筛选 API 的示例操作
 * @param {{tableRef: import('vue').Ref<{
 *   clearSort: () => Promise<void>|undefined,
 *   clearFilter: (columnKeys?: Array<string>) => void,
 *   sort: (prop: string, order: string|null, columns?: Array<object>) => Promise<void>|undefined,
 *   filter: (filterState: Record<string, unknown>|null) => void
 * }|null>}} state - 表格引用状态
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleClearSort: () => void,
 *   handleClearFilter: () => void,
 *   handleSortByProp: () => void,
 *   handleApplyFilter: () => void
 * }} 排序筛选操作处理函数
 */
export function createSortFilterActions(state, log) {
  return {
    /**
     * 清除表格排序条件
     */
    handleClearSort() {
      state.tableRef.value?.clearSort();
      log('clear sort');
    },

    /**
     * 清除表格筛选条件
     */
    handleClearFilter() {
      state.tableRef.value?.clearFilter();
      log('clear filter');
    },

    /**
     * 按销量字段应用降序排序
     */
    handleSortByProp() {
      state.tableRef.value?.sort(COL_KEYS.SALES_QTY, 'descending');
      log('sort by salesQty desc');
    },

    /**
     * 将品类筛选条件设为数码
     */
    handleApplyFilter() {
      state.tableRef.value?.filter({ [COL_KEYS.CATEGORY]: ['数码'] });
      log("applyFilter: category='数码'");
    },
  };
}

/**
 * 创建数据源替换、行增删改和数据查询示例操作
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     setDataSource: (val: {
 *       data?: Array<object>,
 *       total?: number
 *     }) => void,
 *     insertRow: (row: object|number, ...items: Array<object|boolean>) => void,
 *     resetDataSource: () => void,
 *     removeRow: (row?: object|Array<object>) => void,
 *     updateRow: (row: object, value: object, customizer?: import('lodash-es').MergeWithCustomizer) => void,
 *     getFilteredAndSortedData: () => Array<object>,
 *     removeVirtualProperties: (data: unknown) => unknown,
 *     dataSource: {
 *       data: Array<object>,
 *       total?: number
 *     }
 *   }|null>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   dataSize: import('vue').Ref<string>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>
 * }} state - 表格引用与各模式数据状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleSetDataSource: () => void,
 *   handleAppendRow: () => void,
 *   handleResetDataSource: () => void,
 *   handleInsertRow: () => void,
 *   handleRemoveRow: () => void,
 *   handleUpdateRow: () => void,
 *   handleGetFilteredSortedData: () => void,
 *   handleRemoveVirtualProperties: () => void,
 *   handleViewDataSource: () => void
 * }} 数据源操作处理函数
 */
export function createDataSourceActions(state, log) {
  return {
    /**
     * 使用十行新产品记录替换表格内部数据源
     */
    handleSetDataSource() {
      const newData = Array.from({ length: 10 }, (_, i) => {
        const row = makeRow(500 + i);

        row[COL_KEYS.NAME] = `【替换】产品${i + 1}`;

        return row;
      });

      state.tableRef.value?.setDataSource({
        data: newData,
        total: newData.length,
      });
      log(`setDataSource: ${newData.length} rows`);
    },

    /**
     * 向表格末尾追加带唯一行键的产品记录
     */
    handleAppendRow() {
      const row = makeRow(600);

      row[COL_KEYS.ID] = `appended-${Date.now()}`;
      row[COL_KEYS.NAME] = `【追加】${row[COL_KEYS.NAME]}`;
      state.tableRef.value?.insertRow(-1, row);
      log('insertRow: appended 1 row');
    },

    /**
     * 调用 API 清空表格数据源与总数
     */
    handleResetDataSource() {
      state.tableRef.value?.resetDataSource();
      log('resetDataSource');
    },

    /**
     * 在表格末尾插入标记为新插入行的记录
     */
    handleInsertRow() {
      const newRow = makeRow(9999);

      newRow[COL_KEYS.ID] = `inserted-${Date.now()}`;
      newRow[COL_KEYS.NAME] = `【新插入行】${newRow[COL_KEYS.NAME]}`;
      state.tableRef.value?.insertRow(-1, newRow);
      log('insert row at end');
    },

    /**
     * 数据非空时删除表格当前数据源的最后一行
     */
    handleRemoveRow() {
      const rows = state.tableRef.value?.dataSource.data || [];

      if (rows.length > 0) {
        const lastRow = rows[rows.length - 1];

        state.tableRef.value?.removeRow(lastRow);
        log(`remove row: #${lastRow[COL_KEYS.ID]}`);
      } else {
        log('removeRow: no rows');
      }
    },

    /**
     * 更新表格当前数据源首行的产品名称和销量
     */
    handleUpdateRow() {
      const rows = state.tableRef.value?.dataSource.data || [];

      if (rows.length > 0) {
        const row = rows[0];

        state.tableRef.value?.updateRow(row, {
          ...row,
          [COL_KEYS.NAME]: `【已更新】${row[COL_KEYS.NAME]}`,
          [COL_KEYS.SALES_QTY]: 999,
        });
        log(`update row: #${row[COL_KEYS.ID]}`);
      } else {
        log('updateRow: no rows');
      }
    },

    /**
     * 查询筛选排序后的数据并记录行数
     */
    handleGetFilteredSortedData() {
      const d = state.tableRef.value?.getFilteredAndSortedData();

      log(
        `getFilteredAndSortedData: ${d ? d.length : 0} rows after filter/sort`,
      );
    },

    /**
     * 清理表格当前数据源的虚拟属性并记录行数与示例字段
     */
    handleRemoveVirtualProperties() {
      const cleaned = state.tableRef.value?.removeVirtualProperties(
        state.tableRef.value?.dataSource.data || [],
      );

      if (cleaned) {
        log(
          `removeVirtualProperties: ${cleaned.length} rows cleaned, sample keys: ${Object.keys(
            cleaned[0] || {},
          )
            .slice(0, 5)
            .join(', ')}`,
        );
      }
    },

    /**
     * 记录表格内部数据源的行数与总数
     */
    handleViewDataSource() {
      const ds = state.tableRef.value?.dataSource;

      log(
        `dataSource: data=${ds?.data?.length ?? 0} rows, total=${ds?.total ?? '-'}`,
      );
    },
  };
}

/**
 * 创建表格校验、差异查询与编辑行设置操作
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     validate: (row?: object, key?: string|Array<string>, scrollIntoView?: boolean) => Promise<Array<object>>,
 *     clearValidate: () => void,
 *     getDifferenceSource: () => Array<object>,
 *     resetComparisonSource: () => void,
 *     setCurrentEditingRow: (row: object) => void
 *   }|null>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   dataSize: import('vue').Ref<string>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>
 * }} state - 表格引用与各模式数据状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleValidate: () => Promise<Array<object>|undefined>|undefined,
 *   handleClearValidate: () => void,
 *   handleGetDiffSource: () => void,
 *   handleResetComparisonSource: () => void,
 *   handleSetCurrentEditingRow: () => void
 * }} 编辑操作处理函数
 */
export function createEditActions(state, log) {
  return {
    /**
     * 发起表格校验并异步记录通过、错误或异常结果
     * @returns {Promise<Array<object>|undefined>|undefined} 校验任务，未挂载时为空
     */
    handleValidate() {
      return state.tableRef.value
        ?.validate()
        .then((res) => {
          log(
            `validate: ${res?.length === 0 ? '全部通过' : JSON.stringify(res)}`,
          );

          return res;
        })
        .catch((error) => {
          log(`validate failed: ${error?.message || String(error)}`);
        });
    },

    /**
     * 清除表格校验提示
     */
    handleClearValidate() {
      state.tableRef.value?.clearValidate();
      log('clear validate');
    },

    /**
     * 查询与比较源不同的记录并输出差异行数
     */
    handleGetDiffSource() {
      const diff = state.tableRef.value?.getDifferenceSource();

      if (diff) log(`diff source: ${diff.length} rows changed`);
      else log('no diff source available');
    },

    /**
     * 重置用于编辑差异检测的比较数据源
     */
    handleResetComparisonSource() {
      state.tableRef.value?.resetComparisonSource();
      log('resetComparisonSource');
    },

    /**
     * 将当前模式首行设为正在编辑的行
     */
    handleSetCurrentEditingRow() {
      const rows = resolveTableData(state);

      if (rows.length === 0) return;

      state.tableRef.value?.setCurrentEditingRow(rows[0]);
      log(`setCurrentEditingRow: #${rows[0][COL_KEYS.ID]}`);
    },
  };
}

/**
 * 创建启用分页后跳页与恢复页码的示例操作
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     page: (val: number) => void,
 *     resetPageNo: () => void
 *   }|null>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   showPager: import('vue').Ref<boolean>
 * }} state - 表格引用与分页模式状态
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handlePage2: () => void,
 *   handleResetPageNo: () => void
 * }} 分页操作处理函数
 */
export function createPaginationActions(state, log) {
  /**
   * 关闭无限滚动并显示分页器
   */
  function showPaging() {
    state.useInfiniteScroll.value = false;
    state.showPager.value = true;
  }

  return {
    /**
     * 启用分页并跳转到第二页
     */
    handlePage2() {
      showPaging();
      state.tableRef.value?.page(2);
      log('jump to page 2');
    },

    /**
     * 启用分页并重置表格页码
     */
    handleResetPageNo() {
      showPaging();
      state.tableRef.value?.resetPageNo();
      log('resetPageNo');
    },
  };
}

/**
 * 创建列调试、级联选择、重置及文件导入导出操作
 * @param {{
 *   tableRef: import('vue').Ref<{
 *     getColumns: () => Array<{
 *       label?: string,
 *       prop?: string,
 *       type?: string,
 *       [key: string]: unknown
 *     }>,
 *     toggleCascadeSelection: (node: object, checked?: boolean) => void,
 *     resetAll: () => void,
 *     downloadCsv: (options?: {
 *       fileName?: string,
 *       keepOriginalData?: boolean
 *     }) => Promise<void>,
 *     downloadXlsx: (options?: {
 *       fileName?: string,
 *       keepOriginalData?: boolean,
 *       sheetName?: string
 *     }) => Promise<void>,
 *     importXlsx: (file: Blob|ArrayBuffer, options?: {
 *       sheet?: string|number,
 *       headerRows?: number
 *     }) => Promise<{
 *       rows: Array<{[field: string]: string|number}>,
 *       sheetName: string
 *     }>,
 *     print: (options?: {
 *       title?: string,
 *       selectedOnly?: boolean,
 *       selectedRangeOnly?: boolean,
 *       data?: Array<object>
 *     }) => void
 *   }|null>,
 *   checkedRowKeys: import('vue').Ref<Array<string|number>>,
 *   rowKey: import('vue').ComputedRef<string|Function>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   dataSize: import('vue').Ref<string>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>
 * }} state - 表格引用、选择与数据状态，数据源保留业务行字段
 * @param {(message: string) => void} log - 示例日志记录函数
 * @returns {{
 *   handleDumpColumns: () => void,
 *   handleToggleCascadeSelection: () => void,
 *   handleResetAll: () => void,
 *   handleDownloadCsv: () => void,
 *   handleDownloadXlsx: () => void,
 *   handleImportXlsx: (event: Event & {target: HTMLInputElement}) => void,
 *   handlePrint: () => void
 * }} 调试与导入导出处理函数
 */
export function createDebugExportActions(state, log) {
  return {
    /**
     * 查询当前可见叶子列并逐列记录标题或字段标识
     */
    handleDumpColumns() {
      const cols = state.tableRef.value?.getColumns();

      if (cols) {
        log(`${cols.length} columns visible`);
        cols.forEach((c, i) => {
          log(`  [${i}] ${c.label || c.prop || c.type}`);
        });
      }
    },

    /**
     * 根据首个节点当前选择状态切换其级联选择
     */
    handleToggleCascadeSelection() {
      const rows = resolveTableData(state);

      if (rows.length === 0) return;

      const node = rows[0];

      const rowKey = state.rowKey.value;

      const key = typeof rowKey === 'function' ? rowKey(node) : node[rowKey];

      state.tableRef.value?.toggleCascadeSelection(
        node,
        !state.checkedRowKeys.value.includes(key),
      );
      log(`toggleCascadeSelection: #${node[COL_KEYS.ID]}`);
    },

    /**
     * 调用表格 API 重置全部内部状态
     */
    handleResetAll() {
      state.tableRef.value?.resetAll();
      log('reset all');
    },

    /**
     * 以示例文件名下载表格 CSV
     */
    handleDownloadCsv() {
      state.tableRef.value?.downloadCsv({ fileName: '表格导出' });
      log('CSV export');
    },

    /**
     * 以示例文件名下载表格 XLSX
     */
    handleDownloadXlsx() {
      state.tableRef.value?.downloadXlsx({ fileName: '表格导出' });
      log('xlsx export');
    },

    /**
     * 导入文件输入框选中的首个 XLSX 文件并记录行数
     * @param {Event & {target: HTMLInputElement}} event - 文件输入框的变更事件
     */
    handleImportXlsx(event) {
      const file = event.target.files?.[0];

      event.target.value = '';

      if (!file) return;

      state.tableRef.value?.importXlsx(file).then((result) => {
        log(`xlsx import: ${result?.rows?.length || 0} rows`);

        return result;
      });
    },

    /**
     * 使用示例标题打印表格
     */
    handlePrint() {
      state.tableRef.value?.print({ title: '表格打印' });
      log('print');
    },
  };
}
