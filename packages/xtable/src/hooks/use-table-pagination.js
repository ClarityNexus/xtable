import { shallowReactive, computed, watch } from 'vue';
import { APPEND_SUPPLEMENTARY_KEY } from '@claritynexus/shared';
import { withDefault } from '../utils/get';

/**
 * 分页状态、展示切片与分页事件
 * @param {object} options - 分页依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发
 * @param {{ data: Array<object>, total: number }} options.dataSource - 数据源
 * @param {import('vue').ComputedRef<Array<object>>} options.treeFlattenedData - 可见平铺行
 * @param {import('vue').Ref<Array<object>>} [options.leadingRows] - 汇总行
 * @param {import('vue').Ref<Array<object>>} [options.trailingRows] - 补充行
 * @param {import('vue').Ref<boolean>} [options.groupPagination] - 是否按分组分页
 * @param {Record<string, *>|null} [options.extension] - 覆盖层扩展
 * @param {ReturnType<typeof import('../plugins/plugin-host').createPluginHost>|null} [options.host] - 插件宿主
 * @returns {{
 *   pagination: Record<string, number>,
 *   displayTotal: import('vue').ComputedRef<number>,
 *   pagedData: import('vue').ComputedRef<Array<object>>,
 *   showPager: import('vue').ComputedRef<boolean>,
 *   resetPageNo: () => void,
 *   setPageNo: (pageNo: number) => void,
 *   setPageSize: (pageSize: number) => void,
 *   onPageChange: (pageNo: number) => void,
 *   onSizeChange: (pageSize: number) => void,
 *   onInfiniteScroll: () => void
 * }} 分页状态与操作
 */
export function useTablePagination({
  props,
  emit,
  dataSource,
  treeFlattenedData,
  leadingRows,
  trailingRows,
  groupPagination,
  extension = null,
  host = null,
}) {
  // --- 状态 ---
  const pagination = shallowReactive({
    [props.fields.pageNo]: props.pageNo,
    [props.fields.pageSize]: props.pageSize,
  });

  // --- 方法 ---
  /**
   * 通过覆盖层或插件注入能力向展示数据追加补充行
   * @param {Array<object>} rows - 当前展示行
   * @param {Array<object>} supplementary - 补充行
   * @returns {Array<object>} 扩展处理后的行
   */
  function appendSupplementaryRows(rows, supplementary) {
    const append =
      extension?.overlay?.appendSupplementary ||
      host?.inject?.(APPEND_SUPPLEMENTARY_KEY);

    return append ? append(rows, supplementary) : rows;
  }

  /**
   * 将页码重置为属性中的有限数值，否则使用第一页
   */
  function resetPageNo() {
    const page = props.pageNo ?? 1;

    pagination[props.fields.pageNo] = Number.isFinite(page) ? page : 1;
  }

  /**
   * 更新配置字段对应的当前页码
   * @param {number} pageNo - 当前页码
   */
  function setPageNo(pageNo) {
    pagination[props.fields.pageNo] = pageNo;
  }

  /**
   * 将当前页码递增一页
   */
  function incrementPageNo() {
    pagination[props.fields.pageNo] += 1;
  }

  /**
   * 更新配置字段对应的每页行数
   * @param {number} pageSize - 每页行数
   */
  function setPageSize(pageSize) {
    pagination[props.fields.pageSize] = pageSize;
  }

  /**
   * 更新页码并派发分页变更与受控值更新事件
   * @param {number} pageNo - 新页码
   */
  function onPageChange(pageNo) {
    setPageNo(pageNo);
    emit('page-change', pageNo);
    emit('update:page', pageNo);
  }

  /**
   * 更新每页行数并重置页码，再派发变更事件
   * @param {number} pageSize - 新每页行数
   */
  function onSizeChange(pageSize) {
    setPageSize(pageSize);

    // 页码不为第一页时重置并派发页码事件，避免已经在第一页时重复派发
    if (pagination[props.fields.pageNo] !== 1) onPageChange(1);

    emit('size-change', pageSize);
    emit('update:pageSize', pageSize);
  }

  /**
   * 递增页码并通知加载下一批无限滚动数据
   */
  function onInfiniteScroll() {
    incrementPageNo();
    emit('infinite-load');
  }

  // --- 派生 ---
  const pageGroups = computed(() => {
    if (!groupPagination?.value) return null;

    const groups = extension?.overlay?.paginationGroups;

    return groups ? groups(treeFlattenedData.value) : null;
  });

  const displayTotal = computed(() => {
    if (props.remote) return withDefault(props.total, dataSource.data.length);

    if (pageGroups.value) return pageGroups.value.length;

    const visibleTotal = treeFlattenedData.value.length;

    // 本地分页只统计真正进入分页切片的行，补充行由独立分区追加
    return visibleTotal;
  });

  const pagedData = computed(() => {
    const flatData = treeFlattenedData.value;

    const totals = leadingRows?.value || [];

    if (props.remote || !props.pager || props.infiniteScroll) {
      const rows = appendSupplementaryRows(flatData, trailingRows?.value);

      return totals.length ? [...rows, ...totals] : rows;
    }

    const pageNo = pagination[props.fields.pageNo];

    const pageSize = pagination[props.fields.pageSize];

    const start = (pageNo - 1) * pageSize;

    return [
      ...appendSupplementaryRows(
        pageGroups.value
          ? pageGroups.value.slice(start, start + pageSize).flat()
          : flatData.slice(start, start + pageSize),
        trailingRows?.value,
      ),
      ...totals,
    ];
  });

  const showPager = computed(() => {
    if (props.paginateSinglePage)
      return props.pager !== false && !props.infiniteScroll;

    const total = displayTotal.value;

    const pageSize = pagination[props.fields?.pageSize ?? 'pageSize'];

    if (!total || !pageSize) return true;

    return Math.ceil(total / pageSize) > 1;
  });

  // --- 侦听 ---
  watch(
    [
      displayTotal,
      () => pagination[props.fields.pageSize],
      () => pagination[props.fields.pageNo],
      groupPagination || (() => false),
    ],
    (values, previous) => {
      if (props.remote || !props.pager || props.infiniteScroll) return;

      const isGroupPagination = !!groupPagination?.value;

      // 普通分页只在筛选结果或每页条数变化后纠正越界页，保留调用方主动传入的页码
      if (
        !isGroupPagination &&
        previous &&
        values[0] === previous[0] &&
        values[1] === previous[1]
      )
        return;

      const last = Math.max(
        1,
        Math.ceil(displayTotal.value / pagination[props.fields.pageSize]),
      );

      if (pagination[props.fields.pageNo] > last) setPageNo(last);
    },
  );

  watch(
    () => props.pageSize,
    (size) => setPageSize(size),
  );

  watch(
    () => props.pageNo,
    (pageNo) => {
      if (pageNo == null || !Number.isFinite(pageNo)) return;

      setPageNo(pageNo);
    },
  );

  watch(
    () => props.fields,
    (fields, oldFields) => {
      if (fields.pageNo !== oldFields.pageNo) {
        delete pagination[oldFields.pageNo];
        setPageNo(props.pageNo);
      }

      if (fields.pageSize !== oldFields.pageSize) {
        delete pagination[oldFields.pageSize];
        setPageSize(props.pageSize);
      }
    },
  );

  return {
    pagination,
    displayTotal,
    pagedData,
    showPager,
    resetPageNo,
    setPageNo,
    setPageSize,
    onPageChange,
    onSizeChange,
    onInfiniteScroll,
  };
}
