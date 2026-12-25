import { shallowMount, flushPromises } from '@vue/test-utils';
import { createExceptionViewPlan } from '@claritynexus/manufacturing-scenes';
import ExceptionBoard from '../../src/scenes/exception-board.vue';
import DocLine from '../../src/scenes/doc-line.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

describe('manufacturing host action authorization', () => {
  beforeEach(() => audit.access.mockReset().mockResolvedValue([]));

  it.each([
    ['exception', ExceptionBoard],
    ['document', DocLine],
  ])(
    'rejects unregistered %s actions before state changes or audit',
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
        const registered =
          name === 'exception'
            ? createExceptionViewPlan(vm.scene, 'shortage').actions
            : [{ type: 'setFilters', filters: { status: ['待审核'] } }];
        const invalid = [
          [{ type: 'setFilters', filters: { secret: ['restricted'] } }],
          [{ type: 'setFilters', filters: { status: ['已审核'] } }],
          [{ type: 'setSorts', sorts: { material: 'ascending' } }],
          [{ type: 'setFormatRules', rules: [] }],
          [...registered, { type: 'setFilters', filters: {} }],
        ];
        if (name === 'exception') {
          const changed = JSON.parse(JSON.stringify(registered));
          changed[2].rules[0].value = 999;
          invalid.push(changed, registered.slice(0, 1));
        }
        audit.access.mockClear();
        for (const actions of invalid) {
          const token = vm.runtime.preview({
            id: 'forged-registered-id',
            source: 'template',
            intent: '显示全部',
            confidence: 1,
            actions,
          });
          await expect(
            vm.runtime.apply(token, { confirmed: true }),
          ).rejects.toThrow('not authorized');
          expect(JSON.stringify(vm.state)).toBe(original);
        }
        expect(audit.access).not.toHaveBeenCalled();
        expect(vm.audits).toEqual([]);
      } finally {
        wrapper.unmount();
      }
    },
  );

  it.each([
    ['exception', ExceptionBoard],
    ['document', DocLine],
  ])(
    'permits every registered %s template and its rollback',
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
        const choices =
          name === 'exception'
            ? ['shortage', 'overdue', 'over-plan', 'all']
            : [true, false];
        for (const choice of choices) {
          vm.previewView(choice);
          if (name === 'exception') await vm.applyView();
          else await vm.changeView();
          expect(vm.receipt).not.toBeNull();
          if (name === 'exception') await vm.rollbackView();
          else await vm.changeView();
          expect(vm.receipt).toBeNull();
          expect(JSON.stringify(vm.state)).toBe(original);
        }
        expect(vm.audits).toHaveLength(choices.length * 2);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
