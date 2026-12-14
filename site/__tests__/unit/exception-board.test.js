import { ref } from 'vue';
import { createTableActionRuntime } from '@claritynexus/shared';
import { createTableActionHost } from '@claritynexus/xtable';
import {
  createExceptionBoardScene,
  createExceptionViewPlan,
  evaluateExceptionRows,
} from '../../../packages/manufacturing-scenes/src/exception-board';

describe('exception board scene', () => {
  it('calculates shortage, overdue and over-plan with explicit source fields', () => {
    const scene = createExceptionBoardScene();
    expect(
      scene.data.map((row) => [
        row.shortageQty,
        row.overdueDays,
        row.overPlanQty,
      ]),
    ).toEqual([
      [40, 2, 0],
      [0, 0, 15],
      [50, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
    ]);
    expect(JSON.parse(JSON.stringify(scene))).toEqual(scene);
    scene.rules[0].title = 'changed';
    expect(createExceptionBoardScene().rules[0].title).toBe('欠料');
  });

  it.each(['shortage', 'overdue', 'over-plan', 'all'])(
    'replays %s view and restores controlled props',
    async (id) => {
      const scene = createExceptionBoardScene();
      const before = { filters: {}, sorts: {}, rules: scene.rules };
      const state = ref(before);
      const runtime = createTableActionRuntime(
        createTableActionHost(ref({}), { state }),
      );
      const token = runtime.preview(createExceptionViewPlan(scene, id));
      expect(state.value).toEqual(before);
      const receipt = await runtime.apply(token);
      expect(state.value).toEqual(token.after);
      await runtime.rollback(receipt);
      expect(state.value).toEqual(before);
    },
  );

  it('does not clear filtering when no exception matches', () => {
    const scene = createExceptionBoardScene();
    scene.data = [];
    expect(
      createExceptionViewPlan(scene, 'shortage').actions[0].filters,
    ).toEqual({ shortageQty: [-1] });
    expect(() => createExceptionViewPlan(scene, 'unknown')).toThrow();
  });

  it('rejects invalid dates, quantities and statuses without mutating the source', () => {
    const row = createExceptionBoardScene().data[0];
    for (const patch of [
      { dueDate: '2026-02-30' },
      { requiredQty: NaN },
      { actualQty: -1 },
      { status: 'unknown' },
    ]) {
      expect(() =>
        evaluateExceptionRows([{ ...row, ...patch }], '2026-11-08'),
      ).toThrow();
    }
    expect(() => evaluateExceptionRows([row], 'invalid')).toThrow();
    const source = { ...row };
    evaluateExceptionRows([source], '2026-11-08');
    expect(source).toEqual(row);
  });

  it('requires mounted table and a controlled state ref', async () => {
    expect(() => createTableActionHost(ref(null), { state: {} })).toThrow();
    const state = ref({ filters: {}, sorts: {}, rules: [] });
    const host = createTableActionHost(ref(null), { state });
    await expect(
      host.setState({ filters: { x: [1] }, sorts: {}, rules: [] }),
    ).rejects.toThrow('not mounted');
    expect(state.value.filters).toEqual({});
  });
});
