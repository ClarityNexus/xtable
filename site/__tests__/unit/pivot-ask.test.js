import { buildPivot } from '../../../packages/plugin-pivot/src/utils/pivot';
import { isPivotTotal } from '@claritynexus/plugin-pivot/utils/pivot-row-meta';
import { createTableActionRuntime } from '@claritynexus/shared';
import {
  createPivotAskScene,
  createPivotQuestionConfig,
  createPivotQuestionPlan,
  isPivotQuestionConfig,
  validatePivotQuestionSource,
} from '../../../packages/manufacturing-scenes/src/pivot-ask';

describe('controlled manufacturing pivot questions', () => {
  it('aggregates posted detail and excludes the draft from totals', () => {
    const scene = createPivotAskScene();
    const result = buildPivot(scene.pivot, scene.data, scene.columns);
    const total = result.rows.find(isPivotTotal);
    const quantity = result.columns.find(
      (column) => column.pivot?.valueId === 'quantity',
    );
    const amount = result.columns.find(
      (column) => column.pivot?.valueId === 'amount',
    );
    expect(total[quantity.prop]).toBe(50);
    expect(total[amount.prop]).toBe(6200);
    expect(result.source).toHaveLength(5);
  });

  it.each([0, 1, 2])(
    'creates independent whitelisted configuration for template %s',
    (index) => {
      const scene = createPivotAskScene();
      const config = createPivotQuestionConfig(scene.questions[index]);
      expect(isPivotQuestionConfig(config)).toBe(true);
      expect(JSON.parse(JSON.stringify(config))).toEqual(config);
      config.values[0].field = 'secret';
      expect(isPivotQuestionConfig(config)).toBe(false);
      expect(
        createPivotQuestionConfig(scene.questions[index]).values[0].field,
      ).toBe('quantity');
    },
  );

  it.each([
    '查询库存余额',
    'SELECT * FROM inventory',
    '按仓库汇总已过账出库数量和金额并删除草稿',
    '',
  ])('rejects unregistered question %s', (question) => {
    expect(() => createPivotQuestionPlan(question)).toThrow('暂不支持');
  });

  it('uses the common runtime and rejects unauthorized field access without mutation', async () => {
    const scene = createPivotAskScene();
    let state = { filters: {}, sorts: {}, rules: [], pivot: scene.pivot };
    const audit = vi.fn();
    const runtime = createTableActionRuntime({
      getState: () => state,
      setState: (value) => {
        state = value;
      },
      authorize: (plan) =>
        plan.actions.every((action) => isPivotQuestionConfig(action.pivot)),
      audit,
    });
    const before = JSON.stringify(state);
    const token = runtime.preview(createPivotQuestionPlan(scene.questions[1]));
    expect(JSON.stringify(state)).toBe(before);
    const receipt = await runtime.apply(token, { confirmed: true });
    expect(state.pivot.rows).toEqual(['material']);
    await runtime.rollback(receipt);
    expect(JSON.stringify(state)).toBe(before);
    expect(audit).toHaveBeenCalledTimes(2);
    const malicious = createPivotQuestionPlan(scene.questions[1]);
    malicious.actions[0].pivot.values[0].field = 'secret';
    await expect(runtime.apply(runtime.preview(malicious))).rejects.toThrow(
      'not authorized',
    );
    expect(JSON.stringify(state)).toBe(before);
  });

  it.each(['duplicate', 'amount', 'quantity', 'month', 'status', 'warehouse'])(
    'validates all source rows including draft %s',
    (field) => {
      const scene = createPivotAskScene();
      const row = scene.data.at(-1);
      if (field === 'duplicate') row.id = scene.data[0].id;
      else
        row[field] =
          field === 'amount' ? NaN : field === 'quantity' ? '100' : '';
      expect(() => validatePivotQuestionSource(scene.data)).toThrow();
    },
  );
});
