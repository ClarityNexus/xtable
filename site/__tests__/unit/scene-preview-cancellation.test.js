import { shallowMount, flushPromises } from '@vue/test-utils';
import ExceptionBoard from '../../src/scenes/exception-board.vue';
import DocLine from '../../src/scenes/doc-line.vue';
import PivotAsk from '../../src/scenes/pivot-ask.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

describe('scene preview cancellation', () => {
  beforeEach(() => audit.access.mockReset().mockResolvedValue([]));

  it.each([
    ['exception', ExceptionBoard],
    ['document', DocLine],
    ['pivot', PivotAsk],
  ])(
    'discards only the %s page preview and preserves rollback',
    async (name, component) => {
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
        vm.tableRef = {};
        const original = JSON.stringify(vm.state);
        if (name === 'pivot') {
          vm.question = vm.scene.questions[1];
          await flushPromises();
          vm.previewQuestion();
        } else vm.previewView(name === 'exception' ? 'shortage' : true);
        if (name === 'exception') await vm.applyView();
        else await vm.changeView();
        const receipt = vm.receipt;
        const applied = JSON.stringify(vm.state);
        if (name === 'pivot') {
          vm.drillRows = [{ id: 'OUT-001' }];
          vm.previewQuestion();
        } else {
          if (name === 'document') vm.submitted = [{ id: 'local-snapshot' }];
          vm.previewView(name === 'exception' ? 'all' : false);
        }
        const pending = vm.pending;
        const message = vm.message;
        audit.access.mockClear();
        vm.busy = true;
        vm.cancelPreview();
        expect(vm.pending).toBe(pending);
        expect(vm.message).toBe(message);
        vm.busy = false;
        if (name === 'pivot') {
          vm.pivotStatus = 'pending';
          vm.cancelPreview();
          expect(vm.pending).toBe(pending);
          vm.pivotStatus = 'idle';
        }
        vm.cancelPreview();
        expect(vm.pending).toBeNull();
        expect(vm.receipt).toBe(receipt);
        expect(JSON.stringify(vm.state)).toBe(applied);
        expect(vm.message).toContain('已取消预览');
        expect(audit.access).not.toHaveBeenCalled();
        expect(vm.audits).toHaveLength(1);
        if (name === 'document')
          expect(vm.submitted).toEqual([{ id: 'local-snapshot' }]);
        if (name === 'pivot') expect(vm.drillRows).toEqual([{ id: 'OUT-001' }]);
        vm.cancelPreview();
        expect(audit.access).not.toHaveBeenCalled();
        if (name === 'exception') await vm.rollbackView();
        else await vm.changeView();
        expect(JSON.stringify(vm.state)).toBe(original);
        expect(vm.receipt).toBeNull();
        expect(vm.audits).toHaveLength(2);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
