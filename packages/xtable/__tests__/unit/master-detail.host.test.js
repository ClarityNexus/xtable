import { h } from 'vue';
import { DetailPanel, MasterDetailPlugin } from '@claritynexus/plugin-master-detail';
import ClarityTable from '../../src/main';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

const masterRow = { id: 'master' };
const detailData = [{ id: 'detail', name: 'Detail row' }];
const config = { detailColumns: [{ prop: 'name', label: 'Name' }] };

const createSession = (overrides = {}) => ({
  getDetailData: () => detailData,
  isLoading: () => false,
  getError: () => null,
  ...overrides,
});

describe('master-detail host integration', () => {
  autoCleanupDom();

  it('receives the core table component from a real host slot', async () => {
    const wrapper = mountTable(
      { plugins: [], data: [masterRow], columns: [{ prop: 'id' }] },
      {
        slots: {
          footer: () =>
            h(DetailPanel, { masterRow, config, session: createSession() }),
        },
      },
    );
    await flush();
    const panel = wrapper.findComponent(DetailPanel);
    expect(panel.findComponent(ClarityTable).exists()).toBe(true);
    expect(panel.findComponent(ClarityTable).props('data')).toEqual(detailData);
    wrapper.unmount();
  });

  it('exposes master-detail public methods when the plugin is installed', async () => {
    const wrapper = mountTable({
      plugins: [MasterDetailPlugin],
      data: [masterRow],
      columns: [{ prop: 'id', type: 'expand' }],
      masterDetail: {
        ...config,
        detailFetcher: async () => detailData,
      },
    });
    await flush();
    expect(typeof wrapper.vm.expandDetailRow).toBe('function');
    expect(typeof wrapper.vm.toggleDetailRow).toBe('function');
    expect(wrapper.vm.isDetailRowExpanded(masterRow)).toBe(false);
    await wrapper.vm.expandDetailRow(masterRow);
    await flush();
    expect(wrapper.vm.isDetailRowExpanded(masterRow)).toBe(true);
    expect(wrapper.find('.clarity-xtable--master-detail-panel').text()).toMatch(
      /Detail\srow/,
    );
    wrapper.vm.collapseDetailRow(masterRow);
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-panel').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it('loads details through the core expand control and refreshes the visible child table', async () => {
    let resolve;
    const detailFetcher = vi.fn(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const wrapper = mountTable({
      plugins: [MasterDetailPlugin],
      data: [masterRow],
      columns: [{ type: 'expand' }, { prop: 'id' }],
      masterDetail: { ...config, detailFetcher },
    });
    await wrapper.vm.onExpandChange(masterRow);
    await flush();
    expect(
      wrapper.find('.clarity-xtable--master-detail-loading').exists(),
    ).toBe(true);
    expect(detailFetcher).toHaveBeenCalledTimes(1);
    resolve(detailData);
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-panel').text()).toMatch(
      /Detail\srow/,
    );
    detailFetcher.mockResolvedValue([{ id: 'new', name: 'Refreshed detail' }]);
    await wrapper.vm.refreshDetailRow(masterRow);
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-panel').text()).toMatch(
      /Refreshed\sdetail/,
    );
    wrapper.vm.clearDetailCache();
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-empty').exists()).toBe(
      true,
    );
    wrapper.unmount();
  });

  it('connects configuration passed as a kebab-case template attribute', async () => {
    const wrapper = mountTable(
      {
        plugins: [MasterDetailPlugin],
        data: [masterRow],
        columns: [{ type: 'expand' }, { prop: 'id' }],
      },
      {
        attrs: {
          'master-detail': { ...config, detailFetcher: async () => detailData },
        },
      },
    );
    await wrapper.vm.expandDetailRow(masterRow);
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-panel').text()).toMatch(
      /Detail\srow/,
    );
    wrapper.unmount();
  });

  it('uses custom host row keys and respects controlled expansion', async () => {
    const row = { code: 'custom', details: detailData };
    const wrapper = mountTable({
      plugins: [MasterDetailPlugin],
      rowKey: 'code',
      data: [row],
      columns: [{ type: 'expand' }, { prop: 'code' }],
      expandRowKeys: [],
      masterDetail: config,
    });
    await wrapper.vm.expandDetailRow(row);
    expect(wrapper.vm.isDetailRowExpanded(row)).toBe(false);
    expect(wrapper.emitted('update:expandedRowKeys').at(-1)[0]).toEqual([
      'custom',
    ]);
    await wrapper.setProps({ expandRowKeys: ['custom'] });
    await flush();
    expect(wrapper.find('.clarity-xtable--master-detail-panel').text()).toMatch(
      /Detail\srow/,
    );
    expect(wrapper.vm.getDetailRowData(row)).toEqual(detailData);
    await wrapper.setProps({ expandRowKeys: [] });
    expect(wrapper.find('.clarity-xtable--master-detail-panel').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });
});
