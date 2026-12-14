import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  createScene,
  createExceptionViewPlan,
  createPivotQuestionConfig,
} from '@claritynexus/manufacturing-scenes';
import { createTableActionRuntime } from '@claritynexus/shared';
import { describeConfigurationDiff } from '../../src/scenes/configuration-diff';
import ConfigurationDiff from '../../src/scenes/configuration-diff.vue';

describe('business-readable configuration preview', () => {
  it('describes filter additions, clearing and sorting without mutation', () => {
    const diff = [
      {
        field: 'filters',
        before: { status: ['待审核'] },
        after: { material: ['电机'] },
      },
      {
        field: 'sorts',
        before: { material: 'ascending' },
        after: { material: 'descending' },
      },
    ];
    const snapshot = JSON.stringify(diff);
    const result = describeConfigurationDiff(diff, [
      { prop: 'status', label: '状态' },
      { prop: 'material', label: '物料' },
    ]);
    expect(result[0].items).toEqual([
      {
        name: '状态',
        before: '属于：待审核',
        after: '不限（无筛选）',
        changed: true,
      },
      {
        name: '物料',
        before: '不限（无筛选）',
        after: '属于：电机',
        changed: true,
      },
    ]);
    expect(result[1].items[0]).toMatchObject({ before: '升序', after: '降序' });
    expect(JSON.stringify(diff)).toBe(snapshot);
  });

  it('describes actual rule removal, addition and changed thresholds/styles', () => {
    const scene = createScene('exception-board');
    const previous = scene.rules;
    const next = [
      { ...previous[0], value: 10, style: { color: '#000000' } },
      {
        id: 'new',
        title: '新规则',
        field: 'shortageQty',
        op: 'gte',
        value: 20,
      },
    ];
    const result = describeConfigurationDiff(
      [{ field: 'rules', before: previous, after: next }],
      scene.columns,
    )[0];
    expect(result.items[0].after).toContain('欠料数量 大于 10');
    expect(result.items[0].after).toContain('文字颜色 #000000');
    expect(result.items[1].after).toBe('未启用');
    expect(result.items.at(-1)).toMatchObject({
      name: '新规则',
      before: '未启用',
    });
  });

  it('keeps unchanged pivot context visible without claiming computed results', () => {
    const scene = createScene('pivot-ask');
    const result = describeConfigurationDiff(
      [
        {
          field: 'pivot',
          before: scene.pivot,
          after: createPivotQuestionConfig(scene.questions[1]),
        },
      ],
      scene.columns,
    )[0];
    expect(result.items[0]).toEqual({
      name: '行维度',
      before: '仓库',
      after: '物料',
      changed: true,
    });
    expect(result.items.find((item) => item.name === '明细口径')).toMatchObject(
      { after: '状态 等于 已过账', changed: false },
    );
    expect(
      result.items.find((item) => item.name === '汇总指标').after,
    ).toContain('出库金额（元）：求和');
    expect(
      result.items.find((item) => item.name === '输出上限').after,
    ).toContain('100 行 / 24 列 / 2400 单元格');
    expect(JSON.stringify(result)).not.toContain('6200');
  });

  it('preserves runtime preview identity through presentation and rollback', async () => {
    const scene = createScene('exception-board');
    let state = { filters: {}, sorts: {}, rules: scene.rules };
    const original = JSON.stringify(state);
    const runtime = createTableActionRuntime({
      getState: () => state,
      setState: (value) => {
        state = value;
      },
    });
    const token = runtime.preview(createExceptionViewPlan(scene, 'shortage'));
    describeConfigurationDiff(token.diff, scene.columns);
    expect(JSON.stringify(state)).toBe(original);
    const receipt = await runtime.apply(token, { confirmed: true });
    expect(state.sorts).toEqual({ shortageQty: 'descending' });
    await runtime.rollback(receipt);
    expect(JSON.stringify(state)).toBe(original);
  });

  it('describes pivot sets, inclusive bounds and default equality without mutation', () => {
    const scene = createScene('pivot-ask');
    const before = {
      ...scene.pivot,
      filters: [
        { field: 'status', value: '已过账' },
        { field: 'warehouse', operator: 'in', values: ['华东仓', '华南仓'] },
        { field: 'quantity', operator: 'between', value: 0, value2: 10 },
      ],
    };
    const after = {
      ...before,
      filters: [
        { field: 'warehouse', operator: 'in', values: [] },
        { field: 'quantity', operator: 'notBetween', value: 0, value2: 20 },
        { field: 'material', operator: 'contains', value: '电机' },
      ],
    };
    const diff = [{ field: 'pivot', before, after }];
    const snapshot = JSON.stringify(diff);
    const item = describeConfigurationDiff(diff, scene.columns)[0].items.find(
      (entry) => entry.name === '明细口径',
    );
    expect(item.before).toContain('状态 等于 已过账');
    expect(item.before).toContain('仓库 属于 华东仓、华南仓');
    expect(item.before).toContain('0 至 10');
    expect(item.after).toContain('空集合（不匹配任何明细）');
    expect(item.after).toContain('不在区间（含端点） 0 至 20');
    expect(item.after).toContain('物料 包含 电机');
    expect(item.changed).toBe(true);
    expect(JSON.stringify(diff)).toBe(snapshot);
  });

  it('shows set membership and upper-bound-only changes as changed', async () => {
    const scene = createScene('pivot-ask');
    let state = {
      pivot: {
        ...scene.pivot,
        filters: [
          { field: 'warehouse', operator: 'in', values: ['华东仓'] },
          { field: 'quantity', operator: 'between', value: 0, value2: 10 },
        ],
      },
    };
    const original = JSON.stringify(state);
    for (const [index, patch] of [
      [0, { values: ['华南仓'] }],
      [1, { value2: 20 }],
    ]) {
      const after = {
        ...state.pivot,
        filters: state.pivot.filters.map((filter, position) =>
          position === index ? { ...filter, ...patch } : filter,
        ),
      };
      const item = describeConfigurationDiff(
        [{ field: 'pivot', before: state.pivot, after }],
        scene.columns,
      )[0].items.find((entry) => entry.name === '明细口径');
      expect(item.changed).toBe(true);
    }
    const runtime = createTableActionRuntime({
      getState: () => state,
      setState: (value) => {
        state = value;
      },
    });
    const token = runtime.preview({
      id: 'complex-filter-preview',
      source: 'user',
      intent: '检查口径差异',
      confidence: 1,
      actions: [
        {
          type: 'setPivot',
          pivot: {
            ...state.pivot,
            filters: [
              { field: 'warehouse', operator: 'in', values: ['华南仓'] },
              { field: 'quantity', operator: 'between', value: 0, value2: 20 },
            ],
          },
        },
      ],
    });
    const item = describeConfigurationDiff(
      token.diff,
      scene.columns,
    )[0].items.find((entry) => entry.name === '明细口径');
    expect(item).toMatchObject({ changed: true });
    expect(item.before).toContain('华东仓');
    expect(item.after).toContain('华南仓');
    expect(item.before).toContain('0 至 10');
    expect(item.after).toContain('0 至 20');
    expect(JSON.stringify(state)).toBe(original);
    const receipt = await runtime.apply(token, { confirmed: true });
    expect(state.pivot.filters[1].value2).toBe(20);
    await runtime.rollback(receipt);
    expect(JSON.stringify(state)).toBe(original);
  });

  it('marks unhandled pivot operators explicitly instead of guessing date ranges', () => {
    const scene = createScene('pivot-ask');
    for (const operator of ['thisWeek', 'futureOperator', 'toString']) {
      const item = describeConfigurationDiff([
        {
          field: 'pivot',
          before: null,
          after: {
            ...scene.pivot,
            filters: [{ field: 'month', operator }],
          },
        },
      ])[0].items.find((entry) => entry.name === '明细口径');
      expect(item.after).toContain('未提供筛选解释');
      expect(item.after).toContain(operator);
      expect(item.after).not.toContain('undefined');
    }
  });

  it('renders complex pivot operands as escaped text with raw details closed', async () => {
    const scene = createScene('pivot-ask');
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(ConfigurationDiff, {
            columns: scene.columns,
            diff: [
              {
                field: 'pivot',
                before: scene.pivot,
                after: {
                  ...scene.pivot,
                  filters: [
                    {
                      field: 'warehouse',
                      operator: 'in',
                      values: ['<script>'],
                    },
                    {
                      field: 'quantity',
                      operator: 'between',
                      value: 0,
                      value2: 20,
                    },
                  ],
                },
              },
            ],
          }),
      }),
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    expect(container.textContent).toContain('仓库 属于 <script>');
    expect(container.textContent).toContain('0 至 20');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('details').open).toBe(false);
  });

  it('describes added month columns, disabled pivot and unknown fields explicitly', () => {
    const scene = createScene('pivot-ask');
    const month = createPivotQuestionConfig(scene.questions[2]);
    const result = describeConfigurationDiff(
      [{ field: 'pivot', before: scene.pivot, after: month }],
      scene.columns,
    )[0];
    expect(result.items[1]).toMatchObject({
      before: '无列维度',
      after: '月份',
      changed: true,
    });
    const disabled = describeConfigurationDiff(
      [{ field: 'pivot', before: month, after: null }],
      scene.columns,
    )[0];
    expect(disabled.items.every((item) => item.after === '未启用')).toBe(true);
    const unknown = describeConfigurationDiff([
      { field: 'filters', before: {}, after: { unknown: ['opaque'] } },
    ]);
    expect(unknown[0].items[0].name).toBe('unknown');
  });

  it('renders accessible no-op state and escapes unknown raw values', async () => {
    const render = (diff) =>
      renderToString(
        createSSRApp({
          render: () =>
            h(ConfigurationDiff, { diff, columns: [], label: '测试配置差异' }),
        }),
      );
    const empty = await render([]);
    expect(empty).toContain('aria-label="测试配置差异"');
    expect(empty).toContain('配置无变化');
    expect(empty).not.toContain('<details');
    const unknown = await render([
      { field: 'future', before: null, after: '<script>alert(1)</script>' },
    ]);
    expect(unknown).toContain('未提供业务解释');
    const container = document.createElement('div');
    container.innerHTML = unknown;
    expect(container.querySelector('summary').textContent).toBe(
      '查看完整原始配置差异',
    );
    expect(container.querySelector('details').open).toBe(false);
    expect(container.querySelector('script')).toBeNull();
    expect(unknown).not.toContain('<script>');
  });
});
