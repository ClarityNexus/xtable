import { shallowRef, triggerRef, watch } from 'vue';
import { getRowId } from '../utils/row';
import { resolveRowIndex } from '../utils/row-index';

/**
 * 提供响应式行索引，以及行对象替换和结构重建能力。
 * 读字段一律走 `index.value.*`（`pos` 为源数据 DFS / 平铺下标，不是筛选排序后的视图序）。
 * @param {object} options - 行索引依赖
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} options.dataSource - 响应式数据源，业务行字段开放
 * @param {object} options.props - 表格属性
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段名
 * @param {import('vue').Ref<((row: object, index: number) => boolean)|null>} options.selectableFn - 行可选性判断
 * @returns {{
 *   index: import('vue').ShallowRef<{
 *     byKey: Map<string|number, object>,
 *     parentOf: Map<object, object|null>,
 *     rootSpans: Map<string|number, { start: number, end: number }>,
 *     flatRows: Array<object>,
 *     hasTree: boolean,
 *     pos: Map<object, number>,
 *     [key: string]: *
 *   }>,
 *   rebuild: () => void,
 *   retarget: (prev: object, next: object) => void,
 *   locate: (row: object) => {
 *     parent: object|null,
 *     index: number
 *   }|null
 * }} 主袋 `index` 与 rebuild / retarget / locate
 */
export function useRowIndex({ dataSource, props, childrenKey, selectableFn }) {
  let generation = 0;

  // --- 状态 ---
  const index = shallowRef(
    resolveRowIndex(
      dataSource.data,
      childrenKey.value,
      props.rowKey,
      selectableFn.value,
    ),
  );

  index.value.generation = generation;

  // --- 方法 ---
  /**
   * 全量重建行索引
   */
  function rebuildFull() {
    generation += 1;

    const built = resolveRowIndex(
      dataSource.data,
      childrenKey.value,
      props.rowKey,
      selectableFn.value,
    );

    built.generation = generation;
    index.value = built;
  }

  /**
   * 平铺行是否含树子节点（含子节点时必须全量重建）
   * @param {Array<object>} rows - 待检查行
   * @returns {boolean} 是否含树结构
   */
  function hasNestedChildren(rows) {
    const cKey = childrenKey.value;

    for (let i = 0; i < rows.length; i += 1) {
      const children = rows[i]?.[cKey];

      if (Array.isArray(children) && children.length > 0) return true;
    }

    return false;
  }

  /**
   * 将平铺行写入索引槽位（源序下标）
   * @param {object} current - 当前索引结构
   * @param {object} row - 行对象
   * @param {number} at - 源序下标
   */
  function writeFlatSlot(current, row, at) {
    const id = getRowId(row, props.rowKey);

    current.byKey.set(id, row);
    current.pos.set(id, at);
    current.indexInParent.set(id, at);
    current.rootOf.set(id, id);
    current.rootSpans.set(id, { start: at, end: at + 1 });
    current.selectableCount += 1;
    current.selectableRootSet.add(id);
  }

  /**
   * 从索引移除平铺行槽位
   * @param {object} current - 当前索引结构
   * @param {object} row - 行对象
   */
  function eraseFlatSlot(current, row) {
    const id = getRowId(row, props.rowKey);

    current.byKey.delete(id);
    current.pos.delete(id);
    current.indexInParent.delete(id);
    current.rootOf.delete(id);
    current.rootSpans.delete(id);

    if (current.selectableRootSet.delete(id)) current.selectableCount -= 1;
  }

  /**
   * 重写 splice 之后的源序下标
   * @param {object} current - 当前索引结构
   * @param {number} from - 起始下标（含）
   */
  function reindexFlatFrom(current, from) {
    const { flatRows } = current;

    const { rowKey } = props;

    for (let i = from; i < flatRows.length; i += 1) {
      const id = getRowId(flatRows[i], rowKey);

      current.pos.set(id, i);
      current.indexInParent.set(id, i);
      current.rootSpans.set(id, { start: i, end: i + 1 });
    }
  }

  /**
   * 非树平铺下仅追加尾部行时增量写入索引，避免 O(n) 全量重建
   * @param {Array<object>} added - 新增尾部行
   * @returns {boolean} 是否成功增量追加
   */
  function appendFlatRows(added) {
    const current = index.value;

    if (current.hasTree || selectableFn.value || added.length === 0)
      return false;

    if (hasNestedChildren(added)) return false;

    let at = current.flatRows.length;

    for (let i = 0; i < added.length; i += 1) {
      writeFlatSlot(current, added[i], at);
      current.flatRows.push(added[i]);
      at += 1;
    }

    triggerRef(index);

    return true;
  }

  /**
   * 非树平铺下删除尾部行
   * @param {number} count - 删除行数
   * @returns {boolean} 是否成功增量删除
   */
  function removeFlatTail(count) {
    const current = index.value;

    if (current.hasTree || selectableFn.value || count <= 0) return false;

    for (let i = 0; i < count; i += 1) {
      const row = current.flatRows.pop();

      if (!row) return false;

      eraseFlatSlot(current, row);
    }

    triggerRef(index);

    return true;
  }

  /**
   * 非树平铺下在公共前后缀之间 splice 行并重编源序下标
   * @param {number} at - 插入 / 删除起点
   * @param {number} deleteCount - 删除数量
   * @param {Array<object>} insertRows - 插入行
   * @returns {boolean} 是否成功增量更新
   */
  function spliceFlatRows(at, deleteCount, insertRows) {
    const current = index.value;

    if (current.hasTree || selectableFn.value) return false;

    if (hasNestedChildren(insertRows)) return false;

    for (let i = 0; i < deleteCount; i += 1) {
      eraseFlatSlot(current, current.flatRows[at + i]);
    }

    current.flatRows.splice(at, deleteCount, ...insertRows);

    for (let i = 0; i < insertRows.length; i += 1) {
      writeFlatSlot(current, insertRows[i], at + i);
    }

    reindexFlatFrom(current, at + insertRows.length);
    triggerRef(index);

    return true;
  }

  /**
   * 计算公共前后缀及中间增删规模（同引用）
   * @param {Array<object>} prevData - 变更前数据
   * @param {Array<object>} data - 变更后数据
   * @returns {{
   *   prefix: number,
   *   suffix: number,
   *   removed: number,
   *   added: number
   * }} 前后缀长度与中间增删数
   */
  function measureCommonAffix(prevData, data) {
    const minLen = Math.min(prevData.length, data.length);

    let prefix = 0;

    while (prefix < minLen && prevData[prefix] === data[prefix]) prefix += 1;

    let suffix = 0;

    while (
      suffix < minLen - prefix &&
      prevData[prevData.length - 1 - suffix] === data[data.length - 1 - suffix]
    ) {
      suffix += 1;
    }

    return {
      prefix,
      suffix,
      removed: prevData.length - prefix - suffix,
      added: data.length - prefix - suffix,
    };
  }

  /**
   * 尝试平铺增量更新：尾追加 / 尾删 / 中插 / 中删（公共前后缀同引用）
   * @param {Array<object>} prevData - 变更前数据
   * @param {Array<object>} data - 变更后数据
   * @returns {boolean} 是否走增量路径
   */
  function tryIncrementalFlatUpdate(prevData, data) {
    if (
      !prevData ||
      data === prevData ||
      index.value.hasTree ||
      selectableFn.value ||
      hasNestedChildren(data)
    )
      return false;

    const { prefix, suffix, removed, added } = measureCommonAffix(
      prevData,
      data,
    );

    if (prefix === prevData.length && suffix === 0 && added > 0)
      return appendFlatRows(data.slice(prevData.length));

    if (suffix === 0 && added === 0 && removed > 0 && prefix === data.length)
      return removeFlatTail(removed);

    if (removed === 0 && added > 0 && prefix + suffix === prevData.length)
      return spliceFlatRows(prefix, 0, data.slice(prefix, prefix + added));

    if (added === 0 && removed > 0 && prefix + suffix === data.length)
      return spliceFlatRows(prefix, removed, []);

    return false;
  }

  /**
   * 将既有行标识对应的索引引用更新为新行对象，不重建结构
   * @param {object} prev - 被替换的行对象，保留以匹配身份变更回调签名
   * @param {object} next - 保持行标识不变的新行对象
   */
  function retarget(prev, next) {
    const current = index.value;

    const id = getRowId(next, props.rowKey);

    current.byKey.set(id, next);

    const childIds = current.childrenByParent.get(id);

    if (childIds) {
      for (let i = 0; i < childIds.length; i += 1) {
        current.parentOf.set(childIds[i], next);
      }
    }

    const at = current.pos.get(id);

    if (at != null) current.flatRows[at] = next;
  }

  /**
   * 根据行标识定位其父行及同级数组位置
   * @param {object} row - 目标行数据
   * @returns {{
   *   parent: object|null,
   *   index: number
   * }|null} 父行及同级索引，未找到时返回 null
   */
  function locate(row) {
    const current = index.value;

    const id = getRowId(row, props.rowKey);

    const at = current.indexInParent.get(id);

    if (at == null) return null;

    return {
      parent: current.parentOf.get(id) ?? null,
      index: at,
    };
  }

  // flush:sync：索引须在同 tick 内与 dataSource 对齐，供紧随其后的筛选/选择/虚滚读取；改为 post 会在中间 computed 读到陈旧 byKey
  // --- 侦听 ---
  watch(
    () => [
      dataSource.data,
      childrenKey.value,
      props.rowKey,
      selectableFn.value,
    ],
    ([data], prev) => {
      const prevData = prev?.[0];

      if (tryIncrementalFlatUpdate(prevData, data)) return;

      rebuildFull();
    },
    { flush: 'sync' },
  );

  return {
    /** 主索引 shallowRef；读 `index.value.byKey` / `parentOf` / `flatRows` 等 */
    index,
    /**
     * 强制全量重建行索引（如原地改子树后）
     */
    rebuild: rebuildFull,
    retarget,
    locate,
  };
}
