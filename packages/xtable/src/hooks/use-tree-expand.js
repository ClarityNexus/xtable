import { shallowRef, computed, triggerRef, watch } from 'vue';
import {
  EXPAND_KEY,
  getRowLevel,
  getRowTreeIndex,
  setRowLevel,
  setRowTreeIndex,
} from '@claritynexus/shared';
import { getRowId } from '../utils/row';
import { toLazyTreeNode, collectTreeKeys } from '../utils/tree';

/**
 * 管理树行与展开列的展开状态、懒加载状态及加载后的级联选择
 * @param {object} options - 展开行为依赖
 * @param {object} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 表格事件派发函数
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} options.dataSource - 响应式数据源，业务行字段开放
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列配置
 * @param {import('vue').Ref<Set<string>>} options.checkedKeySet - 已选行标识集合
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段名
 * @param {import('vue').Ref<string>} options.hasChildrenKey - 懒加载子节点标记字段
 * @param {(row: object, options?: { selected?: boolean }) => void} options.onRowCheck - 级联勾选处理函数
 * @param {object} options.rowIndex - 行索引及重建能力
 * @param {() => void} [options.onChildrenUpdated] - 子行替换后通知可见平铺重建
 * @returns {{
 *   expandRows: import('vue').ComputedRef<Array<string|number>>,
 *   doUpdateExpandedRowKeys: (keys: Array<string|number>) => void,
 *   toggleCascadeSelection: (node: object, checked?: boolean) => void,
 *   loadChildren: (row: object) => Promise<Array<object>|void>,
 *   loadingRowKeys: import('vue').ShallowRef<Set<string>>,
 *   onExpandChange: (row: object) => Promise<void>
 * }} 展开与加载状态及操作方法
 */
export function useTreeExpand({
  props,
  emit,
  dataSource,
  leafColumns,
  checkedKeySet,
  childrenKey,
  hasChildrenKey,
  onRowCheck,
  rowIndex,
  onChildrenUpdated,
}) {
  // --- 状态 ---
  const uncontrolledExpandedRowKeys = shallowRef(
    props.defaultExpandedRowKeys
      ? props.defaultExpandedRowKeys.map((key) => String(key))
      : [],
  );

  const loadingRowKeys = shallowRef(new Set());

  // --- 派生 ---
  const hasExpandColumn = computed(() =>
    (leafColumns?.value ?? props.columns).some(
      (col) => col.type === EXPAND_KEY,
    ),
  );

  const expandRows = computed(() => {
    const keys = props.expandRowKeys
      ? props.expandRowKeys
      : uncontrolledExpandedRowKeys.value;

    return keys.map((key) => String(key));
  });

  // --- 方法 ---
  /**
   * 将树节点的选择状态交给行勾选逻辑进行级联更新
   * @param {object} node - 目标树节点
   * @param {boolean} [checked] - 目标勾选状态，未指定时取反
   */
  function toggleCascadeSelection(node, checked) {
    onRowCheck?.(node, { selected: checked });
  }

  /**
   * 更新非受控展开状态，并派发展开键更新事件
   * @param {Array<string|number>} keys - 新的展开行标识集合
   */
  function doUpdateExpandedRowKeys(keys) {
    const normalized = keys.map((key) => String(key));

    if (!props.expandRowKeys) {
      uncontrolledExpandedRowKeys.value = normalized;
    }

    emit('update:expandedRowKeys', normalized);
  }

  /**
   * 调用懒加载：load(row, treeNode, resolve)
   * resolve(children) 负责写入 row[childrenKey]；亦兼容返回 Promise 子行列表
   * @param {object} row - 待加载子节点的行
   * @returns {Promise<Array<object>>} 已安装的子行列表；未配置加载函数时为空数组
   */
  function loadChildren(row) {
    const { load: loadFn } = props;

    if (typeof loadFn !== 'function') return Promise.resolve([]);

    const childrenField = childrenKey.value;

    const rowId = getRowId(row, props.rowKey);

    const treeNode = toLazyTreeNode({
      row,
      expanded: expandRows.value.includes(rowId),
      loading: true,
      indent: props.indent,
    });

    return new Promise((resolve) => {
      let settled = false;

      /**
       * 完成懒加载：安装子行并结束 Promise
       * @param {Array<object>|*} data - resolve 传入的子行
       */
      const done = (data) => {
        if (settled) return;

        settled = true;

        const children = Array.isArray(data) ? data : [];

        row[childrenField] = children;
        resolve(children);
      };

      try {
        const result = loadFn(row, treeNode, done);

        if (!(result instanceof Promise)) return;

        // Promise 路径不走 done，避免 callback-in-promise；
        // @deprecated 兼容：先写 row[children] 再 resolve()（无兑现值）时保留已有子行
        result
          .then((data) => {
            if (settled) return [];

            if (data === undefined && Array.isArray(row[childrenField])) {
              return row[childrenField];
            }

            return Array.isArray(data) ? data : [];
          })
          .then((children) => {
            if (settled) return children;

            settled = true;
            row[childrenField] = children;
            resolve(children);

            return children;
          })
          .catch(() => {
            if (settled) return [];

            settled = true;
            row[childrenField] = [];
            resolve([]);

            return [];
          });
      } catch {
        done([]);
      }
    });
  }

  /**
   * 为加载后的直接子节点补齐行标识、层级与树序号
   * @param {Array<object>} children - 加载后的子节点
   * @param {number} parentLevel - 父行层级
   * @param {string|number} parentIndex - 父行树序号
   */
  function initializeChildRowMeta(children, parentLevel, parentIndex) {
    if (!Array.isArray(children)) return;

    for (let i = 0; i < children.length; i += 1) {
      const child = children[i];

      getRowId(child, props.rowKey);

      setRowLevel(child, parentLevel + 1);

      if (parentIndex) {
        setRowTreeIndex(child, `${parentIndex}.${i + 1}`);
      } else if (props.treeIndex) {
        setRowTreeIndex(child, `${i + 1}`);
      }
    }
  }

  /**
   * 加载并索引子节点，清理加载标记后继承父行的勾选状态
   * @param {object} row - 懒加载父行，加载函数需将子节点写入该行
   * @param {string} id - 父行标识
   * @param {string} key - 子节点字段名
   * @returns {Promise<void>} 加载、索引和级联选择完成的任务
   */
  async function loadAndCascade(row, id, key) {
    loadingRowKeys.value.add(id);
    triggerRef(loadingRowKeys);

    try {
      const children = await loadChildren(row);

      initializeChildRowMeta(
        children ?? row[key],
        getRowLevel(row),
        getRowTreeIndex(row) ?? '',
      );
      rowIndex?.rebuild();
    } finally {
      loadingRowKeys.value.delete(id);
      triggerRef(loadingRowKeys);
    }

    if (checkedKeySet.value.has(String(id))) {
      toggleCascadeSelection(row, true);
    }
  }

  /**
   * 根据展开列是否存在，派发展开行列表或树行展开状态
   * @param {string} rowId - 目标行标识
   * @param {object} row - 目标行数据
   */
  function emitExpandChange(rowId, row) {
    if (hasExpandColumn.value) {
      const byKey = rowIndex?.index?.value?.byKey;

      const expandedRows = [];

      expandRows.value.forEach((key) => {
        const found =
          byKey?.get(key) ??
          byKey?.get(String(key)) ??
          dataSource.data.find(
            (r) => String(getRowId(r, props.rowKey)) === String(key),
          );

        if (found) expandedRows.push(found);
      });

      emit('expand-change', row, expandedRows);
    } else {
      emit('expand-change', row, expandRows.value.includes(rowId));
    }
  }

  /**
   * 设置或切换行展开状态
   * @param {object} row - 待展开或收起的行
   * @param {boolean} [expanded] - 目标展开状态，未指定时取反
   * @returns {Promise<void>} 展开切换及事件派发完成的任务；目标态未变时立即完成
   */
  async function toggleRowExpansion(row, expanded) {
    const id = getRowId(row, props.rowKey);

    const keys = expandRows.value;

    const isExpanded = keys.includes(id);

    const target = expanded === undefined ? !isExpanded : !!expanded;

    if (target === isExpanded) return;

    if (target) {
      const key = childrenKey.value;

      const needsLoad =
        props.lazy &&
        row[hasChildrenKey.value] === true &&
        (!Array.isArray(row[key]) || row[key].length === 0);

      if (needsLoad) {
        await loadAndCascade(row, id, key);
      }

      doUpdateExpandedRowKeys([...keys, id]);
    } else {
      doUpdateExpandedRowKeys(keys.filter((k) => String(k) !== id));
    }

    emitExpandChange(id, row);
  }

  /**
   * 切换行展开状态（兼容旧公开名）
   * @param {object} row - 待展开或收起的行
   * @returns {Promise<void>} 展开切换及事件派发完成的任务
   */
  function onExpandChange(row) {
    return toggleRowExpansion(row);
  }

  /**
   * 更新懒加载节点的子行
   * @param {string|number} key - 行标识
   * @param {Array<object>} data - 新的子行列表
   */
  function updateKeyChildren(key, data) {
    if (!props.lazy) return;

    if (props.rowKey == null || props.rowKey === '') {
      throw new Error('[Table] rowKey is required in updateKeyChildren');
    }

    if (!Array.isArray(data)) return;

    const row = rowIndex?.index?.value?.byKey?.get(String(key));

    if (!row) return;

    const childrenField = childrenKey.value;

    row[childrenField] = data;
    initializeChildRowMeta(data, getRowLevel(row), getRowTreeIndex(row) ?? '');
    rowIndex?.rebuild();
    onChildrenUpdated?.();
  }

  // --- 侦听 ---
  watch(
    () => props.defaultExpandAll,
    (val, prev) => {
      if (val) {
        doUpdateExpandedRowKeys(
          collectTreeKeys(dataSource.data, props.rowKey, childrenKey.value),
        );

        return;
      }

      // 仅在从展开切回关闭时收起，避免首次挂载清掉 defaultExpandedRowKeys
      if (prev) doUpdateExpandedRowKeys([]);
    },
    { immediate: true },
  );

  watch(
    () => dataSource.data,
    () => {
      if (!props.defaultExpandAll || props.expandRowKeys) return;

      doUpdateExpandedRowKeys(
        collectTreeKeys(dataSource.data, props.rowKey, childrenKey.value),
      );
    },
  );

  return {
    expandRows,
    doUpdateExpandedRowKeys,
    toggleCascadeSelection,
    loadChildren,
    loadingRowKeys,
    onExpandChange,
    toggleRowExpansion,
    updateKeyChildren,
  };
}
