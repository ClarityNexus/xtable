const ACTION_FIELDS = {
  setFilters: 'filters',
  setSorts: 'sorts',
  setFormatRules: 'rules',
  setPivot: 'pivot',
};

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * 校验并复制纯 JSON 值，拒绝静默丢失信息及原型污染键
 * @param {*} value - 待复制的配置
 * @param {Set<object>} [ancestors] - 当前递归路径
 * @returns {*} 无共享引用的 JSON 配置
 */
function copyJson(value, ancestors = new Set()) {
  if (value === null || ['string', 'boolean'].includes(typeof value))
    return value;

  if (typeof value === 'number' && Number.isFinite(value)) return value;

  if (!value || typeof value !== 'object' || ancestors.has(value)) {
    throw new TypeError('Action configuration must contain only JSON values');
  }

  if (
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError('Action configuration must contain plain objects');
  }

  if (Reflect.ownKeys(value).some((key) => typeof key === 'symbol')) {
    throw new TypeError('Action configuration must not contain symbol keys');
  }

  if (Array.isArray(value) && Object.keys(value).length !== value.length) {
    throw new TypeError('Action configuration must not contain sparse arrays');
  }

  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(value, key), 'value')) {
      throw new TypeError('Action configuration must not contain accessors');
    }
  }

  ancestors.add(value);

  const result = Array.isArray(value) ? [] : {};

  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) throw new TypeError('Unsafe configuration key');

    result[key] = copyJson(value[key], ancestors);
  }
  ancestors.delete(value);

  return result;
}

/**
 * 校验动作的受支持类型与载荷，不允许未知字段或旁路写入
 * @param {object} action - 单个动作
 */
function validateAction(action) {
  const field = ACTION_FIELDS[action?.type];

  if (!Object.hasOwn(ACTION_FIELDS, action?.type) || !field) {
    throw new TypeError(`Unsupported table action: ${action?.type}`);
  }

  if (Object.keys(action).some((key) => !['type', field].includes(key))) {
    throw new TypeError('Unknown action property');
  }

  const value = action[field];

  if (field === 'pivot') {
    if (
      value !== null &&
      (!value || Array.isArray(value) || typeof value !== 'object')
    )
      throw new TypeError('Pivot must be an object or null');

    return;
  }

  if (field === 'rules') {
    if (
      !Array.isArray(value) ||
      value.some(
        (rule) => !rule || Array.isArray(rule) || typeof rule !== 'object',
      )
    ) {
      throw new TypeError('Format rules must be an array of objects');
    }

    return;
  }

  if (!value || Array.isArray(value) || typeof value !== 'object') {
    throw new TypeError(`${field} must be an object`);
  }

  for (const item of Object.values(value)) {
    if (
      field === 'filters'
        ? !Array.isArray(item)
        : !['ascending', 'descending', null].includes(item)
    ) {
      throw new TypeError(`Invalid ${field} value`);
    }
  }
}

/**
 * 创建无模型的配置动作运行时；预览绑定原状态，过期预览禁止应用
 * @param {import('../table-action-plan').TableActionHost} host - 受控配置宿主
 * @param {{ confidenceThreshold?: number, maxActions?: number }} [options] - 确认阈值与动作数量上限
 * @returns {object} 校验、预览、应用与回滚接口
 */
export function createTableActionRuntime(host, options = {}) {
  const { confidenceThreshold = 0.85, maxActions = 100 } = options;

  const previews = new WeakMap();

  const receipts = new WeakMap();

  let busy = false;

  if (
    !Number.isFinite(confidenceThreshold) ||
    confidenceThreshold < 0 ||
    confidenceThreshold > 1 ||
    !Number.isInteger(maxActions) ||
    maxActions < 1
  ) {
    throw new TypeError('Invalid action runtime options');
  }

  /**
   * 校验并复制计划，外部提供的逆操作不参与执行
   * @param {import('../table-action-plan').TableActionPlan} plan - 输入计划
   * @returns {import('../table-action-plan').TableActionPlan} 校验后的独立计划
   */
  function validate(plan) {
    const result = copyJson(plan);

    if (
      !result ||
      typeof result.id !== 'string' ||
      !result.id.trim() ||
      !['ai', 'user', 'template'].includes(result.source) ||
      typeof result.intent !== 'string' ||
      !Number.isFinite(result.confidence) ||
      result.confidence < 0 ||
      result.confidence > 1 ||
      !Array.isArray(result.actions) ||
      !result.actions.length ||
      result.actions.length > maxActions
    ) {
      throw new TypeError('Invalid table action plan');
    }

    if (
      Object.keys(result).some(
        (key) =>
          !['id', 'source', 'intent', 'confidence', 'actions'].includes(key),
      )
    ) {
      throw new TypeError('Unknown plan property');
    }

    result.actions.forEach(validateAction);

    return result;
  }

  /**
   * 读取宿主声明的身份与源版本，不接受动作计划提供治理信息
   * @returns {import('../table-action-plan').TableActionContext|null} 规范化治理快照
   */
  function getContext() {
    if (!host.getContext) return null;

    const context = copyJson(host.getContext());

    if (
      !context ||
      Array.isArray(context) ||
      Object.keys(context).length !== 3 ||
      !['actorId', 'resourceId', 'dataVersion'].every(
        (key) => typeof context[key] === 'string' && context[key].trim(),
      )
    ) {
      throw new TypeError('Invalid table action context');
    }

    return {
      actorId: context.actorId,
      resourceId: context.resourceId,
      dataVersion: context.dataVersion,
    };
  }

  /**
   * 校验宿主当前治理信息与执行快照一致
   * @param {object|null} context - 预览时的治理快照
   */
  function assertContext(context) {
    if (JSON.stringify(getContext()) !== JSON.stringify(context)) {
      throw new Error('Table action context is stale');
    }
  }

  /**
   * 生成前后差异与逆操作，不修改宿主
   * @param {import('../table-action-plan').TableActionPlan} plan - 输入计划
   * @returns {object} 当前运行时持有的预览令牌及差异
   */
  function preview(plan) {
    const checked = validate(plan);

    const context = getContext();

    const before = copyJson(host.getState());

    const after = copyJson(before);

    const inverseActions = [];

    for (const action of checked.actions) {
      const field = ACTION_FIELDS[action.type];

      inverseActions.unshift({
        type: action.type,
        [field]: copyJson(after[field]),
      });
      after[field] = copyJson(action[field]);
    }
    const diff = Object.keys(before)
      .filter(
        (field) =>
          JSON.stringify(before[field]) !== JSON.stringify(after[field]),
      )
      .map((field) => ({ field, before: before[field], after: after[field] }));

    const result = copyJson({
      plan: checked,
      before,
      after,
      rollback: inverseActions,
      diff,
      requireConfirm: checked.confidence < confidenceThreshold,
      ...(context ? { context } : {}),
    });

    previews.set(result, copyJson(result));

    return result;
  }

  /**
   * 串行提交配置与审计；失败恢复旧配置，恢复失败时显式报告
   * @param {object} record - 执行器保存的预览或回执
   * @param {'apply'|'rollback'} operation - 变更方向
   * @returns {Promise<void>} 提交完成
   */
  async function commit(record, operation) {
    if (busy) throw new Error('Another table action is in progress');

    busy = true;
    const before = operation === 'apply' ? record.before : record.after;

    const after = operation === 'apply' ? record.after : record.before;

    try {
      const context = record.context || null;

      assertContext(context);

      if (host.authorize && !(await host.authorize(copyJson(record.plan)))) {
        throw new Error('Table action is not authorized');
      }

      if (
        JSON.stringify(getContext()) !== JSON.stringify(context) ||
        JSON.stringify(copyJson(host.getState())) !== JSON.stringify(before)
      ) {
        throw new Error('Table action preview is stale');
      }

      try {
        await host.setState(copyJson(after));
        assertContext(context);

        await host.audit?.({
          planId: record.plan.id,
          source: record.plan.source,
          intent: record.plan.intent,
          operation,
          timestamp: new Date().toISOString(),
          before: copyJson(before),
          after: copyJson(after),
          ...(context ? { context: copyJson(context) } : {}),
        });
      } catch (error) {
        try {
          await host.setState(copyJson(before));
        } catch (restoreError) {
          throw new globalThis.AggregateError(
            [error, restoreError],
            'Table action failed and state restoration failed',
          );
        }
        throw error;
      }
    } finally {
      busy = false;
    }
  }

  /**
   * 应用本运行时生成的预览；调用方必须先展示 diff
   * @param {object} token - 预览令牌
   * @param {{ confirmed?: boolean }} [settings] - 用户确认结果
   * @returns {Promise<object>} 可回滚的回执
   */
  async function apply(token, { confirmed = false } = {}) {
    const record = previews.get(token);

    if (!record) throw new Error('Unknown or already applied preview');

    if (record.requireConfirm && !confirmed)
      throw new Error('Table action requires confirmation');

    await commit(record, 'apply');
    previews.delete(token);
    const receipt = copyJson(record);

    receipts.set(receipt, record);

    return receipt;
  }

  /**
   * 恢复回执对应的应用前配置，拒绝覆盖后续变更
   * @param {object} receipt - 应用回执
   * @returns {Promise<void>} 回滚完成
   */
  async function rollback(receipt) {
    const record = receipts.get(receipt);

    if (!record) throw new Error('Unknown or already rolled back receipt');

    await commit(record, 'rollback');
    receipts.delete(receipt);
  }

  return { validate, preview, apply, rollback };
}
