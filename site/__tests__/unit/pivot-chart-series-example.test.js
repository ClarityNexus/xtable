import { nextTick } from 'vue';
import { shallowMount } from '@vue/test-utils';
import { buildPivot } from '@claritynexus/plugin-pivot/internal/utils/pivot';
import { buildPivotChartSeries } from '@claritynexus/plugin-pivot/internal/utils/pivot-chart-series';
import { isPivotTotal } from '@claritynexus/plugin-pivot/utils/pivot-row-meta';
import PivotChart from '@claritynexus/plugin-pivot/internal/components/pivot-chart';
import Pivot from '../../src/components/pivot.vue';
import { flush } from '@claritynexus/xtable/testing/helpers/async';

describe('Pivot multi-series chart example', () => {
  const wrappers = [];
  afterEach(() => wrappers.splice(0).forEach((wrapper) => wrapper.unmount()));

  it('uses public chart in the example without applying drafts, retaining choices across result refresh', async () => {
    let snapshot;
    const getPivotChartSeries = vi.fn((options) =>
      buildPivotChartSeries({ ...snapshot, ...options }),
    );
    const wrapper = shallowMount(Pivot, {
      global: {
        renderStubDefaultSlot: true,
        stubs: {
          Layout: { template: '<div><slot name="table" /><slot /></div>' },
          ClarityXTable: {
            setup(_, { expose }) {
              expose({ getPivotChartSeries });
            },
            template: '<div />',
          },
          'ui-select-v2': true,
          'ui-segmented': true,
          'ui-button': true,
          'ui-input': true,
          'ui-input-number': true,
        },
      },
    });
    wrappers.push(wrapper);
    const state = wrapper.vm;
    snapshot = buildPivot(state.pivot, state.data, []);
    state.draft.values[0].label = 'Pending draft';
    const accepted = state.pivot;
    state.chartMultiple = true;
    state.chartEnabled = true;
    await flush();
    await state.refreshChart();
    await nextTick();
    expect(
      wrapper.findComponent(PivotChart).props('data').series,
    ).toBeDefined();
    expect(state.chartData.series.length).toBeGreaterThan(0);
    state.chartValueIds = [state.chartData.series[0].valueId];
    await nextTick();
    await flush();
    const original = state.chartData.categories;
    snapshot = {
      ...snapshot,
      rows: snapshot.rows
        .filter((row) => !isPivotTotal(row))
        .reverse()
        .slice(0, 2),
    };
    state.onDataChange(snapshot.rows);
    await flush();
    expect(state.chartData.categories).toEqual(
      original.slice().reverse().slice(0, 2),
    );
    expect(state.pivot).toBe(accepted);
    expect(state.draft.values[0].label).toBe('Pending draft');
    expect(state.chartValueIds).toHaveLength(1);
    state.onPivotState({ status: 'pending', generation: 2 });
    await flush();
    expect(state.chartData).toBeNull();
  });
});
