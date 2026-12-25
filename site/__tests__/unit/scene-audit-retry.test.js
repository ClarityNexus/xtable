import { shallowMount, flushPromises } from '@vue/test-utils';
import ExceptionBoard from '../../src/scenes/exception-board.vue';
import DocLine from '../../src/scenes/doc-line.vue';
import PivotAsk from '../../src/scenes/pivot-ask.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

describe('scene audit read retry', () => {
  beforeEach(() => audit.access.mockReset());

  it.each([
    ['exception', ExceptionBoard, 'synthetic-exception-board'],
    ['document', DocLine, 'synthetic-doc-line'],
    ['pivot', PivotAsk, 'synthetic-pivot-ask'],
  ])(
    'retries %s reads without losing work or duplicating records',
    async (name, component, resourceId) => {
      audit.access.mockRejectedValueOnce(new Error('initial read unavailable'));
      const wrapper = shallowMount(component, {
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
        expect(vm.auditError).toContain('initial read unavailable');
        expect(vm.busy).toBe(false);
        vm.tableRef = {};
        audit.access.mockResolvedValueOnce();
        if (name === 'pivot') vm.previewQuestion();
        else vm.previewView(name === 'exception' ? 'shortage' : true);
        if (name === 'exception') await vm.applyView();
        else await vm.changeView();
        const receipt = vm.receipt;
        const event = vm.audits[0];
        const configuration = JSON.stringify(vm.state);
        if (name === 'pivot') {
          vm.drillRows = [{ id: 'OUT-001' }];
          vm.previewQuestion();
        } else {
          vm.previewView(name === 'exception' ? 'all' : false);
          if (name === 'document') vm.submitted = [{ id: 'local-snapshot' }];
        }
        const pending = vm.pending;
        audit.access.mockRejectedValueOnce(new Error('retry read unavailable'));
        await vm.retryAudits();
        expect(vm.auditError).toContain('retry read unavailable');
        expect(vm.audits).toEqual([event]);
        expect(vm.receipt).toBe(receipt);
        expect(vm.pending).toBe(pending);
        if (name === 'pivot') {
          vm.pivotStatus = 'pending';
          const calls = audit.access.mock.calls.length;
          await vm.retryAudits();
          expect(audit.access).toHaveBeenCalledTimes(calls);
          expect(vm.busy).toBe(false);
          vm.pivotStatus = 'idle';
        }
        let resolveRead;
        audit.access.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveRead = resolve;
            }),
        );
        const retrying = vm.retryAudits();
        const calls = audit.access.mock.calls.length;
        await vm.retryAudits();
        if (name === 'exception') await vm.applyView();
        else await vm.changeView();
        expect(audit.access).toHaveBeenCalledTimes(calls);
        expect(vm.busy).toBe(true);
        expect(vm.pending).toBe(pending);
        expect(vm.auditError).toContain('retry read unavailable');
        if (name === 'document') {
          expect(vm.readonly({ status: '草稿' }, { prop: 'quantity' })).toBe(
            true,
          );
          vm.submit();
          expect(vm.submitted).toEqual([{ id: 'local-snapshot' }]);
        }
        resolveRead([
          null,
          42,
          event,
          { context: { resourceId }, planId: 'older-record' },
          {
            context: { resourceId: 'foreign-resource' },
            planId: 'foreign-record',
          },
        ]);
        await retrying;
        expect(vm.busy).toBe(false);
        expect(vm.auditError).toBe('');
        expect(vm.audits.map((item) => item.planId)).toEqual([
          event.planId,
          'older-record',
        ]);
        expect(vm.receipt).toBe(receipt);
        expect(vm.pending).toBe(pending);
        expect(JSON.stringify(vm.state)).toBe(configuration);
        if (name === 'document')
          expect(vm.submitted).toEqual([{ id: 'local-snapshot' }]);
        if (name === 'pivot') expect(vm.drillRows).toEqual([{ id: 'OUT-001' }]);
        await vm.retryAudits();
        expect(audit.access).toHaveBeenCalledTimes(calls);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
