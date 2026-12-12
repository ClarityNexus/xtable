import { shallowRef, computed, watch, onBeforeUnmount } from 'vue';
import AsyncValidator from 'async-validator';
import { getRowId, resolveErrorKey, readErrorKeyRowId } from '../utils/row';
import { filterVisibleColumns } from '../utils/column-visible';
import {
  readValidateViewRows,
  resolveValidatorRows,
} from '../utils/validate-rows';
import { createValidateResolvers } from './create-validate-resolvers';
import { createValidateNavigation } from './create-validate-navigation';

/**
 * 从规则中移除 `trigger`，仅保留 async-validator 可识别字段
 * @param {import('async-validator').RuleItem} rule - 原始规则
 * @returns {import('async-validator').RuleItem} 供 Schema 使用的规则
 */
function toSchemaRule(rule) {
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return rule;

  const { trigger: _trigger, ...schemaRule } = rule;

  return schemaRule;
}

/**
 * 组合列规则校验与错误状态管理；定位单元格依赖注入的 scrollToCell
 * @param {object} options - 校验依赖
 * @param {object} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 表格列配置
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选后的行数据
 * @param {{ index: import('vue').ShallowRef<object> }} options.rowIndex - 树行平铺索引（读 `index.value.*`）
 * @param {(row: object) => void} options.onValidationFail - 校验失败后的行编辑处理函数
 * @param {(rowOrIndex: number|object|string, columnOrIndex: number|string|object) => void} options.scrollToCell - 错误单元格定位（由 useScrollLocate 提供）
 * @param {import('vue').Ref<Array<object>>} [options.viewRows] - 筛选排序（及树展开）后的权威视图行；整表校验与 `$row_index`/分页定位同源
 * @param {Record<string, number>} [options.pagination] - 分页状态
 * @param {(page: number) => void} [options.setPageNo] - 切换页码
 * @returns {{
 *   validateErrorMap: import('vue').ShallowRef<Record<string, string|undefined>>,
 *   validate: (row?: object, key?: string|Array<string>, scrollIntoView?: boolean) => Promise<Array<object>>,
 *   validateCell: (row: object, prop: string) => Promise<boolean>,
 *   clearValidate: () => void,
 *   locateNextError: () => void
 * }} 校验与错误定位接口
 */
export function useValidate({
  props,
  tableColumns,
  filteredData,
  rowIndex,
  onValidationFail,
  scrollToCell,
  viewRows,
  pagination,
  setPageNo,
}) {
  // --- 状态 ---
  const validateErrorMap = shallowRef({});

  const validationState = {
    errors: [],
    cursor: 0,
    cancelled: false,
    generation: 0,
  };

  const cellValidations = new Map();

  // --- 派生 ---
  const displayColumns = computed(() =>
    filterVisibleColumns(tableColumns.value),
  );

  const columnRuleDescriptors = computed(() =>
    displayColumns.value
      .map(({ required, rules, ...rest }) => {
        const columnRules = [];

        if (Array.isArray(rules)) {
          columnRules.push(...rules.map(toSchemaRule));
        } else if (rules) {
          columnRules.push(toSchemaRule(rules));
        }

        if (required) columnRules.unshift({ required });

        return { ...rest, required, rawRules: columnRules };
      })
      .filter((col) => col.rawRules.length > 0 && col.prop),
  );

  const columnValidators = computed(() => {
    const map = new Map();

    columnRuleDescriptors.value.forEach((col) => {
      const staticRules = col.rawRules.filter(
        (r) =>
          !r.validator && !r.asyncValidator && typeof r.required !== 'function',
      );

      if (staticRules.length > 0) {
        map.set(col.prop, new AsyncValidator({ [col.prop]: staticRules }));
      }
    });

    return map;
  });

  // --- 方法 ---
  /**
   * 获取当前校验范围
   * @param {object} [focusRow] - 指定校验行
   * @returns {Array<object>} 待校验的平铺行数据
   */
  function getValidatorData(focusRow) {
    return resolveValidatorRows({
      props,
      filteredData,
      viewRows,
      rowIndex,
      focusRow,
    });
  }

  const { onValidationError } = createValidateNavigation({
    props,
    filteredData,
    viewRows,
    rowIndex,
    pagination,
    setPageNo,
    scrollToCell,
    onValidationFail,
    getValidatorData,
  });

  const { resolveTargetValidators, doValidationInChunk } =
    createValidateResolvers({
      props,
      columnRuleDescriptors,
      columnValidators,
      validateErrorMap,
    });

  /**
   * 校验指定行和字段或整个表格，失败时拒绝并保留错误定位信息
   * @param {object} row - 指定校验行；未指定时校验全部数据
   * @param {string|Array<string>} key - 指定校验字段；未指定时使用全部规则列
   * @param {boolean} [scrollIntoView] - 是否定位首个错误单元格，默认 true
   * @returns {Promise<Array<object>>} 校验成功或取消时返回当前筛选数据，失败时拒绝
   */
  async function validate(row, key, scrollIntoView = true) {
    validationState.generation += 1;

    const { generation } = validationState;

    const source = filteredData.value;

    const cancelToken = {
      get cancelled() {
        return (
          validationState.cancelled ||
          validationState.generation !== generation ||
          filteredData.value !== source
        );
      },
    };

    if (columnRuleDescriptors.value.length === 0) return filteredData.value;

    const data = getValidatorData(row);

    const targetValidators = resolveTargetValidators(
      row,
      key,
      data,
      cancelToken,
    );

    if (targetValidators.length === 0) return filteredData.value;

    const results = await doValidationInChunk(targetValidators, cancelToken);

    if (cancelToken.cancelled) return filteredData.value;

    const errors = results.filter((r) => r instanceof Error);

    validationState.errors = errors;
    validationState.cursor = 0;

    if (errors.length === 0) return filteredData.value;

    const [error] = errors;

    onValidationError(error, scrollIntoView);

    return Promise.reject(
      Object.assign(new Error(error.message ?? 'validate error'), error),
    );
  }

  /**
   * 校验编辑提交的单元格，各单元格独立取消过期任务，不打断其他字段校验
   * @param {object} row - 已提交的行
   * @param {string} prop - 字段名
   * @returns {Promise<boolean>} 是否通过校验或已取消
   */
  async function validateCell(row, prop) {
    const errorKey = resolveErrorKey(row, props.rowKey, prop);

    const marker = {};

    const resetGeneration = validationState.generation;

    cellValidations.set(errorKey, marker);

    const cancelToken = {
      get cancelled() {
        return (
          validationState.cancelled ||
          validationState.generation !== resetGeneration ||
          cellValidations.get(errorKey) !== marker ||
          (rowIndex &&
            rowIndex.index.value.byKey.get(getRowId(row, props.rowKey)) !== row)
        );
      },
    };

    const tasks = resolveTargetValidators(
      row,
      prop,
      getValidatorData(row),
      cancelToken,
    );

    const results = await Promise.all(
      tasks.map(({ validator }) => validator()),
    );

    const { cancelled } = cancelToken;

    if (cellValidations.get(errorKey) === marker)
      cellValidations.delete(errorKey);

    return cancelled || results.every((result) => !(result instanceof Error));
  }

  /**
   * 使当前校验失效，并清空错误映射与错误定位游标
   */
  function clearValidate() {
    validationState.generation += 1;
    cellValidations.clear();
    validateErrorMap.value = {};
    validationState.errors = [];
    validationState.cursor = 0;
  }

  /**
   * 循环定位下一条已记录的校验错误
   */
  function locateNextError() {
    if (!validationState.errors.length) return;

    validationState.cursor =
      (validationState.cursor + 1) % validationState.errors.length;
    onValidationError(validationState.errors[validationState.cursor], true);
  }

  /**
   * 存活行范围：筛选排序（及树展开）后的权威视图行
   * @returns {Array<object>|undefined} 当前存活行列表
   */
  function resolveAliveRows() {
    return readValidateViewRows(viewRows) ?? filteredData.value;
  }

  // --- 侦听 ---
  // 结构/排序/筛选变化时按 rowKey 差量清理错误，避免 O(rows×cols) 重建 keys
  watch(resolveAliveRows, (rows) => {
    if (!rows) return;

    const errors = Object.entries(validateErrorMap.value);

    if (
      !errors.length &&
      !validationState.errors.length &&
      cellValidations.size === 0
    )
      return;

    const ids = new Set();

    const indexById = new Map();

    rows.forEach((row, index) => {
      const id = getRowId(row, props.rowKey);

      ids.add(id);
      ids.add(String(id));
      indexById.set(id, index);
      indexById.set(String(id), index);
    });

    /**
     * 错误键形如 `${rowId}${ERROR_KEY_SEP}${prop}`，用存活 id 前缀判定是否保留
     * @param {string} key - validateErrorMap / cellValidations 键
     * @returns {boolean} 行是否仍存活
     */
    function isAliveErrorKey(key) {
      const rowId = readErrorKeyRowId(key);

      if (rowId == null) return false;

      return ids.has(rowId);
    }

    const retained = errors.filter(([key]) => isAliveErrorKey(key));

    if (retained.length !== errors.length)
      validateErrorMap.value = Object.fromEntries(retained);

    validationState.errors = validationState.errors.filter(
      ({ id }) => ids.has(id) || ids.has(String(id)),
    );
    validationState.errors.forEach((error) => {
      error.$row_index =
        indexById.get(error.id) ?? indexById.get(String(error.id));
    });
    validationState.cursor = 0;

    cellValidations.forEach((_, key) => {
      if (!isAliveErrorKey(key)) cellValidations.delete(key);
    });
  });

  // --- 生命周期 ---
  onBeforeUnmount(() => {
    validationState.cancelled = true;
    cellValidations.clear();
  });

  return {
    validateErrorMap,
    validate,
    validateCell,
    clearValidate,
    locateNextError,
  };
}
