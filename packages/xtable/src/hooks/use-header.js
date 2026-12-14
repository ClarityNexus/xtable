import { computed, provide } from 'vue';
import { getColumnKey } from '@claritynexus/shared';
import { ORDER_ASCEND, ORDER_DESCEND } from '../constants/order';
import { HEADER_TH_KEY } from '../constants/inject';
import { isColumnSortable } from '../utils/column-capability';
import { useColumnResize } from './use-column-resize';

/**
 * 连接表头排序、筛选、全选和列宽调整能力，并向表头单元格提供上下文
 * 通过 provide 提供表头上下文
 * @param {object} options - 表头属性、缓存、排序筛选状态与事件能力
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {import('vue').Ref<Map<string, {
 *   ellipsis: false|{
 *     rows: number,
 *     suffixCount: number,
 *     placement?: import('@popperjs/core').Placement,
 *     popperClass?: string,
 *     effect?: string,
 *     popperOptions?: Partial<import('@popperjs/core').Options>
 *   },
 *   stopPropagation: false,
 *   disabled?: boolean,
 *   tooltipFormatter?: (ctx: { column: object, text: string }) => string
 * }>>} options.headerEllipsisPropsCache - 表头省略配置，省略对象保留列级扩展选项
 * @param {import('vue').Ref<Map<string, string>>} options.labelTextCache - 标题文本缓存
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').Ref<{
 *   leftMap: Record<string, number>,
 *   rightMap: Record<string, number>,
 *   rightmostLeftFixedKey: string|null,
 *   leftmostRightFixedKey: string|null
 * }>} options.fixedOffsets - 固定列偏移与边界列标识
 * @param {import('vue').Ref<number>} options.scrollLeft - 左侧滚动距离
 * @param {import('vue').Ref<number>} options.scrollRight - 右侧剩余滚动距离
 * @param {import('vue').Ref<{
 *   prop: string,
 *   order: string|null
 * }>} options.singleSortState - 单列排序状态
 * @param {import('vue').Ref<Array<{
 *   prop: string,
 *   order: string,
 *   importance: number,
 *   compare: ((a: object, b: object) => number)|null,
 *   sortMethod: ((a: object, b: object) => number)|undefined,
 *   sortBy: string|Array<string>|((row: object) => *)|undefined
 * }>>} options.multiSortState - 多列排序状态
 * @param {Map<string, Array<*>>} options.controlledFilterMap - 受控筛选状态
 * @param {import('vue').Ref<boolean>} options.isAllChecked - 全选状态
 * @param {import('vue').Ref<boolean>} options.isIndeterminate - 表头半选状态
 * @param {import('vue').Ref<HTMLElement>} options.tableElRef - 表格根节点引用
 * @param {import('vue').Ref<HTMLElement>} options.headerRef - 表头节点引用
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 布局宽度查询函数
 * @param {(key: string) => number} options.getMinimumWidth - 内容与配置下限查询函数
 * @param {(prop: string, values: Array<*>) => void} options.confirmFilter - 筛选值确认函数
 * @param {(newWidth: number, oldWidth: number, column: object, event: MouseEvent) => void} options.onHeaderDragend - 列宽拖拽结束处理函数
 * @param {(column: object) => void} options.onAutoSizeColumn - 单列宽度自适应函数
 * @param {(column: object, width: number) => void} options.onResizeWidth - 列宽预览更新函数
 * @param {(prop?: string) => void} options.resetFilter - 筛选重置函数
 * @param {() => void} options.runFilterSortPipeline - 筛选排序重算函数
 * @param {(value?: boolean) => void} options.toggleAllSelection - 全选切换函数
 * @param {ReturnType<typeof import('../plugins/plugin-host').createPluginHost>|null} options.host - 插件宿主
 */
export function useHeader({
  props,
  emit,
  headerEllipsisPropsCache,
  labelTextCache,
  allLeafColumns,
  fixedOffsets,
  scrollLeft,
  scrollRight,
  singleSortState,
  multiSortState,
  controlledFilterMap,
  isAllChecked,
  isIndeterminate: headerIndeterminate,
  tableElRef,
  headerRef,
  getLayoutWidth,
  getMinimumWidth,
  confirmFilter,
  onHeaderDragend,
  onAutoSizeColumn,
  onResizeWidth,
  resetFilter,
  runFilterSortPipeline,
  toggleAllSelection,
  host = null,
}) {
  const { onResizeStart } = useColumnResize({
    props,
    emit,
    tableElRef,
    headerRef,
    onHeaderDragend,
    onResizeWidth,
    getMinimumWidth,
  });

  // --- 方法 ---
  /**
   * 按列受控顺序、表格受控顺序、多列状态和单列状态读取当前排序方向
   * @param {object} col - 列配置
   * @returns {string|null} 当前排序方向，未排序时为 null
   */
  function getColumnSortOrder(col) {
    if (col.sortOrder !== undefined) {
      return col.sortOrder || null;
    }

    if (props.sortOrders) {
      const columnKey = getColumnKey(col);

      if (columnKey && props.sortOrders[columnKey] !== undefined) {
        return props.sortOrders[columnKey] || null;
      }
    }

    const multi = multiSortState?.value?.find((item) => item.prop === col.prop);

    if (multi?.order) return multi.order;

    const order =
      singleSortState.value.prop === col.prop
        ? singleSortState.value.order
        : null;

    return order || null;
  }

  /**
   * 使用列自定义切换规则，或依次切换升序、降序和未排序
   * @param {object} col - 列配置
   * @param {string|null} currentOrder - 当前排序方向
   * @returns {*} 下一排序方向或自定义规则的返回值
   */
  function getNextSortOrder(col, currentOrder) {
    if (typeof col.customNextSortOrder === 'function') {
      return col.customNextSortOrder(currentOrder);
    }

    if (currentOrder === ORDER_ASCEND) return ORDER_DESCEND;

    if (currentOrder === ORDER_DESCEND) return null;

    return ORDER_ASCEND;
  }

  /**
   * 切换可排序列的方向，更新非受控状态并发送排序与受控更新事件
   * @param {object} col - 点击的列配置
   */
  function onSortClick(col) {
    if (!isColumnSortable(col)) return;

    const { prop } = col;

    const currentOrder = getColumnSortOrder(col);

    const order = getNextSortOrder(col, currentOrder);

    if (col.sortOrder === undefined && !props.sortOrders) {
      singleSortState.value = { prop, order };
    }

    emit('sort-change', { column: col, prop, order: order || null });

    const sortStateVal =
      order == null
        ? null
        : {
            columnKey: prop,
            order,
            sorter: col.sorter || col.sortable || true,
          };

    emit('update:sorter', sortStateVal);
  }

  /**
   * 确认列筛选值并重算筛选排序管线
   * @param {string} prop - 列字段名
   * @param {*} vals - 确认的筛选值
   */
  function onFilterConfirm(prop, vals) {
    confirmFilter(prop, vals);
    runFilterSortPipeline?.();
  }

  /**
   * 重置指定列筛选并重算筛选排序管线
   * @param {string} prop - 列字段名
   */
  function onFilterReset(prop) {
    resetFilter(prop);
    runFilterSortPipeline?.();
  }

  /**
   * 将表头调整事件的列与元素转交给列宽拖拽能力
   * @param {{
   *   event: MouseEvent,
   *   column: object,
   *   thEl: HTMLElement
   * }} payload - 原始事件、列配置与表头元素，列配置保留扩展字段
   * @param {MouseEvent} payload.event - 拖拽起始事件
   * @param {object} payload.column - 待调整列配置
   * @param {HTMLElement} payload.thEl - 表头单元格
   */
  function onThResizeStart({ event, column: col, thEl }) {
    onResizeStart(event, col, thEl);
  }

  /**
   * 请求按指定表头列的内容自动调整列宽
   * @param {{column: object}} payload - 包含待调整列配置的事件数据，列配置保留扩展字段
   * @param {object} payload.column - 待调整列配置
   */
  function onThResizeFit({ column: col }) {
    onAutoSizeColumn?.(col);
  }

  // --- 派生 ---
  const isChecked = computed(() =>
    isAllChecked ? isAllChecked.value : props.isAllChecked,
  );

  const isIndeterminate = computed(() =>
    headerIndeterminate ? headerIndeterminate.value : props.isAllIndeterminate,
  );

  // 表头只依赖滚动边界开关，避免精确滚动距离变化触发所有表头重渲染。
  const shadowScrollLeft = computed(() => (scrollLeft.value > 0 ? 1 : 0));

  const shadowScrollRight = computed(() => (scrollRight.value > 0 ? 1 : 0));

  provide(HEADER_TH_KEY, {
    shell: { props, host },
    layout: {
      headerEllipsisPropsCache,
      labelTextCache,
      allLeafColumns,
      fixedOffsets,
      scrollLeft: shadowScrollLeft,
      scrollRight: shadowScrollRight,
      getLayoutWidth,
    },
    selection: {
      isChecked,
      isIndeterminate,
      toggleAllSelection,
    },
    interaction: {
      controlledFilterMap,
      getColumnSortOrder,
      onSortClick,
      onFilterConfirm,
      onFilterReset,
      onThResizeStart,
      onThResizeFit,
    },
  });
}
