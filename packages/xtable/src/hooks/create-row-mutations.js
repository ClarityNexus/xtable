import { mergeWith } from 'lodash-es';
import { setRowTreeIndex } from '@claritynexus/shared';
import { getRowId, isSameRowByKey } from '../utils/row';
import { traverseTreeData } from '../utils/tree';

/**
 * 创建行增删改与树序号刷新（无独立生命周期）
 * @param {object} options - 数据源与行身份依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {{ data: Array<object>, total: number }} options.dataSource - 响应式数据源
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段
 * @param {(rows: Array<object>) => void} options.insertComparisonSource - 比较快照登记
 * @param {(rows: Array<object>) => Array<object>} options.initRowData - 行初始化
 * @param {(data: { data?: Array<object>, total?: number }) => void} options.setDataSource - 替换数据源
 * @param {() => void} [options.touchData] - 数据引用刷新
 * @param {(row: object, patch: Record<string, *>) => object|null|undefined} [options.commitRowPatch] - 不可变补丁
 * @param {(rows: Array<object>) => void} [options.onRemoveRows] - 删除后清理
 * @returns {{
 *   insertRow: (row: object|number, ...items: Array<object|boolean>) => void,
 *   insertRowAfter: (row: object, item: object) => void,
 *   removeRow: (row?: object|Array<object>) => void,
 *   updateRow: (row: object, value: object, customizer?: import('lodash').MergeWithCustomizer) => void
 * }} 行变更接口
 */
export function createRowMutations({
  props,
  dataSource,
  childrenKey,
  insertComparisonSource,
  initRowData,
  setDataSource,
  touchData,
  commitRowPatch,
  onRemoveRows,
}) {
  // --- 方法 ---
  /**
   * 按当前同级顺序重写树序号
   * @param {Array<object>} rows - 当前层级行
   * @param {string} parentIndex - 父级树序号，顶层为空
   */
  function writeTreeIndexes(rows, parentIndex) {
    if (!props.treeIndex || !rows?.length) return;

    const cKey = childrenKey.value;

    for (let i = 0; i < rows.length; i += 1) {
      const treeIndex = parentIndex ? `${parentIndex}.${i + 1}` : `${i + 1}`;

      setRowTreeIndex(rows[i], treeIndex);

      const children = rows[i]?.[cKey];

      if (Array.isArray(children) && children.length)
        writeTreeIndexes(children, treeIndex);
    }
  }

  /**
   * 结构变更后刷新整表树序号
   */
  function refreshTreeIndexes() {
    writeTreeIndexes(dataSource.data, '');
  }

  /**
   * 遍历树数据并在匹配行的父数组位置执行操作，匹配后停止遍历
   * @param {Array<object>} data - 待遍历数据
   * @param {object} row - 按行标识匹配的目标行
   * @param {(parent: Array<object>, index: number) => void} operate - 同步操作
   */
  function operateOnMatchedRow(data, row, operate) {
    const { rowKey } = props;

    const cKey = childrenKey.value;

    traverseTreeData(data, cKey, (node, i, _, parent) => {
      if (isSameRowByKey(node, row, rowKey)) {
        operate(parent, i);

        return false;
      }

      return undefined;
    });
  }

  /**
   * 在目标行之前插入初始化后的行（先拷贝再赋值，保留 watch 增量索引所需 prev）
   * @param {object|number} row - 目标行，0 表示头部，-1 表示尾部
   * @param {...object|boolean} items - 新增行，末尾布尔值表示是否跳过快照
   */
  function insertRow(row, ...items) {
    const skipSnapshot =
      typeof items[items.length - 1] === 'boolean' ? items.pop() : false;

    const rows = initRowData(items);

    if (!skipSnapshot) insertComparisonSource(rows);

    const next = dataSource.data.slice();

    if (row === 0) {
      next.unshift(...rows);
    } else if (row === -1) {
      next.push(...rows);
    } else {
      operateOnMatchedRow(next, row, (parentArr, i) => {
        parentArr.splice(i, 0, ...rows);
      });
    }

    dataSource.data = next;
    refreshTreeIndexes();
  }

  /**
   * 在目标行之后插入新行，未找到目标时追加到顶层末尾
   * @param {object} row - 目标行
   * @param {object} item - 新增行
   */
  function insertRowAfter(row, item) {
    const rows = initRowData([item]);

    insertComparisonSource(rows);

    const next = dataSource.data.slice();

    let placed = false;

    operateOnMatchedRow(next, row, (parentArr, index) => {
      parentArr.splice(index + 1, 0, ...rows);
      placed = true;
    });

    if (!placed) next.push(...rows);

    dataSource.data = next;
    refreshTreeIndexes();
  }

  /**
   * 按标识移除一行或多行，未指定目标时清空数据源
   * @param {object|Array<object>} [row] - 待移除行或行列表
   */
  function removeRow(row) {
    const removed = [];

    if (row) {
      const rows = Array.isArray(row) ? row : [row];

      const { rowKey } = props;

      const removeIds = new Set(
        rows.map((entry) => getRowId(entry, rowKey)).filter(Boolean),
      );

      if (removeIds.size === 0) return;

      const cKey = childrenKey.value;

      const next = dataSource.data.slice();

      /**
       * 自顶向下剔除匹配行，并收集被删子树
       * @param {Array<object>} list - 当前层级
       * @returns {Array<object>} 过滤后的同级列表
       */
      const purge = (list) => {
        const kept = [];

        for (let i = 0; i < list.length; i += 1) {
          const node = list[i];

          if (removeIds.has(getRowId(node, rowKey))) {
            traverseTreeData([node], cKey, (entry) => {
              removed.push(entry);
            });
          } else {
            const children = node?.[cKey];

            if (Array.isArray(children) && children.length) {
              const nextChildren = purge(children);

              if (nextChildren !== children) node[cKey] = nextChildren;
            }

            kept.push(node);
          }
        }

        return kept.length === list.length ? list : kept;
      };

      // 先通知清理选择/展开，再换引用，避免数据 watch 静默剪枝后 toggle 不再 emit
      const purged = purge(next);

      if (removed.length) onRemoveRows?.(removed);

      dataSource.data = purged;
      refreshTreeIndexes();
    } else {
      traverseTreeData(dataSource.data, childrenKey.value, (entry) => {
        removed.push(entry);
      });

      if (removed.length) onRemoveRows?.(removed);

      setDataSource({ data: [] });
    }
  }

  /**
   * 按行标识合并更新树中的目标行
   * @param {object} row - 目标行
   * @param {object} value - 待合并字段
   * @param {import('lodash').MergeWithCustomizer} [customizer] - lodash 合并定制
   */
  function updateRow(row, value, customizer) {
    const { rowKey } = props;

    const cKey = childrenKey.value;

    let target = null;

    traverseTreeData(dataSource.data, cKey, (node) => {
      if (isSameRowByKey(node, row, rowKey)) {
        target = node;

        return false;
      }

      return undefined;
    });

    if (!target) return;

    const next = mergeWith({ ...target }, value, customizer);

    if (commitRowPatch) commitRowPatch(target, next);
    else {
      traverseTreeData(
        dataSource.data,
        cKey,
        (node, index, _level, parentArr) => {
          if (node === target) {
            parentArr[index] = next;

            return false;
          }

          return undefined;
        },
      );
      touchData?.();
    }
  }

  return {
    insertRow,
    insertRowAfter,
    removeRow,
    updateRow,
  };
}
