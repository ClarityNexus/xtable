import { surfaceLazy } from './use-pipeline-context';

/**
 * 组装根层 header/body/pager/menu 稳定表面（handler + 非视口配置）
 * 视口切片（列窗、行窗、宽度、粘性分组）仍由 props 传入，避免滚动路径走 inject 查找。
 * 展开集 / 无限加载态 / 冻结行等低频态经 body surface 下发，main 不再透传。
 *
 * 字段约定（供 useRootSurfaceSlice 解包）：
 * - 惰性配置：`surfaceLazy(() => ...)`（勿依赖函数 arity，零参 handler 也会误伤）
 * - handler / ref setter / 带参工具函数：原样透出
 * @param {object} options - 渲染与数据阶段
 * @param {Record<string, *>} options.props - 表格属性
 * @param {object} options.data - 数据阶段
 * @param {object} options.layout - 布局阶段
 * @param {object} options.interaction - 交互阶段
 * @param {object} options.render - 渲染管线出口
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 当前表列
 * @param {object} options.host - 插件宿主（wrap header.click）
 * @returns {{
 *   header: object,
 *   body: object,
 *   pager: object,
 *   menu: object
 * }} 根表面
 */
export function createRootSurface({
  props,
  data,
  layout,
  interaction,
  render,
  tableColumns,
  host,
}) {
  /**
   * 关闭上下文菜单并清空当前菜单项
   */
  function onMenuClose() {
    render.menuVisible.value = false;
    render.menuItems.value = [];
  }

  return {
    header: {
      setHeaderRef: render.setHeaderRef,
      onHeaderScroll: render.onHeaderScroll,
      onHeaderClick: host.run('header.click', interaction.onHeaderClick),
      onHeaderContextmenu: interaction.onHeaderContextmenu,
      showHeader: surfaceLazy(() => props.showHeader),
      headerHeight: surfaceLazy(() => props.headerHeight),
      headerRowClassName: surfaceLazy(() => props.headerRowClassName),
      headerRowStyle: surfaceLazy(() => props.headerRowStyle),
    },
    body: {
      setBodyWrapperRef: render.setBodyWrapperRef,
      getLayoutWidth: layout.getLayoutWidth,
      getKey: surfaceLazy(() => data.rowKeyFn.value),
      onBodyScroll: render.onBodyScroll,
      onTbodyMouseover: interaction.onTbodyMouseover,
      onTbodyMouseenter: interaction.onTbodyMouseenter,
      onTbodyMouseleave: interaction.onTbodyMouseleave,
      onTbodyClick: interaction.onTbodyClick,
      onTbodyDblclick: interaction.onTbodyDblclick,
      onTbodyContextmenu: render.onBodyContextmenu,
      onTbodyFocusout: interaction.onTbodyFocusout,
      showSummary: surfaceLazy(() => props.showSummary),
      summaryPlacement: surfaceLazy(() => props.summaryPlacement),
      emptyText: surfaceLazy(() => props.emptyText),
      infiniteScroll: surfaceLazy(() => props.infiniteScroll),
      infiniteLoadingText: surfaceLazy(() => props.infiniteLoadingText),
      reverseHorizontalScrollbar: surfaceLazy(
        () => props.reverseHorizontalScrollbar,
      ),
      summaryData: surfaceLazy(() => data.filteredData.value),
      // 非滚动热路径：展开/加载/冻结经 inject，避免 main 每帧解包透传
      expandedKeysSet: surfaceLazy(() => data.expandedKeysSet?.value ?? null),
      isLoadingMore: surfaceLazy(() => !!layout.isLoadingMore?.value),
      frozenRows: surfaceLazy(() => render.frozenRows?.value ?? []),
    },
    pager: {
      showPager: surfaceLazy(() => data.showPager.value),
      infiniteScroll: surfaceLazy(() => props.infiniteScroll),
      columnCount: surfaceLazy(() => tableColumns.value.length),
      disabled: surfaceLazy(() => props.loading),
      total: surfaceLazy(() => data.displayTotal.value),
      groupPagination: surfaceLazy(() => data.groupPagination?.value),
      currentPage: surfaceLazy(() => data.pagination[props.fields.pageNo]),
      pageSize: surfaceLazy(() => data.pagination[props.fields.pageSize]),
      pageSizes: surfaceLazy(() => props.pageSizes),
      pager: surfaceLazy(() => props.pager),
      size: surfaceLazy(() => props.size),
      onPageChange: data.onPageChange,
      onSizeChange: data.onSizeChange,
    },
    // 菜单非视口切片：经 inject 消费，main 不再透传
    menu: {
      visible: surfaceLazy(() => render.menuVisible.value),
      x: surfaceLazy(() => render.menuX.value),
      y: surfaceLazy(() => render.menuY.value),
      maxHeight: surfaceLazy(() => render.menuMaxHeight.value),
      items: surfaceLazy(() => render.menuItems.value),
      onSelect: render.onMenuItemClick,
      onClose: onMenuClose,
    },
  };
}
