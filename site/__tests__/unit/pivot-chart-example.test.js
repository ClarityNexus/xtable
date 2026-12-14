import { toRaw, nextTick } from 'vue';
import { mount, shallowMount } from '@vue/test-utils';
import PivotChart from '../../src/components/pivot-chart.vue';
import Pivot from '../../src/components/pivot.vue';
import { buildPivot } from '@claritynexus/plugin-pivot/internal/utils/pivot';
import { buildPivotChartData } from '@claritynexus/plugin-pivot/internal/utils/pivot-chart';
import {
  serializePivotReport,
  deserializePivotReport,
} from '@claritynexus/plugin-pivot';
import { isPivotTotal } from '@claritynexus/plugin-pivot/utils/pivot-row-meta';

vi.mock('@claritynexus/xtable', () => ({
  ClarityXTable: { template: '<div />' },
}));

const settle = async () => {
  await nextTick();
  await nextTick();
  await nextTick();
};
const makeChart = (values, format) => {
  const column = { prop: 'amount', label: 'Amount', format };
  return {
    column,
    total: values.length,
    truncated: false,
    points: values.map((value, index) => ({
      key: String(index),
      label: `Group ${index}`,
      value,
      row: { amount: value },
      column,
    })),
  };
};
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

describe('Pivot signed chart presentation', () => {
  it('positions positive, negative and zero bars around a shared zero baseline', () => {
    const wrapper = mount(PivotChart, {
      props: { data: makeChart([-20, 10, 0]) },
    });
    const bars = wrapper.findAll('.pivot-chart-bar');
    expect(bars.map((bar) => bar.element.style.width)).toEqual([
      '50%',
      '25%',
      '0%',
    ]);
    expect(bars.map((bar) => bar.element.style.left)).toEqual([
      '0%',
      '50%',
      '50%',
    ]);
    expect(bars[0].classes()).toContain('is-negative');
    expect(
      wrapper
        .findAll('button')
        .every((button) => button.attributes('type') === 'button'),
    ).toBe(true);
    wrapper.unmount();
  });

  it('keeps extreme finite values within the track without overflow', () => {
    const wrapper = mount(PivotChart, {
      props: { data: makeChart([-Number.MAX_VALUE, Number.MAX_VALUE, 0]) },
    });
    expect(
      wrapper.findAll('.pivot-chart-bar').map((bar) => bar.element.style.width),
    ).toEqual(['50%', '50%', '0%']);
    wrapper.unmount();
  });

  it('formats visible and accessible values and emits original drilldown references', async () => {
    const data = makeChart([0.125], 'percent');
    const wrapper = mount(PivotChart, { props: { data } });
    const button = wrapper.find('button');
    expect(button.text()).toContain('12.50%');
    expect(button.attributes('aria-label')).toContain('Group 0，12.50%');
    await button.trigger('click');
    const point = wrapper.emitted('drilldown')[0][0];
    expect(toRaw(point.row)).toBe(data.points[0].row);
    expect(toRaw(point.column)).toBe(data.column);
    expect(point.event.type).toBe('click');
    await wrapper.setProps({ disabled: true });
    expect(button.attributes('disabled')).toBeDefined();
    expect(wrapper.find('section').attributes('aria-busy')).toBe('true');
    wrapper.unmount();
  });

  it('reports empty, pending and bounded result states without stale bars', async () => {
    const wrapper = mount(PivotChart);
    expect(wrapper.text()).toContain('没有可绘制');
    await wrapper.setProps({
      data: makeChart([1]),
      message: '后台聚合中',
      disabled: true,
    });
    expect(wrapper.text()).toContain('后台聚合中');
    expect(wrapper.find('button').exists()).toBe(false);
    await wrapper.setProps({
      data: { ...makeChart([1, 2]), total: 120, truncated: true },
      message: '',
      disabled: false,
    });
    expect(wrapper.text()).toContain('2 / 120');
    wrapper.unmount();
  });
});

describe('Pivot chart example wiring', () => {
  it('initializes a JSON-safe report without an absent column order and preserves explicit order', () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const options = {
      name: 'Analysis',
      source: 'sales-demo',
      fields: state.columns.map((column) => column.prop),
    };
    expect(state.reportState).not.toHaveProperty('columnOrder');
    expect(
      deserializePivotReport(
        serializePivotReport(state.reportState, options),
        options,
      ).state.slicers,
    ).toEqual(state.reportSlicers);
    state.reportColumnOrder = ['region'];
    expect(
      deserializePivotReport(
        serializePivotReport(state.reportState, options),
        options,
      ).state.columnOrder,
    ).toEqual(['region']);
    wrapper.unmount();
  });

  it('is opt-in, refreshes changed results and never applies the draft', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    let result = buildPivot(state.pivot, state.data, []);
    const getPivotChartData = vi.fn((options) =>
      buildPivotChartData({ ...result, ...options }),
    );
    state.tableRef = { getPivotChartData };
    expect(state.chartEnabled).toBe(false);
    expect(wrapper.findComponent(PivotChart).exists()).toBe(false);
    state.draft.values[0].label = 'unapplied';
    const applied = state.pivot;
    state.chartEnabled = true;
    await settle();
    expect(state.chartData.points.length).toBeGreaterThan(0);
    expect(state.chartData.points.map((point) => point.row)).toEqual(
      result.rows.filter((row) => !isPivotTotal(row)),
    );
    const original = state.chartData.points.map((point) => point.key);
    result = {
      ...result,
      rows: result.rows
        .filter((row) => !isPivotTotal(row))
        .reverse()
        .slice(0, 2),
    };
    state.onDataChange(result.rows);
    await settle();
    expect(state.chartData.points.map((point) => point.key)).toEqual(
      original.reverse().slice(0, 2),
    );
    expect(state.pivot).toBe(applied);
    expect(state.draft.values[0].label).toBe('unapplied');
    expect(state.dirty).toBe(true);
    wrapper.unmount();
  });

  it('selects metrics and column groups through controls without draft changes', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const result = buildPivot(
      {
        rows: ['region'],
        columns: ['quarter'],
        values: [
          { id: 'amount', field: 'amount' },
          { id: 'count', field: 'amount', aggregate: 'count' },
        ],
      },
      state.data,
      [],
    );
    const getPivotChartData = vi.fn((options) =>
      buildPivotChartData({ ...result, ...options }),
    );
    state.tableRef = { getPivotChartData };
    state.chartEnabled = true;
    await settle();
    wrapper
      .findComponent('[aria-label="图表指标"]')
      .vm.$emit('update:model-value', 'count');
    await settle();
    expect(state.chartData.valueId).toBe('count');
    const choice = state.chartColumns.at(-1).value;
    wrapper
      .findComponent('[aria-label="图表列分组"]')
      .vm.$emit('update:model-value', choice);
    await settle();
    expect(state.chartData.column.prop).toBe(choice);
    expect(getPivotChartData).toHaveBeenLastCalledWith({
      valueId: 'count',
      columnProp: choice,
      maxPoints: 100,
    });
    expect(state.dirty).toBe(false);
    wrapper.unmount();
  });

  it('clears pending or failed snapshots and resumes only accepted results', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const result = buildPivot(state.pivot, state.data, []);
    const getPivotChartData = vi.fn((options) =>
      buildPivotChartData({ ...result, ...options }),
    );
    state.tableRef = { getPivotChartData };
    state.chartEnabled = true;
    await settle();
    state.onPivotState({ status: 'pending', generation: 2 });
    await settle();
    expect(state.chartData).toBeNull();
    const calls = getPivotChartData.mock.calls.length;
    state.onDataChange([]);
    await settle();
    expect(getPivotChartData).toHaveBeenCalledTimes(calls);
    state.onPivotState({ status: 'ready', generation: 2 });
    await settle();
    expect(state.chartData.points.length).toBeGreaterThan(0);
    state.errorMessage = 'calculation failed';
    await settle();
    expect(state.chartData).toBeNull();
    state.errorMessage = '';
    state.pivot = null;
    await settle();
    expect(state.chartData).toBeNull();
    wrapper.unmount();
  });

  it('reuses the detail dialog and blocks drilldown while aggregating', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    const data = makeChart([12]);
    const getPivotDrilldown = vi.fn(() => [{ id: 'detail' }]);
    const showModal = vi.fn();
    state.tableRef = { getPivotDrilldown };
    state.drillDialog = { showModal };
    state.chartData = data;
    const point = {
      ...data.points[0],
      event: { currentTarget: document.createElement('button') },
    };
    state.onChartDrilldown(point);
    await settle();
    expect(getPivotDrilldown).toHaveBeenCalledWith(point.row, point.column);
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(state.drillRows).toEqual([{ id: 'detail' }]);
    state.onPivotState({ status: 'pending', generation: 2 });
    state.onChartDrilldown(point);
    expect(getPivotDrilldown).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
