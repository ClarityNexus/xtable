import { shallowMount } from '@vue/test-utils';
import PivotGrouping from '../../src/components/pivot-grouping.vue';

const pivot = {
  rows: ['region', 'amount'],
  columns: [],
  values: ['amount'],
  rowHierarchy: { collapsed: [['A']] },
};
const create = () =>
  shallowMount(PivotGrouping, {
    props: {
      pivot,
      field: 'region',
      label: 'Region',
      data: [1, '1', false, null].map((region) => ({ region })),
    },
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        'ui-select-v2': true,
        'ui-input-number': true,
        'ui-input': true,
        'ui-button': true,
      },
    },
  });
const control = (wrapper, label) =>
  wrapper.findComponent(`[aria-label="${label}"]`);
const adopt = async (wrapper) =>
  wrapper.setProps({ pivot: wrapper.emitted('change').at(-1)[0] });

describe('Playground grouping wiring', () => {
  it('keeps typed selections, names and unmatched edits isolated in emitted draft configs', async () => {
    const wrapper = create();
    control(wrapper, 'Region分组方式').vm.$emit('update:model-value', 'custom');
    await adopt(wrapper);
    control(wrapper, 'Region组 1 名称').vm.$emit('update:model-value', 'Typed');
    await adopt(wrapper);
    control(wrapper, 'Region组 1 成员').vm.$emit('update:model-value', [
      '[1]',
      '[false]',
      '[null]',
    ]);
    await adopt(wrapper);
    const config = wrapper.props('pivot');
    expect(config.dimensionGroups.region.groups).toEqual([
      { label: 'Typed', values: [1, false, null] },
    ]);
    expect(config.rowHierarchy.collapsed).toEqual([]);
    expect(pivot.rowHierarchy.collapsed).toEqual([['A']]);
    control(wrapper, 'Region未分组成员').vm.$emit(
      'update:model-value',
      'other',
    );
    await adopt(wrapper);
    control(wrapper, 'Region其他组名称').vm.$emit('update:model-value', 'Rest');
    await adopt(wrapper);
    expect(wrapper.props('pivot').dimensionGroups.region.otherLabel).toBe(
      'Rest',
    );
    expect(config.dimensionGroups.region.otherLabel).toBeUndefined();
    wrapper.unmount();
  });

  it('preserves blank numeric values as invalid instead of silently replacing them', async () => {
    const wrapper = create();
    control(wrapper, 'Region分组方式').vm.$emit('update:model-value', 'number');
    await adopt(wrapper);
    control(wrapper, 'Region区间步长').vm.$emit(
      'update:model-value',
      undefined,
    );
    await adopt(wrapper);
    expect(wrapper.props('pivot').dimensionGroups.region.interval).toBeNull();
    control(wrapper, 'Region分组方式').vm.$emit('update:model-value', 'none');
    await adopt(wrapper);
    expect(wrapper.props('pivot').dimensionGroups.region).toBeUndefined();
    wrapper.unmount();
  });
});
