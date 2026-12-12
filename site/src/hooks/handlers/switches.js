/**
 * 协调无限滚动、分页和数据量切换时的虚拟滚动状态
 * @param {{
 *   dataSize: import('vue').Ref<string>,
 *   virtualScrollY: import('vue').Ref<boolean>,
 *   useInfiniteScroll: import('vue').Ref<boolean>
 * }} state - 数据规模与滚动模式的响应式状态
 * @param {import('vue').Ref<string>} state.dataSize - 数据规模选项引用
 * @param {import('vue').Ref<boolean>} state.virtualScrollY - 纵向虚拟滚动开关引用
 * @param {import('vue').Ref<boolean>} state.useInfiniteScroll - 无限滚动开关引用
 * @returns {{
 *   onInfiniteSwitch: (v: boolean) => void,
 *   onPagerSwitch: (v: boolean) => void,
 *   onDataSizeChange: (val: string) => void
 * }} 模式切换处理函数
 */
export function createSwitchHandlers({
  dataSize,
  virtualScrollY,
  useInfiniteScroll,
}) {
  return {
    /**
     * 开启无限滚动时启用纵向虚拟滚动并选择基础数据集
     * @param {boolean} v - 无限滚动是否开启
     */
    onInfiniteSwitch(v) {
      if (v) {
        virtualScrollY.value = true;
        dataSize.value = '50';
      }
    },

    /**
     * 开启分页时关闭纵向虚拟滚动与无限滚动
     * @param {boolean} v - 分页是否开启
     */
    onPagerSwitch(v) {
      if (v) {
        virtualScrollY.value = false;
        useInfiniteScroll.value = false;
      }
    },

    /**
     * 更新数据规模，为非基础数据集启用纵向虚拟滚动
     * @param {string} val - 数据规模选项值
     */
    onDataSizeChange(val) {
      dataSize.value = val;
      if (val !== '50') virtualScrollY.value = true;
    },
  };
}

/**
 * 同步表格排序、筛选和分页双向绑定值并记录变化
 * @param {{
 *   sorterVal: import('vue').Ref<{
 *     columnKey: string,
 *     order: 'ascending'|'descending',
 *     sorter: boolean|object|Function
 *   }|null>,
 *   filtersVal: import('vue').Ref<{[field: string]: Array<unknown>}>,
 *   pageVal: import('vue').Ref<number>,
 *   pageSizeVal: import('vue').Ref<number>
 * }} state - 排序、筛选与分页的响应式状态
 * @param {import('vue').Ref<{
 *   columnKey: string,
 *   order: 'ascending'|'descending',
 *   sorter: boolean|object|Function
 * }|null>} state.sorterVal - 排序模型引用
 * @param {import('vue').Ref<{[field: string]: Array<unknown>}>} state.filtersVal - 筛选模型引用
 * @param {import('vue').Ref<number>} state.pageVal - 页码引用
 * @param {import('vue').Ref<number>} state.pageSizeVal - 每页条数引用
 * @param {(message: string) => void} log - 接收更新消息的同步日志记录函数
 * @returns {{
 *   onUpdateSorter: (val: {
 *     columnKey: string,
 *     order: 'ascending'|'descending',
 *     sorter: boolean|object|Function
 *   }|null) => void,
 *   onUpdateFilters: (val: {[field: string]: Array<unknown>}) => void,
 *   onUpdatePage: (val: number) => void,
 *   onUpdatePageSize: (val: number) => void
 * }} 双向绑定更新处理函数
 */
export function createModelSyncHandlers(
  { sorterVal, filtersVal, pageVal, pageSizeVal },
  log,
) {
  return {
    /**
     * 接收并记录表格排序模型的更新
     * @param {{
     *   columnKey: string,
     *   order: 'ascending'|'descending',
     *   sorter: boolean|object|Function
     * }|null} val - 新排序模型
     */
    onUpdateSorter(val) {
      sorterVal.value = val;
      log(`v-model:sorter updated: ${JSON.stringify(val)}`);
    },

    /**
     * 接收并记录表格筛选模型的更新
     * @param {{[field: string]: Array<unknown>}} val - 新筛选模型
     */
    onUpdateFilters(val) {
      filtersVal.value = val;
      log(`v-model:filters updated: ${JSON.stringify(val)}`);
    },

    /**
     * 接收并记录表格页码的更新
     * @param {number} val - 新页码
     */
    onUpdatePage(val) {
      pageVal.value = val;
      log(`v-model:page updated: ${val}`);
    },

    /**
     * 接收并记录表格每页条数的更新
     * @param {number} val - 新每页条数
     */
    onUpdatePageSize(val) {
      pageSizeVal.value = val;
      log(`v-model:pageSize updated: ${val}`);
    },
  };
}
