import { mount } from '@vue/test-utils';
import ActionError from '../../src/scenes/action-error.vue';

describe('configuration action error details', () => {
  it('does not mistake a host aggregate error for failed restoration', () => {
    const wrapper = mount(ActionError, {
      props: {
        error: new AggregateError([new Error('quota')], 'audit failed'),
      },
    });
    try {
      expect(wrapper.text()).not.toContain('当前配置可能已改变');
      expect(wrapper.find('li').text()).toBe('quota');
    } finally {
      wrapper.unmount();
    }
  });

  it('shows an ordinary failure without claiming restoration or persistence', () => {
    const wrapper = mount(ActionError, {
      props: { error: new Error('audit unavailable') },
    });
    try {
      expect(wrapper.attributes('role')).toBe('alert');
      expect(wrapper.attributes('aria-label')).toBe('配置动作失败');
      expect(wrapper.text()).toContain('未记录为成功操作');
      expect(wrapper.text()).toContain('不是持久化失败审计');
      expect(wrapper.text()).not.toContain('配置恢复失败；');
      expect(wrapper.find('details').element.open).toBe(false);
      expect(wrapper.find('details').text()).toContain('audit unavailable');
    } finally {
      wrapper.unmount();
    }
  });

  it('exposes both restoration failure causes as escaped text', () => {
    const cause = new Error('<script>alert(1)</script>');
    const error = new AggregateError(
      [cause, new Error('restore unavailable')],
      'Table action failed and state restoration failed',
    );
    const wrapper = mount(ActionError, { props: { error } });
    try {
      expect(wrapper.text()).toContain('当前配置可能已改变');
      expect(wrapper.text()).toContain('不要视为已还原');
      expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
        cause.message,
        'restore unavailable',
      ]);
      expect(wrapper.find('script').exists()).toBe(false);
      expect(error.errors[0]).toBe(cause);
      expect(wrapper.find('details').element.open).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });
});
