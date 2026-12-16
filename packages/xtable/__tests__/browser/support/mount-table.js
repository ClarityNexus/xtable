import { createApp } from 'vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAntdvNextAdapter } from '../../../../../site/src/hooks/antdv-next-adapter';

export function mountTable(onTestFinished, props, { width } = {}) {
  const host = document.createElement('div');
  if (width) host.style.width = width;

  const app = createApp(XTable, { rowKey: 'id', plugins: [], ...props });
  const ui = createAntdvNextAdapter();
  app.provide(UI_ADAPTER_KEY, ui);
  app.directive('loading', ui.LoadingDirective);

  onTestFinished(() => {
    try {
      app.unmount();
    } finally {
      host.remove();
    }
  });
  document.body.append(host);
  app.mount(host);
  return host;
}
