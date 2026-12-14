import AsyncValidator from 'async-validator';
import { getPropValue } from '@claritynexus/shared';
import { getRowId, resolveErrorKey } from '../utils/row';

/**
 * 校验目标解析与分块执行
 * @param {object} options - 列规则与错误映射依赖
 * @param {Record<string, *>} options.props - 表格属性（含 rowKey）
 * @param {import('vue').ComputedRef<Array<{
 *   prop: string,
 *   required: boolean|Function|undefined,
 *   rawRules: Array<import('async-validator').RuleItem>
 * }>>} options.columnRuleDescriptors - 带规则的列描述列表
 * @param {import('vue').ComputedRef<Map<string, AsyncValidator>>} options.columnValidators - 静态规则校验器缓存
 * @param {import('vue').ShallowRef<Record<string, string|undefined>>} options.validateErrorMap - 单元格错误消息映射
 * @returns {{
 *   resolveValidator: Function,
 *   resolveTargetCols: Function,
 *   resolveTargetRows: Function,
 *   resolveTargetValidators: Function,
 *   doValidationInChunk: Function
 * }} 校验解析与分块执行函数集
 */
export function createValidateResolvers({
  props,
  columnRuleDescriptors,
  columnValidators,
  validateErrorMap,
}) {
  // --- 方法 ---
  /**
   * 将列静态规则与绑定行数据的动态规则组合为单元格校验任务
   * @param {object} options - 单元格校验上下文
   * @param {{
   *   prop: string,
   *   rawRules: Array<import('async-validator').RuleItem>
   * }} options.columnDescriptor - 列字段及原始规则描述，保留其他列配置字段
   * @param {object} options.row - 待校验行
   * @param {number} options.flatIndex - 平铺行索引
   * @param {number} options.columnIndex - 校验列索引
   * @param {{cancelled: boolean}} options.cancelToken - 校验取消状态
   * @returns {{
   *   index: number,
   *   columnIndex: number,
   *   id: string,
   *   prop: string,
   *   validator: (rule: object, value: *, callback: (error?: Error|string) => void, source?: object, options?: object) => void|Promise<*>
   * }} 单元格位置及维护错误映射的校验函数
   */
  function resolveValidator({
    columnDescriptor,
    row,
    flatIndex,
    columnIndex,
    cancelToken,
  }) {
    const { prop, rawRules } = columnDescriptor;

    const { rowKey } = props;

    const id = getRowId(row, rowKey);

    const errorKey = resolveErrorKey(row, rowKey, prop);

    // 含行数据绑定的动态规则（validator/asyncValidator）需要每次包装
    const dynamicRules = rawRules
      .filter(
        (r) =>
          r.validator || r.asyncValidator || typeof r.required === 'function',
      )
      .map(({ required, validator, asyncValidator, ...restRules }) => {
        const rule = { required, ...restRules };

        if (required) rule.required = getPropValue(required, row);

        if (validator) rule.validator = (...args) => validator(...args, row);

        if (asyncValidator) {
          rule.asyncValidator = (...args) => asyncValidator(...args, row);
        }

        return rule;
      });

    // 优先复用缓存的静态 validator 实例；有动态规则时须新建合并实例
    const hasDynamic = dynamicRules.length > 0;

    let validatorSchema;

    if (hasDynamic) {
      // 将动态规则与静态规则合并，构建新的 AsyncValidator 实例
      const staticRules = rawRules.filter(
        (r) =>
          !r.validator && !r.asyncValidator && typeof r.required !== 'function',
      );

      validatorSchema = new AsyncValidator({
        [prop]: [...staticRules, ...dynamicRules],
      });
    } else {
      // 全部是静态规则，直接复用缓存实例（列配置不变时无需重建）
      validatorSchema =
        columnValidators.value.get(prop) ??
        new AsyncValidator({ [prop]: rawRules });
    }

    return {
      index: flatIndex,
      columnIndex,
      id,
      prop,
      /**
       * 校验当前字段并同步错误映射，取消时不写入过期结果
       * @returns {Promise<boolean|(Error&{
       *   errors: Array<import('async-validator').ValidateError>,
       *   fields: Record<string, Array<import('async-validator').ValidateError>>,
       *   $row_index: number,
       *   $column_index: number
       * })>} 成功或取消标记，或携带规则错误与行列位置的错误
       */
      validator: () =>
        validatorSchema
          .validate({ [prop]: row[prop] })
          .then(() => {
            if (cancelToken.cancelled) return true;

            // 仅在 errorKey 存在时才创建新对象，避免无效 spread
            if (
              Object.prototype.hasOwnProperty.call(
                validateErrorMap.value,
                errorKey,
              )
            ) {
              const next = { ...validateErrorMap.value };

              delete next[errorKey];

              validateErrorMap.value = next;
            }

            return true;
          })
          .catch((e) => {
            if (cancelToken.cancelled) return true;

            const {
              errors: [error],
            } = e;

            e.id = id;
            e.prop = prop;
            e.$row_index = flatIndex;
            e.$column_index = columnIndex;

            // 仅在消息变化时才替换引用，避免相同错误重复触发响应式更新
            if (validateErrorMap.value[errorKey] !== error.message) {
              validateErrorMap.value = {
                ...validateErrorMap.value,
                [errorKey]: error.message,
              };
            }

            return e;
          }),
    };
  }

  /**
   * 按字段筛选具有规则的列，未指定字段时使用全部规则列
   * @param {string|Array<string>} key - 目标字段或字段列表
   * @returns {Array<{
   *   prop: string,
   *   required: boolean|Function|undefined,
   *   rawRules: Array<import('async-validator').RuleItem>
   * }>} 目标列规则描述，保留原列其他业务和插件字段
   */
  function resolveTargetCols(key) {
    if (!key?.length) return columnRuleDescriptors.value;

    const keys = Array.isArray(key) ? key : [key];

    return columnRuleDescriptors.value.filter((col) => keys.includes(col.prop));
  }

  /**
   * 按行标识筛选校验目标，并保留其在校验数据中的索引
   * @param {object} row - 指定行；未指定时校验全部数据
   * @param {Array<object>} data - 待校验数据
   * @returns {Array<{
   *   row: object,
   *   index: number
   * }>} 目标业务行与对应索引，行字段由数据源决定
   */
  function resolveTargetRows(row, data) {
    const rows = data.map((r, i) => ({ row: r, index: i }));

    if (!row) return rows;

    const { rowKey } = props;

    const id = getRowId(row, rowKey);

    return rows.filter(({ row: r }) => getRowId(r, rowKey) === id);
  }

  /**
   * 为目标行与规则列的交叉范围创建校验任务
   * @param {object} row - 指定校验行
   * @param {string|Array<string>} key - 指定校验字段
   * @param {Array<object>} data - 校验数据范围
   * @param {object} cancelToken - 校验取消状态
   * @param {boolean} cancelToken.cancelled - 是否取消当前校验
   * @returns {Array<{
   *   index: number,
   *   columnIndex: number,
   *   id: string,
   *   prop: string,
   *   validator: (rule: object, value: *, callback: (error?: Error|string) => void, source?: object, options?: object) => void|Promise<*>
   * }>} 单元格校验任务列表
   */
  function resolveTargetValidators(row, key, data, cancelToken) {
    const targetCols = resolveTargetCols(key);

    if (targetCols.length === 0) return [];

    const targetRows = resolveTargetRows(row, data);

    // 构建校验任务（在调用时动态绑定行数据，不提前缓存）
    const tasks = [];

    targetRows.forEach(({ row: r, index: flatIndex }) => {
      targetCols.forEach((col, columnIndex) => {
        tasks.push(
          resolveValidator({
            columnDescriptor: col,
            row: r,
            flatIndex,
            columnIndex,
            cancelToken,
          }),
        );
      });
    });

    return tasks;
  }

  /**
   * 按耗时动态调整批次大小执行校验，批次间让出主线程并检查取消状态
   * @param {Array<{
   *   index: number,
   *   columnIndex: number,
   *   id: string,
   *   prop: string,
   *   validator: (rule: object, value: *, callback: (error?: Error|string) => void, source?: object, options?: object) => void|Promise<*>
   * }>} validations - 单元格校验任务列表
   * @param {object} cancelToken - 校验取消状态
   * @param {boolean} cancelToken.cancelled - 是否取消当前校验
   * @param {number} [initialChunkSize] - 首批校验任务数量，默认 50
   * @returns {Promise<Array<boolean|(Error&{
   *   errors: Array<import('async-validator').ValidateError>,
   *   fields: Record<string, Array<import('async-validator').ValidateError>>,
   *   $row_index: number,
   *   $column_index: number
   * })>>} 已完成校验的成功标记或携带规则错误与行列位置的错误对象
   */
  async function doValidationInChunk(
    validations,
    cancelToken,
    initialChunkSize = 50,
  ) {
    const TIME_BUDGET = 5;

    const MIN_CHUNK = 10;

    const MAX_CHUNK = 500;

    const results = [];

    let chunkSize = initialChunkSize;

    /**
     * 通过宏任务让出主线程，支持不提供 MessageChannel 的环境
     * @returns {Promise<void>} 下一个宏任务开始时完成的任务
     */
    function yieldToMain() {
      if (typeof MessageChannel === 'undefined') {
        return new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      }

      return new Promise((resolve) => {
        const channel = new MessageChannel();

        channel.port1.onmessage = () => {
          channel.port1.close();
          channel.port2.close();
          resolve();
        };
        channel.port2.postMessage(null);
      });
    }

    // 批次间串行让主线程是有意设计（顺序执行保证 UI 响应），不可改为全并行
    for (let i = 0; i < validations.length; ) {
      if (cancelToken.cancelled) break;

      const chunk = validations.slice(i, i + chunkSize);

      const t0 = performance.now();

      const chunkResults = await Promise.all(
        chunk.map(({ validator }) => validator()),
      );

      const elapsed = performance.now() - t0;

      if (cancelToken.cancelled) break;

      results.push(...chunkResults);

      // 动态调整下批 chunkSize：用平方根平滑系数，避免单批异常耗时导致 chunkSize 剧烈抖动
      if (elapsed > 0) {
        chunkSize = Math.min(
          MAX_CHUNK,
          Math.max(
            MIN_CHUNK,
            Math.round(chunkSize * Math.sqrt(TIME_BUDGET / elapsed)),
          ),
        );
      }

      // 批次间插入宏任务断点，让出主线程以保持 UI 响应
      i += chunk.length;

      if (i < validations.length) {
        await yieldToMain();
      }
    }

    return results;
  }

  return {
    resolveValidator,
    resolveTargetCols,
    resolveTargetRows,
    resolveTargetValidators,
    doValidationInChunk,
  };
}
