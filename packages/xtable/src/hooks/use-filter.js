import { shallowReactive, watch } from 'vue';
import { getColumnKey } from '@claritynexus/shared';
import {
  filterByControlledValues,
  filterRecordSignature,
  toFilterChangePayload,
} from '../utils/filter';

/**
 * 管理函数式与值列表筛选，连接受控状态更新和本地筛选执行
 * @param {object} options - 表格属性、事件发送与列读取能力
 * @param {{
 *   remote?: boolean,
 *   filterOptionValue?: Record<string, *>|null,
 *   filterOptionValues?: Record<string, Array<*>>|null
 * }} options.props - 远程筛选等表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 筛选结果与受控状态事件发送函数
 * @param {(field: string) => {
 *   prop?: string,
 *   key?: string,
 *   filterMode?: string,
 *   filterMethod?: (value: *, row: object, column: object) => boolean,
 *   filter?: (value: *, row: object) => boolean
 * }|undefined} options.getColumnByField - 按字段读取筛选列配置
 * @returns {{
 *   filterMap: Map<string, (row: object, column: object|undefined) => boolean>,
 *   controlledFilterMap: Map<string, Array<*>>,
 *   execFilter: (data: Array<object>, emitEvent?: boolean) => {result: Array<object>},
 *   setLocalFilter: (field: string, fn: (row: object, column: object|undefined) => boolean) => void,
 *   removeLocalFilter: (field: string) => void,
 *   resetLocalFilter: () => void,
 *   setFilterOptionValues: (field: string, values: Array<unknown>|null|undefined) => void,
 *   syncFilterOptionValues: (filterOptionValues: Record<string, Array<unknown>>|null|undefined) => void,
 *   syncFilterOptionValue: (filterOptionValue: Record<string, unknown>|null|undefined) => void,
 *   setFilterState: (filterState: Record<string, unknown>|null) => void,
 *   clearFilterState: (columnKeys?: Array<string>) => void,
 *   confirmFilter: (prop: string, vals?: Array<unknown>) => Array<unknown>,
 *   resetFilter: (prop: string) => void
 * }} 筛选映射、执行函数与状态操作接口
 */
export function useFilter({ props, emit, getColumnByField }) {
  // --- 状态 ---
  const filterMap = shallowReactive(new Map());

  const controlledFilterMap = shallowReactive(new Map());

  // --- 方法 ---
  /**
   * 注册指定字段的本地筛选函数
   * @param {string} field - 字段名
   * @param {(row: object, column: object|undefined) => boolean} fn - 同步判断业务行是否保留，列未匹配时为 undefined
   */
  function setLocalFilter(field, fn) {
    filterMap.set(field, fn);
  }

  /**
   * 移除指定字段的本地筛选函数
   * @param {string} field - 字段名
   */
  function removeLocalFilter(field) {
    filterMap.delete(field);
  }

  /**
   * 清空函数式与受控值筛选映射
   */
  function resetLocalFilter() {
    filterMap.clear();
    controlledFilterMap.clear();
  }

  /**
   * 按字段或规范化列键从指定筛选映射中移除匹配项
   * @param {Map<string, ((row: object, column: object|undefined) => boolean)|Array<unknown>>} map - 待更新的筛选映射
   * @param {Set<string>} keySet - 待清除的字段或列键集合
   */
  function clearMapByKeys(map, keySet) {
    for (const field of map.keys()) {
      const col = getColumnByField(field);

      // 统一走 getColumnKey 派生列 key；列不存在时回退为字段名本身
      const columnKey = col ? getColumnKey(col) : field;

      if (keySet.has(columnKey) || keySet.has(field)) {
        map.delete(field);
      }
    }
  }

  /**
   * 清除指定列的两类筛选，未提供列键时清空所有筛选
   * @param {string|Array<string>|undefined} columnKeys - 列键或列键列表（亦接受单列字符串）
   */
  function clearFilterState(columnKeys) {
    if (columnKeys == null || columnKeys === '') {
      resetLocalFilter();

      return;
    }

    const keys = Array.isArray(columnKeys) ? columnKeys : [columnKeys];

    if (keys.length === 0) {
      resetLocalFilter();

      return;
    }

    const keySet = new Set(keys);

    clearMapByKeys(filterMap, keySet);
    clearMapByKeys(controlledFilterMap, keySet);
  }

  /**
   * 派发 filter-change：可枚举键为条件映射；附带非枚举 `datas` 筛选结果行
   * @param {Array<object>} [datas] - 筛选结果行，远程模式为原数据
   */
  function emitFilterChange(datas) {
    emit(
      'filter-change',
      toFilterChangePayload(Object.fromEntries(controlledFilterMap), datas),
    );
  }

  /**
   * 设置字段筛选值列表，空列表时移除该字段筛选
   * @param {string} field - 字段名
   * @param {Array<unknown>|null|undefined} values - 筛选值列表，空值或空列表移除字段筛选
   */
  function setFilterOptionValues(field, values) {
    if (!values || values.length === 0) {
      controlledFilterMap.delete(field);
    } else {
      controlledFilterMap.set(field, values);
    }
  }

  /**
   * 全量同步外部多值筛选记录，忽略空值列表
   * @param {Record<string, Array<unknown>>|null|undefined} filterOptionValues - 字段到值列表的记录，值由业务选项决定
   */
  function syncFilterOptionValues(filterOptionValues) {
    controlledFilterMap.clear();
    if (!filterOptionValues) return;

    Object.entries(filterOptionValues).forEach(([field, values]) => {
      if (values && values.length > 0) {
        controlledFilterMap.set(field, values);
      }
    });
  }

  /**
   * 全量同步外部单值记录为筛选列表，忽略 null 值
   * @param {Record<string, unknown>|null|undefined} filterOptionValue - 字段到单值的记录，值由业务选项决定
   */
  function syncFilterOptionValue(filterOptionValue) {
    controlledFilterMap.clear();
    if (!filterOptionValue) return;

    Object.entries(filterOptionValue).forEach(([field, value]) => {
      if (value != null) {
        controlledFilterMap.set(field, [value]);
      }
    });
  }

  /**
   * 本地依次执行函数式和值列表筛选，远程模式保持数据并可发送条件通知
   * @param {Array<object>} data - 原始行列表
   * @param {boolean} [emitEvent] - 是否发送 filter-change（条件映射），默认 true
   * @returns {{result: Array<object>}} 包含 result 行列表的筛选结果
   */
  function execFilter(data, emitEvent = true) {
    if (props.remote) {
      if (emitEvent) emitFilterChange(data);

      return { result: data };
    }

    let result = data;

    // 函数式过滤（filterMap）
    if (filterMap.size > 0) {
      const entries = Array.from(filterMap);

      result = result.filter((item) =>
        entries.every(([field, filterFn]) =>
          filterFn(item, getColumnByField(field)),
        ),
      );
    }

    // 受控值过滤（controlledFilterMap）
    // 与 Worker 共享 utils/filter 的匹配实现（col.filter → col.filterMethod → 字符串包含 + and/or），杜绝主线程与 Worker 两套过滤逻辑漂移
    if (controlledFilterMap.size > 0) {
      const entries = Array.from(controlledFilterMap);

      // 4.1 预编译访问器数组：一次遍历解析所有 field→column 上下文 + values，消除行循环中每行每字段的 resolveField 闭包调用与 Map 查询开销
      const compiledEntries = [];

      for (let i = 0; i < entries.length; i += 1) {
        const [field, values] = entries[i];

        const col = getColumnByField(field);

        compiledEntries[i] = {
          field,
          values,
          ctx: { filterMode: col?.filterMode, col },
        };
      }

      result = filterByControlledValues(result, compiledEntries);
    }

    if (emitEvent) emitFilterChange(result);

    return { result };
  }

  /**
   * 将字段值归一为受控筛选列表，null 状态清空所有筛选
   * @param {Record<string, *>|null} filterState - 字段筛选记录或重置标记，值由业务选项决定
   */
  function setFilterState(filterState) {
    if (filterState === null) {
      resetLocalFilter();

      return;
    }

    Object.entries(filterState).forEach(([field, value]) => {
      if (
        value === null ||
        value === undefined ||
        (Array.isArray(value) && value.length === 0)
      ) {
        setFilterOptionValues(field, []);
      } else {
        setFilterOptionValues(field, Array.isArray(value) ? value : [value]);
      }
    });
  }

  /**
   * 发送当前受控筛选记录，并保留本次目标列的显式空值列表
   * @param {string} prop - 本次更新的字段
   * @param {Array<*>} vals - 本次字段值列表
   */
  function emitUpdateFilters(prop, vals) {
    const filterState = Object.fromEntries(controlledFilterMap);

    if (prop != null) filterState[prop] = vals ?? [];

    const sourceCol = getColumnByField(prop) ?? { prop };

    emit('update:filters', filterState, sourceCol);
  }

  /**
   * 确认字段筛选值并通知外部受控状态更新
   * @param {string} prop - 字段名
   * @param {Array<unknown>} [vals] - 待确认值列表，默认空数组
   * @returns {Array<unknown>} 归一后的筛选值列表
   */
  function confirmFilter(prop, vals = []) {
    const next = Array.isArray(vals) ? vals : [];

    setFilterOptionValues(prop, next);
    emitUpdateFilters(prop, next);

    return next;
  }

  /**
   * 清除字段筛选并发送包含空列表的受控更新
   * @param {string} prop - 字段名
   */
  function resetFilter(prop) {
    setFilterOptionValues(prop, []);
    emitUpdateFilters(prop, []);
  }

  // --- 侦听 ---
  watch(
    [
      () => filterRecordSignature(props.filterOptionValue),
      () => filterRecordSignature(props.filterOptionValues),
    ],
    ([single, multiple], previous) => {
      if (props.filterOptionValues != null) {
        syncFilterOptionValues(props.filterOptionValues);
      } else if (single !== previous[0] || multiple !== previous[1]) {
        syncFilterOptionValue(props.filterOptionValue);
      }
    },
    { immediate: true },
  );

  return {
    filterMap,
    controlledFilterMap,
    execFilter,
    getFilterChangeFilters: () => Object.fromEntries(controlledFilterMap),
    emitFilterChange,
    setLocalFilter,
    removeLocalFilter,
    resetLocalFilter,
    setFilterOptionValues,
    syncFilterOptionValues,
    syncFilterOptionValue,
    setFilterState,
    clearFilterState,
    confirmFilter,
    resetFilter,
  };
}
