import { nextTick } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import Remote from '../../src/components/pivot-remote.vue';
import { saveBlob } from '@claritynexus/plugin-export/internal/utils/download';
import ClarityTable from '@claritynexus/xtable/internal/main';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { testUiAdapter } from '@claritynexus/xtable/testing/helpers/stubs';
import {
  isPivotTotal,
  isPivotSubtotal,
  getPivotId,
} from '@claritynexus/plugin-pivot/utils/pivot-row-meta';

vi.mock('@claritynexus/plugin-export/internal/utils/download', () => ({
  saveBlob: vi.fn(),
}));
vi.mock('@claritynexus/plugin-pivot', async () => {
  const remote = await import(
    '@claritynexus/plugin-pivot/internal/utils/pivot-remote'
  );
  const local = await import(
    '@claritynexus/plugin-pivot/internal/utils/pivot-remote-local'
  );
  return {
    ...remote,
    ...local,
    default: {
      name: 'ClarityXTable',
      props: ['data', 'columns', 'pivot', 'pagination', 'loading'],
      emits: ['cell-click'],
      template: '<div class="result-table" />',
    },
    PivotEditor: {
      name: 'PivotEditor',
      props: ['pivot', 'columns'],
      emits: ['apply', 'draft-change'],
      template: '<div class="editor" />',
    },
  };
});
vi.mock('@claritynexus/xtable', () => ({
  ClarityXTable: {
    name: 'ClarityXTable',
    props: ['data', 'columns', 'pivot', 'pagination', 'pager', 'loading'],
    emits: ['cell-click'],
    template: '<div class="result-table" />',
  },
}));

const mountExample = (realTable = false) =>
  mount(Remote, {
    global: {
      provide: { [UI_ADAPTER_KEY]: testUiAdapter },
      directives: { loading: { mounted() {}, updated() {} } },
      stubs: {
        ...(realTable ? { ClarityXTable: ClarityTable } : {}),
        Layout: { template: '<div><slot name="table" /><slot /></div>' },
        PanelGroup: { template: '<div><slot /></div>' },
        FieldBlock: { template: '<div><slot /></div>' },
        'ui-button': { template: '<button><slot /></button>' },
        'ui-select-v2': {
          props: ['size', 'modelValue', 'options'],
          emits: ['update:modelValue', 'change'],
          template:
            '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)"><option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option></select>',
        },
        'ui-input': { props: ['size'], template: '<input />' },
      },
    },
  });

describe('remote Pivot example workflow', () => {
  it('ignores dimension cell clicks without publishing a drilldown error', async () => {
    const wrapper = mountExample(true);
    try {
      await wrapper.vm.query();
      await flushPromises();
      await wrapper.find('tbody td[data-v-col-key="region"]').trigger('click');
      await flushPromises();
      expect(wrapper.vm.error).toBe('');
      expect(wrapper.vm.details).toBeNull();
    } finally {
      wrapper.unmount();
    }
  });

  it('opens server details from a real table cell click', async () => {
    const wrapper = mountExample(true);
    try {
      await wrapper.vm.query();
      await flushPromises();
      const cell = wrapper.find('tbody td[data-v-col-key^="$pivot$"]');
      expect(cell.exists()).toBe(true);
      await cell.trigger('click');
      await flushPromises();
      expect(wrapper.vm.details.detailCount).toBe(4);
      expect(wrapper.find('[aria-label="服务端明细"]').text()).toContain(
        '共 4 条',
      );
      expect(
        wrapper.findAll('[aria-label="服务端明细"] tbody tr'),
      ).toHaveLength(4);
    } finally {
      wrapper.unmount();
    }
  });

  it('connects query controls to selectable options and refreshes their results', async () => {
    const wrapper = mountExample();
    try {
      await wrapper.vm.query();
      const mode = wrapper.find('[aria-label="传输模式"]');
      expect(mode.text()).toContain('本地参考服务');
      expect(mode.text()).toContain('HTTP 服务');
      await wrapper.find('[aria-label="每页行或组"]').setValue('2');
      await flushPromises();
      expect(
        wrapper.vm.snapshot.rows.filter(
          (row) => !isPivotTotal(row) && !isPivotSubtotal(row),
        ),
      ).toHaveLength(4);
      await wrapper.find('[aria-label="结果地区"]').setValue('华南');
      await flushPromises();
      expect(wrapper.vm.snapshot.unitCount).toBe(1);
      expect(wrapper.vm.snapshot.rows[0].region).toBe('华南');
      await wrapper.find('[aria-label="地区结果排序"]').setValue('descending');
      await flushPromises();
      expect(wrapper.vm.order).toBe('descending');
    } finally {
      wrapper.unmount();
    }
  });

  it('pins page requests to the accepted version and removes stale rows after failure', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.mode = 'http';
    const local = await import(
      '@claritynexus/plugin-pivot/internal/utils/pivot-remote-local'
    );
    const adapter = local.createLocalPivotRemoteAdapter(() => ({
      data: [
        { region: '华东', category: '空调', quarter: 'Q1', amount: 10 },
        { region: '华南', category: '空调', quarter: 'Q1', amount: 20 },
      ],
      columns: [],
      dataVersion: 'accepted-v1',
    }));
    const requests = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_, options) => {
        const request = JSON.parse(options.body);
        requests.push(request);
        return { ok: true, json: () => adapter(request) };
      }),
    );
    try {
      await wrapper.vm.query();
      await wrapper.vm.page(1);
      expect(requests[1].dataVersion).toBe('accepted-v1');
      expect(requests[1].query.offset).toBe(1);
      expect(wrapper.vm.snapshot.rows[0].region).toBe('华南');
      fetch.mockResolvedValueOnce({ ok: false, status: 503 });
      const refresh = wrapper.vm.query();
      expect(wrapper.vm.snapshot).toBeNull();
      await refresh;
      await nextTick();
      expect(state.error).toContain('503');
      expect(
        wrapper.find('[aria-label="远程分页"] button').attributes('disabled'),
      ).toBeDefined();
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('uses protocol filters and sorting without changing global totals', async () => {
    const wrapper = mountExample();
    try {
      await wrapper.vm.query();
      const totals = wrapper.vm.snapshot.rows.find((row) => isPivotTotal(row));
      const state = wrapper.vm;
      state.region = '华南';
      state.order = 'descending';
      await wrapper.vm.query();
      expect(state.error).toBe('');
      expect(wrapper.vm.snapshot.unitCount).toBe(1);
      expect(wrapper.vm.snapshot.rows.find((row) => isPivotTotal(row))).toEqual(
        totals,
      );
      state.region = '';
      await wrapper.vm.query();
      expect(state.error).toBe('');
      expect(wrapper.vm.snapshot.rows.find((row) => row.region)).toMatchObject({
        region: ['华东', '华南', '华北'].sort((a, b) => b.localeCompare(a))[0],
      });
    } finally {
      wrapper.unmount();
    }
  });

  it('does not publish a completed export failure after unmount', async () => {
    const wrapper = mountExample();
    await wrapper.vm.query();
    expect(wrapper.vm.error).toBe('');
    let rejectSave;
    saveBlob.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          rejectSave = reject;
        }),
    );
    const state = wrapper.vm;
    const exporting = wrapper.vm.exportResult();
    await flushPromises();
    expect(rejectSave).toBeTypeOf('function');
    wrapper.unmount();
    rejectSave(new Error('late save failure'));
    await exporting;
    expect(state.error).toBe('');
  });

  it('ignores cancelled old detail errors after a newer report query', async () => {
    const wrapper = mountExample();
    const state = wrapper.vm;
    state.mode = 'http';
    const requests = [];
    const fetchMock = vi.fn(
      (_, options) =>
        new Promise((resolve, reject) => {
          requests.push({ input: JSON.parse(options.body), resolve, reject });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const local = await import(
      '@claritynexus/plugin-pivot/internal/utils/pivot-remote-local'
    );
    const adapter = local.createLocalPivotRemoteAdapter(() => ({
      data: [{ region: '华东', category: '空调', quarter: 'Q1', amount: 10 }],
      columns: [],
      dataVersion: 'v1',
    }));
    try {
      const initial = wrapper.vm.query();
      await flushPromises();
      requests[0].resolve({ ok: true, json: () => adapter(requests[0].input) });
      await initial;
      const snapshot = wrapper.vm.snapshot;
      const leaves = snapshot.columns.flatMap(
        (item) => item.children || [item],
      );
      const oldDetail = wrapper.vm.drilldown(
        snapshot.rows[0],
        leaves.find((item) => item.pivot),
      );
      await flushPromises();
      const replacement = wrapper.vm.query();
      await flushPromises();
      requests[2].resolve({ ok: true, json: () => adapter(requests[2].input) });
      await replacement;
      await oldDetail;
      requests[1].reject(new Error('late old failure'));
      await flushPromises();
      expect(state.error).toBe('');
      expect(state.details).toBeNull();
      expect(wrapper.vm.snapshot).not.toBeNull();
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('pages details independently and clears cell selection on report paging', async () => {
    const wrapper = mountExample();
    await wrapper.vm.query();
    const snapshot = wrapper.vm.snapshot;
    const column = snapshot.columns
      .flatMap((item) => item.children || [item])
      .find((item) => item.pivot);
    await wrapper.vm.drilldown(snapshot.rows[0], column);
    await nextTick();
    const state = wrapper.vm;
    expect(state.details.detailCount).toBeGreaterThan(0);
    state.detailLimit = 1;
    await wrapper.vm.detailPage(0);
    const first = state.details.details[0];
    await wrapper.vm.detailPage(1);
    expect(state.details.details[0]).not.toEqual(first);
    expect(wrapper.vm.snapshot).toBe(snapshot);
    await wrapper.vm.page(1);
    expect(state.details).toBeNull();
    expect(getPivotId(wrapper.vm.snapshot.rows[0])).not.toBe(
      getPivotId(snapshot.rows[0]),
    );
    wrapper.unmount();
  });

  it('renders server pages without local aggregation or paging and only applies confirmed drafts', async () => {
    const wrapper = mountExample();
    await wrapper.vm.query();
    await nextTick();
    const tables = wrapper.findAllComponents({ name: 'ClarityXTable' });
    expect(tables[0].props('pivot')).toBe(false);
    expect(tables[0].props('pagination')).toBe(false);
    expect(tables[0].props('pager')).toBe(false);
    expect(wrapper.vm.snapshot.unit).toBe('groups');
    expect(wrapper.vm.snapshot.unitCount).toBe(3);
    const original = wrapper.vm.snapshot;
    const editor = wrapper.findComponent({ name: 'PivotEditor' });
    editor.vm.$emit('draft-change', { rows: [] });
    await nextTick();
    expect(wrapper.vm.snapshot).toBe(original);
    editor.vm.$emit('apply', {
      rows: ['region'],
      columns: [],
      values: [{ field: 'amount', id: 'amount' }],
    });
    await flushPromises();
    expect(wrapper.vm.snapshot.unit).toBe('rows');
    const row = wrapper.vm.snapshot.rows[0];
    const column = wrapper.vm.snapshot.columns.find((item) => item.pivot);
    tables[0].vm.$emit('cell-click', row, column);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('32 条');
    const detailTable = wrapper.findAllComponents({ name: 'ClarityXTable' })[1];
    expect(detailTable.props('pagination')).toBe(false);
    expect(detailTable.props('pager')).toBe(false);
    await wrapper.vm.exportResult();
    expect(saveBlob).toHaveBeenCalledWith(
      expect.objectContaining({ extension: 'csv', blob: expect.any(Blob) }),
    );
    wrapper.unmount();
  });
});
