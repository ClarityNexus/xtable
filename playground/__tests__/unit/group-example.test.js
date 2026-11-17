import { reactive, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import GroupExample from '../../src/components/group.vue';
import { PG_KEY } from '../../src/hooks/playground-key';

describe('group playground controls', () => {
  it('reuses group keys across expand toggles and still reapplies repeated commands', async () => {
    const readCategory = vi.fn(() => 'category');
    const data = [
      {
        id: '1',
        get category() {
          return readCategory();
        },
      },
    ];
    const context = reactive({
      handlers: {},
      useRowGroup: true,
      groupFields: 'category',
      groupExpandAll: true,
      useGroupLabel: false,
      expandedGroupKeys: undefined,
      displayData: data,
    });
    const container = {
      render() {
        return h('div', this.$slots.default?.());
      },
    };
    const example = mount(GroupExample, {
      global: {
        provide: { [PG_KEY]: context },
        stubs: {
          Layout: container,
          PanelGroup: container,
          ButtonGroup: container,
          FieldBlock: true,
          SwitchRow: true,
          'ui-select': true,
          'ui-option': true,
          'ui-button': {
            render() {
              return h('button', this.$slots.default?.());
            },
          },
        },
      },
    });
    const click = async (label) => {
      await example
        .findAll('button')
        .find((button) => button.text() === label)
        .trigger('click');
      await nextTick();
    };

    try {
      expect(context.expandedGroupKeys).toEqual(['g:category:category']);
      expect(readCategory).toHaveBeenCalledTimes(1);
      await click('收起全部');
      expect(context.expandedGroupKeys).toEqual([]);
      await click('展开全部');
      expect(context.expandedGroupKeys).toEqual(['g:category:category']);
      expect(readCategory).toHaveBeenCalledTimes(1);

      context.expandedGroupKeys = [];
      await click('展开全部');
      expect(context.expandedGroupKeys).toEqual(['g:category:category']);
      expect(readCategory).toHaveBeenCalledTimes(1);

      context.expandedGroupKeys.splice(0);
      await click('展开全部');
      expect(context.expandedGroupKeys).toEqual(['g:category:category']);
      expect(readCategory).toHaveBeenCalledTimes(1);

      context.displayData = [{ id: '2', category: 'next' }];
      await nextTick();
      expect(context.expandedGroupKeys).toEqual(['g:category:next']);
      context.useRowGroup = false;
      await nextTick();
      expect(context.expandedGroupKeys).toBeUndefined();
    } finally {
      example.unmount();
    }
  });
});
