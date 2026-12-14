import {
  watch,
  onScopeDispose,
  onMounted,
  onBeforeUnmount,
  onActivated,
  nextTick,
} from 'vue';
import { onAppStateChange } from '@claritynexus/shared';
import { filterRecordSignature } from '../utils/filter';
import { applyRememberedScroll } from '../utils/scroll';

/**
 * 挂载后恢复滚动/尺寸/拖拽，并在激活与应用回前台时重跑
 * @param {object} options - 滚动记忆、尺寸同步、拖拽初始化与清理能力
 * @param {{ rowDrag?: boolean, columnDrag?: boolean }} options.props - 行列拖拽开关
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体滚动元素引用
 * @param {import('vue').Ref<HTMLElement|null>} options.headerRef - 表头滚动元素引用
 * @param {(position: {
 *   scrollLeft: number,
 *   scrollWidth: number,
 *   clientWidth: number
 * }) => void} options.updateScrollPosition - 更新固定列滚动边界
 * @param {() => void} options.syncScrollPositionFromDom - 同步 DOM 滚动位置到虚拟视窗
 * @param {() => void} options.updateItemsSize - 重新测量行列尺寸
 * @param {() => void} options.initRowDrag - 初始化行拖拽
 * @param {() => void} options.initColumnDrag - 初始化列拖拽
 * @param {() => void} options.cleanupTable - 清理表格资源
 * @param {() => { top?: number, left?: number }} options.readScrollPosition - 读取记忆滚动偏移
 */
export function useTableLifecycle({
  props,
  bodyWrapperRef,
  headerRef,
  updateScrollPosition,
  syncScrollPositionFromDom,
  updateItemsSize,
  initRowDrag,
  initColumnDrag,
  cleanupTable,
  readScrollPosition,
}) {
  // --- 状态 ---
  let disposed = false;

  let restorePending = false;

  let layoutFrame = null;

  // --- 方法 ---
  /**
   * 等待视图更新后恢复滚动与尺寸，并按配置重新初始化拖拽
   */
  function restoreTableLayout() {
    if (disposed || restorePending) return;

    restorePending = true;

    if (layoutFrame !== null) {
      cancelAnimationFrame(layoutFrame);
      layoutFrame = null;
    }

    nextTick(() => {
      restorePending = false;

      if (disposed) return;

      const position = readScrollPosition();

      const restoredTop = Number(position?.top) || 0;

      const restoredLeft = Number(position?.left) || 0;

      // 有记忆偏移时虚滚窗口必须跟 DOM；无偏移且容器已就绪则依赖 initialize 首同步
      const needsDomScrollSync = restoredTop !== 0 || restoredLeft !== 0;

      applyRememberedScroll(bodyWrapperRef.value, headerRef?.value, position);

      const scrollEl = bodyWrapperRef.value;

      // 首 tick 可能仍无宽度（隐藏/微前端）；有宽度时先同步横向边界
      const layoutReady = Boolean(scrollEl?.clientWidth);

      if (layoutReady) {
        updateScrollPosition({
          scrollLeft: scrollEl.scrollLeft,
          scrollWidth: scrollEl.scrollWidth,
          clientWidth: scrollEl.clientWidth,
        });
      }

      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = null;

        if (disposed) return;

        const el = bodyWrapperRef.value;

        if (el && !layoutReady) {
          updateScrollPosition({
            scrollLeft: el.scrollLeft,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          });
        }

        if (needsDomScrollSync || !layoutReady) syncScrollPositionFromDom();

        updateItemsSize();
      });

      if (props.rowDrag) initRowDrag();

      if (props.columnDrag) initColumnDrag();
    });
  }

  // --- 生命周期 ---
  onScopeDispose(() => {
    disposed = true;

    if (layoutFrame !== null) cancelAnimationFrame(layoutFrame);
  });

  onMounted(restoreTableLayout);

  onActivated(restoreTableLayout);

  onBeforeUnmount(cleanupTable);

  onAppStateChange((state) => {
    if (state === 'aftershow') restoreTableLayout();
  });
}

/**
 * 注册筛选/数据 watch，并挂接表格 DOM 生命周期（useTableLifecycle）。
 * @param {object} options - 数据管线与 DOM 生命周期依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {{ data: Array<object>, total: number }} options.dataSource - 浅响应数据源
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选后的行数据
 * @param {(emitEvent?: boolean) => Promise<void>|undefined} options.runFilterSortPipeline - 运行筛选排序管线
 * @param {() => void} options.resetPageNo - 重置页码
 * @param {import('vue').ComputedRef<boolean>} options.isVirtualScrollY - 是否纵向虚拟滚动
 * @param {() => void} options.updateItemsSize - 重测虚拟项尺寸
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体滚动容器
 * @param {import('vue').Ref<HTMLElement|null>} options.headerRef - 表头容器
 * @param {(position: {
 *   scrollLeft: number,
 *   scrollWidth: number,
 *   clientWidth: number
 * }) => void} options.updateScrollPosition - 同步横向滚动与固定列状态
 * @param {() => void} options.syncScrollPositionFromDom - 从 DOM 读取滚动位置
 * @param {() => void} options.initRowDrag - 初始化行拖拽
 * @param {() => void} options.initColumnDrag - 初始化列拖拽
 * @param {() => void} options.cleanupTable - 表格卸载清理
 * @param {() => { top?: number, left?: number }} options.readScrollPosition - 读取当前滚动位置
 */
export function bindTablePipelineEffects(options) {
  const {
    props,
    dataSource,
    filteredData,
    runFilterSortPipeline,
    resetPageNo,
    isVirtualScrollY,
    updateItemsSize,
  } = options;

  // --- 侦听 ---
  // 数据与筛选共用一门闩，同 tick 变更只跑一次管线（排序仍由其 handler 直接触发）
  watch(
    [
      () => dataSource.data,
      () => filterRecordSignature(props.filterOptionValue),
      () => filterRecordSignature(props.filterOptionValues),
      // 受控值不变时，列筛选函数或 and/or 模式替换仍须重算。
      () =>
        props.filterOptionValue != null || props.filterOptionValues != null
          ? props.columns
          : null,
    ],
    () => runFilterSortPipeline(false),
    { immediate: true },
  );

  watch(filteredData, () => {
    if (props.paginationBehaviorOnFilter === 'first') resetPageNo();
  });

  watch([() => props.size, () => props.theme, () => props.editable], () => {
    if (isVirtualScrollY.value) nextTick(updateItemsSize);
  });

  // --- 生命周期 ---
  useTableLifecycle(options);
}
