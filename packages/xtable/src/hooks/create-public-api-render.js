/**
 * 组装公开 API 的渲染域表面
 * @param {object} api - 已装配的表格能力（字段名对齐 createPublicApi 入参）
 * @returns {Record<string, *>} 该域公开字段
 */
export function createPublicApiRender(api) {
  const {
    doLayout,
    columns,
    getColumns,
    getFullColumns,
    getColumnByField,
    setColumnVisible,
    getColumnVisible,
    resetColumnVisible,
    setColumnOrder,
    onHeaderDragend,
    autoSizeColumn,
    autoSizeAllColumns,
    sizeColumnsToFit,
    resetColumnWidths,
    freezeColumns,
    unfreezeColumns,
    insertColumn,
    deleteColumn,
    freezeRows,
    unfreezeRows,
    resetAll,
    onReset,
  } = api;

  return {
    /**
     * 在视图更新后重新测量内容列宽、行尺寸并同步滚动布局
     */
    doLayout,
    /**
     * 当前叶子列配置列表
     * @type {import('vue').ComputedRef<Array<object>>}
     */
    columns,
    /**
     * 读取当前可见叶子列；返回浅拷贝
     * @returns {Array<object>} 可见叶子列副本
     */
    getColumns,
    /**
     * 读取全量列树（含分组与功能列）；返回浅拷贝
     * @returns {Array<object>} 全量列树副本
     */
    getFullColumns,
    /**
     * 按字段、特殊列类型或规范化列键查找列配置
     * @param {string} field - 目标字段、特殊列类型或列键
     * @returns {object|undefined} 匹配列，未找到时为 undefined
     */
    getColumnByField,
    /**
     * 设置列可见性覆盖，仅显式 false 隐藏列
     * @param {string} field - 列字段
     * @param {boolean} visible - 目标可见状态
     */
    setColumnVisible,
    /**
     * 优先读取可见性覆盖，否则求值列配置
     * @param {string} field - 列字段
     * @returns {boolean} 是否可见，不存在的列返回 false
     */
    getColumnVisible,
    /**
     * 清空全部列可见性覆盖
     */
    resetColumnVisible,
    /**
     * 应用叶子列顺序并按需重建分组表头
     * @param {Array<string>} order - 叶子列键顺序
     * @returns {boolean} 是否成功应用顺序
     */
    setColumnOrder,
    /**
     * 保存拖拽列宽，刷新虚拟行尺寸并派发通知
     * @param {number} newWidth - 新列宽
     * @param {number} oldWidth - 原列宽
     * @param {object} column - 目标列配置
     * @param {MouseEvent} event - 拖拽结束事件
     */
    onHeaderDragend,
    /**
     * 按标题与当前分页行文本测量并更新单列宽度
     * 特殊列或未匹配列不处理
     * @param {string|object} fieldOrColumn - 列键或列配置对象
     */
    autoSizeColumn,
    /**
     * 按内容测量并更新全部非特殊叶子列宽度
     */
    autoSizeAllColumns,
    /**
     * 保留特殊列宽度，将数据列在边界内适配表体宽度
     */
    sizeColumnsToFit,
    /**
     * 清空已提交和预览列宽覆盖
     */
    resetColumnWidths,
    /**
     * 冻结目标列及之前的数据列
     * @param {string} field - 目标列定位字段
     */
    freezeColumns,
    /**
     * 取消数据列左固定状态
     */
    unfreezeColumns,
    /**
     * 在目标列旁插入带默认标题和宽度的新列
     * @param {string} field - 目标列定位字段
     * @param {'before'|'after'} side - 插入前方或后方，其他值不插入
     * @returns {string|undefined} 生成的新列字段，即使未匹配列也返回，目标字段为空时返回 undefined
     */
    insertColumn,
    /**
     * 删除指定数据列，保留至少一个数据叶子列
     * @param {string} field - 待删除列定位字段
     */
    deleteColumn,
    /**
     * 冻结指定索引及之前的顶部行
     * @param {number} index - 最后一条冻结行的零基索引
     */
    freezeRows,
    /**
     * 清空顶部冻结行数量
     */
    unfreezeRows,
    /**
     * 清空选择、差异比较和数据源，重置虚拟滚动状态
     */
    resetAll,
    /**
     * 重置页码、虚拟滚动状态和列宽覆盖
     */
    onReset,
  };
}
