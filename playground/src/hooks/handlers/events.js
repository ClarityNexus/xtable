import { ref } from 'vue';
import { COL_KEYS } from '@/constants/column-keys';
import { INFINITE_MAX } from '../state/data-generator';

/**
 * 创建记录选择变化的表格事件处理函数
 * @param {(message: string) => void} log - 接收事件消息的同步日志记录函数
 * @returns {{
 *   onSelectionChange: (val: object[]) => void,
 *   onSelect: (selection: object[], row: {id: string|number}|null|undefined) => void,
 *   onSelectAll: (selections: object[]) => void
 * }} 选择事件处理函数
 */
export function createSelectionHandlers(log) {
  return {
    /**
     * 记录选择集合变化后的行数
     * @param {object[]} val - 当前选中行
     */
    onSelectionChange(val) {
      log(`selection-change: ${val.length} rows`);
    },

    /**
     * 记录单行选择事件及当前选择总数
     * @param {object[]} selection - 当前选中行
     * @param {{id: string|number}|null|undefined} row - 本次操作的行标识
     */
    onSelect(selection, row) {
      log(
        `select: #${row?.[COL_KEYS.ID]} (${selection.length} selected total)`,
      );
    },

    /**
     * 记录全选事件后的选择行数
     * @param {object[]} selections - 当前选中行
     */
    onSelectAll(selections) {
      log(`select-all: ${selections.length} rows`);
    },
  };
}

/**
 * 比较字段值，将空值排在非空值之后
 * @param {*} left - 左侧字段值
 * @param {*} right - 右侧字段值
 * @returns {number} 相等或两侧均为空值时为零，左侧为空值或较大时为正，否则为负
 */
function compareValue(left, right) {
  if (left == null && right == null) return 0;

  if (left == null) return 1;

  if (right == null) return -1;

  if (left === right) return 0;

  return left > right ? 1 : -1;
}

/**
 * 同步受控排序状态并模拟远程排序筛选结果
 * @param {{
 *   useRemoteSortFilter: import('vue').Ref<boolean>,
 *   useSortOrders: import('vue').Ref<boolean>,
 *   useSortOrderCol: import('vue').Ref<boolean>,
 *   sortOrdersVal: import('vue').Ref<{[field: string]: 'ascending'|'descending'|false}>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>,
 *   remoteRows: import('vue').Ref<Array<object>|null>,
 *   remoteMessage: import('vue').Ref<string>
 * }} state - 排序开关、原始数据与远程结果状态
 * @param {import('vue').Ref<boolean>} state.useRemoteSortFilter - 远程排序筛选开关引用
 * @param {import('vue').Ref<boolean>} state.useSortOrders - 受控排序映射开关引用
 * @param {import('vue').Ref<boolean>} state.useSortOrderCol - 单列受控排序开关引用
 * @param {import('vue').Ref<{[field: string]: 'ascending'|'descending'|false}>} state.sortOrdersVal - 受控排序方向映射引用
 * @param {import('vue').ComputedRef<Array<object>|undefined>} state.tableData - 原始表格数据引用，行字段由当前数据源决定
 * @param {import('vue').Ref<Array<object>|null>} state.remoteRows - 远程模拟结果引用，保留原始行字段
 * @param {import('vue').Ref<string>} state.remoteMessage - 远程操作提示引用
 * @param {(message: string) => void} log - 接收事件消息的同步日志记录函数
 * @returns {{
 *   onSortChange: (context: {
 *     prop: string,
 *     order: 'ascending'|'descending'|false|null,
 *     column: {
 *       label?: string,
 *       [key: string]: unknown
 *     }
 *   }) => void,
 *   onRemoteFilter: (filters: {[field: string]: Array<unknown>}|null) => void,
 *   onFilterChange: () => void,
 *   onWorkerFallback: (context: {
 *     reasons: string[],
 *     rowCount: number
 *   }) => void
 * }} 排序筛选及工作线程降级事件处理函数
 */
export function createSortFilterHandlers(
  {
    useRemoteSortFilter,
    useSortOrders,
    useSortOrderCol,
    sortOrdersVal,
    tableData,
    remoteRows,
    remoteMessage,
  },
  log,
) {
  /**
   * 模拟后端按指定字段排序，取消排序时恢复原始数据
   * @param {string} prop - 排序字段
   * @param {'ascending'|'descending'|false|null} order - 排序方向或取消标记
   * @param {string} label - 用于结果提示的列标题
   */
  function applyRemoteSort(prop, order, label) {
    if (!order) {
      remoteRows.value = null;
      remoteMessage.value = '远程排序已取消，数据恢复原始顺序';

      return;
    }

    const direction = order === 'descending' ? -1 : 1;

    const rows = tableData.value.slice().sort((a, b) => {
      return compareValue(a[prop], b[prop]) * direction;
    });

    remoteRows.value = rows;
    remoteMessage.value = `后端已返回 ${label || prop} ${
      order === 'descending' ? '降序' : '升序'
    }，共 ${rows.length} 行`;
  }

  /**
   * 模拟后端按各字段候选值执行包含匹配并更新结果提示
   * @param {{[field: string]: Array<unknown>}|null} filters - 字段到筛选值数组的映射
   */
  function applyRemoteFilter(filters) {
    const entries = Object.entries(filters || {}).filter(
      ([, values]) => Array.isArray(values) && values.length > 0,
    );

    if (!entries.length) {
      remoteRows.value = null;
      remoteMessage.value = '远程筛选已清空，数据恢复原始顺序';

      return;
    }

    const rows = tableData.value.filter((row) =>
      entries.every(([field, values]) =>
        values.some((value) =>
          String(row[field] ?? '').includes(String(value)),
        ),
      ),
    );

    remoteRows.value = rows;
    remoteMessage.value = `后端已返回筛选结果 ${rows.length} 行`;
  }

  return {
    /**
     * 同步排序模型，并按远程模式决定是否重建数据结果
     * @param {{
     *   prop: string,
     *   order: 'ascending'|'descending'|false|null,
     *   column: {
     *     label?: string,
     *     [key: string]: unknown
     *   }
     * }} context - 排序变化信息，包含字段、方向和列配置
     * @param {string} context.prop - 排序字段
     * @param {'ascending'|'descending'|false|null} context.order - 排序方向或取消标记
     * @param {{
     *   label?: string,
     *   [key: string]: unknown
     * }} context.column - 排序列配置，保留其余扩展字段
     */
    onSortChange({ prop, order, column }) {
      if (useSortOrders?.value) {
        sortOrdersVal.value = { [prop]: order || false };
      } else if (useSortOrderCol?.value && prop === COL_KEYS.RATING) {
        sortOrdersVal.value = {
          ...sortOrdersVal.value,
          [COL_KEYS.RATING]: order || false,
        };
      }

      if (useRemoteSortFilter.value) {
        applyRemoteSort(prop, order, column?.label);
        log(remoteMessage.value);

        return;
      }

      remoteRows.value = null;
      log(`sort: ${prop} ${order || 'cancel'}`);
    },

    /**
     * 远程模式下应用筛选条件并记录后端模拟结果
     * @param {{[field: string]: Array<unknown>}|null} filters - 字段到筛选值数组的映射
     */
    onRemoteFilter(filters) {
      if (!useRemoteSortFilter.value) return;

      applyRemoteFilter(filters);
      log(remoteMessage.value);
    },

    /**
     * 根据当前模式记录本地筛选或远程请求提示
     */
    onFilterChange() {
      if (useRemoteSortFilter.value)
        log('filter-change → 模拟请求后端重新获取数据');
      else log('filter-change');
    },

    /**
     * 记录工作线程降级主线程的原因与数据规模
     * @param {{
     *   reasons: string[],
     *   rowCount: number
     * }} context - 包含降级原因数组和行数的事件信息
     * @param {string[]} context.reasons - 工作线程降级原因
     * @param {number} context.rowCount - 本次处理的数据行数
     */
    onWorkerFallback({ reasons, rowCount }) {
      log(
        `worker-fallback: ${rowCount} 行降级主线程，原因：${reasons.join('、')}`,
      );
    },
  };
}

/**
 * 创建行与单元格交互日志，并在启用时同步点击行高亮
 * @param {{
 *   highlightRow: import('vue').Ref<boolean>,
 *   highlightedKey: import('vue').Ref<string|number|null>
 * }} state - 行高亮开关与高亮行键状态
 * @param {import('vue').Ref<boolean>} state.highlightRow - 行高亮开关引用
 * @param {import('vue').Ref<string|number|null>} state.highlightedKey - 当前高亮行键引用
 * @param {(message: string) => void} log - 接收事件消息的同步日志记录函数
 * @returns {{
 *   onExpandChange: (row: {id: string|number}, keys: Array<object>|boolean) => void,
 *   onCellClick: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onCellDblClick: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onCellContextmenu: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onRowClick: (row: {id: string|number}) => void,
 *   onRowDblClick: (row: {id: string|number}) => void,
 *   onRowContextmenu: (row: {id: string|number}) => void
 * }} 行与单元格事件处理函数
 */
export function createCellRowHandlers({ highlightRow, highlightedKey }, log) {
  return {
    /**
     * 记录展开行变化；展开列为已展开行列表，树形为布尔目标态
     * @param {{id: string|number}} row - 展开状态变化的行标识
     * @param {Array<object>|boolean} keysOrExpanded - 展开列携带已展开行列表，树形模式携带目标展开状态
     */
    onExpandChange(row, keysOrExpanded) {
      const detail = Array.isArray(keysOrExpanded)
        ? `${keysOrExpanded.length} expanded`
        : `expanded=${keysOrExpanded}`;

      log(`expand: #${row[COL_KEYS.ID]} (${detail})`);
    },

    /**
     * 记录单元格单击对应的行键和字段
     * @param {{id: string|number}} row - 单击行标识
     * @param {{prop?: string}} column - 单击列字段
     */
    onCellClick(row, column) {
      log(`cell-click: #${row[COL_KEYS.ID]} ${column.prop}`);
    },

    /**
     * 记录单元格双击对应的行键和字段
     * @param {{id: string|number}} row - 双击行标识
     * @param {{prop?: string}} column - 双击列字段
     */
    onCellDblClick(row, column) {
      log(`cell-dblclick: #${row[COL_KEYS.ID]} ${column.prop}`);
    },

    /**
     * 记录单元格右键菜单事件对应的行键和字段
     * @param {{id: string|number}} row - 右键操作行标识
     * @param {{prop?: string}} column - 右键操作列字段
     */
    onCellContextmenu(row, column) {
      log(`cell-contextmenu: #${row[COL_KEYS.ID]} ${column.prop}`);
    },

    /**
     * 记录行单击，并在启用高亮时更新高亮行键
     * @param {{id: string|number}} row - 单击行标识
     */
    onRowClick(row) {
      log(`row-click: #${row[COL_KEYS.ID]}`);
      if (highlightRow.value) highlightedKey.value = row[COL_KEYS.ID];
    },

    /**
     * 记录双击行的行键
     * @param {{id: string|number}} row - 双击行标识
     */
    onRowDblClick(row) {
      log(`row-dblclick: #${row[COL_KEYS.ID]}`);
    },

    /**
     * 记录行右键菜单事件的行键
     * @param {{id: string|number}} row - 右键操作行标识
     */
    onRowContextmenu(row) {
      log(`row-contextmenu: #${row[COL_KEYS.ID]}`);
    },
  };
}

/**
 * 创建值变化、悬停、当前行与滚动位置的日志处理函数
 * @param {(message: string) => void} log - 接收事件消息的同步日志记录函数
 * @returns {{
 *   onValuesChange: (changedRows: object[]) => void,
 *   onHoverKey: (key: string|number|null) => void,
 *   onCurrentChange: (currentRow: {id: string|number}|null|undefined, oldRow: {id: string|number}|null|undefined) => void,
 *   onScroll: (position: {
 *     scrollLeft: number,
 *     scrollTop: number
 *   }) => void
 * }} 状态变化事件处理函数
 */
export function createHoverScrollHandlers(log) {
  return {
    /**
     * 记录修改过单元格值的行数
     * @param {object[]} changedRows - 值发生变化的行
     */
    onValuesChange(changedRows) {
      log(`values-change: ${changedRows.length} rows modified`);
    },

    /**
     * 悬停行键为真值时记录该键，零和空字符串等键不记录
     * @param {string|number|null} key - 当前悬停行键
     */
    onHoverKey(key) {
      if (key) log(`hover: ${key}`);
    },

    /**
     * 记录当前行切换前后的行键
     * @param {{id: string|number}|null|undefined} currentRow - 新当前行标识
     * @param {{id: string|number}|null|undefined} oldRow - 原当前行标识
     */
    onCurrentChange(currentRow, oldRow) {
      log(
        `current-change: #${currentRow?.[COL_KEYS.ID]} (old: #${oldRow?.[COL_KEYS.ID]})`,
      );
    },

    /**
     * 记录表格横向和纵向滚动偏移
     * @param {{
     *   scrollLeft: number,
     *   scrollTop: number
     * }} position - 包含横向与纵向滚动偏移的位置对象
     * @param {number} position.scrollLeft - 横向滚动偏移
     * @param {number} position.scrollTop - 纵向滚动偏移
     */
    onScroll({ scrollLeft, scrollTop }) {
      log(`scroll: left=${scrollLeft} top=${scrollTop}`);
    },
  };
}

/**
 * 创建无限加载、树懒加载和行列拖动的示例事件处理函数
 * @param {{
 *   loadingMore: import('vue').Ref<boolean>,
 *   infiniteNoMore: import('vue').ComputedRef<boolean>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   makeRow: Function,
 *   dragResult: import('vue').Ref<{
 *     fromKey: string|number,
 *     toKey: string|number,
 *     insertAfter: boolean
 *   }|null>,
 *   columnDragResult: import('vue').Ref<{
 *     oldIndex: number,
 *     newIndex: number
 *   }|null>
 * }} state - 加载数据、行生成函数及拖动结果状态
 * @param {import('vue').Ref<boolean>} state.loadingMore - 无限加载进行中状态引用
 * @param {import('vue').ComputedRef<boolean>} state.infiniteNoMore - 已达到无限加载上限的状态引用
 * @param {import('vue').Ref<Array<object>>} state.infiniteRows - 当前无限加载数据引用，行字段由生成函数决定
 * @param {Function} state.makeRow - 示例行生成函数
 * @param {import('vue').Ref<{
 *   fromKey: string|number,
 *   toKey: string|number,
 *   insertAfter: boolean
 * }|null>} state.dragResult - 行拖动结果引用
 * @param {import('vue').Ref<{
 *   oldIndex: number,
 *   newIndex: number
 * }|null>} state.columnDragResult - 列拖动结果引用
 * @param {(message: string) => void} log - 接收事件消息的同步日志记录函数
 * @returns {{
 *   unstableResizeText: import('vue').Ref<string>,
 *   onInfiniteLoad: () => void,
 *   onRowDragSort: (fromKey: string|number, toKey: string|number, insertAfter: boolean) => void,
 *   onLoad: (row: {
 *     id: string|number,
 *     children?: Array<{
 *       id: string|number,
 *       hasChildren?: boolean,
 *       [field: string]: unknown
 *     }>,
 *     [field: string]: unknown
 *   }) => Promise<void>,
 *   onDataChange: (dataArray: object[]) => void,
 *   onColumnDragSortCb: (oldIndex: number, newIndex: number) => void,
 *   onUnstableColumnResizeCb: (newWidth: number, oldWidth: number, column: {
 *     prop?: string,
 *     type?: string
 *   }) => void
 * }} 加载拖动事件处理函数与列宽受限提示状态
 */
export function createLoadDragHandlers(
  {
    loadingMore,
    infiniteNoMore,
    infiniteRows,
    makeRow,
    dragResult,
    columnDragResult,
  },
  log,
) {
  const unstableResizeText = ref('');

  return {
    unstableResizeText,
    /**
     * 未加载且未到上限时，延迟追加最多 20 行无限滚动数据
     */
    onInfiniteLoad() {
      if (loadingMore.value || infiniteNoMore.value) return;

      loadingMore.value = true;
      log('infinite load triggered');
      setTimeout(() => {
        const cur = infiniteRows.value;

        const nextCount = Math.min(cur.length + 20, INFINITE_MAX);

        infiniteRows.value = [
          ...cur,
          ...Array.from({ length: nextCount - cur.length }, (_, i) =>
            makeRow(cur.length + i),
          ),
        ];
        loadingMore.value = false;
        log(
          `infinite load done: ${infiniteRows.value.length} total${
            infiniteNoMore.value ? ' (no more)' : ''
          }`,
        );
      }, 2000);
    },

    /**
     * 保存并记录行拖动目标与插入方向
     * @param {string|number} fromKey - 拖动行键
     * @param {string|number} toKey - 目标行键
     * @param {boolean} insertAfter - 是否插入目标行之后
     */
    onRowDragSort(fromKey, toKey, insertAfter) {
      dragResult.value = { fromKey, toKey, insertAfter };
      log(`row drag: ${fromKey} → ${toKey}${insertAfter ? ' after' : ''}`);
    },

    /**
     * 延迟为树节点生成三个子节点以模拟懒加载
     * @param {{
     *   id: string|number,
     *   children?: Array<object>,
     *   [field: string]: unknown
     * }} row - 待加载子节点的行
     * @param {{
     *   expanded?: boolean,
     *   loading?: boolean,
     *   level: number,
     *   indent?: number
     * }} _treeNode - 树节点状态
     * @param {(children: Array<object>) => void} resolve - 传入子行并写入 row[children]
     */
    onLoad(row, _treeNode, resolve) {
      log(`lazy load: #${row[COL_KEYS.ID]}`);

      setTimeout(() => {
        const children = Array.from({ length: 3 }, () => {
          const child = makeRow(0);

          child[COL_KEYS.ID] = `child-${Date.now()}-${Math.random()}`;
          child.hasChildren = false;

          return child;
        });

        log(
          `lazy load done: #${row[COL_KEYS.ID]}, ${children.length} children`,
        );
        resolve(children);
      }, 500);
    },

    /**
     * 记录表格数据变化后的行数
     * @param {object[]} dataArray - 变化后的行数据
     */
    onDataChange(dataArray) {
      log(`data-change: ${dataArray.length} rows`);
    },

    /**
     * 保存并记录列拖动前后的索引
     * @param {number} oldIndex - 原列索引
     * @param {number} newIndex - 新列索引
     */
    onColumnDragSortCb(oldIndex, newIndex) {
      columnDragResult.value = { oldIndex, newIndex };
      log(`column drag: ${oldIndex} → ${newIndex}`);
    },

    /**
     * 展示列宽请求受限时的请求宽度与实际限制宽度
     * @param {number} newWidth - 请求列宽
     * @param {number} oldWidth - 限制后的列宽
     * @param {{
     *   prop?: string,
     *   type?: string
     * }} column - 受限列字段或特殊列类型
     */
    onUnstableColumnResizeCb(newWidth, oldWidth, column) {
      const name = column.prop || column.type || '?';

      unstableResizeText.value = `${name} 请求 ${Math.round(newWidth)}px，被限制为 ${Math.round(oldWidth)}px`;
      log(unstableResizeText.value);
    },
  };
}
