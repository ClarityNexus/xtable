import { ref, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { THEME_SCOPE_KEY, UI_ADAPTER_KEY } from '@claritynexus/shared';
import HeaderFilterTrigger from '../../src/components/header-filter-trigger';

describe('filter control density', () => {
  it('updates filter buttons and checkboxes with the injected size', async () => {
    const scope = ref({ size: 'small' });
    const control = {
      props: ['size'],
      template: '<div :data-control-size="size"><slot /></div>',
    };
    const wrapper = mount(HeaderFilterTrigger, {
      props: {
        column: {
          prop: 'name',
          filterOptions: [{ label: 'Name', value: 'name' }],
        },
      },
      global: {
        provide: {
          [THEME_SCOPE_KEY]: scope,
          [UI_ADAPTER_KEY]: {
            Popover: {
              template: '<div><slot name="reference" /><slot /></div>',
            },
            CheckboxGroup: { template: '<div><slot /></div>' },
            Checkbox: control,
            Button: control,
          },
        },
      },
    });
    try {
      for (const size of ['small', 'large', 'default']) {
        scope.value = { size };
        await nextTick();
        const controls = wrapper.findAll('[data-control-size]');
        expect(controls).toHaveLength(3);
        for (const item of controls) {
          expect(item.attributes('data-control-size')).toBe(size);
        }
      }
    } finally {
      wrapper.unmount();
    }
  });
});
