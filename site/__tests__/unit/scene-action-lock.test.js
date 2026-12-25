import { shallowMount, flushPromises } from '@vue/test-utils';
import ExceptionBoard from '../../src/scenes/exception-board.vue';
import DocLine from '../../src/scenes/doc-line.vue';
import PivotAsk from '../../src/scenes/pivot-ask.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

describe('scene action entry locks', () => {
  beforeEach(() => audit.access.mockReset().mockResolvedValue([]));

  it.each([
    ['exception', ExceptionBoard],
    ['document', DocLine],
    ['pivot', PivotAsk],
  ])(
    'keeps %s locked through startup and duplicate apply/rollback calls',
    async (name, component) => {
      let settle;
      audit.access.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            settle = resolve;
          }),
      );
      const wrapper = shallowMount(component, {
        global: {
          stubs: {
            Layout: true,
            UiButton: true,
          },
        },
      });
      try {
        const vm = wrapper.vm;
        const preview = () =>
          name === 'pivot'
            ? vm.previewQuestion()
            : vm.previewView(name === 'exception' ? 'shortage' : true);
        const apply = () =>
          name === 'exception' ? vm.applyView() : vm.changeView();
        const rollback = () =>
          name === 'exception' ? vm.rollbackView() : vm.changeView();
        const original = JSON.stringify(vm.state);
        preview();
        await apply();
        await rollback();
        expect(vm.pending).toBeNull();
        expect(vm.busy).toBe(true);
        expect(JSON.stringify(vm.state)).toBe(original);
        expect(audit.access).toHaveBeenCalledTimes(1);
        settle([]);
        await flushPromises();
        vm.tableRef = { getPivotDrilldown: vi.fn(() => [{ id: 'OUT-001' }]) };
        await apply();
        await rollback();
        expect(vm.busy).toBe(false);
        expect(vm.audits).toHaveLength(0);
        preview();
        const pending = vm.pending;
        if (name === 'document') vm.submitted = [{ id: 'saved-snapshot' }];
        audit.access.mockClear();
        audit.access.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              settle = resolve;
            }),
        );
        const applying = apply();
        await flushPromises();
        await apply();
        await rollback();
        preview();
        vm.cancelPreview();
        if (name === 'document') {
          vm.submit();
          expect(vm.submitted).toEqual([{ id: 'saved-snapshot' }]);
        }
        if (name === 'pivot') {
          vm.renderMetric({
            row: { quantity: 50 },
            column: { prop: 'quantity' },
          }).props.onClick();
          expect(vm.tableRef.getPivotDrilldown).not.toHaveBeenCalled();
        }
        expect(vm.busy).toBe(true);
        expect(vm.pending).toBe(pending);
        expect(vm.receipt).toBeNull();
        expect(audit.access).toHaveBeenCalledTimes(1);
        settle();
        await applying;
        const receipt = vm.receipt;
        expect(receipt).not.toBeNull();
        expect(vm.busy).toBe(false);
        expect(vm.audits).toHaveLength(1);
        audit.access.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              settle = resolve;
            }),
        );
        const rollingBack = rollback();
        await flushPromises();
        await rollback();
        preview();
        expect(vm.busy).toBe(true);
        expect(vm.pending).toBeNull();
        expect(vm.receipt).toBe(receipt);
        expect(audit.access).toHaveBeenCalledTimes(2);
        settle();
        await rollingBack;
        expect(vm.busy).toBe(false);
        expect(vm.receipt).toBeNull();
        expect(JSON.stringify(vm.state)).toBe(original);
        expect(vm.audits).toHaveLength(2);
      } finally {
        wrapper.unmount();
      }
    },
  );

  it('guards pivot callbacks during computation and after computation errors', async () => {
    const wrapper = shallowMount(PivotAsk, {
      global: {
        stubs: {
          Layout: true,
          UiButton: true,
        },
      },
    });
    try {
      await flushPromises();
      const vm = wrapper.vm;
      vm.tableRef = { getPivotDrilldown: vi.fn(() => [{ id: 'OUT-001' }]) };
      vm.previewQuestion();
      const pending = vm.pending;
      const metric = vm.renderMetric({
        row: { quantity: 50 },
        column: { prop: 'quantity' },
      });
      vm.pivotStatus = 'pending';
      vm.previewQuestion();
      await vm.changeView();
      metric.props.onClick();
      expect(vm.pending).toBe(pending);
      expect(vm.receipt).toBeNull();
      expect(vm.tableRef.getPivotDrilldown).not.toHaveBeenCalled();
      vm.pivotStatus = 'error';
      vm.pivotError = 'calculation failed';
      metric.props.onClick();
      expect(vm.tableRef.getPivotDrilldown).not.toHaveBeenCalled();
      vm.pivotError = '';
      vm.pivotStatus = 'idle';
      metric.props.onClick();
      expect(vm.drillRows).toEqual([{ id: 'OUT-001' }]);
    } finally {
      wrapper.unmount();
    }
  });
});
