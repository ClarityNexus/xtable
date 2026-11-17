import { computed } from 'vue';

/**
 * 创建插件覆盖层与公开 API 构建器的管线扩展容器
 * @returns {{
 *   overlay: {
 *     active: () => boolean|object|null,
 *     result: import('vue').Ref<{
 *       rows: Array<object>,
 *       columns: Array<object>
 *     }|null>,
 *     error?: import('vue').Ref<Error|null>,
 *     partitionRows?: (rows: Array<object>) => Array<object>,
 *     getDrilldown?: (...args: Array<*>) => *,
 *     interactions?: Record<string, *>,
 *     appendSupplementary?: (rows: Array<object>) => Array<object>,
 *     paginationGroups?: () => boolean
 *   }|null,
 *   buildPublicApi: Array<(options: object) => Record<string, *>>
 * }} 初始覆盖层为 null；绑定后保留插件结果与交互扩展字段，业务行及列配置开放
 */
export function createPipelineExtension() {
  return {
    overlay: null,

    /**
     * 公开 API 同步构建器列表，按顺序覆盖核心字段后再汇集插件方法
     * @type {Array<(options: object) => Record<string, *>>}
     * 每个构建器接收 options 核心能力与插件上下文，返回覆盖字段对象，null 或 undefined 不添加字段
     */
    buildPublicApi: [],
  };
}

/**
 * 保持核心数据源可排序，提供空的前后附加行并禁用分组分页
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} dataSource - 核心数据源状态，行字段由业务数据源决定
 * @returns {{
 *   sortableSource: {
 *     data: Array<object>,
 *     total: number
 *   },
 *   leadingRows: import('vue').ComputedRef<Array<object>>,
 *   trailingRows: import('vue').ComputedRef<Array<object>>,
 *   groupPagination: import('vue').ComputedRef<boolean>
 * }} 可排序数据源与响应式附加行、分组分页状态
 */
export function defaultPartitionRows(dataSource) {
  return {
    sortableSource: dataSource,
    leadingRows: computed(() => []),
    trailingRows: computed(() => []),
    groupPagination: computed(() => false),
  };
}

/**
 * 优先调用覆盖层的行分区能力，否则使用核心默认分区
 * @param {object} extension - 管线扩展容器
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} dataSource - 核心数据源状态，行字段由业务数据源决定
 * @returns {{
 *   sortableSource: {
 *     data: Array<object>,
 *     total?: number
 *   },
 *   leadingRows: import('vue').ComputedRef<Array<object>|null>,
 *   trailingRows: import('vue').ComputedRef<Array<object>>,
 *   groupPagination: import('vue').ComputedRef<boolean>
 * }} 覆盖层或默认分区的结果
 */
export function resolvePartitionRows(extension, dataSource) {
  const partition = extension.overlay?.partitionRows || defaultPartitionRows;

  return partition(dataSource);
}
