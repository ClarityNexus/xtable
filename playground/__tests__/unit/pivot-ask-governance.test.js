import { h } from 'vue';
import { shallowMount, flushPromises } from '@vue/test-utils';
import PivotAsk from '../../src/scenes/pivot-ask.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

function mountScene() {
  return shallowMount(PivotAsk, {
    global: {
      stubs: { Layout: { render: () => h('div') } },
    },
  });
}

describe('pivot configuration governance', () => {
  beforeEach(() => audit.access.mockReset().mockResolvedValue([]));

  it('blocks startup actions and loads only this resource audit', async () => {
    let resolveRead;
    audit.access.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRead = resolve;
        }),
    );
    const wrapper = mountScene();
    try {
      const state = wrapper.vm;
      expect(state.blocked).toBe(true);
      expect(
        state.renderMetric({
          row: { quantity: 50 },
          column: { prop: 'quantity' },
        }).props.disabled,
      ).toBe(true);
      resolveRead([
        { context: { resourceId: 'synthetic-pivot-ask' }, planId: 'pivot' },
        { context: { resourceId: 'synthetic-doc-line' }, planId: 'doc' },
        { planId: 'legacy' },
      ]);
      await flushPromises();
      expect(state.blocked).toBe(false);
      expect(state.audits.map((event) => event.planId)).toEqual(['pivot']);
      state.previewQuestion();
      expect(state.pending.context).toEqual({
        actorId: 'synthetic-demo-user',
        resourceId: 'synthetic-pivot-ask',
        dataVersion: 'fixture-outbound-v1',
      });
    } finally {
      wrapper.unmount();
    }
  });

  it('reports failed startup reads without trapping the user in busy state', async () => {
    audit.access.mockRejectedValueOnce(new Error('read unavailable'));
    const wrapper = mountScene();
    try {
      await flushPromises();
      expect(wrapper.vm.auditError).toContain('read unavailable');
      expect(wrapper.vm.blocked).toBe(false);
      expect(wrapper.vm.audits).toEqual([]);
    } finally {
      wrapper.unmount();
    }
  });

  it('restores failed apply and rollback, clears drilldown and retains retry tokens', async () => {
    const wrapper = mountScene();
    try {
      await flushPromises();
      const state = wrapper.vm;
      state.tableRef = {};
      const original = JSON.parse(JSON.stringify(state.state.pivot));
      state.question = '按物料汇总已过账出库数量和金额';
      await flushPromises();
      state.previewQuestion();
      const token = state.pending;
      state.drillRows = [{ id: 'old-drilldown' }];
      let rejectAudit;
      audit.access.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            rejectAudit = reject;
          }),
      );
      const applying = state.changeView();
      await flushPromises();
      expect(state.state.pivot.rows).toEqual(['material']);
      expect(state.blocked).toBe(true);
      expect(state.drillRows).toBeNull();
      expect(
        state.renderMetric({
          row: { quantity: 50 },
          column: { prop: 'quantity' },
        }).props.disabled,
      ).toBe(true);
      rejectAudit(new Error('audit unavailable'));
      await applying;
      expect(state.state.pivot).toEqual(original);
      expect(state.pending).toBe(token);
      expect(state.receipt).toBeNull();
      expect(state.audits).toHaveLength(0);
      expect(state.message).toContain('audit unavailable');
      expect(state.blocked).toBe(false);

      await state.changeView();
      expect(state.state.pivot.rows).toEqual(['material']);
      expect(state.pending).toBeNull();
      expect(state.audits).toHaveLength(1);
      expect(state.audits[0].context).toEqual(token.context);
      expect(state.audits[0].operation).toBe('apply');
      expect(state.message).toContain('计算状态及错误以表格通知为准');
      const receipt = state.receipt;
      state.drillRows = [{ id: 'material-drilldown' }];
      audit.access.mockRejectedValueOnce(
        new Error('rollback audit unavailable'),
      );
      await state.changeView();
      expect(state.state.pivot.rows).toEqual(['material']);
      expect(state.receipt).toBe(receipt);
      expect(state.drillRows).toBeNull();
      expect(state.audits).toHaveLength(1);
      expect(state.message).toContain('rollback audit unavailable');
      await state.changeView();
      expect(state.state.pivot).toEqual(original);
      expect(state.receipt).toBeNull();
      expect(state.audits).toHaveLength(2);
      expect(state.audits[1].operation).toBe('rollback');
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps calculation errors independent of successful configuration audit', async () => {
    const wrapper = mountScene();
    try {
      await flushPromises();
      const state = wrapper.vm;
      state.tableRef = {};
      state.previewQuestion();
      await state.changeView();
      state.pivotStatus = 'pending';
      expect(state.blocked).toBe(true);
      state.pivotStatus = 'error';
      state.pivotError = 'computation failed';
      expect(state.audits).toHaveLength(1);
      expect(
        state.renderMetric({
          row: { quantity: 50 },
          column: { prop: 'quantity' },
        }).props.disabled,
      ).toBe(true);
      state.question = 'SELECT * FROM inventory';
      await flushPromises();
      state.previewQuestion();
      expect(state.pending).toBeNull();
      expect(state.message).toContain('暂不支持');
      expect(state.pivotError).toBe('computation failed');
    } finally {
      wrapper.unmount();
    }
  });
});
