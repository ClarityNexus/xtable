import { render } from 'vitest-browser-vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAntdvNextAdapter } from '../../../../../site/src/hooks/antdv-next-adapter';

export function mountTable(options = {}) {
  const ui = createAntdvNextAdapter();

  return render(XTable, {
    ...options,
    global: {
      ...options.global,
      provide: { [UI_ADAPTER_KEY]: ui, ...options.global?.provide },
      directives: {
        loading: ui.LoadingDirective,
        ...options.global?.directives,
      },
    },
  });
}
