import { shallowMount, flushPromises } from '@vue/test-utils';
import ExceptionBoard from '../../src/scenes/exception-board.vue';
import DocLine from '../../src/scenes/doc-line.vue';
import PivotAsk from '../../src/scenes/pivot-ask.vue';

const control = vi.hoisted(() => ({
  audit: vi.fn(),
  failRestore: false,
  writeFailed: false,
}));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: control.audit,
}));
vi.mock('@claritynexus/xtable', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    createTableActionHost: (...args) => {
      const host = original.createTableActionHost(...args);
      return {
        ...host,
        setState: (state) => {
          if (control.failRestore && control.writeFailed)
            throw new Error('restore unavailable');
          return host.setState(state);
        },
      };
    },
  };
});

describe('scene action failure feedback', () => {
  beforeEach(() => {
    control.audit.mockReset().mockResolvedValue([]);
    control.failRestore = false;
    control.writeFailed = false;
  });

  it.each([
    ['exception', ExceptionBoard],
    ['document', DocLine],
    ['pivot', PivotAsk],
  ])(
    'keeps %s failure evidence independent of other interactions',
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
        const preview = () => {
          if (name === 'pivot') {
            vm.question = '按物料汇总已过账出库数量和金额';
            vm.previewQuestion();
          } else vm.previewView(name === 'exception' ? 'shortage' : true);
        };
        const apply = () =>
          name === 'exception' ? vm.applyView() : vm.changeView();
        const rollback = () =>
          name === 'exception' ? vm.rollbackView() : vm.changeView();
        preview();
        await flushPromises();
        if (name === 'pivot') vm.previewQuestion();
        const original = JSON.stringify(vm.state);
        const failure = new Error('audit unavailable');
        control.audit.mockRejectedValueOnce(failure);
        await apply();
        expect(vm.actionError).toBe(failure);
        expect(JSON.stringify(vm.state)).toBe(original);
        expect(vm.audits).toHaveLength(0);
        vm.cancelPreview();
        expect(vm.actionError).toBe(failure);
        vm.auditError = 'read unavailable';
        await vm.retryAudits();
        expect(vm.actionError).toBe(failure);
        preview();
        await apply();
        expect(vm.actionError).toBeNull();
        const receipt = vm.receipt;
        control.failRestore = true;
        control.audit.mockImplementationOnce(() => {
          control.writeFailed = true;
          throw new Error('rollback audit unavailable');
        });
        await rollback();
        expect(vm.actionError).toBeInstanceOf(AggregateError);
        expect(vm.actionError.errors.map((error) => error.message)).toEqual([
          'rollback audit unavailable',
          'restore unavailable',
        ]);
        expect(vm.receipt).toBe(receipt);
        expect(vm.audits).toHaveLength(1);
        expect(vm.message).not.toContain('已还原');
        expect(vm.busy).toBe(false);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
