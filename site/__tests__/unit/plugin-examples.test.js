import { nextTick, h } from 'vue';
import { shallowMount } from '@vue/test-utils';
import FormatExample from '../../src/components/format.vue';
import SparklineExample from '../../src/components/sparkline.vue';
import MasterDetailExample from '../../src/components/master-detail.vue';
import { MasterDetailPlugin } from '@claritynexus/plugin-master-detail';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { SparklinePlugin } from '@claritynexus/plugin-sparkline';
import {
  mountTable,
  autoCleanupDom,
} from '@claritynexus/xtable/testing/helpers/mount-table';
import { flush } from '@claritynexus/xtable/testing/helpers/async';

vi.mock('../../src/hooks/site-key', () => ({
  useSiteContext: () => ({
    displayData: [
      {
        id: 1,
        name: 'A',
        salesQty: 10,
        rating: 1,
        marketShare: 5,
        inventoryTotal: 20,
      },
      {
        id: 2,
        name: 'B',
        salesQty: 20,
        rating: 5,
        marketShare: 15,
        inventoryTotal: 40,
      },
    ],
  }),
}));

const mountExample = (component) =>
  shallowMount(component, {
    global: {
      components: {
        'ui-select-v2': { render: () => h('div') },
        'ui-input-number': { render: () => h('div') },
        'ui-input': { render: () => h('input') },
        'ui-button': { render: () => h('button') },
      },
      stubs: {
        Layout: { render: () => h('div') },
      },
    },
  });

describe('plugin site controls', () => {
  autoCleanupDom();

  it('keeps format drafts, presets and clear synchronized and renders rating decorations', async () => {
    const example = mountExample(FormatExample);
    const state = example.vm;
    expect(state.columns.every((column) => !column.render)).toBe(true);
    state.targetColumn = 'rating';
    state.colorScaleEnabled = false;
    state.dataBarEnabled = true;
    state.iconSetEnabled = true;
    state.iconSetType = 'circles';
    await nextTick();
    expect(state.hasPendingChanges).toBe(true);
    state.applyFormat();
    const table = mountTable({
      plugins: [ConditionalFormatPlugin],
      data: state.pg.displayData,
      columns: state.columns,
      cellRules: state.appliedRules,
    });
    await flush();
    expect(table.findAll('.clarity-xtable--data-bar')).toHaveLength(2);
    expect(table.find('td[data-v-col-key="rating"]').text()).toContain('○');
    expect(table.findAll('td[data-v-col-key="rating"]')[1].text()).toContain(
      '●',
    );
    state.applyPresetLow();
    await nextTick();
    expect(state.colorScheme).toBe('redYellowGreen');
    expect(state.dataBarEnabled).toBe(false);
    expect(state.hasPendingChanges).toBe(false);
    state.applyPresetBar();
    await nextTick();
    expect(state.dataBarColor).toBe('#67c23a');
    expect(state.colorScaleEnabled).toBe(false);
    expect(state.hasPendingChanges).toBe(false);
    state.clearFormat();
    await nextTick();
    expect(state.appliedRules).toEqual([]);
    expect(state.hasPendingChanges).toBe(false);
    await table.setProps({ cellRules: state.appliedRules });
    expect(table.find('.clarity-xtable--data-bar').exists()).toBe(false);
    table.unmount();
    example.unmount();
  });

  it('renders sparkline arrays with separators and updates target, variant and height', async () => {
    const example = mountExample(SparklineExample);
    const state = example.vm;
    expect(state.columns[1]).toMatchObject({ minWidth: 220, flex: 1 });
    const table = mountTable({
      plugins: [SparklinePlugin],
      data: state.sampleData,
      columns: state.columns,
    });
    await flush();
    expect(table.find('td[data-v-col-key="monthlySales"]').text()).toBe(
      JSON.stringify(state.sampleData[0].monthlySales),
    );
    expect(table.find('.clarity-xtable--sparkline').attributes('width')).toBe(
      '196',
    );
    state.targetColumn = 'monthlySales';
    state.sparklineType = 'line';
    state.sparklineHeight = 48;
    await nextTick();
    await table.setProps({ columns: state.columns });
    expect(table.find('td[data-v-col-key="trend"]').text()).toBe(
      JSON.stringify(state.sampleData[0].trend),
    );
    expect(table.find('.clarity-xtable--sparkline path').exists()).toBe(true);
    expect(table.find('.clarity-xtable--sparkline').attributes('height')).toBe(
      '48',
    );
    state.showSparkline = false;
    await nextTick();
    await table.setProps({ columns: state.columns });
    expect(table.find('.clarity-xtable--sparkline').exists()).toBe(false);
    table.unmount();
    example.unmount();
  });

  it('uses an isolated master-detail table and resets configuration and selection', async () => {
    const example = mountExample(MasterDetailExample);
    const state = example.vm;
    const table = mountTable({
      data: state.pg.displayData,
      columns: state.columns,
      plugins: [MasterDetailPlugin],
      masterDetail: {
        ...state.masterDetailConfig,
        detailFetcher: async () => [{ orderNo: 'ORDER-1' }],
      },
    });
    state.tableRef = table.vm;
    await state.expandAll();
    await flush();
    expect(table.findAll('.clarity-xtable--master-detail-panel')).toHaveLength(
      2,
    );
    expect(state.actionMessage).toContain('2');
    state.selectRow(state.pg.displayData[0]);
    await state.refreshDetail();
    expect(state.actionMessage).toBe('当前行详情已刷新');
    state.collapseAll();
    await flush();
    expect(table.find('.clarity-xtable--master-detail-panel').exists()).toBe(
      false,
    );
    expect(state.cacheOptions.map((option) => option.value)).toEqual([
      'memory',
      'none',
    ]);
    const oldKey = state.tableKey;
    state.detailHeight = 400;
    await nextTick();
    expect(state.tableKey).not.toBe(oldKey);
    expect(state.selectedRowId).toBeNull();
    state.enableMasterDetail = false;
    await nextTick();
    expect(state.masterDetailConfig).toBeNull();
    expect(state.columns.some((column) => column.type === 'expand')).toBe(
      false,
    );
    expect(state.pg.displayData).toHaveLength(2);
    table.unmount();
    example.unmount();
  });
});
