import {
  ref,
  computed,
  watch,
  onMounted,
  onActivated,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import { useResizeObserver } from '../hooks/use-resize-observer';
import { useVirtualScroll } from '../hooks/use-virtual-scroll';
import { VIRTUAL_INDEX_ATTR } from '../utils/dom-attr';

/**
 * 解析列表项稳定键：优先 itemKey，其次常见 id/key 字段，最后回退索引
 * @param {((item: *, index: number) => string|number)|undefined} itemKey - 自定义键函数
 * @param {*} item - 原始列表项
 * @param {number} index - 全局索引
 * @returns {string|number} 用作 vnode key 的值
 */
function resolveItemKey(itemKey, item, index) {
  if (itemKey) return itemKey(item, index);

  if (item != null && typeof item === 'object') {
    if (item.id != null) return item.id;

    if (item.key != null) return item.key;
  }

  return index;
}

/**
 * 创建虚拟列表的滚动定位、窗口同步与列表项渲染动作
 * @param {{
 *   props: object,
 *   slots: object,
 *   emit: Function,
 *   viewportRef: import('vue').Ref<HTMLElement|null>,
 *   scrollOffset: import('vue').Ref<number>,
 *   viewportHeight: import('vue').Ref<number>,
 *   data: import('vue').ComputedRef<Array<*>>,
 *   startY: import('vue').Ref<number>,
 *   isScrolling: import('vue').Ref<boolean>,
 *   resetState: Function,
 *   syncScrollPositionFromDom: Function
 * }} ctx - 组件上下文与虚拟滚动状态
 * @returns {{
 *   handleScroll: Function,
 *   handleScrollEvent: Function,
 *   scrollTo: Function,
 *   scrollToItem: Function,
 *   reset: Function,
 *   syncPosition: Function,
 *   renderItem: Function,
 *   destroy: Function
 * }} 列表滚动与渲染动作
 */
function createVirtualListActions(ctx) {
  const {
    props,
    slots,
    emit,
    viewportRef,
    scrollOffset,
    viewportHeight,
    data,
    startY,
    isScrolling,
    resetState,
    syncScrollPositionFromDom,
  } = ctx;

  let scrollFlushScheduled = false;

  let listDestroyed = false;

  /**
   * 限制滚动位置并同步窗口，位置实际变化时通知滚动及触边事件
   * @param {boolean} [updateRequested] - 是否由公开 API 请求更新，默认否
   * @param {boolean} [initializing] - 是否为首次定位，首次定位不通知触边
   */
  function syncPosition(updateRequested = false, initializing = false) {
    const el = viewportRef.value;

    if (!el) return;

    viewportHeight.value = el.clientHeight;

    const maxOffset = Math.max(
      0,
      data.value.length * props.itemSize - el.clientHeight,
    );

    el.scrollTop = Math.max(0, Math.min(maxOffset, el.scrollTop));

    syncScrollPositionFromDom();

    const previous = scrollOffset.value;

    const offset = el.scrollTop;

    scrollOffset.value = offset;

    if (offset === previous) return;

    emit('scroll', {
      scrollOffset: offset,
      scrollDirection: offset > previous ? 'forward' : 'backward',
      updateRequested,
    });

    if (!initializing && offset === 0 && previous > 0)
      emit('end-reached', 'top');

    if (
      !initializing &&
      maxOffset > 0 &&
      offset === maxOffset &&
      previous < maxOffset
    )
      emit('end-reached', 'bottom');
  }

  /**
   * 在用户滚动或视口尺寸变化后同步可见窗口
   */
  function handleScroll() {
    syncPosition();
  }

  /**
   * 将连续滚动事件合并到 paint 前的 microtask，避免同帧重复测量窗口
   */
  function handleScrollEvent() {
    if (scrollFlushScheduled || listDestroyed) return;

    scrollFlushScheduled = true;

    queueMicrotask(() => {
      scrollFlushScheduled = false;

      if (listDestroyed) return;

      handleScroll();
    });
  }

  /**
   * 滚动到指定像素偏移，非有限数值忽略，超出范围时限制到边界
   * @param {number} offset - 纵向滚动偏移，单位为像素
   */
  function scrollTo(offset) {
    if (!Number.isFinite(offset) || !viewportRef.value) return;

    viewportRef.value.scrollTop = offset;

    syncPosition(true);
  }

  /**
   * 按指定对齐方式定位列表项，索引限制在有效范围内
   * @param {number} index - 列表项的零基索引
   * @param {'auto'|'start'|'center'|'end'|'smart'} [alignment] - 默认 auto 保持已可见项的位置，smart 对远距离目标居中
   */
  function scrollToItem(index, alignment = 'auto') {
    const el = viewportRef.value;

    if (!el || !Number.isFinite(index) || data.value.length === 0) return;

    const safeIndex = Math.max(
      0,
      Math.min(data.value.length - 1, Math.floor(index)),
    );

    const top = safeIndex * props.itemSize;

    const end = top + props.itemSize - el.clientHeight;

    let align = alignment;

    if (align === 'smart') {
      align =
        el.scrollTop >= end - el.clientHeight &&
        el.scrollTop <= top + el.clientHeight
          ? 'auto'
          : 'center';
    }

    let offset = el.scrollTop;

    if (align === 'start') offset = top;
    else if (align === 'end') offset = end;
    else if (align === 'center')
      offset = top - (el.clientHeight - props.itemSize) / 2;
    else if (el.scrollTop > top) offset = top;
    else if (el.scrollTop < end) offset = end;

    scrollTo(offset);
  }

  /**
   * 重置滚动位置并在渲染后恢复可见窗口
   */
  function reset() {
    resetState();
    syncPosition(true);
    nextTick(handleScroll);
  }

  /**
   * 以全局索引和固定高度渲染窗口内的列表项
   * @param {*} item - 原始列表项
   * @param {number} offset - 可见窗口内的索引
   * @returns {import('vue').VNode} 列表项节点
   */
  function renderItem(item, offset) {
    const index = startY.value + offset;

    return (
      <div
        key={resolveItemKey(props.itemKey, item, index)}
        class="clarity-xtable--virtual-list-item"
        {...{ [VIRTUAL_INDEX_ATTR]: index }}
        style={{ height: `${props.itemSize}px` }}
      >
        {slots.default?.({
          item,
          data: props.data,
          index,
          isScrolling: isScrolling.value,
        })}
      </div>
    );
  }

  /**
   * 标记列表已卸载，丢弃尚未执行的滚动合并任务
   */
  function destroy() {
    listDestroyed = true;
    scrollFlushScheduled = false;
  }

  return {
    handleScroll,
    handleScrollEvent,
    scrollTo,
    scrollToItem,
    reset,
    syncPosition,
    renderItem,
    destroy,
  };
}

export default {
  name: 'VirtualList',
  props: {
    /**
     * 列表项（推荐）。与 `data` 二选一；同时传入时优先 `items`
     * @type {Array<*>}
     */
    items: { type: Array, default: undefined },
    /**
     * 列表项数据（兼容旧名，等价于 `items`）
     * @type {Array<*>}
     */
    data: { type: Array, default: undefined },
    /** 每项占用的固定高度，单位为像素 */
    itemSize: {
      type: Number,
      default: 40,
      validator: (value) => Number.isFinite(value) && value > 0,
    },
    /**
     * 滚动视口高度，数字按像素处理，字符串作为 CSS 高度值
     * @type {number|string}
     */
    height: { type: [Number, String], default: 280 },
    /**
     * 滚动视口宽度，数字按像素处理，字符串作为 CSS 宽度值
     * @type {number|string}
     */
    width: { type: [Number, String], default: '100%' },
    /** 可见窗口两侧的缓冲距离，单位为像素 */
    buffer: { type: Number, default: 200 },
    /** 首次挂载时的纵向滚动偏移，单位为像素 */
    initScrollOffset: { type: Number, default: 0 },
    /**
     * 根据原始列表项与全局索引获取稳定项键。
     * 未提供时依次尝试 `item.id` / `item.key`，再回退全局索引（重排/插入场景请显式传入）
     * @type {((item: any, index: number) => string|number)|undefined}
     */
    itemKey: { type: Function, default: undefined },
    /**
     * 原地字段修订代数；与 items/data 同引用时 bump 可刷新可见窗
     * @type {number}
     */
    rowEpoch: { type: Number, default: 0 },
    /** 列表的可访问名称 */
    ariaLabel: { type: String, default: undefined },
  },
  emits: [
    /**
     * 通知纵向滚动位置变化
     * @param {{scrollOffset: number, scrollDirection: 'forward'|'backward', updateRequested: boolean}} state - 滚动偏移、方向与是否由 API 请求
     */
    'scroll',
    /**
     * 通知渲染窗口变化，索引为零基且结束索引包含在范围内
     * @param {{start: number, end: number, visibleStart: number, visibleEnd: number}} range - 含缓冲及实际可见的项范围，空列表结束索引为 -1
     */
    'item-rendered',
    /**
     * 通知滚动位置首次进入顶部或底部，不在初始化时派发
     * @param {'top'|'bottom'} edge - 到达的纵向边界
     */
    'end-reached',
  ],
  setup(props, { slots, emit, expose }) {
    const wrapperRef = ref(null);

    const viewportRef = ref(null);

    const scrollOffset = ref(0);

    const viewportHeight = ref(0);

    const data = computed(() => props.items ?? props.data ?? []);

    const {
      list,
      startY,
      isScrolling,
      resetState,
      resyncRowCount,
      syncScrollPositionFromDom,
    } = useVirtualScroll({
      wrapperRef,
      data,
      rowEpoch: computed(() => props.rowEpoch),
      itemHeight: computed(() => props.itemSize),
      buffer: computed(() => props.buffer),
      isVirtualScrollY: true,
      isVirtualScrollX: false,
      getRowKey: props.itemKey
        ? (row, index) => props.itemKey(row, index)
        : undefined,
      scrollContainer: '.clarity-xtable--virtual-list-viewport',
      actualContainer: '.clarity-xtable--virtual-list-spacer',
      translateContainer: '.clarity-xtable--virtual-list-content',
    });

    const {
      handleScroll,
      handleScrollEvent,
      scrollTo,
      scrollToItem,
      reset,
      syncPosition,
      renderItem,
      destroy,
    } = createVirtualListActions({
      props,
      slots,
      emit,
      viewportRef,
      scrollOffset,
      viewportHeight,
      data,
      startY,
      isScrolling,
      resetState,
      syncScrollPositionFromDom,
    });

    useResizeObserver(viewportRef, handleScroll);

    watch(
      () => [data.value, data.value.length],
      ([rows, length], [previousRows, previousLength]) => {
        // 同引用改长度走增量 append/shrink，避免无脑 resetState + 全量 initRowFT
        if (rows === previousRows && length !== previousLength) {
          const offset = viewportRef.value?.scrollTop ?? 0;

          resyncRowCount(length, previousLength);

          if (viewportRef.value) viewportRef.value.scrollTop = offset;
        }
      },
      { flush: 'pre' },
    );

    watch(
      () => [data.value, data.value.length, props.itemSize, props.height],
      handleScroll,
      { flush: 'post' },
    );

    watch(
      () => [
        startY.value,
        list.value.length,
        scrollOffset.value,
        props.itemSize,
        viewportHeight.value,
      ],
      () => {
        const { length } = data.value;

        const height = viewportRef.value?.clientHeight ?? 0;

        emit('item-rendered', {
          start: startY.value,
          end: startY.value + list.value.length - 1,
          visibleStart:
            length === 0
              ? 0
              : Math.min(
                  length - 1,
                  Math.floor(scrollOffset.value / props.itemSize),
                ),
          visibleEnd:
            height > 0
              ? Math.min(
                  length - 1,
                  Math.ceil((scrollOffset.value + height) / props.itemSize) - 1,
                )
              : -1,
        });
      },
      { flush: 'post' },
    );

    onMounted(() => {
      nextTick(() => {
        if (!viewportRef.value) return;

        viewportRef.value.scrollTop = Number.isFinite(props.initScrollOffset)
          ? props.initScrollOffset
          : 0;
        syncPosition(true, true);
      });
    });

    onActivated(handleScroll);

    onBeforeUnmount(destroy);

    expose({
      scrollTo,
      scrollToItem,
      reset,
      viewportRef,
      isScrolling,
      scrollOffset,
    });

    return () => (
      <div
        ref={wrapperRef}
        class="clarity-xtable--virtual-list"
      >
        <div
          ref={viewportRef}
          class="clarity-xtable--virtual-list-viewport"
          tabindex={0}
          role="listbox"
          aria-label={props.ariaLabel}
          style={{
            height:
              typeof props.height === 'number'
                ? `${props.height}px`
                : props.height,
            width:
              typeof props.width === 'number'
                ? `${props.width}px`
                : props.width,
          }}
          onScroll={handleScrollEvent}
        >
          <div
            class="clarity-xtable--virtual-list-spacer"
            role="presentation"
            aria-hidden="true"
          >
            <div
              class="clarity-xtable--virtual-list-content"
              role="presentation"
            >
              {list.value.map(renderItem)}
            </div>
          </div>
        </div>
      </div>
    );
  },
};
