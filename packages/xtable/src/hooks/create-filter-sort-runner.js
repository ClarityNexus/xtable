import { WORKER_THRESHOLD } from '../constants/worker';
import { sortByMultipleFields } from '../utils/sort';
import {
  hasFunctionControlledFilter,
  hasFunctionMultiSort,
  hasFunctionSingleSort,
  canOffloadToWorker,
  collectDowngradeReasons,
  warnWorkerBlocked,
} from '../utils/sort-worker';

/**
 * 创建本地筛选排序执行器（主线程 / Worker 分流）
 * @param {object} options - 执行依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {{ data: Array<object> }} options.dataSource - 数据源（代次校验用）
 * @param {(data: Array<object>, emitEvent?: boolean) => { result: Array<object> }} options.execFilter - 主线程筛选
 * @param {Map<string, Function>|undefined} options.filterMap - 函数式筛选
 * @param {Map<string, Array<*>>} options.controlledFilterMap - 受控筛选值
 * @param {(field: string) => (object|undefined)} options.getColumnByField - 列查询
 * @param {import('vue').ShallowRef<Array<object>>} options.multiSortState - 多列排序
 * @param {import('vue').Ref<{ prop: string, order: string|null }>} options.singleSortState - 单列排序
 * @param {{ value: Array<object> }} options.filteredData - 结果视图写入点
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发
 * @param {Function|undefined} options.execWorkerFilter - Worker 筛选入口
 * @param {Function} options.runWorkerFilterOffload - Worker 卸载执行
 * @param {object} options.sorterInternal - 代次与降级告警槽
 * @param {(rows: Array<object>) => Array<object>} options.reapplySingleSort - 单列回放
 * @returns {{ runLocalFilterSortPipeline: (data: Array<object>, emitEvent: boolean) => (Promise<void>|undefined) }} 本地执行器
 */
export function createFilterSortRunner({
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
}) {
  /**
   * 执行本地筛选排序，并按配置能力选择主线程或 Worker
   * @param {Array<object>} data - 当前数据源行列表
   * @param {boolean} emitEvent - 是否发送筛选结果事件
   * @returns {Promise<void>|undefined} Worker 完成任务或同步路径的 undefined
   */
  function runLocalFilterSortPipeline(data, emitEvent) {
    const hasMultiSort = !props.remote && multiSortState.value.length > 0;

    // 无查询条件时直接提交原视图，避免空 Worker 查询回包再次重建百万行结果。
    if (
      !hasMultiSort &&
      !singleSortState.value.order &&
      !filterMap?.size &&
      !controlledFilterMap.size
    ) {
      filteredData.value = execFilter(data, emitEvent).result;

      return undefined;
    }

    const fnControlledFilter = hasFunctionControlledFilter(
      controlledFilterMap,
      getColumnByField,
    );

    const fnMultiSort =
      hasMultiSort && hasFunctionMultiSort(multiSortState.value);

    const singleColumn =
      !props.remote && !hasMultiSort && singleSortState.value.order
        ? getColumnByField?.(singleSortState.value.prop)
        : null;

    const fnSingleSort = hasFunctionSingleSort(singleColumn);

    const threshold = props.workerThreshold ?? WORKER_THRESHOLD;

    const canUseWorker = canOffloadToWorker({
      dataLength: data.length,
      hasWorker: !!execWorkerFilter,
      hasFnFilter: !!(filterMap && filterMap.size > 0),
      hasFnControlledFilter: fnControlledFilter,
      hasFnMultiSort: fnMultiSort,
      hasFnSingleSort: fnSingleSort,
      threshold,
    });

    if (data.length >= threshold && !canUseWorker) {
      const reasons = collectDowngradeReasons({
        hasWorker: !!execWorkerFilter,
        hasFnFilter: !!(filterMap && filterMap.size > 0),
        hasFnControlledFilter: fnControlledFilter,
        hasFnMultiSort: fnMultiSort,
        hasFnSingleSort: fnSingleSort,
      });

      if (warnWorkerBlocked(sorterInternal.warnedDowngrade, reasons)) {
        sorterInternal.warnedDowngrade = true;
      }

      props.workerFallback?.({ reasons, rowCount: data.length });
    }

    if (canUseWorker) {
      return runWorkerFilterOffload({
        execWorkerFilter,
        data,
        controlledFilterMap,
        multiSortState,
        singleSort: props.remote ? null : singleSortState.value,
        getColumnByField,
        filteredData,
        emit,
        emitEvent,
        execFilter,
        applySingleSortResult: reapplySingleSort,
        /**
         * 数据源未替换时读取当前任务代次，否则标记旧任务失效
         * @returns {number} 当前任务代次或 -1
         */
        getFilterGeneration: () =>
          dataSource.data === data ? sorterInternal.sequenceId : -1,
      });
    }

    // 同步路径（含函数式过滤，或数据量小，或无 Worker 支持）
    const { result } = execFilter(data, emitEvent);

    filteredData.value = hasMultiSort
      ? sortByMultipleFields(result, multiSortState.value)
      : reapplySingleSort(result);

    return undefined;
  }

  return { runLocalFilterSortPipeline };
}
