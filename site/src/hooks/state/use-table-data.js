import { ref, shallowRef, computed, watch } from 'vue';
import { INFINITE_MAX, makeRow } from './data-generator';
import { createDataTask } from './create-data-task';

/**
 * 清空生成进度与错误，准备下一轮任务
 * @param {{
 *   generatingData: import('vue').Ref<boolean>,
 *   generationError: import('vue').Ref<string>,
 *   generationProgress: import('vue').Ref<number>,
 *   generationCompleted: import('vue').Ref<number>,
 *   generationTotal: import('vue').Ref<number>
 * }} refs - 生成状态引用
 */
function resetGenerationState(refs) {
  refs.generatingData.value = false;
  refs.generationError.value = '';
  refs.generationProgress.value = 0;
  refs.generationCompleted.value = 0;
  refs.generationTotal.value = 0;
}

/**
 * 解析示例数据模式
 * @param {boolean} tree - 是否树形
 * @param {boolean} lazy - 是否懒加载子节点
 * @returns {'flat'|'tree'|'lazy'} 数据模式
 */
function resolveDataMode(tree, lazy) {
  if (!tree) return 'flat';

  return lazy ? 'lazy' : 'tree';
}

/**
 * 按规模与模式启动可取消的示例数据生成，并回写进度与结果
 * @param {{
 *   size: string|number,
 *   extraFields: string|number,
 *   tree: boolean,
 *   lazy: boolean,
 *   infinite: boolean,
 *   generatedData: import('vue').ShallowRef<object[]>,
 *   generatingData: import('vue').Ref<boolean>,
 *   generationError: import('vue').Ref<string>,
 *   generationProgress: import('vue').Ref<number>,
 *   generationCompleted: import('vue').Ref<number>,
 *   generationTotal: import('vue').Ref<number>,
 *   onCleanup: (fn: () => void) => void
 * }} ctx - 生成参数与响应式输出
 * @returns {Promise<void>}
 */
async function runGenerationWatch(ctx) {
  const {
    size,
    extraFields,
    tree,
    lazy,
    infinite,
    generatedData,
    generatingData,
    generationError,
    generationProgress,
    generationCompleted,
    generationTotal,
    onCleanup,
  } = ctx;

  let active = true;

  let progressFrame = 0;

  resetGenerationState({
    generatingData,
    generationError,
    generationProgress,
    generationCompleted,
    generationTotal,
  });

  if (infinite) return;

  const count = Number(size);

  generationTotal.value = count;

  const task = createDataTask(
    {
      count,
      mode: resolveDataMode(tree, lazy),
      extraFieldCount: Number(extraFields),
    },
    (completed, total) => {
      if (progressFrame) return;

      progressFrame = requestAnimationFrame(() => {
        progressFrame = 0;
        if (!active) return;

        generationCompleted.value = completed;
        generationTotal.value = total;
        generationProgress.value = total ? completed / total : 1;
      });
    },
  );

  generatingData.value = true;
  // 大数据切换时清空旧表，避免「仍显示上一档行数」的错觉。
  if (count >= 100000) generatedData.value = [];

  onCleanup(() => {
    active = false;
    if (progressFrame) cancelAnimationFrame(progressFrame);

    task.cancel();
  });

  try {
    const rows = await task.promise;

    if (active) {
      generationCompleted.value = count;
      generationProgress.value = 1;
      generatedData.value = rows;
    }
  } catch (error) {
    if (active && error.name !== 'AbortError')
      generationError.value = error.message;
  } finally {
    if (active) generatingData.value = false;
  }
}

/**
 * 创建数据生成进度相关的响应式状态
 * @returns {{
 *   generatedData: import('vue').ShallowRef<object[]>,
 *   generatingData: import('vue').Ref<boolean>,
 *   generationProgress: import('vue').Ref<number>,
 *   generationCompleted: import('vue').Ref<number>,
 *   generationTotal: import('vue').Ref<number>,
 *   generationError: import('vue').Ref<string>
 * }} 生成进度状态
 */
function createGenerationState() {
  return {
    generatedData: shallowRef([]),
    generatingData: ref(false),
    generationProgress: ref(0),
    generationCompleted: ref(0),
    generationTotal: ref(0),
    generationError: ref(''),
  };
}

/**
 * 创建分页字段与 rowKey 演示开关
 * @returns {{
 *   useRowKeyFn: import('vue').Ref<boolean>,
 *   computedRowKey: import('vue').ComputedRef<string|Function>,
 *   usePageNo: import('vue').Ref<boolean>,
 *   demoPageNo: import('vue').Ref<number>,
 *   computedPageNo: import('vue').ComputedRef<number|undefined>,
 *   useFields: import('vue').Ref<boolean>,
 *   computedFields: import('vue').ComputedRef<{
 *     pageNo: string,
 *     pageSize: string
 *   }|undefined>
 * }} 分页与 rowKey 配置
 */
function createPagerDemoState() {
  const useRowKeyFn = ref(false);

  const usePageNo = ref(false);

  const demoPageNo = ref(2);

  const useFields = ref(false);

  return {
    useRowKeyFn,
    computedRowKey: computed(() => {
      if (useRowKeyFn.value) return (row) => `fn-${row.id}`;

      return 'id';
    }),
    usePageNo,
    demoPageNo,
    computedPageNo: computed(() =>
      usePageNo.value ? demoPageNo.value : undefined,
    ),
    useFields,
    computedFields: computed(() =>
      useFields.value ? { pageNo: 'pageNo', pageSize: 'pageSize' } : undefined,
    ),
  };
}

/**
 * 创建示例表数据相关的响应式状态与派生量
 * @returns {{
 *   dataSize: import('vue').Ref<string>,
 *   extraColumnCount: import('vue').Ref<string>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   loadingMore: import('vue').Ref<boolean>,
 *   generatingData: import('vue').Ref<boolean>,
 *   generationProgress: import('vue').Ref<number>,
 *   generationCompleted: import('vue').Ref<number>,
 *   generationTotal: import('vue').Ref<number>,
 *   generationError: import('vue').Ref<string>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   showPager: import('vue').Ref<boolean>,
 *   infiniteNoMore: import('vue').ComputedRef<boolean>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>,
 *   computedTotal: import('vue').ComputedRef<number>,
 *   infiniteLoadingText: import('vue').Ref<string>,
 *   useRowKeyFn: import('vue').Ref<boolean>,
 *   computedRowKey: import('vue').ComputedRef<string|Function>,
 *   usePageNo: import('vue').Ref<boolean>,
 *   demoPageNo: import('vue').Ref<number>,
 *   computedPageNo: import('vue').ComputedRef<number|undefined>,
 *   useFields: import('vue').Ref<boolean>,
 *   computedFields: import('vue').ComputedRef<{
 *     pageNo: string,
 *     pageSize: string
 *   }|undefined>,
 *   generatedData: import('vue').ShallowRef<object[]>
 * }} 数据模式与表格配置状态
 */
function createTableDataState() {
  const dataSize = ref('50');

  const extraColumnCount = ref('0');

  const infiniteRows = ref(Array.from({ length: 20 }, (_, i) => makeRow(i)));

  const loadingMore = ref(false);

  const useTreeData = ref(false);

  const useInfiniteScroll = ref(false);

  const showPager = ref(false);

  const generation = createGenerationState();

  const infiniteNoMore = computed(
    () => infiniteRows.value.length >= INFINITE_MAX,
  );

  const infiniteLoadingText = ref('正在加载更多...');

  const tableData = computed(() =>
    useInfiniteScroll.value
      ? infiniteRows.value
      : generation.generatedData.value,
  );

  const computedTotal = computed(() => {
    if (useInfiniteScroll.value) return INFINITE_MAX;

    return tableData.value.length;
  });

  return {
    dataSize,
    extraColumnCount,
    infiniteRows,
    loadingMore,
    useTreeData,
    useInfiniteScroll,
    showPager,
    infiniteNoMore,
    tableData,
    computedTotal,
    infiniteLoadingText,
    ...generation,
    ...createPagerDemoState(),
  };
}

/**
 * 管理示例数据规模与模式，派生当前数据、总数和分页字段配置
 * @param {import('vue').Ref<boolean>} useLazy - 树节点懒加载的响应式开关
 * @returns {{
 *   dataSize: import('vue').Ref<string>,
 *   extraColumnCount: import('vue').Ref<string>,
 *   infiniteRows: import('vue').Ref<Array<object>>,
 *   loadingMore: import('vue').Ref<boolean>,
 *   generatingData: import('vue').Ref<boolean>,
 *   generationProgress: import('vue').Ref<number>,
 *   generationCompleted: import('vue').Ref<number>,
 *   generationTotal: import('vue').Ref<number>,
 *   generationError: import('vue').Ref<string>,
 *   useTreeData: import('vue').Ref<boolean>,
 *   useInfiniteScroll: import('vue').Ref<boolean>,
 *   showPager: import('vue').Ref<boolean>,
 *   infiniteNoMore: import('vue').ComputedRef<boolean>,
 *   tableData: import('vue').ComputedRef<Array<object>|undefined>,
 *   computedTotal: import('vue').ComputedRef<number>,
 *   infiniteLoadingText: import('vue').Ref<string>,
 *   useRowKeyFn: import('vue').Ref<boolean>,
 *   computedRowKey: import('vue').ComputedRef<string|Function>,
 *   usePageNo: import('vue').Ref<boolean>,
 *   demoPageNo: import('vue').Ref<number>,
 *   computedPageNo: import('vue').ComputedRef<number|undefined>,
 *   useFields: import('vue').Ref<boolean>,
 *   computedFields: import('vue').ComputedRef<{
 *     pageNo: string,
 *     pageSize: string
 *   }|undefined>
 * }} 数据模式、无限加载状态与表格数据配置
 */
export function useTableData(useLazy) {
  const {
    dataSize,
    extraColumnCount,
    infiniteRows,
    loadingMore,
    generatingData,
    generationProgress,
    generationCompleted,
    generationTotal,
    generationError,
    useTreeData,
    useInfiniteScroll,
    showPager,
    infiniteNoMore,
    tableData,
    computedTotal,
    infiniteLoadingText,
    useRowKeyFn,
    computedRowKey,
    usePageNo,
    demoPageNo,
    computedPageNo,
    useFields,
    computedFields,
    generatedData,
  } = createTableDataState();

  watch(
    () => [
      dataSize.value,
      extraColumnCount.value,
      useTreeData.value,
      useLazy?.value,
      useInfiniteScroll.value,
    ],
    ([size, extraFields, tree, lazy, infinite], _, onCleanup) =>
      runGenerationWatch({
        size,
        extraFields,
        tree,
        lazy,
        infinite,
        generatedData,
        generatingData,
        generationError,
        generationProgress,
        generationCompleted,
        generationTotal,
        onCleanup,
      }),
    { immediate: true },
  );

  return {
    dataSize,
    extraColumnCount,
    infiniteRows,
    loadingMore,
    generatingData,
    generationProgress,
    generationCompleted,
    generationTotal,
    generationError,
    useTreeData,
    useInfiniteScroll,
    showPager,
    infiniteNoMore,
    tableData,
    computedTotal,
    infiniteLoadingText,
    useRowKeyFn,
    computedRowKey,
    usePageNo,
    demoPageNo,
    computedPageNo,
    useFields,
    computedFields,
  };
}
