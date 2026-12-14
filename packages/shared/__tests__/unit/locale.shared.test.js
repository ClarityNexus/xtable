import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { useLocale } from '@claritynexus/shared';
import pivotZh from '@claritynexus/plugin-pivot/locales/zh-cn';

describe('shared locale fallback and error contracts', () => {
  it('uses package and shared fallbacks without an application', () => {
    const { t } = useLocale(pivotZh);
    expect(t('clarity.xtable.pivot.expandGroup', { name: 'A' })).toBe(
      '展开列分组 A',
    );
    expect(t('clarity.typography.copy')).toBe('复制');
    expect(t('clarity.xtable.find.placeholder')).toBe(
      'clarity.xtable.find.placeholder',
    );
    expect(t('missing')).toBe('missing');
  });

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
