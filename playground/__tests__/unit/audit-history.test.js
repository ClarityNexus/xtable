import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { mount } from '@vue/test-utils';
import AuditHistory from '../../src/scenes/audit-history.vue';

const apply = {
  planId: 'doc-pending',
  source: 'template',
  intent: '只显示待审核行',
  operation: 'apply',
  timestamp: '2026-11-09T00:00:00.000Z',
  context: {
    actorId: 'synthetic-demo-user',
    resourceId: 'synthetic-doc-line',
    dataVersion: 'local-revision-0',
  },
  before: { filters: {}, sorts: {}, rules: [] },
  after: { filters: { status: ['待审核'] }, sorts: {}, rules: [] },
};

describe('local configuration audit details', () => {
  it('pages all readable records and returns to newest after record updates', async () => {
    const events = Array.from({ length: 45 }, (_, index) => ({
      ...apply,
      intent: `record-${index}`,
    }));
    const original = JSON.stringify(events);
    const wrapper = mount(AuditHistory, { props: { events } });
    try {
      const buttons = () => wrapper.findAll('button');
      expect(wrapper.findAll('details')).toHaveLength(20);
      expect(wrapper.find('summary').text()).toContain('record-44');
      expect(buttons()[0].element.disabled).toBe(true);
      await buttons()[1].trigger('click');
      expect(wrapper.findAll('details')).toHaveLength(20);
      expect(wrapper.find('summary').text()).toContain('record-24');
      expect(wrapper.find('details').element.open).toBe(false);
      await buttons()[1].trigger('click');
      expect(wrapper.findAll('details')).toHaveLength(5);
      expect(wrapper.find('summary').text()).toContain('record-4');
      expect(buttons()[1].element.disabled).toBe(true);
      await buttons()[0].trigger('click');
      expect(wrapper.find('summary').text()).toContain('record-24');
      await wrapper.setProps({
        events: [...events, { ...apply, intent: 'newest' }],
      });
      expect(wrapper.find('summary').text()).toContain('newest');
      expect(wrapper.find('[aria-label="审计展示范围"]').text()).toContain(
        '第 1 / 3 页',
      );
      expect(JSON.stringify(events)).toBe(original);
      await wrapper.setProps({ events: [] });
      expect(wrapper.find('nav').exists()).toBe(false);
      expect(wrapper.findAll('details')).toHaveLength(0);
    } finally {
      wrapper.unmount();
    }
  });

  it('retains readable records and reports corrupt snapshots without changing input', () => {
    const cyclic = {};
    cyclic.self = cyclic;
    const invalid = {
      ...apply,
      operation: 'not-an-operation',
      intent: cyclic,
      timestamp: 42,
      before: cyclic,
      after: { quantity: 1n },
    };
    const events = [null, 42, [], apply, invalid];
    const wrapper = mount(AuditHistory, { props: { events } });
    try {
      expect(wrapper.findAll('details')).toHaveLength(2);
      expect(wrapper.find('[role="status"]').text()).toContain('3 条');
      expect(wrapper.text()).toContain('未修改本地存储');
      expect(wrapper.find('summary').text()).toContain('未知操作');
      expect(wrapper.find('summary').text()).toContain('格式异常');
      expect(
        wrapper
          .findAll('pre')
          .slice(0, 2)
          .every((item) => item.text().includes('配置无法展示')),
      ).toBe(true);
      expect(events[4]).toBe(invalid);
      expect(cyclic.self).toBe(cyclic);
      expect(invalid.after.quantity).toBe(1n);
    } finally {
      wrapper.unmount();
    }
  });

  it('shows newest first with collapsed snapshots and no replay controls', async () => {
    const rollback = {
      ...apply,
      operation: 'rollback',
      timestamp: '2026-11-09T00:01:00.000Z',
      before: apply.after,
      after: apply.before,
    };
    const events = [apply, rollback];
    const snapshot = JSON.stringify(events);
    const html = await renderToString(
      createSSRApp({
        render: () => h(AuditHistory, { events, label: '测试审计详情' }),
      }),
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    expect(container.querySelector('section').getAttribute('aria-label')).toBe(
      '测试审计详情',
    );
    const details = [...container.querySelectorAll('details')];
    expect(details).toHaveLength(2);
    expect(details.every((item) => !item.open)).toBe(true);
    expect(details[0].querySelector('summary').textContent).toContain('回滚');
    expect(details[1].querySelector('summary').textContent).toContain('应用');
    expect(details[0].querySelectorAll('pre')[0].textContent).toBe(
      JSON.stringify(apply.after, null, 2),
    );
    expect(details[0].querySelectorAll('pre')[1].textContent).toBe(
      JSON.stringify(apply.before, null, 2),
    );
    expect(container.textContent).toContain('synthetic-demo-user');
    expect(container.textContent).toContain('synthetic-doc-line');
    expect(container.textContent).toContain('local-revision-0');
    expect(container.textContent).toContain('2026-11-09T00:01:00.000Z');
    expect(container.textContent).toContain('重新预览');
    expect(container.querySelector('button')).toBeNull();
    expect(JSON.stringify(events)).toBe(snapshot);
  });

  it('updates when records arrive and displays an explicit empty state', async () => {
    const wrapper = mount(AuditHistory, { props: { events: [] } });
    try {
      expect(wrapper.text()).toContain('暂无本地配置记录');
      await wrapper.setProps({ events: [apply] });
      expect(wrapper.findAll('details')).toHaveLength(1);
      expect(wrapper.text()).not.toContain('暂无本地配置记录');
      expect(wrapper.find('summary').text()).toContain(apply.intent);
    } finally {
      wrapper.unmount();
    }
  });

  it('escapes editable local metadata and reports missing context honestly', async () => {
    const unsafe = '<script>alert(1)</script>';
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(AuditHistory, {
            events: [
              {
                ...apply,
                context: undefined,
                intent: unsafe,
                before: { field: unsafe },
              },
            ],
          }),
      }),
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain(unsafe);
    expect(container.textContent).toContain('未记录');
    expect(container.textContent).toContain('不是生产可信审计');
  });
});
