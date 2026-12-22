import { h, reactive, shallowRef } from 'vue';
import { render } from 'vitest-browser-vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAdapter } from '@claritynexus/ui-antdv-next';

function withTableGlobals(global = {}) {
  const ui = createAdapter();

  return {
    ...global,
    provide: { [UI_ADAPTER_KEY]: ui, ...global.provide },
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
