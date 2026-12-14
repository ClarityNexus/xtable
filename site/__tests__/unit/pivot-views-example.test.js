import { nextTick } from 'vue';
import { shallowMount } from '@vue/test-utils';
import PivotViews from '../../src/components/pivot-views.vue';
import { serializePivotView } from '@claritynexus/plugin-pivot';
import { testUiAdapter } from '@claritynexus/xtable/testing/helpers/stubs';

const { confirm } = testUiAdapter.MessageBox;
const key = 'clarity-xtable:pivot-views:sales:v1';
const config = () => ({
  rows: ['region'],
  columns: [],
  values: [
    { id: 'sales', field: 'amount', aggregate: 'sum', renderCell: () => {} },
  ],
});
const mount = (props = {}) =>
  shallowMount(PivotViews, {
    props: { config: config(), fields: ['region', 'amount'], ...props },
    global: {
      renderStubDefaultSlot: true,
      stubs: { 'ui-button': true, 'ui-select-v2': true, 'ui-input': true },
    },
  });

beforeEach(() => {
  localStorage.clear();
  confirm.mockReset();
  confirm.mockResolvedValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('named local and shared Pivot views', () => {
  it('does not overwrite another page update during confirmation', async () => {
    const wrapper = mount();
    const state = wrapper.vm;
    state.name = 'A';
    await state.save();
    confirm.mockImplementationOnce(async () => {
      const store = JSON.parse(localStorage.getItem(key));
      store.views[0].name = 'Other page';
      localStorage.setItem(key, JSON.stringify(store));
    });
    await state.save();
    expect(state.message).toContain('其他页面修改');
    expect(JSON.parse(localStorage.getItem(key)).views[0].name).toBe(
      'Other page',
    );
    wrapper.unmount();
  });

  it('save, reload, rename, delete and export controls persist only config without applying', async () => {
    const wrapper = mount();
    const state = wrapper.vm;
    wrapper
      .findComponent('[aria-label="视图名称"]')
      .vm.$emit('update:model-value', '  Revenue  ');
    await nextTick();
    await state.save();
    expect(state.saved[0].name).toBe('Revenue');
    expect(state.name).toBe('Revenue');
    expect(wrapper.emitted('restore')).toBeUndefined();
    expect(localStorage.getItem(key)).not.toContain('renderCell');
    state.exportJson();
    expect(JSON.parse(state.json).source).toBe('sales-demo-v1');
    const other = mount();
    const otherState = other.vm;
    expect(otherState.saved).toHaveLength(1);
    other
      .findComponent('[aria-label="本地视图"]')
      .vm.$emit('update:model-value', 'Revenue');
    await nextTick();
    expect(otherState.name).toBe('Revenue');
    await otherState.restore();
    expect(other.emitted('restore')[0][0].values[0].id).toBe('sales');
    otherState.name = 'Renamed';
    await otherState.editSaved();
    expect(otherState.selected).toBe('Renamed');
    await otherState.editSaved(true);
    expect(otherState.saved).toEqual([]);
    expect(other.emitted('restore')).toHaveLength(1);
    wrapper.unmount();
    other.unmount();
  });

  it('duplicate save cancellation, overwrite and rename collision are explicit', async () => {
    const wrapper = mount();
    const state = wrapper.vm;
    state.name = 'A';
    await state.save();
    const before = localStorage.getItem(key);
    await wrapper.setProps({ config: { ...config(), totals: false } });
    confirm.mockRejectedValueOnce(new Error('cancel'));
    await state.save();
    expect(localStorage.getItem(key)).toBe(before);
    await state.save();
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0].pivot.totals).toBe(false);
    state.name = 'B';
    await state.save();
    state.name = 'A';
    await state.editSaved();
    expect(state.message).toContain('名称已存在');
    expect(state.saved.map((item) => item.name)).toEqual(['A', 'B']);
    confirm.mockRejectedValueOnce(new Error('cancel'));
    await state.editSaved(true);
    expect(state.saved).toHaveLength(2);
    wrapper.unmount();
  });

  it('JSON import validates before confirmation and only emits a draft after approval', async () => {
    const wrapper = mount({ dirty: true });
    const state = wrapper.vm;
    state.json = serializePivotView(config(), {
      name: 'Imported',
      source: 'sales-demo-v1',
    });
    confirm.mockRejectedValueOnce(new Error('cancel'));
    await state.restore(true);
    expect(wrapper.emitted('restore')).toBeUndefined();
    await state.restore(true);
    expect(wrapper.emitted('restore')).toHaveLength(1);
    expect(localStorage.getItem(key)).toBeNull();
    state.json = state.json.replace('sales-demo-v1', 'other');
    const calls = confirm.mock.calls.length;
    await state.restore(true);
    expect(confirm).toHaveBeenCalledTimes(calls);
    expect(wrapper.emitted('restore')).toHaveLength(1);
    expect(state.failed).toBe(true);
    wrapper.unmount();
  });

  it('quota, unavailable storage and corrupt documents preserve storage and active config', async () => {
    localStorage.setItem(key, 'corrupt');
    const wrapper = mount();
    const state = wrapper.vm;
    expect(state.failed).toBe(true);
    state.name = 'A';
    await state.save();
    expect(localStorage.getItem(key)).toBe('corrupt');
    localStorage.removeItem(key);
    const write = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota');
      });
    await state.save();
    expect(state.saved).toEqual([]);
    expect(state.message).toContain('quota');
    write.mockRestore();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await state.save();
    expect(state.message).toContain('blocked');
    // Export and import remain available without browser storage.
    state.exportJson();
    await state.restore(true);
    expect(wrapper.emitted('restore')).toHaveLength(1);
    wrapper.unmount();
  });

  it('invalid draft and disabled operations cannot save or export', async () => {
    const wrapper = mount({ valid: false });
    const state = wrapper.vm;
    state.name = 'A';
    await state.save();
    state.exportJson();
    expect(localStorage.getItem(key)).toBeNull();
    expect(state.json).toBe('');
    await wrapper.setProps({ valid: true, disabled: true });
    state.json = serializePivotView(config(), {
      name: 'A',
      source: 'sales-demo-v1',
    });
    await state.restore(true);
    expect(wrapper.emitted('restore')).toBeUndefined();
    wrapper.unmount();
  });
});
