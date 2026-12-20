import { h, reactive, shallowRef } from 'vue';
import { render } from 'vitest-browser-vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAntdvNextAdapter } from '../../../../../site/src/hooks/antdv-next-adapter';

function withTableGlobals(global = {}) {
  const ui = createAntdvNextAdapter();

  return {
    ...global,
    provide: { [UI_ADAPTER_KEY]: ui, ...global.provide },
    directives: {
      loading: ui.LoadingDirective,
      ...global.directives,
    },
  };
}

export function mountTable(options = {}) {
  return render(XTable, {
    ...options,
    global: {
      ...withTableGlobals(options.global),
    },
  });
}

export async function mountTableWithApi(options = {}) {
  const { props, attrs, slots, global, ...renderOptions } = options;
  const tableRef = shallowRef(null);
  const state = reactive({ ...props, ...attrs });

  const component = {
    setup() {
      return () => h(XTable, { ...state, ref: tableRef }, slots);
    },
  };

  const screen = await render(component, {
    ...renderOptions,
    global: withTableGlobals(global),
  });

  return { ...screen, tableRef, state };
}
