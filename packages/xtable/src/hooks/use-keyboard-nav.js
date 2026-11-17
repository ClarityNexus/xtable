import { watch } from 'vue';
import { createKeyboardNavFocus } from './create-keyboard-nav-focus';
import { createKeyboardNavReveal } from './create-keyboard-nav-reveal';
import { createKeyboardNavKeys } from './create-keyboard-nav-keys';

/**
 * 管理表格游走焦点、虚拟视口定位及键盘选择、展开与编辑交互
 * @param {object} options - 表格 DOM、展示数据、视口与行操作依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点引用
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器引用
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前展示行
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').Ref<boolean>} options.isVirtualized - 纵向虚拟滚动状态
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟滚动状态
 * @param {import('vue').Ref<number>} options.startX - 横向虚拟起始索引
 * @param {import('vue').Ref<number>} options.endX - 横向虚拟结束索引
 * @param {(rowIndex: number, options?: { align?: string, offset?: number }) => void} options.scrollY - 按行索引定位纵向视口
 * @param {(columnIndex: number) => number} options.getColumnLeft - 查询列左侧偏移
 * @param {(event?: Event) => void} options.onScroll - 同步滚动视口状态
 * @param {import('vue').Ref<boolean>} options.singleSelection - 单选模式
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 可选行范围
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段名
 * @param {import('vue').Ref<string>} options.hasChildrenKey - 懒加载标记字段
 * @param {import('vue').Ref<number>} options.firstDataColumnIndex - 首个数据列位置
 * @param {(row: object, checked: boolean) => void} options.onRowCheck - 行勾选处理函数
 * @param {(row: object|null|undefined) => void} options.setCurrentRow - 当前行更新函数
 * @param {(row: object|null|undefined) => void} options.setCurrentEditingRow - 编辑行更新函数
 * @param {(row: object, expanded: boolean) => void} options.onExpandChange - 树行或展开列切换函数
 * @param {(group: object, expanded: boolean) => void} options.onGroupExpand - 分组展开切换函数
 * @returns {{
 *   enabled: import('vue').ComputedRef<boolean>,
 *   attrs: (rowIndex: number, columnIndex: number) => Record<string, *>,
 *   focusAt: (rowIndex: number, columnIndex: number) => void,
 *   revealAt: (rowIndex: number, columnIndex: number) => void,
 *   activeRow: import('vue').Ref<number>,
 *   activeColumnKey: import('vue').Ref<string>
 * }} 焦点状态、单元格属性与定位接口
 */
export function useKeyboardNav({
  props,
  tableElRef,
  bodyWrapperRef,
  pagedData,
  allLeafColumns,
  isVirtualized,
  isVirtualScrollX,
  startX,
  endX,
  scrollY,
  getColumnLeft,
  onScroll,
  singleSelection,
  selectableRows,
  childrenKey,
  hasChildrenKey,
  firstDataColumnIndex,
  onRowCheck,
  setCurrentRow,
  setCurrentEditingRow,
  onExpandChange,
  onGroupExpand,
}) {
  // --- 焦点模型 ---
  const focus = createKeyboardNavFocus({
    props,
    allLeafColumns,
    pagedData,
  });

  // --- 视口揭示 ---
  const reveal = createKeyboardNavReveal({
    tableElRef,
    bodyWrapperRef,
    isVirtualized,
    isVirtualScrollX,
    startX,
    endX,
    scrollY,
    getColumnLeft,
    onScroll,
    leafColumns: focus.leafColumns,
  });

  // --- 按键控制 ---
  const { focusAt, revealAt, onKeydown, onFocusIn } = createKeyboardNavKeys({
    props,
    tableElRef,
    bodyWrapperRef,
    focus,
    reveal,
    singleSelection,
    selectableRows,
    childrenKey,
    hasChildrenKey,
    firstDataColumnIndex,
    onRowCheck,
    setCurrentRow,
    setCurrentEditingRow,
    onExpandChange,
    onGroupExpand,
  });

  // --- 生命周期 ---
  // 跟踪 tableElRef 晚就绪/替换；解绑交给 watch onCleanup（勿再叠 onScopeDispose）
  watch(
    tableElRef,
    (el, _prev, onCleanup) => {
      if (!el) return;

      el.addEventListener('keydown', onKeydown);
      el.addEventListener('focusin', onFocusIn);

      onCleanup(() => {
        el.removeEventListener('keydown', onKeydown);
        el.removeEventListener('focusin', onFocusIn);
      });
    },
    { immediate: true },
  );

  return {
    enabled: focus.enabled,
    attrs: focus.attrs,
    focusAt,
    revealAt,
    activeRow: focus.activeRow,
    activeColumnKey: focus.activeColumnKey,
  };
}
