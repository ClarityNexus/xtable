import { ref, computed } from 'vue';

/**
 * 协调双轴虚拟滚动开关并派生缓冲区、估算行高和加载距离
 * @param {import('vue').Ref<boolean>} useInfiniteScroll - 无限滚动的响应式开关
 * @returns {{
 *   useVirtualized: import('vue').Ref<boolean>,
 *   virtualScrollY: import('vue').Ref<boolean>,
 *   virtualScrollX: import('vue').Ref<boolean>,
 *   headerVirtualScrollX: import('vue').Ref<boolean>,
 *   estimateRowHeightMode: import('vue').Ref<string>,
 *   scrollThrottle: import('vue').Ref<number>,
 *   scrollBuffer: import('vue').Ref<number>,
 *   headerHeight: import('vue').Ref<string>,
 *   demoColumnBuffer: import('vue').Ref<string>,
 *   computedBuffer: import('vue').ComputedRef<number|undefined>,
 *   computedColumnBuffer: import('vue').ComputedRef<number|undefined>,
 *   computedEstimateRowHeight: import('vue').ComputedRef<string|undefined>,
 *   computedHeaderHeight: import('vue').ComputedRef<number|undefined>,
 *   computedInfiniteDistance: import('vue').ComputedRef<number|undefined>,
 *   computedVirtualScrollX: import('vue').ComputedRef<boolean>,
 *   computedVirtualScrollY: import('vue').ComputedRef<boolean>,
 *   updateInterval: import('vue').Ref<number>
 * }} 虚拟滚动控制状态与表格绑定配置
 */
export function useTableVirtual(useInfiniteScroll) {
  const vsY = ref(false);

  const vsX = ref(false);

  const headerVirtualScrollX = ref(true);

  const estimateRowHeightMode = ref('fixed');

  const scrollThrottle = ref(100);

  const scrollBuffer = ref(200);

  const headerHeight = ref('');

  const demoColumnBuffer = ref('');

  const updateInterval = ref(0);

  const useVirtualized = computed({
    get: () => vsY.value && vsX.value,
    set: (enabled) => {
      vsY.value = enabled;
      vsX.value = enabled;
    },
  });

  const computedVirtualScrollX = computed(() => vsX.value);

  const computedVirtualScrollY = computed(() => vsY.value);

  const computedBuffer = computed(() =>
    computedVirtualScrollY.value ? scrollBuffer.value : undefined,
  );

  const computedColumnBuffer = computed(() => {
    const v = demoColumnBuffer.value;

    return v ? Number(v) : undefined;
  });

  const computedEstimateRowHeight = computed(() =>
    computedVirtualScrollY.value ? estimateRowHeightMode.value : undefined,
  );

  const computedHeaderHeight = computed(() => {
    const v = headerHeight.value;

    return v ? Number(v) : undefined;
  });

  const computedInfiniteDistance = computed(() =>
    useInfiniteScroll.value ? 80 : undefined,
  );

  return {
    useVirtualized,
    virtualScrollY: vsY,
    virtualScrollX: vsX,
    headerVirtualScrollX,
    estimateRowHeightMode,
    scrollThrottle,
    scrollBuffer,
    headerHeight,
    demoColumnBuffer,
    computedBuffer,
    computedColumnBuffer,
    computedEstimateRowHeight,
    computedHeaderHeight,
    computedInfiniteDistance,
    computedVirtualScrollX,
    computedVirtualScrollY,
    updateInterval,
  };
}
