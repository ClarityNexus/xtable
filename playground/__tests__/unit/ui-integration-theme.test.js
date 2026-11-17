import { defineComponent, ref, provide, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { THEME_SCOPE_KEY } from '@clarity/shared';
import { createUiAdapterComponent } from '../../src/hooks/use-ui-integration';

vi.mock('mdesign3', () => ({ MdLoadingDirective: {} }));
vi.mock('element-plus', () => ({ ElLoadingDirective: {} }));

describe('playground UI popover theme integration', () => {
  it.each(['UiMdesign3Button', 'UiElementPlusSelectV2', 'UiMdesign3Checkbox'])(
    '%s marks the control with its live injected theme',
    async (name) => {
      const component = defineComponent({
        inheritAttrs: true,
        setup: () => () => h('div'),
      });
      const scope = ref({ theme: 'default', size: 'small' });
      const host = mount(createUiAdapterComponent({ name, component }), {
        global: { provide: { [THEME_SCOPE_KEY]: scope } },
      });
      try {
        expect(host.attributes('data-clarity-ui-theme')).toBe('default');
        scope.value = { theme: 'spreadsheet', size: 'large' };
        await nextTick();
        expect(host.attributes('data-clarity-ui-theme')).toBe('spreadsheet');
        scope.value = {};
        await nextTick();
        expect(host.attributes('data-clarity-ui-theme')).toBeUndefined();
      } finally {
        host.unmount();
      }
    },
  );
  it.each(['UiMdesign3Popover', 'UiElementPlusPopover'])(
    '%s preserves explicit filter width and limits compact defaults to filters',
    async (name) => {
      const component = defineComponent({
        props: { width: [Number, String] },
        setup: () => () => h('div'),
      });
      const scope = ref({ theme: 'spreadsheet', size: 'small' });
      const host = mount(createUiAdapterComponent({ name, component }), {
        attrs: { popperClass: 'clarity-xtable--filter-popper user-class' },
        global: { provide: { [THEME_SCOPE_KEY]: scope } },
      });
      try {
        expect(host.findComponent(component).props('width')).toBe(160);
        await host.setProps({ width: 320 });
        expect(host.findComponent(component).props('width')).toBe(320);
        await host.setProps({ width: undefined, popperClass: 'user-class' });
        expect(host.findComponent(component).props('width')).toBeUndefined();
        await host.setProps({ popperClass: 'clarity-xtable--filter-popper' });
        scope.value = { theme: 'default', size: 'small' };
        await nextTick();
        expect(host.findComponent(component).props('width')).toBeUndefined();
      } finally {
        host.unmount();
      }
    },
  );
  it.each(['UiMdesign3Popover', 'UiElementPlusPopover'])(
    '%s propagates live theme attributes and preserves user modifiers',
    async (name) => {
      const popup = defineComponent({
        props: { popperOptions: Object },
        setup: () => () => h('div'),
      });
      const adapter = createUiAdapterComponent({ name, component: popup });
      const scope = ref({
        theme: 'spreadsheet',
        size: 'small',
      });
      const userModifier = { name: 'offset', options: { offset: [0, 4] } };
      const userOptions = ref({ strategy: 'fixed', modifiers: [userModifier] });
      const host = mount(
        defineComponent({
          setup() {
            provide(THEME_SCOPE_KEY, scope);
            return () =>
              h(adapter, {
                popperOptions: userOptions.value,
              });
          },
        }),
      );
      let stop;
      try {
        const options = host.findComponent(popup).props('popperOptions');
        expect(options.strategy).toBe('fixed');
        expect(options.modifiers[0]).toEqual(userModifier);
        const modifier = options.modifiers[1];
        const replacementModifier = { name: 'flip', enabled: false };
        userOptions.value = {
          strategy: 'absolute',
          modifiers: [replacementModifier],
        };
        await nextTick();
        const updatedOptions = host.findComponent(popup).props('popperOptions');
        expect(updatedOptions.strategy).toBe('absolute');
        expect(updatedOptions.modifiers[0]).toEqual(replacementModifier);
        expect(updatedOptions.modifiers[1]).toBe(modifier);
        const element = document.createElement('div');
        element.className = 'library-popper user-class';
        const state = {
          elements: { popper: element },
          attributes: { popper: { 'data-popper-placement': 'bottom-start' } },
        };
        modifier.fn({ state });
        expect(state.attributes.popper).toEqual({
          'data-popper-placement': 'bottom-start',
          'data-clarity-theme': 'spreadsheet',
        });
        stop = modifier.effect({ state });
        expect(element.dataset.clarityTheme).toBe('spreadsheet');
        scope.value = {
          theme: 'default',
          size: 'large',
        };
        await nextTick();
        expect(element.dataset.clarityTheme).toBe('default');
        expect(
          element.classList.contains('clarity-xtable--filter-popper--large'),
        ).toBe(true);
        expect(
          element.classList.contains('clarity-xtable--filter-popper--small'),
        ).toBe(false);
        expect(state.attributes.popper['data-clarity-theme']).toBe('default');
        scope.value = { theme: 'default', size: 'default' };
        await nextTick();
        expect(element.className).toBe(
          'library-popper user-class clarity-xtable--filter-popper--default',
        );
        scope.value = {};
        await nextTick();
        expect(element.className).toBe('library-popper user-class');
        expect(element.hasAttribute('data-clarity-theme')).toBe(false);
        expect(element.hasAttribute('data-clarity-size')).toBe(false);
        modifier.fn({ state });
        expect(state.attributes.popper).toEqual({
          'data-popper-placement': 'bottom-start',
          'data-clarity-theme': false,
        });
        stop();
        scope.value = { theme: 'spreadsheet' };
        await nextTick();
        expect(element.hasAttribute('data-clarity-theme')).toBe(false);
      } finally {
        stop?.();
        host.unmount();
      }
    },
  );

  it.each([
    'UiElementPlusSelect',
    'UiMdesign3SelectV2',
    'UiElementPlusDatePicker',
    'UiMdesign3DatePicker',
  ])(
    '%s scopes floating panels without applying filter layout',
    async (name) => {
      const component = defineComponent({
        props: { popperOptions: Object },
        setup: () => () => h('div'),
      });
      const scope = ref({ theme: 'spreadsheet', size: 'small' });
      const host = mount(createUiAdapterComponent({ name, component }), {
        global: { provide: { [THEME_SCOPE_KEY]: scope } },
      });
      const modifier = host.findComponent(component).props('popperOptions')
        .modifiers[0];
      const element = document.createElement('div');
      element.className = 'library-panel';
      const state = { elements: { popper: element }, attributes: {} };
      const stop = modifier.effect({ state });
      try {
        expect(element.className).toBe(
          'library-panel clarity-ui-popper clarity-ui-popper--small',
        );
        expect(element.dataset.clarityTheme).toBe('spreadsheet');
        scope.value = { theme: 'default', size: 'large' };
        await nextTick();
        expect(element.className).toBe(
          'library-panel clarity-ui-popper clarity-ui-popper--large',
        );
        scope.value = {};
        await nextTick();
        expect(element.className).toBe('library-panel');
        expect(state.attributes.popper['data-clarity-theme']).toBe(false);
      } finally {
        stop();
        host.unmount();
      }
    },
  );

  it('leaves non-floating adapter options unchanged', () => {
    const component = defineComponent({
      props: { popperOptions: Object },
      setup: () => () => h('div'),
    });
    const options = { strategy: 'fixed' };
    const host = mount(
      createUiAdapterComponent({ name: 'UiElementPlusButton', component }),
      { attrs: { popperOptions: options } },
    );
    try {
      expect(host.findComponent(component).props('popperOptions')).toEqual(
        options,
      );
    } finally {
      host.unmount();
    }
  });

  it.each(['UiElementPlusTooltip', 'UiMdesign3Tooltip'])(
    '%s tracks its own density without select or filter styling',
    async (name) => {
      const component = defineComponent({
        props: { popperOptions: Object },
        setup: () => () => h('div'),
      });
      const scope = ref({ theme: 'spreadsheet', size: 'small' });
      const host = mount(createUiAdapterComponent({ name, component }), {
        global: { provide: { [THEME_SCOPE_KEY]: scope } },
      });
      const modifier = host.findComponent(component).props('popperOptions')
        .modifiers[0];
      const element = document.createElement('div');
      element.className = 'library-tooltip is-dark';
      const state = { elements: { popper: element }, attributes: {} };
      const stop = modifier.effect({ state });
      try {
        for (const size of ['small', 'default', 'large']) {
          scope.value = { theme: 'spreadsheet', size };
          await nextTick();
          expect(element.className).toBe(
            `library-tooltip is-dark clarity-ui-tooltip clarity-ui-tooltip--${size}`,
          );
          expect(element.dataset.clarityTheme).toBe('spreadsheet');
          expect(
            element.style.getPropertyValue('--clarity-ui-option-height'),
          ).toBe('');
        }
        scope.value = {};
        await nextTick();
        expect(element.className).toBe('library-tooltip is-dark');
        expect(state.attributes.popper['data-clarity-theme']).toBe(false);
      } finally {
        stop();
        host.unmount();
      }
    },
  );

  it('keeps virtual Select option heights aligned through live density changes', async () => {
    const component = defineComponent({
      props: { popperOptions: Object, itemHeight: Number },
      setup: () => () => h('div'),
    });
    const scope = ref({ theme: 'spreadsheet', size: 'small' });
    const height = ref();
    const adapter = createUiAdapterComponent({
      name: 'UiElementPlusSelectV2',
      component,
    });
    const host = mount(
      defineComponent({
        setup() {
          provide(THEME_SCOPE_KEY, scope);
          return () => h(adapter, { itemHeight: height.value });
        },
      }),
    );
    try {
      for (const [theme, size, expected] of [
        ['spreadsheet', 'small', 20],
        ['spreadsheet', 'default', 24],
        ['spreadsheet', 'large', 28],
        ['default', 'small', 24],
        ['default', 'default', 28],
        ['default', 'large', 32],
      ]) {
        scope.value = { theme, size };
        await nextTick();
        const props = host.findComponent(component).props();
        expect(props.itemHeight).toBe(expected);
        const element = document.createElement('div');
        props.popperOptions.modifiers[0].fn({
          state: { elements: { popper: element }, attributes: {} },
        });
        expect(
          element.style.getPropertyValue('--clarity-ui-option-height'),
        ).toBe(`${expected}px`);
      }
      height.value = 40;
      await nextTick();
      expect(host.findComponent(component).props('itemHeight')).toBe(40);
    } finally {
      host.unmount();
    }
  });
});
