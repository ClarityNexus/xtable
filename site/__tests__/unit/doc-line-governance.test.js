import { nextTick } from 'vue';
import { shallowMount, flushPromises } from '@vue/test-utils';
import DocLine from '../../src/scenes/doc-line.vue';

const audit = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock('../../src/scenes/audit-store', () => ({
  accessSceneAudit: audit.access,
}));

function mountScene() {
  return shallowMount(DocLine, {
    global: {
      stubs: {
        Layout: true,
        UiButton: true,
      },
    },
  });
}

describe('document source governance', () => {
  beforeEach(() => audit.access.mockReset().mockResolvedValue([]));

  it('filters persisted audit by resource and invalidates tokens on source events', async () => {
    audit.access.mockResolvedValueOnce([
      { context: { resourceId: 'synthetic-doc-line' }, planId: 'doc' },
      {
        context: { resourceId: 'synthetic-exception-board' },
        planId: 'exception',
      },
    ]);
    const wrapper = mountScene();
    try {
      await flushPromises();
      const state = wrapper.vm;
      expect(state.audits).toHaveLength(1);
      state.previewView(true);
      expect(state.pending.context.dataVersion).toBe('local-revision-0');
      state.receipt = {};
      state.submitted = [{}];
      state.invalidateSubmission();
      expect(state.sourceRevision).toBe(1);
      expect(state.pending).toBeNull();
      expect(state.receipt).toBeNull();
      expect(state.submitted).toBeNull();
      expect(state.message).toContain('源数据已变化');
      state.previewView(false);
      expect(state.pending.context.dataVersion).toBe('local-revision-1');
    } finally {
      wrapper.unmount();
    }
  });

  it('locks editors during audit, restores on failure, then permits retry', async () => {
    const wrapper = mountScene();
    try {
      await flushPromises();
      const state = wrapper.vm;
      state.tableRef = {};
      const row = { status: '草稿' };
      const column = { prop: 'supplier' };
      expect(state.readonly(row, column)).toBe(false);
      state.previewView(true);
      let rejectAudit;
      audit.access.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            rejectAudit = reject;
          }),
      );
      const applying = state.changeView();
      await flushPromises();
      expect(state.busy).toBe(true);
      expect(state.readonly(row, column)).toBe(true);
      rejectAudit(new Error('audit unavailable'));
      await applying;
      expect(state.state.filters).toEqual({});
      expect(state.pending).not.toBeNull();
      expect(state.receipt).toBeNull();
      expect(state.message).toContain('audit unavailable');
      expect(state.readonly(row, column)).toBe(false);
      await state.changeView();
      await nextTick();
      expect(state.state.filters).toEqual({ status: ['待审核'] });
      expect(state.audits).toHaveLength(1);
      expect(state.audits[0].context.resourceId).toBe('synthetic-doc-line');
      expect(state.audits[0].context.dataVersion).toBe('local-revision-0');
      expect(state.readonly({ status: '待审核' }, column)).toBe(true);
    } finally {
      wrapper.unmount();
    }
  });
});
