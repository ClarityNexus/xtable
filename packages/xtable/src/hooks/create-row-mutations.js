import { mergeWith } from 'lodash-es';
import { setRowTreeIndex } from '@clarity/shared';
import { isSameRowByKey } from '../utils/row';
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
   * 在目标行之前插入初始化后的行
   * @param {object|number} row - 目标行，0 表示头部，-1 表示尾部
   * @param {...object|boolean} items - 新增行，末尾布尔值表示是否跳过快照
   */
  function insertRow(row, ...items) {
    const skipSnapshot =
      typeof items[items.length - 1] === 'boolean' ? items.pop() : false;

    const rows = initRowData(items);

    if (!skipSnapshot) insertComparisonSource(rows);

    if (row === 0) {
      dataSource.data.unshift(...rows);
    } else if (row === -1) {
      dataSource.data.push(...rows);
    } else {
      operateOnMatchedRow(dataSource.data, row, (parentArr, i) => {
        parentArr.splice(i, 0, ...rows);
      });
    }

    refreshTreeIndexes();

    touchData?.();
  }

  /**
   * 在目标行之后插入新行，未找到目标时追加到顶层末尾
   * @param {object} row - 目标行
   * @param {object} item - 新增行
   */
  function insertRowAfter(row, item) {
    const rows = initRowData([item]);

    insertComparisonSource(rows);

    let placed = false;

    operateOnMatchedRow(dataSource.data, row, (parentArr, index) => {
      parentArr.splice(index + 1, 0, ...rows);
      placed = true;
    });

    if (!placed) dataSource.data.push(...rows);

    refreshTreeIndexes();

    touchData?.();
  }

  /**
   * 按标识移除一行或多行，未指定目标时清空数据源
   * @param {object|Array<object>} [row] - 待移除行或行列表
   */
  function removeRow(row) {
    const removed = [];

    if (row) {
      const rows = Array.isArray(row) ? row : [row];

      for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
        operateOnMatchedRow(dataSource.data, rows[rowIdx], (parentArr, i) => {
          traverseTreeData([parentArr[i]], childrenKey.value, (entry) => {
            removed.push(entry);
          });
          parentArr.splice(i, 1);
        });
      }

      if (removed.length) onRemoveRows?.(removed);

      refreshTreeIndexes();

      touchData?.();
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
