import { createI18n } from 'vue-i18n';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import exportIt from '@claritynexus/plugin-export/locales/it-it';
import { ExportPlugin } from '@claritynexus/plugin-export';
import { flush } from './helpers/async';
import { baseColumns, makeRows, mountTable } from './helpers/mount-table';
import { globalConfig, testUiAdapter } from './helpers/stubs';

describe('package locales', () => {
  it('uses reactive application translations in Export menus without core messages', async () => {
    const i18n = createI18n({
      legacy: false,
      locale: 'en-us',
      missingWarn: false,
      fallbackWarn: false,
      messages: {
        'en-us': {
          clarity: {
            xtable: {
              contextMenu: {
                exportXlsx: 'Custom export',
                importXlsx: 'Custom import',
              },
            },
          },
        },
        'it-it': exportIt,
      },
    });
    const original = JSON.stringify(i18n.global.messages.value);
    const wrapper = mountTable(
      { plugins: [ExportPlugin], data: makeRows(1), columns: baseColumns },
      {
        global: {
          ...globalConfig,
          plugins: [i18n],
          provide: { [UI_ADAPTER_KEY]: testUiAdapter },
        },
      },
    );
    try {
      await flush();
      await wrapper.find('tbody td').trigger('contextmenu', {
        clientX: 20,
        clientY: 20,
      });
      await flush();
      let menu = document.querySelector('.clarity-xtable--context-menu');
      expect(menu.textContent).toContain('Custom export');
      expect(menu.textContent).toContain('Custom import');
      i18n.global.locale.value = 'it-it';
      await wrapper.find('tbody td').trigger('contextmenu', {
        clientX: 20,
        clientY: 20,
      });
      await flush();
      menu = document.querySelector('.clarity-xtable--context-menu');
      expect(menu.textContent).toContain('Esporta Excel');
      expect(menu.textContent).toContain('Importa Excel');
      expect(JSON.stringify(i18n.global.messages.value)).toBe(original);
    } finally {
      wrapper.unmount();
    }
  });
});
