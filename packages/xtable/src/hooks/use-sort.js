import { shallowRef, computed, watch, onBeforeUnmount } from 'vue';
import { toFilterChangePayload } from '../utils/filter';
import { applySingleSort } from '../utils/sort-worker';
import {
  applyControlledSort,
  readSortOrders,
  readColumnOrders,
  controlledColumnSortKey,
  controlledOrdersWatchKey,
} from '../utils/sort-controlled';
import { createSortWorkerOffload } from './create-sort-worker-offload';
import { createFilterSortRunner } from './create-filter-sort-runner';
import { useFilterWorker } from './use-filter-worker';

/**
 * 维护单列、多列和受控排序，按可序列化能力选择主线程或 Worker 筛选排序。
 * 副作用入口：`applySort`（编程式+emit）、`commitSortChange`（改状态+管线）、`clearAllSort`（清空+管线）。
 * @param {object} options - 表格属性、筛选能力、数据源与列上下文
 * @param {Record<string, *>} options.props - 排序、远程模式与 Worker 配置
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 筛选与排序事件发送函数
 * @param {{ data: Array<object>, total: number }} options.dataSource - 当前原始行数据源
 * @param {(data: Array<object>, emitEvent?: boolean) => {result: Array<object>}} options.execFilter - 主线程同步筛选执行函数
 * @param {Map<string, (value: *, row: object, column?: object) => boolean>} options.filterMap - 字段到函数式筛选器的映射
 * @param {Map<string, Array<*>>} options.controlledFilterMap - 字段到受控筛选值的映射，值由业务选项决定
 * @param {(field: string) => (object|undefined)} options.getColumnByField - 按字段读取列排序配置
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 当前列树
 * @param {(rows: Array<object>) => Array<object>} [options.orderRows] - 插件提供的同步结果行顺序转换函数
 * @returns {{
 *   filteredData: import('vue').Ref<Array<object>>|import('vue').WritableComputedRef<Array<object>>,
 *   singleSortState: import('vue').ShallowRef<{
 *     prop: string,
 *     order: string|null
 *   }>,
 *   multiSortState: import('vue').ShallowRef<Array<{
 *     prop: string,
 *     order: string,
 *     importance: number,
 *     compare: ((a: unknown, b: unknown, order: string) => number)|null,
 *     sortMethod: ((a: unknown, b: unknown, order: string) => number)|undefined,
 *     sortBy: string|Array<string>|((row: unknown) => unknown)|undefined
 *   }>>,
 *   runFilterSortPipeline: (emitEvent?: boolean) => Promise<void>|undefined,
 *   getFilteredAndSortedData: () => Array<object>,
 *   applySort: (prop: string, order: string|null, columns?: Array<{
 *     prop?: string,
 *     [key: string]: unknown
 *   }>) => Promise<void>|undefined,
 *   clearAllSort: () => Promise<void>|undefined,
 *   commitSortChange: (params: {
 *     column: object,
 *     prop: string,
 *     order: string|null
 *   }) => void
 * }} 排序状态、结果视图和排序操作接口
 */
export function useSort({
  props,
  emit,
  dataSource,
  execFilter,
  filterMap,
  controlledFilterMap,
  getColumnByField,
  tableColumns,
  orderRows,
}) {
  // --- 状态 ---
  const { clearMultiSort, runWorkerFilterOffload } = createSortWorkerOffload();

  const sorterInternal = {
    initializing: true,
    sequenceId: 0,
    suppressGen: 0,
    watchGen: 0,
    warnedDowngrade: false,
    controlledKey: '',
  };

  const multiSortState = shallowRef([]);

  const sortedData = shallowRef([]);

  const filteredData = orderRows
    ? computed({
        /**
         * 应用插件行顺序转换后读取排序结果
         * @returns {Array<object>} 当前插件顺序的结果行
         */
        get: () => orderRows(sortedData.value),
        /**
         * 保存筛选排序管线产生的原始结果
         * @param {Array<object>} rows - 新结果行列表
         */
        set: (rows) => {
          sortedData.value = rows;
        },
      })
    : sortedData;

  const singleSortState = shallowRef({ prop: '', order: null });

  const { execWorkerFilter, releaseWorker } = useFilterWorker();

  // --- 方法 ---
  /**
   * 为配置排序优先级的列添加、更新或移除多列排序状态
   * @param {object} params - 列配置、字段与排序方向
   * @param {object} params.column - 排序列配置
   * @param {string} params.prop - 排序字段
   * @param {string|null} params.order - 排序方向，空值表示取消排序
   * @returns {boolean} 是否由多列排序处理
   */
  function updateMultiSortState({ column, prop, order }) {
    const sorter = column?.sorter;

    const sorterObject =
      sorter != null && typeof sorter === 'object' ? sorter : null;

    const importance =
      sorterObject && sorterObject.importance != null
        ? sorterObject.importance
        : null;

    if (importance == null) return false;

    const compare =
      sorterObject && typeof sorterObject.compare === 'function'
        ? sorterObject.compare
        : null;

    const existingIdx = multiSortState.value.findIndex((s) => s.prop === prop);

    if (!order) {
      if (existingIdx > -1) {
        multiSortState.value = multiSortState.value.filter(
          (_, i) => i !== existingIdx,
        );
      }
    } else if (existingIdx > -1) {
      multiSortState.value = multiSortState.value.map((s, i) =>
        i === existingIdx
          ? { ...s, order, ...(compare ? { compare } : {}) }
          : s,
      );
    } else {
      multiSortState.value = [
        ...multiSortState.value,
        {
          prop,
          order,
          importance,
          compare,
          sortMethod: column?.sortMethod,
          sortBy: column?.sortBy,
        },
      ];
    }

    return true;
  }

  /**
   * 在本地模式且单列状态有效时重新应用该列排序
   * @param {Array<object>} rows - 待排序行列表
   * @returns {Array<object>} 排序结果或未经处理的原列表
   */
  function reapplySingleSort(rows) {
    if (props.remote) return rows;

    const { prop, order } = singleSortState.value;

    if (!prop || !order) return rows;

    const column = getColumnByField?.(prop);

    if (!column) return rows;

    return applySingleSort(rows, { column, prop, order });
  }

  /**
   * 仅在字段或方向变化时提交单列状态，并抑制对应侦听器重复处理
   * @param {string} prop - 排序字段
   * @param {string|null} order - 排序方向
   */
  function commitSingleSort(prop, order) {
    const nextOrder = order || null;

    const prev = singleSortState.value;

    if (prev.prop === prop && (prev.order || null) === nextOrder) return;

    sorterInternal.suppressGen = (sorterInternal.suppressGen + 1) | 0;
    singleSortState.value = { prop, order: nextOrder };
  }

  const { runLocalFilterSortPipeline } = createFilterSortRunner({
    props,
    dataSource,
    execFilter,
    filterMap,
    controlledFilterMap,
    getColumnByField,
    multiSortState,
    singleSortState,
    filteredData,
    emit,
    execWorkerFilter,
    runWorkerFilterOffload,
    sorterInternal,
    reapplySingleSort,
  });

  /**
   * 重算筛选排序视图，递增任务代次避免旧 Worker 结果覆盖新状态
   * @param {boolean} [emitEvent] - 是否发送筛选结果事件，默认 true
   * @returns {Promise<void>|undefined} Worker 路径的完成任务，同步路径为 undefined
   */
  function runFilterSortPipeline(emitEvent = true) {
    // 初始化仅同步排序状态，首轮计算由表格数据 watcher 统一触发。
    if (sorterInternal.initializing) return undefined;

    sorterInternal.sequenceId += 1;

    const { data } = dataSource;

    if (props.remote) {
      filteredData.value = data;
      if (emitEvent) {
        emit('filter-change', toFilterChangePayload(controlledFilterMap, data));
      }

      return undefined;
    }

    return runLocalFilterSortPipeline(data, emitEvent);
  }

  /**
   * 接收列排序变更，更新对应多列或单列状态后重算结果（不发 sort-change）
   * @param {object} params - 列配置、字段与排序方向
   * @param {object} params.column - 排序列配置
   * @param {string} params.prop - 排序字段
   * @param {string|null} params.order - 排序方向，空值表示取消排序
   */
  function commitSortChange({ column, prop, order }) {
    const handled = updateMultiSortState({ column, prop, order });

    if (!handled) {
      // 普通列单击 / 单列 API：清掉多列状态，避免箭头与实际顺序脱节
      if (multiSortState.value.length > 0) multiSortState.value = [];

      commitSingleSort(prop, order);
    }

    runFilterSortPipeline(false);
  }

  /**
   * 发送列配置、字段和方向组成的排序变更事件
   * @param {object} params - 排序事件数据
   * @param {object} params.column - 排序列配置
   * @param {string} params.prop - 排序字段
   * @param {string|null} params.order - 排序方向
   */
  function emitSortChange({ column, prop, order }) {
    emit('sort-change', { column, prop, order });
  }

  /**
   * 应用公开单列排序请求，待异步管线完成后发送排序通知
   * @param {string} prop - 排序字段
   * @param {string|null} order - 排序方向
   * @param {Array<{
   *   prop?: string,
   *   [key: string]: unknown
   * }>} [columns] - 列上下文列表，其他配置透传到排序事件
   * @returns {Promise<void>|undefined} 异步通知任务或 undefined
   */
  function applySort(prop, order, columns) {
    const column = columns?.find(({ prop: p }) => p === prop);

    if (multiSortState.value.length > 0) multiSortState.value = [];

    commitSingleSort(prop, order);

    const pending = runFilterSortPipeline(false);

    const notify = () => {
      emitSortChange({ column: column || { prop }, prop, order });
    };

    if (pending && typeof pending.then === 'function')
      return pending.then(notify);

    notify();

    return undefined;
  }

  /**
   * 清空全部排序状态并重算结果（静默，不发 sort-change）
   * @returns {Promise<void>|undefined} 异步重算任务或 undefined
   */
  function clearAllSort() {
    clearMultiSort(multiSortState);
    commitSingleSort('', null);

    return runFilterSortPipeline(false);
  }

  // --- 侦听 ---
  // flush:sync：受控/内部单列排序状态变更须同步跑 commitSortChange，保证同 tick emit 与 filteredData 一致；post 会导致父级先读到旧序
  watch(
    [() => singleSortState.value.prop, () => singleSortState.value.order],
    ([prop, order], [prevProp, prevOrder]) => {
      if (sorterInternal.suppressGen !== sorterInternal.watchGen) {
        sorterInternal.watchGen = sorterInternal.suppressGen;

        return;
      }

      if (!prop) return;

      if (order === prevOrder && prop === prevProp) return;

      const column = getColumnByField(prop);

      if (!column) return;

      commitSortChange({
        column,
        prop,
        order,
      });
    },
    { flush: 'sync' },
  );

  watch(
    [
      () => props.remote,
      () => {
        // 追踪列树替换；比较器指纹挂在 sortOrders 分支，避免无受控时 deep 扫整树
        const columns = tableColumns?.value;

        const orders = props.sortOrders;

        if (!orders) return controlledColumnSortKey(columns);

        return controlledOrdersWatchKey(orders, getColumnByField);
      },
    ],
    ([remote, key]) => {
      const orders = props.sortOrders;

      if (remote) {
        runFilterSortPipeline(false);

        return;
      }

      applyControlledSort(
        orders
          ? readSortOrders(orders, getColumnByField)
          : readColumnOrders(key, getColumnByField),
        {
          internal: sorterInternal,
          multiSortState,
          commitSingleSort,
          runPipeline: runFilterSortPipeline,
          singleSortState,
          onSortChange: commitSortChange,
        },
        true,
      );
    },
    { immediate: true },
  );

  sorterInternal.initializing = false;

  // --- 生命周期 ---
  onBeforeUnmount(() => {
    sorterInternal.sequenceId += 1;
    releaseWorker?.();
  });

  // --- 对外接口 ---
  return {
    filteredData,
    singleSortState,
    multiSortState,
    runFilterSortPipeline,
    getFilteredAndSortedData: () => filteredData.value,
    applySort,
    clearAllSort,
    commitSortChange,
  };
}
