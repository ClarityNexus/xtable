import { nextTick } from 'vue';
import { shallowMount } from '@vue/test-utils';
import Pivot from '../../src/components/pivot.vue';
import { buildPivot } from '@claritynexus/plugin-pivot/internal/utils/pivot';
import { getPivotDimensions } from '@claritynexus/plugin-pivot/utils/pivot-row-meta';
import { testUiAdapter } from '@claritynexus/xtable/testing/helpers/stubs';

vi.mock('@claritynexus/xtable', () => ({ default: { template: '<div />' } }));
const { confirm } = testUiAdapter.MessageBox;

const mountExample = () =>
  shallowMount(Pivot, {
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        'ui-segmented': true,
        'ui-button': true,
        'ui-select-v2': true,
        'ui-input': true,
        'ui-input-number': true,
      },
    },
  });

describe('透视示例指定基准草稿', () => {
  it('非法数值源分组阻断应用与候选枚举，修正后恢复', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.draft.dimensionGroups = {
      region: { type: 'number', start: 0, end: 100, interval: 10 },
    };
    state.draft.rows = ['region', 'category'];
    state.draft.values[0].showAs = 'rowDifference';
    await nextTick();
    expect(state.valid).toBe(false);
    expect(state.draftValidation).toContain('数值分组');
    expect(state.rowGroups).toEqual([]);
    expect(state.baseItems(state.draft.values[0])).toEqual([]);
    state.draft.dimensionGroups = {};
    await nextTick();
    expect(state.valid).toBe(true);
    wrapper.unmount();
  });
  it.each(['numberGroups', 'namedGroups'])(
    '分组预设 %s 保留草稿、下钻键与基准候选',
    async (id) => {
      const wrapper = mountExample();
      const state = wrapper.vm;
      await state.selectView(id);
      await nextTick();
      expect(state.valid).toBe(true);
      const result = buildPivot(state.pivot, state.data, []);
      expect(
        result.rows.some((row) =>
          Object.values(getPivotDimensions(row) || {}).some((value) =>
            String(value).includes(id === 'numberGroups' ? '[' : '区域'),
          ),
        ),
      ).toBe(true);
      state.draft.values[0].showAs = 'rowDifference';
      state.draft.values[0].baseField = state.draft.rows[0];
      expect(
        state
          .baseItems(state.draft.values[0])
          .some((item) =>
            item.label.includes(id === 'numberGroups' ? '[' : '区域'),
          ),
      ).toBe(true);
      const field = state.draft.rows[0];
      const copy = state.copyConfig(state.draft);
      if (id === 'numberGroups') copy.dimensionGroups[field].interval = 1000;
      else copy.dimensionGroups[field].groups[0].values.pop();
      expect(copy.dimensionGroups).not.toEqual(state.draft.dimensionGroups);
      state.cancel();
      expect(state.draft.dimensionGroups).toEqual(state.pivot.dimensionGroups);
      wrapper.unmount();
    },
  );

  it('分组组件仅替换草稿且即时收起不覆盖分组编辑', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    await state.selectView('namedGroups');
    await nextTick();
    const child = wrapper.findComponent({ name: 'PivotGrouping' });
    const config = state.copyConfig(state.draft);
    config.dimensionGroups.region.groups[0].label = 'Pending group';
    child.vm.$emit('change', config);
    await nextTick();
    expect(state.draft.dimensionGroups.region.groups[0].label).toBe(
      'Pending group',
    );
    expect(state.pivot.dimensionGroups.region.groups[0].label).toBe('东南区域');
    state.draft.rowHierarchy = { collapsed: [] };
    state.onPivotChange({
      ...state.copyConfig(state.pivot),
      rowHierarchy: { collapsed: [['东南区域']] },
    });
    expect(state.draft.rowHierarchy.collapsed).toEqual([]);
    expect(state.draft.dimensionGroups.region.groups[0].label).toBe(
      'Pending group',
    );
    state.cancel();
    expect(state.draft.dimensionGroups.region.groups[0].label).toBe('东南区域');
    wrapper.unmount();
  });
  it('导出已应用结果且不改变草稿，等待期间阻止导出并报告失败', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const downloadCsv = vi.fn().mockResolvedValue(undefined);
    const downloadXlsx = vi
      .fn()
      .mockRejectedValue(new Error('export test error'));
    const print = vi.fn();
    state.tableRef = { downloadCsv, downloadXlsx, print };
    state.draft.values[0].label = 'unapplied';
    await state.exportResult('csv');
    expect(downloadCsv).toHaveBeenCalledWith({
      fileName: 'pivot-analysis',
      sheetName: 'Pivot',
    });
    expect(state.draft.values[0].label).toBe('unapplied');
    expect(state.dirty).toBe(true);
    state.onPivotState({ status: 'pending', generation: 2 });
    await state.exportResult('csv');
    expect(downloadCsv).toHaveBeenCalledTimes(1);
    state.onPivotState({ status: 'ready', generation: 2 });
    await state.exportResult('xlsx');
    expect(state.exportError).toBe('export test error');
    expect(state.exporting).toBe(false);
    await state.exportResult('print');
    expect(print).toHaveBeenCalledWith({ title: state.title });
    wrapper.unmount();
  });

  it('Worker 控件仅编辑草稿，状态驱动加载但不锁定新编辑，保存与撤销保留执行配置', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const workerSwitch = wrapper
      .findAllComponents({ name: 'SwitchRow' })
      .find((item) => item.props('label') === '启用聚合 Worker');
    workerSwitch.vm.$emit('update:model-value', true);
    await nextTick();
    wrapper
      .findComponent('[aria-label="聚合 Worker 行数阈值"]')
      .vm.$emit('update:model-value', 0);
    await nextTick();
    expect(state.draft.worker).toBe(true);
    expect(state.draft.workerThreshold).toBe(0);
    expect(state.pivot.worker).toBe(false);
    expect(state.valid).toBe(true);
    await state.apply();
    expect(state.pivot.worker).toBe(true);
    state.onPivotState({ status: 'pending', generation: 1 });
    await nextTick();
    expect(state.aggregating).toBe(true);
    expect(state.busy).toBe(false);
    state.draft.workerThreshold = 10;
    state.cancel();
    expect(state.draft.workerThreshold).toBe(0);
    state.onPivotState({
      status: 'fallback',
      generation: 1,
      reason: new Error('test fallback'),
    });
    await nextTick();
    expect(wrapper.text()).toContain('已降级主线程：test fallback');
    expect(state.aggregating).toBe(false);
    state.draft.workerThreshold = -1;
    expect(state.valid).toBe(false);
    wrapper.unmount();
  });
  it.each(['hiddenComparison', 'calendarComparison'])(
    '%s 预设有真实比较结果、轴交换与基准撤销隔离',
    async (id) => {
      const wrapper = mountExample();
      const state = wrapper.vm;
      await state.selectView(id);
      await nextTick();
      expect(state.valid).toBe(true);
      expect(state.dirty).toBe(false);
      const result = buildPivot(state.pivot, state.data, []);
      const flatten = (columns) =>
        columns.flatMap((column) =>
          column.children
            ? flatten(column.children)
            : column.pivot
              ? [column]
              : [],
        );
      const comparison = flatten(result.columns).filter((column) =>
        column.pivot.showAs?.includes('Difference'),
      );
      expect(
        comparison.some((column) =>
          result.rows.some((row) => Number.isFinite(row[column.prop])),
        ),
      ).toBe(true);
      const original = { ...state.pivot.values[1].baseItem };
      state.draft.values[1].baseItem =
        id === 'calendarComparison' ? { period: 'yearAgo' } : { value: 'Q2' };
      state.swapAxes();
      expect(state.valid).toBe(true);
      expect(state.draft.values[1].showAs).toBe('rowDifferencePercent');
      expect(state.pivot.values[1].baseItem).toEqual(original);
      state.cancel();
      expect(state.draft.values[1].baseItem).toEqual(original);
      expect(state.draft.values[1].baseItem).not.toBe(
        state.pivot.values[1].baseItem,
      );
      wrapper.unmount();
    },
  );

  it('日历与完整源基准控件切换、失效分组阻断，普通显示可保留配置', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    await state.selectView('calendarComparison');
    await nextTick();
    expect(wrapper.findComponent('[aria-label="指标 2 基准值"]').exists()).toBe(
      false,
    );
    expect(state.draft.values[1].baseItem).toEqual({ period: 'previous' });
    wrapper
      .findComponent('[aria-label="指标 2 比较基准"]')
      .vm.$emit('update:model-value', 'yearAgo');
    await nextTick();
    expect(state.draft.values[1].baseItem).toEqual({ period: 'yearAgo' });
    state.draft.dateGroups = {};
    expect(state.valid).toBe(false);
    state.cancel();
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 2 比较基准"]')
      .vm.$emit('update:model-value', 'fixed');
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 2 基准范围"]')
      .vm.$emit('update:model-value', 'source');
    await nextTick();
    expect(state.draft.values[1].baseScope).toBe('source');
    expect(state.valid).toBe(true);
    wrapper
      .findComponent('[aria-label="指标 2 显示方式"]')
      .vm.$emit('update:model-value', 'value');
    await nextTick();
    expect(state.valid).toBe(true);
    expect(state.draft.values[1].baseScope).toBe('source');
    state.cancel();
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 2 比较基准"]')
      .vm.$emit('update:model-value', 'previous');
    await nextTick();
    expect(state.draft.values[1].baseItem).toBe('previous');
    expect(state.draft.values[1].baseScope).toBeUndefined();
    wrapper.unmount();
  });

  it('保存视图事件仅载入草稿，应用保留名称格式与预算，撤销隔离嵌套筛选', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const original = state.pivot;
    const source = state.data;
    state.sourceSize = 10000;
    const config = {
      rows: ['region'],
      columns: ['quarter'],
      values: [
        {
          id: 'metric-900',
          field: 'amount',
          aggregate: 'sum',
          label: '共享销售额',
          format: '#,##0.0000',
        },
      ],
      filters: [{ field: 'region', operator: 'in', values: ['华东', '华南'] }],
      limits: { maxRows: 100 },
      dateGroups: {},
    };
    wrapper.findComponent({ name: 'PivotViews' }).vm.$emit('restore', config);
    await nextTick();
    expect(state.pivot).toBe(original);
    expect(state.data).toBe(source);
    expect(state.sourceSize).toBe(10000);
    expect(state.draft.totals).toBe(true);
    expect(state.draft.values[0].renderCell).toBeTypeOf('function');
    state.addMetric();
    expect(state.draft.values[1].id).toBe('metric-901');
    state.draft.values.pop();
    state.sourceSize = 96;
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    await state.apply();
    frame.mockRestore();
    expect(state.pivot.values[0].label).toBe('共享销售额');
    expect(state.pivot.values[0].format).toBe('#,##0.0000');
    expect(state.dirty).toBe(false);
    state.draft.filters[0].values.push('华北');
    state.draft.limits.maxRows = 1;
    expect(state.pivot.filters[0].values).toHaveLength(2);
    expect(state.pivot.limits.maxRows).toBe(100);
    state.cancel();
    expect(state.dirty).toBe(false);
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 1 显示方式"]')
      .vm.$emit('update:model-value', 'rowRankDescending');
    await nextTick();
    expect(state.draft.values[0].format).toBeUndefined();
    await state.apply();
    expect(state.pivot.values[0].format).toBe('0');
    wrapper.unmount();
  });

  it.each(['topRegions', 'topPrice'])(
    '%s 值分析预设、轴交换及撤销保持规则隔离',
    async (id) => {
      const wrapper = mountExample();
      const state = wrapper.vm;
      await state.selectView(id);
      expect(state.valid).toBe(true);
      expect(state.dirty).toBe(false);
      expect(
        buildPivot(state.pivot, state.data, []).rows.length,
      ).toBeGreaterThan(0);
      const rule = { ...state.pivot.axisAnalysis.rows };
      state.draft.axisAnalysis.rows.top = 1;
      expect(state.pivot.axisAnalysis.rows).toEqual(rule);
      state.swapAxes();
      expect(state.valid).toBe(true);
      expect(state.draft.axisAnalysis.columns.field).toBe(rule.field);
      expect(state.draft.axisAnalysis.columns.top).toBe(1);
      state.cancel();
      expect(state.draft.axisAnalysis.rows).toEqual(rule);
      expect(state.draft.axisAnalysis.rows).not.toBe(
        state.pivot.axisAnalysis.rows,
      );
      expect(state.dirty).toBe(false);
      wrapper.unmount();
    },
  );

  it('值分析控件事件、清空范围及互斥数量可应用，失效字段指标可见并阻断', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const switches = wrapper.findAllComponents({ name: 'SwitchRow' });
    switches
      .find((item) => item.props('label') === '启用行值分析')
      .vm.$emit('update:model-value', true);
    await nextTick();
    const rule = state.draft.axisAnalysis.rows;
    expect(rule.order).toBe('desc');
    wrapper
      .findComponent('[aria-label="rows 值分析保留方式"]')
      .vm.$emit('update:model-value', 'top');
    await nextTick();
    wrapper
      .findComponent('[aria-label="rows 值分析数量"]')
      .vm.$emit('update:model-value', null);
    await nextTick();
    expect(state.valid).toBe(false);
    wrapper
      .findComponent('[aria-label="rows 值分析数量"]')
      .vm.$emit('update:model-value', 2);
    wrapper
      .findComponent('[aria-label="rows 值分析 min"]')
      .vm.$emit('update:model-value', 0);
    wrapper
      .findComponent('[aria-label="rows 值分析 max"]')
      .vm.$emit('update:model-value', 500000);
    await nextTick();
    expect(rule.min).toBe(0);
    wrapper
      .findComponent('[aria-label="rows 值分析保留方式"]')
      .vm.$emit('update:model-value', 'bottom');
    wrapper
      .findComponent('[aria-label="rows 值分析顺序"]')
      .vm.$emit('update:model-value', 'source');
    wrapper
      .findComponent('[aria-label="rows 值分析 max"]')
      .vm.$emit('update:model-value', null);
    await nextTick();
    expect(rule.bottom).toBe(2);
    expect(Object.hasOwn(rule, 'top')).toBe(false);
    expect(Object.hasOwn(rule, 'order')).toBe(false);
    expect(Object.hasOwn(rule, 'max')).toBe(false);
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    await state.apply();
    frame.mockRestore();
    expect(state.pivot.axisAnalysis.rows.bottom).toBe(2);
    expect(state.dirty).toBe(false);
    state.draft.rows = ['category'];
    state.onAxisChange('rows');
    await nextTick();
    expect(state.valid).toBe(false);
    expect(state.axisAnalysisOptions('rows', 'field').at(-1).disabled).toBe(
      true,
    );
    await state.apply();
    expect(state.pivot.rows).toEqual(['region']);
    state.cancel();
    state.draft.values = [];
    expect(state.axisAnalysisOptions('rows', 'valueId').at(-1).disabled).toBe(
      true,
    );
    state.cancel();
    state.setAxisAnalysis('rows', false);
    expect(state.valid).toBe(true);
    expect(state.pivot.axisAnalysis.rows.bottom).toBe(2);
    wrapper.unmount();
  });

  it('计算指标名称、常量与引用切换事件可应用，空常量阻止提交且撤销恢复', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    await state.selectView('unitPrice');
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 3 名称"]')
      .vm.$emit('update:model-value', '调整单价');
    wrapper
      .findComponent('[aria-label="指标 3 操作数 2 类型"]')
      .vm.$emit('update:model-value', 'constant');
    await nextTick();
    expect(state.draft.values[2].formula.operands[1]).toEqual({ constant: 1 });
    wrapper
      .findComponent('[aria-label="指标 3 常量 2"]')
      .vm.$emit('update:model-value', null);
    await nextTick();
    expect(state.valid).toBe(false);
    await state.apply();
    expect(state.pivot.values[2].label).toBe('销售单价');
    wrapper
      .findComponent('[aria-label="指标 3 常量 2"]')
      .vm.$emit('update:model-value', -2.5);
    await nextTick();
    expect(state.valid).toBe(true);
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    await state.apply();
    frame.mockRestore();
    expect(state.pivot.values[2].label).toBe('调整单价');
    expect(state.pivot.values[2].format).toBe('#,##0.00');
    expect(state.pivot.values[2].formula.operands[1]).toEqual({
      constant: -2.5,
    });
    expect(state.dirty).toBe(false);
    wrapper
      .findComponent('[aria-label="指标 3 操作数 2 类型"]')
      .vm.$emit('update:model-value', 'valueId');
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 3 操作数 2"]')
      .vm.$emit('update:model-value', 'units');
    await nextTick();
    expect(state.draft.values[2].formula.operands[1]).toEqual({
      valueId: 'units',
    });
    state.cancel();
    expect(state.draft.values[2].formula.operands[1]).toEqual({
      constant: -2.5,
    });
    wrapper.unmount();
  });
  it('销售单价预设及公式编辑应用、删除依赖校验、撤销保持嵌套隔离', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    await state.selectView('unitPrice');
    expect(state.valid).toBe(true);
    expect(state.dirty).toBe(false);
    const formula = state.draft.values[2].formula;
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 3 运算"]')
      .vm.$emit('update:model-value', 'subtract');
    await nextTick();
    expect(formula.operator).toBe('subtract');
    expect(state.pivot.values[2].formula.operator).toBe('divide');
    formula.operands[0].valueId = 'units';
    expect(state.pivot.values[2].formula.operands[0].valueId).toBe('sales');
    state.cancel();
    expect(state.dirty).toBe(false);
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    await state.apply();
    frame.mockRestore();
    const result = buildPivot(state.pivot, state.data, []);
    const columns = result.columns.flatMap(
      (column) => column.children || [column],
    );
    const price = columns.find(
      (column) =>
        column.pivot?.valueId === 'unit-price' &&
        column.pivot.dimensions.quarter === 'Q1',
    );
    const details = state.data.filter(
      (row) =>
        row.region === result.rows[0].region &&
        row.category === result.rows[0].category &&
        row.quarter === 'Q1',
    );
    expect(result.rows[0][price.prop]).toBe(
      details.reduce((sum, row) => sum + row.amount, 0) /
        details.reduce((sum, row) => sum + row.quantity, 0),
    );
    state.draft.values.splice(0, 1);
    await nextTick();
    expect(state.valid).toBe(false);
    expect(state.draftValidation).toContain('formula');
    expect(
      state
        .formulaMetrics(state.draft.values.at(-1))
        .find((item) => item.value === 'sales')?.disabled,
    ).toBe(true);
    state.cancel();
    expect(state.valid).toBe(true);
    state.metricField = '$calculated';
    state.addMetric();
    expect(state.draft.values.at(-1).formula.operands[0]).toEqual({
      valueId: 'sales',
    });
    expect(state.valid).toBe(true);
    wrapper.unmount();
  });
  it('分析字段事件、无效轴校验与修复不覆盖已选基准或已应用结果', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const value = state.draft.values[0];
    state.draft.rows = ['region', 'category'];
    value.showAs = 'rowDifference';
    value.baseItem = { value: '华东' };
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 1 分析字段"]')
      .vm.$emit('update:model-value', 'region');
    await nextTick();
    expect(value.baseField).toBe('region');
    expect(
      state.baseItems(value).map((item) => JSON.parse(item.value)[0]),
    ).toEqual(['华东', '华南', '华北']);
    state.draft.rows = ['category'];
    state.onAxisChange('rows');
    await nextTick();
    expect(state.valid).toBe(false);
    expect(state.draftValidation).toContain('baseField');
    expect(state.baseItems(value)).toEqual([]);
    await state.apply();
    expect(state.pivot.values[0].showAs).toBe('value');
    expect(value.baseItem).toEqual({ value: '华东' });
    wrapper
      .findComponent('[aria-label="指标 1 分析字段"]')
      .vm.$emit('update:model-value', '');
    await nextTick();
    expect(Object.hasOwn(value, 'baseField')).toBe(false);
    expect(state.valid).toBe(true);
    state.cancel();
    expect(state.dirty).toBe(false);
    wrapper.unmount();
  });

  it('显式字段候选尊重实际前缀深度，模式切换的错轴字段保留并提示', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const value = state.draft.values[0];
    state.draft.rows = ['region', 'category'];
    value.showAs = 'rowDifference';
    value.baseField = 'category';
    value.baseItem = { value: '空调' };
    state.setRowHierarchy(true);
    state.draft.rowHierarchy.depth = 1;
    expect(state.baseItems(value)).toEqual([]);
    expect(state.valid).toBe(true);
    state.draft.rowHierarchy.depth = 2;
    state.draft.rowHierarchy.collapsed = [['华东']];
    expect(
      state.baseItems(value).map((item) => JSON.parse(item.value)[0]),
    ).toEqual(['空调', '冰箱']);
    for (const mode of [
      'rowRankDescending',
      'rowRunningTotal',
      'rowDifference',
    ]) {
      value.showAs = mode;
      await nextTick();
      expect(wrapper.find('[aria-label="指标 1 分析字段"]').exists()).toBe(
        true,
      );
      expect(state.valid).toBe(true);
    }
    value.showAs = 'columnRunningTotal';
    await nextTick();
    expect(state.valid).toBe(false);
    expect(value.baseField).toBe('category');
    expect(value.baseItem).toEqual({ value: '空调' });
    expect(state.analysisFields(value).at(-1).disabled).toBe(true);
    wrapper.unmount();
  });

  it.each(['ranking', 'running', 'comparison'])(
    '%s 预设包含原值和分析值，交换分析轴可计算且草稿隔离',
    async (id) => {
      const wrapper = mountExample();
      const state = wrapper.vm;
      await state.selectView(id);
      expect(state.view).toBe(id);
      expect(state.dirty).toBe(false);
      expect(state.pivot.values[0].showAs).toBe('value');
      expect(state.pivot.values.length).toBe(id === 'running' ? 3 : 2);
      const before = buildPivot(state.pivot, state.data, []);
      expect(before.rows.length).toBeGreaterThan(0);
      const mode = state.draft.values[1].showAs;
      state.swapAxes();
      expect(state.valid).toBe(true);
      expect(state.draft.values[1].showAs).not.toBe(mode);
      expect(state.pivot.values[1].showAs).toBe(mode);
      expect(
        buildPivot(state.draft, state.data, []).rows.length,
      ).toBeGreaterThan(0);
      state.cancel();
      expect(state.draft.values[1].showAs).toBe(mode);
      wrapper.unmount();
    },
  );

  it('分析预设切换确认取消保留未应用编辑，确认后整体替换', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.draft.values[0].aggregate = 'avg';
    confirm.mockRejectedValueOnce(new Error('cancel'));
    await state.selectView('ranking');
    expect(state.view).toBe('region');
    expect(state.draft.values[0].aggregate).toBe('avg');
    confirm.mockResolvedValueOnce();
    await state.selectView('comparison');
    expect(state.view).toBe('comparison');
    expect(state.pivot.values[1].baseItem).toEqual({ value: 'Q1' });
    expect(state.dirty).toBe(false);
    wrapper.unmount();
  });
  it('实际选择事件保留类型，应用后计算并恢复独立草稿，轴交换不覆盖基准', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.draft.values[0].showAs = 'columnDifferencePercent';
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 1 比较基准"]')
      .vm.$emit('update:model-value', 'fixed');
    await nextTick();
    wrapper
      .findComponent('[aria-label="指标 1 基准值"]')
      .vm.$emit('update:model-value', '["Q2"]');
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    await state.apply();
    frame.mockRestore();
    expect(state.pivot.values[0].baseItem).toEqual({ value: 'Q2' });
    expect(state.dirty).toBe(false);
    const result = buildPivot(state.pivot, state.data, []);
    const column = result.columns.find(
      (item) => item.pivot?.dimensions.quarter === 'Q2',
    );
    expect(result.rows[0][column.prop]).toBe(0);
    state.draft.values[0].baseItem.value = 'Q3';
    state.swapAxes();
    expect(state.draft.values[0].baseItem.value).toBe('Q3');
    expect(state.pivot.values[0].baseItem.value).toBe('Q2');
    state.cancel();
    expect(state.draft.values[0].baseItem.value).toBe('Q2');
    wrapper.unmount();
  });

  it('指定基准条件显示，应用前不重算，撤销与嵌套编辑隔离', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const value = state.draft.values[0];
    expect(wrapper.find('[aria-label="指标 1 比较基准"]').exists()).toBe(false);
    value.showAs = 'columnDifference';
    state.setBaseMode(value, 'fixed');
    await nextTick();
    expect(value.baseItem).toEqual({ value: 'Q1' });
    expect(wrapper.find('[aria-label="指标 1 基准值"]').exists()).toBe(true);
    expect(state.pivot.values[0].showAs).toBe('value');
    expect(state.dirty).toBe(true);
    state.cancel();
    expect(state.dirty).toBe(false);
    state.appliedConfig.values[0].baseItem = { value: 'Q1' };
    state.cancel();
    state.draft.values[0].baseItem.value = 'Q2';
    expect(state.appliedConfig.values[0].baseItem.value).toBe('Q1');
    expect(state.copyConfig(state.draft).values[0].baseItem).not.toBe(
      state.draft.values[0].baseItem,
    );
    wrapper.unmount();
  });

  it('类型与关键字隔离，筛选后保留已选基准且不生成隐藏基准', () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.data = [null, false, 1, '1', 'previous', 'next'].map((quarter) => ({
      quarter,
      amount: 10,
      region: 'A',
    }));
    const value = state.draft.values[0];
    value.showAs = 'columnDifference';
    expect(state.baseItems(value).map((item) => item.value)).toEqual(
      [null, false, 1, '1', 'previous', 'next'].map((part) =>
        JSON.stringify([part]),
      ),
    );
    value.baseItem = { value: 1 };
    state.draft.filters = [{ field: 'quarter', value: '1' }];
    expect(state.baseItems(value).map((item) => item.value)).toEqual(['["1"]']);
    expect(value.baseItem).toEqual({ value: 1 });
    const result = buildPivot(state.draft, state.data, []);
    expect(result.rows[0][result.columns[1].prop]).toBe(null);
    wrapper.unmount();
  });

  it('候选遵循日期、排序、可见深度、父组小计与收起，切换模式保留类型', () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const value = state.draft.values[0];
    value.showAs = 'rowDifference';
    state.draft.rows = ['region', 'category'];
    state.draft.rowHierarchy = { depth: 1 };
    state.draft.sort.rows = 'desc';
    expect(
      state.baseItems(value).map((item) => JSON.parse(item.value)[0]),
    ).toEqual(['华南', '华北', '华东']);
    state.draft.rowHierarchy = {
      tree: true,
      subtotals: true,
      collapsed: [['华东']],
    };
    expect(
      state.baseItems(value).map((item) => JSON.parse(item.value)[0]),
    ).toContain('华东');
    expect(
      state.baseItems(value).map((item) => JSON.parse(item.value)[0]),
    ).toContain('空调');
    state.draft.rows = ['date'];
    state.draft.rowHierarchy = null;
    state.setBaseMode(value, 'fixed');
    expect(value.baseItem).toEqual({ value: '2026-12' });
    state.setBaseMode(value, 'next');
    expect(value.baseItem).toBe('next');
    wrapper.unmount();
  });
});
