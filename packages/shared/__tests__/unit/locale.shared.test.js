import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { useLocale } from '@claritynexus/shared';

describe('shared locale fallback and error contracts', () => {
  it('uses Chinese fallback when the application has not installed i18n', () => {
    const wrapper = mount({
      setup() {
        const { t } = useLocale();
        return () => h('div', t('clarity.typography.copy'));
      },
    });
    try {
      expect(wrapper.text()).toBe('复制');
    } finally {
      wrapper.unmount();
    }
  });

  it('does not swallow unexpected i18n integration errors', () => {
    const failure = new Error('Invalid application i18n integration');
    const plugin = {
      install(app) {
        Object.defineProperty(app, '__VUE_I18N_SYMBOL__', {
          get() {
            throw failure;
          },
        });
      },
    };
    expect(() =>
      mount(
        {
          setup() {
            useLocale();
          },
          render: () => h('div'),
        },
        { global: { plugins: [plugin] } },
      ),
    ).toThrow(failure);
  });
});
