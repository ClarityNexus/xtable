import { ref, unref, watch } from 'vue';

/**
 * 管理触底加载锁，达到阈值时通知加载并在禁用时重置锁
 * @param {object} options - 无限滚动配置
 * @param {boolean|import('vue').Ref<boolean>} options.infiniteScroll - 是否启用，可为响应式引用
 * @param {number|import('vue').Ref<number>} options.infiniteDistance - 触发距离，可为响应式引用
 * @param {boolean|import('vue').Ref<boolean>} options.infiniteDisabled - 是否禁用，可为响应式引用
 * @param {() => unknown} [options.onLoadMore] - 触底加载回调，返回值不参与加载锁管理
 * @returns {{
 *   isLoadingMore: import('vue').Ref<boolean>,
 *   handleInfiniteScroll: (scrollTop: number, scrollHeight: number, clientHeight: number, skipInfiniteScroll: boolean) => void
 * }} 加载状态与滚动检查方法
 */
export function useInfiniteScroll({
  infiniteScroll,
  infiniteDistance,
  infiniteDisabled,
  onLoadMore,
}) {
  const isLoadingMore = ref(false);

  /**
   * 根据滚动尺寸判断是否触底，避免加载锁生效期间重复通知
   * @param {number} scrollTop - 当前纵向滚动偏移
   * @param {number} scrollHeight - 可滚动内容高度
   * @param {number} clientHeight - 可视区域高度
   * @param {boolean} skipInfiniteScroll - 本次是否跳过检查
   */
  function handleInfiniteScroll(
    scrollTop,
    scrollHeight,
    clientHeight,
    skipInfiniteScroll,
  ) {
    if (
      !skipInfiniteScroll &&
      unref(infiniteScroll) &&
      !unref(infiniteDisabled)
    ) {
      const distanceToBottom = scrollHeight - scrollTop - clientHeight;

      if (!isLoadingMore.value && distanceToBottom <= unref(infiniteDistance)) {
        isLoadingMore.value = true;
        onLoadMore?.();
      }
    }
  }

  watch(
    () => unref(infiniteDisabled),
    (disabled) => {
      if (disabled) isLoadingMore.value = false;
    },
  );

  return {
    isLoadingMore,
    handleInfiniteScroll,
  };
}
